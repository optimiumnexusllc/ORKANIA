import type { BillingRedirectResponse, BillingStatusResponse } from "@paperclipai/shared";
import { api } from "./client";

/** Client for server/src/routes/billing.ts. */
export const billingApi = {
  get: (companyId: string) => api.get<BillingStatusResponse>(`/companies/${companyId}/billing`),
  checkout: (companyId: string, planId: string) =>
    api.post<BillingRedirectResponse>(`/companies/${companyId}/billing/checkout`, { planId }),
  portal: (companyId: string) => api.post<BillingRedirectResponse>(`/companies/${companyId}/billing/portal`, {}),
};
