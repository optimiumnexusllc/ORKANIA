import { useQuery } from "@tanstack/react-query";
import { billingApi } from "@/api/billing";
import { useCompany } from "@/context/CompanyContext";
import { Link } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";

/** Shown on every page while the selected company is read-only for billing. */
export function BillingBanner() {
  const { selectedCompanyId } = useCompany();
  const { data } = useQuery({
    queryKey: queryKeys.billing(selectedCompanyId ?? ""),
    queryFn: () => billingApi.get(selectedCompanyId!),
    enabled: Boolean(selectedCompanyId),
    staleTime: 60_000,
  });
  if (!data?.enabled || data.access !== "read_only") return null;
  return (
    <div role="alert" className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-center text-sm">
      {data.status === "trialing" ? "Your free trial has ended." : "Your subscription is inactive."} Agents will not start new
      work until a plan is active. <Link to="/billing" className="font-medium underline">Go to Billing</Link>
    </div>
  );
}
