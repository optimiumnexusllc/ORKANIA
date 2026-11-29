import type { Db } from "@paperclipai/db";
import { logger } from "../middleware/logger.js";
import { billingService } from "../services/billing.js";
import type { BillingConfig } from "./config.js";

/**
 * Periodic billing upkeep: give new companies their trial row, then report
 * resold AI usage to Stripe. One tick at a time; a failed tick is logged and
 * retried on the next interval (meter event identifiers keep retries safe).
 */
export function startBillingLoop(db: Db, config: BillingConfig) {
  const billing = billingService(db, config);
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await billing.ensureRows();
      await billing.reportUsage();
    } catch (error) {
      logger.warn({ err: error }, "Billing upkeep failed; will retry on the next interval");
    } finally {
      running = false;
    }
  };
  // New companies should not wait a full usage interval for their trial row.
  const ensureTimer = setInterval(() => void billing.ensureRows().catch((error) => logger.warn({ err: error }, "Billing trial rows not created; will retry")), 60_000);
  const usageTimer = setInterval(() => void tick(), config.usageIntervalMinutes * 60_000);
  ensureTimer.unref();
  usageTimer.unref();
  void tick();
  return () => {
    clearInterval(ensureTimer);
    clearInterval(usageTimer);
  };
}
