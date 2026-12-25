import type {
  Line,
  LiveVehicle,
  Booking,
  LiveState,
} from "@workspace/api-client-react";
export function visibleFleet(vehicles: LiveVehicle[], lineId: number) {
  return vehicles.filter((v) => !lineId || v.lineId === lineId);
}
export function passengerLine(
  lines: Line[],
  choice: number,
  vehicle?: LiveVehicle,
) {
  const index = lines.findIndex((l) => l.id === (vehicle?.lineId ?? choice));
  return Math.max(index, 0);
}
export function dashboard(
  data: LiveState | undefined,
  lines: Line[],
  lineId: number,
) {
  const fleet = visibleFleet(data?.vehicles ?? [], lineId);
  const ids = new Set(fleet.map((v) => v.id));
  const matches = (item: { lineId: number }) =>
    !lineId || item.lineId === lineId;
  const bookings = data?.bookings.filter((r) => ids.has(r.vehicleId)) ?? [];
  return {
    fleet,
    ls: lines.filter((l) => matches({ lineId: l.id })),
    bookings,
    rows: bookings.filter((r) => r.created >= (data?.dayStart ?? 0)),
    reports: data?.reports.filter(matches) ?? [],
    suspended: data?.suspended.filter(matches) ?? [],
  };
}
export function statusMatches(r: Booking, status: string) {
  return (
    status === "all" ||
    (status === "active" ? !r.resolved : r.status === status)
  );
}
