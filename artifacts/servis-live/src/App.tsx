import { useCallback, useEffect, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import {
  driverHeartbeat,
  getGetSessionQueryKey,
  useGetSession,
  useLogout,
  type SessionUser,
} from "@workspace/api-client-react";
import { Redirect, Route, Switch, Router as WouterRouter } from "wouter";
import Admin from "@/pages/admin";
import Login from "@/pages/login";
import Passenger from "@/pages/passenger";
import Driver from "@/pages/driver";

const queryClient = new QueryClient();

const HEARTBEAT_MS = 15_000;
const VEHICLE_LOST = "انتهى حجز المركبة، اختر مركبة من جديد";

function useDriverHeartbeat(user: SessionUser | null, onLost: () => void) {
  const driverId = user?.role === "driver" ? user.id : null;
  const hasVehicle = user?.vehicleId != null;
  useEffect(() => {
    if (driverId === null) return;
    if (!hasVehicle) {
      onLost();
      return;
    }
    let active = true;
    const beat = () => {
      driverHeartbeat().catch((error: { status?: number }) => {
        // Network blips are retried on the next beat.
        if (active && (error.status === 409 || error.status === 401)) onLost();
      });
    };
    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    // Timers are throttled in background tabs, so beat again on return.
    document.addEventListener("visibilitychange", beat);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [driverId, hasVehicle, onLost]);
}

function Screens() {
  const client = useQueryClient();
  const session = useGetSession();
  const [notice, setNotice] = useState<string | null>(null);
  const { mutate: logout } = useLogout({
    mutation: {
      onSuccess: () => {
        client.removeQueries({
          predicate: (q) => q.queryKey[0] !== getGetSessionQueryKey()[0],
        });
        client.setQueryData(getGetSessionQueryKey(), { user: null });
      },
    },
  });
  const user = session.data?.user ?? null;

  const onVehicleLost = useCallback(() => {
    setNotice(VEHICLE_LOST);
    logout();
  }, [logout]);
  useDriverHeartbeat(user, onVehicleLost);

  useEffect(() => {
    if (user && !(user.role === "driver" && user.vehicleId === null))
      setNotice(null);
  }, [user]);

  if (session.isPending) return <p className="p-4">جارٍ التحميل…</p>;
  if (session.isError) {
    return (
      <div className="p-4">
        <p className="mb-4">تعذّر الاتصال بالخادم</p>
        <button
          type="button"
          onClick={() => session.refetch()}
          className="h-12 rounded-xl border border-border-strong bg-surface px-4"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <Switch>
        <Route path="/login">
          <Login notice={notice} />
        </Route>
        <Route>
          <Redirect to="/login" replace />
        </Route>
      </Switch>
    );
  }

  // Each role can reach only its own screen; every other path redirects there.
  return (
    <Switch>
      <Route path={`/${user.role}`}>
        {user.role === "passenger" ? (
          <Passenger name={user.name} onLogout={() => logout()} />
        ) : user.role === "admin" ? (
          <Admin onLogout={() => logout()} />
        ) : (
          <Driver id={user.vehicleId} onLogout={() => logout()} />
        )}
      </Route>
      <Route>
        <Redirect to={`/${user.role}`} replace />
      </Route>
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Screens />
      </WouterRouter>
    </QueryClientProvider>
  );
}
