import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Minimal Stripe REST client: only the calls billing needs. Stripe takes
 * form-encoded bodies with bracketed keys (line_items[0][price]=...).
 * apiBase is configurable so tests and local runs can target stripe-mock.
 */

export interface StripeClientOptions {
  secretKey: string;
  apiBase: string;
  fetchImpl?: typeof fetch;
}

export class StripeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null,
  ) {
    super(message);
    this.name = "StripeApiError";
  }
}

type FormValue = string | number | boolean | null | undefined | FormValue[] | { [key: string]: FormValue };

export function encodeStripeForm(params: Record<string, FormValue>): string {
  const pairs: string[] = [];
  const walk = (prefix: string, value: FormValue) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(`${prefix}[${index}]`, item));
      return;
    }
    if (typeof value === "object") {
      for (const [key, nested] of Object.entries(value)) walk(`${prefix}[${key}]`, nested);
      return;
    }
    pairs.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(String(value))}`);
  };
  for (const [key, value] of Object.entries(params)) walk(key, value);
  return pairs.join("&");
}

export function createStripeClient(options: StripeClientOptions) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const base = options.apiBase.replace(/\/+$/, "");

  async function post<T>(path: string, params: Record<string, FormValue>, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${options.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    const response = await fetchImpl(`${base}${path}`, { method: "POST", headers, body: encodeStripeForm(params) });
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string; code?: string } };
    if (!response.ok) {
      throw new StripeApiError(body.error?.message ?? `Stripe request failed (${response.status})`, response.status, body.error?.code ?? null);
    }
    return body as T;
  }

  return {
    createCustomer: (input: { name: string; companyId: string }, idempotencyKey: string) =>
      post<{ id: string }>("/v1/customers", { name: input.name, metadata: { companyId: input.companyId } }, idempotencyKey),

    createCheckoutSession: (input: {
      customerId: string;
      companyId: string;
      planId: string;
      priceId: string;
      usagePriceId: string | null;
      successUrl: string;
      cancelUrl: string;
    }) =>
      post<{ id: string; url: string }>("/v1/checkout/sessions", {
        mode: "subscription",
        customer: input.customerId,
        client_reference_id: input.companyId,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        line_items: [
          { price: input.priceId, quantity: 1 },
          // Metered prices take no quantity: usage arrives as meter events.
          ...(input.usagePriceId ? [{ price: input.usagePriceId }] : []),
        ],
        subscription_data: { metadata: { companyId: input.companyId, planId: input.planId } },
      }),

    createPortalSession: (input: { customerId: string; returnUrl: string }) =>
      post<{ id: string; url: string }>("/v1/billing_portal/sessions", {
        customer: input.customerId,
        return_url: input.returnUrl,
      }),

    createMeterEvent: (input: { eventName: string; customerId: string; value: number; identifier: string; timestamp: Date }) =>
      post<Record<string, unknown>>(
        "/v1/billing/meter_events",
        {
          event_name: input.eventName,
          identifier: input.identifier,
          timestamp: Math.floor(input.timestamp.getTime() / 1000),
          payload: { stripe_customer_id: input.customerId, value: String(input.value) },
        },
        input.identifier,
      ),
  };
}

export type StripeClient = ReturnType<typeof createStripeClient>;

/**
 * Verifies a `Stripe-Signature` header (t=<unix>,v1=<hex hmac>) against the
 * exact request bytes. Returns false on any mismatch or a stale timestamp.
 */
export function verifyStripeSignature(input: {
  payload: Buffer | string;
  header: string | undefined;
  secret: string;
  toleranceSeconds?: number;
  now?: Date;
}): boolean {
  if (!input.header) return false;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of input.header.split(",")) {
    const [key, value] = part.split("=", 2);
    if (key === "t" && value) timestamp = Number(value);
    if (key === "v1" && value) signatures.push(value);
  }
  if (timestamp === null || !Number.isFinite(timestamp) || signatures.length === 0) return false;
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  if (Math.abs(nowSeconds - timestamp) > (input.toleranceSeconds ?? 300)) return false;
  const payload = typeof input.payload === "string" ? input.payload : input.payload.toString("utf8");
  const expected = Buffer.from(createHmac("sha256", input.secret).update(`${timestamp}.${payload}`).digest("hex"), "utf8");
  return signatures.some((signature) => {
    const given = Buffer.from(signature, "utf8");
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
