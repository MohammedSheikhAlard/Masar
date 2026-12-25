import { inService } from "./service";
import { fromLastStop, tracking } from "./tracking";
import type { Tx } from "./bookings";
import type { Stop, Vehicle, SimSettings } from "@workspace/db";
import type { Motion } from "./movement";
import { generate, handleStop, notify } from "./bookings";
import { asc, eq } from "drizzle-orm";
import { db, simSettingsTable, vehiclesTable } from "@workspace/db";
import { releaseStaleDrivers } from "./drivers";
import { heldByVehicle, loadLines } from "./live";
import { logger } from "./logger";
import { advance, exchangePassengers } from "./movement";

const TICK_MS = 1000;

async function tick(): Promise<void> {
  // Runs even while paused: a silent driver must not keep a vehicle.
  await releaseStaleDrivers();

  await db.transaction(async (tx) => {
    const [settings] = await tx
      .select()
      .from(simSettingsTable)
      .where(eq(simSettingsTable.id, 1))
      .for("share");
    if (!settings) return;

    const lines = await loadLines(tx);
    // Row locks keep seat counts safe against concurrent seat changes.
    const vehicles = await tx
      .select()
      .from(vehiclesTable)
      .orderBy(asc(vehiclesTable.id))
      .for("update");
    const held = await heldByVehicle(tx);

    for (const vehicle of vehicles) {
      const stops = lines.find((line) => line.id === vehicle.lineId)?.stops;
      if (!stops || stops.length < 2) continue;

      if (!inService(vehicle) || tracking(vehicle, settings)) continue;
      if (vehicle.stateRemainingMs < 0) {
        await tx
          .update(vehiclesTable)
          .set(fromLastStop(vehicle, stops, settings))
          .where(eq(vehiclesTable.id, vehicle.id));
        continue;
      }
      if (!settings.running) continue;
      const motion = advance(
        vehicle,
        TICK_MS * settings.speed,
        stops,
        settings.dwellSeconds * 1000,
      );
      await applyMotion(
        tx,
        vehicle,
        motion,
        stops,
        settings,
        held.get(vehicle.id) ?? 0,
      );
    }
  });
}
// Both the GPS route and the timer hold the vehicle row lock here.
export async function applyMotion(
  tx: Tx,
  vehicle: Vehicle,
  motion: Motion,
  stops: Stop[],
  settings: SimSettings,
  held: number,
) {
  const changedStop = vehicle.currentStopSeq !== motion.currentStopSeq;
  const arrived = changedStop && motion.state === "dwelling";
  let occupied = vehicle.occupied;
  if (
    vehicle.state === "dwelling" &&
    (motion.state === "moving" || changedStop)
  ) {
    await handleStop(tx, vehicle, stops, settings, false);
  }
  if (arrived) occupied = exchangePassengers(occupied, vehicle.capacity, held);
  if (arrived)
    occupied += await handleStop(
      tx,
      { ...vehicle, ...motion },
      stops,
      settings,
      true,
    );
  const current = { ...vehicle, ...motion, occupied };
  if (arrived && Math.random() < settings.virtualReservationRate)
    await generate(tx, current, stops, settings);
  await notify(tx, current, stops, settings);
  await tx
    .update(vehiclesTable)
    .set({
      state: motion.state,
      direction: motion.direction,
      currentStopSeq: motion.currentStopSeq,
      progress: motion.progress,
      stateRemainingMs: Math.round(motion.stateRemainingMs),
      lat: motion.lat,
      lng: motion.lng,
      occupied,
    })
    .where(eq(vehiclesTable.id, vehicle.id));
}
export function startSimulation(): void {
  let busy = false;
  let failing = false;
  setInterval(() => {
    if (busy) return;
    busy = true;
    tick()
      .then(() => {
        if (failing) logger.info("Simulation tick recovered");
        failing = false;
      })
      .catch((err: unknown) => {
        // Log once per outage rather than every second.
        if (!failing) logger.error({ err }, "Simulation tick failed");
        failing = true;
      })
      .finally(() => {
        busy = false;
      });
  }, TICK_MS);
  logger.info({ tickMs: TICK_MS }, "Simulation loop started");
}
