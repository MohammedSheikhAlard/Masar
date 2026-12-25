import { seatClasses } from '@/lib/seats';

export default function SeatBadge({ free }: { free: number }) {
  return (
    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-caption font-bold ${seatClasses(free)}`}>
      {free > 0 ? `${free} فارغ` : 'ممتلئ'}
    </span>
  );
}
