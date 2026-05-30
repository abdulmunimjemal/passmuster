/**
 * passmuster — make LLM output pass muster.
 *
 * A tiny, model-agnostic verify-and-retry loop: generate → check → retry with
 * feedback until the output passes. Zero runtime dependencies.
 */

export { passMuster } from "./passmuster.js";
export { check, schemaCheck, judge } from "./check.js";
export type { JudgeOptions, StandardSchemaLike } from "./check.js";
export { buildFeedback, toMessage } from "./feedback.js";
export { PassMusterError } from "./errors.js";

export type {
  Check,
  CheckContext,
  CheckResult,
  Failure,
  Feedback,
  GenerateArgs,
  Attempt,
  PassMusterResult,
  PassMusterOptions,
} from "./types.js";
