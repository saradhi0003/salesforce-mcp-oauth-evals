import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("eval suite", () => {
  it("writes a pass-rate result and badge", () => {
    execFileSync("npx", ["tsx", "evals/run.ts"], {
      cwd: process.cwd(),
      stdio: "pipe",
      env: { ...process.env, SALESFORCE_MODE: "mock" },
    });
    const results = JSON.parse(readFileSync("evals/results.json", "utf8")) as {
      passed: number;
      total: number;
      passRate: number;
    };
    const badge = JSON.parse(readFileSync("badges/eval-pass-rate.json", "utf8")) as {
      message: string;
    };
    expect(results.total).toBeGreaterThan(0);
    expect(results.passed).toBe(results.total);
    expect(results.passRate).toBe(1);
    expect(badge.message).toBe("100%");
  });
});
