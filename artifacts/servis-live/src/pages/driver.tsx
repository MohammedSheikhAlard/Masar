import { useDriverPosition } from "@/hooks/use-driver-position";
import Logo from "@/components/Logo";
import { useLive } from "@/hooks/use-live";
import { seatClasses } from "@/lib/seats";
import { formatEta } from "@/lib/format";
import StopMarker from "@/components/StopMarker";
import { lineStyle } from "@/lib/lines";
export default function Driver({
  id,
  onLogout,
}: {
  id: number | null;
  onLogout: () => void;
}) {
  const { lines, live, action, message, failed } = useLive();
  const data = live.data,
    v = data?.vehicles.find((x) => x.id === id),
    line = lines.data?.find((l) => l.id === v?.lineId);
  const real = data?.source === "real" && v?.driven;
  const gpsError = useDriverPosition(real ? v?.id : undefined);
  if (!data || !v || !line)
    return (
      <main className="p-4">
        {failed ? "تعذّر الاتصال بالخادم" : "جارٍ التحميل…"}{" "}
        <button className="link" onClick={onLogout}>
          خروج
        </button>
      </main>
    );
  const dwelling = v.state === "dwelling",
    stop = dwelling
      ? line.stops[v.currentStopSeq - 1]
      : line.stops.find((x) => x.id === v.upcoming[0]?.stopId);
  const at = (sid?: number) =>
    data.bookings.filter((r) => r.vehicleId === id && r.stopId === sid);
  const current = at(stop?.id),
    list = v.upcoming.filter((a) =>
      v.direction === "forward"
        ? a.seq > v.currentStopSeq
        : a.seq < v.currentStopSeq,
    );
  const total = list
    .flatMap((a) => at(a.stopId))
    .reduce((n, r) => n + r.seats, 0);
  const send = (name: string, bid?: number) =>
    action.mutate({ data: { action: name, vehicleId: v.id, id: bid } });
  return (
    <div className="mx-auto flex h-dvh max-w-[430px] flex-col">
      <header className="flex items-center justify-between bg-elevated px-4 py-3.5 text-surface">
        <div className="flex items-center gap-2">
          <Logo className="size-9" />
          <div>
            <b className="text-[17px]">{v.code}</b>
            {real && (
              <span
                role="status"
                className="chip mx-2 bg-info-bg text-info-text"
              >
                {gpsError || failed
                  ? "تعذّر التتبع"
                  : v.tracking
                    ? "التتبع مفعّل"
                    : "جارٍ تحديد الموقع…"}
              </span>
            )}
            <p className="text-[12px] text-text-on-dark">
              خط {line.name} · باتجاه{" "}
              {
                line.stops[
                  v.direction === "forward" ? line.stops.length - 1 : 0
                ]?.name
              }
            </p>
          </div>
        </div>
        <button
          className="min-h-11 text-[13px] font-semibold"
          onClick={onLogout}
        >
          خروج
        </button>
      </header>
      <main className="flex flex-col gap-3.5 overflow-auto px-4 py-3.5">
        <section className="rowcard justify-between">
          <div>
            <p className="text-[12px] text-text-muted">
              {dwelling ? "متوقف الآن في" : "متجه إلى"}
            </p>
            <h1 className="text-[18px] font-bold">{stop?.name}</h1>
          </div>
          <span className="chip bg-info-bg text-info-text">
            {dwelling && v.tracking
              ? "في الموقف"
              : `${dwelling ? "يغادر" : "يصل"} خلال ${v.remaining} ث`}
          </span>
        </section>
        <div className="grid grid-cols-3 gap-2">
          {[v.occupied, v.held, v.free].map((n, i) => (
            <div
              key={i}
              className={
                "rounded-[14px] px-2 py-3 text-center text-[13px] " +
                (i === 2
                  ? seatClasses(n)
                  : "border border-border bg-surface text-text-2")
              }
            >
              <b
                className={
                  "block text-[30px] leading-[1.1] " +
                  (i === 1 ? "text-primary" : i === 0 ? "text-text" : "")
                }
              >
                {n}
              </b>
              {["مشغول", "محجوز", "فارغ"][i]}
            </div>
          ))}
        </div>
        <p className="-mt-2 text-[12px] text-text-muted">
          السعة {v.capacity} · الفارغ = السعة − المشغول − المحجوز
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            className={
              "h-[60px] rounded-[14px] text-[18px] font-bold " +
              (v.free
                ? "bg-secondary text-surface"
                : "bg-border text-text-muted")
            }
            disabled={action.isPending}
            onClick={() => send("plus")}
          >
            +1 صعد
          </button>
          <button
            disabled={!v.occupied || action.isPending}
            className="h-[60px] rounded-[14px] border border-border-strong bg-surface text-[18px] font-bold"
            onClick={() => send("minus")}
          >
            −1 نزل
          </button>
        </div>
        {(failed || message) && (
          <p role="status" className="small">
            {failed ? "تعذّر الاتصال بالخادم" : message}
          </p>
        )}
        <h2 className="font-bold">
          {dwelling ? "حجوزات هذا الموقف" : "حجوزات الموقف القادم"}
        </h2>
        {!current.length && <p className="small">لا توجد حجوزات</p>}
        {current.map((r) => (
          <article key={r.id} className="panel p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <b className="break-all text-[15px]">{r.name}</b>
                <p className="text-[12px] text-text-muted">
                  {r.seats === 1 ? "مقعد واحد" : "مقعدان"} ·{" "}
                  {r.confirmed ? "ضغط «أنا بالموقف»" : "لم يضغط «أنا بالموقف»"}
                </p>
              </div>
              <span
                className={
                  "chip " +
                  (!r.confirmed
                    ? "bg-segment-bg"
                    : r.verified
                      ? "bg-badge-verified-bg text-badge-verified-text"
                      : "bg-badge-warning-bg text-badge-warning-text")
                }
              >
                {!r.confirmed
                  ? "لم يؤكد بعد"
                  : r.verified
                    ? "✓ متحقَّق"
                    : "غير متحقَّق"}
              </span>
              <b className="text-[20px] tracking-[3px]">{r.code}</b>
            </div>
            {!r.virtual && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={!dwelling || action.isPending}
                  className="btn h-14 text-[16px]"
                  onClick={() => send("board", r.id)}
                >
                  صعد ✓
                </button>
                <button
                  disabled={!dwelling || action.isPending}
                  className="danger h-14 disabled:opacity-50"
                  onClick={() => send("miss", r.id)}
                >
                  لم يحضر
                </button>
              </div>
            )}
          </article>
        ))}
        <h2 className="font-bold">المواقف القادمة</h2>
        <p className="rounded-xl bg-info-bg px-3 py-2.5 text-[13px] font-semibold text-info-text">
          {total} ركاب حاجزين بانتظارك على الطريق
          {total ? "، لا داعي لانتظار الامتلاء." : ""}
        </p>
        {list.map((a) => {
          const rows = at(a.stopId),
            count = rows.filter((r) => r.confirmed).length;
          return (
            <div className="rowcard gap-2 px-3 py-2.5" key={a.stopId}>
              <StopMarker color={lineStyle(line.id - 1).color} />
              <div className="grow text-[14px] font-semibold">
                {line.stops[a.seq - 1]?.name}
                <p className="small">خلال {formatEta(a.etaSeconds)}</p>
              </div>
              <span className="chip bg-badge-verified-bg text-badge-verified-text">
                {count} مؤكَّد
              </span>
              <span className="chip bg-segment-bg">
                {rows.length - count} بانتظار
              </span>
            </div>
          );
        })}
      </main>
    </div>
  );
}
