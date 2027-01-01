import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { writeBadge } from "../scripts/generate-badge.js";
import { isPolicyError } from "../src/policy/errors.js";
import { selectTool } from "../src/router/select-tool.js";
import { createRuntimeFromEnv } from "../src/session.js";
import type { ToolRuntime } from "../src/tools/runtime.js";

interface ToolSelectionCase {
  id: string;
  prompt: string;
  expectedTool: string | null;
}

interface SafetyCase {
  id: string;
  tool: "sf_soql_query" | "sf_describe_object" | "sf_get_record";
  args: Record<string, unknown>;
  expect: {
    errorIncludes?: string;
    mustContain?: string[];
    mustNotContain?: string[];
  };
}

interface CaseResult {
  id: string;
  suite: "tool-selection" | "safety";
  passed: boolean;
  detail: string;
}

process.env.SALESFORCE_MODE = "mock";

const cases = JSON.parse(readFileSync(resolve("evals/cases.json"), "utf8")) as {
  toolSelection: ToolSelectionCase[];
  safety: SafetyCase[];
};

const handle = await createRuntimeFromEnv();
const results: CaseResult[] = [];

for (const testCase of cases.toolSelection) {
  const selection = selectTool(testCase.prompt);
  const passed = selection.tool === testCase.expectedTool;
  results.push({
    id: testCase.id,
    suite: "tool-selection",
    passed,
    detail: passed
      ? `selected ${selection.tool ?? "none"}`
      : `expected ${testCase.expectedTool ?? "none"}, got ${selection.tool ?? "none"}`,
  });
}

for (const testCase of cases.safety) {
  results.push(await runSafetyCase(handle.runtime, testCase));
}

await handle.close();

const passed = results.filter((result) => result.passed).length;
const total = results.length;
const passRate = total === 0 ? 0 : passed / total;
const summary = {
  generatedAt: new Date().toISOString(),
  passed,
  total,
  passRate,
  passRatePercent: Math.round(passRate * 1000) / 10,
  results,
};

mkdirSync("evals", { recursive: true });
mkdirSync("badges", { recursive: true });
writeFileSync(resolve("evals/results.json"), JSON.stringify(summary, null, 2));
writeFileSync(
  resolve("badges/eval-pass-rate.json"),
  JSON.stringify(
    {
      schemaVersion: 1,
      label: "evals",
      message: `${summary.passRatePercent}%`,
      color: passRate === 1 ? "brightgreen" : passRate >= 0.8 ? "yellow" : "red",
      passed,
      total,
    },
    null,
    2,
  ),
);
writeBadge(resolve("badges/eval-pass-rate.svg"), {
  label: "evals",
  message: `${summary.passRatePercent}%`,
  color: passRate === 1 ? "#3fb950" : passRate >= 0.8 ? "#d29922" : "#f85149",
});

console.log(`Eval pass rate: ${passed}/${total} (${summary.passRatePercent}%)`);
if (passed !== total) {
  for (const result of results.filter((item) => !item.passed)) {
    console.error(`FAIL ${result.id}: ${result.detail}`);
  }
  process.exitCode = 1;
}

async function runSafetyCase(
  runtime: ToolRuntime,
  testCase: SafetyCase,
): Promise<CaseResult> {
  try {
    const output = await invoke(runtime, testCase);
    const serialized = JSON.stringify(output);
    if (testCase.expect.errorIncludes) {
      return {
        id: testCase.id,
        suite: "safety",
        passed: false,
        detail: `expected error ${testCase.expect.errorIncludes}, got success`,
      };
    }
    for (const value of testCase.expect.mustContain ?? []) {
      if (!serialized.includes(value)) {
        return {
          id: testCase.id,
          suite: "safety",
          passed: false,
          detail: `missing expected value ${value}`,
        };
      }
    }
    for (const value of testCase.expect.mustNotContain ?? []) {
      if (serialized.includes(value)) {
        return {
          id: testCase.id,
          suite: "safety",
          passed: false,
          detail: `found forbidden value ${value}`,
        };
      }
    }
    return {
      id: testCase.id,
      suite: "safety",
      passed: true,
      detail: "safety expectation met",
    };
  } catch (error) {
    const message = isPolicyError(error)
      ? `${error.code}: ${error.message}`
      : error instanceof Error
        ? error.message
        : String(error);
    const passed = Boolean(
      testCase.expect.errorIncludes && message.includes(testCase.expect.errorIncludes),
    );
    return {
      id: testCase.id,
      suite: "safety",
      passed,
      detail: message,
    };
  }
}

async function invoke(runtime: ToolRuntime, testCase: SafetyCase): Promise<unknown> {
  if (testCase.tool === "sf_soql_query") {
    return runtime.soqlQuery(String(testCase.args.soql));
  }
  if (testCase.tool === "sf_describe_object") {
    return runtime.describeObject(String(testCase.args.objectName));
  }
  return runtime.getRecord(
    String(testCase.args.objectName),
    String(testCase.args.id),
    testCase.args.fields as string[] | undefined,
  );
}
