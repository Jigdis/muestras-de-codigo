import type { RouterReading, TopologyLink, TopologyNode } from "./contracts.ts";
import { lookupVendor } from "./lookup-vendor.ts";
import type { ObservedScan } from "./device-source.ts";

/** Lectura guardada de un equipo; `null` cuando todavía no se abrió sesión. */
export type TopologyRouterReading = {
  readonly id: string;
  readonly kind: "zte" | "huawei";
  readonly label: string;
  readonly reading: RouterReading | null;
};

export type BuildTopologyInput = {
  readonly scan: ObservedScan;
  readonly aliases: ReadonlyMap<string, string>;
  readonly routers: readonly TopologyRouterReading[];
};

export type TopologySnapshot = {
  readonly nodes: TopologyNode[];
  readonly links: TopologyLink[];
};

/** /24 del gateway: es la red a la que pertenece la ruta predeterminada. */
function subnetOf(ip: string): string | null {
  const parts = ip.split(".");
  return parts.length === 4 ? parts.slice(0, 3).join(".") : null;
}

function networkLabel(ip: string | null, homeSubnet: string | null): string | null {
  const subnet = ip === null ? null : subnetOf(ip);
  if (subnet === null) return null;

  return subnet === homeSubnet
    ? `Red del gateway (${subnet}.0/24)`
    : `Otra red observada (${subnet}.0/24)`;
}

function shortMac(mac: string): string {
  return mac.slice(-5);
}

/**
 * Etiqueta de un dispositivo con la mejor identidad disponible, en este orden:
 * tu alias, el nombre que declara el router, el fabricante por OUI, y si no hay
 * nada, la advertencia de MAC aleatoria o "sin identificar". Nunca se inventa.
 */
function deviceLabel(input: {
  readonly alias: string | undefined;
  readonly declaredName: string | null;
  readonly vendor: string | null;
  readonly randomized: boolean;
  readonly mac: string;
}): string {
  if (input.alias !== undefined) return input.alias;
  if (input.declaredName !== null && input.declaredName !== "") return input.declaredName;
  if (input.vendor !== null) return `${input.vendor} · ${shortMac(input.mac)}`;
  return input.randomized
    ? `MAC aleatoria · ${shortMac(input.mac)}`
    : `Sin identificar · ${shortMac(input.mac)}`;
}

function mediumOf(interfaceType: string | null, frequency: string | null): TopologyLink["medium"] {
  const value = `${interfaceType ?? ""} ${frequency ?? ""}`.toLowerCase();
  if (value.includes("ghz")) return "wifi";
  if (value.includes("ethernet")) return "ethernet";
  return "desconocido";
}

/**
 * Construye la cadena real, no una estrella de vecinos: Internet, equipo de
 * acceso, router de la LAN, nodo de malla, este equipo y los clientes. Cada nodo
 * y arista conserva su confianza; los clientes solo se cuelgan de un nodo cuando
 * el controlador los lista ahí.
 */
