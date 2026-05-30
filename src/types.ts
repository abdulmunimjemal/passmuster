/** A check's verdict: `true` to pass, or a reason (string / object) to fail. */
export type CheckResult = true | string | { message: string; [key: string]: unknown };

export interface CheckContext {
  /** 1-based attempt number this check is running for. */
  attempt: number;
}

/** A single named verifier over a value of type `T`. */
export interface Check<T> {
  name: string;
  run: (value: T, ctx: CheckContext) => CheckResult | Promise<CheckResult>;
}

/** A failed check on a given attempt. */
export interface Failure {
  check: string;
  message: string;
}

/** Feedback handed to the next `generate` call so the model can self-correct. */
export interface Feedback {
  failures: Failure[];
  /** Pre-formatted text, ready to splice into a prompt. */
  text: string;
}

/** What `generate` receives each attempt. */
export interface GenerateArgs {
  /** 1-based attempt number. */
  attempt: number;
  /** Failures from the previous attempt; `undefined` on the first attempt. */
  feedback?: Feedback;
}

/** The record of one generate-and-check cycle. */
export interface Attempt<T> {
  attempt: number;
  value: T;
  failures: Failure[];
  passed: boolean;
}

/** The outcome of `passMuster`. */
export interface PassMusterResult<T> {
  /** True when an attempt passed every check. */
  ok: boolean;
  /** The passing value, or the last attempt's value if none passed. */
  value: T;
  attempts: Attempt<T>[];
  usedAttempts: number;
}

export interface PassMusterOptions<T> {
  /** Produce a candidate value. Called once per attempt, with feedback after the first. */
  generate: (args: GenerateArgs) => T | Promise<T>;
  /** Checks every candidate must satisfy. */
  checks: Array<Check<T>>;
  /** Max generate attempts. Default `3`. */
  maxAttempts?: number;
  /** Stop running checks at the first failure each attempt (default: run all, for richer feedback). */
  stopOnFirstFailure?: boolean;
  /** Throw a `PassMusterError` instead of returning `{ ok: false }`. Default `false`. */
  throwOnFail?: boolean;
  /** Called after each attempt is evaluated — useful for logging. */
  onAttempt?: (attempt: Attempt<T>) => void;
}
