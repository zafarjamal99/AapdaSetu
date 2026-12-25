import { useAlerts } from "./Participation";
import { createRoot } from "react-dom/client";
import {
  StrictMode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Ambulance,
  CheckCircle2,
  CircleAlert,
  CloudSun,
  Hospital,
  Image,
  LogOut,
  MapPinned,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Route,
  ShieldCheck,
  Siren,
  Sun,
  Truck,
  WifiOff,
  X,
} from "lucide-react";
import Auth, { Brand } from "./Auth";
import {
  api,
  ApiError,
  canDispatch,
  problem,
  roles,
  stamp,
  useAction,
  type Context,
  type Point,
  type Snapshot,
  type User,
} from "./api";
import { offlineAccount, rememberAccount, useQueue } from "./offline";
import { Blank, ErrorMessage, Loading } from "./common";
import { Incidents, Report } from "./Incidents";
import { Administration, Dispatch, Fleet, Hospitals } from "./Operations";
import { Routes, Weather, ImageReview } from "./Intelligence";
import "./styles.css";

const pages = [
  { id: "incidents", label: "Incidents", icon: MapPinned },
  { id: "hospitals", label: "Hospitals", icon: Hospital },
  { id: "fleet", label: "Rescue fleet", icon: Truck, operator: true },
  { id: "dispatch", label: "Dispatch", icon: Ambulance, operator: true },
  { id: "routes", label: "Routes", icon: Route },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "vision", label: "Image review", icon: Image },
  { id: "admin", label: "Administration", icon: ShieldCheck, admin: true },
];
const expired = "Session ended. Sign in again to continue.";
const initialTheme = () => {
  try {
    return localStorage.getItem("theme") === "dark";
  } catch {
    return false;
  }
};

