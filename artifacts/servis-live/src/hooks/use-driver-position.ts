import { useEffect, useState } from "react";
import { performAction } from "@workspace/api-client-react";

export function useDriverPosition(vehicleId?: number) {
  const [error, setError] = useState(false);
  useEffect(() => {
    setError(false);
    if (!vehicleId) return;
    const geo = navigator.geolocation;
    if (!geo) {
      setError(true);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let latest: GeolocationPosition | undefined;
    let sending = false;
    let started = false;
    const unavailable = () => {
      if (signal.aborted) return;
      latest = undefined;
      setError(true);
    };
    async function send() {
      if (signal.aborted || sending) return;
      // Don't extend the server timeout by replaying an old fix.
      if (!latest || Date.now() - latest.timestamp >= 3000) {
        // A stationary device may only emit watch events on movement.
        sending = true;
        geo.getCurrentPosition(
          (p) => {
            sending = false;
            if (signal.aborted) return;
            if (Date.now() - p.timestamp >= 3000) return unavailable();
            latest = p;
            void send();
          },
          () => {
            sending = false;
            unavailable();
          },
          options,
        );
        return;
      }
      sending = true;
      const { latitude: lat, longitude: lng } = latest.coords;
      try {
        await performAction(
          { action: "position", vehicleId, lat, lng },
          { signal },
        );
        if (!signal.aborted) setError(false);
      } catch {
        if (!signal.aborted) setError(true);
      } finally {
        sending = false;
      }
    }
    const options = { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 };
    let timer: number | undefined;
    const watch = geo.watchPosition(
      (position) => {
        if (signal.aborted) return;
        latest = position;
        if (!started) {
          started = true;
          void send();
          timer = window.setInterval(send, 3000);
        }
      },
      unavailable,
      options,
    );
    return () => {
      controller.abort();
      geo.clearWatch(watch);
      window.clearInterval(timer);
    };
  }, [vehicleId]);
  return error;
}
