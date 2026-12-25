import { useEffect, useState } from "react";
import { Siren } from "lucide-react";
import { api, problem, stamp, words, type Point } from "./api";
import { Back, ErrorMessage, Loading, GeoMap } from "./common";

import {
  type Summary,
  type Alerts,
  AlertSettings,
  Participation,
} from "./Participation";
const views = [
  "All",
  "Active",
  "SOS",
  "Resolved",
  "Help",
  "Review",
  "Nearby",
] as const;
export function Community({
  operator,
  alerts,
  account,
  back,
}: {
  operator: boolean;
  alerts: Alerts;
  account: number;
  back: () => void;
}) {
  const [view, setView] = useState<(typeof views)[number]>("All");
  const [pages, setPages] = useState<number[]>([]);
  return (
    <section className="panel community">
      <div className="stack inset">
        <Back label="Back to incidents" onClick={back} />
        <h2>Community reports &amp; SOS</h2>
        <p className="muted">
          Community reports may be inaccurate. Operator review is not official
          dispatch. Circles show approximate areas, never destinations for
          navigation.
        </p>
        <AlertSettings
          alerts={alerts}
          show={(on) => {
            setView(on ? "Nearby" : "All");
            setPages([]);
          }}
        />
        <div className="tabs">
          {views
            .filter(
              (v) =>
                (operator || v !== "Review") &&
                (alerts.region || v !== "Nearby"),
            )
            .map((v) => (
              <button
                key={v}
                aria-pressed={v === view}
                onClick={() => {
                  setView(v);
                  setPages([]);
                }}
              >
                {v}
              </button>
            ))}
        </div>
        <Feed
          key={account + view + pages.length}
          account={account}
          region={view === "Nearby" ? alerts.region : undefined}
          path={
            (view === "Nearby"
              ? "/community/nearby?"
              : "/community?view=" + view.toLowerCase()) +
            (pages.length ? "&before=" + pages.at(-1) : "")
          }
          previous={
            pages.length ? () => setPages(pages.slice(0, -1)) : undefined
          }
          next={(id) => setPages([...pages, id])}
        />
      </div>
    </section>
  );
}
function Feed({
  region,
  account,
  path,
  previous,
  next,
}: {
  account: number;
  region?: Alerts["region"];
  path: string;
  previous?: () => void;
  next: (id: number) => void;
}) {
  const [rows, setRows] = useState<Summary[]>();
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  const [focus, setFocus] = useState<Point>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let stopped = false;
    let timer: number;
    async function load() {
      try {
        const result = await api<Summary[]>(
          path,
          region ? "POST" : "GET",
          region,
          account,
        );
        if (!stopped) {
          setRows(result);
          setError("");
          setLast(stamp(new Date().toISOString()));
        }
      } catch (e) {
        if (!stopped) {
          setError(problem(e));
          setRows(undefined);
        }
      } finally {
        if (!stopped) timer = window.setTimeout(load, 15000);
      }
    }
    void load();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [account, path, retry, region]);
  return (
    <>
      <div className="spread muted">
        <span>
          {error
            ? "Updates unavailable"
            : last
              ? "Checked " + last
              : "Checking reports…"}
        </span>
        <button onClick={() => setRetry((r) => r + 1)}>Refresh feed</button>
      </div>
      {rows && rows.length > 0 && (
        <div className="community-map" id="community-map">
          <GeoMap
            focus={focus}
            focusZoom={11}
            points={rows.slice(0, 50).map((r) => ({
              ...r.area,
              kind: r.severity,
              radius: 4000,
              label:
                "#" + r.id + " " + words(r.category) + (r.sos ? " SOS" : ""),
              select: () =>
                document
                  .getElementById("summary-" + r.id)
                  ?.scrollIntoView({ block: "center" }),
            }))}
          />
        </div>
      )}
      {error ? (
        <ErrorMessage message={error} />
      ) : !rows ? (
        <Loading />
      ) : !rows.length ? (
        <p>No reports in this view.</p>
      ) : (
        rows.slice(0, 50).map((r) => (
          <article className="list-item" id={"summary-" + r.id} key={r.id}>
            <div className="spread">
              <span className={"badge " + r.severity}>
                {r.sos && (
                  <>
                    <Siren />
                    SOS ·{" "}
                  </>
                )}
                {words(r.severity)}
              </span>
              <span>
                #{r.id} · {words(r.status)}
              </span>
            </div>
            <strong>
              {words(r.category)} {r.sos ? "SOS" : "report"}
            </strong>
            <span className="muted">
              Reported {stamp(r.created_at)}
              {r.updated_at !== r.created_at
                ? " · Updated " + stamp(r.updated_at)
                : ""}
            </span>
            <div className="spread wrap">
              <strong>
                {r.verdict === "verified"
                  ? "Operator verified"
                  : words(r.verdict)}
              </strong>
              <button
                onClick={() => {
                  setFocus({ ...r.area });
                  document
                    .getElementById("community-map")
                    ?.scrollIntoView({ block: "center" });
                }}
              >
                Show approximate area
              </button>
            </div>
            <Participation
              key={r.revision + ":" + r.offers + ":" + r.updated_at}
              r={r}
              account={account}
              reload={() => setRetry((n) => n + 1)}
            />
          </article>
        ))
      )}
      <div className="spread">
        {previous && <button onClick={previous}>Newer reports</button>}
        {rows && rows.length > 50 && (
          <button onClick={() => next(rows[49].id)}>Older reports</button>
        )}
      </div>
    </>
  );
}
