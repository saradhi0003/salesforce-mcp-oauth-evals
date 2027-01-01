# Security policy

## Supported versions

Security fixes are applied to the latest commit on the default branch.

## Reporting a vulnerability

Report suspected vulnerabilities privately through [GitHub Security Advisories](https://github.com/saradhi0003/salesforce-mcp-oauth-evals/security/advisories/new).

Do not open a public issue for a vulnerability. Do not include access tokens, client secrets, live Salesforce org data, or other credentials in a report.

Please include:

- A short description of the issue
- Steps to reproduce against the default mock mode when possible
- The affected files or commands
- Any suggested fix

## Scope notes

This repository is a personal project that uses synthetic Northline Botanicals records. Emails use `@example.test`. Phone values in the seed data are placeholder tokens.

The default `SALESFORCE_MODE=mock` path stays on loopback. Live Salesforce credentials, if you choose to use them, belong only in the environment. See `.env.example`.

The hosted demo at https://northline-evals.apps.grok.bot is a static eval report. It does not accept Salesforce credentials and does not call a live org.
