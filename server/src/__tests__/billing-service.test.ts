import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { agents, companies, companyBilling, costEvents, createDb } from "@paperclipai/db";
import { resolveExternalTestDatabaseUrl } from "./helpers/external-test-database.js";
import {
  EMBEDDED_POSTGRES_TEST_TIMEOUT_MS,
  getEmbeddedPostgresTestSupport,
  startEmbeddedPostgresTestDatabase,
} from "./helpers/embedded-postgres.js";

vi.mock("../services/activity-log.js", () => ({
  logActivity: vi.fn(),
  persistActivity: vi.fn(async () => ({ activity: null, publication: null })),
}));

const { billingService } = await import("../services/billing.js");
const { budgetService } = await import("../services/budgets.js");

const externalUrl = resolveExternalTestDatabaseUrl("PAPERCLIP_BILLING_TEST_DATABASE_URL");
const support = externalUrl ? { supported: true } : await getEmbeddedPostgresTestSupport();
const describeDb = support.supported ? describe : describe.skip;

const config = {
  secretKey: "sk_test_x",
  webhookSecret: "whsec_x",
  catalog: {
    plans: [
      { id: "pro", name: "Pro", description: "", monthlyPriceCents: 19900, currency: "usd", aiUsageMarkupPercent: 15, highlights: [], stripePriceId: "price_pro", stripeUsagePriceId: "price_usage", contactUrl: null },
    ],
  },
  trialDays: 14,
  meteredBillers: ["openrouter"],
  meterEventName: "orkania_ai_usage_cents",
  usageIntervalMinutes: 60,
  apiBase: "http://localhost:12111",
};

