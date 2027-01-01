import { loadConfig } from "../config.js";
import { createPkcePair, createState, type PkcePair } from "./pkce.js";

export interface AuthorizationRequest {
  url: string;
  state: string;
  pkce: PkcePair;
}

export interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  instanceUrl: string;
  tokenType: string;
  issuedAt: string;
}

export function buildAuthorizationRequest(
  loginUrl = loadConfig().loginUrl,
): AuthorizationRequest {
  const config = loadConfig();
  if (!config.clientId && config.mode === "live") {
    throw new Error("SALESFORCE_CLIENT_ID is required for live OAuth.");
  }
  const pkce = createPkcePair();
  const state = createState();
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId || "mock-client",
    redirect_uri: config.redirectUri,
    scope: config.scopes,
    state,
    code_challenge: pkce.challenge,
    code_challenge_method: pkce.method,
  });
  return {
    url: `${loginUrl.replace(/\/$/, "")}/services/oauth2/authorize?${params}`,
    state,
    pkce,
  };
}

export async function exchangeAuthorizationCode(options: {
  loginUrl: string;
  code: string;
  verifier: string;
  redirectUri?: string;
}): Promise<TokenSet> {
  const config = loadConfig();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: options.code,
    client_id: config.clientId || "mock-client",
    redirect_uri: options.redirectUri ?? config.redirectUri,
    code_verifier: options.verifier,
  });
  if (config.clientSecret) {
    body.set("client_secret", config.clientSecret);
  }

  const response = await fetch(
    `${options.loginUrl.replace(/\/$/, "")}/services/oauth2/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
  );
  const payload = (await response.json()) as Record<string, string>;
  if (!response.ok) {
    throw new Error(
      `Token exchange failed: ${payload.error ?? response.status} ${payload.error_description ?? ""}`.trim(),
    );
  }
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    instanceUrl: payload.instance_url,
    tokenType: payload.token_type ?? "Bearer",
    issuedAt: payload.issued_at ?? String(Date.now()),
  };
}

export async function completeMockAuthorization(
  mockBaseUrl: string,
): Promise<TokenSet> {
  const request = buildAuthorizationRequest(mockBaseUrl);
  const authorize = await fetch(request.url, { redirect: "manual" });
  const location = authorize.headers.get("location");
  if (!location) {
    throw new Error("Mock authorize endpoint did not redirect.");
  }
  const redirected = new URL(location, mockBaseUrl);
  const code = redirected.searchParams.get("code");
  const state = redirected.searchParams.get("state");
  if (!code) {
    throw new Error("Mock authorize endpoint did not return a code.");
  }
  if (state !== request.state) {
    throw new Error("OAuth state mismatch.");
  }
  return exchangeAuthorizationCode({
    loginUrl: mockBaseUrl,
    code,
    verifier: request.pkce.verifier,
  });
}
