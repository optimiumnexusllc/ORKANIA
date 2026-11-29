# SaaS billing (Stripe)

Billing is off unless the deployment configures Stripe. Self-hosted and on-premise
instances never see a plan, a trial or a read-only state, and no billing code
talks to Stripe.

## Model

- **Subscription per company**: one recurring Stripe price per plan.
- **Resold AI usage** (optional): a metered Stripe price fed by meter events. Only
  costs from the billers you list in `PAPERCLIP_BILLING_METERED_BILLERS` are
  reported: the providers whose bill **you** pay (for example a shared OpenRouter
  key). Usage a customer runs on their own provider account or subscription is
  never billed twice. Cost events marked `subscription_included` are excluded.
- **Trial**: every company gets a local trial (`PAPERCLIP_BILLING_TRIAL_DAYS`,
  default 14) without a card. Companies that existed before billing was enabled
  start their trial when billing first sees them.
- **Read-only when unpaid**: when the trial ends without a plan, or the
  subscription becomes `unpaid`, `canceled`, `incomplete`, `incomplete_expired` or
  `paused`, agents do not start new work. People keep full access to their data
  and the Billing page. `past_due` keeps full access while Stripe retries the
  payment; your Stripe dunning settings decide when it becomes `unpaid`.

The read-only state is enforced at agent admission, the same gate as budget hard
stops, so every way of starting work honours it. Companies without a billing row
are never blocked.

## Configuration

| Variable | Meaning |
| --- | --- |
| `PAPERCLIP_BILLING_STRIPE_SECRET_KEY` | `sk_test_…`/`sk_live_…` (a restricted key works). Turns billing on. |
| `PAPERCLIP_BILLING_STRIPE_WEBHOOK_SECRET` | `whsec_…` of the webhook endpoint below. Required. |
| `PAPERCLIP_BILLING_PLANS_FILE` | Path to the plan catalog JSON. Required. |
| `PAPERCLIP_BILLING_TRIAL_DAYS` | Local trial length, default `14`; `0` means no trial. |
| `PAPERCLIP_BILLING_METERED_BILLERS` | Comma-separated billers to resell, e.g. `openrouter`. Empty: no usage billing. |
| `PAPERCLIP_BILLING_METER_EVENT_NAME` | Stripe meter event name, default `orkania_ai_usage_cents`. |
| `PAPERCLIP_BILLING_USAGE_INTERVAL_MINUTES` | Usage reporting interval, default `60` (5–1440). |
| `PAPERCLIP_BILLING_STRIPE_API_BASE` | Default `https://api.stripe.com`; point at stripe-mock for tests. |

Set the public URL (`auth.publicBaseUrl` / `PAPERCLIP_AUTH_PUBLIC_BASE_URL`) so
Stripe returns customers to the right host after checkout.

## Plan catalog

`config/billing-plans.example.json` is a starting grid (Starter $49, Pro $199,
Business $799, Enterprise on contact). Copy it, then replace each `price_REPLACE_…`
with the id of a price you created in Stripe. The amounts and markups in the file
are **display only**: Stripe charges what the prices say, so keep both in sync.
`highlights` is marketing text; no plan limit is enforced by the server.

A plan with `stripePriceId: null` must have a `contactUrl` and is sold by contact.

## Stripe setup

1. **Products and prices**: one monthly recurring price per plan.
2. **Usage (optional)**: create a meter with event name `orkania_ai_usage_cents`,
   aggregation *sum*, and a metered price on it. One unit is one cent of your AI
   cost, so the unit price carries your markup: $0.0115 per unit is cost + 15%.
   Put any included allowance in the price tiers.
3. **Customer portal**: enable it (Settings → Billing → Customer portal) with plan
   switching, cancellation and payment method updates.
4. **Webhook**: endpoint `https://<your host>/api/billing/stripe/webhook`, events
   `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`.
5. **Tax**: if you need Stripe Tax for EU VAT or other regimes, enable it in your
   Stripe account; checkout settings there apply to these sessions.

## API

- `GET /api/companies/:companyId/billing`: status, access, plans. Any board member.
- `POST /api/companies/:companyId/billing/checkout` `{ planId }`: Checkout URL. Owners and admins.
- `POST /api/companies/:companyId/billing/portal`: billing portal URL. Owners and admins.
- `POST /api/billing/stripe/webhook`: Stripe only; authenticated by the signature.

Activity log: `billing.trial_started`, `billing.checkout_started`,
`billing.portal_opened`, `billing.subscription_updated`.

## Guarantees and limits

- Webhooks are verified against the raw body with a 5-minute tolerance. Events
  older than the last applied one are ignored (Stripe does not order delivery). A
  subscription can only change the company that owns its Stripe customer.
- Usage is reported up to five minutes ago, in whole cents; fractions carry over.
  Each report has a deterministic identifier, so a retry after a crash is
  deduplicated by Stripe. Usage before a subscription starts is not reported.
- Plan changes, cancellations and refunds happen in the Stripe portal, not here.
