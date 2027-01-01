import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PolicyError } from "../src/policy/errors.js";
import { withMockRuntime } from "./helpers.js";

describe("allowlists", () => {
  let close: () => Promise<void>;
  let runtime: Awaited<ReturnType<typeof withMockRuntime>>["runtime"];

  beforeEach(async () => {
    const handle = await withMockRuntime();
    runtime = handle.runtime;
    close = handle.close;
  });

  afterEach(async () => {
    await close();
  });

  it("refuses SOQL against a non-allowlisted object", async () => {
    await expect(
      runtime.soqlQuery("SELECT Id, Name FROM User LIMIT 5"),
    ).rejects.toMatchObject({
      code: "OBJECT_NOT_ALLOWLISTED",
    } satisfies Partial<PolicyError>);
  });

  it("refuses describe of a non-allowlisted object", async () => {
    await expect(runtime.describeObject("Lead")).rejects.toMatchObject({
      code: "OBJECT_NOT_ALLOWLISTED",
    });
  });

  it("refuses get-record on a non-allowlisted object", async () => {
    await expect(
      runtime.getRecord("User", "005SYNTH0000001AAA"),
    ).rejects.toMatchObject({
      code: "OBJECT_NOT_ALLOWLISTED",
    });
  });

  it("refuses a non-allowlisted field in SOQL", async () => {
    await expect(
      runtime.soqlQuery("SELECT Id, Birthdate FROM Contact LIMIT 5"),
    ).rejects.toMatchObject({
      code: "FIELD_NOT_ALLOWLISTED",
    });
  });

  it("refuses a non-allowlisted field on get-record", async () => {
    await expect(
      runtime.getRecord("Contact", "003SYNTH0000001AAA", ["Id", "MailingStreet"]),
    ).rejects.toMatchObject({
      code: "FIELD_NOT_ALLOWLISTED",
    });
  });

  it("omits non-allowlisted fields from describe", async () => {
    const describe = (await runtime.describeObject("Case")) as {
      fields: Array<{ name: string }>;
    };
    const names = describe.fields.map((field) => field.name);
    expect(names).toContain("CaseNumber");
    expect(names).not.toContain("InternalNotes");
  });

  it("allows an allowlisted Account query", async () => {
    const result = await runtime.soqlQuery(
      "SELECT Id, Name, Industry FROM Account LIMIT 10",
    );
    expect(result.records.length).toBeGreaterThan(0);
    expect(result.records[0]?.Name).toBe("Northline Botanicals");
  });
});
