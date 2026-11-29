import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@paperclipai/db";
import { computeRoi } from "@paperclipai/shared";
import { costRoutes } from "../routes/costs.js";
import { errorHandler } from "../middleware/error-handler.js";

const mocks = vi.hoisted(() => ({ roi: vi.fn(), decide: vi.fn() }));
vi.mock("../services/roi.js", () => ({ roiService: () => ({ get: mocks.roi }) }));
vi.mock("../routes/ai-connections.js", () => ({ canManageAiConnections: vi.fn() }));
vi.mock("../services/index.js", () => ({
  heartbeatService: () => ({}), costService: () => ({}), financeService: () => ({}), budgetService: () => ({}),
  companyService: () => ({}), agentService: () => ({}), issueService: () => ({}), accessService: () => ({ decide: mocks.decide }),
}));
vi.mock("../services/accounting-integrity.js", () => ({ accountingIntegrityService: () => ({}) }));
vi.mock("../services/billing-reconciliation.js", () => ({ billingReconciliationService: () => ({}) }));

const companyId = "11111111-1111-4111-8111-111111111111";
const path = `/api/companies/${companyId}/costs/roi`;

function app(type: "board" | "agent" = "board") {
  const instance = express();
  instance.use(express.json());
  instance.use((req, _res, next) => {
    req.actor = type === "board"
      ? { type: "board", source: "session", userId: "alice", companyIds: [companyId], memberships: [{ companyId, status: "active", membershipRole: "member" }] } as typeof req.actor
      : { type: "agent", agentId: "agent", companyId } as typeof req.actor;
    next();
  });
  instance.use("/api", costRoutes({} as Db));
  instance.use(errorHandler);
  return instance;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.decide.mockResolvedValue({ allowed: true });
  mocks.roi.mockResolvedValue({ companyId, tasksCompleted: 0 });
});

describe("ROI route", () => {
  it("applies defaults and passes stated assumptions", async () => {
    expect((await request(app()).get(path)).status).toBe(200);
    expect(mocks.roi).toHaveBeenLastCalledWith(companyId, { days: 30, minutesPerTask: 30, hourlyRateCents: 5000 });
    await request(app()).get(`${path}?days=90&minutesPerTask=45&hourlyRateCents=8000`);
    expect(mocks.roi).toHaveBeenLastCalledWith(companyId, { days: 90, minutesPerTask: 45, hourlyRateCents: 8000 });
  });

  it("rejects agents, other companies, denied cost visibility and invalid assumptions", async () => {
    expect((await request(app("agent")).get(path)).status).toBe(403);
    expect((await request(app()).get("/api/companies/other/costs/roi")).status).toBe(403);
    expect((await request(app()).get(`${path}?days=0`)).status).toBe(400);
    expect((await request(app()).get(`${path}?hourlyRateCents=-1`)).status).toBe(400);
    mocks.decide.mockResolvedValue({ allowed: false });
    expect((await request(app()).get(path)).status).toBe(403);
    expect(mocks.roi).not.toHaveBeenCalled();
  });
});

describe("ROI arithmetic", () => {
  it("derives hours, human cost, savings and the return multiple", () => {
    expect(computeRoi({ tasksCompleted: 120, aiSpendCents: 30_000, minutesPerTask: 30, hourlyRateCents: 5_000 })).toEqual({
      hoursSaved: 60,
      humanEquivalentCostCents: 300_000,
      estimatedSavingsCents: 270_000,
      costPerTaskCents: 250,
      returnMultiple: 10,
    });
  });

  it("does not divide by zero", () => {
    expect(computeRoi({ tasksCompleted: 0, aiSpendCents: 0, minutesPerTask: 30, hourlyRateCents: 5_000 })).toMatchObject({
      costPerTaskCents: null,
      returnMultiple: null,
      estimatedSavingsCents: 0,
    });
  });

  it("reports negative savings when AI costs more than the human estimate", () => {
    expect(computeRoi({ tasksCompleted: 1, aiSpendCents: 10_000, minutesPerTask: 6, hourlyRateCents: 5_000 }).estimatedSavingsCents).toBe(-9_500);
  });
});
