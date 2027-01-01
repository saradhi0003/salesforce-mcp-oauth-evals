import { afterEach, describe, expect, it } from "vitest";
import {
  buildAuthorizationRequest,
  completeMockAuthorization,
  exchangeAuthorizationCode,
} from "../src/oauth/flow.js";
import { createCodeChallenge, createPkcePair, verifyPkce } from "../src/oauth/pkce.js";
import { startMockSalesforce, type MockSalesforce } from "../src/salesforce/mock-server.js";

describe("OAuth PKCE", () => {
  let mock: MockSalesforce | undefined;

  afterEach(async () => {
    await mock?.close();
    mock = undefined;
  });

  it("creates an S256 challenge from the verifier", () => {
    const pair = createPkcePair();
    expect(pair.method).toBe("S256");
    expect(pair.challenge).toBe(createCodeChallenge(pair.verifier));
    expect(verifyPkce(pair.verifier, pair.challenge)).toBe(true);
    expect(verifyPkce("wrong-verifier", pair.challenge)).toBe(false);
  });

  it("completes authorization code + PKCE against the mock", async () => {
    process.env.SALESFORCE_MODE = "mock";
    mock = await startMockSalesforce();
    const tokens = await completeMockAuthorization(mock.baseUrl);
    expect(tokens.accessToken).toMatch(/^mock-access-/);
    expect(tokens.instanceUrl).toBe(mock.baseUrl);
  });

  it("rejects a token exchange with the wrong verifier", async () => {
    process.env.SALESFORCE_MODE = "mock";
    mock = await startMockSalesforce();
    const request = buildAuthorizationRequest(mock.baseUrl);
    const authorize = await fetch(request.url, { redirect: "manual" });
    const location = authorize.headers.get("location");
    expect(location).toBeTruthy();
    const code = new URL(location!).searchParams.get("code") ?? "";
    await expect(
      exchangeAuthorizationCode({
        loginUrl: mock.baseUrl,
        code,
        verifier: "totally-wrong-verifier-value-0123456789",
      }),
    ).rejects.toThrow(/PKCE verification failed|invalid_grant/);
  });
});
