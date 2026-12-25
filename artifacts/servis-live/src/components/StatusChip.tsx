const labels: Record<string, string> = {
  reserved: "محجوز",
  confirmed: "مؤكَّد",
  boarded: "صعد",
  no_show: "لم يحضر",
  cancelled: "ملغى",
};
export default function StatusChip({ status }: { status: string }) {
  return (
    <span
      className={
        "chip " +
        (status === "reserved"
          ? "bg-segment-bg"
          : status === "confirmed"
            ? "bg-badge-verified-bg text-badge-verified-text"
            : status === "boarded"
              ? "bg-seat-free text-surface"
              : "bg-badge-noshow-bg text-badge-noshow-text")
      }
    >
      {labels[status]}
    </span>
  );
}
