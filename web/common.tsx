import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ChevronLeft,
  Crosshair,
  AlertTriangle,
  LoaderCircle,
  X,
} from "lucide-react";
import {
  api,
  locate,
  problem,
  stamp,
  useAction,
  words,
  type Entry,
  type Point,
} from "./api";
import type { GeoProps } from "./GeoMap";
const LazyMap = lazy(() => import("./GeoMap"));
export function GeoMap(props: GeoProps) {
  return (
    <Suspense fallback={<Loading />}>
      <LazyMap {...props} />
    </Suspense>
  );
}

export function ErrorMessage({ message }: { message?: string }) {
  return message ? (
    <p className="error" role="alert">
      <AlertTriangle />
      {message}
    </p>
  ) : null;
}
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" />
      {label}
    </div>
  );
}
export function Blank({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="blank">
      <div>{icon}</div>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Dialog({
  title,
  close,
  children,
  busy = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog-title">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon plain"
          disabled={busy}
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Submit({
  busy,
  children,
  danger = false,
}: {
  busy: boolean;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      className={danger ? "danger" : "primary"}
    >
      {busy ? <LoaderCircle className="spin" /> : null}
      {children}
    </button>
  );
}

export type LocationFields = { lat: string; lng: string };
export const fields = (p?: Point) =>
  p ? { lat: String(p.lat), lng: String(p.lng) } : { lat: "", lng: "" };
export function toPoint(f: LocationFields) {
  if (
    !f.lat.trim() ||
    !f.lng.trim() ||
    !Number.isFinite(+f.lat) ||
    !Number.isFinite(+f.lng) ||
    Math.abs(+f.lat) > 90 ||
    Math.abs(+f.lng) > 180
  )
    return undefined;
  return { lat: +f.lat, lng: +f.lng };
}
export function Position({
  value,
  change,
  label = "",
  locatable = true,
}: {
  value: LocationFields;
  change: (f: LocationFields) => void;
  label?: string;
  locatable?: boolean;
}) {
  const action = useAction();
  const current = useRef(value);
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    current.current = value;
  }, [value]);
  return (
    <>
      <div className="row">
        <label>
          {label}Latitude
          <input
            value={value.lat}
            type="number"
            min="-90"
            max="90"
            step="any"
            required
            onChange={(e) => change({ ...value, lat: e.target.value })}
          />
        </label>
        <label>
          {label}Longitude
          <input
            value={value.lng}
            type="number"
            min="-180"
            max="180"
            step="any"
            required
            onChange={(e) => change({ ...value, lng: e.target.value })}
          />
        </label>
      </div>
      {locatable && (
        <button
          ref={button}
          type="button"
          disabled={action.busy}
          className="text"
          onClick={() =>
            action.run(async () => {
              const location = await locate();
              if (
                current.current === value &&
                button.current &&
                !button.current.closest("fieldset[disabled]")
              )
                change(fields(location));
            })
          }
        >
          <Crosshair />
          {action.busy ? "Locating…" : "Use my location"}
        </button>
      )}
      {action.error && (
        <ErrorMessage
          message={action.error + " You can enter a point manually."}
        />
      )}
    </>
  );
}
export function Picker({
  value,
  change,
}: {
  value: LocationFields;
  change: (v: LocationFields) => void;
}) {
  const point = toPoint(value);
  return (
    <div className="stack small-gap">
      <div className="mini-map">
        <GeoMap
          focus={point}
          points={point ? [{ ...point, label: "Selected location" }] : []}
          pick={(p) => change(fields(p))}
        />
      </div>
      <Position value={value} change={change} />
    </div>
  );
}
export function Back({
  onClick,
  label = "Back",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <button type="button" className="text" onClick={onClick}>
      <ChevronLeft />
      {label}
    </button>
  );
}

export function History({
  path,
  accountId,
  updatedAt,
}: {
  path: string;
  accountId: number;
  updatedAt?: string | object;
}) {
  const [events, setEvents] = useState<Entry[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    setError("");
    api<Entry[]>(path, "GET", undefined, accountId)
      .then((r) => {
        if (current) setEvents(r);
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [path, accountId, updatedAt]);
  if (error) return <ErrorMessage message={error} />;
  if (!events) return <Loading />;
  return (
    <ol className="history">
      {events.length === 0 && <li>No events recorded.</li>}
      {events.map((e) => (
        <li key={e.id}>
          <strong>
            {words(e.action)}
            {path === "/audit" && " · " + words(e.entity) + " #" + e.entity_id}
          </strong>
          <p className="muted">
            {stamp(e.created_at)} ·{" "}
            {e.actor_id == null ? "Maintenance CLI" : "Account #" + e.actor_id}
          </p>
          {Object.entries(e.changes ?? {}).map(([k, v]) => (
            <p key={k}>
              {words(k)} ·{" "}
              {typeof v === "object" ? JSON.stringify(v) : String(v)}
            </p>
          ))}
        </li>
      ))}
    </ol>
  );
}

export function fileOK(file: File, max: number) {
  if (
    !["image/jpeg", "image/png"].includes(file.type) ||
    file.size > max * 1048576
  )
    throw new Error("Select a JPEG or PNG file up to " + max + " MiB.");
}
