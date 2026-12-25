import { and, eq, gt } from "drizzle-orm";
import {
  usersTable as U,
  vehiclesTable as V,
  reservationsTable as R,
  type Vehicle,
  type SimSettings,
  type Stop,
} from "@workspace/db";
import type { ActionInput } from "@workspace/api-zod";
import { active, check, type Tx } from "./bookings";
import { fromLastStop } from "./tracking";

// The motion clock already reserves -1/-2 for GPS. Freeze simulated time
// reversibly below those states without changing the database schema.
export const frozenClock = -3;
export const inService = (v: Vehicle) => v.stateRemainingMs > frozenClock;
export async function manage(
  tx: Tx,
  d: ActionInput,
  s: SimSettings,
  route: (id: number) => Stop[],
) {
  if (d.action === "unban") {
    const changed = await tx
      .update(U)
      .set({ bannedUntil: null, noShowCount: 0 })
      .where(
        and(
          eq(U.id, d.id ?? 0),
          eq(U.role, "passenger"),
          gt(U.bannedUntil, new Date()),
        ),
      )
      .returning({ id: U.id });
    check(changed.length, "الراكب غير موقوف");
    return "تم رفع الإيقاف";
  }
  const [v] = await tx
    .select()
    .from(V)
    .where(eq(V.id, d.vehicleId ?? 0))
    .for("update");
  check(v, "المركبة غير متاحة");
  if (d.action === "restore") {
    check(!inService(v), "المركبة في الخدمة");
    await tx
      .update(V)
      .set({ stateRemainingMs: frozenClock - v.stateRemainingMs })
      .where(eq(V.id, v.id));
    return "تمت إعادة المركبة للخدمة";
  }
  check(inService(v), "المركبة خارج الخدمة");
  if (d.action === "release") {
    check(v.driverUserId, "لا يوجد سائق");
    await tx
      .update(V)
      .set({
        driverUserId: null,
        driverLastSeenAt: null,
        ...(v.stateRemainingMs < 0 ? fromLastStop(v, route(v.lineId), s) : {}),
      })
      .where(eq(V.id, v.id));
    return "تم فك ارتباط السائق";
  }
  check(d.action === "withdraw" || d.action === "adminCancel");
  const cancelled = await tx
    .update(R)
    .set({ status: "cancelled", resolvedAt: new Date() })
    .where(
      and(
        active,
        eq(R.vehicleId, v.id),
        d.action === "adminCancel" ? eq(R.id, d.id ?? 0) : undefined,
      ),
    )
    .returning({ id: R.id });
  if (d.action === "adminCancel") {
    check(cancelled.length, "الحجز لم يعد نشطاً");
    return "تم إلغاء الحجز وتحرير المقاعد";
  }
  const clock =
    v.stateRemainingMs < 0
      ? fromLastStop(v, route(v.lineId), s).stateRemainingMs
      : v.stateRemainingMs;
  await tx
    .update(V)
    .set({
      driverUserId: null,
      driverLastSeenAt: null,
      stateRemainingMs: frozenClock - clock,
    })
    .where(eq(V.id, v.id));
  return `تم إخراج المركبة من الخدمة وإلغاء ${cancelled.length} حجز`;
}
