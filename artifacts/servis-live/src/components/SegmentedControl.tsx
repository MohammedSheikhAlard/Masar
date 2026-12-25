export default function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-[minmax(0,1fr)] grid-flow-col gap-1.5 rounded-xl bg-segment-bg p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 rounded-[9px] px-2 text-body-sm ${option.value === value ? "bg-surface font-bold" : ""}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
