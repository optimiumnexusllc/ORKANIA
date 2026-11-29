import { describe, expect, it } from "vitest";
import { billingAccess } from "./billing.js";

const now = new Date("2026-11-29T12:00:00Z");
const later = new Date("2026-12-10T00:00:00Z");
const earlier = new Date("2026-11-01T00:00:00Z");

describe("billingAccess", () => {
  it("keeps full access while active or while Stripe retries a payment", () => {
    expect(billingAccess({ status: "active", trialEndsAt: null, stripeSubscriptionId: "sub" }, now)).toBe("full");
    expect(billingAccess({ status: "past_due", trialEndsAt: null, stripeSubscriptionId: "sub" }, now)).toBe("full");
  });

  it("ends a local trial at trialEndsAt", () => {
    expect(billingAccess({ status: "trialing", trialEndsAt: later, stripeSubscriptionId: null }, now)).toBe("full");
    expect(billingAccess({ status: "trialing", trialEndsAt: earlier, stripeSubscriptionId: null }, now)).toBe("read_only");
  });

  it("trusts Stripe for a subscription trial", () => {
    expect(billingAccess({ status: "trialing", trialEndsAt: earlier, stripeSubscriptionId: "sub" }, now)).toBe("full");
  });

  it("is read-only for every lapsed status", () => {
    for (const status of ["unpaid", "canceled", "incomplete", "incomplete_expired", "paused", "weird"]) {
      expect(billingAccess({ status, trialEndsAt: null, stripeSubscriptionId: "sub" }, now)).toBe("read_only");
    }
  });
});
