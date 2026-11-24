import { lazy, Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Navigate,
  useLocation,
} from "react-router-dom";
import { registerSW } from "virtual:pwa-register";
import { Layout } from "../components/Layout";
import { IdentityProvider, useIdentity } from "../features/auth/identity";
import { StoreProvider, useStore } from "./Store";
import { AuthPage } from "../features/auth/AuthPage";
import { Home } from "../features/home/Home";
import { Plan } from "../features/calendar/Plan";
import { NewRoutine, RoutinePage } from "../features/routines/Routines";
import { Library } from "../features/exercises/Library";
import { Detail } from "../features/exercises/Detail";
import { Custom } from "../features/exercises/Custom";
import { Drafts, Workout } from "../features/workouts/Workout";
import { Settings } from "../features/settings/Settings";
import { applyTheme } from "../lib/theme";
import { readGuest } from "./GuestSettings";
const Progress = lazy(() => import("../features/progress/Progress"));
applyTheme(readGuest());
function Private({ children }: { children: React.ReactNode }) {
  const s = useStore(),
    l = useLocation();
  useEffect(() => {
    if (s.auth.ready && !s.db)
      sessionStorage.setItem("gymbunny:return", l.pathname + l.search);
  }, [s.db, s.auth.ready, l]);
  if (!s.auth.ready) return <p>Opening account…</p>;
  return s.db ? <>{children}</> : <Navigate to="/auth" replace />;
}
function Shell() {
  const s = useStore();
  const [update, setUpdate] = useState<
    ((reload?: boolean) => Promise<void>) | null
  >(null);
  useEffect(() => {
    const reload = registerSW({
      onNeedRefresh() {
        setUpdate(() => reload);
      },
    });
    if (s.db) void navigator.storage?.persist?.().catch(() => {});
  }, [s.db]);
  return (
    <>
      {s.error && (
        <div role="alert" className="notice">
          {s.error} <button onClick={s.clearError}>Dismiss</button>
        </div>
      )}
      {update &&
        !s.sync.count &&
        !s.loading &&
        !s.rows.some(
          (r) =>
            !r.deleted &&
            r.kind === "session" &&
            "state" in r.data &&
            r.data.state === "active",
        ) && (
          <button className="notice" onClick={() => void update(true)}>
            Update available · reload
          </button>
        )}
      <Layout />
    </>
  );
}
function Pages() {
  const { db } = useIdentity();
  return (
    <StoreProvider key={db?.owner ?? "guest"}>
      <Suspense fallback={<p>Loading…</p>}>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="auth" element={<AuthPage />} />
            <Route path="plan" element={<Plan />} />
            <Route path="exercises" element={<Library />} />
            <Route path="exercises/:id" element={<Detail />} />
            <Route path="progress" element={<Progress />} />
            <Route path="settings" element={<Settings />} />
            {[
              ["routine/new", <NewRoutine />],
              ["routine/:id", <RoutinePage />],
              ["workouts", <Drafts />],
              ["workout/:id", <Workout />],
              ["exercises/new", <Custom />],
              ["exercises/:id/edit", <Custom />],
            ].map(([p, page]) => (
              <Route
                key={String(p)}
                path={String(p)}
                element={<Private>{page}</Private>}
              />
            ))}
            <Route
              path="*"
              element={
                <Link className="link" to="/">
                  Page unavailable · Return home
                </Link>
              }
            />
          </Route>
        </Routes>
      </Suspense>
    </StoreProvider>
  );
}
export function App() {
  return (
    <BrowserRouter>
      <IdentityProvider>
        <Pages />
      </IdentityProvider>
    </BrowserRouter>
  );
}
