# Salesforce MCP OAuth Evals

A read-only Salesforce MCP server that signs in with OAuth 2.0 PKCE, then applies object allowlists, field allowlists, row limits, and PII masking before any tool result leaves the process.

[![CI](https://github.com/saradhi0003/salesforce-mcp-oauth-evals/actions/workflows/ci.yml/badge.svg)](https://github.com/saradhi0003/salesforce-mcp-oauth-evals/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Live demo](https://img.shields.io/badge/live%20demo-northline--evals-brightgreen.svg)](https://northline-evals.apps.grok.bot)
![evals](./badges/eval-pass-rate.svg)

**Live demo:** https://northline-evals.apps.grok.bot

The hosted page is a static eval report. It shows the latest tool-selection and safety results plus a sample redacted `sf_soql_query` against synthetic Northline Botanicals Contact rows. It does not call a live Salesforce org.

## Walkthrough

[![Walkthrough poster](docs/demo/walkthrough-poster.png)](https://github.com/saradhi0003/salesforce-mcp-oauth-evals/blob/main/docs/demo/walkthrough.mp4)

Recorded from the public demo (synthetic data). It shows the read-only eval results for tool selection and safety, including safety cases where objects and fields outside the allowlist are refused.

## The idea / problem

Agents that can query Salesforce need a narrower door than a full user session. This server exposes three read-only tools and checks every call locally: only approved objects and fields, bounded result sizes, and contact details that stay masked even when a field is readable.

The default path is fully offline. `SALESFORCE_MODE=mock` starts a loopback Salesforce stand-in with synthetic records, so tests and evals need no org.

## Architecture

```mermaid
flowchart LR
  Host[MCP host] -->|stdio JSON-RPC| Server[MCP server]
  Server --> Runtime[Tool runtime]
  Runtime --> Policy[SOQL guard, object and field allowlists, row limits]
  Policy --> Client[Salesforce REST client]
  Client --> API[Live Salesforce REST API or loopback mock]
  API --> Mask[Project allowlisted fields and mask PII]
  Mask --> Server
  OAuth[OAuth CLI] --> PKCE[Authorization code + PKCE S256]
  PKCE --> Auth[Mock or live authorization server]
  Auth --> Client
  Evals[Eval runner] --> Router[Reference tool router]
  Evals --> Runtime
  Demo[Static demo] --> Artifacts[evals/results.json and sample redacted call]
```

Key decisions:

1. **Read-only tool surface.** The server exposes `sf_soql_query`, `sf_describe_object`, and `sf_get_record` only. Mutation prompts have no matching tool.
2. **Policy before the API.** SOQL is parsed and rewritten locally. Non-allowlisted objects and fields never become Salesforce requests.
3. **PKCE on the authorization code flow.** The client creates an S256 challenge, checks `state` on callback, and sends the verifier at token exchange. Details: [docs/oauth.md](./docs/oauth.md).
4. **Offline mock as the default.** The mock serves synthetic Northline Botanicals records on loopback. `npm test` and `npm run eval` use this path.
5. **Deterministic evals.** Tool-selection uses a documented reference router. Safety cases call the same runtime the MCP tools use, then a script writes the pass rate and badge.

## Features

- Three read-only MCP tools: query, describe, and get-record
- Object allowlist: Account, Contact, Opportunity, Case
- Field allowlists per object; `SELECT *`, `FIELDS()`, and `TYPEOF` are refused
- SOQL limited to a single `SELECT` with optional `WHERE` (AND-only), `ORDER BY`, and `LIMIT`
- Default 25 rows, hard maximum 50
- PII masking for allowlisted email and phone fields
- OAuth `state` check and PKCE S256
- Offline mock mode for tests, evals, and the static demo
- Optional live mode after `npm run oauth`, using tokens from the environment

### Comparison with Salesforce Hosted MCP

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

## Tech stack

- TypeScript on Node.js 20+
- Model Context Protocol server and client packages
- OAuth 2.0 authorization code with PKCE S256
- Salesforce REST API (`v59.0`) or the local mock
- Zod for MCP tool input schemas
- Vitest for unit and integration tests
- GitHub Actions for typecheck, tests, and evals
- Static HTML demo of eval results

## Testing

```bash
npm test
npm run eval
npm run typecheck
```

The Vitest suite proves:

- non-allowlisted objects (`User`, `Lead`) are refused
- non-allowlisted fields (`Birthdate`, `MailingStreet`, `InternalNotes`) are refused or omitted
- Contact emails and phone tokens are masked
- row limits and read-only SOQL are enforced
- PKCE S256 verification succeeds and a wrong verifier is rejected
- the MCP server lists the three tools and returns the same guardrail errors

`npm run eval` writes `evals/results.json`, `badges/eval-pass-rate.json`, and `badges/eval-pass-rate.svg`. CI runs `npm run typecheck`, `npm test`, and `npm run eval`. This repository has no separate lint script.

## Security & privacy

This project uses sample and synthetic data only. The mock org is the fictional company Northline Botanicals. Emails use `@example.test`. Phone values in the seed data are placeholder tokens, not real numbers. The hosted demo reads generated eval artifacts and does not contact a Salesforce org.

- Secrets stay in environment variables; see `.env.example`
- Do not commit `.env`, access tokens, or live org exports
- Live mode is optional and unused by tests, evals, and the demo
- Report vulnerabilities through [SECURITY.md](./SECURITY.md)

## Roadmap

Live today:

- Read-only MCP server with allowlists, row limits, and PII masking
- Offline mock mode, Vitest suite, and CI eval badge
- Static hosted demo of eval results and a sample redacted tool call

Next:

- Record a real-app walkthrough of the MCP server and demo

## One-pager

- Markdown: [docs/ONE-PAGER.md](./docs/ONE-PAGER.md)
- Graphic: [docs/one-pager.png](./docs/one-pager.png)
- HTML source: [docs/one-pager.html](./docs/one-pager.html)

## License

MIT. See [LICENSE](./LICENSE).
