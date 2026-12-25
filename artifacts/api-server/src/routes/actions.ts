import { inService } from "../lib/service";
import { applyMotion } from "../lib/simulation";
import { gpsMotion } from "../lib/tracking";
import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import {
  db,
  vehiclesTable as V,
  usersTable as U,
  reservationsTable as R,
  simSettingsTable as S,
  fareReportsTable as F,
} from "@workspace/db";
import { PerformActionBody, PerformActionResponse } from "@workspace/api-zod";
import { getSessionUser } from "../lib/session";
import { adminAction } from "../lib/admin";
import {
  resolveBooking,
  notification,
  distance,
  active,
  approaching,
  check,
  Conflict,
  pending,
} from "../lib/bookings";
import { loadLines } from "../lib/live";
const router: IRouter = Router();
router.post("/action", async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "سجّل الدخول" });
    return;
  }
  const parsed = PerformActionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "طلب غير صالح" });
    return;
  }
  const d = parsed.data,
    a = d.action;
  try {
    const message = await db.transaction(async (tx) => {
      const [s] = await tx
        .select()
        .from(S)
        .for(user.role === "admin" ? "update" : "share");
      check(s);
      const lines = await loadLines(tx);
      if (user.role === "admin") return adminAction(tx, s, lines, d);
      const [v] = await tx
        .select()
        .from(V)
        .where(eq(V.id, d.vehicleId ?? 0))
        .for("update");
      check(v && inService(v), "المركبة غير متاحة");
      const stops = lines.find((l) => l.id === v.lineId)!.stops;
      const rows = await pending(tx, v.id),
        free = v.capacity - v.occupied - rows.reduce((n, r) => n + r.seats, 0);
      const r = rows.find((x) => x.id === d.id);
      if (user.role === "driver") {
        check(
          v.driverUserId === user.id &&
            v.driverLastSeenAt &&
            v.driverLastSeenAt.getTime() > Date.now() - 300000,
          "انتهى حجز المركبة",
        );
        if (a === "position") {
          check(
            s.locationSource === "real" &&
              d.lat != null &&
              d.lng != null &&
              Math.abs(d.lat) <= 90 &&
              Math.abs(d.lng) <= 180,
            "الموقع غير متاح",
          );
          await applyMotion(
            tx,
            v,
            gpsMotion(v, stops, d.lat, d.lng),
            stops,
            s,
            rows.reduce((sum, r) => sum + r.seats, 0),
          );
          return "";
        }
        let occupied = v.occupied;
        if (a === "plus") {
          check(free > 0, "لا مقاعد فارغة. المقاعد المحجوزة محمية لأصحابها.");
          occupied++;
        } else if (a === "minus") {
          check(occupied > 0, "لا يوجد ركاب");
          occupied--;
        } else {
          check(a === "board" || a === "miss");
          check(
            r &&
              !r.isVirtual &&
              v.state === "dwelling" &&
              stops[v.currentStopSeq - 1]?.id === r.stopId,
            "الحجز ليس في الموقف الحالي",
          );
          occupied += await resolveBooking(
            tx,
            r,
            a === "board" ? "boarded" : "no_show",
            s,
          );
        }
        await tx
          .update(V)
          .set({
            occupied,
            updatedAt: v.stateRemainingMs < 0 ? v.updatedAt : undefined,
          })
          .where(eq(V.id, v.id));
        return a === "board"
          ? "صعد — المقعد صار مشغولاً"
          : a === "miss"
            ? "لم يحضر — تحرر المقعد"
            : "";
      }
      check(user.role === "passenger", "غير مسموح");
      if (a === "report") {
        check(d.amount && d.amount > 0 && d.amount < 2147483648);
        await tx.insert(F).values({
          vehicleId: v.id,
          userId: user.id,
          lineId: v.lineId,
          paidFare: d.amount,
          note: d.note?.slice(0, 300),
        });
        return "تم إرسال البلاغ";
      }
      if (a === "reserve") {
        const [u] = await tx
          .select()
          .from(U)
          .where(eq(U.id, user.id))
          .for("update");
        check(u);
        check(
          !u.bannedUntil || u.bannedUntil.getTime() <= Date.now(),
          "لا يمكنك الحجز بسبب تكرار عدم الحضور",
        );
        const [other] = await tx
          .select()
          .from(R)
          .where(and(active, eq(R.userId, u.id)));
        check(!other, "لديك حجز نشط");
        const dest = approaching(v, stops, s).find(
          (x) => x.stopId === d.stopId,
        );
        check(dest, "تجاوزت المركبة الموقف");
        check(d.seats === 1 || d.seats === 2);
        check(free >= d.seats, "المقاعد الفارغة غير كافية");
        await tx.insert(R).values({
          vehicleId: v.id,
          userId: u.id,
          stopId: dest.stopId,
          direction: dest.direction,
          seats: d.seats,
          ...(dest.stopsAway <= s.notifyStopsAhead ? notification() : {}),
        });
        return "";
      }
      check(r && r.userId === user.id, "الحجز غير متاح");
      if (a === "cancel") {
        await tx
          .update(R)
          .set({ status: "cancelled", resolvedAt: new Date() })
          .where(eq(R.id, r.id));
        return "";
      }
      if (a === "confirm") {
        check(r.status === "reserved" && r.notifiedAt, "التأكيد غير متاح");
        check(s.locationSource === d.source, "تغيّر مصدر الموقع، حاول مجدداً");
        let meters: number | null = null;
        if (!d.unavailable) {
          check(
            d.lat != null &&
              Math.abs(d.lat) <= 90 &&
              d.lng != null &&
              Math.abs(d.lng) <= 180,
          );
          const dist = distance(
            d.lat,
            d.lng,
            stops.find((x) => x.id === r.stopId)!,
          );
          meters = Math.round(dist);
          const accuracy =
            s.locationSource === "real" ? Math.max(0, d.accuracy ?? 0) : 0;
          if (dist > Math.min(s.verifyMaxRadiusM, s.verifyRadiusM + accuracy)) {
            await tx.update(R).set({ distanceM: meters }).where(eq(R.id, r.id));
            return `يبدو أنك بعيد عن الموقف (حوالي ${meters} م). حجزك ما زال قائماً، أكّد عندما تصل.`;
          }
        } else check(s.locationSource === "real");
        await tx
          .update(R)
          .set({
            status: "confirmed",
            confirmedAt: new Date(),
            locationVerified: meters !== null,
            distanceM: meters,
          })
          .where(eq(R.id, r.id));
        return "";
      }
      throw new Conflict("طلب غير صالح");
    });
    res.json(PerformActionResponse.parse({ message }));
  } catch (e) {
    if (!(e instanceof Conflict)) throw e;
    res.status(409).json({ error: e.message });
  }
});
export default router;
