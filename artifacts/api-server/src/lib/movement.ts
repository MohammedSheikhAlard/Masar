// Pure movement rules: no database access, so they can be tested directly.
export type Direction = "forward" | "backward";

export interface RouteStop {
  id: number;
  seq: number;
  lat: number;
  lng: number;
  secondsToNext: number;
}

export interface Motion {
  state: "moving" | "dwelling";
  direction: Direction;
  currentStopSeq: number;
  progress: number;
  stateRemainingMs: number;
  lat: number;
  lng: number;
}

/** Heading when leaving a stop: a vehicle reverses when it departs a line end. */
export function headingFrom(seq: number, direction: Direction, stopCount: number): Direction {
  if (seq >= stopCount) return "backward";
  if (seq <= 1) return "forward";
  return direction;
}

const step = (seq: number, direction: Direction) => seq + (direction === "forward" ? 1 : -1);

/** A segment's time is stored on its lower-seq stop and used in both directions. */
function segmentMs(stops: RouteStop[], a: number, b: number): number {
  return stops[Math.min(a, b) - 1]!.secondsToNext * 1000;
}

/**
 * Advances a vehicle by elapsed simulation milliseconds. Time left over after a
 * phase ends carries into the next one. `stops` must be ordered by seq 1..n.
 */
export function advance(
  motion: Motion,
  elapsedMs: number,
  stops: RouteStop[],
  dwellMs: number,
  onArrival: () => void = () => {},
): Motion {
  const m = { ...motion };
  let left = elapsedMs;
  // Bounded: a zero-length dwell or segment must not spin forever.
  for (let i = 0; i < 20; i++) {
    if (left < m.stateRemainingMs) {
      m.stateRemainingMs -= left;
      break;
    }
    left -= m.stateRemainingMs;
    if (m.state === "dwelling") {
      m.direction = headingFrom(m.currentStopSeq, m.direction, stops.length);
      m.state = "moving";
      m.stateRemainingMs = segmentMs(stops, m.currentStopSeq, step(m.currentStopSeq, m.direction));
    } else {
      m.currentStopSeq = step(m.currentStopSeq, m.direction);
      m.state = "dwelling";
      m.stateRemainingMs = dwellMs;
      onArrival();
    }
  }

  const from = stops[m.currentStopSeq - 1]!;
  if (m.state === "dwelling") {
    return { ...m, progress: 0, lat: from.lat, lng: from.lng };
  }
  const to = stops[step(m.currentStopSeq, m.direction) - 1]!;
  const total = segmentMs(stops, from.seq, to.seq);
  const progress = Math.min(1, Math.max(0, 1 - m.stateRemainingMs / total));
  return {
    ...m,
    progress,
    lat: from.lat + (to.lat - from.lat) * progress,
    lng: from.lng + (to.lng - from.lng) * progress,
  };
}

export interface Arrival {
  stopId: number;
  seq: number;
  /** Departing direction at that arrival (already reversed at a line end). */
  direction: Direction;
  stopsAway: number;
  etaSeconds: number;
}

/**
 * The next arrival at every stop of the line, soonest first: remaining phase
 * time plus segments and dwells, divided by the speed. The stop a vehicle is
 * dwelling at appears only as its next visit.
 */
export function upcomingArrivals(
  motion: Motion,
  stops: RouteStop[],
  dwellMs: number,
  speed: number,
): Arrival[] {
  let seq = motion.currentStopSeq;
  let direction = headingFrom(seq, motion.direction, stops.length);
  let ms = motion.stateRemainingMs;
  if (motion.state === "dwelling") ms += segmentMs(stops, seq, step(seq, direction));

  const arrivals: Arrival[] = [];
  const seen = new Set<number>();
  for (let stopsAway = 1; seen.size < stops.length && stopsAway <= stops.length * 2; stopsAway++) {
    seq = step(seq, direction);
    direction = headingFrom(seq, direction, stops.length);
    if (!seen.has(seq)) {
      seen.add(seq);
      arrivals.push({
        stopId: stops[seq - 1]!.id,
        seq,
        direction,
        stopsAway,
        etaSeconds: Math.ceil(ms / speed / 1000),
      });
    }
    ms += dwellMs + segmentMs(stops, seq, step(seq, direction));
  }
  return arrivals;
}

const randomInt = (min: number, max: number, random: () => number) =>
  min + Math.floor(random() * (max - min + 1));

/**
 * Virtual passengers at a stop: up to about 30% of riders get off, then 0-3 get
 * on, only into free seats (held seats stay protected).
 */
export function exchangePassengers(
  occupied: number,
  capacity: number,
  held: number,
  random: () => number = Math.random,
): number {
  const stayed = occupied - randomInt(0, Math.round(occupied * 0.3), random);
  const free = Math.max(0, capacity - stayed - held);
  return stayed + randomInt(0, Math.min(3, free), random);
}
