import { readFileSync } from "node:fs";
import { billingPlanCatalogSchema, type BillingPlanCatalog } from "@paperclipai/shared";

/**
 * SaaS billing through Stripe. Off unless the deployment sets a secret key;
 * the plan catalog, trial length and resold usage are all deployment policy.
 *
 *   PAPERCLIP_BILLING_STRIPE_SECRET_KEY      sk_test_... or sk_live_...
 *   PAPERCLIP_BILLING_STRIPE_WEBHOOK_SECRET  whsec_... (required with the key)
 *   PAPERCLIP_BILLING_PLANS_FILE             JSON plan catalog (required with the key)
 *   PAPERCLIP_BILLING_TRIAL_DAYS             local trial for new companies, default 14, 0 = none
 *   PAPERCLIP_BILLING_METERED_BILLERS        comma-separated cost-event billers whose
 *                                            cost the operator pays and resells
 *                                            (e.g. "openrouter"); empty = no usage billing
 *   PAPERCLIP_BILLING_METER_EVENT_NAME       Stripe meter event name, default "orkania_ai_usage_cents"
 *   PAPERCLIP_BILLING_USAGE_INTERVAL_MINUTES how often usage is reported, default 60
 *   PAPERCLIP_BILLING_STRIPE_API_BASE        default https://api.stripe.com (stripe-mock in tests)
 */

export interface BillingConfig {
  secretKey: string;
  webhookSecret: string;
  catalog: BillingPlanCatalog;
  trialDays: number;
  meteredBillers: string[];
  meterEventName: string;
  usageIntervalMinutes: number;
  apiBase: string;
}

type Env = Record<string, string | undefined>;

function clean(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function intInRange(raw: string | undefined, fallback: number, min: number, max: number, name: string) {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

export function parseBillingPlanCatalog(json: string, source: string): BillingPlanCatalog {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error(`Billing plan catalog ${source} is not valid JSON.`);
  }
  const parsed = billingPlanCatalogSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`Billing plan catalog ${source}: ${issue?.path.join(".") || "root"}: ${issue?.message}`);
  }
  return parsed.data;
}

/** Returns null when billing is not configured; throws when it is half-configured. */
export function resolveBillingConfig(
  env: Env = process.env,
  readFile: (path: string) => string = (path) => readFileSync(path, "utf8"),
): BillingConfig | null {
  const secretKey = clean(env.PAPERCLIP_BILLING_STRIPE_SECRET_KEY);
  if (!secretKey) return null;
  if (!/^(sk|rk)_(test|live)_/.test(secretKey)) {
    throw new Error("PAPERCLIP_BILLING_STRIPE_SECRET_KEY must be a Stripe secret or restricted key.");
  }
  const webhookSecret = clean(env.PAPERCLIP_BILLING_STRIPE_WEBHOOK_SECRET);
  if (!webhookSecret) throw new Error("Billing needs PAPERCLIP_BILLING_STRIPE_WEBHOOK_SECRET.");
  const plansFile = clean(env.PAPERCLIP_BILLING_PLANS_FILE);
  if (!plansFile) throw new Error("Billing needs PAPERCLIP_BILLING_PLANS_FILE.");
  const apiBase = clean(env.PAPERCLIP_BILLING_STRIPE_API_BASE) ?? "https://api.stripe.com";
  const apiUrl = new URL(apiBase);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(apiUrl.hostname);
  if (apiUrl.protocol !== "https:" && !loopback) {
    throw new Error("PAPERCLIP_BILLING_STRIPE_API_BASE must use https.");
  }
  return {
    secretKey,
    webhookSecret,
    catalog: parseBillingPlanCatalog(readFile(plansFile), plansFile),
    trialDays: intInRange(env.PAPERCLIP_BILLING_TRIAL_DAYS, 14, 0, 365, "PAPERCLIP_BILLING_TRIAL_DAYS"),
    meteredBillers: (clean(env.PAPERCLIP_BILLING_METERED_BILLERS) ?? "")
      .split(",")
      .map((biller) => biller.trim().toLowerCase())
      .filter(Boolean),
    meterEventName: clean(env.PAPERCLIP_BILLING_METER_EVENT_NAME) ?? "orkania_ai_usage_cents",
    usageIntervalMinutes: intInRange(env.PAPERCLIP_BILLING_USAGE_INTERVAL_MINUTES, 60, 5, 1440, "PAPERCLIP_BILLING_USAGE_INTERVAL_MINUTES"),
    apiBase,
  };
}
