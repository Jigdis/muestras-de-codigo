// Reconstructed example. Persistence in the real system is out of scope.
export function createContributions() {
  const attempts = new Map();
  return (actor, key, { stopId, correction }) => {
    if (!actor?.trim() || !key?.trim() || !stopId?.trim() || !correction?.trim()) {
      throw new TypeError("Missing attempt or correction data");
    }
    const id = JSON.stringify([actor, key]);
    // An explicit field order yields the same signature after a retry.
    const intent = JSON.stringify([stopId, correction.trim()]);
    const previous = attempts.get(id);
    if (previous) {
      if (previous.intent !== intent) throw new Error("Same key, different contribution");
      return previous.result;
    }
    const result = Object.freeze({ id: attempts.size + 1, stopId, correction: correction.trim() });
    attempts.set(id, { intent, result });
    return result;
  };
}
