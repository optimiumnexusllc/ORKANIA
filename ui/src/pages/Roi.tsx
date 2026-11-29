import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import { ROI_DEFAULTS, type RoiSummary } from "@paperclipai/shared";
import { costsApi } from "@/api/costs";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { EmptyState } from "@/components/EmptyState";
import { QueryView } from "@/components/QueryView";
import { useCompany } from "@/context/CompanyContext";
import { useSearchParams } from "@/lib/router";
import { queryKeys } from "@/lib/queryKeys";
import { formatCents, formatNumber } from "@/lib/utils";

const PERIODS = [
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
  { days: 365, label: "Last 12 months" },
] as const;

function readNumber(params: URLSearchParams, key: string, fallback: number, min: number, max: number) {
  const value = Number(params.get(key));
  return Number.isFinite(value) && value >= min && value <= max ? value : fallback;
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="py-4">
      <CardContent className="px-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="mt-1 font-mono text-2xl font-semibold">{value}</p>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

function RoiReport({ roi }: { roi: RoiSummary }) {
  if (roi.tasksCompleted === 0 && roi.aiSpendCents === 0) {
    return <EmptyState icon={TrendingUp} message="No agent work in this period yet. Completed tasks and AI spend will appear here." />;
  }
  const savingsPositive = roi.estimatedSavingsCents >= 0;
  return (
    <div className="grid gap-6">
      {!roi.pricingComplete ? (
        <p role="status" className="rounded-md border border-border bg-muted px-4 py-3 text-sm">
          Some usage in this period has no known price yet, so AI spend is understated and savings are overstated.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Metric
          label={savingsPositive ? "Estimated savings" : "Estimated extra cost"}
          value={formatCents(Math.abs(roi.estimatedSavingsCents))}
          hint="Human-equivalent cost minus AI spend"
        />
        <Metric label="Return per $1 of AI" value={roi.returnMultiple === null ? "—" : `${formatNumber(roi.returnMultiple)}×`} />
        <Metric label="Hours saved" value={formatNumber(roi.hoursSaved)} hint={`${roi.assumptions.minutesPerTask} min per task`} />
        <Metric label="Tasks completed by agents" value={formatNumber(roi.tasksCompleted)} />
        <Metric label="AI spend" value={formatCents(roi.aiSpendCents)} />
        <Metric label="Cost per task" value={roi.costPerTaskCents === null ? "—" : formatCents(roi.costPerTaskCents)} />
        <Metric label="Human-equivalent cost" value={formatCents(roi.humanEquivalentCostCents)}
          hint={`at ${formatCents(roi.assumptions.hourlyRateCents)} per hour`} />
        <Metric
          label="Review rejection rate"
          value={roi.approvals.rejectionRate === null ? "—" : `${formatNumber(roi.approvals.rejectionRate)}%`}
          hint={`${roi.approvals.approved} approved, ${roi.approvals.rejected + roi.approvals.revisionRequested} sent back`}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Measured: tasks assigned to agents and marked done, AI spend, and approval decisions in the period. Estimated: hours
        saved = tasks × minutes per task; human-equivalent cost = hours saved × hourly rate. Adjust the assumptions to match
        your team; the link keeps them, so you can share this view.
      </p>
    </div>
  );
}

export function Roi() {
  const { selectedCompanyId } = useCompany();
  const companyId = selectedCompanyId ?? "";
  const [searchParams, setSearchParams] = useSearchParams();
  const days = readNumber(searchParams, "days", ROI_DEFAULTS.days, 1, 365);
  const minutesPerTask = readNumber(searchParams, "minutes", ROI_DEFAULTS.minutesPerTask, 1, 10_000);
  const hourlyRateCents = Math.round(readNumber(searchParams, "rate", ROI_DEFAULTS.hourlyRateCents / 100, 0, 100_000) * 100);
  const [rateDraft, setRateDraft] = useState(String(hourlyRateCents / 100));
  const [minutesDraft, setMinutesDraft] = useState(String(minutesPerTask));

  const query = useQuery({
    queryKey: queryKeys.roi(companyId, days, minutesPerTask, hourlyRateCents),
    queryFn: () => costsApi.roi(companyId, { days, minutesPerTask, hourlyRateCents }),
    enabled: Boolean(selectedCompanyId),
  });

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Return on investment</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          What your agents delivered, what they cost, and what the same work would cost done by people.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-2">
          <Label htmlFor="roi-period">Period</Label>
          <NativeSelect id="roi-period" value={String(days)} onChange={(event) => update("days", event.target.value)}>
            {PERIODS.map((period) => <option key={period.days} value={period.days}>{period.label}</option>)}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="roi-minutes">Minutes a person spends per task</Label>
          <Input id="roi-minutes" type="number" min={1} inputMode="numeric" className="w-40" value={minutesDraft}
            onChange={(event) => setMinutesDraft(event.target.value)}
            onBlur={() => update("minutes", minutesDraft)} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="roi-rate">Loaded hourly cost (USD)</Label>
          <Input id="roi-rate" type="number" min={0} inputMode="decimal" className="w-40" value={rateDraft}
            onChange={(event) => setRateDraft(event.target.value)}
            onBlur={() => update("rate", rateDraft)} />
        </div>
      </div>

      <QueryView query={query} action="load the ROI report">
        {(roi) => <RoiReport roi={roi} />}
      </QueryView>
    </div>
  );
}
