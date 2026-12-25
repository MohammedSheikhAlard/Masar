import { sql } from "drizzle-orm";
import { check, doublePrecision, integer, pgTable, real, serial, text, timestamp } from "drizzle-orm/pg-core";
import { direction, vehicleState } from "./enums";
import { linesTable } from "./lines";
import { usersTable } from "./users";

export const vehiclesTable = pgTable(
  "vehicles",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    lineId: integer("line_id").notNull().references(() => linesTable.id),
    capacity: integer("capacity").notNull().default(14),
    occupied: integer("occupied").notNull().default(0),
    direction: direction("direction").notNull().default("forward"),
    state: vehicleState("state").notNull().default("dwelling"),
    currentStopSeq: integer("current_stop_seq").notNull().default(1),
    progress: real("progress").notNull().default(0),
    stateRemainingMs: integer("state_remaining_ms").notNull().default(0),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    driverUserId: integer("driver_user_id").unique().references(() => usersTable.id),
    driverLastSeenAt: timestamp("driver_last_seen_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [
    check("vehicles_capacity_check", sql`${t.capacity} > 0`),
    check("vehicles_occupied_check", sql`${t.occupied} BETWEEN 0 AND ${t.capacity}`),
    check("vehicles_progress_check", sql`${t.progress} BETWEEN 0 AND 1`),
  ],
);

export type Vehicle = typeof vehiclesTable.$inferSelect;
