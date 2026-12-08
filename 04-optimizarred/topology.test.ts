import { describe, expect, it } from "../test-support/expect.mjs";
import type { RouterReading } from "./contracts.ts";
import {
  buildTopology,
  type TopologyRouterReading,
} from "./build-topology.ts";
import type { ObservedScan } from "./device-source.ts";

const scan: ObservedScan = {
  gateway: "172.28.8.1",
  hostIpv4: ["172.29.4.1", "169.254.20.20", "172.28.8.15"],
  adapters: [
    {
      name: "Wi-Fi",
      description: "Wi-Fi de prueba",
      mac: "00:00:5e:00:00:01",
      status: "Up",
      speedBps: 1_200_000_000,
      media: "wifi",
    },
  ],
  neighbors: [
    { ip: "172.28.8.1", mac: "00:00:5e:00:00:02", state: "Reachable", interfaceAlias: "Wi-Fi" },
    { ip: "172.28.9.1", mac: "00:00:5e:00:00:03", state: "Stale", interfaceAlias: "Wi-Fi" },
    { ip: "172.28.8.26", mac: "00:00:5e:00:00:04", state: "Stale", interfaceAlias: "Wi-Fi" },
  ].map((neighbor) => ({ ...neighbor, vendor: null, randomized: false })),
};

function reading(overrides: Partial<RouterReading> = {}): RouterReading {
  return {
    collectedAt: "2026-01-15T21:38:00.000Z",
    loginUrl: "http://router.example.invalid/",
    capabilities: [],
    pageTitles: [],
    server: null,
    device: { model: "Router sintético", hardware: "VER.A", firmware: "test-1", uptimeSeconds: 20_000 },
    wan: { ipv4: "172.28.7.2", gateway: "172.28.7.1", mode: "DHCP", dns: [] },
    clients: [
      {
        name: "Pantalla de prueba",
        mac: "00:00:5e:00:00:05",
        ip: "172.28.8.21",
        online: true,
        medium: "5GHz",
        frequency: "5GHz",
        guest: false,
        hilink: false,
        manufacturer: null,
        downRateKbps: null,
        upRateKbps: null,
        rxKilobytes: null,
        txKilobytes: null,
        leaseSeconds: null,
      },
      {
        name: "Este equipo",
        mac: "00:00:5e:00:00:01",
        ip: "172.28.8.15",
        online: true,
        medium: "5GHz",
        frequency: "5GHz",
        guest: false,
        hilink: false,
        manufacturer: null,
        downRateKbps: null,
        upRateKbps: null,
        rxKilobytes: null,
        txKilobytes: null,
        leaseSeconds: null,
      },
    ],
    mesh: [
      {
        mac: "00:00:5e:00:00:03",
        type: "Device",
        active: true,
        clients: [{ mac: "00:00:5e:00:00:05", name: "Pantalla de prueba", active: true }],
      },
    ],
    sections: [],
    ...overrides,
  };
}

const lan: TopologyRouterReading = {
  id: "demo-mesh",
  kind: "huawei",
  label: "Router de prueba",
  reading: reading(),
};

const ont: TopologyRouterReading = {
  id: "demo-ont",
  kind: "zte",
  label: "ONT de prueba",
  reading: reading({
    device: { model: "ONT sintética", hardware: "V9.0", firmware: "test-2", uptimeSeconds: 19_000 },
    wan: { ipv4: "100.64.7.20", gateway: "100.64.7.1", mode: "route", dns: [] },
    clients: [],
    mesh: [],
  }),
};

describe("buildTopology", () => {
  it("arma la cadena real por capas, no una estrella de vecinos", () => {
    const topology = buildTopology({ scan, aliases: new Map(), routers: [lan, ont] });
    const byId = new Map(topology.nodes.map((node) => [node.id, node] as const));

    expect(byId.get("isp")?.address).toBe("100.64.7.1");
    expect(byId.get("isp")?.tier).toBe(0);
    expect(byId.get("ont")?.address).toBe("172.28.7.1");
    expect(byId.get("ont")?.tier).toBe(1);
    expect(byId.get("gateway")?.tier).toBe(2);
    expect(byId.get("mesh:00:00:5e:00:00:03")?.tier).toBe(3);
    expect(byId.get("host")?.address).toBe("172.28.8.15");
    expect(byId.get("host")?.tier).toBe(4);

    expect(topology.links.map((link) => `${link.from}->${link.to}`)).toEqual(
      expect.arrayContaining([
        "ont->isp",
        "gateway->ont",
        "gateway->mesh:00:00:5e:00:00:03",
        "host->gateway",
      ]),
    );
  });

  it("cuelga el cliente del nodo que el controlador declara", () => {
    const topology = buildTopology({ scan, aliases: new Map(), routers: [lan, ont] });

    const tv = topology.nodes.find((node) => node.mac === "00:00:5e:00:00:05");
    expect(tv?.tier).toBe(5);
    expect(tv?.label).toBe("Pantalla de prueba");

    const link = topology.links.find((candidate) => candidate.to === tv?.id);
    expect(link?.from).toBe("mesh:00:00:5e:00:00:03");
    expect(link?.confidence).toBe("observado");
  });

  it("no duplica a este equipo como cliente ni inventa el nombre de un vecino ARP", () => {
    const topology = buildTopology({ scan, aliases: new Map(), routers: [lan, ont] });

    expect(topology.nodes.some((node) => node.address === "172.28.8.15" && node.kind === "device")).toBe(
      false,
    );

    const arpOnly = topology.nodes.find((node) => node.mac === "00:00:5e:00:00:04");
    expect(arpOnly?.label).toBe("Sin identificar · 00:04");
    expect(arpOnly?.detail).toContain("el router no lo declara");
    expect(arpOnly?.randomized).toBe(false);

    // El vecino ARP del nodo de malla no se agrega como cliente suelto.
    expect(topology.nodes.some((node) => node.address === "172.28.9.1")).toBe(false);
  });

  it("sin lecturas guardadas se queda con lo que vio este equipo", () => {
    const topology = buildTopology({ scan, aliases: new Map(), routers: [] });

    expect(topology.nodes.map((node) => node.kind)).toEqual(["gateway", "host", "device"]);
    expect(topology.nodes.find((node) => node.kind === "gateway")?.detail).toContain(
      "no hay lectura guardada",
    );
  });
});
