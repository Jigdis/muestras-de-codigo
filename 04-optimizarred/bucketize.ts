import type { MonitoringPoint } from "./contracts.ts";
import type { SamplePoint } from "./contracts.ts";

/**
 * Agrupa muestras crudas en ventanas fijas alineadas al reloj. El punto
 * resultante es el promedio y declara cuántas muestras lo forman: un agregado
 * sin número de muestras no se puede auditar.
 */
export function bucketize(
  points: readonly SamplePoint[],
  bucketMinutes: number,
): MonitoringPoint[] {
  if (bucketMinutes <= 0) {
    return points.map((point) => ({ at: point.at, value: point.value, samples: 1 }));
  }

  const sizeMs = bucketMinutes * 60_000;
  const buckets = new Map<number, { sum: number; count: number }>();

  for (const point of points) {
    const start = Math.floor(Date.parse(point.at) / sizeMs) * sizeMs;
    const bucket = buckets.get(start) ?? { sum: 0, count: 0 };
    bucket.sum += point.value;
    bucket.count += 1;
    buckets.set(start, bucket);
  }

  return [...buckets.entries()]
    .sort(([left], [right]) => left - right)
    .map(([start, bucket]) => ({
      at: new Date(start).toISOString(),
      value: Math.round((bucket.sum / bucket.count) * 100) / 100,
      samples: bucket.count,
    }));
}
