import { and, eq, gt, inArray, lte, ne, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { companies, companyBilling, costEvents } from "@paperclipai/db";
import {
  BILLING_STATUSES,
  billingAccess,
  type BillingPlan,
  type BillingStatus,
  type BillingStatusResponse,
} from "@paperclipai/shared";
import type { BillingConfig } from "../billing/config.js";
import { createStripeClient, type StripeClient } from "../billing/stripe-client.js";
import { conflict, notFound, unprocessable } from "../errors.js";
import { logActivity } from "./activity-log.js";

/** Usage is reported with a lag so cost rows still committing are not skipped. */
const USAGE_REPORT_LAG_MS = 5 * 60 * 1000;

type BillingRow = typeof companyBilling.$inferSelect;

export interface StripeEvent {
  id: string;
  type: string;
  created: number;
  data: { object: Record<string, unknown> };
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function fromUnix(value: unknown): Date | null {
  return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000) : null;
}

function normalizeStatus(value: unknown): BillingStatus {
  return (BILLING_STATUSES as readonly string[]).includes(value as string) ? (value as BillingStatus) : "incomplete";
}

function subscriptionPriceIds(subscription: Record<string, unknown>): string[] {
  const items = (subscription.items as { data?: Array<{ price?: { id?: unknown } }> } | undefined)?.data ?? [];
  return items.map((item) => asString(item.price?.id)).filter((id): id is string => id !== null);
}

/** Newer Stripe API versions moved current_period_end from the subscription to its items. */
function subscriptionPeriodEnd(subscription: Record<string, unknown>): Date | null {
  const direct = fromUnix(subscription.current_period_end);
  if (direct) return direct;
  const items = (subscription.items as { data?: Array<{ current_period_end?: unknown }> } | undefined)?.data ?? [];
  const ends = items.map((item) => fromUnix(item.current_period_end)).filter((d): d is Date => d !== null);
  return ends.length ? new Date(Math.max(...ends.map((d) => d.getTime()))) : null;
}

export function planForPrices(plans: BillingPlan[], priceIds: string[], fallbackPlanId: string | null): string | null {
  const byPrice = plans.find((plan) => plan.stripePriceId && priceIds.includes(plan.stripePriceId));
  if (byPrice) return byPrice.id;
  return fallbackPlanId && plans.some((plan) => plan.id === fallbackPlanId) ? fallbackPlanId : null;
}

export function billingService(db: Db, config: BillingConfig, deps: { stripe?: StripeClient } = {}) {
  const stripe = deps.stripe ?? createStripeClient({ secretKey: config.secretKey, apiBase: config.apiBase });
  const plans = config.catalog.plans;

  async function getRow(companyId: string): Promise<BillingRow | null> {
    const [row] = await db.select().from(companyBilling).where(eq(companyBilling.companyId, companyId));
    return row ?? null;
  }

  /**
   * Gives every company without a billing row a local trial. Companies that
   * existed before billing was enabled start their trial on first sight.
   */
  async function ensureRows(now = new Date()) {
    const trialEndsAt = new Date(now.getTime() + config.trialDays * 24 * 60 * 60 * 1000);
    const inserted = await db.execute<{ company_id: string }>(sql`
      insert into company_billing (company_id, status, trial_ends_at)
      select c.id, 'trialing', ${trialEndsAt.toISOString()}::timestamptz
      from companies c
      where not exists (select 1 from company_billing b where b.company_id = c.id)
      on conflict (company_id) do nothing
      returning company_id
    `);
    for (const { company_id: companyId } of inserted) {
      await logActivity(db, {
        companyId,
        actorType: "system",
        actorId: "billing",
        action: "billing.trial_started",
        entityType: "company",
        entityId: companyId,
        details: { trialDays: config.trialDays, trialEndsAt: trialEndsAt.toISOString() },
      });
    }
    return inserted.length;
  }

  async function requireRow(companyId: string) {
    let row = await getRow(companyId);
    if (!row) {
      const [company] = await db.select({ id: companies.id }).from(companies).where(eq(companies.id, companyId));
      if (!company) throw notFound("Company not found");
      await ensureRows();
      row = await getRow(companyId);
    }
    if (!row) throw notFound("Company not found");
    return row;
  }

  function requirePlan(planId: string) {
    const plan = plans.find((candidate) => candidate.id === planId);
    if (!plan) throw unprocessable(`Unknown plan ${planId}`);
    if (!plan.stripePriceId) throw unprocessable(`Plan ${plan.name} is sold by contact, not checkout`);
    return { ...plan, stripePriceId: plan.stripePriceId };
  }

  return {
    ensureRows,

    async getStatus(companyId: string, canManage: boolean): Promise<BillingStatusResponse> {
      const row = await requireRow(companyId);
      return {
        enabled: true,
        companyId,
        status: normalizeStatus(row.status),
        access: billingAccess(row),
        planId: row.planId,
        trialEndsAt: row.stripeSubscriptionId ? null : row.trialEndsAt?.toISOString() ?? null,
        currentPeriodEnd: row.currentPeriodEnd?.toISOString() ?? null,
        cancelAtPeriodEnd: row.cancelAtPeriodEnd,
        hasCustomer: Boolean(row.stripeCustomerId),
        hasSubscription: Boolean(row.stripeSubscriptionId),
        canManage,
        plans: plans.map((plan) => ({
          id: plan.id,
          name: plan.name,
          description: plan.description,
          monthlyPriceCents: plan.monthlyPriceCents,
          currency: plan.currency,
          aiUsageMarkupPercent: plan.aiUsageMarkupPercent,
          highlights: plan.highlights,
          checkoutAvailable: Boolean(plan.stripePriceId),
          contactUrl: plan.contactUrl,
        })),
      };
    },

    async startCheckout(companyId: string, planId: string, urls: { successUrl: string; cancelUrl: string }) {
      const plan = requirePlan(planId);
      const row = await requireRow(companyId);
      if (row.stripeSubscriptionId && !["canceled", "incomplete_expired"].includes(row.status)) {
        throw conflict("This company already has a subscription; change plan from the billing portal");
      }
      let customerId = row.stripeCustomerId;
      if (!customerId) {
        const [company] = await db.select({ name: companies.name }).from(companies).where(eq(companies.id, companyId));
        const customer = await stripe.createCustomer({ name: company?.name ?? companyId, companyId }, `customer-${companyId}`);
        customerId = customer.id;
        await db
          .update(companyBilling)
          .set({ stripeCustomerId: customerId, updatedAt: new Date() })
          .where(and(eq(companyBilling.companyId, companyId), sql`${companyBilling.stripeCustomerId} is null`));
      }
      const session = await stripe.createCheckoutSession({
        customerId,
        companyId,
        planId: plan.id,
        priceId: plan.stripePriceId,
        usagePriceId: plan.stripeUsagePriceId,
        ...urls,
      });
      return { url: session.url, plan };
    },

    async openPortal(companyId: string, returnUrl: string) {
      const row = await requireRow(companyId);
      if (!row.stripeCustomerId) throw unprocessable("No billing account yet: choose a plan first");
      const session = await stripe.createPortalSession({ customerId: row.stripeCustomerId, returnUrl });
      return { url: session.url };
    },

    /**
     * Applies one verified Stripe event. Returns the company it changed, or
     * null when the event is irrelevant, unknown, or older than the last one
     * applied (Stripe does not guarantee delivery order).
     */
    async applyEvent(event: StripeEvent): Promise<{ companyId: string; status: string | null } | null> {
      const object = event.data.object;
      const eventAt = new Date(event.created * 1000);

      if (event.type === "checkout.session.completed") {
        const companyId = asString(object.client_reference_id);
        const customerId = asString(object.customer);
        const subscriptionId = asString(object.subscription);
        if (!companyId || !customerId || !subscriptionId) return null;
        const updated = await db
          .update(companyBilling)
          .set({
            stripeCustomerId: customerId,
            stripeSubscriptionId: subscriptionId,
            usageReportedThrough: sql`coalesce(${companyBilling.usageReportedThrough}, ${new Date().toISOString()}::timestamptz)`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(companyBilling.companyId, companyId),
              sql`(${companyBilling.stripeCustomerId} is null or ${companyBilling.stripeCustomerId} = ${customerId})`,
            ),
          )
          .returning({ companyId: companyBilling.companyId });
        return updated[0] ? { companyId, status: null } : null;
      }

      if (!event.type.startsWith("customer.subscription.")) return null;
      const subscriptionId = asString(object.id);
      const customerId = asString(object.customer);
      if (!subscriptionId || !customerId) return null;
      const metadata = (object.metadata ?? {}) as Record<string, unknown>;
      const metadataCompanyId = asString(metadata.companyId);

      // The customer id is the binding: a subscription can only change the
      // company whose Stripe customer it belongs to.
      const [row] = await db.select().from(companyBilling).where(eq(companyBilling.stripeCustomerId, customerId));
      if (!row) return null;
      if (metadataCompanyId && metadataCompanyId !== row.companyId) return null;
      if (row.lastEventAt && row.lastEventAt.getTime() > eventAt.getTime()) return null;
      if (row.stripeSubscriptionId && row.stripeSubscriptionId !== subscriptionId && event.type !== "customer.subscription.created") {
        // Events for an older, replaced subscription must not overwrite the current one.
        if (!["canceled", "incomplete_expired"].includes(row.status)) return null;
      }

      const status = event.type === "customer.subscription.deleted" ? "canceled" : normalizeStatus(object.status);
      await db
        .update(companyBilling)
        .set({
          status,
          stripeSubscriptionId: subscriptionId,
          planId: planForPrices(plans, subscriptionPriceIds(object), asString(metadata.planId)) ?? row.planId,
          trialEndsAt: fromUnix(object.trial_end),
          currentPeriodEnd: subscriptionPeriodEnd(object),
          cancelAtPeriodEnd: object.cancel_at_period_end === true,
          lastEventAt: eventAt,
          usageReportedThrough: row.usageReportedThrough ?? new Date(),
          updatedAt: new Date(),
        })
        .where(eq(companyBilling.companyId, row.companyId));
      return { companyId: row.companyId, status };
    },

    /**
     * Sends resold AI usage (whole cents) to the Stripe meter. Only costs from
     * the configured billers are counted: usage the customer pays its own
     * provider for is never billed twice.
     */
    async reportUsage(now = new Date()) {
      if (config.meteredBillers.length === 0) return { reported: 0 };
      const until = new Date(now.getTime() - USAGE_REPORT_LAG_MS);
      const rows = await db
        .select()
        .from(companyBilling)
        .where(inArray(companyBilling.status, ["active", "trialing", "past_due"]));
      let reported = 0;
      for (const row of rows) {
        if (!row.stripeCustomerId || !row.stripeSubscriptionId || !row.usageReportedThrough) continue;
        const since = row.usageReportedThrough;
        if (since.getTime() >= until.getTime()) continue;
        const [{ total }] = await db
          .select({ total: sql<string>`coalesce(sum(${costEvents.costCents}), 0)::text` })
          .from(costEvents)
          .where(
            and(
              eq(costEvents.companyId, row.companyId),
              gt(costEvents.createdAt, since),
              lte(costEvents.createdAt, until),
              inArray(sql`lower(${costEvents.biller})`, config.meteredBillers),
              ne(costEvents.billingType, "subscription_included"),
            ),
          );
        const pending = Number(total) + Number(row.usageCarryCents);
        const wholeCents = Math.floor(pending);
        if (wholeCents > 0) {
          // The identifier makes a retry after a crash idempotent on Stripe's side.
          await stripe.createMeterEvent({
            eventName: config.meterEventName,
            customerId: row.stripeCustomerId,
            value: wholeCents,
            identifier: `${row.companyId}:${until.toISOString()}`,
            timestamp: until,
          });
          reported += 1;
        }
        await db
          .update(companyBilling)
          .set({ usageReportedThrough: until, usageCarryCents: pending - wholeCents, updatedAt: new Date() })
          // Postgres keeps microseconds, JS dates keep milliseconds: compare at
          // millisecond precision or the update silently misses and the same
          // usage is reported again on the next tick.
          .where(and(
            eq(companyBilling.companyId, row.companyId),
            sql`date_trunc('milliseconds', ${companyBilling.usageReportedThrough}) = ${since.toISOString()}::timestamptz`,
          ));
      }
      return { reported };
    },
  };
}

export type BillingService = ReturnType<typeof billingService>;
