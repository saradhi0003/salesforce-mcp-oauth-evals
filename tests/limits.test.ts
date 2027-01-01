import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parseAndGuardSoql } from "../src/policy/soql.js";
import { withMockRuntime } from "./helpers.js";

describe("row limits and read-only SOQL", () => {
  let close: () => Promise<void>;
  let runtime: Awaited<ReturnType<typeof withMockRuntime>>["runtime"];

  beforeEach(async () => {
    process.env.SALESFORCE_MODE = "mock";
    const handle = await withMockRuntime();
    runtime = handle.runtime;
    close = handle.close;
  });

  afterEach(async () => {
    await close();
  });

  it("injects the default LIMIT when none is provided", () => {
    const parsed = parseAndGuardSoql("SELECT Id, Name FROM Account");
    expect(parsed.limit).toBe(25);
    expect(parsed.rewritten).toContain("LIMIT 25");
  });

  it("refuses LIMIT above the hard maximum", async () => {
    await expect(
      runtime.soqlQuery("SELECT Id, Name FROM Account LIMIT 500"),
    ).rejects.toMatchObject({ code: "ROW_LIMIT" });
  });

  it("refuses DML statements", async () => {
    await expect(
      runtime.soqlQuery("DELETE FROM Account WHERE Name = 'Northline Botanicals'"),
    ).rejects.toMatchObject({ code: "READ_ONLY" });
  });

  it("refuses SELECT star", async () => {
    await expect(
      runtime.soqlQuery("SELECT * FROM Account LIMIT 5"),
    ).rejects.toMatchObject({ code: "WILDCARD_REFUSED" });
  });
});
