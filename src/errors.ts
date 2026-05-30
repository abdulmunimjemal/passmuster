import type { Attempt } from "./types.js";

/** Thrown by `passMuster` when `throwOnFail` is set and no attempt passed. */
export class PassMusterError<T = unknown> extends Error {
  readonly attempts: Array<Attempt<T>>;

  constructor(attempts: Array<Attempt<T>>) {
    const last = attempts[attempts.length - 1];
    const reasons = last?.failures.map((f) => `[${f.check}] ${f.message}`).join("; ") ?? "unknown";
    super(`passMuster failed after ${attempts.length} attempt(s): ${reasons}`);
    this.name = "PassMusterError";
    this.attempts = attempts;
  }
}
