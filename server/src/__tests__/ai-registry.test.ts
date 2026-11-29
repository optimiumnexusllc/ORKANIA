import { describe, expect, it } from "vitest";
import { aiGovernanceClassificationSchema } from "@paperclipai/shared";
import { aiRegistryToCsv, buildAiRegistry, readAiGovernance } from "../services/ai-registry.js";

function row(overrides: Partial<Parameters<typeof buildAiRegistry>[0]["rows"][number]> = {}) {
  return {
    id: "agent-1",
    name: "KYC Analyst",
    title: null,
    role: "general",
    status: "idle",
    adapterType: "opencode_local",
    adapterConfig: { model: "mistral-large" },
    reportsTo: null,
    budgetMonthlyCents: 5000,
    spentMonthlyCents: 1200,
    metadata: null,
    createdAt: new Date("2026-11-01T00:00:00Z"),
    ...overrides,
  };
}

const high = {
  riskLevel: "high",
  annexIIIArea: "essential_services",
  purpose: "Prepare credit files",
  humanOversight: "Credit officer approves every decision",
  dataCategories: ["identity", "financial"],
  reviewedAt: "2026-11-02T00:00:00.000Z",
  reviewedByUserId: "user-1",
};

describe("AI governance classification schema", () => {
  it("requires an Annex III area and oversight for high-risk systems", () => {
    const result = aiGovernanceClassificationSchema.safeParse({ riskLevel: "high" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(["annexIIIArea", "humanOversight"]);
  });

  it("rejects an Annex III area on a non-high-risk system", () => {
    expect(aiGovernanceClassificationSchema.safeParse({ riskLevel: "minimal", annexIIIArea: "education" }).success).toBe(false);
  });

  it("fills defaults for a minimal classification", () => {
    expect(aiGovernanceClassificationSchema.parse({ riskLevel: "minimal" })).toEqual({
      riskLevel: "minimal", annexIIIArea: null, purpose: "", humanOversight: "", dataCategories: [],
    });
  });
});

describe("AI registry", () => {
  it("treats missing or malformed classifications as unclassified", () => {
    expect(readAiGovernance(null)).toBeNull();
    expect(readAiGovernance({ aiGovernance: { riskLevel: "high" } })).toBeNull();
    expect(readAiGovernance({ aiGovernance: { riskLevel: "minimal" } })).toBeNull(); // no reviewedAt
    expect(readAiGovernance({ aiGovernance: high })?.riskLevel).toBe("high");
  });

  it("derives entries, counts risk levels and flags what needs review", () => {
    const registry = buildAiRegistry({
      companyId: "company-1",
      requireBoardApprovalForNewAgents: true,
      now: new Date("2026-11-29T00:00:00Z"),
      rows: [
        row({ id: "a", name: "Zeta", metadata: { aiGovernance: high } }),
        row({ id: "b", name: "Alpha" }),
        row({ id: "c", name: "Mid", metadata: { aiGovernance: { riskLevel: "prohibited", reviewedAt: "2026-11-02T00:00:00.000Z" } } }),
      ],
    });

    expect(registry.entries.map((entry) => entry.name)).toEqual(["Alpha", "Mid", "Zeta"]);
    expect(registry.entries[2]).toMatchObject({ model: "mistral-large", needsReview: false, spentMonthlyCents: 1200 });
    expect(registry.summary).toEqual({
      total: 3,
      byRiskLevel: { unclassified: 1, minimal: 0, limited: 0, high: 1, prohibited: 1 },
      needsReview: 2,
      requireBoardApprovalForNewAgents: true,
    });
  });

  it("exports CSV with one row per agent and neutralizes formula injection", () => {
    const registry = buildAiRegistry({
      companyId: "company-1",
      requireBoardApprovalForNewAgents: false,
      rows: [row({ name: "=HYPERLINK(\"x\")", metadata: { aiGovernance: high } })],
    });
    const lines = aiRegistryToCsv(registry).trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("risk_level");
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines[1]).toContain(`"identity; financial"`);
  });
});
