import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CloudRain,
  CloudSun,
  FileImage,
  MapPin,
  Plus,
  Route,
  Wind,
} from "lucide-react";
import {
  api,
  canDispatch,
  coords,
  stale,
  stamp,
  useAction,
  words,
  type Context,
  type Hazard,
  type Point,
} from "./api";
import {
  Blank,
  Dialog,
  ErrorMessage,
  fields,
  fileOK,
  GeoMap,
  Picker,
  Position,
  Submit,
  toPoint,
  type LocationFields,
} from "./common";

type Candidate = {
  distance_m: number;
  duration_s: number;
  points: Point[];
  hazards: Hazard[];
  blocked: boolean;
};
type RoadResult = { source: string; fetched_at: string; routes: Candidate[] };
type WeatherResult = {
  source: string;
  fetched_at: string;
  observed_at: string;
  stale: boolean;
  temperature_c: number;
  rain_mm: number;
  interval_minutes: number;
  wind_kmh: number;
  elevation_m: number | null;
  forecast: {
    date: string;
    min_c: number | null;
    max_c: number | null;
    rain_mm: number | null;
  }[];
  flood: {
    source: string;
    daily: { date: string; discharge_m3s: number | null }[];
    grid_lat: number;
    grid_lng: number;
    change_m3s: number | null;
  } | null;
};
type SavedWeather = { id: number; point: Point; report: WeatherResult };
type Detection = {
  label: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
};
type Analysis = {
  model: string;
  width: number;
  height: number;
  inference_ms: number;
  detections: Detection[];
};

function HazardForm({ data, close }: { data: Context; close: () => void }) {
  const [value, change] = useState(fields());
  const task = useAction();
  return (
    <Dialog title="Publish road notice" close={close} busy={task.busy}>
      <form
        className="inset stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          task.run(async () => {
            await api(
              "/hazards",
              "POST",
              {
                ...toPoint(value),
                description: form.get("description"),
                kind: form.get("kind"),
                radius_m: Number(form.get("radius")),
              },
              data.user.id,
            );
            data.refresh();
            close();
          });
        }}
      >
        <p>
          All signed-in users can see this notice and its location. Leave out
          personal information.
        </p>
        <div className="row">
          <label>
            Notice type
            <select name="kind">
              <option value="hazard">Hazard</option>
              <option value="closure">Closure</option>
            </select>
          </label>
          <label>
            Radius (m)
            <input name="radius" type="number" min="20" max="5000" required />
          </label>
        </div>
        <label>
          Description
          <input required name="description" maxLength={180} />
        </label>
        <Picker value={value} change={change} />
        <ErrorMessage message={task.error} />
        <Submit busy={task.busy}>Publish notice</Submit>
      </form>
    </Dialog>
  );
}

