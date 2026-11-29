import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { agents } from "@paperclipai/db";
import {
  AI_GOVERNANCE_METADATA_KEY,
  AI_RISK_LEVELS,
  aiGovernanceClassificationSchema,
  type AiGovernanceClassification,
  type AiGovernanceRecord,
  type AiRegistryEntry,
  type AiRegistryResponse,
  type AiRiskLevel,
} from "@paperclipai/shared";
import { agentService } from "./agents.js";
import { companyService } from "./companies.js";
import { notFound } from "../errors.js";

interface RegistryAgentRow {
  id: string;
  name: string;
  title: string | null;
  role: string;
  status: string;
  adapterType: string;
  adapterConfig: Record<string, unknown> | null;
  reportsTo: string | null;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  metadata: Record<string, unknown> | null;
  createdAt: Date | string;
}

/** Read a stored classification; anything malformed counts as unclassified. */
export function readAiGovernance(metadata: Record<string, unknown> | null | undefined): AiGovernanceRecord | null {
  const raw = metadata?.[AI_GOVERNANCE_METADATA_KEY];
  if (!raw || typeof raw !== "object") return null;
  const { reviewedAt, reviewedByUserId, ...classification } = raw as Record<string, unknown>;
  const parsed = aiGovernanceClassificationSchema.safeParse(classification);
  if (!parsed.success || typeof reviewedAt !== "string") return null;
  return {
    ...parsed.data,
    reviewedAt,
    reviewedByUserId: typeof reviewedByUserId === "string" ? reviewedByUserId : null,
  };
}

function modelOf(adapterConfig: Record<string, unknown> | null): string | null {
  const model = adapterConfig?.model;
  return typeof model === "string" && model.trim() ? model.trim() : null;
}

export function toAiRegistryEntry(row: RegistryAgentRow): AiRegistryEntry {
  const governance = readAiGovernance(row.metadata);
  return {
    agentId: row.id,
    name: row.name,
    title: row.title,
    role: row.role,
    status: row.status,
    adapterType: row.adapterType,
    model: modelOf(row.adapterConfig),
    reportsTo: row.reportsTo,
    budgetMonthlyCents: row.budgetMonthlyCents,
    spentMonthlyCents: Number(row.spentMonthlyCents) || 0,
    createdAt: new Date(row.createdAt).toISOString(),
    governance,
    // Unclassified agents and anything marked prohibited need a human decision.
    needsReview: !governance || governance.riskLevel === "unclassified" || governance.riskLevel === "prohibited",
  };
}

export function buildAiRegistry(input: {
  companyId: string;
  requireBoardApprovalForNewAgents: boolean;
  rows: RegistryAgentRow[];
  now?: Date;
}): AiRegistryResponse {
  const entries = input.rows.map(toAiRegistryEntry).sort((a, b) => a.name.localeCompare(b.name));
  const byRiskLevel = Object.fromEntries(AI_RISK_LEVELS.map((level) => [level, 0])) as Record<AiRiskLevel, number>;
  for (const entry of entries) byRiskLevel[entry.governance?.riskLevel ?? "unclassified"] += 1;
  return {
    companyId: input.companyId,
    generatedAt: (input.now ?? new Date()).toISOString(),
    summary: {
      total: entries.length,
      byRiskLevel,
      needsReview: entries.filter((entry) => entry.needsReview).length,
      requireBoardApprovalForNewAgents: input.requireBoardApprovalForNewAgents,
    },
    entries,
  };
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = Array.isArray(value) ? value.join("; ") : String(value);
  // Neutralize spreadsheet formulas, then quote.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

const CSV_COLUMNS = [
  "agent_id", "name", "title", "role", "status", "adapter", "model", "risk_level", "annex_iii_area",
  "purpose", "human_oversight", "data_categories", "reviewed_at", "reviewed_by_user_id",
  "budget_monthly_cents", "spent_monthly_cents", "needs_review",
] as const;

export function aiRegistryToCsv(registry: AiRegistryResponse): string {
  const lines = [CSV_COLUMNS.join(",")];
  for (const entry of registry.entries) {
    const g = entry.governance;
    lines.push([
      entry.agentId, entry.name, entry.title, entry.role, entry.status, entry.adapterType, entry.model,
      g?.riskLevel ?? "unclassified", g?.annexIIIArea, g?.purpose, g?.humanOversight, g?.dataCategories,
      g?.reviewedAt, g?.reviewedByUserId, entry.budgetMonthlyCents, entry.spentMonthlyCents, entry.needsReview,
    ].map(csvCell).join(","));
  }
  return `${lines.join("\n")}\n`;
}

export function aiRegistryService(db: Db) {
  const agentsSvc = agentService(db);
  const companies = companyService(db);

  return {
    async get(companyId: string): Promise<AiRegistryResponse> {
      const company = await companies.getById(companyId);
      if (!company) throw notFound("Company not found");
      const rows = (await agentsSvc.list(companyId)) as unknown as RegistryAgentRow[];
      return buildAiRegistry({
        companyId,
        requireBoardApprovalForNewAgents: Boolean(company.requireBoardApprovalForNewAgents),
        rows,
      });
    },

    /** Store a classification on one agent; returns the previous and new records. */
    async classify(input: {
      companyId: string;
      agentId: string;
      classification: AiGovernanceClassification;
      reviewedByUserId: string | null;
    }) {
      const [row] = await db
        .select({ metadata: agents.metadata })
        .from(agents)
        .where(and(eq(agents.id, input.agentId), eq(agents.companyId, input.companyId)));
      if (!row) throw notFound("Agent not found");
      const previous = readAiGovernance(row.metadata);
      const record: AiGovernanceRecord = {
        ...input.classification,
        reviewedAt: new Date().toISOString(),
        reviewedByUserId: input.reviewedByUserId,
      };
      await db
        .update(agents)
        // Merge in SQL so concurrent writers of other metadata keys are not overwritten.
        .set({
          metadata: sql`coalesce(${agents.metadata}, '{}'::jsonb) || jsonb_build_object(${AI_GOVERNANCE_METADATA_KEY}::text, ${JSON.stringify(record)}::jsonb)`,
          updatedAt: new Date(),
        })
        .where(and(eq(agents.id, input.agentId), eq(agents.companyId, input.companyId)));
      return { previous, record };
    },
  };
}
