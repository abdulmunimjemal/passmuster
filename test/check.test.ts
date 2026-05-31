import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { check, judge, schemaCheck } from "../src/check.js";

describe("check", () => {
  it("wraps a predicate", async () => {
    const c = check<number>("positive", (n) => n > 0 || "must be positive");
    expect(await c.run(5, { attempt: 1 })).toBe(true);
    expect(await c.run(-1, { attempt: 1 })).toBe("must be positive");
  });
});

describe("schemaCheck", () => {
  const schema = z.object({
    title: z.string(),
    tags: z.array(z.string()),
  });

  it("passes a valid value", async () => {
    const c = schemaCheck(schema);
    expect(await c.run({ title: "hi", tags: ["a"] }, { attempt: 1 })).toBe(true);
  });

  it("reports issues with paths on an invalid value", async () => {
    const c = schemaCheck(schema);
    const result = await c.run({ title: 123, tags: "nope" }, { attempt: 1 });
    expect(result).not.toBe(true);
    expect(String(result)).toContain("title");
    expect(String(result)).toContain("tags");
  });

  it("uses a custom name", () => {
    expect(schemaCheck(schema, "payload").name).toBe("payload");
  });
});

describe("judge", () => {
  it("passes when the judge says PASS", async () => {
    const complete = vi.fn(async () => "PASS — looks correct");
    const c = judge<string>("grounded", { ask: (v) => `judge: ${v}`, complete });
    expect(await c.run("answer", { attempt: 1 })).toBe(true);
    expect(complete).toHaveBeenCalledWith("judge: answer");
  });

  it("fails and returns the judge text when it says FAIL", async () => {
    const complete = async () => "FAIL: not grounded in the source";
    const c = judge<string>("grounded", { ask: () => "?", complete });
    const result = await c.run("answer", { attempt: 1 });
    expect(result).toBe("FAIL: not grounded in the source");
  });

  it("does not pass when both PASS and FAIL appear", async () => {
    const complete = async () => "It does not PASS, this is a FAIL";
    const c = judge<string>("x", { ask: () => "?", complete });
    expect(await c.run("v", { attempt: 1 })).not.toBe(true);
  });

  it("honors a custom interpret", async () => {
    const complete = async () => "score: 0.9";
    const c = judge<string>("score", {
      ask: () => "?",
      complete,
      interpret: (r) => (Number(r.split(":")[1]) >= 0.8 ? true : `too low: ${r}`),
    });
    expect(await c.run("v", { attempt: 1 })).toBe(true);
  });
});
