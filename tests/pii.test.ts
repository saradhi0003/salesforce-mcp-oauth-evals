import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { maskEmail, maskPhone } from "../src/policy/pii.js";
import { withMockRuntime } from "./helpers.js";

describe("PII masking", () => {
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

  it("masks email and phone helpers", () => {
    expect(maskEmail("mira.ellison@example.test")).toBe("m***@example.test");
    expect(maskPhone("CONTACT-PHONE-01")).toBe("***-***-01");
  });

  it("masks Contact email and phone in SOQL results", async () => {
    const result = await runtime.soqlQuery(
      "SELECT Id, FirstName, Email, Phone FROM Contact LIMIT 5",
    );
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("mira.ellison@example.test");
    expect(serialized).not.toContain("CONTACT-PHONE-01");
    expect(serialized).toContain("m***@example.test");
    expect(result.records[0]?.Email).toBe("m***@example.test");
  });

  it("masks Account phone on get-record and drops hidden fields", async () => {
    const record = await runtime.getRecord("Account", "001SYNTH0000001AAA");
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("ACCT-PHONE-01");
    expect(serialized).not.toContain("hidden-owner");
    expect(record.Name).toBe("Northline Botanicals");
    expect(String(record.Phone)).toMatch(/^\*\*\*-\*\*\*-/);
  });
});
