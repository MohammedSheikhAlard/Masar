import { doublePrecision, integer, pgTable, serial, text, unique } from "drizzle-orm/pg-core";
import { linesTable } from "./lines";

export const stopsTable = pgTable(
  "stops",
  {
    id: serial("id").primaryKey(),
    lineId: integer("line_id").notNull().references(() => linesTable.id),
    name: text("name").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    seq: integer("seq").notNull(),
    secondsToNext: integer("seconds_to_next").notNull().default(30),
  },
  (t) => [unique("stops_line_id_seq_unique").on(t.lineId, t.seq)],
);

export type Stop = typeof stopsTable.$inferSelect;
