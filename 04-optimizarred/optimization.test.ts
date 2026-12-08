import { describe, expect, it } from "../test-support/expect.mjs";
import type { DiagnosticFact, OptimizationFacts } from "./evaluate.ts";
import { evaluateOptimization } from "./evaluate.ts";

const now = new Date("2026-01-15T12:00:00.000Z");

const healthy: OptimizationFacts = {
  diagnostics: [
    {
      diagnosticId: "gateway.ping",
      runId: "run-gateway",
      observedAt: "2026-01-15T11:00:00.000Z",
      metrics: [
        { key: "sent.count", value: 4, unit: "paquetes" },
        { key: "received.count", value: 4, unit: "paquetes" },
        { key: "loss.pct", value: 0, unit: "%" },
        { key: "latency.avg.ms", value: 3.3, unit: "ms" },
      ],
    },
    {
      diagnosticId: "reference.ping",
      runId: "run-reference",
      observedAt: "2026-01-15T11:00:05.000Z",
      metrics: [
        { key: "loss.pct", value: 0, unit: "%" },
        { key: "latency.avg.ms", value: 13.5, unit: "ms" },
      ],
    },
    {
      diagnosticId: "gateway.mtu",
      runId: "run-mtu",
      observedAt: "2026-01-15T11:00:10.000Z",
      metrics: [
        { key: "payload.bytes", value: 1472, unit: "bytes" },
        { key: "mtu.bytes", value: 1500, unit: "bytes" },
      ],
    },
    {
      diagnosticId: "nat.public-ip",
      runId: "run-nat",
      observedAt: "2026-01-15T11:00:15.000Z",
      metrics: [
        { key: "public.ip.present", value: 1, unit: "booleano" },
        { key: "cgnat.detected", value: 0, unit: "booleano" },
      ],
    },
    {
      diagnosticId: "dns.resolve",
      runId: "run-dns",
      observedAt: "2026-01-15T11:00:20.000Z",
      metrics: [{ key: "address.count", value: 2, unit: "direcciones" }],
    },
  ],
  devices: { present: 8, total: 9, observedAt: "2026-01-15T10:00:00.000Z" },
  routers: [
    {
      routerId: "demo-ont",
      label: "ONT de prueba",
      kind: "zte",
      wanIpv4: "203.0.113.10",
      observedAt: "2026-01-15T10:00:00.000Z",
    },
  ],
  publicIp: "203.0.113.10",
};

function withGateway(metrics: DiagnosticFact["metrics"]): OptimizationFacts {
  return {
    ...healthy,
    diagnostics: healthy.diagnostics.map((fact) =>
      fact.diagnosticId === "gateway.ping" ? { ...fact, metrics } : fact,
    ),
  };
}