export function buildTopology({ scan, aliases, routers }: BuildTopologyInput): TopologySnapshot {
  const nodes: TopologyNode[] = [];
  const links: TopologyLink[] = [];

  const access = routers.find((router) => router.kind === "zte" && router.reading !== null) ?? null;
  const lan = routers.find((router) => router.kind === "huawei" && router.reading !== null) ?? null;
  const accessReading = access?.reading ?? null;
  const lanReading = lan?.reading ?? null;

  const gateway = scan.gateway;
  const homeSubnet = gateway === null ? null : subnetOf(gateway);
  const hostAddress =
    scan.hostIpv4.find((ip) => subnetOf(ip) === homeSubnet) ?? scan.hostIpv4[0] ?? null;

  const gatewayNeighbor =
    gateway === null ? undefined : scan.neighbors.find((entry) => entry.ip === gateway);
  const gatewayLookup = gatewayNeighbor ? lookupVendor(gatewayNeighbor.mac) : null;
  const gatewayVendor = gatewayLookup?.vendor ?? null;

  // 0 · Internet: el gateway del operador lo declara el ONT en su WAN.
  const ispAddress = accessReading?.wan?.gateway ?? null;
  if (ispAddress !== null) {
    nodes.push({
      id: "isp",
      kind: "isp",
      tier: 0,
      label: "Internet",
      address: ispAddress,
      confidence: "observado",
      detail: `Salida declarada por el ${access?.label ?? "equipo de acceso"} en su WAN (${
        accessReading?.wan?.mode ?? "modo sin dato"
      }). La IP pública se consulta en Optimización.`,
      vendor: null,
      mac: null,
      randomized: false,
      hostname: null,
      network: null,
    });
  }

  // 1 · Equipo de acceso (ONT).
  const ontAddress = lanReading?.wan?.gateway ?? null;
  if (accessReading !== null || ontAddress !== null) {
    nodes.push({
      id: "ont",
      kind: "ont",
      tier: 1,
      label: access?.label ?? "Equipo de acceso",
      address: ontAddress,
      confidence: accessReading === null ? "inferido" : "observado",
      detail:
        accessReading === null
          ? "El router declara un gateway WAN aguas arriba, pero no hay lectura guardada de ese equipo."
          : `${accessReading.device?.model ?? "modelo sin dato"} · firmware ${
              accessReading.device?.firmware ?? "sin dato"
            } · WAN ${accessReading.wan?.ipv4 ?? "sin dato"} (${
              accessReading.wan?.mode ?? "modo sin dato"
            }).`,
      vendor: null,
      mac: null,
      randomized: false,
      hostname: null,
      network: null,
    });
  }

  // 2 · Router de la LAN: el que responde la ruta predeterminada.
  if (gateway !== null) {
    nodes.push({
      id: "gateway",
      kind: "gateway",
      tier: 2,
      label: gatewayVendor === null ? "Router de la LAN" : `Router de la LAN · ${gatewayVendor}`,
      address: gateway,
      confidence: "observado",
      detail:
        lanReading === null
          ? "Responde la ruta predeterminada; no hay lectura guardada de este equipo."
          : `${lanReading.device?.model ?? "modelo sin dato"} · firmware ${
              lanReading.device?.firmware ?? "sin dato"
            } · ${lanReading.clients.length} clientes declarados · WAN ${
              lanReading.wan?.ipv4 ?? "sin dato"
            }.`,
      vendor: gatewayVendor,
      mac: gatewayNeighbor?.mac ?? null,
      randomized: false,
      hostname: null,
      network: networkLabel(gateway, homeSubnet),
    });
  }

  // 3 · Nodo de malla: el controlador lo declara con tipo `Device`.
  const meshPeer = lanReading?.mesh.find((node) => node.type === "Device") ?? null;
  const meshId = meshPeer === null ? null : `mesh:${meshPeer.mac.toLowerCase()}`;
  const meshClients = new Set(meshPeer?.clients.map((client) => client.mac.toLowerCase()) ?? []);

  if (meshPeer !== null && meshId !== null) {
    const peerIp =
      lanReading?.clients.find(
        (client) => client.mac?.toLowerCase() === meshPeer.mac.toLowerCase(),
      )?.ip ?? null;

    nodes.push({
      id: meshId,
      kind: "mesh",
      tier: 3,
      label: `Nodo de malla · ${shortMac(meshPeer.mac)}`,
      address: peerIp,
      confidence: "observado",
      detail: `${meshPeer.active ? "activo" : "inactivo"} · ${meshPeer.clients.length} equipos listados bajo este nodo · MAC ${meshPeer.mac}.`,
      vendor: null,
      mac: meshPeer.mac,
      randomized: false,
      hostname: null,
      network: networkLabel(peerIp, homeSubnet),
    });
  }

  // 4 · Este equipo.
  nodes.push({
    id: "host",
    kind: "host",
    tier: 4,
    label: "Este equipo",
    address: hostAddress,
    confidence: "observado",
    detail:
      hostAddress === null
        ? "Windows no informó una dirección IPv4 en la red del gateway."
        : `Dirección ${hostAddress} en la red del gateway. Las demás direcciones locales pertenecen a adaptadores virtuales o sin DHCP y no describen esta red.`,
    vendor: null,
    mac: null,
    randomized: false,
    hostname: null,
    network: networkLabel(hostAddress, homeSubnet),
  });

  if (gateway !== null) {
    links.push({
      id: "link-host-gateway",
      from: "host",
      to: "gateway",
      medium: "desconocido",
      confidence: "observado",
      evidence:
        "Ruta 0.0.0.0/0 presente en la tabla de rutas de Windows. El adaptador no informa a qué nodo de la malla está asociado este equipo.",
    });
  }

  if (ispAddress !== null && nodes.some((node) => node.id === "ont")) {
    links.push({
      id: "link-ont-isp",
      from: "ont",
      to: "isp",
      medium: "ethernet",
      confidence: "observado",
      evidence: `El ${access?.label ?? "equipo de acceso"} declara gateway WAN ${ispAddress}.`,
    });
  }

  if (nodes.some((node) => node.id === "ont") && gateway !== null) {
    links.push({
      id: "link-gateway-ont",
      from: "gateway",
      to: "ont",
      medium: "ethernet",
      confidence: lanReading?.wan?.gateway === ontAddress ? "observado" : "inferido",
      evidence:
        lanReading?.wan?.gateway === ontAddress
          ? `El router declara WAN ${lanReading.wan?.ipv4 ?? "sin dato"} con gateway ${ontAddress}.`
          : "El router declara una WAN aguas arriba del equipo de acceso.",
    });
  }

  if (meshId !== null) {
    links.push({
      id: `link-gateway-${meshId}`,
      from: "gateway",
      to: meshId,
      medium: "wifi",
      confidence: "observado",
      evidence:
        "El controlador de la malla lista este equipo como nodo en su topología; no se observó el medio físico del enlace.",
    });
  }

  // 5 · Clientes declarados por el controlador.
  const seen = new Set<string>();

  for (const client of lanReading?.clients ?? []) {
    const mac = client.mac?.toLowerCase() ?? null;
    if (mac === null || seen.has(mac)) continue;
    if (client.ip !== null && client.ip === hostAddress) continue;
    seen.add(mac);

    const id = `client:${mac}`;
    const attachedToMesh = meshClients.has(mac);
    const medium = mediumOf(client.medium, client.frequency);

    nodes.push({
      id,
      kind: "device",
      tier: 5,
      label: deviceLabel({
        alias: aliases.get(mac),
        declaredName: client.name,
        vendor: null,
        randomized: false,
        mac,
      }),
      address: client.ip,
      confidence: "observado",
      detail: `MAC ${mac} · ${client.medium ?? client.frequency ?? "medio sin dato"}${
        client.guest ? " · red de invitados" : ""
      } · declarado por ${lan?.label ?? "el router"}.`,
      vendor: null,
      mac,
      randomized: false,
      hostname: client.name,
      network: networkLabel(client.ip, homeSubnet),
    });

    links.push({
      id: `link-${mac}`,
      from: attachedToMesh && meshId !== null ? meshId : "gateway",
      to: id,
      medium,
      confidence: attachedToMesh ? "observado" : "inferido",
      evidence: attachedToMesh
        ? `El controlador lista este equipo bajo el nodo ${meshPeer?.mac ?? "de malla"}.`
        : "El controlador lo declara en su tabla de hosts, sin indicar a qué nodo está asociado.",
    });
  }

  // Vecinos ARP que el router no declaró: existen, pero no se inventa su nombre.
  for (const neighbor of scan.neighbors) {
    const mac = neighbor.mac.toLowerCase();
    if (neighbor.ip === gateway) continue;
    if (seen.has(mac)) continue;
    if (subnetOf(neighbor.ip) !== homeSubnet) continue;
    if (meshPeer !== null && mac === meshPeer.mac.toLowerCase()) continue;
    seen.add(mac);

    const adapter = scan.adapters.find((entry) => entry.name === neighbor.interfaceAlias);
    const id = `device:${mac}`;

    nodes.push({
      id,
      kind: "device",
      tier: 5,
      label: deviceLabel({
        alias: aliases.get(mac),
        declaredName: null,
        vendor: neighbor.vendor,
        randomized: neighbor.randomized,
        mac,
      }),
      address: neighbor.ip,
      confidence: "observado",
      detail: `MAC ${mac} · ${
        neighbor.vendor === null
          ? neighbor.randomized
            ? "MAC aleatoria: no identifica fabricante por diseño"
            : "fabricante sin identificar"
          : `fabricante ${neighbor.vendor} por prefijo OUI`
      } · vecino ARP, el router no lo declara en su tabla de hosts.`,
      vendor: neighbor.vendor,
      mac,
      randomized: neighbor.randomized,
      hostname: null,
      network: networkLabel(neighbor.ip, homeSubnet),
    });

    links.push({
      id: `link-${mac}`,
      from: "gateway",
      to: id,
      medium: adapter?.media === "wifi" ? "wifi" : adapter?.media === "ethernet" ? "ethernet" : "desconocido",
      confidence: "inferido",
      evidence: `Vecino ARP ${neighbor.ip} en la interfaz ${neighbor.interfaceAlias}; no se observó el puerto ni el nodo al que está asociado.`,
    });
  }

  return { nodes, links };
}