function Workspace({
  user,
  leave,
  verify,
}: {
  user: User;
  leave: () => void;
  verify: () => void;
}) {
  const alerts = useAlerts(user.id);
  const [page, setPage] = useState(location.hash.slice(1));
  const [drawer, setDrawer] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const closeMenu = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const [dark, setDark] = useState(initialTheme);
  const [report, setReport] = useState<"sos" | "report">();
  const [message, tell] = useState("");
  const [snapshot, setSnapshot] = useState<Partial<Snapshot>>();
  const [last, setLast] = useState("");
  const [route, setRoute] = useState<{ start?: Point; end: Point }>();
  const [error, setError] = useState("");
  const [version, update] = useState(0);
  const [loading, setLoading] = useState(false);
  const latest = useRef<Partial<Snapshot>>({});
  const refresh = useCallback(() => update((v) => v + 1), []);
  const logout = useAction();
  const queue = useQueue(user.id);
  const allowed = pages.filter(
    (p) =>
      (!p.admin || user.role === "admin") && (!p.operator || canDispatch(user)),
  );
  const selected = page ? allowed.find((p) => p.id === page) : allowed[0];
  const current = selected ?? { id: "unavailable", label: "Page unavailable" };

  useLayoutEffect(() => {
    if (drawer) closeMenu.current?.focus();
    else if (wasOpen.current) menuToggle.current?.focus();
    wasOpen.current = drawer;
  }, [drawer]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 931px)");
    const resize = () => {
      if (wide.matches) setDrawer(false);
    };
    wide.addEventListener("change", resize);
    return () => wide.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    const navigate = () => {
      setPage(location.hash.slice(1));
      setDrawer(false);
    };
    window.addEventListener("hashchange", navigate);
    window.addEventListener("online", verify);
    window.addEventListener("reportsynced", refresh);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("online", verify);
      window.removeEventListener("reportsynced", refresh);
    };
  }, [refresh, verify]);
  useEffect(() => {
    document.title = current.label + " · AapdaSetu";
  }, [current.label]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => tell(""), 12000);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    let current = true;
    const active = new Set<keyof Snapshot>();
    const refreshed = new Map<keyof Snapshot, number>();
    const failures = new Map<keyof Snapshot, string>();
    async function refreshSection<K extends keyof Snapshot>(section: K) {
      if (active.has(section)) return;
      active.add(section);
      if (section === "incidents") setLoading(true);
      try {
        const rows = await api<Snapshot[K]>(
          "/" + section,
          "GET",
          undefined,
          user.id,
        );
        if (!current) return;
        const previous = latest.current;
        const next = { ...previous, [section]: rows };
        latest.current = next;
        setSnapshot(next);
        refreshed.set(section, performance.now());
        failures.delete(section);
        if (section !== "incidents") return;
        const incidents = next.incidents!;
        setLast(new Date().toISOString());
        if (previous.incidents) {
          const known = new Map(
            previous.incidents.map((i) => [i.id, i.status]),
          );
          const changed = incidents.filter((i) => known.get(i.id) !== i.status);
          const sos = changed.filter((i) => i.sos && i.status === "reported");
          if (sos.length && canDispatch(user))
            tell(
              sos.length +
                " new SOS " +
                (sos.length === 1 ? "report" : "reports") +
                " awaiting review.",
            );
          else if (changed.length)
            tell(
              "Incident #" +
                changed[0].id +
                " · " +
                changed[0].status.replace("_", " ") +
                (changed.length > 1
                  ? " and " + (changed.length - 1) + " more changes."
                  : ""),
            );
        }
      } catch (e) {
        if (current) {
          if (e instanceof ApiError && e.status === 403) verify();
          failures.set(section, section + ": " + problem(e));
        }
      } finally {
        active.delete(section);
        if (current) {
          if (section === "incidents") setLoading(false);
          setError(Array.from(failures.values()).join(" "));
        }
      }
    }
    function sync(all = true, navigating = false) {
      if (!navigator.onLine) return;
      function request(section: keyof Snapshot) {
        // Route switches can reuse a fresh snapshot. Explicit refresh always checks again.
        const lastRead = refreshed.get(section);
        if (
          navigating &&
          lastRead !== undefined &&
          performance.now() - lastRead < 20000
        )
          return;
        void refreshSection(section);
      }
      request("incidents");
      const view = location.hash.slice(1) || "incidents";
      if (all || ["incidents", "hospitals", "dispatch"].includes(view))
        request("hospitals");
      if (all || view === "routes") request("hazards");
      if (
        canDispatch(user) &&
        (all || ["incidents", "fleet", "dispatch"].includes(view))
      )
        request("vehicles");
      if (
        user.role === "admin" &&
        (all || ["admin", "fleet", "hospitals"].includes(view))
      )
        request("users");
    }
    sync();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") sync(false);
    }, 30000);
    const entered = () => sync(false, true);
    window.addEventListener("hashchange", entered);
    const visible = () => {
      if (document.visibilityState === "visible") sync();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      current = false;
      clearInterval(interval);
      window.removeEventListener("hashchange", entered);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [user, version, verify, queue.online]);
  const navigate = (id: string) => {
    location.hash = id;
    setPage(id);
    setDrawer(false);
  };
  const data: Context = {
    user,
    refresh,
    tell,
    openRoutes: (end, start) => {
      setRoute({ end, start });
      navigate("routes");
    },

    incidents: [],
    hospitals: [],
    vehicles: [],
    users: [],
    hazards: [],
    ...snapshot,
  };

  function content() {
    if (!selected)
      return (
        <section className="disconnected">
          <p>Page not found or unavailable for your account.</p>
          <button onClick={() => navigate("incidents")}>Open incidents</button>
        </section>
      );
    if (current.id === "vision") return <ImageReview data={data} />;
    if (current.id === "weather") return <Weather data={data} />;
    const sections: Record<string, (keyof Snapshot)[]> = {
      hospitals: ["hospitals"],
      fleet: ["vehicles", "incidents"],
      dispatch: ["incidents", "vehicles", "hospitals"],
      admin: ["users"],
      routes: ["hazards"],
    };
    if (
      (sections[current.id] ?? ["incidents"]).some((name) => !snapshot?.[name])
    )
      return queue.online && !error ? (
        <Loading label="Fetching records…" />
      ) : (
        <section className="disconnected">
          <Blank
            icon={<WifiOff />}
            title={queue.online ? "Records unavailable" : "Working offline"}
          >
            You can still prepare a report. Keep this app open when you
            reconnect so pending reports can sync.
          </Blank>
          <button onClick={() => setReport("report")}>
            <Plus />
            New report
          </button>
          <button className="text" onClick={() => navigate("weather")}>
            Check saved weather
          </button>
        </section>
      );
    switch (current.id) {
      case "hospitals":
        return <Hospitals data={data} />;
      case "fleet":
        return <Fleet data={data} />;
      case "dispatch":
        return <Dispatch data={data} />;
      case "admin":
        return <Administration data={data} />;
      case "routes":
        return <Routes data={data} initial={route} />;
      default:
        return (
          <Incidents
            alerts={alerts}
            data={data}
            report={() => setReport("report")}
          />
        );
    }
  }
  return (
    <div
      className="workspace"
      data-theme={dark ? "dark" : "light"}
      onKeyDown={(e) => {
        if (e.key === "Escape") setDrawer(false);
      }}
    >
      {drawer && (
        <button
          className="scrim"
          tabIndex={-1}
          aria-label="Close navigation"
          onClick={() => setDrawer(false)}
        />
      )}
      <aside className={"rail" + (drawer ? " open" : "")} id="rail">
        <div className="spread">
          <Brand />
          <button
            type="button"
            ref={closeMenu}
            className="mobile icon plain"
            aria-label="Close menu"
            onClick={() => setDrawer(false)}
          >
            <X />
          </button>
        </div>
        <nav aria-label="Workspace">
          {allowed.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-current={current.id === id ? "page" : undefined}
              onClick={() => navigate(id)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>
        <div className="rail-foot">
          <button
            onClick={() => {
              setDark(!dark);
              try {
                localStorage.setItem("theme", dark ? "light" : "dark");
              } catch {
                tell("Theme changed for this session only.");
              }
            }}
          >
            {dark ? <Sun /> : <Moon />}
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <div className="identity">
            <strong>{roles[user.role]}</strong>
            <span title={user.email}>
              {user.email || "Offline account #" + user.id}
            </span>
          </div>
          <button
            disabled={logout.busy}
            onClick={() =>
              logout.run(async () => {
                if (
                  queue.pending &&
                  !window.confirm(
                    queue.memoryOnly
                      ? "Items in memory can be lost when you close this tab. Sign out before syncing?"
                      : "Unsent reports and photos stay on this device until you sign in again and sync. Sign out?",
                  )
                )
                  return;
                await api("/logout", "POST", undefined, user.id);
                leave();
              })
            }
          >
            <LogOut />
            Sign out
          </button>
          <ErrorMessage message={logout.error} />
        </div>
      </aside>
      <main className="surface" inert={drawer}>
        <header>
          <button
            ref={menuToggle}
            className="mobile icon plain"
            aria-label="Open menu"
            aria-controls="rail"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <Menu />
          </button>
          <h1>{current.label}</h1>
          <div className="actions">
            <span className="muted fresh">
              {!queue.online
                ? "Offline"
                : error
                  ? "Refresh failed"
                  : last
                    ? "Updated " + new Date(last).toLocaleTimeString()
                    : ""}
            </span>
            <button
              aria-label="Refresh records"
              title={
                last
                  ? "Incidents last refreshed " + stamp(last)
                  : "Refresh records"
              }
              className="icon plain"
              disabled={loading || !queue.online}
              onClick={refresh}
            >
              <RefreshCw className={loading ? "spin" : ""} />
            </button>
            <button
              className="primary report"
              aria-label="Report incident"
              onClick={() => setReport("report")}
            >
              <Plus /> <span>Report incident</span>
            </button>
            <button className="danger" onClick={() => setReport("sos")}>
              <Siren />
              SOS
            </button>
          </div>
        </header>
        {alerts.notice && (
          <div role="status" className="queue">
            {alerts.notice} · Incidents → Community → Nearby
          </div>
        )}
        {(queue.pending > 0 || queue.error || !queue.online) && (
          <div className="queue" role="status">
            {!queue.online ? <WifiOff /> : <CircleAlert />}
            <div>
              {!queue.online ? "Offline. Displayed records may be stale. " : ""}
              {!!queue.pending && (
                <>
                  {queue.pending} pending.{" "}
                  {queue.memoryOnly
                    ? "Storage unavailable. Keep this tab open. Some items are only in memory."
                    : "Unsent reports and photos remain on this device until synced."}{" "}
                </>
              )}
              {queue.error}
            </div>
            {!!queue.pending && (
              <button
                disabled={queue.syncing || !queue.online}
                onClick={queue.retry}
              >
                {queue.syncing ? "Syncing…" : "Retry sync"}
              </button>
            )}
            {queue.rejected > 0 && (
              <button
                disabled={queue.syncing}
                onClick={() => {
                  if (
                    window.confirm(
                      "Permanently discard " +
                        queue.rejected +
                        " rejected items from this device?",
                    )
                  )
                    queue.discardRejected();
                }}
              >
                Discard failed items
              </button>
            )}
          </div>
        )}
        {error && queue.online && (
          <ErrorMessage
            message={
              error +
              (last ? " Incidents last refreshed " + stamp(last) + "." : "")
            }
          />
        )}
        {message && (
          <div className="toast" role="status">
            <CheckCircle2 />
            <div>{message}</div>
            <button
              className="icon plain"
              aria-label="Dismiss notification"
              onClick={() => tell("")}
            >
              <X />
            </button>
          </div>
        )}
        <div key={current.id} className="content">
          {content()}
        </div>
        {report && (
          <Report
            data={data}
            sos={report === "sos"}
            close={() => setReport(undefined)}
          />
        )}
      </main>
    </div>
  );
}

function App() {
  const [user, setUser] = useState<User | null>();
  const [message, setMessage] = useState("");
  const leave = useCallback((notice = "") => {
    rememberAccount(null);
    try {
      localStorage.removeItem("saved-weather");
    } catch {
      notice =
        "Could not remove device data. Clear site storage on a shared device.";
    }
    setMessage(notice);
    setUser(null);
    history.replaceState(null, "", location.pathname);
  }, []);
  const enter = useCallback((u: User) => {
    rememberAccount(u);
    setUser((old) =>
      old?.id === u.id && old?.role === u.role && old.email === u.email
        ? old
        : u,
    );
  }, []);
  const check = useCallback(async () => {
    try {
      enter(await api<User>("/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) leave();
      else {
        setUser(offlineAccount());
        setMessage(
          "Could not check your session. Reconnect and sign in to continue.",
        );
      }
    }
  }, [enter, leave]);
  useEffect(() => {
    check();
    const expire = () => leave(expired);
    window.addEventListener("sessionexpired", expire);
    return () => window.removeEventListener("sessionexpired", expire);
  }, [check, leave]);
  if (user === undefined) return <Loading label="Checking your session…" />;
  return user ? (
    <Workspace
      key={user.id + "-" + user.role}
      user={user}
      leave={leave}
      verify={check}
    />
  ) : (
    <Auth enter={enter} message={message} />
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
