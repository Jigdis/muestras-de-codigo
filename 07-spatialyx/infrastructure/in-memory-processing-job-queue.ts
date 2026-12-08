import type { ProcessingJobQueue, ProcessingQueueEntry } from "../application/ports.js";

/**
 * FIFO queue of upload jobs (contract Phase 4 §11). Order is `createdAt`
 * ascending and, on ties, `jobId` ascending ordinal comparison. `enqueue` is
 * idempotent per jobId: a duplicated entry is silently dropped, so a
 * re-issued enqueue can never create a second execution. `peekNext` never
 * removes; `remove` withdraws an entry by jobId.
 */
export class InMemoryProcessingJobQueue implements ProcessingJobQueue {
  private readonly entries: ProcessingQueueEntry[] = [];
  private readonly byId = new Set<string>();

  get size(): number {
    return this.entries.length;
  }

  enqueue(entry: ProcessingQueueEntry): void {
    if (this.byId.has(entry.jobId)) return;
    const index = this.insertionIndex(entry);
    this.entries.splice(index, 0, entry);
    this.byId.add(entry.jobId);
  }

  peekNext(): ProcessingQueueEntry | null {
    const next = this.entries[0];
    return next === undefined ? null : { ...next };
  }

  remove(jobId: string): void {
    const index = this.entries.findIndex((entry) => entry.jobId === jobId);
    if (index === -1) return;
    this.entries.splice(index, 1);
    this.byId.delete(jobId);
  }

  private insertionIndex(entry: ProcessingQueueEntry): number {
    let low = 0;
    let high = this.entries.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      const current = this.entries[mid];
      if (current === undefined || compareQueueEntries(current, entry) <= 0) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    return low;
  }
}

/** Deterministic, portable ordering: createdAt, then jobId (Phase 4 §103). */
export function compareQueueEntries(a: ProcessingQueueEntry, b: ProcessingQueueEntry): number {
  if (a.createdAt < b.createdAt) return -1;
  if (a.createdAt > b.createdAt) return 1;
  if (a.jobId < b.jobId) return -1;
  if (a.jobId > b.jobId) return 1;
  return 0;
}
