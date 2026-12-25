import { useEffect, useState } from "react";
import {
  api,
  locate,
  useAction,
  words,
  type Point,
  type Incident,
} from "./api";
import { ErrorMessage } from "./common";

export type Summary = Pick<
  Incident,
  | "id"
  | "category"
  | "severity"
  | "sos"
  | "status"
  | "created_at"
  | "updated_at"
> & {
  area: Point;
  mine: boolean;
  verdict: "verified" | "unverified" | "rejected";
  revision: number;
  need: string | null;
  offers: number;
  offered: boolean;
  flagged: boolean;
  concerns: Record<string, number> | null;
};
type Region = { x: number; y: number; radius: number };
export function useAlerts(account: number) {
  const [region, setRegion] = useState<Region>();
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!region) return;
    let stopped = false;
    let timer: number;
    async function check() {
      try {
        const items = await api<Summary[]>(
          "/community/nearby",
          "POST",
          region,
          account,
        );
        if (stopped) return;
        const first = items[0];
        setNotice(
          first
            ? items.length +
                (items.length === 51 ? "+" : "") +
                " nearby urgent reports · Latest #" +
                first.id +
                " " +
                words(first.category) +
                (first.sos ? " SOS" : "") +
                " · " +
                words(first.verdict)
            : "",
        );
      } catch {
        if (!stopped) setNotice("Nearby check failed. Alerts may be missing.");
      } finally {
        if (!stopped) timer = window.setTimeout(check, 15000);
      }
    }
    void check();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [account, region]);
  return {
    notice,
    region,
    change: (r?: Region) => {
      setNotice("");
      setRegion(r);
    },
  };
}
export type Alerts = ReturnType<typeof useAlerts>;
export function AlertSettings({
  alerts,
  show,
}: {
  alerts: Alerts;
  show: (on: boolean) => void;
}) {
  const task = useAction();
  const [radius, setRadius] = useState(alerts.region?.radius ?? 25);
  return (
    <details className="community-box">
      <summary>
        Nearby alerts · {alerts.region ? alerts.region.radius + " km" : "Off"}
      </summary>
      <div className="stack small-gap">
        <p>
          Check other people’s active high and critical reports every 15 seconds
          while this app is open. Only a coarse grid cell is sent. Distances can
          differ by several kilometres. Refresh your location after moving.
          Reloading turns alerts off.
        </p>
        <label>
          Alert radius
          <select
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
          >
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} km
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={task.busy}
          onClick={() =>
            task.run(async () => {
              const p = await locate();
              alerts.change({
                y: Math.min(1799, Math.floor(p.lat * 20)),
                x: Math.min(3599, Math.floor(p.lng * 20)),
                radius,
              });
              show(true);
            })
          }
        >
          {alerts.region ? "Update alert location" : "Enable nearby alerts"}
        </button>
        {alerts.region && (
          <button
            disabled={task.busy}
            onClick={() => {
              alerts.change();
              show(false);
            }}
          >
            Turn off alerts
          </button>
        )}
        <ErrorMessage message={task.error} />
      </div>
    </details>
  );
}
export function Participation({
  r,
  account,
  reload,
}: {
  r: Summary;
  account: number;
  reload: () => void;
}) {
  const task = useAction();
  const [message, setMessage] = useState("");
  const [contacts, setContacts] = useState<string[]>();
  const [consent, setConsent] = useState(false);
  useEffect(() => {
    if (contacts) {
      const timer = setTimeout(() => setContacts(undefined), 30000);
      return () => clearTimeout(timer);
    }
  }, [contacts]);
  const [need, setNeed] = useState("supplies");
  const [reason, setReason] = useState("inaccurate");
  const [note, setNote] = useState("");
  const [verdict, setVerdict] = useState("verified");
  function send(action: string, extra: Record<string, string | boolean> = {}) {
    setMessage("");
    void task.run(async () => {
      await api(
        "/community/" + r.id,
        "POST",
        { action, updated_at: r.updated_at, revision: r.revision, ...extra },
        account,
      );
      setMessage(
        action === "flag" ? "Sent for operator review." : "Update saved.",
      );
      setNote("");
      reload();
    });
  }
  const active = r.status !== "resolved" && r.verdict !== "rejected";
  return (
    <>
      {r.need && (
        <strong>
          Help needed · {words(r.need)} · {r.offers}{" "}
          {r.offers === 1 ? "offer" : "offers"}
        </strong>
      )}
      {active && (r.mine || r.need) && (
        <details className="community-box">
          <summary>
            {r.mine
              ? "Manage volunteer help"
              : r.offered
                ? "Your offer is active"
                : "Volunteer assistance"}
          </summary>
          <p>
            Offers indicate availability only. Operators can follow up after
            verification. Do not travel to a scene or attempt a rescue.
          </p>
          {r.mine && !r.need && (
            <label>
              Assistance type
              <select value={need} onChange={(e) => setNeed(e.target.value)}>
                {["supplies", "translation", "remote_support"].map((t) => (
                  <option key={t} value={t}>
                    {words(t)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!r.mine && !r.offered && (
            <label className="inline">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Share my email with rescue operators and admins for this request
            </label>
          )}
          {r.mine ? (
            <button
              disabled={task.busy}
              onClick={() =>
                r.need ? send("cancel") : send("request", { need })
              }
            >
              {r.need ? "Close help request" : "Request volunteers"}
            </button>
          ) : (
            <button
              disabled={task.busy || (!r.offered && !consent)}
              onClick={() => {
                if (r.offered) send("retract");
                else send("offer", { contact_consent: true });
                setConsent(false);
              }}
            >
              {r.offered ? "Withdraw offer" : "Offer help"}
            </button>
          )}
        </details>
      )}
      {r.concerns &&
        !r.mine &&
        r.need &&
        r.offers > 0 &&
        r.verdict === "verified" && (
          <div className="community-box">
            <button
              disabled={task.busy}
              onClick={() =>
                contacts
                  ? setContacts(undefined)
                  : task.run(async () =>
                      setContacts(
                        await api<string[]>(
                          "/community/" + r.id + "/contacts",
                          "POST",
                          undefined,
                          account,
                        ),
                      ),
                    )
              }
            >
              {contacts ? "Hide contacts" : "View volunteer contacts"}
            </button>
            {contacts && (
              <p>
                Private · hides after 30 seconds.{" "}
                {contacts.join(", ") || "No current offers"}
              </p>
            )}
          </div>
        )}
      {!r.mine &&
        r.verdict !== "rejected" &&
        (r.flagged ? (
          <span>Flag submitted</span>
        ) : (
          <details className="community-box">
            <summary>Flag a concern</summary>
            <label>
              Reason
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                {["inaccurate", "duplicate", "spam"].map((t) => (
                  <option key={t} value={t}>
                    {words(t)}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={task.busy}
              onClick={() => send("flag", { reason })}
            >
              Send for review
            </button>
          </details>
        ))}
      {r.concerns && (
        <>
          {Object.entries(r.concerns).map(([k, v]) => (
            <span key={k}>
              {words(k)} flags · {v}
            </span>
          ))}
          {!r.mine && (
            <details className="community-box">
              <summary>Operator review</summary>
              <p>
                Check incident #{r.id} in the incident queue first. Rejection
                hides the summary and closes volunteer requests. It does not
                cancel the original incident.
              </p>
              <label>
                Decision
                <select
                  value={verdict}
                  onChange={(e) => setVerdict(e.target.value)}
                >
                  <option value="verified">Verify report</option>
                  <option value="rejected">Reject and hide</option>
                </select>
              </label>
              <label>
                Review evidence (private audit log)
                <textarea
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Describe the check without personal details"
                />
              </label>
              <button
                disabled={task.busy || note.trim().length < 8}
                onClick={() => {
                  if (
                    window.confirm(
                      "Mark report #" + r.id + " as " + verdict + "?",
                    )
                  )
                    send("review", { verdict, note });
                }}
              >
                Save decision
              </button>
            </details>
          )}
        </>
      )}
      {message && <span role="status">{message}</span>}
      <ErrorMessage message={task.error} />
    </>
  );
}
