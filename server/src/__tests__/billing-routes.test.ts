import { createHmac } from "node:crypto";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockBilling = vi.hoisted(() => ({
  getStatus: vi.fn(),
  startCheckout: vi.fn(),
  openPortal: vi.fn(),
  applyEvent: vi.fn(),
}));
const mockLogActivity = vi.hoisted(() => vi.fn());

vi.mock("../services/activity-log.js", () => ({ logActivity: mockLogActivity }));
vi.mock("../services/billing.js", () => ({ billingService: () => mockBilling }));

const config = {
  secretKey: "sk_test_x",
  webhookSecret: "whsec_x",
  catalog: { plans: [] },
  trialDays: 14,
  meteredBillers: [],
  meterEventName: "e",
  usageIntervalMinutes: 60,
  apiBase: "https://api.stripe.com",
};

const owner = { type: "board", userId: "user-1", companyIds: ["company-1"], source: "session", isInstanceAdmin: false };

/** db stub: membership lookups return `membership`, company lookups a prefix. */
function fakeDb(membership: boolean) {
  const chain = (rows: unknown[]) => {
    const query: any = { from: () => query, where: () => Promise.resolve(rows) };
    return query;
  };
  return {
    select: (fields: Record<string, unknown>) => chain("role" in fields ? (membership ? [{ role: "owner" }] : []) : [{ prefix: "ACME" }]),
  } as any;
}

async function createApp(opts: { actor?: Record<string, unknown>; billing?: boolean; membership?: boolean } = {}) {
  vi.resetModules();
  const [{ errorHandler }, { billingRoutes }] = await Promise.all([
    import("../middleware/index.js"),
    import("../routes/billing.js"),
  ]);
  const app = express();
  app.use(express.json({ verify: (req, _res, buf) => { (req as any).rawBody = buf; } }));
  app.use((req, _res, next) => {
    (req as any).actor = { ...(opts.actor ?? owner) };
    next();
  });
  app.use("/api", billingRoutes(fakeDb(opts.membership ?? true), opts.billing === false ? null : (config as any), { publicBaseUrl: "https://app.example.com" }));
  app.use(errorHandler);
  return app;
}

function signed(body: object, secret = config.webhookSecret) {
  const payload = JSON.stringify(body);
  const t = Math.floor(Date.now() / 1000);
  return { payload, header: `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}` };
}

describe("billing routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBilling.getStatus.mockResolvedValue({ enabled: true, companyId: "company-1" });
    mockBilling.startCheckout.mockResolvedValue({ url: "https://checkout.stripe.com/x", plan: { id: "pro" } });
    mockBilling.openPortal.mockResolvedValue({ url: "https://billing.stripe.com/x" });
    mockBilling.applyEvent.mockResolvedValue({ companyId: "company-1", status: "active" });
  });

  it("reports billing as disabled when Stripe is not configured", async () => {
    const res = await request(await createApp({ billing: false })).get("/api/companies/company-1/billing");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ enabled: false });
  });

  it("shows status to members and tells whether they can manage", async () => {
    const res = await request(await createApp({ membership: false })).get("/api/companies/company-1/billing");
    expect(res.status).toBe(200);
    expect(mockBilling.getStatus).toHaveBeenCalledWith("company-1", false);
  });

  it("refuses other companies and agents", async () => {
    expect((await request(await createApp()).get("/api/companies/company-2/billing")).status).toBe(403);
    const agent = { type: "agent", agentId: "a1", companyId: "company-1" };
    expect((await request(await createApp({ actor: agent })).get("/api/companies/company-1/billing")).status).toBe(403);
  });

  it("starts checkout for owners with company-prefixed return URLs and logs it", async () => {
    const res = await request(await createApp()).post("/api/companies/company-1/billing/checkout").send({ planId: "pro" });
    expect(res.status).toBe(200);
    expect(res.body.url).toBe("https://checkout.stripe.com/x");
    expect(mockBilling.startCheckout).toHaveBeenCalledWith("company-1", "pro", {
      successUrl: "https://app.example.com/ACME/billing?checkout=success",
      cancelUrl: "https://app.example.com/ACME/billing?checkout=canceled",
    });
    expect(mockLogActivity).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: "billing.checkout_started", actorId: "user-1" }));
  });

  it("refuses checkout and portal to members who are not owners or admins", async () => {
    const app = await createApp({ membership: false });
    expect((await request(app).post("/api/companies/company-1/billing/checkout").send({ planId: "pro" })).status).toBe(403);
    expect((await request(app).post("/api/companies/company-1/billing/portal")).status).toBe(403);
    expect(mockBilling.startCheckout).not.toHaveBeenCalled();
  });

  it("validates the checkout body", async () => {
    const res = await request(await createApp()).post("/api/companies/company-1/billing/checkout").send({ planId: "pro", extra: 1 });
    expect(res.status).toBe(400);
  });

  it("applies signed webhooks and logs the change", async () => {
    const event = { id: "evt_1", type: "customer.subscription.updated", created: 1, data: { object: { id: "sub_1" } } };
    const { payload, header } = signed(event);
    const res = await request(await createApp({ actor: { type: "none" } }))
      .post("/api/billing/stripe/webhook").set("Content-Type", "application/json").set("Stripe-Signature", header).send(payload);
    expect(res.status).toBe(200);
    expect(mockBilling.applyEvent).toHaveBeenCalledWith(event);
    expect(mockLogActivity).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ action: "billing.subscription_updated", actorId: "stripe" }));
  });

  it("rejects webhooks with a bad signature", async () => {
    const { payload } = signed({ id: "evt_1", type: "x", created: 1, data: { object: {} } });
    const { header } = signed({ id: "evt_1", type: "x", created: 1, data: { object: {} } }, "whsec_wrong");
    const res = await request(await createApp({ actor: { type: "none" } }))
      .post("/api/billing/stripe/webhook").set("Content-Type", "application/json").set("Stripe-Signature", header).send(payload);
    expect(res.status).toBe(400);
    expect(mockBilling.applyEvent).not.toHaveBeenCalled();
  });
});
