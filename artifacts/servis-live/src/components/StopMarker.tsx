export default function StopMarker({ color, selected = false }: { color: string; selected?: boolean }) {
  return (
    <span
      className={`block shrink-0 rounded-full bg-surface ${selected ? 'size-[18px] border-[5px]' : 'size-3 border-[3px]'}`}
      style={{ borderColor: color }}
    />
  );
}
