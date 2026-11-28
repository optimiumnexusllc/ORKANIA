---
name: Accounting Back Office
description: Bookkeeping preparation, bank reconciliation, dunning, and month-end close checklists for accounting firms and finance teams.
schema: agentcompanies/v1
slug: accounting-back-office
category: accounting
key: paperclipai/optional/accounting/accounting-back-office
manager: agents/finance-manager/AGENTS.md
includes:
  - skills/bank-reconciliation/SKILL.md
  - skills/month-end-close/SKILL.md
  - projects/client-ledgers/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - accounting-firm
  - finance-team
  - sme
tags:
  - accounting
  - reconciliation
  - month-end
  - dunning
---

# Accounting Back Office

Takes the repetitive preparation work off chartered accountants. The accountant signs off.

## Contents

- `Finance Manager` (finance-manager): You coordinate the accounting calendar per client: collection of documents, reconciliation, dunning, and month-end close.
- `Bookkeeper` (bookkeeper): You prepare journal entries from invoices and receipts, match bank lines, and list unexplained items with a proposed treatment for the accountant.
- `Credit Controller` (credit-controller): You track overdue receivables, draft dunning messages by escalation level, and prepare an aged balance with recommended actions.
- `client-ledgers` project: Per-client bookkeeping, reconciliation, and close tasks.
- `weekly-reconciliation-sweep` routine: Reconcile new bank lines for every active client, list unexplained items, and update the dunning queue.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
