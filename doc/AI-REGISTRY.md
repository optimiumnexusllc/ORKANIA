# AI system registry

`/ai-registry` lists every agent of a company with the model it runs on and its
EU AI Act classification, for the DPO, auditors or a regulator.

- **Classification is a human decision.** Board users with `agents:configure`
  set it; agents cannot read or change it through this API. Each change is
  written to the activity log (`agent.ai_governance_classified`).
- **Levels:** unclassified, minimal, limited (transparency), high, prohibited.
  High-risk needs an Annex III area and a human oversight description.
- **Storage:** `agents.metadata.aiGovernance`, merged atomically so other
  metadata keys are kept. No schema migration.
- **Export:** `GET /api/companies/:companyId/ai-registry.csv` (requires
  `agents:read`); each export is logged (`ai_registry.exported`). Cells that
  start with a formula character are neutralized.
- **Needs review:** unclassified agents and anything marked prohibited.
