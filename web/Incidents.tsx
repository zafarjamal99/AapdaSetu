import type { Alerts } from "./Participation";
import { Community } from "./Community";
import { useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  MapPin,
  Paperclip,
  Plus,
  Route,
  Search,
  Siren,
  Users,
} from "lucide-react";
import {
  api,
  canDispatch,
  coords,
  isActive,
  stamp,
  useAction,
  words,
  type Context,
  type Incident,
} from "./api";
import {
  Back,
  Blank,
  Dialog,
  ErrorMessage,
  fields,
  fileOK,
  GeoMap,
  History,
  Picker,
  Submit,
  toPoint,
} from "./common";
import { submitReport } from "./offline";

const levels = ["low", "medium", "high", "critical"];
export function Report({
  data,
  sos,
  close,
  edit,
}: {
  data: Context;
  sos: boolean;
  close: () => void;
  edit?: Incident;
}) {
  const [location, setLocation] = useState(fields(edit));
  const task = useAction();
  return (
    <Dialog
      title={edit ? "Edit incident" : sos ? "Emergency SOS" : "Report incident"}
      close={close}
      busy={task.busy}
    >
      <form
        className="stack inset"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          task.run(async () => {
            const payload = {
              title: String(form.get("title")).trim(),
              description: String(form.get("description")).trim(),
              category: form.get("category"),
              severity: sos ? "critical" : form.get("severity"),
              people: Number(form.get("people")),
              needs_beds: form.has("beds"),
              ...toPoint(location),
            };
            if (!payload.title)
              throw new Error("Enter a title for this incident.");
            if (edit) {
              await api(
                "/incidents/" + edit.id,
                "PATCH",
                { ...payload, expected_updated_at: edit.updated_at },
                data.user.id,
              );
              data.tell("Incident updated.");
            } else {
              const image = form.get("file") as File;
              if (image?.size) fileOK(image, 5);
              const receipt = await submitReport(
                data.user.id,
                { ...payload, sos },
                image?.size ? image : undefined,
              );
              data.tell(
                receipt.queued
                  ? receipt.memoryOnly
                    ? "Receipt unconfirmed. This report is only in memory. Keep this tab open to retry."
                    : "Saved on this device. Receipt unconfirmed. Keep the app open when online to sync."
                  : "Report #" +
                      receipt.incident?.id +
                      " received by AapdaSetu." +
                      (receipt.attachmentPending
                        ? " Photo upload unconfirmed."
                        : "") +
                      (sos ? " No official responder has been contacted." : ""),
              );
            }
            data.refresh();
            close();
          });
        }}
      >
        <p className="muted">
          All signed-in users can see the report number, category, severity, SOS
          flag, status and times. The community feed hides your identity,
          precise location, text and photos. A coarse area is shared on the map.
        </p>
        {sos && (
          <p className="urgent">
            <Siren />
            SOS goes to AapdaSetu operators. Contact emergency services directly
            for urgent help.
          </p>
        )}
        <label>
          Title
          <input
            required
            maxLength={120}
            name="title"
            defaultValue={
              edit?.title ?? (sos ? "Emergency assistance needed" : "")
            }
          />
        </label>
        {sos && <Picker value={location} change={setLocation} />}
        <label>
          Category
          <select name="category" defaultValue={edit?.category ?? "other"}>
            {[
              "other",
              "medical",
              "flood",
              "fire",
              "landslide",
              "storm",
              "accident",
            ].map((c) => (
              <option key={c} value={c}>
                {words(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Details
          <textarea
            name="description"
            rows={2}
            maxLength={2000}
            defaultValue={edit?.description}
          />
        </label>
        <div className="row">
          {!sos && (
            <label>
              Severity
              <select name="severity" defaultValue={edit?.severity ?? "medium"}>
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {words(l)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            People affected
            <input
              name="people"
              type="number"
              min="1"
              max="1000"
              required
              defaultValue={edit?.people ?? 1}
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            name="beds"
            defaultChecked={edit?.needs_beds}
          />
          Hospital beds needed
        </label>
        {!sos && <Picker value={location} change={setLocation} />}
        {!edit && (
          <>
            <label>
              Attach image
              <input type="file" name="file" accept="image/jpeg,image/png" />
            </label>
            <small>
              Optional JPEG or PNG up to 5 MiB and 16 MP. Pending reports and
              photos may remain on this device until synced.
            </small>
          </>
        )}
        <div className="stack small-gap report-actions">
          <ErrorMessage message={task.error} />
          <Submit busy={task.busy} danger={sos}>
            {edit ? "Save changes" : sos ? "Send SOS" : "Submit report"}
          </Submit>
        </div>
      </form>
    </Dialog>
  );
}

function Detail({
  data,
  item,
  back,
}: {
  data: Context;
  item: Incident;
  back: () => void;
}) {
  const [editing, setEditing] = useState<Incident>();
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const task = useAction();
  const path = "/incidents/" + item.id;
  const manager = data.user.role === "admin";
  const owner = manager || item.reporter_id === data.user.id;
  const vehicle = data.vehicles.find((v) => v.id === item.vehicle_id);
  const center = data.hospitals.find((h) => h.id === item.hospital_id);
  const allowed =
    canDispatch(data.user) &&
    isActive(item) &&
    (!item.vehicle_id || manager || vehicle?.operator_id === data.user.id);
  const advance = (status: string) =>
    task.run(async () => {
      await api(
        path,
        "PATCH",
        {
          status,
          note,
          expected_updated_at: item.updated_at,
          ...(status === "acknowledged" && item.vehicle_id
            ? { release_vehicle_id: item.vehicle_id }
            : {}),
        },
        data.user.id,
      );
      setNote("");
      data.refresh();
    });
  return (
    <section className="inset stack">
      <Back label="All incidents" onClick={back} />
      <div className="spread">
        <span className={"badge " + item.severity}>
          {item.sos ? "SOS · " : ""}
          {words(item.severity)}
        </span>
        <strong>
          #{item.id} · {words(item.status)}
        </strong>
      </div>
      <div>
        <h2>{item.title}</h2>
        <p className="muted">
          {words(item.category)} · Reported {stamp(item.created_at)}
        </p>
      </div>
      {item.description && <p className="description">{item.description}</p>}
      <div className="lines">
        <p>
          <Users />
          {item.people} affected{item.needs_beds ? " · Beds requested" : ""}
        </p>
        <p>
          <MapPin />
          {coords(item)}
        </p>
        {item.vehicle_id && (
          <p>Vehicle · {vehicle?.name ?? "#" + item.vehicle_id}</p>
        )}
        {item.hospital_id && (
          <p>Hospital · {center?.name ?? "#" + item.hospital_id}</p>
        )}
      </div>
      <button
        onClick={() =>
          data.openRoutes(
            item,
            vehicle?.lat != null && vehicle.lng != null
              ? { lat: vehicle.lat, lng: vehicle.lng }
              : undefined,
          )
        }
      >
        <Route />
        Plan route
      </button>
      {item.has_image &&
        (failed ? (
          <ErrorMessage message="Unable to load attachment." />
        ) : (
          <a href={"/api" + path + "/image"} target="_blank" rel="noreferrer">
            <img
              className="attachment"
              src={"/api" + path + "/image"}
              alt="Incident attachment"
              onError={() => setFailed(true)}
            />
          </a>
        ))}
      {!item.has_image && owner && isActive(item) && (
        <form
          className="stack small-gap"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            task.run(async () => {
              fileOK(form.get("file") as File, 5);
              await api(path + "/image", "POST", form, data.user.id);
              data.refresh();
            });
          }}
        >
          <label>
            JPEG or PNG up to 5 MiB, 16 MP
            <input
              type="file"
              required
              name="file"
              accept="image/jpeg,image/png"
            />
          </label>
          <button disabled={task.busy}>
            <Paperclip />
            Attach image
          </button>
        </form>
      )}
      {owner && item.status === "reported" && (
        <div className="row">
          <button disabled={task.busy} onClick={() => setEditing(item)}>
            Edit incident
          </button>
          <button
            className="danger-text"
            disabled={task.busy}
            onClick={() => {
              if (
                window.confirm("Withdraw this report? Its history will remain.")
              )
                task.run(async () => {
                  await api(path, "DELETE", undefined, data.user.id);
                  data.refresh();
                  back();
                });
            }}
          >
            Withdraw
          </button>
        </div>
      )}
      {allowed && (
        <div className="stack divider">
          <h3>Operator review</h3>
          <label>
            Update note (optional)
            <textarea
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {item.status === "reported" && (
            <button
              className="primary"
              disabled={task.busy}
              onClick={() => advance("acknowledged")}
            >
              Acknowledge
            </button>
          )}
          {item.status === "acknowledged" && (
            <button
              className="primary"
              onClick={() => {
                location.hash = "dispatch";
              }}
            >
              Open dispatch
              <ArrowRight />
            </button>
          )}
          {item.status === "assigned" && (
            <button
              className="primary"
              disabled={task.busy}
              onClick={() => advance("in_progress")}
            >
              Start mission
            </button>
          )}
          {manager && item.vehicle_id && (
            <>
              <button
                disabled={task.busy || !note.trim()}
                onClick={() => {
                  if (
                    window.confirm(
                      "Release this mission and return the incident to dispatch? The vehicle will become unavailable.",
                    )
                  )
                    advance("acknowledged");
                }}
              >
                Release assignment
              </button>
              <small>Add an update note before releasing an assignment.</small>
            </>
          )}
          {["acknowledged", "in_progress"].includes(item.status) && (
            <button
              disabled={task.busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Resolve this incident and release any reservations?",
                  )
                )
                  advance("resolved");
              }}
            >
              Resolve
            </button>
          )}
        </div>
      )}
      <ErrorMessage message={task.error} />
      <h3 className="divider">Incident history</h3>
      <History
        path={path + "/history"}
        accountId={data.user.id}
        updatedAt={item.updated_at}
      />
      {editing && (
        <Report
          data={data}
          sos={editing.sos}
          edit={editing}
          close={() => setEditing(undefined)}
        />
      )}
    </section>
  );
}

export function Incidents({
  alerts,
  data,
  report,
}: {
  data: Context;
  alerts: Alerts;
  report: () => void;
}) {
  const [selected, setSelected] = useState<number>();
  const [filter, setFilter] = useState("Active");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(50);
  const [shared, setShared] = useState(false);
  if (shared)
    return (
      <Community
        operator={canDispatch(data.user)}
        alerts={alerts}
        account={data.user.id}
        back={() => setShared(false)}
      />
    );
  const active = data.incidents.filter(isActive);
  const current = data.incidents.find((i) => i.id === selected);
  const items = (
    filter === "Active"
      ? active
      : filter === "Closed"
        ? data.incidents.filter((i) => !isActive(i))
        : data.incidents
  )
    .filter((i) =>
      (
        i.title +
        " #" +
        i.id +
        " " +
        i.status +
        " " +
        i.category +
        " " +
        i.severity +
        (i.sos ? " sos" : "")
      )
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.sos) - Number(a.sos) ||
        levels.indexOf(b.severity) - levels.indexOf(a.severity),
    );
  const points = (current ? [current] : items).map((i) => ({
    ...i,
    kind: i.severity,
    label: "#" + i.id + " " + i.title,
    select: () => setSelected(i.id),
  }));
  return (
    <div className="split">
      <div className="panel" key={selected ?? 0}>
        {current ? (
          <Detail
            item={current}
            data={data}
            back={() => setSelected(undefined)}
          />
        ) : (
          <>
            <div className="stack inset">
              <div className="spread">
                <h2>
                  {canDispatch(data.user) ? "Incident queue" : "My reports"}
                </h2>
                <span className="count">{items.length}</span>
              </div>
              <button onClick={() => setShared(true)}>
                <Users />
                Community reports &amp; SOS
                <ArrowRight />
              </button>
              <div className="search">
                <Search />
                <input
                  type="search"
                  aria-label="Search incidents"
                  placeholder="Search incidents"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setLimit(50);
                  }}
                />
              </div>
              <div className="tabs">
                {["Active", "Closed", "All"].map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter === f}
                    onClick={() => {
                      setFilter(f);
                      setLimit(50);
                    }}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            {items.slice(0, limit).map((i) => (
              <button
                key={i.id}
                className="list-item"
                onClick={() => setSelected(i.id)}
              >
                <div className="spread">
                  <span className={"badge " + i.severity}>
                    {i.sos && <Siren />}
                    {i.sos ? "SOS · " : ""}
                    {words(i.severity)}
                  </span>
                  <span>
                    #{i.id} · {words(i.status)}
                  </span>
                </div>
                <strong>{i.title}</strong>
                <span className="muted">{words(i.category)}</span>
                <div className="spread muted">
                  <span>
                    {stamp(i.updated_at)} · {i.people} affected
                  </span>
                  <ChevronRight />
                </div>
              </button>
            ))}
            {items.length > limit && (
              <div className="inset">
                <button onClick={() => setLimit(limit + 50)}>
                  Show more reports ({limit} of {items.length})
                </button>
              </div>
            )}
            {!items.length && (
              <Blank
                icon={<ClipboardList />}
                title={
                  search
                    ? "No matching reports"
                    : filter === "Closed"
                      ? "No closed reports"
                      : "No active reports"
                }
              >
                {search
                  ? "Try another title, ID or severity."
                  : "New reports will appear here. Select a report to follow its progress."}
              </Blank>
            )}
            {!items.length && !search && (
              <button className="empty-action" onClick={report}>
                <Plus />
                New report
              </button>
            )}
          </>
        )}
      </div>
      <div className="map-region">
        <GeoMap points={points} focus={current} />
        <div className="legend">
          {levels.map((l) => (
            <span key={l}>
              <i className={l} />
              {words(l)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
