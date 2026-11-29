import { Router, type Request } from "express";
import { and, eq, inArray } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { companies, companyMemberships } from "@paperclipai/db";
import { billingCheckoutSchema } from "@paperclipai/shared";
import type { BillingConfig } from "../billing/config.js";
import { verifyStripeSignature } from "../billing/stripe-client.js";
import { validate } from "../middleware/validate.js";
import { billingService, type StripeEvent } from "../services/billing.js";
import { logActivity } from "../services/activity-log.js";
import { badRequest, forbidden } from "../errors.js";
import { assertBoard, assertCompanyAccess } from "./authz.js";

/** Company owners and admins manage billing; every board member can see it. */
async function canManageBilling(db: Db, req: Request, companyId: string) {
  if (req.actor.type !== "board") return false;
  if (req.actor.source === "local_implicit" || req.actor.isInstanceAdmin) return true;
  if (!req.actor.userId) return false;
  const [membership] = await db
    .select({ role: companyMemberships.membershipRole })
    .from(companyMemberships)
    .where(
      and(
        eq(companyMemberships.companyId, companyId),
        eq(companyMemberships.principalType, "user"),
        eq(companyMemberships.principalId, req.actor.userId),
        eq(companyMemberships.status, "active"),
        inArray(companyMemberships.membershipRole, ["owner", "admin"]),
      ),
    );
  return Boolean(membership);
}

function boardActor(req: Request) {
  const userId = req.actor.type === "board" ? req.actor.userId ?? null : null;
  return { actorType: userId ? ("user" as const) : ("system" as const), actorId: userId ?? "local-board" };
}

export function billingRoutes(db: Db, config: BillingConfig | null, opts: { publicBaseUrl?: string } = {}) {
  const router = Router();
  const billing = config ? billingService(db, config) : null;

  /** Board pages live under the company prefix, e.g. /ACME/billing. */
  async function returnUrl(req: Request, companyId: string, query = "") {
    const [company] = await db.select({ prefix: companies.issuePrefix }).from(companies).where(eq(companies.id, companyId));
    const base = opts.publicBaseUrl ?? `${req.protocol}://${req.get("host")}`;
    return new URL(`/${encodeURIComponent(company?.prefix ?? "")}/billing${query}`, base).toString();
  }

  async function assertManager(req: Request, companyId: string) {
    assertBoard(req);
    assertCompanyAccess(req, companyId);
    if (!(await canManageBilling(db, req, companyId))) throw forbidden("Only company owners and admins manage billing");
  }

  router.get("/companies/:companyId/billing", async (req, res) => {
    const companyId = req.params.companyId as string;
    assertBoard(req);
    assertCompanyAccess(req, companyId);
    if (!billing) {
      res.json({ enabled: false });
      return;
    }
    res.json(await billing.getStatus(companyId, await canManageBilling(db, req, companyId)));
  });

  router.post("/companies/:companyId/billing/checkout", validate(billingCheckoutSchema), async (req, res) => {
    const companyId = req.params.companyId as string;
    await assertManager(req, companyId);
    if (!billing) throw badRequest("Billing is not configured");
    const { url, plan } = await billing.startCheckout(companyId, req.body.planId, {
      successUrl: await returnUrl(req, companyId, "?checkout=success"),
      cancelUrl: await returnUrl(req, companyId, "?checkout=canceled"),
    });
    await logActivity(db, {
      companyId,
      ...boardActor(req),
      action: "billing.checkout_started",
      entityType: "company",
      entityId: companyId,
      details: { planId: plan.id },
    });
    res.json({ url });
  });

  router.post("/companies/:companyId/billing/portal", async (req, res) => {
    const companyId = req.params.companyId as string;
    await assertManager(req, companyId);
    if (!billing) throw badRequest("Billing is not configured");
    const { url } = await billing.openPortal(companyId, await returnUrl(req, companyId));
    await logActivity(db, {
      companyId,
      ...boardActor(req),
      action: "billing.portal_opened",
      entityType: "company",
      entityId: companyId,
      details: {},
    });
    res.json({ url });
  });

  // Stripe calls this without a session; the signature is the authentication.
  router.post("/billing/stripe/webhook", async (req, res) => {
    if (!billing || !config) {
      res.status(404).json({ error: "Billing is not configured" });
      return;
    }
    const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
    const header = req.get("stripe-signature");
    if (!raw || !verifyStripeSignature({ payload: raw, header, secret: config.webhookSecret })) {
      res.status(400).json({ error: "Invalid Stripe signature" });
      return;
    }
    const event = req.body as StripeEvent;
    if (typeof event?.type !== "string" || typeof event.created !== "number" || !event.data?.object) {
      res.status(400).json({ error: "Malformed Stripe event" });
      return;
    }
    const applied = await billing.applyEvent(event);
    if (applied) {
      await logActivity(db, {
        companyId: applied.companyId,
        actorType: "system",
        actorId: "stripe",
        action: "billing.subscription_updated",
        entityType: "company",
        entityId: applied.companyId,
        details: { stripeEventId: event.id, stripeEventType: event.type, status: applied.status },
      });
    }
    res.json({ received: true });
  });

  return router;
}
