import { sql } from "drizzle-orm";
import { db, linesTable, pool, simSettingsTable, stopsTable, vehiclesTable } from "@workspace/db";

// Idempotent: existing rows are left untouched.
const lines = [
  { id: 1, name: "المزة ↔ البرامكة", color: "#234C3A" },
  { id: 2, name: "جرمانا ↔ باب توما", color: "#C1652F" },
];

const stops: Array<[number, number, string, number, number]> = [
  [1, 1, "المزة – الفيلات الغربية", 33.5005, 36.2437],
  [1, 2, "المزة – الجلاء", 33.5038, 36.256],
  [1, 3, "الجامعة – المزة", 33.5069, 36.2685],
  [1, 4, "ساحة الأمويين", 33.5138, 36.2765],
  [1, 5, "البرامكة", 33.5116, 36.2911],
  [2, 1, "جرمانا – الساحة", 33.4862, 36.3466],
  [2, 2, "جرمانا – المدخل", 33.493, 36.336],
  [2, 3, "الدويلعة", 33.501, 36.328],
  [2, 4, "ساحة العباسيين", 33.5197, 36.3247],
  [2, 5, "باب توما", 33.5132, 36.3157],
];

const vehicles = [
  { code: "سرفيس 1", lineId: 1, direction: "forward" as const, currentStopSeq: 1, occupied: 6 },
  { code: "سرفيس 2", lineId: 1, direction: "backward" as const, currentStopSeq: 5, occupied: 10 },
  { code: "سرفيس 3", lineId: 2, direction: "forward" as const, currentStopSeq: 1, occupied: 4 },
  { code: "سرفيس 4", lineId: 2, direction: "backward" as const, currentStopSeq: 5, occupied: 12 },
];

await db.transaction(async (tx) => {
  await tx.insert(linesTable).values(lines).onConflictDoNothing();
  await tx.execute(sql`SELECT setval(pg_get_serial_sequence('lines', 'id'), (SELECT max(id) FROM lines))`);
  await tx
    .insert(stopsTable)
    .values(stops.map(([lineId, seq, name, lat, lng]) => ({ lineId, seq, name, lat, lng, secondsToNext: 30 })))
    .onConflictDoNothing();
  await tx
    .insert(vehiclesTable)
    .values(
      vehicles.map((v) => {
        const stop = stops.find(([line, seq]) => line === v.lineId && seq === v.currentStopSeq)!;
        return { ...v, capacity: 14, lat: stop[3], lng: stop[4] };
      }),
    )
    .onConflictDoNothing();
  await tx.insert(simSettingsTable).values({ id: 1 }).onConflictDoNothing();
});

console.log("Seed complete");
await pool.end();
