import { inService } from "../lib/service";
import { tracking, gpsArrivals, fromLastStop } from "../lib/tracking";
import { Router, type IRouter } from "express";
import { or, gt, asc, eq, desc, and, gte, sql } from "drizzle-orm";
import { active } from "../lib/bookings";
import {
  reservationsTable as R,
  usersTable as U,
  fareReportsTable as F,
  db,
  simSettingsTable,
  vehiclesTable,
} from "@workspace/db";
import { GetLiveStateResponse, ListLinesResponse } from "@workspace/api-zod";
import { heldByVehicle, loadLines } from "../lib/live";
import { headingFrom, upcomingArrivals } from "../lib/movement";
import { getSessionUser } from "../lib/session";

const router: IRouter = Router();

router.get("/lines", async (req, res): Promise<void> => {
  const user = await getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
    return;
  }
  res.json(ListLinesResponse.parse(await loadLines()));
});

router.get("/live", async (req, res): Promise<void> => {
  const user = await getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
    return;
  }

  // One snapshot, so positions and seat counts belong to the same tick.
  const state = await db.transaction(
    async (tx) => {
      const [settings] = await tx
        .select()
        .from(simSettingsTable)
        .where(eq(simSettingsTable.id, 1));
      const lines = await loadLines(tx);
      const vehicles = await tx
        .select()
        .from(vehiclesTable)
        .orderBy(asc(vehiclesTable.id));
      const held = await heldByVehicle(tx);
      const own = vehicles.find((v) => v.driverUserId === user.id);
      const admin = user.role === "admin";
      const dayStart = Number(
        (
          await tx
            .select({
              value: sql`extract(epoch from date_trunc('day',now(),'Asia/Damascus')) * 1000`,
            })
            .from(simSettingsTable)
        )[0]!.value,
      );
      const people = admin
        ? await tx
            .select({
              id: U.id,
              name: U.name,
              until: U.bannedUntil,
              role: U.role,
            })
            .from(U)
            .where(or(eq(U.role, "driver"), gt(U.bannedUntil, new Date())))
        : [];
      const suspended = await Promise.all(
        people
          .filter((u) => u.role === "passenger" && u.until)
          .map(async (u) => {
            const [last] = await tx
              .select({ vehicle: R.vehicleId })
              .from(R)
              .where(and(eq(R.userId, u.id), eq(R.status, "no_show")))
              .orderBy(desc(R.resolvedAt))
              .limit(1);
            return {
              id: u.id,
              name: u.name,
              until: u.until!.getTime(),
              lineId: vehicles.find((v) => v.id === last?.vehicle)?.lineId ?? 0,
            };
          }),
      );
      const filter =
        user.role === "passenger"
          ? eq(R.userId, user.id)
          : user.role === "driver"
            ? and(active, eq(R.vehicleId, own?.id ?? 0))
            : or(active, gte(R.createdAt, new Date(dayStart)));
      const records = await tx
        .select({ r: R, name: U.name })
        .from(R)
        .leftJoin(U, eq(R.userId, U.id))
        .where(filter)
        .orderBy(desc(R.id))
        .limit(user.role === "passenger" ? 1 : 2147483647);
      const bookings = records.map(({ r, name }) => ({
        id: r.id,
        name: name ?? r.virtualName ?? "راكب افتراضي",
        virtual: r.isVirtual,
        vehicleId: r.vehicleId,
        stopId: r.stopId,
        seats: r.seats,
        status: r.status,
        code: user.role === "admin" ? "" : (r.boardingCode ?? ""),
        verified: !!r.locationVerified,
        distance: r.distanceM ?? -1,
        created: r.createdAt.getTime(),
        resolved: r.resolvedAt?.getTime() ?? 0,
        direction: r.direction,
        confirmed: !!r.confirmedAt,
      }));
      const reports =
        user.role === "admin"
          ? await tx
              .select({
                lineId: F.lineId,
                vehicleId: F.vehicleId,
                amount: F.paidFare,
                note: F.note,
              })
              .from(F)
              .orderBy(desc(F.id))
          : [];
      return {
        dayStart,
        people,
        suspended,
        bookings,
        reports,
        settings: settings!,
        lines,
        vehicles,
        held,
      };
    },
    { isolationLevel: "repeatable read" },
  );

  const { settings, lines, held } = state;
  res.json(
    GetLiveStateResponse.parse({
      dayStart: state.dayStart,
      suspended: state.suspended,
      running: settings.running,
      bookings: state.bookings,
      reports: state.reports.map((r) => ({
        ...r,
        note: r.note ?? "",
        vehicleId: r.vehicleId ?? 0,
      })),
      source: settings.locationSource,
      banned: user.bannedUntil?.getTime() ?? 0,
      speed: settings.speed,
      vehicles: state.vehicles
        .filter((v) => user.role === "admin" || inService(v))
        .map((vehicle) => {
          let v = vehicle;
          const stops = lines.find((line) => line.id === v.lineId)!.stops;
          const gps = tracking(v, settings);
          if (inService(v) && !gps && v.stateRemainingMs < 0)
            v = { ...v, ...fromLastStop(v, stops, settings) };
          const upcoming = gps
            ? gpsArrivals(v, stops)
            : upcomingArrivals(
                inService(v) ? v : { ...v, stateRemainingMs: 0 },
                stops,
                settings.dwellSeconds * 1000,
                settings.speed,
              );
          const direction = headingFrom(
            v.currentStopSeq,
            v.direction,
            stops.length,
          );
          const vehicleHeld = held.get(v.id) ?? 0;
          return {
            id: v.id,
            code: v.code,
            inService: inService(v),
            driverName: state.people.find((u) => u.id === v.driverUserId)?.name,
            tracking: gps,
            remaining: !inService(v)
              ? 0
              : gps
                ? (upcoming[0]?.etaSeconds ?? 0)
                : Math.ceil(v.stateRemainingMs / settings.speed / 1000),
            driven: v.driverUserId !== null,
            lineId: v.lineId,
            direction,
            state: v.state,
            lat: v.lat,
            lng: v.lng,
            capacity: v.capacity,
            occupied: v.occupied,
            held: vehicleHeld,
            free: Math.max(0, v.capacity - v.occupied - vehicleHeld),
            currentStopSeq: v.currentStopSeq,
            upcoming,
          };
        }),
    }),
  );
});

export default router;
