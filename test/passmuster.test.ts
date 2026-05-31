import { describe, expect, it, vi } from "vitest";
import { passMuster } from "../src/passmuster.js";
import { check } from "../src/check.js";
import { PassMusterError } from "../src/errors.js";
import type { GenerateArgs } from "../src/types.js";

const nonEmpty = check<string>("non-empty", (v) => v.length > 0 || "empty output");
const noTodo = check<string>("no-todo", (v) => !v.includes("TODO") || "contains TODO");

describe("passMuster", () => {
  it("passes on the first attempt when all checks pass", async () => {
    const generate = vi.fn(() => "all good");
    const result = await passMuster({ generate, checks: [nonEmpty, noTodo] });

    expect(result.ok).toBe(true);
    expect(result.value).toBe("all good");
    expect(result.usedAttempts).toBe(1);
    expect(result.attempts).toHaveLength(1);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("retries with feedback, then passes", async () => {
    const seen: GenerateArgs[] = [];
    const generate = (args: GenerateArgs) => {
      seen.push(args);
      return args.attempt === 1 ? "TODO finish this" : "done";
    };

    const result = await passMuster({ generate, checks: [noTodo], maxAttempts: 3 });

    expect(result.ok).toBe(true);
    expect(result.value).toBe("done");
    expect(result.usedAttempts).toBe(2);
    // First attempt gets no feedback; second receives the failure.
    expect(seen[0]?.feedback).toBeUndefined();
    expect(seen[1]?.feedback?.text).toContain("contains TODO");
    expect(seen[1]?.feedback?.failures[0]?.check).toBe("no-todo");
  });

  it("returns ok:false after exhausting maxAttempts", async () => {
    const generate = () => "TODO always";
    const result = await passMuster({ generate, checks: [noTodo], maxAttempts: 2 });

    expect(result.ok).toBe(false);
    expect(result.usedAttempts).toBe(2);
    expect(result.attempts).toHaveLength(2);
    expect(result.value).toBe("TODO always");
    expect(result.attempts[1]?.failures[0]?.message).toBe("contains TODO");
  });

  it("throws PassMusterError when throwOnFail is set", async () => {
    const generate = () => "";
    await expect(
      passMuster({ generate, checks: [nonEmpty], maxAttempts: 1, throwOnFail: true }),
    ).rejects.toBeInstanceOf(PassMusterError);

    try {
      await passMuster({ generate, checks: [nonEmpty], maxAttempts: 1, throwOnFail: true });
    } catch (err) {
      expect(err).toBeInstanceOf(PassMusterError);
      expect((err as PassMusterError).attempts).toHaveLength(1);
      expect((err as PassMusterError).message).toContain("non-empty");
    }
  });

  it("collects all failures by default, stops at first with stopOnFirstFailure", async () => {
    const both = () => "";
    const all = await passMuster({ generate: both, checks: [nonEmpty, noTodo], maxAttempts: 1 });
    // "" passes no-todo (no TODO) but fails non-empty → 1 failure here anyway.
    expect(all.attempts[0]?.failures).toHaveLength(1);

    const failTwo = check<string>("always-fail", () => "nope");
    const collected = await passMuster({
      generate: () => "",
      checks: [nonEmpty, failTwo],
      maxAttempts: 1,
    });
    expect(collected.attempts[0]?.failures).toHaveLength(2);

    const stopped = await passMuster({
      generate: () => "",
      checks: [nonEmpty, failTwo],
      maxAttempts: 1,
      stopOnFirstFailure: true,
    });
    expect(stopped.attempts[0]?.failures).toHaveLength(1);
  });

  it("calls onAttempt for every attempt", async () => {
    const onAttempt = vi.fn();
    await passMuster({ generate: () => "TODO", checks: [noTodo], maxAttempts: 3, onAttempt });
    expect(onAttempt).toHaveBeenCalledTimes(3);
    expect(onAttempt.mock.calls[0]?.[0].attempt).toBe(1);
  });

  it("supports object failure messages", async () => {
    const objCheck = check<string>("obj", () => ({ message: "structured reason", code: 42 }));
    const result = await passMuster({ generate: () => "x", checks: [objCheck], maxAttempts: 1 });
    expect(result.attempts[0]?.failures[0]?.message).toBe("structured reason");
  });

  it("rejects an invalid maxAttempts", async () => {
    await expect(passMuster({ generate: () => "x", checks: [], maxAttempts: 0 })).rejects.toBeInstanceOf(
      RangeError,
    );
  });

  it("awaits async generate and checks", async () => {
    const generate = async () => Promise.resolve("async value");
    const asyncCheck = check<string>("async", async (v) =>
      Promise.resolve(v === "async value" ? true : "mismatch"),
    );
    const result = await passMuster({ generate, checks: [asyncCheck] });
    expect(result.ok).toBe(true);
  });
});