describe("evaluateOptimization", () => {
  it("no inventa hallazgos cuando todo lo medido está en rango", () => {
    const report = evaluateOptimization(healthy, now);

    expect(report.findings).toEqual([]);
    expect(report.evaluatedAt).toBe(now.toISOString());
    expect(report.sources.every((source) => source.status === "conocido")).toBe(true);
    expect(report.limitations).toContain("No se aplicó ningún cambio");
  });

  it("marca pérdida alta y latencia alta hacia el gateway", () => {
    const report = evaluateOptimization(
      withGateway([
        { key: "sent.count", value: 4, unit: "paquetes" },
        { key: "received.count", value: 3, unit: "paquetes" },
        { key: "loss.pct", value: 25, unit: "%" },
        { key: "latency.avg.ms", value: 12, unit: "ms" },
      ]),
      now,
    );

    const loss = report.findings.find((finding) => finding.id === "gateway-loss");
    expect(loss?.severity).toBe("alta");
    expect(loss?.confidence).toBe("probable");
    expect(loss?.evidenceIds).toEqual(["run-gateway"]);
    expect(loss?.evidence).toContain("25%");
    expect(loss?.evidence).toContain("3 de 4");

    const latency = report.findings.find((finding) => finding.id === "gateway-latency");
    expect(latency?.severity).toBe("media");
    expect(latency?.confidence).toBe("probable");
    expect(latency?.requirements.length).toBeGreaterThan(0);
  });

  it("declara CGNAT como informativo y no reversible", () => {
    const facts: OptimizationFacts = {
      ...healthy,
      diagnostics: healthy.diagnostics.map((fact) =>
        fact.diagnosticId === "nat.public-ip"
          ? {
              ...fact,
              metrics: [
                { key: "public.ip.present", value: 1, unit: "booleano" },
                { key: "cgnat.detected", value: 1, unit: "booleano" },
              ],
            }
          : fact,
      ),
    };

    const report = evaluateOptimization(facts, now);
    const cgnat = report.findings.find((finding) => finding.id === "cgnat");

    expect(cgnat?.severity).toBe("informativa");
    expect(cgnat?.confidence).toBe("confirmado");
    expect(cgnat?.evidenceIds).toEqual(["run-nat"]);
    expect(cgnat?.reversible).toBe(false);
  });

  it("pide la medición que falta en vez de recomendar a ciegas", () => {
    const report = evaluateOptimization(
      {
        diagnostics: [],
        devices: { present: 0, total: 0, observedAt: null },
        routers: [],
        publicIp: null,
      },
      now,
    );

    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]?.id).toBe("no-gateway-evidence");
    expect(report.findings[0]?.confidence).toBe("pendiente");
    expect(report.findings[0]?.evidenceIds).toEqual([]);
    expect(report.sources.every((source) => source.status === "pendiente")).toBe(true);
  });

  it("detecta NAT del operador comparando la WAN del ONT con la IP pública", () => {
    const facts: OptimizationFacts = {
      ...healthy,
      publicIp: "203.0.113.10",
      routers: [
        {
          routerId: "demo-ont",
          label: "ONT de prueba",
          kind: "zte",
          wanIpv4: "10.99.7.20",
          observedAt: "2026-01-15T11:00:00.000Z",
        },
        {
          routerId: "demo-mesh",
          label: "Router de prueba",
          kind: "huawei",
          wanIpv4: "172.28.7.2",
          observedAt: "2026-01-15T11:00:00.000Z",
        },
      ],
    };

    const report = evaluateOptimization(facts, now);
    const carrier = report.findings.find((finding) => finding.id === "carrier-nat");

    expect(carrier?.severity).toBe("informativa");
    expect(carrier?.confidence).toBe("confirmado");
    expect(carrier?.evidence).toContain("10.99.7.20");
    expect(carrier?.evidence).toContain("203.0.113.10");
    expect(carrier?.evidenceIds).toEqual(["run-nat"]);
    expect(carrier?.reversible).toBe(false);
    expect(report.sources.find((source) => source.id === "routers.wan")?.status).toBe(
      "conocido",
    );
  });

  it("no acusa NAT del operador cuando la WAN del ONT es la IP pública", () => {
    const facts: OptimizationFacts = {
      ...healthy,
      publicIp: "203.0.113.10",
      routers: [
        {
          routerId: "demo-ont",
          label: "ONT de prueba",
          kind: "zte",
          wanIpv4: "203.0.113.10",
          observedAt: "2026-01-15T11:00:00.000Z",
        },
      ],
    };

    const report = evaluateOptimization(facts, now);

    expect(report.findings.find((finding) => finding.id === "carrier-nat")).toBeUndefined();
    expect(report.sources.find((source) => source.id === "routers.wan")?.status).toBe(
      "conocido",
    );
  });

  it("no concluye nada sobre el NAT si falta la IP pública o la WAN del ONT", () => {
    const withoutPublicIp = evaluateOptimization(
      {
        ...healthy,
        publicIp: null,
        routers: [
          {
            routerId: "demo-ont",
            label: "ONT de prueba",
            kind: "zte",
            wanIpv4: "10.99.7.20",
            observedAt: "2026-01-15T11:00:00.000Z",
          },
        ],
      },
      now,
    );

    expect(
      withoutPublicIp.findings.find((finding) => finding.id === "carrier-nat"),
    ).toBeUndefined();

    const withoutOnt = evaluateOptimization(
      { ...healthy, publicIp: "203.0.113.10", routers: [] },
      now,
    );

    expect(withoutOnt.findings.find((finding) => finding.id === "carrier-nat")).toBeUndefined();
    expect(withoutOnt.sources.find((source) => source.id === "routers.wan")?.status).toBe(
      "pendiente",
    );
  });

  it("usa solo la MTU observada cuando es menor a la estándar", () => {
    const facts: OptimizationFacts = {
      ...healthy,
      diagnostics: healthy.diagnostics.map((fact) =>
        fact.diagnosticId === "gateway.mtu"
          ? {
              ...fact,
              metrics: [
                { key: "payload.bytes", value: 1452, unit: "bytes" },
                { key: "mtu.bytes", value: 1480, unit: "bytes" },
              ],
            }
          : fact,
      ),
    };

    const report = evaluateOptimization(facts, now);
    const mtu = report.findings.find((finding) => finding.id === "mtu-reduced");

    expect(mtu?.severity).toBe("media");
    expect(mtu?.confidence).toBe("confirmado");
    expect(mtu?.evidenceIds).toEqual(["run-mtu"]);
    expect(mtu?.evidence).toContain("1480");
  });
});
