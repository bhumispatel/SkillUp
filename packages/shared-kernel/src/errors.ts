/**
 * Thrown by repositories when an aggregate was changed by someone else since it was loaded
 * (optimistic concurrency). Callers may reload and retry.
 */
export class ConcurrencyError extends Error {
  constructor(aggregate: string, id: string) {
    super(`${aggregate} ${id} was modified concurrently. Reload and retry.`);
    this.name = "ConcurrencyError";
  }
}
