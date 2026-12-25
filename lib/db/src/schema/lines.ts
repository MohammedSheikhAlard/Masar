import { integer, pgTable, serial, text } from "drizzle-orm/pg-core";

export const linesTable = pgTable("lines", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull(),
  fareSyp: integer("fare_syp"),
});

export type Line = typeof linesTable.$inferSelect;
