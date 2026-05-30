import type { Check, CheckContext, CheckResult } from "./types.js";

/**
 * Define a check from a predicate. Return `true` to pass, or a string/object to
 * fail with a reason.
 *
 * ```ts
 * check("no-todos", (text) => !text.includes("TODO") || "output still contains TODO");
 * ```
 */
export function check<T>(
  name: string,
  fn: (value: T, ctx: CheckContext) => CheckResult | Promise<CheckResult>,
): Check<T> {
  return { name, run: fn };
}

/**
 * Minimal structural type for a Standard Schema (https://standardschema.dev).
 * Lets `schemaCheck` accept Zod / Valibot / ArkType etc. with no hard dependency.
 */
export interface StandardSchemaLike<Output = unknown> {
  readonly "~standard": {
    readonly validate: (value: unknown) => StandardResult<Output> | Promise<StandardResult<Output>>;
  };
}

type StandardResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<StandardIssue> };

interface StandardIssue {
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>;
}

function formatPath(path: StandardIssue["path"]): string {
  if (!path || path.length === 0) return "";
  return path
    .map((segment) => (typeof segment === "object" ? String(segment.key) : String(segment)))
    .join(".");
}

/**
 * A check that validates a value against any Standard Schema (Zod, Valibot,
 * ArkType, …). Reports schema issues as the failure reason.
 *
 * ```ts
 * import { z } from "zod";
 * schemaCheck(z.object({ title: z.string(), tags: z.array(z.string()) }));
 * ```
 */
export function schemaCheck<T>(schema: StandardSchemaLike, name = "schema"): Check<T> {
  return {
    name,
    run: async (value): Promise<CheckResult> => {
      const result = await schema["~standard"].validate(value);
      if (result.issues) {
        const reasons = result.issues.map((issue) => {
          const path = formatPath(issue.path);
          return path ? `${path}: ${issue.message}` : issue.message;
        });
        return reasons.join("; ") || "failed schema validation";
      }
      return true;
    },
  };
}

export interface JudgeOptions<T> {
  /** Build the judging prompt from the candidate value. */
  ask: (value: T) => string;
  /** Your model call. Returns the judge's raw text. */
  complete: (prompt: string) => string | Promise<string>;
  /**
   * Interpret the judge's response into a verdict. Defaults to: pass when the
   * response contains `PASS` (and not `FAIL`); otherwise fail with the response.
   */
  interpret?: (response: string) => CheckResult;
}

function defaultInterpret(response: string): CheckResult {
  const upper = response.toUpperCase();
  const says = (word: string) => new RegExp(`\\b${word}\\b`).test(upper);
  if (says("PASS") && !says("FAIL")) return true;
  return response.trim() || "judge returned FAIL";
}

/**
 * An LLM-as-judge check. Calls your `complete` with a prompt built from the
 * candidate, then interprets PASS/FAIL.
 *
 * ```ts
 * judge("answers-question", {
 *   ask: (out) => `Does this fully answer "${question}"? Reply PASS or FAIL: reason.\n\n${out}`,
 *   complete: (p) => myModel.complete(p),
 * });
 * ```
 */
export function judge<T>(name: string, options: JudgeOptions<T>): Check<T> {
  const interpret = options.interpret ?? defaultInterpret;
  return {
    name,
    run: async (value): Promise<CheckResult> => {
      const response = await options.complete(options.ask(value));
      return interpret(response);
    },
  };
}
