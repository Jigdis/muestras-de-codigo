const PRIVATE_RANGES: ReadonlyArray<{ readonly test: (octets: readonly number[]) => boolean }> = [
  { test: ([a]) => a === 10 },
  { test: ([a, b]) => a === 172 && b !== undefined && b >= 16 && b <= 31 },
  { test: ([a, b]) => a === 192 && b === 168 },
  { test: ([a, b]) => a === 100 && b !== undefined && b >= 64 && b <= 127 },
  { test: ([a, b]) => a === 169 && b === 254 },
  // Loopback también es local: una credencial nunca sale de la máquina.
  { test: ([a]) => a === 127 },
];

/**
 * Una IPv4 privada, compartida o de enlace local. Se usa tanto para decidir si
 * una credencial puede viajar como para leer la WAN declarada por un equipo.
 */
export function isPrivateIPv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;

  const octets = parts.map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : Number.NaN));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }

  return PRIVATE_RANGES.some((range) => range.test(octets));
}
