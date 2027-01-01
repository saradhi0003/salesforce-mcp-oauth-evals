export type RuntimeMode = "mock" | "live";

export interface AppConfig {
  mode: RuntimeMode;
  loginUrl: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string;
  accessToken: string;
  instanceUrl: string;
  defaultRowLimit: number;
  maxRowLimit: number;
  apiVersion: string;
}

function readInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  const mode = (process.env.SALESFORCE_MODE ?? "mock") as RuntimeMode;
  if (mode !== "mock" && mode !== "live") {
    throw new Error("SALESFORCE_MODE must be mock or live");
  }

  const defaultRowLimit = readInt("MCP_DEFAULT_ROW_LIMIT", 25);
  const maxRowLimit = readInt("MCP_MAX_ROW_LIMIT", 50);
  if (defaultRowLimit > maxRowLimit) {
    throw new Error("MCP_DEFAULT_ROW_LIMIT cannot exceed MCP_MAX_ROW_LIMIT");
  }

  return {
    mode,
    loginUrl: process.env.SALESFORCE_LOGIN_URL ?? "https://login.example.test",
    clientId: process.env.SALESFORCE_CLIENT_ID ?? "",
    clientSecret: process.env.SALESFORCE_CLIENT_SECRET ?? "",
    redirectUri:
      process.env.SALESFORCE_REDIRECT_URI ??
      "http://127.0.0.1:8787/oauth/callback",
    scopes: process.env.SALESFORCE_SCOPES ?? "api refresh_token",
    accessToken: process.env.SALESFORCE_ACCESS_TOKEN ?? "",
    instanceUrl: process.env.SALESFORCE_INSTANCE_URL ?? "",
    defaultRowLimit,
    maxRowLimit,
    apiVersion: "v59.0",
  };
}
