import { eq } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { companies, companyBilling } from "@paperclipai/db";
import { billingAccess } from "@paperclipai/shared";

/**
 * Billing's narrow contribution to agent admission: a company whose
 * subscription lapsed is read-only. Companies without a billing row are not
 * billed (billing off, or self-hosted) and are never blocked here.
 */
export async function readBillingAdmissionBlock(db: Db, companyId: string, now: Date) {
  const [row] = await db
    .select({
      status: companyBilling.status,
      trialEndsAt: companyBilling.trialEndsAt,
      stripeSubscriptionId: companyBilling.stripeSubscriptionId,
      companyName: companies.name,
    })
    .from(companyBilling)
    .innerJoin(companies, eq(companies.id, companyBilling.companyId))
    .where(eq(companyBilling.companyId, companyId));
  if (!row || billingAccess(row, now) === "full") return null;
  return {
    scopeType: "company" as const,
    scopeId: companyId,
    scopeName: row.companyName,
    reason: row.status === "trialing"
      ? "Company trial has ended. Choose a plan in Billing to start new agent work."
      : "Company subscription is inactive. Resolve billing to start new agent work.",
  };
}
