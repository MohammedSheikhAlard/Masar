import { sql } from "drizzle-orm";
import { boolean, check, integer, pgTable, real, timestamp } from "drizzle-orm/pg-core";
import { locationSource } from "./enums";

export const simSettingsTable = pgTable(
  "sim_settings",
  {
    id: integer("id").primaryKey().default(1),
    running: boolean("running").notNull().default(true),
    speed: integer("speed").notNull().default(1),
    locationSource: locationSource("location_source").notNull().default("virtual"),
    dwellSeconds: integer("dwell_seconds").notNull().default(8),
    notifyStopsAhead: integer("notify_stops_ahead").notNull().default(2),
    verifyRadiusM: integer("verify_radius_m").notNull().default(150),
    verifyMaxRadiusM: integer("verify_max_radius_m").notNull().default(250),
    virtualReservationRate: real("virtual_reservation_rate").notNull().default(0.3),
    noShowLimit: integer("no_show_limit").notNull().default(3),
    banHours: integer("ban_hours").notNull().default(24),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
  },
  (t) => [
    check("sim_settings_single_row_check", sql`${t.id} = 1`),
    check("sim_settings_speed_check", sql`${t.speed} IN (1, 2, 5)`),
  ],
);

export type SimSettings = typeof simSettingsTable.$inferSelect;
