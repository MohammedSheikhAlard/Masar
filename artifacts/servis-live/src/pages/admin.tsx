import KpiCard from "@/components/KpiCard";
import SegmentedControl from "@/components/SegmentedControl";
import StatusChip from "@/components/StatusChip";
import type { ActionInput } from "@workspace/api-client-react";
import { useState, useEffect } from "react";
import AppHeader from "@/components/AppHeader";
import LiveMap from "@/components/LiveMap";
import AdminVehicle from "@/components/AdminVehicle";
import { dashboard, statusMatches } from "@/lib/filter";
const questions: Record<string, string> = {
  withdraw:
    "إخراج المركبة من الخدمة؟ سيتم إلغاء كل حجوزاتها النشطة وفك ارتباط السائق.",
  restore: "إعادة المركبة للخدمة؟",
  release: "فك ارتباط السائق بالمركبة؟",
  adminCancel: "إلغاء الحجز وتحرير المقاعد؟",
  unban: "رفع الإيقاف وتصفير عدد مرات عدم الحضور؟",
  fare: "حفظ التعرفة الجديدة؟",
  batch: "توليد 10 حجوزات افتراضية على كل الخطوط؟",
  reset:
    "ستُلغى جميع الحجوزات النشطة وتعود المركبات العاملة إلى نقطة البداية. هل تريد المتابعة؟",
  settings: "تطبيق تغيير الإعدادات على كل الخطوط؟",
};
import { useLive } from "@/hooks/use-live";
import { lineStyle } from "@/lib/lines";

