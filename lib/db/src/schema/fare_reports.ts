import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { linesTable } from "./lines";
import { usersTable } from "./users";
import { vehiclesTable } from "./vehicles";

export const fareReportsTable = pgTable("fare_reports", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  lineId: integer("line_id").notNull().references(() => linesTable.id),
  vehicleId: integer("vehicle_id").references(() => vehiclesTable.id),
  paidFare: integer("paid_fare").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type FareReport = typeof fareReportsTable.$inferSelect;
