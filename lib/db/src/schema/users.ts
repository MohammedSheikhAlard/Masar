import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { userRole } from "./enums";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: userRole("role").notNull(),
  noShowCount: integer("no_show_count").notNull().default(0),
  bannedUntil: timestamp("banned_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof usersTable.$inferSelect;
