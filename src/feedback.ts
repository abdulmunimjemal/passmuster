import type { CheckResult, Failure, Feedback } from "./types.js";

/** Normalize a failing CheckResult into a message string. */
export function toMessage(result: Exclude<CheckResult, true>): string {
  return typeof result === "string" ? result : result.message;
}

/** Format a set of failures into feedback for the next generate attempt. */
export function buildFeedback(failures: Failure[]): Feedback {
  const lines = failures.map((f) => `- [${f.check}] ${f.message}`);
  const text =
    "The previous output failed these checks:\n" +
    `${lines.join("\n")}\n` +
    "Fix every issue above and produce a corrected output.";
  return { failures, text };
}
