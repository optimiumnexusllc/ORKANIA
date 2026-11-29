// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RoiSummary } from "@paperclipai/shared";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

const roi = vi.hoisted(() => vi.fn());
vi.mock("@/api/costs", () => ({ costsApi: { roi } }));
vi.mock("@/context/CompanyContext", () => ({ useCompany: () => ({ selectedCompanyId: "company-1" }) }));

const summary: RoiSummary = {
  companyId: "company-1", from: "2026-10-30T00:00:00.000Z", to: "2026-11-29T00:00:00.000Z",
  assumptions: { minutesPerTask: 45, hourlyRateCents: 6000 },
  tasksCompleted: 12, aiSpendCents: 3000, pricingComplete: false,
  costPerTaskCents: 250, hoursSaved: 9, humanEquivalentCostCents: 54000, estimatedSavingsCents: 51000, returnMultiple: 18,
  approvals: { approved: 3, rejected: 1, revisionRequested: 0, rejectionRate: 25 },
};

let container: HTMLDivElement | null = null;
afterEach(() => { container?.remove(); container = null; });

async function render(url: string) {
  const { Roi } = await import("./Roi");
  container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <Roi />
        </QueryClientProvider>
      </MemoryRouter>,
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return container;
}

describe("ROI page", () => {
  it("reads assumptions from the link and shows measured and estimated figures", async () => {
    roi.mockResolvedValue(summary);
    const view = await render("/roi?days=90&minutes=45&rate=60");
    expect(roi).toHaveBeenCalledWith("company-1", { days: 90, minutesPerTask: 45, hourlyRateCents: 6000 });
    expect(view.textContent).toContain("$510.00");
    expect(view.textContent).toContain("18×");
    expect(view.textContent).toContain("25%");
  });

  it("warns that savings are overstated while pricing is incomplete", async () => {
    roi.mockResolvedValue(summary);
    const view = await render("/roi");
    expect(view.querySelector('[role="status"]')?.textContent).toContain("savings are overstated");
  });

  it("falls back to defaults for out-of-range assumptions", async () => {
    roi.mockResolvedValue({ ...summary, pricingComplete: true });
    await render("/roi?days=9999&minutes=-5&rate=abc");
    expect(roi).toHaveBeenLastCalledWith("company-1", { days: 30, minutesPerTask: 30, hourlyRateCents: 5000 });
  });
});
