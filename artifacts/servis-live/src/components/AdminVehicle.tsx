import type {
  Line,
  LiveVehicle,
  Booking,
  ActionInput,
} from "@workspace/api-client-react";
import VehicleCard from "./VehicleCard";
import StatusChip from "./StatusChip";
export default function AdminVehicle({
  vehicle: v,
  line,
  bookings,
  send,
  close,
  pending,
}: {
  vehicle: LiveVehicle;
  line: Line;
  bookings: Booking[];
  send: (a: ActionInput) => void;
  close: () => void;
  pending: boolean;
}) {
  const active = bookings.filter((r) => r.vehicleId === v.id && !r.resolved);
  return (
    <VehicleCard vehicle={v} line={line} onClose={close}>
      <div className="flex items-center justify-between gap-2 text-body-sm">
        <b>{v.driverName ? `السائق: ${v.driverName}` : "بدون سائق"}</b>
        {!v.inService && (
          <span className="chip bg-badge-noshow-bg text-badge-noshow-text">
            خارج الخدمة
          </span>
        )}
      </div>
      <h3 className="font-bold">الحجوزات النشطة ({active.length})</h3>
      {active.map((r) => (
        <div
          key={r.id}
          className="flex items-center justify-between gap-2 text-body-sm"
        >
          <div className="break-words">
            {r.name} · {r.seats} مقعد
            <p className="small">
              {line.stops.find((s) => s.id === r.stopId)?.name}
            </p>
          </div>
          <StatusChip status={r.status} />
        </div>
      ))}
      <button
        className={v.inService ? "danger" : "btn"}
        disabled={pending}
        onClick={() =>
          send({
            action: v.inService ? "withdraw" : "restore",
            vehicleId: v.id,
          })
        }
      >
        {v.inService ? "إخراج من الخدمة" : "إعادة للخدمة"}
      </button>
      {v.driven && (
        <button
          disabled={pending}
          className="link"
          onClick={() => send({ action: "release", vehicleId: v.id })}
        >
          فك ارتباط السائق
        </button>
      )}
    </VehicleCard>
  );
}