describeDb("billing service against PostgreSQL", () => {
  let db!: ReturnType<typeof createDb>;
  let tempDb: Awaited<ReturnType<typeof startEmbeddedPostgresTestDatabase>> | null = null;
  const stripe = {
    createCustomer: vi.fn(async () => ({ id: "cus_1" })),
    createCheckoutSession: vi.fn(async () => ({ id: "cs_1", url: "https://checkout.stripe.com/cs_1" })),
    createPortalSession: vi.fn(async () => ({ id: "bps_1", url: "https://billing.stripe.com/p" })),
    createMeterEvent: vi.fn(async () => ({})),
  };

  beforeAll(async () => {
    await import("../services/agent-lifecycle.js");
    if (!externalUrl) tempDb = await startEmbeddedPostgresTestDatabase("paperclip-billing-service-");
    db = createDb(externalUrl ?? tempDb!.connectionString);
  }, EMBEDDED_POSTGRES_TEST_TIMEOUT_MS);

  afterAll(async () => {
    await db?.$client.end({ timeout: 1 });
    await tempDb?.cleanup();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    await db.delete(costEvents);
    await db.delete(agents);
    await db.delete(companyBilling);
    await db.delete(companies);
  });

  async function company() {
    const companyId = randomUUID();
    const agentId = randomUUID();
    await db.insert(companies).values({ id: companyId, name: "Acme", issuePrefix: `A${companyId.slice(0, 5).toUpperCase()}` });
    await db.insert(agents).values({ id: agentId, companyId, name: "Agent", role: "engineer", status: "active", adapterType: "codex_local", adapterConfig: {}, runtimeConfig: {}, permissions: {} });
    return { companyId, agentId };
  }

  const event = (type: string, created: number, object: Record<string, unknown>) => ({ id: `evt_${created}`, type, created, data: { object } });
  const block = (companyId: string, agentId: string) => budgetService(db).getInvocationBlock(companyId, agentId);

  it("does not block companies that have no billing row", async () => {
    const { companyId, agentId } = await company();
    expect(await block(companyId, agentId)).toBeNull();
  });

  it("starts a trial, then makes the company read-only when it ends", async () => {
    const { companyId, agentId } = await company();
    const billing = billingService(db, config as any, { stripe: stripe as any });
    expect(await billing.ensureRows()).toBe(1);
    expect(await billing.ensureRows()).toBe(0);
    expect(await block(companyId, agentId)).toBeNull();
    const status = await billing.getStatus(companyId, true);
    expect(status).toMatchObject({ enabled: true, status: "trialing", access: "full" });

    await db.update(companyBilling).set({ trialEndsAt: new Date(Date.now() - 1000) }).where(eq(companyBilling.companyId, companyId));
    const blocked = await block(companyId, agentId);
    expect(blocked?.reason).toMatch(/trial has ended/);
    expect(await billing.getStatus(companyId, true)).toMatchObject({ access: "read_only" });
  });

  it("follows the subscription lifecycle from Stripe events", async () => {
    const { companyId, agentId } = await company();
    const billing = billingService(db, config as any, { stripe: stripe as any });
    await billing.ensureRows();
    await db.update(companyBilling).set({ trialEndsAt: new Date(Date.now() - 1000) }).where(eq(companyBilling.companyId, companyId));

    const checkout = await billing.startCheckout(companyId, "pro", { successUrl: "https://a/s", cancelUrl: "https://a/c" });
    expect(checkout.url).toBe("https://checkout.stripe.com/cs_1");
    expect(stripe.createCheckoutSession).toHaveBeenCalledWith(expect.objectContaining({ customerId: "cus_1", priceId: "price_pro", usagePriceId: "price_usage" }));

    await billing.applyEvent(event("checkout.session.completed", 100, { client_reference_id: companyId, customer: "cus_1", subscription: "sub_1" }));
    const subscription = { id: "sub_1", customer: "cus_1", status: "active", metadata: { companyId }, items: { data: [{ price: { id: "price_pro" }, current_period_end: 1_800_000_000 }] } };
    expect(await billing.applyEvent(event("customer.subscription.updated", 101, subscription))).toEqual({ companyId, status: "active" });
    expect(await block(companyId, agentId)).toBeNull();
    expect(await billing.getStatus(companyId, true)).toMatchObject({ status: "active", planId: "pro", currentPeriodEnd: new Date(1_800_000_000_000).toISOString() });

    // A late, older event must not roll the state back.
    expect(await billing.applyEvent(event("customer.subscription.updated", 99, { ...subscription, status: "incomplete" }))).toBeNull();
    // Another customer's subscription cannot claim this company.
    expect(await billing.applyEvent(event("customer.subscription.updated", 102, { ...subscription, customer: "cus_other" }))).toBeNull();

    await billing.applyEvent(event("customer.subscription.deleted", 103, subscription));
    expect((await block(companyId, agentId))?.reason).toMatch(/subscription is inactive/);
    await expect(billing.startCheckout(companyId, "unknown", { successUrl: "https://a/s", cancelUrl: "https://a/c" })).rejects.toThrow(/Unknown plan/);
  });

  it("refuses a second checkout while a subscription is live", async () => {
    const { companyId } = await company();
    const billing = billingService(db, config as any, { stripe: stripe as any });
    await billing.ensureRows();
    await db.update(companyBilling).set({ stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1", status: "active" }).where(eq(companyBilling.companyId, companyId));
    await expect(billing.startCheckout(companyId, "pro", { successUrl: "https://a/s", cancelUrl: "https://a/c" })).rejects.toThrow(/already has a subscription/);
  });

  it("advances the watermark when Postgres holds microseconds", async () => {
    const { companyId, agentId } = await company();
    const billing = billingService(db, config as any, { stripe: stripe as any });
    await billing.ensureRows();
    await db.execute(sql`update company_billing set stripe_customer_id = 'cus_1', stripe_subscription_id = 'sub_1', status = 'active',
      usage_reported_through = now() - interval '2 hours' + interval '123 microseconds' where company_id = ${companyId}`);
    const at = new Date(Date.now() - 60 * 60 * 1000);
    await db.insert(costEvents).values({ companyId, agentId, provider: "x", model: "m", biller: "openrouter", billingType: "metered_api", costCents: 50, occurredAt: at, createdAt: at });
    await billing.reportUsage();
    await billing.reportUsage(new Date(Date.now() + 60_000));
    expect(stripe.createMeterEvent).toHaveBeenCalledTimes(1);
  });

  it("reports only resold usage, in whole cents, carrying the remainder", async () => {
    const { companyId, agentId } = await company();
    const billing = billingService(db, config as any, { stripe: stripe as any });
    await billing.ensureRows();
    const start = new Date(Date.now() - 60 * 60 * 1000);
    await db.update(companyBilling).set({ stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1", status: "active", usageReportedThrough: start }).where(eq(companyBilling.companyId, companyId));
    const at = new Date(Date.now() - 30 * 60 * 1000);
    const cost = (biller: string, costCents: number, billingType = "metered_api") =>
      ({ companyId, agentId, provider: "x", model: "m", biller, billingType, costCents, occurredAt: at, createdAt: at });
    await db.insert(costEvents).values([
      cost("openrouter", 120.4),
      cost("OpenRouter", 10.3),
      cost("anthropic", 999), // the customer's own provider: never resold
      cost("openrouter", 500, "subscription_included"),
    ]);

    await billing.reportUsage();
    expect(stripe.createMeterEvent).toHaveBeenCalledTimes(1);
    expect(stripe.createMeterEvent).toHaveBeenCalledWith(expect.objectContaining({ customerId: "cus_1", value: 130, eventName: "orkania_ai_usage_cents" }));
    const [row] = await db.select().from(companyBilling).where(eq(companyBilling.companyId, companyId));
    expect(row.usageCarryCents).toBeCloseTo(0.7, 5);
    expect(row.usageReportedThrough!.getTime()).toBeGreaterThan(start.getTime());

    // Nothing new: the carry stays below one cent, so nothing is sent.
    // (Also proves the watermark advanced: otherwise the same 130 would be sent again.)
    await billing.reportUsage(new Date(Date.now() + 60_000));
    expect(stripe.createMeterEvent).toHaveBeenCalledTimes(1);
  });
});
