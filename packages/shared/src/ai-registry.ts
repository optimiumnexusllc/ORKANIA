import { z } from "zod";

/**
 * AI system registry: one entry per agent, classified against the EU AI Act
 * (Regulation (EU) 2024/1689). The classification is a human decision stored
 * on the agent; the rest of the entry is derived from live configuration.
 */
export const AI_RISK_LEVELS = ["unclassified", "minimal", "limited", "high", "prohibited"] as const;
export type AiRiskLevel = (typeof AI_RISK_LEVELS)[number];

/** AI Act Annex III areas that make a stand-alone system high-risk. */
export const AI_ACT_ANNEX_III_AREAS = [
  "biometrics",
  "critical_infrastructure",
  "education",
  "employment",
  "essential_services",
  "law_enforcement",
  "migration_border",
  "justice_democracy",
] as const;
export type AiActAnnexIIIArea = (typeof AI_ACT_ANNEX_III_AREAS)[number];

/** Key under `agents.metadata` that holds the classification. */
export const AI_GOVERNANCE_METADATA_KEY = "aiGovernance";

const text = (max: number) => z.string().trim().max(max);

export const aiGovernanceClassificationSchema = z
  .object({
    riskLevel: z.enum(AI_RISK_LEVELS),
    annexIIIArea: z.enum(AI_ACT_ANNEX_III_AREAS).nullable().default(null),
    purpose: text(500).default(""),
    humanOversight: text(1000).default(""),
    dataCategories: z.array(text(80).min(1)).max(20).default([]),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.riskLevel === "high") {
      if (!value.annexIIIArea) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["annexIIIArea"], message: "High-risk systems need an Annex III area" });
      }
      if (!value.humanOversight) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["humanOversight"], message: "High-risk systems need a human oversight description" });
      }
    }
    if (value.riskLevel !== "high" && value.annexIIIArea) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["annexIIIArea"], message: "Only high-risk systems take an Annex III area" });
    }
  });
export type AiGovernanceClassificationInput = z.input<typeof aiGovernanceClassificationSchema>;
export type AiGovernanceClassification = z.output<typeof aiGovernanceClassificationSchema>;

export interface AiGovernanceRecord extends AiGovernanceClassification {
  reviewedAt: string;
  reviewedByUserId: string | null;
}

export interface AiRegistryEntry {
  agentId: string;
  name: string;
  title: string | null;
  role: string;
  status: string;
  adapterType: string;
  model: string | null;
  reportsTo: string | null;
  budgetMonthlyCents: number;
  spentMonthlyCents: number;
  createdAt: string;
  governance: AiGovernanceRecord | null;
  /** Classification missing, or high-risk without oversight. */
  needsReview: boolean;
}

export interface AiRegistrySummary {
  total: number;
  byRiskLevel: Record<AiRiskLevel, number>;
  needsReview: number;
  requireBoardApprovalForNewAgents: boolean;
}

export interface AiRegistryResponse {
  companyId: string;
  generatedAt: string;
  summary: AiRegistrySummary;
  entries: AiRegistryEntry[];
}
