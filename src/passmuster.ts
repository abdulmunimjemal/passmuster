import { PassMusterError } from "./errors.js";
import { buildFeedback, toMessage } from "./feedback.js";
import type { Attempt, Failure, Feedback, PassMusterOptions, PassMusterResult } from "./types.js";

/**
 * Generate a value, verify it against `checks`, and retry with feedback until it
 * passes or `maxAttempts` is reached.
 *
 * The loop is pure orchestration: `generate` (and any LLM-judge `complete`) are
 * your own functions, so passMuster never talks to a provider itself.
 */
export async function passMuster<T>(options: PassMusterOptions<T>): Promise<PassMusterResult<T>> {
  const {
    generate,
    checks,
    maxAttempts = 3,
    stopOnFirstFailure = false,
    throwOnFail = false,
    onAttempt,
  } = options;

  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError(`maxAttempts must be an integer >= 1, got ${maxAttempts}`);
  }

  const attempts: Array<Attempt<T>> = [];
  let feedback: Feedback | undefined;

  for (let n = 1; n <= maxAttempts; n++) {
    const value = await generate({ attempt: n, feedback });

    const failures: Failure[] = [];
    for (const c of checks) {
      const result = await c.run(value, { attempt: n });
      if (result !== true) {
        failures.push({ check: c.name, message: toMessage(result) });
        if (stopOnFirstFailure) break;
      }
    }

    const passed = failures.length === 0;
    const attempt: Attempt<T> = { attempt: n, value, failures, passed };
    attempts.push(attempt);
    onAttempt?.(attempt);

    if (passed) {
      return { ok: true, value, attempts, usedAttempts: n };
    }
    feedback = buildFeedback(failures);
  }

  if (throwOnFail) throw new PassMusterError(attempts);

  // Non-null: the loop runs at least once (maxAttempts >= 1).
  const last = attempts[attempts.length - 1] as Attempt<T>;
  return { ok: false, value: last.value, attempts, usedAttempts: attempts.length };
}
