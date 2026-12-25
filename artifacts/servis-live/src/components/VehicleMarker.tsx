import { BusIcon } from '@/components/icons';
import { seatClasses } from '@/lib/seats';

export default function VehicleMarker({ free, booked = false }: { free: number; booked?: boolean }) {
  return (
    <span
      className={`flex items-center gap-1 rounded-full py-[3px] pe-1.5 ps-2 text-[12px] font-bold leading-[1.5] shadow-marker ${seatClasses(free)} ${booked ? 'outline-3 outline-text' : ''}`}
    >
      <BusIcon size={14} stroke={2.4} />
      <span>{free}</span>
    </span>
  );
}
