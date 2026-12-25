import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { BusIcon } from "./icons";
import type { Stop, Booking, ActionInput } from "@workspace/api-client-react";
function BottomSheet({
  target,
  source,
  close,
  send,
  busy,
}: {
  target: Stop;
  source: string;
  close: () => void;
  send: (data: Partial<ActionInput>) => void;
  busy: boolean;
}) {
  const el = useRef<HTMLDivElement>(null),
    [point, setPoint] = useState<L.LatLng>(),
    [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (source !== "virtual" || !el.current) return;
    const map = L.map(el.current).setView([target.lat, target.lng], 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
    }).addTo(map);
    L.circleMarker([target.lat, target.lng], {
      radius: 9,
      color: "var(--color-primary)",
      fillOpacity: 1,
      interactive: false,
    })
      .addTo(map)
      .bindTooltip(target.name, { permanent: true, direction: "top" });
    let pin: L.CircleMarker | undefined;
    map.on("click", (e) => {
      setPoint(e.latlng);
      pin?.remove();
      pin = L.circleMarker(e.latlng, {
        color: "var(--color-secondary)",
        radius: 6,
        interactive: false,
      })
        .addTo(map)
        .bindTooltip("أنا هنا", { permanent: true, direction: "bottom" });
    });
    return () => {
      map.remove();
    };
  }, [target, source]);
  function locate() {
    if (source === "virtual") {
      if (point) send({ lat: point.lat, lng: point.lng });
      return;
    }
    if (!navigator.geolocation) return send({ unavailable: true });
    setWaiting(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) =>
        send({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy }),
      () => send({ unavailable: true }),
      { timeout: 10000, enableHighAccuracy: true },
    );
  }
  return (
    <div className="absolute inset-0 z-20 flex items-end bg-elevated/55">
      <section
        role="dialog"
        className="flex max-h-full w-full flex-col gap-3 overflow-auto rounded-t-[20px] bg-surface px-4 pt-5 pb-7"
      >
        <h2 className="text-[18px] font-bold">نتحقق من موقعك</h2>
        {source === "virtual" ? (
          <>
            <p className="small">
              مصدر الموقع الآن: <b>افتراضي</b>. حدّد مكانك بضغطة على الخريطة.
            </p>
            <div dir="ltr" ref={el} className="h-60 shrink-0 rounded-xl" />
          </>
        ) : (
          <p className="small">سيُطلب موقع الهاتف للتحقق من قربك من الموقف.</p>
        )}
        <button
          className="btn h-[52px]"
          disabled={busy || waiting || (source === "virtual" && !point)}
          onClick={locate}
        >
          {waiting ? "جارٍ التحقق…" : "أنا هنا"}
        </button>
        <button className="link" disabled={waiting} onClick={close}>
          إغلاق
        </button>
      </section>
    </div>
  );
}
export default function NotificationBanner({
  bus,
  eta,
  r,
  target,
  source,
  cancel,
  submit,
  busy,
}: {
  bus: string;
  eta: number;
  r: Booking;
  target: Stop;
  source: string;
  cancel: () => void;
  submit: (d: ActionInput) => void;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <section
        role="status"
        className="absolute inset-x-3 top-16 z-10 flex flex-col gap-2.5 rounded-2xl bg-elevated px-4 py-3.5 text-surface shadow-lg"
      >
        <b className="flex items-center gap-2 text-[15px]">
          <BusIcon size={20} className="text-accent" />
          {bus}{" "}
          {eta
            ? `على بعد ${Math.ceil(eta / 60)} دقيقة من موقفك`
            : "في موقفك الآن"}
        </b>
        <p className="text-[14px]">
          رمز صعودك: <b className="text-[20px] tracking-[3px]">{r.code}</b>
        </p>
        <div className="flex gap-2">
          <button
            className="btn flex-1"
            disabled={busy}
            onClick={() => setOpen(true)}
          >
            ✓ أنا بالموقف
          </button>
          <button
            className="flex-1 rounded-[10px] border border-text-2 text-[14px] font-bold"
            disabled={busy}
            onClick={cancel}
          >
            ✗ ألغِ حجزي
          </button>
        </div>
      </section>
      {open && (
        <BottomSheet
          key={source}
          target={target}
          source={source}
          busy={busy}
          close={() => setOpen(false)}
          send={(point) => {
            setOpen(false);
            submit({
              action: "confirm",
              id: r.id,
              vehicleId: r.vehicleId,
              source,
              ...point,
            });
          }}
        />
      )}
    </>
  );
}
