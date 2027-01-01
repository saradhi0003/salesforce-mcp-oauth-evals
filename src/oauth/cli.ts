import { createServer } from "node:http";
import { loadConfig } from "../config.js";
import { startMockSalesforce } from "../salesforce/mock-server.js";
import { buildAuthorizationRequest, exchangeAuthorizationCode } from "./flow.js";

const config = loadConfig();

if (config.mode === "mock") {
  const mock = await startMockSalesforce();
  const request = buildAuthorizationRequest(mock.baseUrl);
  console.error("Mock OAuth PKCE login");
  console.error(`Authorize URL: ${request.url}`);
  const authorize = await fetch(request.url, { redirect: "manual" });
  const location = authorize.headers.get("location");
  if (!location) {
    throw new Error("Mock authorize did not redirect.");
  }
  const redirected = new URL(location);
  const tokens = await exchangeAuthorizationCode({
    loginUrl: mock.baseUrl,
    code: redirected.searchParams.get("code") ?? "",
    verifier: request.pkce.verifier,
  });
  console.log(
    JSON.stringify(
      {
        mode: "mock",
        instanceUrl: tokens.instanceUrl,
        tokenType: tokens.tokenType,
        accessTokenPreview: `${tokens.accessToken.slice(0, 12)}…`,
      },
      null,
      2,
    ),
  );
  await mock.close();
  process.exit(0);
}

if (!config.clientId) {
  throw new Error("SALESFORCE_CLIENT_ID is required for live OAuth.");
}

const request = buildAuthorizationRequest(config.loginUrl);
const redirect = new URL(config.redirectUri);

console.error("Open this URL in a browser to authorize with PKCE:");
console.error(request.url);

const tokens = await new Promise<Awaited<ReturnType<typeof exchangeAuthorizationCode>>>(
  (resolve, reject) => {
    const server = createServer((req, res) => {
      void (async () => {
        try {
          const url = new URL(req.url ?? "/", config.redirectUri);
          if (url.pathname !== redirect.pathname) {
            res.statusCode = 404;
            res.end("Not found");
            return;
          }
          const state = url.searchParams.get("state");
          const code = url.searchParams.get("code");
          if (state !== request.state || !code) {
            res.statusCode = 400;
            res.end("Invalid OAuth callback.");
            return;
          }
          const exchanged = await exchangeAuthorizationCode({
            loginUrl: config.loginUrl,
            code,
            verifier: request.pkce.verifier,
          });
          res.end("Authorization complete. You can close this window.");
          server.close();
          resolve(exchanged);
        } catch (error) {
          reject(error);
        }
      })();
    });
    server.listen(Number(redirect.port || 80), redirect.hostname);
  },
);

console.log(
  JSON.stringify(
    {
      mode: "live",
      instanceUrl: tokens.instanceUrl,
      tokenType: tokens.tokenType,
      note: "Export SALESFORCE_ACCESS_TOKEN and SALESFORCE_INSTANCE_URL in your shell. Do not commit tokens.",
    },
    null,
    2,
  ),
);
