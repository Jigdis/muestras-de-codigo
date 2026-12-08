import type {
  DiagnosticId,
  DiagnosticMetric,
  OptimizationFinding,
  OptimizationReport,
  OptimizationSource,
} from "./contracts.ts";
import { isPrivateIPv4 } from "./ip.ts";

export type DiagnosticFact = {
  readonly diagnosticId: DiagnosticId;
  /** Ejecución concreta que sostiene el hecho: se cita como evidencia. */
  readonly runId: string;
  readonly metrics: readonly DiagnosticMetric[];
  readonly observedAt: string;
};

export type DevicesFact = {
  readonly present: number;
  readonly total: number;
  readonly observedAt: string | null;
};

/**
 * WAN declarada por un equipo leído. `kind` distingue al equipo de acceso (ONT)
 * del router de la LAN, porque solo el borde revela el NAT del operador.
 */
export type RouterWanFact = {
  readonly routerId: string;
  readonly label: string;
  readonly kind: "zte" | "huawei";
  readonly wanIpv4: string | null;
  readonly observedAt: string;
};

/** Evidencia que el motor de reglas puede mirar. Nada más entra a las reglas. */
export type OptimizationFacts = {
  readonly diagnostics: readonly DiagnosticFact[];
  readonly devices: DevicesFact;
  readonly routers: readonly RouterWanFact[];
  /** IP pública observada por la referencia externa; `null` si no se midió. */
  readonly publicIp: string | null;
};

export type OptimizationFactsLoader = () => OptimizationFacts;

const SOURCE_LABELS: Record<
  Exclude<OptimizationSource["id"], "devices.scan" | "routers.wan">,
  string
> = {
  "gateway.ping": "Ping al gateway",
  "reference.ping": "Ping a Internet",
  "gateway.mtu": "MTU del gateway",
  "nat.public-ip": "IP pública y CGNAT",
  "dns.resolve": "Resolución DNS",
};

function metricOf(fact: DiagnosticFact | undefined, key: string): number | null {
  const value = fact?.metrics.find((metric) => metric.key === key)?.value;
  return value === undefined ? null : value;
}

function round(value: number, digits = 1): string {
  return value.toFixed(digits).replace(/\.0$/, "");
}

/** IDs de las ejecuciones que respaldan un hallazgo; vacío solo para `pendiente`. */
function evidenceOf(...facts: Array<DiagnosticFact | undefined>): string[] {
  return facts.flatMap((fact) => (fact === undefined ? [] : [fact.runId]));
}

/**
 * Clasificación de confianza (AC-23):
 * - `confirmado`: sonda determinista de una sola ejecución (MTU, CGNAT, DNS).
 * - `probable`: umbral superado en una sola muestra de ping; la propia recomendación
 *   pide repetir la medición antes de concluir.
 * - `pendiente`: no hay medición; el hallazgo pide la evidencia que falta.
 */
