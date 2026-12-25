import { manage, inService } from "./service";
import { eq, asc } from "drizzle-orm";
import {
  type SimSettings,
  simSettingsTable as S,
  vehiclesTable as V,
  reservationsTable as R,
  linesTable as L,
} from "@workspace/db";
import type { ActionInput } from "@workspace/api-zod";
import { type Tx, check, active, generate, notify } from "./bookings";
import type { loadLines } from "./live";
export async function adminAction(
  tx: Tx,
  s: SimSettings,
  lines: Awaited<ReturnType<typeof loadLines>>,
  d: ActionInput,
) {
  if (d.action === "settings") {
    check(d.speed === undefined || [1, 2, 5].includes(d.speed));
    check(
      d.source === undefined || d.source === "virtual" || d.source === "real",
    );
    if (d.source === "virtual" && s.locationSource === "real") {
      await tx
        .update(V)
        .set({ stateRemainingMs: -2 })
        .where(eq(V.stateRemainingMs, -1));
    }
    await tx
      .update(S)
      .set({
        running: d.running ?? s.running,
        speed: d.speed ?? s.speed,
        locationSource: d.source ?? s.locationSource,
      })
      .where(eq(S.id, 1));
    return "تم تحديث الإعدادات";
  }
  if (d.action === "fare") {
    const [v] = await tx
      .select()
      .from(V)
      .where(eq(V.id, d.vehicleId ?? 0));
    check(v && d.amount != null && d.amount >= 0 && d.amount < 2147483648);
    await tx.update(L).set({ fareSyp: d.amount }).where(eq(L.id, v.lineId));
    return "تم حفظ التعرفة";
  }
  if (!["reset", "batch"].includes(d.action))
    return manage(tx, d, s, (id) => lines.find((l) => l.id === id)!.stops);
  const fleet = await tx.select().from(V).orderBy(asc(V.id)).for("update");
  const route = (id: number) => lines.find((l) => l.id === id)!.stops;
  if (d.action === "batch") {
    let count = 0;
    for (let i = 0; i < 10; i++) {
      const before = count;
      for (const v of fleet) {
        if (!inService(v)) continue;
        if (await generate(tx, v, route(v.lineId), s)) count++;
        if (count === 10) break;
      }
      if (count === before || count === 10) break;
    }
    for (const v of fleet)
      if (inService(v)) await notify(tx, v, route(v.lineId), s);
    return `تم توليد ${count} من 10 حجوزات ضمن المقاعد المتاحة`;
  }
  check(d.action === "reset");
  await tx
    .update(R)
    .set({ status: "cancelled", resolvedAt: new Date() })
    .where(active);
  for (const [i, v] of fleet.entries()) {
    if (!inService(v)) continue;
    const stops = route(v.lineId),
      start = stops[i % 2 ? stops.length - 1 : 0]!;
    await tx
      .update(V)
      .set({
        direction: i % 2 ? "backward" : "forward",
        currentStopSeq: start.seq,
        lat: start.lat,
        lng: start.lng,
        progress: 0,
        state: "dwelling",
        stateRemainingMs: s.dwellSeconds * 1000,
        occupied: Math.min(v.capacity, [6, 10, 4, 12][i] ?? 0),
      })
      .where(eq(V.id, v.id));
  }
  await tx
    .update(S)
    .set({ running: true, speed: 1, locationSource: "virtual" })
    .where(eq(S.id, 1));
  return "تمت إعادة الضبط";
}
