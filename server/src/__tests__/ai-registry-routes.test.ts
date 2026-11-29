import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockAccessService = vi.hoisted(() => ({ canUser: vi.fn() }));
const mockRegistry = vi.hoisted(() => ({ get: vi.fn(), classify: vi.fn() }));
const mockLogActivity = vi.hoisted(() => vi.fn());

vi.mock("../services/index.js", () => ({ accessService: () => mockAccessService }));
vi.mock("../services/activity-log.js", () => ({ logActivity: mockLogActivity }));
vi.mock("../services/ai-registry.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/ai-registry.js")>();
  return { ...actual, aiRegistryService: () => mockRegistry };
});

const boardUser = { type: "board", userId: "user-1", companyIds: ["company-1"], source: "session", isInstanceAdmin: false };

async function createApp(actor: Record<string, unknown> = boardUser) {
  vi.resetModules();
  const [{ errorHandler }, { aiRegistryRoutes }] = await Promise.all([
    import("../middleware/index.js"),
    import("../routes/ai-registry.js"),
  ]);
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as any).actor = { ...actor };
    next();
  });
  app.use("/api", aiRegistryRoutes({} as any));
  app.use(errorHandler);
  return app;
}

const emptyRegistry = {
  companyId: "company-1",
  generatedAt: "2026-11-29T00:00:00.000Z",
  summary: { total: 0, byRiskLevel: { unclassified: 0, minimal: 0, limited: 0, high: 0, prohibited: 0 }, needsReview: 0, requireBoardApprovalForNewAgents: true },
  entries: [],
};

describe("AI registry routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAccessService.canUser.mockResolvedValue(true);
    mockRegistry.get.mockResolvedValue(emptyRegistry);
    mockRegistry.classify.mockResolvedValue({
      previous: null,
      record: { riskLevel: "minimal", annexIIIArea: null, purpose: "", humanOversight: "", dataCategories: [], reviewedAt: "2026-11-29T00:00:00.000Z", reviewedByUserId: "user-1" },
    });
  });

  it("returns the registry to a board user with agents:read", async () => {
    const res = await request(await createApp()).get("/api/companies/company-1/ai-registry");
    expect(res.status).toBe(200);
    expect(res.body.summary.total).toBe(0);
    expect(mockAccessService.canUser).toHaveBeenCalledWith("company-1", "user-1", "agents:read");
  });

  it("refuses agents and users of other companies", async () => {
    const agentRes = await request(await createApp({ type: "agent", agentId: "agent-1", companyId: "company-1" }))
      .get("/api/companies/company-1/ai-registry");
    expect(agentRes.status).toBe(403);
    const otherRes = await request(await createApp()).get("/api/companies/company-2/ai-registry");
    expect(otherRes.status).toBe(403);
    expect(mockRegistry.get).not.toHaveBeenCalled();
  });

  it("refuses classification without agents:configure", async () => {
    mockAccessService.canUser.mockImplementation(async (_c: string, _u: string, key: string) => key === "agents:read");
    const res = await request(await createApp())
      .put("/api/companies/company-1/ai-registry/agents/agent-1")
      .send({ riskLevel: "minimal" });
    expect(res.status).toBe(403);
    expect(mockRegistry.classify).not.toHaveBeenCalled();
  });

  it("rejects an invalid high-risk classification before writing", async () => {
    const res = await request(await createApp())
      .put("/api/companies/company-1/ai-registry/agents/agent-1")
      .send({ riskLevel: "high" });
    expect(res.status).toBe(400);
    expect(mockRegistry.classify).not.toHaveBeenCalled();
  });

  it("stores a classification and logs it", async () => {
    const res = await request(await createApp())
      .put("/api/companies/company-1/ai-registry/agents/agent-1")
      .send({ riskLevel: "minimal" });
    expect(res.status).toBe(200);
    expect(mockRegistry.classify).toHaveBeenCalledWith(expect.objectContaining({
      companyId: "company-1", agentId: "agent-1", reviewedByUserId: "user-1",
    }));
    expect(mockLogActivity).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      action: "agent.ai_governance_classified", entityType: "agent", entityId: "agent-1", actorId: "user-1",
      details: { previousRiskLevel: "unclassified", riskLevel: "minimal", annexIIIArea: null },
    }));
  });

  it("logs CSV exports", async () => {
    const res = await request(await createApp()).get("/api/companies/company-1/ai-registry.csv");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(mockLogActivity).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: "ai_registry.exported" }));
  });
});
