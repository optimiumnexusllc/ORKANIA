import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CreditCard } from "lucide-react";
import type { BillingPlanSummary, BillingStatusResponse } from "@paperclipai/shared";
import { billingApi } from "@/api/billing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/EmptyState";
import { QueryView } from "@/components/QueryView";
import { useCompany } from "@/context/CompanyContext";
import { useSearchParams } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { formatCents } from "@/lib/utils";

type EnabledBilling = Extract<BillingStatusResponse, { enabled: true }>;

const STATUS_LABELS: Record<EnabledBilling["status"], string> = {
  trialing: "Trial",
  active: "Active",
  past_due: "Payment due",
  unpaid: "Unpaid",
  canceled: "Canceled",
  incomplete: "Incomplete",
  incomplete_expired: "Expired",
  paused: "Paused",
};

/** Whole amounts read better on a price card: $49, not $49.00. */
function formatPlanPrice(cents: number, currency: string) {
  return cents % 100 === 0
    ? (cents / 100).toLocaleString("en-US", { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: 0 })
    : formatCents(cents, currency.toUpperCase());
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : null;
}

function statusLine(billing: EnabledBilling) {
  const trialEnd = formatDate(billing.trialEndsAt);
  const periodEnd = formatDate(billing.currentPeriodEnd);
  if (billing.status === "trialing" && trialEnd) {
    return billing.access === "full" ? `Free trial until ${trialEnd}.` : `Your free trial ended on ${trialEnd}.`;
  }
  if (billing.status === "past_due") return "Your last payment failed. Stripe will retry; update your card to avoid interruption.";
  if (billing.cancelAtPeriodEnd && periodEnd) return `Ends on ${periodEnd}. You can resume it from the billing portal.`;
  if (periodEnd && billing.access === "full") return `Renews on ${periodEnd}.`;
  return null;
}

function PlanCard({ plan, current, canChoose, busy, onChoose }: {
  plan: BillingPlanSummary;
  current: boolean;
  canChoose: boolean;
  busy: boolean;
  onChoose: () => void;
}) {
  return (
    <Card className="h-full py-5">
      <CardContent className="flex h-full flex-col gap-3 px-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold">{plan.name}</h3>
          {current ? <Badge variant="secondary">Current plan</Badge> : null}
        </div>
        <p className="font-mono text-2xl font-semibold">
          {plan.monthlyPriceCents === null ? "Custom" : formatPlanPrice(plan.monthlyPriceCents, plan.currency)}
          {plan.monthlyPriceCents === null ? null : <span className="text-sm font-normal text-muted-foreground"> / month</span>}
        </p>
        {plan.aiUsageMarkupPercent !== null ? (
          <p className="text-xs text-muted-foreground">Plus AI usage at cost + {plan.aiUsageMarkupPercent}%</p>
        ) : null}
        {plan.description ? <p className="text-sm text-muted-foreground">{plan.description}</p> : null}
        {plan.highlights.length ? (
          <ul className="grid gap-1 text-sm">
            {plan.highlights.map((highlight) => <li key={highlight}>• {highlight}</li>)}
          </ul>
        ) : null}
        <div className="mt-auto pt-2">
          {plan.checkoutAvailable ? (
            <Button type="button" className="w-full" disabled={!canChoose || current || busy} onClick={onChoose}>
              {current ? "Current plan" : busy ? "Opening checkout…" : `Choose ${plan.name}`}
            </Button>
          ) : plan.contactUrl ? (
            <Button asChild variant="outline" className="w-full">
              <a href={plan.contactUrl} target="_blank" rel="noreferrer">Contact sales</a>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function BillingDetails({ billing, companyId }: { billing: EnabledBilling; companyId: string }) {
  const [searchParams] = useSearchParams();
  const checkoutResult = searchParams.get("checkout");
  const [error, setError] = useState<string | null>(null);
  const redirect = (url: string) => window.location.assign(url);
  const checkout = useMutation({
    mutationFn: (planId: string) => billingApi.checkout(companyId, planId),
    onSuccess: ({ url }) => redirect(url),
    onError: (err) => setError(err instanceof Error ? err.message : "Could not open checkout."),
  });
  const portal = useMutation({
    mutationFn: () => billingApi.portal(companyId),
    onSuccess: ({ url }) => redirect(url),
    onError: (err) => setError(err instanceof Error ? err.message : "Could not open the billing portal."),
  });
  const hasLiveSubscription = billing.hasSubscription && !["canceled", "incomplete_expired"].includes(billing.status);
  const line = statusLine(billing);

  return (
    <div className="grid gap-6">
      {checkoutResult === "success" ? (
        <p role="status" className="rounded-md border border-border bg-muted px-4 py-3 text-sm">
          Payment received. Your subscription becomes active as soon as Stripe confirms it, usually within a minute.
        </p>
      ) : null}
      {billing.access === "read_only" ? (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          This company is read-only: your data is safe, but agents will not start new work until a plan is active.
        </p>
      ) : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      <Card className="py-5">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 px-5">
          <div className="grid gap-1">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Subscription</span>
              <Badge variant={billing.access === "full" ? "secondary" : "destructive"}>{STATUS_LABELS[billing.status]}</Badge>
            </div>
            <p className="text-sm">
              {billing.plans.find((plan) => plan.id === billing.planId)?.name ?? (billing.status === "trialing" ? "Free trial" : "No plan")}
            </p>
            {line ? <p className="text-sm text-muted-foreground">{line}</p> : null}
          </div>
          {billing.hasCustomer ? (
            <Button type="button" variant="outline" disabled={!billing.canManage || portal.isPending} onClick={() => portal.mutate()}>
              {portal.isPending ? "Opening…" : "Invoices, payment method and plan"}
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {!billing.canManage ? (
        <p className="text-sm text-muted-foreground">Only company owners and admins can change the plan or payment details.</p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {billing.plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            current={hasLiveSubscription && billing.planId === plan.id}
            canChoose={billing.canManage && !hasLiveSubscription}
            busy={checkout.isPending && checkout.variables === plan.id}
            onChoose={() => { setError(null); checkout.mutate(plan.id); }}
          />
        ))}
      </div>
      {hasLiveSubscription ? (
        <p className="text-xs text-muted-foreground">To change plan, use the billing portal; prorations are handled by Stripe.</p>
      ) : null}
    </div>
  );
}

export function Billing() {
  const { selectedCompanyId } = useCompany();
  const companyId = selectedCompanyId ?? "";
  const query = useQuery({
    queryKey: queryKeys.billing(companyId),
    queryFn: () => billingApi.get(companyId),
    enabled: Boolean(selectedCompanyId),
  });

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Billing</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Your plan, trial and invoices. Payments are processed by Stripe.</p>
      </div>
      <QueryView query={query} action="load billing">
        {(billing) => billing.enabled
          ? <BillingDetails billing={billing} companyId={companyId} />
          : <EmptyState icon={CreditCard} message="Billing is not enabled on this server." />}
      </QueryView>
    </div>
  );
}
