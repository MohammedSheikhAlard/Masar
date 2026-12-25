import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  reservationsTable as R,
  type Vehicle,
  type SimSettings,
  type Stop,
} from "@workspace/db";
import { upcomingArrivals, headingFrom } from "./movement";
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export const active = inArray(R.status, ["reserved", "confirmed"]);
export const pending = (tx: Tx, id: number) =>
  tx
    .select()
    .from(R)
    .where(and(active, eq(R.vehicleId, id)));
export function approaching(v: Vehicle, stops: Stop[], s: SimSettings) {
  const dir = headingFrom(v.currentStopSeq, v.direction, stops.length);
  return upcomingArrivals(v, stops, s.dwellSeconds * 1000, s.speed).filter(
    (a) =>
      dir === "forward" ? a.seq > v.currentStopSeq : a.seq < v.currentStopSeq,
  );
}
export class Conflict extends Error {}
export function check(ok: unknown, message = "طلب غير صالح"): asserts ok {
  if (!ok) throw new Conflict(message);
}
import { randomInt } from "node:crypto";
export const notification = () => ({
  boardingCode: String(randomInt(1000, 10000)),
  notifiedAt: new Date(),
});
export async function notify(
  tx: Tx,
  v: Vehicle,
  stops: Stop[],
  s: SimSettings,
) {
  const near = approaching(v, stops, s).filter(
    (a) => a.stopsAway <= s.notifyStopsAhead,
  );
  for (const r of await pending(tx, v.id))
    if (
      !r.notifiedAt &&
      near.some((a) => a.stopId === r.stopId && a.direction === r.direction)
    ) {
      if (
        r.isVirtual &&
        Math.random() < VIRTUAL_OUTCOMES.cancelledBeforeArrival
      ) {
        await resolveBooking(tx, r, "cancelled", s);
        continue;
      }
      const confirmed = r.isVirtual && Math.random() < 0.7;
      await tx
        .update(R)
        .set({
          ...notification(),
          ...(confirmed
            ? {
                status: "confirmed" as const,
                confirmedAt: new Date(),
                locationVerified: true,
              }
            : {}),
        })
        .where(eq(R.id, r.id));
    }
}
export function distance(lat: number, lng: number, stop: Stop) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat - stop.lat) * rad) / 2) ** 2 +
    Math.cos(lat * rad) *
      Math.cos(stop.lat * rad) *
      Math.sin(((lng - stop.lng) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, a)));
}
import { type Reservation, usersTable as U } from "@workspace/db";
// Callers lock the vehicle first, then resolve only still-active reservations.
export async function resolveBooking(
  tx: Tx,
  r: Reservation,
  status: "boarded" | "no_show" | "cancelled",
  s: SimSettings,
) {
  const changed = await tx
    .update(R)
    .set({ status, resolvedAt: new Date() })
    .where(and(eq(R.id, r.id), active))
    .returning({ id: R.id });
  check(changed.length, "تم حسم الحجز مسبقاً");
  if (status === "no_show" && !r.isVirtual && r.userId) {
    const [u] = await tx
      .select()
      .from(U)
      .where(eq(U.id, r.userId))
      .for("update");
    check(u);
    const count = u.noShowCount + 1;
    await tx
      .update(U)
      .set(
        count >= s.noShowLimit
          ? {
              noShowCount: 0,
              bannedUntil: new Date(Date.now() + s.banHours * 3600000),
            }
          : { noShowCount: count },
      )
      .where(eq(U.id, u.id));
  }
  return status === "boarded" ? r.seats : 0;
}
export async function handleStop(
  tx: Tx,
  v: Vehicle,
  stops: Stop[],
  settings: SimSettings,
  arrival: boolean,
) {
  const stop = stops[v.currentStopSeq - 1]!;
  const direction = headingFrom(stop.seq, v.direction, stops.length);
  let added = 0;
  for (const r of await pending(tx, v.id)) {
    if (r.stopId !== stop.id || r.direction !== direction) continue;
    if (r.isVirtual) {
      // Cancellations are sampled once at notification; normalize the two remaining shares.
      const board =
        Math.random() <
        VIRTUAL_OUTCOMES.boarded /
          (VIRTUAL_OUTCOMES.boarded + VIRTUAL_OUTCOMES.noShow);
      added += await resolveBooking(
        tx,
        r,
        board ? "boarded" : "no_show",
        settings,
      );
      continue;
    }
    if (arrival && v.driverUserId !== null) continue;
    added += await resolveBooking(
      tx,
      r,
      arrival && r.status === "confirmed" ? "boarded" : "no_show",
      settings,
    );
  }
  return added;
}
/** Fixed outcome shares for virtual reservations (used from the booking stage). */
export const VIRTUAL_OUTCOMES = {
  boarded: 0.65,
  noShow: 0.2,
  cancelledBeforeArrival: 0.15,
} as const;

export async function generate(
  tx: Tx,
  v: Vehicle,
  stops: Stop[],
  s: SimSettings,
) {
  const candidates = approaching(v, stops, s);
  const dest = candidates[Math.floor(Math.random() * candidates.length)];
  const held = (await pending(tx, v.id)).reduce((sum, r) => sum + r.seats, 0);
  if (!dest || v.occupied + held >= v.capacity) return false;
  await tx
    .insert(R)
    .values({
      vehicleId: v.id,
      isVirtual: true,
      virtualName: `راكب #${randomInt(100, 1000)}`,
      stopId: dest.stopId,
      direction: dest.direction,
      seats: 1,
    });
  return true;
}
