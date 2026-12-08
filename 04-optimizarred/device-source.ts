export type AdapterMedium = "ethernet" | "wifi" | "desconocido";

export type LocalAdapter = {
  readonly name: string;
  readonly description: string;
  readonly mac: string | null;
  readonly status: string;
  readonly speedBps: number;
  readonly media: AdapterMedium;
};

export type LocalNeighbor = {
  readonly ip: string;
  readonly mac: string;
  readonly state: string;
  readonly interfaceAlias: string;
};

/** Vecino ARP enriquecido con evidencia que no viene de Windows. */
export type ObservedNeighbor = LocalNeighbor & {
  /** Fabricante resuelto por OUI; `null` si no está en la tabla curada. */
  readonly vendor: string | null;
  /** La MAC es elegida por el cliente: no identifica fabricante. */
  readonly randomized: boolean;
};

/** Foto de lo que Windows ve del segmento local en un momento dado. */
export type DeviceScan = {
  readonly adapters: readonly LocalAdapter[];
  readonly hostIpv4: readonly string[];
  readonly neighbors: readonly LocalNeighbor[];
  readonly gateway: string | null;
};

/** El mismo segmento, con el fabricante de cada vecino ya resuelto. */
export type ObservedScan = {
  readonly adapters: readonly LocalAdapter[];
  readonly hostIpv4: readonly string[];
  readonly neighbors: readonly ObservedNeighbor[];
  readonly gateway: string | null;
};

export type DeviceScanResult =
  | { readonly ok: true; readonly value: DeviceScan }
  | { readonly ok: false; readonly errorCode: string };

/** Fuente de dispositivos observables; la implementación real usa Windows. */
export type DeviceSource = {
  scan(options: {
    readonly timeoutMs: number;
    readonly signal?: AbortSignal;
  }): Promise<DeviceScanResult>;
};
