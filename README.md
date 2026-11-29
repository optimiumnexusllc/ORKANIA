<p align="center">
  <img src="doc/assets/orkania/mark.svg" alt="ORKANIA" width="88" />
</p>

<h1 align="center">ORKANIA</h1>

<p align="center"><strong>The AI Workforce OS.</strong><br/>Run your company with teams of AI agents, for every business domain, with humans in charge of every decision that matters.</p>

<p align="center">
  <a href="#quickstart"><strong>Quickstart</strong></a> &middot;
  <a href="#ready-made-teams-for-every-domain"><strong>Industry teams</strong></a> &middot;
  <a href="#on-premise-and-sovereign-deployments"><strong>On-premise</strong></a> &middot;
  <a href="LICENSE"><strong>License (MIT)</strong></a>
</p>

<p align="center">
  <img src="doc/assets/orkania/teams-catalog-dark.png" alt="ORKANIA teams catalog" width="860" />
</p>

---

## What ORKANIA is

ORKANIA is a control plane for AI-agent companies. It looks like a task manager; under the hood it runs **org charts, budgets, approval gates, goals, and an activity trail** for agents from any provider.

| | Step | Example |
|---|---|---|
| **01** | Pick a team for your domain | *Bank Operations Office, EU Compliance Office, Accounting Back Office…* |
| **02** | Hire agents into roles | A manager agent delegates to specialists through the org chart. |
| **03** | Approve and run | Set budgets, keep approval gates on, watch work and cost live. |

**Why it sells**

- **Org charts for agents**: roles, reporting lines, delegation, heartbeats.
- **Governed by design**: approval gates for governed actions, budgets that hard-stop and auto-pause, a full activity log.
- **Any model, anywhere**: Claude Code, Codex, Cursor, Gemini CLI, OpenCode, OpenClaw, or your own HTTP agents. Point OpenCode or OpenClaw at a local vLLM server to keep everything on your premises.
- **Industry-ready**: ten ready-made domain teams ship in the catalog.

## Ready-made teams for every domain

Open **Teams** in the sidebar to browse, preview, and install a team into a company. Every ORKANIA industry team ships a manager agent, two specialists, vendored skills with explicit guardrails, a project, and a recurring routine. All of them are markdown-only (no scripts, no external sources).

| Domain | Team | What the agents do | Human keeps |
|---|---|---|---|
| Banking | **Bank Operations Office** | KYC/AML file review, permanent-control testing | Customer decisions, compliance sign-off |
| Compliance | **EU Compliance Office** | GDPR, AI Act, NIS2, DORA registers and gap assessments | Legal interpretation |
| Accounting | **Accounting Back Office** | Bank reconciliation, dunning, month-end close | Accountant sign-off |
| Commerce | **E-commerce Operations** | Listing audits, service triage, weekly store report | Publishing, refunds |
| Real estate | **Property Management Desk** | Tenant requests, work orders, owner reports | Spend above delegated limit |
| Insurance | **Claims Operations** | FNOL intake, claim-file checks, settlement prep | Coverage and settlement |
| Healthcare | **Clinic Admin Office** | Billing claims, scheduling, correspondence drafts | Anything clinical |
| Sales | **Revenue Engine** | Account briefs, lead qualification, pipeline hygiene | Outreach approval |
| People | **Talent Acquisition** | Job descriptions, structured screening summaries | Every hiring decision |
| Support | **Customer Support Desk** | Ticket triage, grounded answers, knowledge-gap report | Refunds, credits, promises |

The teams live in [`packages/teams-catalog/catalog/optional/`](packages/teams-catalog/catalog/optional). Add your own by following the same folder layout, then run `pnpm --filter @paperclipai/teams-catalog build:manifest`.

## Design system

ORKANIA ships its own visual identity, all routed through the token layer in [`ui/src/index.css`](ui/src/index.css):

- **Brand gradient**: electric violet to cyan (`--brand-from`, `--brand-to`, `--brand-gradient`), with matching glow tokens.
- **Palettes**: indigo-tinted light and deep-space dark themes for the classic and coordinator workspaces.
- **Type**: Inter for interface text, Space Grotesk (bundled, OFL) for display headings and the wordmark.
- **Motion**: page rise-in, gradient primary actions, card lift, animated aurora on entry surfaces. All motion respects `prefers-reduced-motion`.

<p align="center">
  <img src="doc/assets/orkania/onboarding-dark.png" alt="Onboarding" width="420" />
  <img src="doc/assets/orkania/tasks-light.png" alt="Tasks" width="420" />
</p>

## Quickstart

Requirements: Node.js 24.11+, pnpm 9.15+.

```bash
git clone https://github.com/optimiumnexusllc/orkania.git
cd orkania
pnpm install
pnpm dev
```

The API and UI start at `http://localhost:3100`. With `DATABASE_URL` unset, an embedded PostgreSQL is used. To use your own database:

```bash
DATABASE_URL=postgres://user:password@host:5432/orkania pnpm dev
```

Development, database, and testing details are in [`doc/DEVELOPING.md`](doc/DEVELOPING.md) and [`doc/DATABASE.md`](doc/DATABASE.md).

## On-premise and sovereign deployments

ORKANIA runs fully self-hosted: Node.js server, your PostgreSQL, S3-compatible storage, Docker.

1. Build from a pinned commit through your internal npm mirror and image registry.
2. Disable outbound telemetry and keep egress closed by default.
3. Use agents that support local models (OpenCode, OpenClaw, or your own HTTP agents) and serve open-weight models with vLLM on internal GPUs.
4. Keep approval gates on for every governed action and forward the activity log to your SIEM.

Cloud-only harnesses (for example Claude Code, Codex, Gemini CLI, Cursor) call their vendors' APIs and are not suitable for an air-gapped deployment.

## Compatibility notes

- Internal package names (`@paperclipai/*`), the `paperclipai` CLI, environment variables (`PAPERCLIP_*`), the `paperclip` agent skill name, API paths and storage keys are unchanged so that upstream fixes merge cleanly and existing agent skills keep working. All visible text (UI, server messages, CLI output, agent prompts, docs) says ORKANIA.
- Documentation links still point to upstream Paperclip docs until ORKANIA publishes its own.

## Privacy by default

ORKANIA sends nothing to Paperclip or to Optimium Nexus by default: product telemetry, shared feedback and the announcements feed are off until you point them at a destination you run. See [`doc/PRIVACY-DEFAULTS.md`](doc/PRIVACY-DEFAULTS.md).

## Legal

Templates for the Terms of Service, Privacy Policy, Data Processing Agreement (GDPR Art. 28 with the 2021 SCCs), sub-processors, Acceptable Use Policy (EU AI Act Art. 5), cookies and legal notice, in English and French, live in [`legal/`](legal/) and are served in the app at `/legal`. Have them reviewed by counsel and complete every `[TO COMPLETE]` field before publication.

## License

MIT. ORKANIA is built on [Paperclip](https://github.com/paperclipai/paperclip) (Copyright (c) 2025 Paperclip AI), used under the MIT License. See [LICENSE](LICENSE) and [NOTICE](NOTICE). The original upstream README is kept at [`doc/UPSTREAM-README.md`](doc/UPSTREAM-README.md).

Copyright (c) 2026 Optimium Nexus LLC.
