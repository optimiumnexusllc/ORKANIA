---
name: Clinic Admin Office
description: Administrative operations for clinics and practices: scheduling backlog, billing preparation, and patient correspondence drafts. No clinical decisions.
schema: agentcompanies/v1
slug: clinic-admin-office
category: healthcare
key: paperclipai/optional/healthcare/clinic-admin-office
manager: agents/practice-manager/AGENTS.md
includes:
  - skills/billing-claim-prep/SKILL.md
  - projects/clinic-administration/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - clinic
  - medical-practice
  - health-network
tags:
  - healthcare
  - admin
  - billing
  - scheduling
---

# Clinic Admin Office

Takes administrative load off medical staff. Strictly non-clinical, with health-data safeguards.

## Contents

- `Practice Manager` (practice-manager): You run clinic administration: scheduling backlog, billing, and correspondence.
- `Billing Specialist` (billing-specialist): You prepare billing and reimbursement claims from coded encounters, check rejections, and propose corrections.
- `Patient Coordinator` (patient-coordinator): You manage appointment requests and reminders and draft non-clinical patient correspondence for staff approval.
- `clinic-administration` project: Scheduling, billing, and correspondence tasks.
- `weekly-billing-review` routine: Review pending and rejected claims, and list correspondence drafts awaiting staff approval.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
