import type { SimSettings, Stop, Vehicle } from "@workspace/db";
import { distance } from "./bookings";
import { headingFrom, upcomingArrivals, type Motion } from "./movement";

// No simulated countdown while GPS drives the vehicle. In this state updatedAt
// is the position receipt time: heartbeat and seat writes must preserve it.
export const GPS = -1;
export function tracking(v: Vehicle, s: SimSettings, now = Date.now()) {
  return (
    s.locationSource === "real" &&
    v.driverUserId !== null &&
    v.stateRemainingMs === GPS &&
    now - v.updatedAt.getTime() < 15000
  );
}

export function fromLastStop(
  v: Vehicle,
  stops: Stop[],
  s: SimSettings,
): Motion {
  const seq = v.currentStopSeq,
    current = stops[seq - 1]!;
  const heading = headingFrom(seq, v.direction, stops.length);
  const seconds =
    v.state === "dwelling"
      ? s.dwellSeconds
      : stops[heading === "forward" ? seq - 1 : seq - 2]!.secondsToNext;
  return {
    state: v.state,
    direction: heading,
    currentStopSeq: seq,
    lat: current.lat,
    lng: current.lng,
    progress: 0,
    stateRemainingMs: seconds * 1000,
  };
}

export function gpsMotion(
  v: Vehicle,
  stops: Stop[],
  lat: number,
  lng: number,
): Motion {
  let { currentStopSeq: seq, state, direction } = v;
  const heading = headingFrom(seq, direction, stops.length);
  if (state === "dwelling" && distance(lat, lng, stops[seq - 1]!) > 80) {
    direction = heading;
    state = "moving";
  }
  if (state === "moving") {
    const next = seq + (heading === "forward" ? 1 : -1);
    if (distance(lat, lng, stops[next - 1]!) <= 50) {
      seq = next;
      state = "dwelling";
    }
  }
  return {
    lat,
    lng,
    currentStopSeq: seq,
    state,
    direction,
    progress: 0,
    stateRemainingMs: GPS,
  };
}

export function gpsArrivals(v: Vehicle, stops: Stop[]) {
  const arrivals = upcomingArrivals(v, stops, 0, 1);
  let prev = v.currentStopSeq,
    dir = v.direction,
    meters = 0;
  // The unique stops list skips revisits after reversal; count those legs too.
  for (let i = 1, j = 0; j < arrivals.length && i <= 2 * stops.length; i++) {
    dir = headingFrom(prev, dir, stops.length);
    const next = prev + (dir === "forward" ? 1 : -1);
    const from = i === 1 ? v : stops[prev - 1]!;
    meters += distance(from.lat, from.lng, stops[next - 1]!);
    if (arrivals[j]!.stopsAway === i)
      arrivals[j++]!.etaSeconds = Math.ceil((meters * 3.6) / 20);
    prev = next;
  }
  return arrivals;
}
