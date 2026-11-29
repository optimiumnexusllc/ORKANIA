import type { AiGovernanceClassificationInput, AiGovernanceRecord, AiRegistryResponse } from "@paperclipai/shared";
import { tenantSessionRecovery } from "@/lib/tenant-session-recovery";
import { api } from "./client";

/** Client for server/src/routes/ai-registry.ts (board only). */
export const aiRegistryApi = {
  get: (companyId: string) => api.get<AiRegistryResponse>(`/companies/${companyId}/ai-registry`),

  classify: (companyId: string, agentId: string, classification: AiGovernanceClassificationInput) =>
    api.put<AiGovernanceRecord>(`/companies/${companyId}/ai-registry/agents/${agentId}`, classification),

  /** CSV export; the server records an `ai_registry.exported` activity row. */
  exportCsv: async (companyId: string): Promise<Blob> => {
    const res = await fetch(`/api/companies/${companyId}/ai-registry.csv`, {
      credentials: "include",
      headers: { Accept: "text/csv" },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const recovery = tenantSessionRecovery.recoverIfNeeded(res.status, body);
      if (recovery) return recovery;
      throw new Error((body as { error?: string } | null)?.error ?? `Export failed: ${res.status}`);
    }
    return res.blob();
  },
};
