import type { Line, LiveVehicle } from "@workspace/api-client-react";
import SeatBadge from "@/components/SeatBadge";
import { formatEta } from "@/lib/format";

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[10px] bg-bg p-2.5">
      <span className="text-[12px] text-text-muted">{label}</span>
      <span className="text-[14px] font-bold">{value}</span>
    </div>
  );
}

export default function VehicleCard({
  vehicle,
  line,
  children,
  onClose,
}: {
  vehicle: LiveVehicle;
  line: Line;
  children?: React.ReactNode;
  onClose: () => void;
}) {
  const next = vehicle.upcoming[0];
  const stopName = (seq: number | undefined) =>
    line.stops.find((s) => s.seq === seq)?.name ?? "";
  const terminal = vehicle.direction === "forward" ? line.stops.length : 1;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-h3 font-bold">{vehicle.code}</h2>
        <div className="flex items-center gap-2">
          <SeatBadge free={vehicle.free} />
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="size-11 text-h3 text-text-muted"
          >
            ×
          </button>
        </div>
      </div>
      <p className="text-body-sm text-text-2">
        خط {line.name} · باتجاه {stopName(terminal)}
      </p>
      <div className="grid grid-cols-3 gap-2">
        <Cell label="مشغول" value={vehicle.occupied} />
        <Cell label="محجوز" value={vehicle.held} />
        <Cell label="فارغ" value={vehicle.free} />
      </div>
      {vehicle.state === "dwelling" && (
        <p className="text-body-sm text-text-2">
          متوقف الآن في {stopName(vehicle.currentStopSeq)}
        </p>
      )}
      {next && (
        <div className="grid grid-cols-2 gap-2">
          <Cell label="الموقف التالي" value={stopName(next.seq)} />
          <Cell
            label="يصل خلال"
            value={vehicle.inService ? formatEta(next.etaSeconds) : "—"}
          />
        </div>
      )}
      {children}
    </section>
  );
}
