import { and, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db, vehiclesTable } from "@workspace/db";

/** A vehicle is freed after this long without a driver heartbeat. */
export const DRIVER_TIMEOUT = sql`now() - interval '5 minutes'`;

export async function releaseStaleDrivers(): Promise<void> {
  await db
    .update(vehiclesTable)
    .set({ driverUserId: null, driverLastSeenAt: null })
    .where(
      and(
        isNotNull(vehiclesTable.driverUserId),
        or(isNull(vehiclesTable.driverLastSeenAt), lt(vehiclesTable.driverLastSeenAt, DRIVER_TIMEOUT)),
      ),
    );
}

export async function releaseVehicleOf(userId: number): Promise<void> {
  await db
    .update(vehiclesTable)
    .set({ driverUserId: null, driverLastSeenAt: null })
    .where(eq(vehiclesTable.driverUserId, userId));
}
