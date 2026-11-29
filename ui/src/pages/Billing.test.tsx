// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BillingStatusResponse } from "@paperclipai/shared";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

const api = vi.hoisted(() => ({ get: vi.fn(), checkout: vi.fn(), portal: vi.fn() }));
vi.mock("@/api/billing", () => ({ billingApi: api }));
vi.mock("@/context/CompanyContext", () => ({ useCompany: () => ({ selectedCompanyId: "company-1" }) }));

const plans = [
  { id: "pro", name: "Pro", description: "", monthlyPriceCents: 19900, currency: "usd", aiUsageMarkupPercent: 15, highlights: ["Priority support"], checkoutAvailable: true, contactUrl: null },
  { id: "enterprise", name: "Enterprise", description: "", monthlyPriceCents: null, currency: "usd", aiUsageMarkupPercent: null, highlights: [], checkoutAvailable: false, contactUrl: "mailto:sales@example.com" },
];

function status(overrides: Partial<Extract<BillingStatusResponse, { enabled: true }>> = {}): BillingStatusResponse {
  return {
    enabled: true, companyId: "company-1", status: "trialing", access: "full", planId: null,
    trialEndsAt: "2026-12-13T00:00:00.000Z", currentPeriodEnd: null, cancelAtPeriodEnd: false,
    hasCustomer: false, hasSubscription: false, canManage: true, plans, ...overrides,
  };
}

let container: HTMLDivElement | null = null;
afterEach(() => { container?.remove(); container = null; vi.clearAllMocks(); });

async function render(url = "/billing") {
  const { Billing } = await import("./Billing");
  container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <Billing />
        </QueryClientProvider>
      </MemoryRouter>,
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return container;
}

const button = (view: HTMLElement, label: string) =>
  [...view.querySelectorAll("button")].find((b) => b.textContent?.includes(label)) as HTMLButtonElement | undefined;

describe("Billing page", () => {
  it("says so when billing is not enabled", async () => {
    api.get.mockResolvedValue({ enabled: false });
    const view = await render();
    expect(view.textContent).toContain("Billing is not enabled on this server.");
  });

  it("shows the trial, the plans and starts checkout", async () => {
    api.get.mockResolvedValue(status());
    api.checkout.mockReturnValue(new Promise(() => {}));
    const view = await render();
    expect(view.textContent).toContain("Free trial until");
    expect(view.textContent).toContain("$199");
    expect(view.textContent).toContain("cost + 15%");
    expect(view.querySelector('a[href="mailto:sales@example.com"]')).not.toBeNull();
    await act(async () => { button(view, "Choose Pro")!.click(); });
    expect(api.checkout).toHaveBeenCalledWith("company-1", "pro");
  });

  it("warns when the company is read-only", async () => {
    api.get.mockResolvedValue(status({ access: "read_only", trialEndsAt: "2026-11-01T00:00:00.000Z" }));
    const view = await render();
    expect(view.querySelector('[role="alert"]')?.textContent).toContain("read-only");
    expect(view.textContent).toContain("Your free trial ended");
  });

  it("marks the current plan and sends plan changes to the portal", async () => {
    api.get.mockResolvedValue(status({ status: "active", planId: "pro", hasCustomer: true, hasSubscription: true, trialEndsAt: null, currentPeriodEnd: "2027-01-01T00:00:00.000Z" }));
    const view = await render();
    expect(button(view, "Current plan")?.disabled).toBe(true);
    expect(button(view, "Invoices, payment method and plan")).toBeDefined();
    expect(view.textContent).toContain("Renews on");
  });

  it("disables management for members who are not owners or admins", async () => {
    api.get.mockResolvedValue(status({ canManage: false }));
    const view = await render();
    expect(button(view, "Choose Pro")?.disabled).toBe(true);
    expect(view.textContent).toContain("Only company owners and admins");
  });
});
