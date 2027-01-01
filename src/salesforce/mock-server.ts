import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { URL } from "node:url";
import { createCodeChallenge } from "../oauth/pkce.js";
import { DESCRIBES, RECORDS } from "./seed.js";
import { runMockQuery } from "./query-engine.js";

interface AuthCode {
  challenge: string;
  redirectUri: string;
  clientId: string;
}

export interface MockSalesforce {
  baseUrl: string;
  close: () => Promise<void>;
}

const codes = new Map<string, AuthCode>();
const tokens = new Set<string>();

export async function startMockSalesforce(
  port = 0,
): Promise<MockSalesforce> {
  const server = createServer((req, res) => {
    void handle(req, res);
  });

  await new Promise<void>((resolve) => {
    server.listen(port, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Mock Salesforce failed to bind.");
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const host = req.headers.host ?? "127.0.0.1";
    const url = new URL(req.url ?? "/", `http://${host}`);

    if (req.method === "GET" && url.pathname === "/services/oauth2/authorize") {
      return authorize(url, res);
    }
    if (req.method === "POST" && url.pathname === "/services/oauth2/token") {
      return token(req, res);
    }

    if (!isAuthorized(req)) {
      return json(res, 401, [{ message: "Session expired or invalid", errorCode: "INVALID_SESSION_ID" }]);
    }

    if (req.method === "GET" && url.pathname === "/services/data/v59.0/query") {
      const soql = url.searchParams.get("q") ?? "";
      return json(res, 200, runMockQuery(soql));
    }

    const describeMatch = url.pathname.match(
      /^\/services\/data\/v59\.0\/sobjects\/([^/]+)\/describe$/,
    );
    if (req.method === "GET" && describeMatch) {
      const objectName = decodeURIComponent(describeMatch[1]);
      const describe = findDescribe(objectName);
      if (!describe) {
        return json(res, 404, [{ message: "The requested resource does not exist", errorCode: "NOT_FOUND" }]);
      }
      return json(res, 200, describe);
    }

    const recordMatch = url.pathname.match(
      /^\/services\/data\/v59\.0\/sobjects\/([^/]+)\/([^/]+)$/,
    );
    if (req.method === "GET" && recordMatch) {
      const objectName = decodeURIComponent(recordMatch[1]);
      const id = decodeURIComponent(recordMatch[2]);
      const records = findRecords(objectName);
      const record = records?.find((row) => row.Id === id);
      if (!record) {
        return json(res, 404, [{ message: "The requested resource does not exist", errorCode: "NOT_FOUND" }]);
      }
      return json(res, 200, record);
    }

    json(res, 404, { error: "not_found" });
  } catch (error) {
    json(res, 400, {
      error: "mock_error",
      message: error instanceof Error ? error.message : "Unknown mock error",
    });
  }
}

function authorize(url: URL, res: ServerResponse): void {
  const challenge = url.searchParams.get("code_challenge");
  const method = url.searchParams.get("code_challenge_method");
  const redirectUri = url.searchParams.get("redirect_uri");
  const state = url.searchParams.get("state") ?? "";
  const clientId = url.searchParams.get("client_id") ?? "";
  if (!challenge || method !== "S256" || !redirectUri) {
    json(res, 400, {
      error: "invalid_request",
      error_description: "PKCE S256 code_challenge and redirect_uri are required.",
    });
    return;
  }
  const code = `mock-code-${Math.random().toString(36).slice(2)}`;
  codes.set(code, { challenge, redirectUri, clientId });
  const location = new URL(redirectUri);
  location.searchParams.set("code", code);
  location.searchParams.set("state", state);
  res.statusCode = 302;
  res.setHeader("Location", location.toString());
  res.end();
}

async function token(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const body = await readBody(req);
  const params = new URLSearchParams(body);
  const grantType = params.get("grant_type");
  const code = params.get("code") ?? "";
  const verifier = params.get("code_verifier") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const stored = codes.get(code);

  if (grantType !== "authorization_code" || !stored) {
    json(res, 400, { error: "invalid_grant", error_description: "Unknown authorization code." });
    return;
  }
  if (stored.redirectUri !== redirectUri) {
    json(res, 400, { error: "invalid_grant", error_description: "redirect_uri mismatch." });
    return;
  }
  if (!verifier || createCodeChallenge(verifier) !== stored.challenge) {
    json(res, 400, { error: "invalid_grant", error_description: "PKCE verification failed." });
    return;
  }

  codes.delete(code);
  const accessToken = `mock-access-${Math.random().toString(36).slice(2)}`;
  tokens.add(accessToken);
  const host = req.headers.host ?? "127.0.0.1";
  json(res, 200, {
    access_token: accessToken,
    refresh_token: `mock-refresh-${Math.random().toString(36).slice(2)}`,
    instance_url: `http://${host}`,
    token_type: "Bearer",
    issued_at: String(Date.now()),
  });
}

function isAuthorized(req: IncomingMessage): boolean {
  const header = req.headers.authorization ?? "";
  const tokenValue = header.replace(/^Bearer\s+/i, "");
  return tokens.has(tokenValue);
}

function findDescribe(objectName: string) {
  const key = Object.keys(DESCRIBES).find(
    (name) => name.toLowerCase() === objectName.toLowerCase(),
  );
  return key ? DESCRIBES[key] : undefined;
}

function findRecords(objectName: string) {
  const key = Object.keys(RECORDS).find(
    (name) => name.toLowerCase() === objectName.toLowerCase(),
  );
  return key ? RECORDS[key] : undefined;
}

function json(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
