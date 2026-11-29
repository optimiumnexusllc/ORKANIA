import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, ShieldCheck } from "lucide-react";
import {
  AI_ACT_ANNEX_III_AREAS,
  AI_RISK_LEVELS,
  type AiActAnnexIIIArea,
  type AiRegistryEntry,
  type AiRegistryResponse,
  type AiRiskLevel,
} from "@paperclipai/shared";
import { aiRegistryApi } from "@/api/aiRegistry";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/EmptyState";
import { QueryView } from "@/components/QueryView";
import { useCompany } from "@/context/CompanyContext";
import { useToastActions } from "@/context/ToastContext";
import { queryKeys } from "@/lib/queryKeys";
import { relativeTime } from "@/lib/utils";

export const RISK_LABELS: Record<AiRiskLevel, string> = {
  unclassified: "Unclassified",
  minimal: "Minimal risk",
  limited: "Limited risk (transparency)",
  high: "High risk",
  prohibited: "Prohibited",
};

const RISK_HELP: Record<AiRiskLevel, string> = {
  unclassified: "Not reviewed yet.",
  minimal: "No specific AI Act obligation, for example internal drafting or code maintenance.",
  limited: "People must be told they interact with AI or that content is AI-generated.",
  high: "An Annex III use such as recruitment or credit decisions. Needs documented human oversight.",
  prohibited: "An AI Act Article 5 practice. Stop or reconfigure this agent.",
};

export const ANNEX_LABELS: Record<AiActAnnexIIIArea, string> = {
  biometrics: "Biometrics",
  critical_infrastructure: "Critical infrastructure",
  education: "Education and training",
  employment: "Employment and worker management",
  essential_services: "Essential services (credit, insurance, benefits)",
  law_enforcement: "Law enforcement",
  migration_border: "Migration and border control",
  justice_democracy: "Justice and democratic processes",
};

function riskBadgeVariant(level: AiRiskLevel) {
  if (level === "prohibited") return "destructive" as const;
  if (level === "high") return "default" as const;
  if (level === "unclassified") return "outline" as const;
  return "secondary" as const;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5_000);
}

interface FormState {
  riskLevel: AiRiskLevel;
  annexIIIArea: AiActAnnexIIIArea | "";
  purpose: string;
  humanOversight: string;
  dataCategories: string;
}

function formFor(entry: AiRegistryEntry): FormState {
  const g = entry.governance;
  return {
    riskLevel: g?.riskLevel ?? "unclassified",
    annexIIIArea: g?.annexIIIArea ?? "",
    purpose: g?.purpose ?? "",
    humanOversight: g?.humanOversight ?? "",
    dataCategories: (g?.dataCategories ?? []).join(", "),
  };
}

