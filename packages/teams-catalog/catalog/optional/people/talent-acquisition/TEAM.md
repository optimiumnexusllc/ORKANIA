---
name: Talent Acquisition
description: Job descriptions, sourcing lists, structured screening summaries, and interview logistics for HR teams and recruiters.
schema: agentcompanies/v1
slug: talent-acquisition
category: people
key: paperclipai/optional/people/talent-acquisition
manager: agents/talent-lead/AGENTS.md
includes:
  - skills/structured-screening/SKILL.md
  - projects/open-roles/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - hr-team
  - recruitment-agency
  - scaleup
tags:
  - hr
  - recruiting
  - sourcing
  - ai-act-high-risk
---

# Talent Acquisition

Speeds up recruiting logistics with structured, explainable summaries. Humans make every hiring decision.

## Contents

- `Talent Lead` (talent-lead): You coordinate open roles, hiring plans, and pipeline metrics.
- `Sourcer` (sourcer): You draft inclusive job descriptions and build sourcing search strings and channel plans.
- `Recruiting Coordinator` (recruiting-coordinator): You schedule interviews, prepare interview kits, and compile structured feedback for the hiring committee.
- `open-roles` project: Job descriptions, sourcing, and interview logistics per role.
- `weekly-hiring-sync` routine: Report pipeline per open role, list interviews to schedule, and flag roles at risk of missing their target date.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