export function Routes({
  data,
  initial,
}: {
  data: Context;
  initial?: { start?: Point; end: Point };
}) {
  const [from, setFrom] = useState(fields(initial?.start));
  const [to, setTo] = useState(fields(initial?.end));
  const [pick, setPick] = useState<"start" | "end">("start");
  const [notices, setNotices] = useState(false);
  const [adding, setAdding] = useState(false);
  const [focus, setFocus] = useState<Point>();
  const [result, setResult] = useState<RoadResult>();
  const [checked, setChecked] = useState("");
  const [selected, setSelected] = useState(0);
  const task = useAction();
  const target = toPoint(to);
  const origin = toPoint(from);
  const record = data.hazards.map((h) => h.id).join(",");
  const markers = [
    ...(origin ? [{ ...origin, label: "Start" }] : []),
    ...(target
      ? [{ ...target, label: "Destination", kind: "destination" }]
      : []),
    ...data.hazards.map((h) => ({
      ...h,
      label: words(h.kind) + " · " + h.description,
      radius: h.radius_m,
      kind: "critical",
      select: () => {
        setNotices(true);
        setFocus(h);
      },
    })),
  ];
  function update(start: boolean, value: LocationFields) {
    if (task.busy) return;
    setResult(undefined);
    task.setError("");
    if (start) setFrom(value);
    else setTo(value);
    setFocus(toPoint(value));
  }
  return (
    <div className="split">
      <section className="panel">
        <div className="inset stack">
          <div className="tabs">
            <button aria-pressed={!notices} onClick={() => setNotices(false)}>
              Road routes
            </button>
            <button aria-pressed={notices} onClick={() => setNotices(true)}>
              Notices ({data.hazards.length})
            </button>
          </div>
          <ErrorMessage message={task.error} />
          {notices ? (
            <>
              {canDispatch(data.user) && (
                <button className="primary" onClick={() => setAdding(true)}>
                  <Plus />
                  Add road notice
                </button>
              )}
              {!data.hazards.length && (
                <Blank icon={<AlertTriangle />} title="No active road notices">
                  Local road coverage may be incomplete.
                </Blank>
              )}
            </>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  task.run(async () => {
                    setResult(undefined);
                    const response = await api<RoadResult>(
                      "/routes",
                      "POST",
                      { start: origin, end: target },
                      data.user.id,
                    );
                    setSelected(0);
                    setChecked(record);
                    setResult(response);
                    setFocus(undefined);
                  });
                }}
              >
                <fieldset className="stack" disabled={task.busy}>
                  <div className="stack small-gap">
                    <div className="spread">
                      <h3>Start</h3>
                      <button
                        type="button"
                        className="text"
                        aria-pressed={pick === "start"}
                        onClick={() => setPick("start")}
                      >
                        <MapPin />
                        Set start on map
                      </button>
                    </div>
                    <Position
                      value={from}
                      change={(v) => update(true, v)}
                      label="Start "
                    />
                  </div>
                  <div className="stack small-gap">
                    <div className="spread">
                      <h3>Destination</h3>
                      <button
                        type="button"
                        className="text"
                        aria-pressed={pick === "end"}
                        onClick={() => setPick("end")}
                      >
                        <MapPin />
                        Set end on map
                      </button>
                    </div>
                    <Position
                      value={to}
                      change={(v) => update(false, v)}
                      label="End "
                      locatable={false}
                    />
                  </div>
                  <small>
                    Both points go to the routing provider. Estimates start and
                    end on mapped roads within 500 m of each point. No route is
                    guaranteed safe.
                  </small>
                  <Submit busy={task.busy}>
                    <Route />
                    {result ? "Recalculate routes" : "Calculate routes"}
                  </Submit>
                </fieldset>
              </form>
              {result && (
                <>
                  <h2>Driving alternatives</h2>
                  {record !== checked && (
                    <p className="warning">
                      Road notices changed. Recalculate before reviewing these
                      estimates.
                    </p>
                  )}
                  {result.routes.map((r, index) => (
                    <button
                      className="route-choice"
                      aria-pressed={index === selected}
                      key={index}
                      onClick={() => {
                        setSelected(index);
                        setFocus(undefined);
                      }}
                    >
                      <strong>
                        Route {index + 1} · {(r.distance_m / 1000).toFixed(2)}{" "}
                        km · ~{Math.ceil(r.duration_s / 60)} min
                      </strong>
                      {r.blocked && (
                        <span className="danger-text">
                          Blocked by a reported closure
                        </span>
                      )}
                      {r.hazards.map((h) => (
                        <span key={h.id}>
                          {words(h.kind)} · {h.description}
                        </span>
                      ))}
                      {!r.hazards.length && (
                        <span>No published notices intersect this route.</span>
                      )}
                    </button>
                  ))}
                  <small>
                    Calculated {stamp(result.fetched_at)} ·{" "}
                    <a
                      href="https://www.openstreetmap.org/copyright"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {result.source}
                    </a>{" "}
                    ·{" "}
                    <a
                      href="https://www.openstreetmap.org/fixthemap"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Fix the map
                    </a>
                  </small>
                </>
              )}
            </>
          )}
        </div>
        {notices &&
          data.hazards.map((h) => (
            <article
              className={"record" + (focus === h ? " selected" : "")}
              key={h.id}
            >
              <strong>
                {words(h.kind)} · {h.radius_m} m
              </strong>
              <p>{h.description}</p>
              <span className="muted">{stamp(h.created_at)}</span>
              <button className="text" onClick={() => setFocus({ ...h })}>
                <MapPin />
                {coords(h)}
              </button>
              {canDispatch(data.user) && (
                <button
                  disabled={task.busy}
                  onClick={() => {
                    if (window.confirm("Clear this notice for all users?"))
                      task.run(async () => {
                        await api(
                          "/hazards/" + h.id,
                          "DELETE",
                          undefined,
                          data.user.id,
                        );
                        data.refresh();
                      });
                  }}
                >
                  Clear notice
                </button>
              )}
            </article>
          ))}
      </section>
      <GeoMap
        points={markers}
        pick={
          notices || task.busy
            ? undefined
            : (p) => {
                update(pick === "start", fields(p));
                if (pick === "start") setPick("end");
              }
        }
        focus={focus}
        routes={result?.routes.map((r) => r.points)}
        selected={selected}
        blocked={result?.routes[selected]?.blocked}
      />
      {adding && <HazardForm data={data} close={() => setAdding(false)} />}
    </div>
  );
}

