import { and, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import type { Db } from "@paperclipai/db";
import { approvals, issues } from "@paperclipai/db";
import { computeRoi, type RoiQuery, type RoiSummary } from "@paperclipai/shared";
import { costService } from "./costs.js";

export function roiService(db: Db) {
  const costs = costService(db);

  return {
    async get(companyId: string, query: RoiQuery, now = new Date()): Promise<RoiSummary> {
      const to = now;
      const from = new Date(now.getTime() - query.days * 24 * 60 * 60 * 1000);

      // Spend reuses the cost module so pricing completeness means the same thing everywhere.
      const spend = await costs.summary(companyId, { from, to });

      const [taskRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(issues)
        .where(and(
          eq(issues.companyId, companyId),
          eq(issues.status, "done"),
          isNotNull(issues.assigneeAgentId),
          gte(issues.completedAt, from),
          lte(issues.completedAt, to),
        ));

      const approvalRows = await db
        .select({ status: approvals.status, count: sql<number>`count(*)::int` })
        .from(approvals)
        .where(and(eq(approvals.companyId, companyId), gte(approvals.decidedAt, from), lte(approvals.decidedAt, to)))
        .groupBy(approvals.status);
      const countOf = (status: string) => approvalRows.find((row) => row.status === status)?.count ?? 0;
      const approved = countOf("approved");
      const rejected = countOf("rejected");
      const revisionRequested = countOf("revision_requested");
      const decided = approved + rejected + revisionRequested;

      const tasksCompleted = taskRow?.count ?? 0;
      return {
        companyId,
        from: from.toISOString(),
        to: to.toISOString(),
        assumptions: { minutesPerTask: query.minutesPerTask, hourlyRateCents: query.hourlyRateCents },
        tasksCompleted,
        aiSpendCents: spend.spendCents,
        pricingComplete: spend.pricingComplete,
        ...computeRoi({
          tasksCompleted,
          aiSpendCents: spend.spendCents,
          minutesPerTask: query.minutesPerTask,
          hourlyRateCents: query.hourlyRateCents,
        }),
        approvals: {
          approved,
          rejected,
          revisionRequested,
          rejectionRate: decided > 0 ? Math.round(((rejected + revisionRequested) / decided) * 1000) / 10 : null,
        },
      };
    },
  };
}
