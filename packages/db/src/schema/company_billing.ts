import { pgTable, uuid, text, timestamp, boolean, numeric, uniqueIndex } from "drizzle-orm/pg-core";
import { companies } from "./companies.js";

/**
 * One row per billed company. Absent rows mean the company is not billed
 * (self-hosted, or billing not configured), so admission never blocks them.
 */
export const companyBilling = pgTable(
  "company_billing",
  {
    companyId: uuid("company_id").primaryKey().references(() => companies.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    planId: text("plan_id"),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    /** `created` of the last applied Stripe event; older events are ignored. */
    lastEventAt: timestamp("last_event_at", { withTimezone: true }),
    usageReportedThrough: timestamp("usage_reported_through", { withTimezone: true }),
    /** Fractional cents not yet reported (meter events take whole numbers). */
    usageCarryCents: numeric("usage_carry_cents", { precision: 24, scale: 7, mode: "number" }).notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    customerUq: uniqueIndex("company_billing_stripe_customer_uq").on(table.stripeCustomerId),
    subscriptionUq: uniqueIndex("company_billing_stripe_subscription_uq").on(table.stripeSubscriptionId),
  }),
);
