import { OUI_VENDORS } from "./oui-table.ts";

export type VendorLookup = {
  /** Fabricante del prefijo OUI; `null` si no está en la tabla curada. */
  readonly vendor: string | null;
  /**
   * MAC con el bit de administración local: el cliente la eligió (privacidad
   * de Wi-Fi) y no identifica a ningún fabricante por diseño.
   */
  readonly randomized: boolean;
};

const EMPTY: VendorLookup = { vendor: null, randomized: false };

/** Normaliza `aa:bb:cc:...` o `AA-BB-CC-...` a los seis dígitos del prefijo. */
export function ouiPrefix(mac: string): string | null {
  const hex = mac.replace(/[^0-9a-fA-F]/g, "").toUpperCase();
  return hex.length >= 6 ? hex.slice(0, 6) : null;
}

export function lookupVendor(mac: string): VendorLookup {
  const prefix = ouiPrefix(mac);
  if (prefix === null) return EMPTY;

  const firstOctet = Number.parseInt(prefix.slice(0, 2), 16);
  const randomized = (firstOctet & 0b0000_0010) !== 0;

  return {
    vendor: randomized ? null : (OUI_VENDORS[prefix] ?? null),
    randomized,
  };
}
