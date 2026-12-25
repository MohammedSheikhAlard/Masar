import { sql } from "drizzle-orm";
import { boolean, char, check, index, integer, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { direction, reservationStatus } from "./enums";
import { stopsTable } from "./stops";
import { usersTable } from "./users";
import { vehiclesTable } from "./vehicles";

export const reservationsTable = pgTable(
  "reservations",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => usersTable.id),
    isVirtual: boolean("is_virtual").notNull().default(false),
    virtualName: text("virtual_name"),
    vehicleId: integer("vehicle_id").notNull().references(() => vehiclesTable.id),
    stopId: integer("stop_id").notNull().references(() => stopsTable.id),
    direction: direction("direction").notNull(),
    seats: integer("seats").notNull(),
    status: reservationStatus("status").notNull().default("reserved"),
    boardingCode: char("boarding_code", { length: 4 }),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    locationVerified: boolean("location_verified"),
    distanceM: integer("distance_m"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("reservations_seats_check", sql`${t.seats} BETWEEN 1 AND 2`),
    check("reservations_real_has_user_check", sql`${t.isVirtual} OR ${t.userId} IS NOT NULL`),
    uniqueIndex("reservations_one_active_per_user")
      .on(t.userId)
      .where(sql`${t.status} IN ('reserved', 'confirmed') AND ${t.userId} IS NOT NULL`),
    index("reservations_vehicle_status_idx").on(t.vehicleId, t.status),
    index("reservations_stop_status_idx").on(t.stopId, t.status),
  ],
);

export type Reservation = typeof reservationsTable.$inferSelect;
