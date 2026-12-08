import type { ProcessingJobRepository } from "../application/ports.js";
import type { ProcessingJob } from "../domain/processing-job.js";

function cloneJob(job: ProcessingJob): ProcessingJob {
  return {
    ...job,
    result: job.result === null ? null : { ...job.result },
    failure: job.failure === null ? null : { ...job.failure },
  };
}

/**
 * In-memory repository scoped to the composition that created it. Restarting or
 * rebuilding the application drops all jobs and separate compositions never
 * share state. Stored jobs are defensively copied so mutable references are
 * never exposed.
 */
export class InMemoryProcessingJobRepository implements ProcessingJobRepository {
  private readonly jobs = new Map<string, ProcessingJob>();

  save(job: ProcessingJob): Promise<void> {
    this.jobs.set(job.id, cloneJob(job));
    return Promise.resolve();
  }

  findById(id: string): Promise<ProcessingJob | null> {
    const job = this.jobs.get(id);
    return Promise.resolve(job === undefined ? null : cloneJob(job));
  }

  delete(id: string): Promise<void> {
    this.jobs.delete(id);
    return Promise.resolve();
  }
}
