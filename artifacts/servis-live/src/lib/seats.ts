/** Seat-status colors are reserved for seat state (UI_Description §1). */
export function seatClasses(free: number): string {
  if (free >= 3) return 'bg-seat-free text-on-seat-free';
  if (free > 0) return 'bg-seat-low text-on-seat-low';
  return 'bg-seat-full text-on-seat-full';
}
