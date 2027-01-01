# Contributing

Thanks for considering a contribution. This repository is a read-only Salesforce MCP server with OAuth PKCE, allowlists, PII masking, and an offline eval suite.

## Development setup

Requires Node.js 20+.

```bash
npm install
npm run typecheck
npm test
npm run eval
```

The default `SALESFORCE_MODE=mock` path is fully offline. Copy `.env.example` to `.env` only if you are working on live mode. Do not commit `.env`, tokens, or org exports.

To regenerate the static demo data and serve it locally:

```bash
npm run demo
```

The demo listens at `http://127.0.0.1:4173`.

## Pull requests

1. Keep changes focused on the read-only tool surface, policy checks, mock, evals, or docs.
2. Run `npm run typecheck`, `npm test`, and `npm run eval` before opening a pull request.
3. Use synthetic data only. Do not add real Salesforce IDs, employer records, phone numbers, or personal emails.
4. Fill in the pull request template, including the test plan.

CI runs typecheck, tests, and evals on push and pull request. This repository has no separate lint script.

## Reporting issues

Use the bug report or feature request templates. For security issues, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.
