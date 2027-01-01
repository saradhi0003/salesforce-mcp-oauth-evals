# OAuth 2.0 authorization code with PKCE

This server is a public-style client: it never needs to persist a consumer secret to complete login. Proof Key for Code Exchange (PKCE) binds the token request to the same process that started authorization.

Live Salesforce login is optional. The default `SALESFORCE_MODE=mock` path runs the same PKCE steps against the local mock authorization server, so tests and evals stay offline.

## Sequence

```mermaid
sequenceDiagram
    participant User
    participant MCP as MCP server / CLI
    participant Browser
    participant Auth as Authorization server
    participant API as Salesforce REST API

    MCP->>MCP: Create code_verifier and S256 code_challenge
    MCP->>MCP: Create state
    MCP->>Browser: Redirect to /services/oauth2/authorize<br/>response_type=code, client_id, redirect_uri,<br/>code_challenge, code_challenge_method=S256, state
    Browser->>Auth: User authenticates and consents
    Auth->>Browser: Redirect to redirect_uri with code and state
    Browser->>MCP: Authorization code callback
    MCP->>MCP: Verify state matches the pending request
    MCP->>Auth: POST /services/oauth2/token<br/>grant_type=authorization_code, code,<br/>code_verifier, redirect_uri, client_id
    Auth->>Auth: Hash code_verifier and compare to stored challenge
    Auth-->>MCP: access_token, refresh_token, instance_url
    MCP->>API: REST calls with Authorization Bearer token
    API-->>MCP: Query, describe, or record payload
    MCP->>MCP: Apply object allowlist, field allowlist,<br/>row limit, and PII masking
```

## Parameters

| Step | Parameter | Role |
| --- | --- | --- |
| Start | `code_verifier` | High-entropy secret kept by the client |
| Start | `code_challenge` | Base64URL(SHA-256(code_verifier)) |
| Start | `code_challenge_method` | `S256` |
| Start | `state` | CSRF nonce checked on callback |
| Callback | `code` | Short-lived authorization code |
| Token | `code_verifier` | Proves the token caller started the flow |

## Mock versus live

- Mock: `npm run oauth` starts the local mock, follows the redirect, and exchanges the code. No browser and no network beyond loopback.
- Live: set `SALESFORCE_MODE=live`, `SALESFORCE_CLIENT_ID`, `SALESFORCE_LOGIN_URL`, and `SALESFORCE_REDIRECT_URI`. `npm run oauth` prints the authorize URL and listens on the redirect URI. Export the returned access token and instance URL into the environment. Do not commit tokens.

Salesforce documents PKCE for the authorization code flow and recommends S256. This project implements that client flow; it does not host a Salesforce org.
