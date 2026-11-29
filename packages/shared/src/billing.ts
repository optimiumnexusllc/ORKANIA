import { z } from "zod";

/**
 * SaaS billing contract. Billing is off unless a deployment configures Stripe;
 * self-hosted instances never see a plan, a trial or a read-only state.
 *
 * Amounts in the plan catalog are for display only. What a customer is
 * charged is defined by the Stripe prices the catalog points to.
 */

export const BILLING_STATUSES = [
  "trialing",
  "active",
  "past_due",
  "unpaid",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "paused",
] as const;
export type BillingStatus = (typeof BILLING_STATUSES)[number];

/** full: agents may start work. read_only: data stays visible, no new agent work. */
export type BillingAccess = "full" | "read_only";

export const billingPlanSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_-]{1,40}$/, "Plan id must be lowercase letters, digits, - or _"),
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().max(300).default(""),
    /** Display only. null means "custom price" (contact sales). */
    monthlyPriceCents: z.number().int().nonnegative().nullable(),
    currency: z.string().regex(/^[a-z]{3}$/, "Currency must be an ISO code in lowercase, e.g. usd").default("usd"),
    /** Display only: the markup is encoded in the Stripe usage price. */
    aiUsageMarkupPercent: z.number().min(0).max(1000).nullable().default(null),
    highlights: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
    /** Recurring Stripe price. null means the plan is sold by contact, not checkout. */
    stripePriceId: z.string().startsWith("price_").nullable(),
    /** Optional metered Stripe price fed by AI usage meter events. */
    stripeUsagePriceId: z.string().startsWith("price_").nullable().default(null),
    contactUrl: z.string().url().nullable().default(null),
  })
  .strict();
export type BillingPlan = z.infer<typeof billingPlanSchema>;

export const billingPlanCatalogSchema = z
  .object({ plans: z.array(billingPlanSchema).min(1).max(10) })
  .strict()
  .superRefine((catalog, ctx) => {
    const seen = new Set<string>();
    for (const [index, plan] of catalog.plans.entries()) {
      if (seen.has(plan.id)) {
        ctx.addIssue({ code: "custom", path: ["plans", index, "id"], message: `Duplicate plan id ${plan.id}` });
      }
      seen.add(plan.id);
      if (!plan.stripePriceId && !plan.contactUrl) {
        ctx.addIssue({ code: "custom", path: ["plans", index], message: "A plan needs stripePriceId or contactUrl" });
      }
    }
  });
export type BillingPlanCatalog = z.infer<typeof billingPlanCatalogSchema>;

export const billingCheckoutSchema = z.object({ planId: z.string().min(1).max(40) }).strict();
export type BillingCheckoutInput = z.infer<typeof billingCheckoutSchema>;

/**
 * Whether a company may start new agent work.
 * - active and past_due keep full access (Stripe is still retrying payment);
 * - a local trial (no Stripe subscription yet) ends at trialEndsAt;
 * - every other status is read-only until the customer pays.
 */
export function billingAccess(
  state: { status: string; trialEndsAt: Date | null; stripeSubscriptionId: string | null },
  now: Date = new Date(),
): BillingAccess {
  if (state.status === "active" || state.status === "past_due") return "full";
  if (state.status === "trialing") {
    if (state.stripeSubscriptionId) return "full";
    return !state.trialEndsAt || state.trialEndsAt.getTime() > now.getTime() ? "full" : "read_only";
  }
  return "read_only";
}

export interface BillingPlanSummary {
  id: string;
  name: string;
  description: string;
  monthlyPriceCents: number | null;
  currency: string;
  aiUsageMarkupPercent: number | null;
  highlights: string[];
  checkoutAvailable: boolean;
  contactUrl: string | null;
}

export type BillingStatusResponse =
  | { enabled: false }
  | {
      enabled: true;
      companyId: string;
      status: BillingStatus;
      access: BillingAccess;
      planId: string | null;
      trialEndsAt: string | null;
      currentPeriodEnd: string | null;
      cancelAtPeriodEnd: boolean;
      hasCustomer: boolean;
      hasSubscription: boolean;
      /** The requesting user may start checkout or open the billing portal. */
      canManage: boolean;
      plans: BillingPlanSummary[];
    };

export interface BillingRedirectResponse {
  url: string;
}
