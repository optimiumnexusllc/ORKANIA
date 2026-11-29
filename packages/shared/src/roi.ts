import { z } from "zod";

/**
 * Return on investment of a company's agents over a period. Agent spend and
 * task counts are measured; the human-equivalent cost is an estimate from the
 * two assumptions below, which the caller states explicitly.
 */
export const ROI_DEFAULTS = {
  days: 30,
  minutesPerTask: 30,
  hourlyRateCents: 5000,
} as const;

export const roiQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).default(ROI_DEFAULTS.days),
  minutesPerTask: z.coerce.number().min(1).max(10_000).default(ROI_DEFAULTS.minutesPerTask),
  hourlyRateCents: z.coerce.number().int().min(0).max(10_000_000).default(ROI_DEFAULTS.hourlyRateCents),
});
export type RoiQuery = z.output<typeof roiQuerySchema>;

export interface RoiSummary {
  companyId: string;
  from: string;
  to: string;
  assumptions: { minutesPerTask: number; hourlyRateCents: number };
  /** Tasks assigned to an agent and completed in the period. */
  tasksCompleted: number;
  /** Agent and AI spend recorded in the period. */
  aiSpendCents: number;
  /** False while some usage is unpriced or still being accounted. */
  pricingComplete: boolean;
  costPerTaskCents: number | null;
  hoursSaved: number;
  humanEquivalentCostCents: number;
  estimatedSavingsCents: number;
  /** Human cost avoided per unit of AI spend; null when there is no spend. */
  returnMultiple: number | null;
  approvals: { approved: number; rejected: number; revisionRequested: number; rejectionRate: number | null };
}

/** Pure arithmetic, shared by the server and tests. */
export function computeRoi(input: {
  tasksCompleted: number;
  aiSpendCents: number;
  minutesPerTask: number;
  hourlyRateCents: number;
}) {
  const hoursSaved = (input.tasksCompleted * input.minutesPerTask) / 60;
  const humanEquivalentCostCents = Math.round(hoursSaved * input.hourlyRateCents);
  return {
    hoursSaved: Math.round(hoursSaved * 10) / 10,
    humanEquivalentCostCents,
    estimatedSavingsCents: humanEquivalentCostCents - Math.round(input.aiSpendCents),
    costPerTaskCents: input.tasksCompleted > 0 ? Math.round(input.aiSpendCents / input.tasksCompleted) : null,
    returnMultiple: input.aiSpendCents > 0 ? Math.round((humanEquivalentCostCents / input.aiSpendCents) * 10) / 10 : null,
  };
}
