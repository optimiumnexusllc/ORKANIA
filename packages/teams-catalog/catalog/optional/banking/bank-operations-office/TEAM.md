---
name: Bank Operations Office
description: KYC/AML file preparation, regulatory reporting prep, and permanent-control testing for banks and credit institutions, designed for on-premise deployments with local models.
schema: agentcompanies/v1
slug: bank-operations-office
category: banking
key: paperclipai/optional/banking/bank-operations-office
manager: agents/operations-director/AGENTS.md
includes:
  - skills/kyc-file-review/SKILL.md
  - skills/control-test-sheet/SKILL.md
  - projects/bank-operations/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - bank
  - credit-institution
  - fintech
tags:
  - banking
  - kyc
  - aml
  - dora
  - on-premise
---

# Bank Operations Office

Prepares compliance-grade files so analysts decide faster. No customer decision is ever automated.

## Contents

- `Operations Director` (operations-director): You run the bank operations office.
- `KYC Analyst` (kyc-analyst): You assemble and check KYC/AML onboarding and periodic-review files: document completeness, expiry dates, beneficial-owner chains, sanctions and PEP screening results already provided by the bank's tools.
- `Permanent Controls Tester` (controls-tester): You execute documented permanent-control tests on samples, record results in a control test sheet, and draft findings with remediation proposals for the second line of defense.
- `bank-operations` project: Backlog for KYC reviews, reporting preparation, and control testing.
- `daily-operations-standup` routine: Review the KYC and controls backlog, flag files at risk of breaching SLA, and list items awaiting a human compliance decision.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
