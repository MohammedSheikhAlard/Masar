import { useEffect, useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Line, LiveVehicle } from "@workspace/api-client-react";
import StopMarker from "@/components/StopMarker";
import VehicleMarker from "@/components/VehicleMarker";
import { lineStyle } from "@/lib/lines";

/** Matches the poll interval, so a marker arrives as the next update lands. */
const TWEEN_MS = 1000;

interface Tracked {
  marker: L.Marker;
  free: number;
  from: L.LatLng;
  to: L.LatLng;
  start: number;
}

const icon = (html: string, size: number) =>
  L.divIcon({ className: "map-icon", html, iconSize: [size, size] });

export default function LiveMap({
  lineId,
  follow,
  showPosition = false,
  busy = "",
  chosen,
  onStop,
  booked,
  lines,
  vehicles,
  onSelect,
  stopLabels = false,
  lineWidth,
  className,
}: {
  lineId?: number;
  follow?: number;
  showPosition?: boolean;
  busy?: string;
  chosen?: number;
  onStop?: (i: number, id: number) => void;
  booked?: number;
  lines: Line[] | undefined;
  vehicles: LiveVehicle[] | undefined;
  onSelect: (vehicleId: number) => void;
  stopLabels?: boolean;
  lineWidth: number;
  className: string;
}) {
  const element = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tracked = useRef(new Map<number, Tracked>());
  const pick = useRef(onStop);
  pick.current = onStop;
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    const map = L.map(element.current!, { zoomSnap: 0.25 }).setView(
      [33.51, 36.29],
      12,
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap",
    }).addTo(map);
    mapRef.current = map;
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(element.current!);

    let frame = 0;
    const animate = (now: number) => {
      for (const t of tracked.current.values()) {
        const k = Math.min(1, (now - t.start) / TWEEN_MS);
        const current = t.marker.getLatLng();
        if (current.equals(t.to)) continue;
        t.marker.setLatLng([
          t.from.lat + (t.to.lat - t.from.lat) * k,
          t.from.lng + (t.to.lng - t.from.lng) * k,
        ]);
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    const markers = tracked.current;
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      markers.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !lines) return;
    const key = String(lineId ?? 0);
    const first = map.getContainer().dataset.fitted !== key;
    const layer = L.layerGroup().addTo(map);
    lines.forEach((line, index) => {
      if (lineId && line.id !== lineId) return;
      const { color, mapClass } = lineStyle(index);
      L.polyline(
        line.stops.map((s) => [s.lat, s.lng] as L.LatLngTuple),
        {
          weight: lineWidth,
          opacity: 1,
          className: mapClass,
          interactive: false,
        },
      ).addTo(layer);
      for (const stop of line.stops) {
        L.marker([stop.lat, stop.lng], {
          icon: icon(
            renderToStaticMarkup(
              <StopMarker
                selected={
                  chosen === stop.id ||
                  busy.split(",").includes(String(stop.id))
                }
                color={
                  busy.split(",").includes(String(stop.id))
                    ? "var(--color-error)"
                    : color
                }
              />,
            ),
            12,
          ),
          keyboard: false,
          zIndexOffset: -1000,
        })
          .on("click", () => pick.current?.(index, stop.id))
          .bindTooltip(stop.name, {
            permanent: stopLabels,
            direction: "bottom",
            offset: [0, 6],
            className: stopLabels ? "stop-label" : "",
          })
          .addTo(layer);
      }
    });
    const points = lines
      .filter((l) => !lineId || l.id === lineId)
      .flatMap((l) => l.stops.map((s) => [s.lat, s.lng] as L.LatLngTuple));
    if (first && points.length) {
      map.fitBounds(points, { padding: [28, 28] });
      map.getContainer().dataset.fitted = key;
    }
    return () => {
      layer.remove();
    };
  }, [lines, lineWidth, stopLabels, busy, chosen, lineId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !vehicles) return;
    const visible = new Set(vehicles.map((v) => v.id));
    for (const [id, t] of tracked.current) {
      if (!visible.has(id)) {
        t.marker.remove();
        tracked.current.delete(id);
      }
    }
    const markerIcon = (free: number, id: number) =>
      icon(
        renderToStaticMarkup(
          <VehicleMarker booked={id === booked} free={free} />,
        ),
        44,
      );
    const now = performance.now();
    for (const v of vehicles) {
      const to = L.latLng(v.lat, v.lng);
      let t = tracked.current.get(v.id);
      if (!t) {
        const marker = L.marker(to, {
          icon: markerIcon(v.free, v.id),
          title: v.code,
        })
          .on("click", () => select.current(v.id))
          .on("keypress", (e) => {
            if ((e as L.LeafletKeyboardEvent).originalEvent.key === "Enter")
              select.current(v.id);
          })
          .addTo(map);
        t = { marker, free: v.free, from: to, to, start: now };
        tracked.current.set(v.id, t);
        continue;
      }
      if (
        t.free !== v.free ||
        t.marker.getElement()?.dataset.booked !== String(booked === v.id)
      ) {
        t.marker.setIcon(markerIcon(v.free, v.id));
        t.free = v.free;
        const el = t.marker.getElement();
        if (el) el.dataset.booked = String(booked === v.id);
      }
      t.from = t.marker.getLatLng();
      t.to = to;
      t.start = now;
    }
  }, [vehicles, booked]);

  const ride =
    follow == null ? undefined : vehicles?.find((v) => v.id === follow);
  useEffect(() => {
    if (ride) mapRef.current?.panTo([ride.lat, ride.lng], { animate: false });
  }, [ride?.id, ride?.lat, ride?.lng, lines]);

  const locate = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const map = mapRef.current;
    const button = locate.current;
    if (!showPosition || !map || !button) return;
    button.disabled = true;
    const geo = navigator.geolocation;
    if (!geo) return;

    let active = true;
    let dot: L.CircleMarker | undefined;
    let circle: L.Circle | undefined;
    const clear = () => {
      dot?.remove();
      circle?.remove();
      dot = circle = undefined;
      button.disabled = true;
    };
    const center = () => {
      if (dot) map.panTo(dot.getLatLng());
    };
    button.addEventListener("click", center);
    const watch = geo.watchPosition(
      ({ coords }) => {
        if (!active) return;
        const point = L.latLng(coords.latitude, coords.longitude);
        const blue = "var(--color-primary)";
        circle ??= L.circle(point, {
          radius: coords.accuracy,
          color: blue,
          weight: 1,
          fillOpacity: 0.15,
          interactive: false,
        }).addTo(map);
        dot ??= L.circleMarker(point, {
          radius: 7,
          color: "var(--color-surface)",
          weight: 2,
          fillColor: blue,
          fillOpacity: 1,
          interactive: false,
        }).addTo(map);
        circle.setLatLng(point).setRadius(coords.accuracy);
        dot.setLatLng(point).bringToFront();
        button.disabled = false;
      },
      () => {
        if (active) clear();
      },
      { enableHighAccuracy: true },
    );
    return () => {
      active = false;
      geo.clearWatch(watch);
      button.removeEventListener("click", center);
      clear();
    };
  }, [showPosition]);

  // dir=ltr: Leaflet positions its panes assuming left-to-right.
  return (
    <>
      <div ref={element} dir="ltr" className={`isolate ${className}`} />
      {showPosition && (
        <button
          ref={locate}
          type="button"
          className="btn absolute right-3 top-3 shadow"
        >
          موقعي
        </button>
      )}
    </>
  );
}
