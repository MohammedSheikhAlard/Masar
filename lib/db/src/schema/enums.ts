import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["passenger", "driver", "admin"]);
export const reservationStatus = pgEnum("reservation_status", [
  "reserved",
  "confirmed",
  "boarded",
  "no_show",
  "cancelled",
]);
export const vehicleState = pgEnum("vehicle_state", ["moving", "dwelling"]);
export const direction = pgEnum("direction", ["forward", "backward"]);
export const locationSource = pgEnum("location_source", ["real", "virtual"]);
