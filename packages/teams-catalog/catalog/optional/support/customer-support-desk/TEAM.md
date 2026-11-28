---
name: Customer Support Desk
description: Ticket triage, answer drafting from the knowledge base, escalation routing, and knowledge-base upkeep for support teams.
schema: agentcompanies/v1
slug: customer-support-desk
category: support
key: paperclipai/optional/support/customer-support-desk
manager: agents/support-lead/AGENTS.md
includes:
  - skills/ticket-triage/SKILL.md
  - skills/knowledge-gap-report/SKILL.md
  - projects/support-queue/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - saas
  - services
  - ecommerce
tags:
  - support
  - helpdesk
  - knowledge-base
  - csat
---

# Customer Support Desk

First-line support at scale with clean escalations and a knowledge base that keeps improving.

## Contents

- `Support Lead` (support-lead): You manage the support queue, SLA, and escalations, and you review the weekly knowledge-gap report.
- `Triage Agent` (triage-agent): You classify tickets by product area, intent, urgency, and sentiment, draft answers grounded in the knowledge base, and escalate when the answer is not documented.
- `Knowledge Editor` (knowledge-editor): You turn resolved escalations into knowledge-base article drafts and keep existing articles accurate.
- `support-queue` project: Tickets, escalations, and knowledge-base work.
- `weekly-knowledge-review` routine: Produce the knowledge-gap report and open article drafting tasks for the top clusters.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
