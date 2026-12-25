import { inService, frozenClock } from "../lib/service";
import { Router, type IRouter } from "express";
import { gt, and, asc, eq, sql } from "drizzle-orm";
import {
  db,
  linesTable,
  usersTable,
  vehiclesTable,
  type User,
} from "@workspace/db";
import {
  GetSessionResponse,
  ListVehiclesResponse,
  LoginBody,
  LoginResponse,
} from "@workspace/api-zod";
import { releaseStaleDrivers, releaseVehicleOf } from "../lib/drivers";
import { clearSession, getSessionUser, setSession } from "../lib/session";

const router: IRouter = Router();

class VehicleUnavailable extends Error {}

async function toSessionUser(user: User) {
  let vehicleId: number | null = null;
  if (user.role === "driver") {
    const [vehicle] = await db
      .select({ id: vehiclesTable.id })
      .from(vehiclesTable)
      .where(eq(vehiclesTable.driverUserId, user.id));
    vehicleId = vehicle?.id ?? null;
  }
  return { id: user.id, name: user.name, role: user.role, vehicleId };
}

router.get("/auth/session", async (req, res): Promise<void> => {
  await releaseStaleDrivers();
  const user = await getSessionUser(req);
  res.json(
    GetSessionResponse.parse({ user: user ? await toSessionUser(user) : null }),
  );
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  const name = parsed.success ? parsed.data.name.trim() : "";
  if (!parsed.success || !name) {
    res.status(400).json({ error: "اكتب اسمك واختر دورك" });
    return;
  }
  const { role, vehicleId } = parsed.data;
  if (role === "driver" && vehicleId == null) {
    res.status(400).json({ error: "اختر مركبتك" });
    return;
  }

  await releaseStaleDrivers();
  const previous = await getSessionUser(req);

  let user: User;
  try {
    user = await db.transaction(async (tx) => {
      // Same trimmed name + role is the same account; the lock stops two
      // simultaneous logins from creating it twice.
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${`${role}:${name}`}))`,
      );
      let [account] = await tx
        .select()
        .from(usersTable)
        .where(and(eq(usersTable.name, name), eq(usersTable.role, role)))
        .orderBy(asc(usersTable.id))
        .limit(1);
      if (!account) {
        [account] = await tx
          .insert(usersTable)
          .values({ name, role })
          .returning();
      }

      if (role === "driver") {
        const [vehicle] = await tx
          .select()
          .from(vehiclesTable)
          .where(eq(vehiclesTable.id, vehicleId!))
          .for("update");
        if (
          !vehicle ||
          !inService(vehicle) ||
          (vehicle.driverUserId !== null &&
            vehicle.driverUserId !== account!.id)
        ) {
          throw new VehicleUnavailable();
        }
        // A driver holds one vehicle at a time.
        await tx
          .update(vehiclesTable)
          .set({ driverUserId: null, driverLastSeenAt: null })
          .where(eq(vehiclesTable.driverUserId, account!.id));
        await tx
          .update(vehiclesTable)
          .set({
            driverUserId: account!.id,
            driverLastSeenAt: sql`now()`,
            stateRemainingMs: sql`case when state_remaining_ms < 0 then -2 else state_remaining_ms end`,
          })
          .where(eq(vehiclesTable.id, vehicle.id));
      }
      return account!;
    });
  } catch (err) {
    if (err instanceof VehicleUnavailable) {
      res.status(409).json({ error: "هذه المركبة غير متاحة، اختر مركبة أخرى" });
      return;
    }
    throw err;
  }

  // Switching accounts in the same browser frees the old driver's vehicle.
  if (previous && previous.id !== user.id) await releaseVehicleOf(previous.id);

  setSession(res, user.id);
  res.json(LoginResponse.parse({ user: await toSessionUser(user) }));
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const user = await getSessionUser(req);
  if (user) await releaseVehicleOf(user.id);
  clearSession(res);
  res.sendStatus(204);
});

router.get("/vehicles", async (req, res): Promise<void> => {
  await releaseStaleDrivers();
  // A driver can take back their own vehicle, so it is not "taken" for that name.
  const name = typeof req.query.name === "string" ? req.query.name.trim() : "";
  const rows = await db
    .select({
      id: vehiclesTable.id,
      code: vehiclesTable.code,
      lineName: linesTable.name,
      driverId: vehiclesTable.driverUserId,
      driverName: usersTable.name,
    })
    .from(vehiclesTable)
    .innerJoin(linesTable, eq(vehiclesTable.lineId, linesTable.id))
    .leftJoin(usersTable, eq(vehiclesTable.driverUserId, usersTable.id))
    .where(gt(vehiclesTable.stateRemainingMs, frozenClock))
    .orderBy(asc(vehiclesTable.id));
  res.json(
    ListVehiclesResponse.parse(
      rows.map((v) => ({
        id: v.id,
        code: v.code,
        lineName: v.lineName,
        taken: v.driverId !== null && v.driverName !== name,
      })),
    ),
  );
});

export default router;
