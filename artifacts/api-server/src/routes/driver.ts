import { Router, type IRouter } from "express";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, vehiclesTable } from "@workspace/db";
import { DRIVER_TIMEOUT } from "../lib/drivers";
import { requireRole } from "../lib/session";

const router: IRouter = Router();

router.post("/driver/heartbeat", requireRole("driver"), async (_req, res): Promise<void> => {
  // An expired claim is never revived; the driver has to pick a vehicle again.
  const renewed = await db
    .update(vehiclesTable)
    .set({ driverLastSeenAt: sql`now()`, updatedAt: sql`case when state_remaining_ms < 0 then updated_at else now() end` })
    .where(
      and(
        eq(vehiclesTable.driverUserId, res.locals.user.id),
        gte(vehiclesTable.driverLastSeenAt, DRIVER_TIMEOUT),
      ),
    )
    .returning({ id: vehiclesTable.id });
  if (renewed.length === 0) {
    res.status(409).json({ error: "انتهى حجز المركبة، اختر مركبة من جديد" });
    return;
  }
  res.sendStatus(204);
});

export default router;
