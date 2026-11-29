import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createStripeClient, encodeStripeForm, verifyStripeSignature } from "../billing/stripe-client.js";
import { parseBillingPlanCatalog, resolveBillingConfig } from "../billing/config.js";
import { planForPrices } from "../services/billing.js";

const secret = "whsec_test";
const now = new Date("2026-11-29T12:00:00Z");
const t = Math.floor(now.getTime() / 1000);
const sign = (payload: string, at = t, key = secret) =>
  `t=${at},v1=${createHmac("sha256", key).update(`${at}.${payload}`).digest("hex")}`;

describe("Stripe webhook signature", () => {
  const payload = JSON.stringify({ id: "evt_1", type: "customer.subscription.updated" });

  it("accepts a valid signature", () => {
    expect(verifyStripeSignature({ payload, header: sign(payload), secret, now })).toBe(true);
  });

  it("accepts when one of several v1 signatures matches (secret rotation)", () => {
    const valid = sign(payload).split(",")[1];
    expect(verifyStripeSignature({ payload, header: `t=${t},v1=00,${valid}`, secret, now })).toBe(true);
  });

  it("refuses a tampered body, a wrong secret, a stale timestamp and a missing header", () => {
    expect(verifyStripeSignature({ payload: payload + " ", header: sign(payload), secret, now })).toBe(false);
    expect(verifyStripeSignature({ payload, header: sign(payload, t, "whsec_other"), secret, now })).toBe(false);
    expect(verifyStripeSignature({ payload, header: sign(payload, t - 301), secret, now })).toBe(false);
    expect(verifyStripeSignature({ payload, header: undefined, secret, now })).toBe(false);
    expect(verifyStripeSignature({ payload, header: "garbage", secret, now })).toBe(false);
  });
});

describe("Stripe client", () => {
  it("form-encodes nested params the way Stripe expects", () => {
    expect(encodeStripeForm({ a: 1, line_items: [{ price: "price_1", quantity: 1 }, { price: "price_2" }], m: { k: "v w" }, skip: undefined }))
      .toBe("a=1&line_items%5B0%5D%5Bprice%5D=price_1&line_items%5B0%5D%5Bquantity%5D=1&line_items%5B1%5D%5Bprice%5D=price_2&m%5Bk%5D=v%20w");
  });

  it("sends the metered price without a quantity and surfaces Stripe errors", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "cs_1", url: "https://checkout" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "No such price", code: "resource_missing" } }), { status: 400 }));
    const stripe = createStripeClient({ secretKey: "sk_test_x", apiBase: "http://localhost:12111/", fetchImpl });
    const input = { customerId: "cus_1", companyId: "c1", planId: "pro", priceId: "price_base", usagePriceId: "price_usage", successUrl: "https://a/s", cancelUrl: "https://a/c" };
    await expect(stripe.createCheckoutSession(input)).resolves.toEqual({ id: "cs_1", url: "https://checkout" });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("http://localhost:12111/v1/checkout/sessions");
    expect(init.headers.Authorization).toBe("Bearer sk_test_x");
    const body = new URLSearchParams(init.body);
    expect(body.get("line_items[1][price]")).toBe("price_usage");
    expect(body.has("line_items[1][quantity]")).toBe(false);
    expect(body.get("client_reference_id")).toBe("c1");
    await expect(stripe.createCheckoutSession(input)).rejects.toMatchObject({ status: 400, code: "resource_missing" });
  });
});

const catalog = JSON.stringify({
  plans: [
    { id: "pro", name: "Pro", monthlyPriceCents: 19900, stripePriceId: "price_pro" },
    { id: "enterprise", name: "Enterprise", monthlyPriceCents: null, stripePriceId: null, contactUrl: "https://example.com/contact" },
  ],
});

describe("billing config", () => {
  const base = {
    PAPERCLIP_BILLING_STRIPE_SECRET_KEY: "sk_test_abc",
    PAPERCLIP_BILLING_STRIPE_WEBHOOK_SECRET: "whsec_abc",
    PAPERCLIP_BILLING_PLANS_FILE: "/plans.json",
  };

  it("is off without a key and refuses a half configuration", () => {
    expect(resolveBillingConfig({}, () => catalog)).toBeNull();
    expect(() => resolveBillingConfig({ ...base, PAPERCLIP_BILLING_STRIPE_WEBHOOK_SECRET: "" }, () => catalog)).toThrow(/WEBHOOK_SECRET/);
    expect(() => resolveBillingConfig({ ...base, PAPERCLIP_BILLING_STRIPE_SECRET_KEY: "pk_test_abc" }, () => catalog)).toThrow(/secret/);
    expect(() => resolveBillingConfig({ ...base, PAPERCLIP_BILLING_STRIPE_API_BASE: "http://stripe.example.com" }, () => catalog)).toThrow(/https/);
  });

  it("reads defaults and the metered billers", () => {
    const config = resolveBillingConfig({ ...base, PAPERCLIP_BILLING_METERED_BILLERS: "OpenRouter, aws_bedrock" }, () => catalog)!;
    expect(config.trialDays).toBe(14);
    expect(config.meteredBillers).toEqual(["openrouter", "aws_bedrock"]);
    expect(config.apiBase).toBe("https://api.stripe.com");
    expect(config.catalog.plans[0].currency).toBe("usd");
  });

  it("rejects catalogs with duplicate ids or plans that cannot be bought", () => {
    expect(() => parseBillingPlanCatalog("{", "x")).toThrow(/valid JSON/);
    expect(() => parseBillingPlanCatalog(JSON.stringify({ plans: [{ id: "a", name: "A", monthlyPriceCents: 1, stripePriceId: "price_a" }, { id: "a", name: "B", monthlyPriceCents: 1, stripePriceId: "price_b" }] }), "x")).toThrow(/Duplicate/);
    expect(() => parseBillingPlanCatalog(JSON.stringify({ plans: [{ id: "a", name: "A", monthlyPriceCents: 1, stripePriceId: null }] }), "x")).toThrow(/stripePriceId or contactUrl/);
  });

  it("ships an example catalog that parses", async () => {
    const { readFileSync } = await import("node:fs");
    const path = new URL("../../../config/billing-plans.example.json", import.meta.url);
    expect(parseBillingPlanCatalog(readFileSync(path, "utf8"), "example").plans.length).toBeGreaterThan(0);
  });
});

describe("planForPrices", () => {
  const plans = parseBillingPlanCatalog(catalog, "x").plans;
  it("maps a subscription to its plan by price, then by metadata", () => {
    expect(planForPrices(plans, ["price_usage", "price_pro"], null)).toBe("pro");
    expect(planForPrices(plans, ["price_other"], "enterprise")).toBe("enterprise");
    expect(planForPrices(plans, ["price_other"], "unknown")).toBeNull();
  });
});