export function evaluateOptimization(facts: OptimizationFacts, now: Date): OptimizationReport {
  const byId = new Map(facts.diagnostics.map((fact) => [fact.diagnosticId, fact] as const));
  const gatewayPing = byId.get("gateway.ping");
  const internetPing = byId.get("reference.ping");
  const mtu = byId.get("gateway.mtu");
  const nat = byId.get("nat.public-ip");
  const dns = byId.get("dns.resolve");

  const findings: OptimizationFinding[] = [];

  const gatewayLoss = metricOf(gatewayPing, "loss.pct");
  if (gatewayLoss !== null && gatewayLoss > 2) {
    const received = metricOf(gatewayPing, "received.count") ?? 0;
    const sent = metricOf(gatewayPing, "sent.count") ?? 0;
    findings.push({
      id: "gateway-loss",
      severity: gatewayLoss >= 10 ? "alta" : "media",
      confidence: "probable",
      evidenceIds: evidenceOf(gatewayPing),
      title: "Pérdida de paquetes hacia el gateway",
      evidence: `Pérdida de ${round(gatewayLoss)}% (${round(received, 0)} de ${round(sent, 0)} respuestas) en la última prueba al gateway.`,
      recommendation:
        "Revisar el enlace entre este equipo y el gateway: cable, puerto y, si es Wi-Fi, canal y distancia al punto de acceso.",
      impact:
        "La pérdida medida corresponde al tramo local: si el origen es el cable o el puerto, cambiarlo la elimina.",
      benefit: "Videollamadas y streaming sin cortes por reintentos.",
      risk: "El cambio es físico y local; el riesgo es una interrupción de segundos al reconectar.",
      proposedChange: "Conectar este equipo a otro puerto LAN del gateway con otro cable.",
      reversible: true,
      requirements: [
        "Repetir el ping al gateway con el equipo conectado por el mismo medio que se quiere evaluar.",
        "Confirmar que la pérdida no proviene de otro equipo de la red antes de cambiar algo.",
      ],
    });
  }

  const gatewayLatency = metricOf(gatewayPing, "latency.avg.ms");
  if (gatewayLatency !== null && gatewayLatency > 10) {
    findings.push({
      id: "gateway-latency",
      severity: "media",
      confidence: "probable",
      evidenceIds: evidenceOf(gatewayPing),
      title: "Latencia alta al gateway",
      evidence: `Promedio de ${round(gatewayLatency)} ms en la última prueba al gateway.`,
      recommendation:
        "Comparar la latencia por cable y por Wi-Fi; si el Wi-Fi duplica el valor, revisar canal, ancho de banda y saturación.",
      impact: "La latencia local se puede separar por medio: cable contra Wi-Fi.",
      benefit: "Respuesta más estable en la red local y en juegos en línea.",
      risk: "Cambiar de canal reinicia el Wi-Fi del equipo y puede afectar a otros clientes unos minutos.",
      proposedChange: "Medir por cable; si el Wi-Fi duplica el tiempo, mover el canal a 5 GHz.",
      reversible: true,
      requirements: [
        "Medir la misma prueba con cable para separar el efecto del Wi-Fi.",
        "Repetir la medición en dos franjas horarias distintas.",
      ],
    });
  }

  const internetLoss = metricOf(internetPing, "loss.pct");
  if (internetLoss !== null && internetLoss > 2) {
    findings.push({
      id: "internet-loss",
      severity: internetLoss >= 20 ? "alta" : "media",
      confidence: "probable",
      evidenceIds: evidenceOf(internetPing),
      title: "Pérdida de paquetes hacia Internet",
      evidence: `Pérdida de ${round(internetLoss)}% en la última prueba contra el destino de referencia.`,
      recommendation:
        "Comparar con la pérdida hacia el gateway: si solo hay pérdida saliendo a Internet, el problema está en el operador.",
      impact:
        "Si solo hay pérdida saliendo a Internet, el tramo afectado es del operador y no del equipo local.",
      benefit: "Conexiones estables para trabajo remoto y llamadas.",
      risk: "No hay cambio local que aplicar: el riesgo es abrir un reporte con evidencia insuficiente.",
      proposedChange: "Reunir el ping al gateway y el ping a Internet de la misma ventana y reportarlos.",
      reversible: true,
      requirements: [
        "Repetir el ping a Internet y el ping al gateway en la misma ventana de tiempo.",
        "Conservar ambas evidencias antes de abrir un reporte al operador.",
      ],
    });
  }

  const internetLatency = metricOf(internetPing, "latency.avg.ms");
  if (internetLatency !== null && internetLatency > 60) {
    findings.push({
      id: "internet-latency",
      severity: "media",
      confidence: "probable",
      evidenceIds: evidenceOf(internetPing),
      title: "Latencia alta hacia Internet",
      evidence: `Promedio de ${round(internetLatency)} ms en la última prueba contra el destino de referencia.`,
      recommendation:
        "Medir en distintos horarios y comparar con la latencia al gateway; la diferencia indica el tramo del operador.",
      impact: "La diferencia contra la latencia del gateway indica el tramo del operador.",
      benefit: "Mejor percepción en llamadas y aplicaciones interactivas.",
      risk: "Ninguno local: no se propone tocar configuración de este equipo.",
      proposedChange: "Medir en tres horarios distintos antes de concluir una tendencia.",
      reversible: true,
      requirements: [
        "Al menos tres muestras en horarios distintos antes de concluir una tendencia.",
        "Comparar contra la latencia al gateway de la misma franja.",
      ],
    });
  }

  const mtuBytes = metricOf(mtu, "mtu.bytes");
  if (mtuBytes !== null && mtuBytes < 1500) {
    findings.push({
      id: "mtu-reduced",
      severity: "media",
      confidence: "confirmado",
      evidenceIds: evidenceOf(mtu),
      title: "MTU menor a la estándar de Ethernet",
      evidence: `La prueba sin fragmentación dio una MTU efectiva de ${round(mtuBytes, 0)} bytes.`,
      recommendation:
        "Revisar si la conexión usa PPPoE u otra encapsulación que reduzca la MTU; ajustar en el equipo, no en el router.",
      impact: "Menos fragmentación en túneles y conexiones VPN.",
      benefit: "Descargas y VPN sin fallos por paquetes grandes.",
      risk: "Una MTU mal elegida degrada el rendimiento aunque no corte la conexión.",
      proposedChange: "Ajustar la MTU del adaptador de Windows al valor medido, no en el router.",
      reversible: true,
      requirements: [
        "Confirmar el tipo de conexión del operador (PPPoE, IPoE) antes de tocar la MTU.",
      ],
    });
  }

  const cgnat = metricOf(nat, "cgnat.detected");
  const publicIpPresent = metricOf(nat, "public.ip.present");
  if (cgnat === 1) {
    findings.push({
      id: "cgnat",
      severity: "informativa",
      confidence: "confirmado",
      evidenceIds: evidenceOf(nat),
      title: "La conexión está detrás de CGNAT",
      evidence: `La IP pública observada pertenece al rango compartido 100.64.0.0/10${publicIpPresent === 1 ? "" : ", sin IP pública propia visible"}.`,
      recommendation:
        "Si se necesita abrir puertos o acceder desde fuera, pedir al operador una IP pública dedicada.",
      impact: "Sin IP pública propia no es posible publicar servicios desde casa.",
      benefit: "Acceso entrante posible solo con una IP pública dedicada.",
      risk: "Pedir IP pública al operador puede cambiar el contrato o el costo y no se revierte desde este equipo.",
      proposedChange: "Solicitar al operador una IP pública dedicada.",
      reversible: false,
      requirements: [
        "Confirmar con el operador si la IP pública es dedicada o compartida.",
      ],
    });
  }

  // El ONT es el borde de la casa y se identifica por `kind: "zte"` (el F6600 es el único
  // equipo de acceso registrado). Si su WAN no es la IP pública observada, la traducción
  // ocurre fuera: ningún equipo local puede hacerla desaparecer.
  const edge = facts.routers.find((router) => router.kind === "zte" && router.wanIpv4 !== null);
  const edgeWan = edge?.wanIpv4 ?? null;

  if (
    cgnat !== 1 &&
    edge !== undefined &&
    edgeWan !== null &&
    facts.publicIp !== null &&
    edgeWan !== facts.publicIp
  ) {
    const others = facts.routers.filter(
      (router) => router.routerId !== edge.routerId && router.wanIpv4 !== null,
    );
    const chain = others.map((router) => `el ${router.label} declara ${router.wanIpv4}`).join("; ");
    const privateLabel = isPrivateIPv4(edgeWan) ? " (dirección privada)" : "";

    findings.push({
      id: "carrier-nat",
      severity: "informativa",
      confidence: "confirmado",
      evidenceIds: evidenceOf(nat),
      title: "La WAN del equipo de acceso no es la IP pública: hay NAT del operador",
      evidence: `El ${edge.label} declara WAN ${edgeWan}${privateLabel} y la IP pública observada es ${facts.publicIp}. La traducción ocurre fuera de la casa, así que ninguna regla local puede publicar un puerto.${chain === "" ? "" : ` En la cadena, ${chain}.`}`,
      recommendation:
        "Si se necesita recibir conexiones desde fuera, pedir al operador una IP pública dedicada; si no, planificar el acceso remoto por un túnel saliente en lugar de reenvío de puertos.",
      impact:
        "El reenvío de puertos en el router y en el ONT no alcanza: el tráfico entrante termina en la traducción del operador.",
      benefit: "Evita configurar reenvíos que nunca van a funcionar y explica el NAT estricto de juegos y consolas.",
      risk: "Ninguno local: no se propone tocar la configuración de ningún equipo.",
      proposedChange:
        "Verificar con el operador la dirección asignada al ONT y, si se necesita acceso entrante, solicitar una IP pública dedicada.",
      reversible: false,
      requirements: [
        "Confirmar con el operador si la dirección asignada al ONT es privada o pública.",
        "Repetir la lectura de los equipos y la IP pública en la misma ventana antes de concluir.",
      ],
    });
  }

  const dnsCount = metricOf(dns, "address.count");
  if (dnsCount !== null && dnsCount === 0) {
    findings.push({
      id: "dns-empty",
      severity: "alta",
      confidence: "confirmado",
      evidenceIds: evidenceOf(dns),
      title: "La resolución DNS no devolvió direcciones",
      evidence: "La última prueba de resolución terminó sin direcciones para el nombre de referencia.",
      recommendation:
        "Revisar los servidores DNS configurados en el equipo o en el router y comparar con un servidor público.",
      impact: "La navegación vuelve a resolver nombres.",
      benefit: "Sitios y actualizaciones que dependen de DNS funcionan otra vez.",
      risk: "Cambiar de servidor DNS puede alterar el filtrado o control parental si existe.",
      proposedChange: "Configurar un servidor DNS alternativo en el equipo y comparar el resultado.",
      reversible: true,
      requirements: ["Repetir la prueba con otro servidor DNS antes de cambiar la configuración."],
    });
  }

  if (gatewayPing === undefined) {
    findings.push({
      id: "no-gateway-evidence",
      severity: "informativa",
      confidence: "pendiente",
      evidenceIds: [],
      title: "Sin medición reciente del gateway",
      evidence: "No hay ninguna ejecución exitosa de la prueba de ping al gateway.",
      recommendation:
        "Ejecutar la prueba de ping al gateway desde Diagnósticos; sin esa evidencia no se puede recomendar nada sobre el enlace local.",
      impact: "Habilita el resto de las recomendaciones sobre la red local.",
      benefit: "Sin esa medición no hay diagnóstico local posible.",
      risk: "Ninguno: la acción propuesta solo ejecuta una prueba de ping.",
      proposedChange: "Ejecutar «Ping al gateway» desde la pantalla de Diagnósticos.",
      reversible: true,
      requirements: ["Ejecutar «Ping al gateway» desde la pantalla de Diagnósticos."],
    });
  }

  const sources: OptimizationSource[] = (
    Object.keys(SOURCE_LABELS) as Array<keyof typeof SOURCE_LABELS>
  ).map((id) => {
    const fact = byId.get(id);

    return {
      id,
      status: fact === undefined ? "pendiente" : "conocido",
      observedAt: fact?.observedAt ?? null,
      detail:
        fact === undefined
          ? `${SOURCE_LABELS[id]}: sin ejecución exitosa.`
          : `${SOURCE_LABELS[id]}: última ejecución exitosa.`,
    };
  });

  sources.push({
    id: "devices.scan",
    status: facts.devices.observedAt === null ? "pendiente" : "conocido",
    observedAt: facts.devices.observedAt,
    detail:
      facts.devices.observedAt === null
        ? "Inventario local: todavía no se ejecutó un escaneo."
        : `Inventario local: ${facts.devices.present} de ${facts.devices.total} equipos presentes en el último escaneo.`,
  });

  sources.push({
    id: "routers.wan",
    status: facts.routers.length === 0 ? "pendiente" : "conocido",
    observedAt: facts.routers[0]?.observedAt ?? null,
    detail:
      facts.routers.length === 0
        ? "WAN de los equipos: todavía no hay una lectura guardada."
        : `WAN de los equipos: ${facts.routers
            .map((router) => `${router.label} ${router.wanIpv4 ?? "sin dato"}`)
            .join(" · ")}.`,
  });

  return {
    findings,
    sources,
    evaluatedAt: now.toISOString(),
    limitations:
      "Las recomendaciones se calculan solo con la última ejecución exitosa de cada prueba. No se aplicó ningún cambio en el router ni en Windows: toda acción queda a cargo de la persona.",
  };
}
