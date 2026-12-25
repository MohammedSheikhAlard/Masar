import { passengerLine, visibleFleet } from "@/lib/filter";
import NotificationBanner from "@/components/NotificationBanner";
import { useEffect, useState } from "react";
import AppHeader from "@/components/AppHeader";
import LiveMap from "@/components/LiveMap";
import VehicleCard from "@/components/VehicleCard";
import StatusChip from "@/components/StatusChip";
import SeatBadge from "@/components/SeatBadge";
import StopMarker from "@/components/StopMarker";
import SegmentedControl from "@/components/SegmentedControl";
import { lineStyle } from "@/lib/lines";
import { formatEta } from "@/lib/format";
import Logo from "@/components/Logo";
import { useLive } from "@/hooks/use-live";
export default function Passenger({
  name,
  onLogout,
}: {
  name: string;
  onLogout: () => void;
}) {
  const { lines, live, failed, action, message } = useLive();
  const data = live.data,
    ls = lines.data ?? [],
    vs = data?.vehicles ?? [];
  const key = `passenger-line:${name}`;
  const [selected, setSelected] = useState(0),
    [choice, setChoice] = useState(() => Number(sessionStorage.getItem(key))),
    [stop, setStop] = useState(0),
    [seats, setSeats] = useState(1),
    [dismiss, setDismiss] = useState(0);
  const last = data?.bookings[0],
    r = last && last.id !== dismiss ? last : null,
    active = r && !r.resolved ? r : null;
  const bus = vs.find((x) => x.id === r?.vehicleId),
    target = ls.flatMap((l) => l.stops).find((x) => x.id === r?.stopId);
  const riding = data?.source === "real" && r?.status === "boarded";
  const index = passengerLine(ls, choice, active || riding ? bus : undefined),
    line = ls[index];
  const fleet = visibleFleet(vs, line?.id ?? -1),
    v = fleet.find((x) => x.id === selected),
    vl = line;
  useEffect(() => {
    if (line) {
      sessionStorage.setItem(key, String(line.id));
      setChoice(line.id);
    }
  }, [key, line?.id]);
  function setIndex(i: number) {
    setChoice(ls[i]!.id);
    setSelected(0);
  }
  const next = riding ? bus?.upcoming[0] : undefined;
  const nextStop =
    next && ls.flatMap((l) => l.stops).find((s) => s.id === next.stopId);
  const incoming = (id: number) =>
    vs
      .filter((x) => x.lineId === line?.id)
      .flatMap((x) =>
        x.upcoming
          .filter(
            (a) =>
              a.stopId === id &&
              (x.direction === "forward"
                ? a.seq > x.currentStopSeq
                : a.seq < x.currentStopSeq),
          )
          .map((a) => ({ x, a })),
      )
      .sort((a, b) => a.a.etaSeconds - b.a.etaSeconds);
  const cancel = () =>
    active &&
    action.mutate({
      data: { action: "cancel", vehicleId: active.vehicleId, id: active.id },
    });
  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden">
      <AppHeader variant="passenger" name={name} onLogout={onLogout} />
      <div className="relative h-[250px] shrink-0">
        <LiveMap
          showPosition={data?.source === "real" && !riding}
          follow={riding ? bus?.id : undefined}
          chosen={active?.stopId ?? stop}
          onStop={(i, id) => {
            if (!r) {
              setIndex(i);
              setStop(id);
              setSelected(0);
            }
          }}
          booked={riding ? bus?.id : active?.vehicleId}
          lines={lines.data}
          lineId={line?.id ?? -1}
          vehicles={fleet}
          onSelect={setSelected}
          lineWidth={5}
          className="absolute inset-0"
        />
        <div className="absolute bottom-2.5 left-3 flex gap-1.5 text-[11px]">
          <span className="rounded-full bg-seat-free px-2 py-0.5 text-on-seat-free">
            3+ فارغ
          </span>
          <span className="rounded-full bg-seat-low px-2 py-0.5 text-on-seat-low">
            1-2
          </span>
          <span className="rounded-full bg-seat-full px-2 py-0.5 text-on-seat-full">
            ممتلئ
          </span>
        </div>
      </div>
      {active?.status === "reserved" &&
        active.code &&
        bus &&
        target &&
        data && (
          <NotificationBanner
            bus={bus.code}
            eta={
              bus.state === "dwelling" && bus.currentStopSeq === target.seq
                ? 0
                : (bus.upcoming.find((a) => a.stopId === target.id)
                    ?.etaSeconds ?? 0)
            }
            r={active}
            source={data.source}
            target={target}
            busy={action.isPending}
            cancel={cancel}
            submit={(d) => action.mutate({ data: d })}
          />
        )}
      <main className="flex grow flex-col gap-3 overflow-auto p-4">
        {(failed || message) && (
          <p role="status" className="small">
            {failed ? "تعذّر الاتصال بالخادم" : message}
          </p>
        )}
        {v && vl && (
          <>
            <VehicleCard vehicle={v} line={vl} onClose={() => setSelected(0)} />
            <details>
              <summary className="small cursor-pointer">
                التعرفة: {vl.fareSyp ?? "غير محددة"} · إبلاغ عن أجرة مخالفة
              </summary>
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  action.mutate({
                    data: {
                      action: "report",
                      vehicleId: v.id,
                      amount: Number(f.get("amount")),
                      note: String(f.get("note")),
                    },
                  });
                }}
              >
                <input
                  className="field"
                  name="amount"
                  required
                  min={1}
                  type="number"
                  placeholder="الأجرة المدفوعة"
                />
                <input className="field" name="note" placeholder="ملاحظة" />
                <button className="btn" disabled={action.isPending}>
                  إرسال البلاغ
                </button>
              </form>
            </details>
          </>
        )}
        {active && bus && target ? (
          <section className="panel">
            <div className="flex items-center justify-between">
              <h1 className="text-[18px] font-bold">حجزك على {bus.code}</h1>
              <StatusChip status={active.status} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["الموقف", target.name],
                [
                  "يصل خلال",
                  bus.state === "dwelling" && bus.currentStopSeq === target.seq
                    ? "الآن"
                    : formatEta(
                        bus.upcoming.find((a) => a.stopId === target.id)
                          ?.etaSeconds ?? 0,
                      ),
                ],
                ["المقاعد", active.seats],
              ].map(([k, val]) => (
                <div key={k} className="rounded-[10px] bg-bg p-2.5">
                  <div className="text-[12px] text-text-muted">{k}</div>
                  <b className="text-[14px]">{val}</b>
                </div>
              ))}
            </div>
            {active.code && (
              <div className="flex items-center justify-between rounded-[10px] bg-accent px-3 py-2.5 text-[13px] font-semibold">
                رمز الصعود — قله للسائق
                <b className="text-[22px] tracking-[4px]">{active.code}</b>
              </div>
            )}
            <button
              className="danger"
              disabled={action.isPending}
              onClick={cancel}
            >
              إلغاء الحجز
            </button>
          </section>
        ) : r ? (
          <section className="panel text-center">
            {r.status === "boarded" && <Logo className="size-12 self-center" />}
            <h1 className="text-[20px] font-bold">
              {riding && bus
                ? `أنت على متن ${bus.code}`
                : r.status === "boarded"
                  ? "رحلة سعيدة"
                  : r.status === "cancelled"
                    ? "تم إلغاء الحجز"
                    : "لم تحضر"}
            </h1>
            <p className="small">
              {next && nextStop
                ? `الموقف التالي: ${nextStop.name} · يصل خلال ${formatEta(next.etaSeconds)}`
                : r.status === "boarded"
                  ? "أكّد السائق صعودك، ومقعدك صار محسوباً كمشغول."
                  : "تحرر مقعدك فوراً لراكب آخر."}
            </p>
            <button
              className="btn"
              onClick={() => {
                setDismiss(r.id);
                setStop(0);
              }}
            >
              حجز جديد
            </button>
          </section>
        ) : (
          line &&
          data &&
          (stop === 0 ? (
            <>
              <h1 className="text-[20px] font-bold">اختر موقفك</h1>
              <SegmentedControl<number>
                label="الخط"
                options={ls.map((x, i) => ({ label: x.name, value: i }))}
                value={index}
                onChange={setIndex}
              />
              {line.stops.map((s) => (
                <button
                  key={s.id}
                  className="rowcard min-h-[52px] rounded-xl text-right"
                  onClick={() => setStop(s.id)}
                >
                  <StopMarker color={lineStyle(index).color} />
                  <span className="grow text-[15px] font-semibold">
                    {s.name}
                  </span>
                  <span className="text-[12px] text-text-muted">
                    {incoming(s.id).length} قادمة
                  </span>
                </button>
              ))}
            </>
          ) : (
            <>
              <button className="link self-start" onClick={() => setStop(0)}>
                ‹ تغيير الموقف
              </button>
              <h1 className="text-[20px] font-bold">
                السرافيس القادمة إلى{" "}
                {line.stops.find((s) => s.id === stop)?.name}
              </h1>
              {data.banned > Date.now() ? (
                <p>
                  لا يمكنك الحجز حتى{" "}
                  {new Date(data.banned).toLocaleString("ar")} بسبب تكرار عدم
                  الحضور.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between text-[14px] font-semibold">
                    عدد المقاعد
                    <div className="w-28">
                      <SegmentedControl<number>
                        label="عدد المقاعد"
                        options={[1, 2].map((value) => ({
                          value,
                          label: String(value),
                        }))}
                        value={seats}
                        onChange={setSeats}
                      />
                    </div>
                  </div>
                  {!incoming(stop).length && (
                    <p className="small">لا توجد سرافيس قادمة حالياً</p>
                  )}
                  {incoming(stop).map(({ x, a }) => (
                    <div key={x.id} className="rowcard">
                      <div className="grow">
                        <b>{x.code}</b>
                        <p className="small">
                          يصل خلال {formatEta(a.etaSeconds)} · بعد {a.stopsAway}{" "}
                          مواقف
                        </p>
                      </div>
                      <SeatBadge free={x.free} />
                      <button
                        className="btn"
                        disabled={action.isPending || x.free < seats}
                        onClick={() => {
                          setSelected(0);
                          action.mutate({
                            data: {
                              action: "reserve",
                              vehicleId: x.id,
                              stopId: stop,
                              seats,
                            },
                          });
                        }}
                      >
                        احجز
                      </button>
                    </div>
                  ))}
                </>
              )}
            </>
          ))
        )}
      </main>
    </div>
  );
}