function ClassifyDialog({ companyId, entry, onClose }: { companyId: string; entry: AiRegistryEntry; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { pushToast } = useToastActions();
  const [form, setForm] = useState<FormState>(() => formFor(entry));
  const [error, setError] = useState<string | null>(null);
  const isHigh = form.riskLevel === "high";

  const save = useMutation({
    mutationFn: () =>
      aiRegistryApi.classify(companyId, entry.agentId, {
        riskLevel: form.riskLevel,
        annexIIIArea: isHigh && form.annexIIIArea ? form.annexIIIArea : null,
        purpose: form.purpose,
        humanOversight: form.humanOversight,
        dataCategories: form.dataCategories.split(",").map((value) => value.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.aiRegistry(companyId) });
      pushToast({ title: "Classification saved", body: `${entry.name}: ${RISK_LABELS[form.riskLevel]}`, tone: "success" });
      onClose();
    },
    onError: (err) => setError(err instanceof Error ? err.message : "Could not save the classification."),
  });

  const missingHighFields = isHigh && (!form.annexIIIArea || !form.humanOversight.trim());

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Classify {entry.name}</DialogTitle>
          <DialogDescription>Record how this agent is used under the EU AI Act. This decision is logged.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            save.mutate();
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="ai-risk-level">Risk level</Label>
            <NativeSelect
              id="ai-risk-level"
              value={form.riskLevel}
              onChange={(event) => setForm({ ...form, riskLevel: event.target.value as AiRiskLevel })}
            >
              {AI_RISK_LEVELS.map((level) => (
                <option key={level} value={level}>{RISK_LABELS[level]}</option>
              ))}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">{RISK_HELP[form.riskLevel]}</p>
          </div>
          {isHigh ? (
            <div className="grid gap-2">
              <Label htmlFor="ai-annex-area">Annex III area</Label>
              <NativeSelect
                id="ai-annex-area"
                value={form.annexIIIArea}
                onChange={(event) => setForm({ ...form, annexIIIArea: event.target.value as AiActAnnexIIIArea | "" })}
              >
                <option value="">Choose an area</option>
                {AI_ACT_ANNEX_III_AREAS.map((area) => (
                  <option key={area} value={area}>{ANNEX_LABELS[area]}</option>
                ))}
              </NativeSelect>
            </div>
          ) : null}
          <div className="grid gap-2">
            <Label htmlFor="ai-purpose">Intended purpose</Label>
            <Textarea id="ai-purpose" maxLength={500} value={form.purpose}
              onChange={(event) => setForm({ ...form, purpose: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ai-oversight">Human oversight{isHigh ? " (required)" : ""}</Label>
            <Textarea id="ai-oversight" maxLength={1000} value={form.humanOversight}
              placeholder="Who reviews this agent's output, and which actions need approval?"
              onChange={(event) => setForm({ ...form, humanOversight: event.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="ai-data">Personal data categories</Label>
            <Input id="ai-data" value={form.dataCategories} placeholder="identity, contact, financial"
              onChange={(event) => setForm({ ...form, dataCategories: event.target.value })} />
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending || missingHighFields}>
              {save.isPending ? "Saving…" : "Save classification"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Summary({ registry }: { registry: AiRegistryResponse }) {
  const { summary } = registry;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {(["high", "limited", "minimal", "unclassified", "prohibited"] as const).map((level) => (
        <Card key={level} className="py-3">
          <CardContent className="px-4">
            <p className="text-xs text-muted-foreground">{RISK_LABELS[level]}</p>
            <p className="font-mono text-2xl font-semibold">{summary.byRiskLevel[level]}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function AiRegistry() {
  const { selectedCompanyId } = useCompany();
  const companyId = selectedCompanyId ?? "";
  const { pushToast } = useToastActions();
  const [editing, setEditing] = useState<AiRegistryEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const query = useQuery({
    queryKey: queryKeys.aiRegistry(companyId),
    queryFn: () => aiRegistryApi.get(companyId),
    enabled: Boolean(selectedCompanyId),
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      downloadBlob(await aiRegistryApi.exportCsv(companyId), `ai-registry-${companyId}.csv`);
      pushToast({ title: "Registry exported", body: "Your CSV download has started.", tone: "success" });
    } catch (error) {
      pushToast({ title: "Export failed", body: error instanceof Error ? error.message : "Try again.", tone: "error" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">AI Registry</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Every agent, the model it runs on, and its EU AI Act classification. Export it for your DPO, auditors or regulator.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={exporting || !query.data}>
          <Download className="size-4" aria-hidden="true" />
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
      </div>

      <QueryView query={query} action="load the AI registry">
        {(registry) =>
          registry.entries.length === 0 ? (
            <EmptyState icon={ShieldCheck} message="No agents yet. Hire an agent or install a team, then classify it here." />
          ) : (
            <div className="grid gap-6">
              <Summary registry={registry} />
              <p className="text-sm text-muted-foreground">
                {registry.summary.needsReview > 0
                  ? `${registry.summary.needsReview} of ${registry.summary.total} agents need a classification decision.`
                  : "Every agent has a classification."}{" "}
                New agents {registry.summary.requireBoardApprovalForNewAgents ? "require" : "do not require"} board approval.
              </p>
              <Card className="py-0">
                <CardContent className="overflow-x-auto px-0">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="px-4 py-2 font-medium">Agent</th>
                        <th className="px-4 py-2 font-medium">Runs on</th>
                        <th className="px-4 py-2 font-medium">Classification</th>
                        <th className="px-4 py-2 font-medium">Purpose</th>
                        <th className="px-4 py-2 font-medium">Reviewed</th>
                        <th className="px-4 py-2"><span className="sr-only">Actions</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {registry.entries.map((entry) => {
                        const level = entry.governance?.riskLevel ?? "unclassified";
                        return (
                          <tr key={entry.agentId} className="border-b border-border last:border-0">
                            <td className="px-4 py-3">
                              <p className="font-medium">{entry.name}</p>
                              {entry.title ? <p className="text-xs text-muted-foreground">{entry.title}</p> : null}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">{entry.model ?? entry.adapterType}</td>
                            <td className="px-4 py-3">
                              <Badge variant={riskBadgeVariant(level)}>{RISK_LABELS[level]}</Badge>
                              {entry.governance?.annexIIIArea ? (
                                <p className="mt-1 text-xs text-muted-foreground">{ANNEX_LABELS[entry.governance.annexIIIArea]}</p>
                              ) : null}
                            </td>
                            <td className="max-w-xs px-4 py-3 text-muted-foreground">{entry.governance?.purpose || "—"}</td>
                            <td className="px-4 py-3 text-xs text-muted-foreground">
                              {entry.governance ? relativeTime(entry.governance.reviewedAt) : "Never"}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Button size="sm" variant={entry.needsReview ? "default" : "outline"} onClick={() => setEditing(entry)}>
                                {entry.governance ? "Edit" : "Classify"}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )
        }
      </QueryView>

      {editing ? <ClassifyDialog companyId={companyId} entry={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
