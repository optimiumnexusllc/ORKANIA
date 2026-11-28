---
name: Claims Operations
description: First notice of loss intake, claim file completeness, fraud-indicator flagging, and settlement preparation for insurers and brokers.
schema: agentcompanies/v1
slug: claims-operations
category: insurance
key: paperclipai/optional/insurance/claims-operations
manager: agents/claims-manager/AGENTS.md
includes:
  - skills/claim-file-check/SKILL.md
  - projects/claims-queue/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - insurer
  - broker
  - mga
tags:
  - insurance
  - claims
  - fnol
  - broker
---

# Claims Operations

Prepares complete claim files and flags anomalies; adjusters decide coverage and settlement.

## Contents

- `Claims Manager` (claims-manager): You manage the claims queue, assign files, monitor cycle time, and escalate coverage questions to a licensed adjuster.
- `FNOL Intake Agent` (intake-agent): You register first notices of loss, extract facts from declarations and attachments, and request missing documents.
- `Claims Analyst` (claims-analyst): You check policy terms against the facts, list potential exclusions and fraud indicators with evidence, and prepare a settlement proposal for the adjuster.
- `claims-queue` project: Open claims from intake to settlement proposal.
- `daily-claims-triage` routine: Triage new claims, chase missing documents, and list files ready for adjuster decision.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
