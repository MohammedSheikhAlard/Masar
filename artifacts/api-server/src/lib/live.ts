import { asc, inArray, sql } from "drizzle-orm";
import { db, linesTable, reservationsTable, stopsTable } from "@workspace/db";

type Executor = Pick<typeof db, "select">;

/** Seats held by active reservations, per vehicle. Never stored. */
export async function heldByVehicle(executor: Executor): Promise<Map<number, number>> {
  const rows = await executor
    .select({
      vehicleId: reservationsTable.vehicleId,
      held: sql<number>`sum(${reservationsTable.seats})::int`,
    })
    .from(reservationsTable)
    .where(inArray(reservationsTable.status, ["reserved", "confirmed"]))
    .groupBy(reservationsTable.vehicleId);
  return new Map(rows.map((r) => [r.vehicleId, r.held]));
}

export async function loadLines(executor: Executor = db) {
  const lines = await executor.select().from(linesTable).orderBy(asc(linesTable.id));
  const stops = await executor.select().from(stopsTable).orderBy(asc(stopsTable.lineId), asc(stopsTable.seq));
  return lines.map((line) => ({ ...line, stops: stops.filter((s) => s.lineId === line.id) }));
}