const weatherKey = "saved-weather";
function readWeather(id: number): SavedWeather | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(weatherKey) ?? "null");
    if (
      saved?.id === id &&
      typeof saved.point?.lat === "number" &&
      typeof saved.point?.lng === "number" &&
      Array.isArray(saved.report?.forecast) &&
      (!saved.report.flood || Array.isArray(saved.report.flood.daily))
    )
      return saved;
  } catch {
    /* Storage unavailable or invalid. */
  }
}

export function Weather({ data }: { data: Context }) {
  const [saved, setSaved] = useState(() => readWeather(data.user.id));
  const [value, change] = useState(fields(saved?.point));
  const [report, setReport] = useState(saved?.report);
  const [cached, setCached] = useState(!!saved);
  const task = useAction();
  const point = toPoint(value);
  const river = report?.flood;
  const grid =
    river && Number.isFinite(river.grid_lat) && Number.isFinite(river.grid_lng)
      ? {
          lat: river.grid_lat,
          lng: river.grid_lng,
          label:
            "GloFAS model grid · daily change " +
            (river.change_m3s == null
              ? "unavailable"
              : river.change_m3s + " m³/s"),
        }
      : undefined;
  const update = (next: LocationFields) => {
    change(next);
    setReport(undefined);
    setCached(false);
    task.setError("");
  };
  return (
    <div className="split">
      <section className="panel">
        <div className="inset stack">
          <h2>Local conditions</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              task.run(async () => {
                if (!point) throw new Error("Choose a valid location.");
                const report = await api<WeatherResult>(
                  "/weather?lat=" + point.lat + "&lng=" + point.lng,
                  "GET",
                  undefined,
                  data.user.id,
                );
                setReport(report);
                setCached(false);
              });
            }}
          >
            <fieldset disabled={task.busy} className="stack small-gap">
              <Position value={value} change={update} />
              <small>
                Fetching conditions shares a rounded point with the weather and
                river data providers.
              </small>
              <Submit busy={task.busy}>
                <CloudSun />
                {report ? "Refresh weather" : "Get weather"}
              </Submit>
            </fieldset>
          </form>
          <ErrorMessage message={task.error} />
          {saved && (
            <div className="wrap">
              {!cached && (
                <button
                  onClick={() => {
                    change(fields(saved.point));
                    setReport(saved.report);
                    setCached(true);
                  }}
                  disabled={task.busy}
                >
                  Load saved weather
                </button>
              )}
              <button
                className="text"
                onClick={() =>
                  task.run(async () => {
                    localStorage.removeItem(weatherKey);
                    setSaved(undefined);
                    if (cached) {
                      change(fields());
                      setReport(undefined);
                      setCached(false);
                    }
                  })
                }
              >
                Remove saved copy
              </button>
            </div>
          )}
          {report && point && (
            <>
              <div className="divider stack small-gap">
                <div className="spread">
                  <h3>Model estimates</h3>
                  <span
                    className={
                      "badge " +
                      (cached || report.stale || stale(report.observed_at, 60)
                        ? "high"
                        : "ok")
                    }
                  >
                    {cached
                      ? "Saved copy"
                      : report.stale || stale(report.observed_at, 60)
                        ? "Stale"
                        : "Recent"}
                  </span>
                </div>
                <p>Valid {stamp(report.observed_at)}</p>
                <div className="reading">
                  <strong>{report.temperature_c}°C</strong>
                  <div className="lines">
                    <p>
                      <CloudRain />
                      {report.rain_mm} mm in {report.interval_minutes} min
                    </p>
                    <p>
                      <Wind />
                      {report.wind_kmh} km/h
                    </p>
                  </div>
                </div>
                <p>
                  Grid elevation ·{" "}
                  {report.elevation_m == null
                    ? "Unavailable"
                    : report.elevation_m + " m"}
                </p>
              </div>
              <table>
                <caption>Forecast (UTC)</caption>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Low °C</th>
                    <th>High °C</th>
                    <th>Rain mm</th>
                  </tr>
                </thead>
                <tbody>
                  {report.forecast.map((f) => (
                    <tr key={f.date}>
                      <td>{f.date}</td>
                      <td>{f.min_c ?? "—"}</td>
                      <td>{f.max_c ?? "—"}</td>
                      <td>{f.rain_mm ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3>River discharge</h3>
              {report.flood ? (
                <>
                  <p>
                    {report.flood.source} · change from the previous UTC day at
                    retrieval{" "}
                    {report.flood.change_m3s == null
                      ? "unavailable"
                      : report.flood.change_m3s + " m³/s"}
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>Date (UTC)</th>
                        <th>Discharge (m³/s)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.flood.daily.map((f) => (
                        <tr key={f.date}>
                          <td>{f.date}</td>
                          <td>{f.discharge_m3s ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {grid && <p>Model grid point · {coords(grid)}</p>}
                  <small>
                    These grid estimates cannot establish local flood risk or
                    water depth. Dashes indicate unavailable data.
                  </small>
                </>
              ) : (
                <p>River data unavailable for this request.</p>
              )}
              <button onClick={() => data.openRoutes(point)}>
                Plan route to selected point
              </button>
              <small>
                Retrieved {stamp(report.fetched_at)} ·{" "}
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  {report.source}
                </a>{" "}
                ·{" "}
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  target="_blank"
                  rel="noreferrer"
                >
                  CC BY 4.0
                </a>
              </small>
              {!cached && (
                <>
                  <button
                    disabled={task.busy}
                    onClick={() =>
                      task.run(async () => {
                        const copy = { id: data.user.id, report, point };
                        localStorage.setItem(weatherKey, JSON.stringify(copy));
                        setSaved(copy);
                        data.tell(
                          "Weather and coordinates saved on this device.",
                        );
                      })
                    }
                  >
                    Save weather and coordinates offline
                  </button>
                  <small>
                    Replaces the previous copy on this device. Signing out
                    clears it.
                  </small>
                </>
              )}
            </>
          )}
          {!report && (
            <Blank icon={<CloudSun />} title="Choose a location">
              Select a point on the map or enter coordinates, then get the local
              forecast and river estimates.
            </Blank>
          )}
        </div>
      </section>
      <GeoMap
        key={grid ? "river" : "point"}
        points={
          point
            ? [{ ...point, label: "Weather location" }, ...(grid ? [grid] : [])]
            : []
        }
        focus={grid ? undefined : point}
        pick={task.busy ? undefined : (p) => update(fields(p))}
      />
    </div>
  );
}

export function ImageReview({ data }: { data: Context }) {
  const [result, setResult] = useState<Analysis>();
  const [url, setUrl] = useState("");
  const [filename, setFilename] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const task = useAction();
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <div className="split">
      <section className="panel inset stack">
        <h2>Object detection</h2>
        <p>
          Review a still photo for common objects. This model cannot assess
          damage or determine who needs rescue.
        </p>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            task.run(async () => {
              const image = form.get("file") as File;
              fileOK(image, 4);
              const analysis = await api<Analysis>(
                "/vision",
                "POST",
                form,
                data.user.id,
              );
              setResult(analysis);
              setUrl(URL.createObjectURL(image));
              setFilename(image.name);
            });
          }}
        >
          <label>
            Image
            <input
              ref={file}
              name="file"
              type="file"
              accept="image/jpeg,image/png"
              required
              disabled={task.busy}
              onChange={() => {
                setResult(undefined);
                setUrl("");
                task.setError("");
              }}
            />
          </label>
          <small>
            JPEG or PNG up to 4 MiB and 16 MP. The analysis server processes
            each image without retaining it.
          </small>
          <Submit busy={task.busy}>Run detection</Submit>
          <ErrorMessage message={task.error} />
        </form>
        {result && (
          <>
            <h3>{result.detections.length} detections</h3>
            <p>{result.model}</p>
            <p>Local upload · {filename}</p>
            <small>
              {result.width} × {result.height} px · {result.inference_ms} ms
              inference
            </small>
            {result.detections.map((d, i) => (
              <div className="spread" key={i}>
                <span>
                  {i + 1}. {d.label}
                </span>
                <strong>{(d.confidence * 100).toFixed(1)}% confidence</strong>
              </div>
            ))}
            <button
              onClick={() => {
                setResult(undefined);
                setUrl("");
                if (file.current) file.current.value = "";
              }}
            >
              Clear result
            </button>
          </>
        )}
      </section>
      <div className="canvas">
        {result ? (
          <figure>
            <img src={url} alt="Uploaded scene" />
            <svg
              viewBox={"0 0 " + result.width + " " + result.height}
              role="img"
              aria-label="Numbered object bounding boxes"
            >
              {result.detections.map((d, i) => (
                <g key={i}>
                  <rect
                    x={d.x}
                    y={d.y}
                    width={d.width}
                    height={d.height}
                    fill="none"
                    stroke="#43ffbe"
                    strokeWidth="3"
                    vectorEffect="non-scaling-stroke"
                  />
                  <text
                    x={d.x}
                    y={Math.max(d.y, result.width / 30)}
                    fontSize={result.width / 30}
                    fontWeight="700"
                    fill="white"
                    stroke="#0b2927"
                    paintOrder="stroke"
                    strokeWidth={result.width / 180}
                  >
                    {i + 1}
                  </text>
                </g>
              ))}
            </svg>
          </figure>
        ) : (
          <Blank
            icon={<FileImage />}
            title={task.busy ? "Analyzing image…" : "Image preview"}
          >
            After detection, the image and numbered object outlines appear here.
          </Blank>
        )}
      </div>
    </div>
  );
}
