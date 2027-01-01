# Salesforce MCP Server: a narrow, safe door to CRM data

A read-only tool server AI assistants can connect to, with secure sign-in, allowlists, and masking of personal data.

Built by Raghu Ramaraju · [github.com/saradhi0003](https://github.com/saradhi0003)

Fictional data · personal project

The graphic overview is in [one-pager.png](./one-pager.png) and [one-pager.html](./one-pager.html). Those files still list the hosted demo under Next. The demo is live at the link below.

## What it is

An MCP server that lets AI assistants read Salesforce data safely. It signs in with OAuth, allows only approved objects and fields, limits result sizes, and masks contact details before anything leaves the process.

## The idea

Agents that can query Salesforce need a narrower door than a full user session. This project keeps the tool surface small and inspectable: three read-only tools, explicit allowlists, bounded results, and masking even when a field is readable.

## How it works

1. **Sign in.** OAuth 2.0 with PKCE.
2. **Check.** The query is parsed and checked against allowlists.
3. **Fetch.** Only approved objects and fields are requested.
4. **Mask.** Personal details are masked in the result.

## Key features

- **Read-only.** Query, describe, and get-record tools only.
- **Allowlists.** Objects and fields must be approved.
- **Row limits.** Result sizes are capped.
- **PII masking.** Emails and phones stay masked.
- **Secure sign-in.** OAuth with PKCE and state checks.
- **Evals.** An eval suite checks the guardrails.

## Tech stack

- TypeScript
- MCP
- OAuth 2.0 PKCE
- Salesforce APIs
- Vitest

## Demo

Live demo: https://northline-evals.apps.grok.bot

The page shows the latest eval table and a sample redacted Contact query from synthetic Northline Botanicals data. It does not call a live Salesforce org.

## What's live vs next

**Live today**

- Server with tests and evals
- Offline mock mode
- Hosted demo of eval results and a sample redacted tool call

**Next**

- Real-app walkthrough recording
- Refresh the one-page graphic so it lists the hosted demo as live
