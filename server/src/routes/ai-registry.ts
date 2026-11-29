import { Router, type Request } from "express";
import type { Db } from "@paperclipai/db";
import { aiGovernanceClassificationSchema, type PermissionKey } from "@paperclipai/shared";
import { validate } from "../middleware/validate.js";
import { accessService } from "../services/index.js";
import { aiRegistryService, aiRegistryToCsv } from "../services/ai-registry.js";
import { logActivity } from "../services/activity-log.js";
import { forbidden } from "../errors.js";
import { assertBoard, assertCompanyAccess } from "./authz.js";

/**
 * AI system registry. Board users only: classification is a human
 * accountability decision, so agents can neither read nor change it here.
 */
export function aiRegistryRoutes(db: Db) {
  const router = Router();
  const access = accessService(db);
  const registry = aiRegistryService(db);

  async function assertBoardPermission(req: Request, companyId: string, permission: PermissionKey) {
    assertBoard(req);
    assertCompanyAccess(req, companyId);
    if (req.actor.source === "local_implicit" || req.actor.isInstanceAdmin) return;
    if (req.actor.userId && (await access.canUser(companyId, req.actor.userId, permission))) return;
    throw forbidden(`Missing permission: ${permission}`);
  }

  function boardUserId(req: Request) {
    return req.actor.type === "board" ? req.actor.userId ?? null : null;
  }

  router.get("/companies/:companyId/ai-registry", async (req, res) => {
    const companyId = req.params.companyId as string;
    await assertBoardPermission(req, companyId, "agents:read");
    res.json(await registry.get(companyId));
  });

  router.get("/companies/:companyId/ai-registry.csv", async (req, res) => {
    const companyId = req.params.companyId as string;
    await assertBoardPermission(req, companyId, "agents:read");
    const result = await registry.get(companyId);
    const userId = boardUserId(req);
    await logActivity(db, {
      companyId,
      actorType: userId ? "user" : "system",
      actorId: userId ?? "local-board",
      action: "ai_registry.exported",
      entityType: "company",
      entityId: companyId,
      details: { format: "csv", rowCount: result.entries.length },
    });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="ai-registry-${companyId}.csv"`);
    res.send(aiRegistryToCsv(result));
  });

  router.put(
    "/companies/:companyId/ai-registry/agents/:agentId",
    validate(aiGovernanceClassificationSchema),
    async (req, res) => {
      const companyId = req.params.companyId as string;
      const agentId = req.params.agentId as string;
      await assertBoardPermission(req, companyId, "agents:configure");
      const userId = boardUserId(req);
      const { previous, record } = await registry.classify({
        companyId,
        agentId,
        classification: req.body,
        reviewedByUserId: userId,
      });
      await logActivity(db, {
        companyId,
        actorType: userId ? "user" : "system",
        actorId: userId ?? "local-board",
        action: "agent.ai_governance_classified",
        entityType: "agent",
        entityId: agentId,
        details: {
          previousRiskLevel: previous?.riskLevel ?? "unclassified",
          riskLevel: record.riskLevel,
          annexIIIArea: record.annexIIIArea,
        },
      });
      res.json(record);
    },
  );

  return router;
}
