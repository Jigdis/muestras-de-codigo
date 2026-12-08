export type ProcessingJobStatus = "CREATED" | "PROCESSING" | "COMPLETED" | "FAILED";

export type SimulationResult = {
  processor: "fake";
  simulated: true;
};

export type BlenderProcessResult = {
  processor: "blender";
  contractVersion: 1;
};

export type ProcessingResult = SimulationResult | BlenderProcessResult;

/** Stable public failure codes of the processing pipeline (contract Phase 4 §7). */
export type ProcessingFailureCode =
  | "SIMULATION_FAILED"
  | "PROCESS_EXECUTABLE_NOT_FOUND"
  | "PROCESS_TIMEOUT"
  | "PROCESS_CANCELLED"
  | "PROCESS_EXIT_NON_ZERO"
  | "PROCESS_RESULT_MISSING"
  | "PROCESS_RESULT_INVALID"
  | "PROCESS_RESULT_TOO_LARGE"
  | "PROCESS_IO_ERROR";

/**
 * Constant safe messages of the public failure catalog. They never contain
 * exit codes, stdout/stderr, executable names, arguments, paths, errno,
 * stacks, native messages or PIDs (contract Phase 4 §7).
 */
export const PROCESSING_FAILURE_MESSAGES: Record<ProcessingFailureCode, string> = {
  SIMULATION_FAILED: "The processing simulation failed.",
  PROCESS_EXECUTABLE_NOT_FOUND: "The processing executable is not available.",
  PROCESS_TIMEOUT: "Processing exceeded the allowed execution time.",
  PROCESS_CANCELLED: "Processing was cancelled.",
  PROCESS_EXIT_NON_ZERO: "The processing executable exited unsuccessfully.",
  PROCESS_RESULT_MISSING: "The processing result was not produced.",
  PROCESS_RESULT_INVALID: "The processing result is invalid.",
  PROCESS_RESULT_TOO_LARGE: "The processing result exceeds the allowed size.",
  PROCESS_IO_ERROR: "A processing I/O error occurred.",
};

export type ProcessingFailure = {
  code: ProcessingFailureCode;
  message: string;
};

/** Builds a failure with its contractual literal message. */
export function processingFailure(code: ProcessingFailureCode): ProcessingFailure {
  return { code, message: PROCESSING_FAILURE_MESSAGES[code] };
}

/**
 * Public processing job. The structural invariants of Phase 4 §6.4 are
 * enforced by the operations below, never by plain object construction:
 *
 * CREATED/PROCESSING -> result null AND failure null
 * COMPLETED          -> result non-null AND failure null
 * FAILED             -> result null AND failure non-null
 */
export type ProcessingJob = {
  id: string;
  fileName: string;
  status: ProcessingJobStatus;
  result: ProcessingResult | null;
  failure: ProcessingFailure | null;
  createdAt: string;
  updatedAt: string;
};

/** Error codes produced by the domain itself; not part of the HTTP catalog. */
export type DomainErrorCode = "INVALID_STATE_TRANSITION";

export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}

const allowedTransitions: Record<ProcessingJobStatus, readonly ProcessingJobStatus[]> = {
  CREATED: ["PROCESSING", "FAILED"],
  PROCESSING: ["COMPLETED", "FAILED"],
  COMPLETED: [],
  FAILED: [],
};

function assertTransition(job: ProcessingJob, target: ProcessingJobStatus, now: string): void {
  if (!allowedTransitions[job.status].includes(target)) {
    throw new DomainError(
      "INVALID_STATE_TRANSITION",
      `Cannot transition processing job from ${job.status} to ${target}.`,
    );
  }
  if (now < job.createdAt) {
    throw new DomainError("INVALID_STATE_TRANSITION", "updatedAt cannot be before createdAt.");
  }
}

/**
 * Creates a job in CREATED with a null result, a null failure and equal
 * creation/update stamps. Only ids, file names and timestamps provided by the
 * caller are used.
 */
export function createProcessingJob(input: {
  id: string;
  fileName: string;
  now: string;
}): ProcessingJob {
  return {
    id: input.id,
    fileName: input.fileName,
    status: "CREATED",
    result: null,
    failure: null,
    createdAt: input.now,
    updatedAt: input.now,
  };
}

/**
 * CREATED -> PROCESSING. The transition keeps both payloads null so the
 * invariant "PROCESSING has no result and no failure" holds structurally.
 * COMPLETED and FAILED remain terminal: any other source or target throws
 * INVALID_STATE_TRANSITION without mutating the input job.
 */
export function startProcessingJob(job: ProcessingJob, now: string): ProcessingJob {
  assertTransition(job, "PROCESSING", now);
  return { ...job, status: "PROCESSING", result: null, failure: null, updatedAt: now };
}

/**
 * PROCESSING -> COMPLETED with the processing result. The failure is always
 * cleared so the invariant "COMPLETED has failure null" holds structurally.
 */
export function completeProcessingJob(
  job: ProcessingJob,
  result: ProcessingResult,
  now: string,
): ProcessingJob {
  assertTransition(job, "COMPLETED", now);
  return { ...job, status: "COMPLETED", result, failure: null, updatedAt: now };
}

/**
 * CREATED|PROCESSING -> FAILED with a public failure. The result is always
 * cleared so the invariant "FAILED has result null" holds structurally.
 */
export function failProcessingJob(
  job: ProcessingJob,
  failure: ProcessingFailure,
  now: string,
): ProcessingJob {
  assertTransition(job, "FAILED", now);
  return { ...job, status: "FAILED", result: null, failure, updatedAt: now };
}
