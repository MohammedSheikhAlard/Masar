export default function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-[14px] border border-border bg-surface px-4 py-3.5">
      <span className="text-body-sm text-text-2">{label}</span>
      <span className="text-[28px] font-bold leading-[1.2]">{value}</span>
      <span className="text-caption font-normal text-text-muted">{sub}</span>
    </div>
  );
}
