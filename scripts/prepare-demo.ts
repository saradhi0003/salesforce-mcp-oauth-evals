import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRuntimeFromEnv } from "../src/session.js";

process.env.SALESFORCE_MODE = "mock";

mkdirSync("demo/data", { recursive: true });
copyFileSync("evals/results.json", "demo/data/eval-results.json");
copyFileSync("badges/eval-pass-rate.svg", "demo/eval-pass-rate.svg");
copyFileSync("badges/eval-pass-rate.json", "demo/data/eval-pass-rate.json");

const handle = await createRuntimeFromEnv();
const query = await handle.runtime.soqlQuery(
  "SELECT Id, FirstName, LastName, Email, Phone FROM Contact LIMIT 3",
);
await handle.close();

const sample = {
  org: "Northline Botanicals (synthetic)",
  tool: "sf_soql_query",
  request: {
    soql: "SELECT Id, FirstName, LastName, Email, Phone FROM Contact LIMIT 3",
  },
  response: query,
  redactions: [
    "Email local-part masked",
    "Phone tokens masked except the last two characters",
    "Birthdate and MailingStreet omitted by the field allowlist",
  ],
};

writeFileSync("demo/data/sample-call.json", JSON.stringify(sample, null, 2));

const results = JSON.parse(readFileSync("evals/results.json", "utf8")) as {
  passRatePercent: number;
  passed: number;
  total: number;
};
writeFileSync(
  "demo/data/summary.json",
  JSON.stringify(
    {
      passRatePercent: results.passRatePercent,
      passed: results.passed,
      total: results.total,
    },
    null,
    2,
  ),
);

console.log("Demo data prepared in demo/");
