---
name: kyc-file-review
description: Review a KYC/AML file for completeness and consistency and produce a gap list with evidence.
slug: kyc-file-review
tags:
  - banking
  - kyc
---

# Kyc File Review

Review a KYC/AML file for completeness and consistency and produce a gap list with evidence.

## Procedure

1. Load the bank's KYC checklist for the customer segment.
2. Verify each required document is present, legible, and not expired.
3. Reconcile identity data across documents and flag mismatches.
4. Map the ownership chain down to every beneficial owner above the applicable threshold.
5. Attach screening results supplied by the bank's screening tool; never run screening outside approved tools.
6. Output: a gap table (item, status, evidence, action) and a risk-relevant notes section for the analyst.

## Guardrails

State what evidence each conclusion rests on. When information is missing, say so and request it rather than assuming. Hand decisions to the accountable human.
