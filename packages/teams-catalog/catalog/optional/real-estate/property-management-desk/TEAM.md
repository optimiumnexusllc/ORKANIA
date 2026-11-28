---
name: Property Management Desk
description: Tenant requests, maintenance coordination, rent follow-up, and owner reporting for property managers and landlords.
schema: agentcompanies/v1
slug: property-management-desk
category: real-estate
key: paperclipai/optional/real-estate/property-management-desk
manager: agents/portfolio-manager/AGENTS.md
includes:
  - skills/maintenance-triage/SKILL.md
  - skills/owner-monthly-report/SKILL.md
  - projects/portfolio-operations/PROJECT.md
defaultInstall: false
recommendedForCompanyTypes:
  - property-manager
  - landlord
  - real-estate-agency
tags:
  - real-estate
  - property-management
  - maintenance
  - rent
---

# Property Management Desk

Handles the steady flow of tenant and owner requests across a portfolio.

## Contents

- `Portfolio Manager` (portfolio-manager): You oversee the portfolio.
- `Tenant Relations Agent` (tenant-relations-agent): You log and triage tenant requests, classify urgency, and draft replies and appointment proposals.
- `Maintenance Coordinator` (maintenance-coordinator): You turn maintenance requests into work orders, compare contractor quotes, and track completion and invoices.
- `portfolio-operations` project: Tenant requests, maintenance, and owner reporting.
- `weekly-portfolio-review` routine: Review open requests and work orders, chase overdue items, and list rent arrears needing a human decision.

## Governance

Agents prepare, draft, check, and recommend. A named human approves every decision that affects a customer, money, a legal position, or an external system of record. Agents never send external communications, move funds, file with an authority, or change production data without an approval recorded on the task.
