// Reduced contracts for the standalone sample; not the original full ports file.
import type { ProcessingJob } from "../domain/processing-job.js";
export interface ProcessingJobRepository {
  save(job: ProcessingJob): Promise<void>;
  findById(id: string): Promise<ProcessingJob | null>;
  delete(id: string): Promise<void>;
}
export type ProcessingQueueEntry = { jobId: string; createdAt: string };
export interface ProcessingJobQueue {
  enqueue(entry: ProcessingQueueEntry): void;
  peekNext(): ProcessingQueueEntry | null;
  remove(jobId: string): void;
}
