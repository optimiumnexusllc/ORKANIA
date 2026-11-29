// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AiRegistryResponse } from "@paperclipai/shared";
import { ToastProvider } from "../context/ToastContext";

vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

const registry: AiRegistryResponse = {
  companyId: "company-1",
  generatedAt: "2026-11-29T00:00:00.000Z",
  summary: {
    total: 2,
    byRiskLevel: { unclassified: 1, minimal: 0, limited: 0, high: 1, prohibited: 0 },
    needsReview: 1,
    requireBoardApprovalForNewAgents: true,
  },
  entries: [
    {
      agentId: "a1", name: "Credit Analyst", title: null, role: "general", status: "idle", adapterType: "opencode_local",
      model: "mistral-large", reportsTo: null, budgetMonthlyCents: 0, spentMonthlyCents: 0, createdAt: "2026-11-01T00:00:00.000Z",
      needsReview: false,
      governance: {
        riskLevel: "high", annexIIIArea: "essential_services", purpose: "Prepare credit files",
        humanOversight: "Officer approves", dataCategories: [], reviewedAt: "2026-11-02T00:00:00.000Z", reviewedByUserId: "u1",
      },
    },
    {
      agentId: "a2", name: "Writer", title: null, role: "general", status: "idle", adapterType: "process",
      model: null, reportsTo: null, budgetMonthlyCents: 0, spentMonthlyCents: 0, createdAt: "2026-11-01T00:00:00.000Z",
      needsReview: true, governance: null,
    },
  ],
};

const classify = vi.hoisted(() => vi.fn());
vi.mock("@/api/aiRegistry", () => ({
  aiRegistryApi: { get: vi.fn(async () => registry), classify, exportCsv: vi.fn() },
}));
vi.mock("@/context/CompanyContext", () => ({ useCompany: () => ({ selectedCompanyId: "company-1" }) }));

let container: HTMLDivElement | null = null;
afterEach(() => {
  container?.remove();
  container = null;
});

async function render() {
  const { AiRegistry } = await import("./AiRegistry");
  container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <AiRegistry />
        </ToastProvider>
      </QueryClientProvider>,
    );
  });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
  return container;
}

describe("AiRegistry page", () => {
  it("lists agents with their classification and what needs review", async () => {
    const view = await render();
    expect(view.textContent).toContain("Credit Analyst");
    expect(view.textContent).toContain("High risk");
    expect(view.textContent).toContain("Essential services");
    expect(view.textContent).toContain("1 of 2 agents need a classification decision.");
  });

  it("blocks saving a high-risk classification until area and oversight are given", async () => {
    await render();
    const classifyButton = [...document.querySelectorAll("button")].find((button) => button.textContent === "Classify")!;
    await act(async () => { classifyButton.click(); });
    const select = document.getElementById("ai-risk-level") as HTMLSelectElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
      setter.call(select, "high");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const save = [...document.querySelectorAll("button")].find((button) => button.textContent === "Save classification")!;
    expect(save.disabled).toBe(true);
    expect(classify).not.toHaveBeenCalled();
  });
});