export default function Admin({ onLogout }: { onLogout: () => void }) {
  const { lines, live, failed, action, message } = useLive();
  const [toast, setToast] = useState("");
  useEffect(() => {
    setToast(message);
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [message, action.submittedAt]);
  const [selected, setSelected] = useState<number | null>(null);
  const [lineId, setLine] = useState(0),
    [status, setStatus] = useState("all");
  const d = live.data,
    all = lines.data ?? [];
  const { ls, fleet, rows, bookings, reports, suspended } = dashboard(
    d,
    all,
    lineId,
  );
  const active = fleet.filter((v) => v.inService);
  const vehicle = fleet.find((v) => v.id === selected),
    line = ls.find((l) => l.id === vehicle?.lineId);
  const selectLine = (id: number) => {
    setLine(id);
    setSelected(null);
  };
  const send = (data: ActionInput) => {
    if (!action.isPending && window.confirm(questions[data.action]))
      action.mutate({ data });
  };
  const filtered = bookings.filter((r) => statusMatches(r, status));
  const boarded = rows.filter((r) => r.status === "boarded"),
    miss = rows.filter((r) => r.status === "no_show").length,
    virtual = rows.filter((r) => r.virtual).length,
    confirmed = rows.filter((r) => r.confirmed);
  const ratio = (n: number, total: number) =>
    total ? Math.round((n * 100) / total) + "%" : "—";
  const stops = ls.flatMap((l) =>
    l.stops.map((s) => ({
      ...s,
      color: lineStyle(all.indexOf(l)).color,
      count: rows.filter((r) => r.stopId === s.id).length,
    })),
  );
  const top = stops
    .filter((s) => s.count)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const code = (id: number) => fleet.find((v) => v.id === id)?.code;
  const metrics = [
    [
      "المركبات النشطة",
      String(active.length),
      `${active.filter((v) => v.driven).length} بسائق حقيقي`,
    ],
    [
      "حجوزات اليوم",
      String(rows.length),
      `حقيقي ${rows.length - virtual} · افتراضي ${virtual}`,
    ],
    [
      "نسبة عدم الحضور",
      ratio(miss, miss + boarded.length),
      "من الحجوزات المحسومة",
    ],
    [
      "متوسط الانتظار",
      boarded.length
        ? (
            boarded.reduce((n, r) => n + r.resolved - r.created, 0) /
            60000 /
            boarded.length
          ).toFixed(1) + " د"
        : "—",
      "من الحجز حتى الصعود",
    ],
    [
      "تأكيدات متحقَّق منها",
      ratio(confirmed.filter((r) => r.verified).length, confirmed.length),
      "من ضغطات «أنا بالموقف»",
    ],
  ];
  return (
    <div className="min-h-dvh">
      <AppHeader
        variant="admin"
        running={live.data?.running}
        onLogout={onLogout}
      />
      <main className="mx-auto flex max-w-[1280px] flex-col gap-5 px-6 pb-8 pt-5">
        {failed && (
          <p role="alert" className="text-body-sm text-error">
            تعذّر الاتصال بالخادم
          </p>
        )}
        <SegmentedControl<number>
          label="تصفية حسب الخط"
          value={lineId}
          onChange={selectLine}
          options={[
            { value: 0, label: "كل الخطوط" },
            ...all.map((l, i) => ({
              value: l.id,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: lineStyle(i).color }}
                  />
                  {l.name}
                </span>
              ),
            })),
          ]}
        />
        {toast && (
          <p
            className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-elevated px-4 py-3 text-center text-surface shadow-lg"
            role="status"
          >
            {toast}
          </p>
        )}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
          {metrics.map(([label, value, sub]) => (
            <KpiCard key={label} label={label!} value={value!} sub={sub!} />
          ))}
        </div>
        <div className="flex flex-wrap items-start gap-5">
          <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-h3 font-bold">الخريطة الحيّة</h1>
              <div className="flex gap-3 text-[12px] text-text-2">
                {lines.data?.map((l, i) => (
                  <button
                    key={l.id}
                    aria-pressed={lineId === l.id}
                    onClick={() => selectLine(l.id)}
                    className="flex min-h-11 items-center gap-1.5 aria-pressed:font-bold"
                  >
                    <span
                      className="h-1 w-[18px] rounded-sm"
                      style={{ background: lineStyle(i).color }}
                    />
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
            <LiveMap
              lines={lines.data}
              lineId={lineId}
              vehicles={fleet}
              onSelect={setSelected}
              lineWidth={4}
              busy={top.map((s) => s.id).join(",")}
              stopLabels
              className="aspect-[39/25] min-h-[250px] w-full rounded-xl"
            />
            <span className="text-[12px] text-text-muted">
              الرقم على المركبة = المقاعد الفارغة · الدائرة الحمراء = موقف عليه
              ضغط عالٍ
            </span>
            {fleet.some((v) => !v.inService) && (
              <div className="flex flex-wrap items-center gap-2 text-body-sm">
                <b>خارج الخدمة</b>
                {fleet
                  .filter((v) => !v.inService)
                  .map((v) => (
                    <button
                      className="link"
                      key={v.id}
                      onClick={() => setSelected(v.id)}
                    >
                      {v.code}
                    </button>
                  ))}
              </div>
            )}
          </section>
          <div className="flex flex-[1_1_300px] flex-col gap-4">
            {vehicle && line && (
              <AdminVehicle
                key={vehicle.id}
                vehicle={vehicle}
                line={line}
                bookings={bookings}
                pending={action.isPending}
                send={send}
                close={() => setSelected(null)}
              />
            )}
            {d && (
              <>
                <section className="panel">
                  <h2 className="font-bold">التحكم بالمحاكاة</h2>
                  <button
                    className={
                      "btn h-12 " + (d.running ? "!bg-error-text" : "")
                    }
                    disabled={action.isPending}
                    onClick={() =>
                      send({ action: "settings", running: !d.running })
                    }
                  >
                    {d.running ? "إيقاف المحاكاة" : "تشغيل المحاكاة"}
                  </button>
                  <span className="text-[13px] font-semibold">السرعة</span>
                  <SegmentedControl<number>
                    label="السرعة"
                    options={[1, 2, 5].map((value) => ({
                      value,
                      label: `×${value}`,
                    }))}
                    value={d.speed}
                    onChange={(speed) => send({ action: "settings", speed })}
                  />
                  <div className="grid grid-cols-2 gap-2 text-[13px] font-semibold">
                    <button
                      className="min-h-11 rounded-[10px] border border-border-strong"
                      disabled={action.isPending}
                      onClick={() => send({ action: "batch" })}
                    >
                      توليد 10 حجوزات
                    </button>
                    <button
                      className="rounded-[10px] border border-border-strong"
                      disabled={action.isPending}
                      onClick={() => send({ action: "reset" })}
                    >
                      إعادة ضبط
                    </button>
                  </div>
                </section>
                <section className="panel">
                  <h2 className="font-bold">مصدر الموقع</h2>
                  <SegmentedControl<string>
                    label="مصدر الموقع"
                    value={d.source}
                    options={[
                      { value: "virtual", label: "افتراضي" },
                      { value: "real", label: "حقيقي (GPS)" },
                    ]}
                    onChange={(source) => send({ action: "settings", source })}
                  />
                  <p className="small">
                    {d.source === "virtual"
                      ? "الراكب يحدد مكانه بضغطة على الخريطة. مناسب للعرض لأن الحضور ليسوا في المواقف."
                      : "يُطلب موقع الهاتف (GPS) عند «أنا بالموقف»، ويُقبل ضمن 150 م من الموقف."}
                  </p>
                </section>
                <section className="panel">
                  <h2 className="font-bold">أكثر المواقف ضغطاً اليوم</h2>
                  {!top.length && <p className="small">لا توجد حجوزات</p>}
                  {top.map((t) => (
                    <div key={t.id}>
                      <div className="mb-1 flex justify-between text-[13px]">
                        <b>{t.name}</b>
                        {t.count} حجز
                      </div>
                      <div className="rounded bg-segment-bg">
                        <div
                          className="h-2 rounded"
                          style={{
                            width: `${(100 * t.count) / top[0]!.count}%`,
                            background: t.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              </>
            )}
          </div>
        </div>
        <section className="panel">
          <h2 className="font-bold">آخر الحجوزات ({filtered.length})</h2>
          <SegmentedControl<string>
            label="حالة الحجز"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "الكل" },
              { value: "active", label: "نشط" },
              { value: "boarded", label: "صعد" },
              { value: "no_show", label: "لم يحضر" },
              { value: "cancelled", label: "ملغى" },
            ]}
          />
          {!filtered.length && <p className="small">لا توجد حجوزات</p>}
          <div className="max-h-[480px] overflow-auto">
            <table className="w-full min-w-[640px] text-right text-[13px] [&_td]:border-b [&_td]:border-chip-bg [&_td]:p-2 [&_th]:p-2">
              <thead className="text-text-2">
                <tr>
                  {[
                    "الراكب",
                    "النوع",
                    "المركبة",
                    "الموقف",
                    "المقاعد",
                    "التحقق",
                    "الحالة",
                    "الإجراء",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.virtual ? "افتراضي" : "حقيقي"}</td>
                    <td>{code(r.vehicleId)}</td>
                    <td>{stops.find((s) => s.id === r.stopId)?.name}</td>
                    <td>{r.seats}</td>
                    <td>
                      {r.confirmed
                        ? r.verified
                          ? "✓ متحقَّق"
                          : "غير متحقَّق"
                        : "—"}
                    </td>
                    <td>
                      <StatusChip status={r.status} />
                    </td>
                    <td>
                      {!r.resolved && (
                        <button
                          className="danger px-3"
                          disabled={action.isPending}
                          onClick={() =>
                            send({
                              action: "adminCancel",
                              id: r.id,
                              vehicleId: r.vehicleId,
                            })
                          }
                        >
                          إلغاء
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          <h2 className="font-bold">الركاب الموقوفون</h2>
          {!suspended.length && <p className="small">لا يوجد ركاب موقوفون</p>}
          {suspended.map((u) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2"
              key={u.id}
            >
              <div>
                <b>{u.name}</b>
                <p className="small">
                  حتى {new Date(u.until).toLocaleString("ar")}
                </p>
              </div>
              <button
                disabled={action.isPending}
                className="btn"
                onClick={() => send({ action: "unban", id: u.id })}
              >
                رفع الإيقاف
              </button>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2 className="font-bold">التعرفة وبلاغات الأجرة</h2>
          {ls.map((l) => (
            <form
              key={l.id}
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                send({
                  action: "fare",
                  vehicleId: fleet.find((v) => v.lineId === l.id)?.id,
                  amount: Number(new FormData(e.currentTarget).get("amount")),
                });
              }}
            >
              <label>
                {l.name}{" "}
                <input
                  className="field w-32"
                  type="number"
                  min={0}
                  required
                  name="amount"
                  key={l.fareSyp}
                  defaultValue={l.fareSyp ?? ""}
                  placeholder="التعرفة"
                />
              </label>
              <button className="btn">حفظ</button>
            </form>
          ))}
          {reports.map((r, i) => (
            <p key={i} className="small">
              {code(r.vehicleId)} · {r.amount} ل.س · {r.note}
            </p>
          ))}
        </section>
      </main>
    </div>
  );
}
