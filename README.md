# salesforce-mcp-oauth-evals

[![One-page overview](docs/one-pager.png)](docs/one-pager.png)

A read-only Salesforce MCP server that authenticates with OAuth 2.0 PKCE, then enforces object allowlists, field allowlists, row limits, and PII masking before any tool result leaves the process.

![evals](./badges/eval-pass-rate.svg)
![license](https://img.shields.io/badge/license-MIT-blue)

**Live demo:** https://northline-evals.apps.grok.bot

## Problem

Agents that can query Salesforce need a narrower door than a full user session: only approved objects and fields, bounded result sizes, and contact details that stay masked even when a field is readable.

## Architecture

```mermaid
flowchart LR
  Host[MCP host] -->|stdio JSON-RPC| Server[MCP server]
  Server --> Policy[Allowlists, SOQL guard, row limits, PII mask]
  Policy --> OAuth[OAuth 2.0 authorization code + PKCE]
  OAuth --> API[Salesforce REST or local mock]
  Evals[Eval runner] --> Policy
  Evals --> Mock[Mock Salesforce API]
  Demo[Static demo] --> Results[evals/results.json]
```

Key decisions:

1. **Read-only tool surface.** The server exposes `sf_soql_query`, `sf_describe_object`, and `sf_get_record` only. Mutation prompts have no matching tool.
2. **Policy before the API.** SOQL is parsed and rewritten locally. Non-allowlisted objects and fields never become Salesforce requests.
3. **PKCE on the authorization code flow.** The client creates an S256 challenge, checks `state` on callback, and sends the verifier at token exchange. Details: [docs/oauth.md](./docs/oauth.md).
4. **Offline mock as the default.** `SALESFORCE_MODE=mock` starts a loopback Salesforce stand-in with synthetic Northline Botanicals records, so `npm test` and `npm run eval` need no org.
5. **Deterministic evals.** Tool-selection uses a documented reference router. Safety cases call the same runtime the MCP tools use, then a script writes the pass rate and badge.

## Quickstart

Requires Node.js 20+.

```bash
npm install
npm test
npm run eval
npm run demo
```

`npm run demo` regenerates eval artifacts and serves the demo at `http://127.0.0.1:4173`.

Copy `.env.example` to `.env` only if you want live mode. The default mock path ignores live credentials.

Run the MCP server on stdio:

```bash
npm start
```

Complete the mock PKCE login:

```bash
npm run oauth
```

## Tests

```bash
npm test
npm run eval
```

The Vitest suite proves:

- non-allowlisted objects (`User`, `Lead`) are refused
- non-allowlisted fields (`Birthdate`, `MailingStreet`, `InternalNotes`) are refused or omitted
- Contact emails and phone tokens are masked
- row limits and read-only SOQL are enforced
- PKCE S256 verification succeeds and a wrong verifier is rejected
- the MCP server lists the three tools and returns the same guardrail errors

`npm run eval` writes `evals/results.json`, `badges/eval-pass-rate.json`, and `badges/eval-pass-rate.svg`.

## Demo

The static page in `demo/` shows the latest eval table and a sample redacted `sf_soql_query` against synthetic Contact rows. Live: https://northline-evals.apps.grok.bot

## Salesforce Hosted MCP comparison

| Topic | This project | Salesforce Hosted MCP |
| --- | --- | --- |
| Where it runs | Self-hosted stdio MCP process | Salesforce-hosted MCP servers |
| Auth | OAuth 2.0 authorization code with PKCE against a Connected App or the local mock | Per-user OAuth; new connections go through a registered agent in the Headless Toolkit App |
| Tool catalog | Three fixed read tools | Standard servers such as SObject Reads, SObject All, SObject Mutations, plus product servers for Data 360, Tableau, and others |
| Object access | Explicit allowlist: Account, Contact, Opportunity, Case | Objects the signed-in user can access under Salesforce permissions and sharing |
| Field access | Explicit field allowlist per object | Field-level security of the signed-in user |
| PII handling | Email and phone values are masked even when the field is allowlisted | Returns field values the user is allowed to read |
| Result size | Default `LIMIT 25`, hard max `50` | Salesforce API and governor limits |
| Writes | None | Depends on the enabled standard server; SObject All includes create, update, and delete |
| Custom logic | Not in scope | Apex, Flow, Named Query, and Prompt Builder tools can be exposed |
| Evaluation | Local mock, Vitest, and a CI eval suite with a generated badge | Requires a configured org and a connected MCP client |
| Production billing | Your own runtime | Production orgs use Salesforce usage-based billing for hosted MCP |

Use Hosted MCP when the agent should inherit a real user's Salesforce permissions and call admin-enabled platform tools. Use this server when the integration needs a smaller, inspectable contract: allowlisted reads, masking, and offline evals.

## Security and guardrails

- Object allowlist: Account, Contact, Opportunity, Case
- Field allowlists per object; `SELECT *` and `FIELDS()` are refused
- SOQL must be a single `SELECT` with optional `WHERE` (AND-only), `ORDER BY`, and `LIMIT`
- Default 25 rows, maximum 50
- PII masking for allowlisted email and phone fields
- OAuth `state` check and PKCE S256
- Secrets only through environment variables; see `.env.example`
- Synthetic data only; emails use `@example.test`

## License

MIT. See [LICENSE](./LICENSE).
