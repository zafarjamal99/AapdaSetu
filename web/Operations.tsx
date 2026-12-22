import { useEffect, useState } from "react";
import {
  Ambulance,
  ArrowRight,
  BadgeCheck,
  Bed,
  Crosshair,
  Hospital as HospitalIcon,
  MapPin,
  Plus,
  Route,
  Search,
  Truck,
} from "lucide-react";
import {
  api,
  beds,
  coords,
  locate,
  problem,
  roles,
  stale,
  stamp,
  useAction,
  words,
  type Allocation,
  type Context,
  type Hospital,
  type Incident,
  type Point,
  type Role,
  type User,
  type Vehicle,
} from "./api";
import {
  Blank,
  Dialog,
  ErrorMessage,
  fields,
  GeoMap,
  History,
  Loading,
  Picker,
  Submit,
  toPoint,
} from "./common";

function Operator({
  data,
  role,
  current,
}: {
  data: Context;
  role: "hospital" | "rescue";
  current?: number;
}) {
  if (data.user.role !== "admin") return null;
  const choices = data.users.filter((u) => u.role === role);
  return (
    <label>
      Operator
      <select
        name="operator"
        required={role === "rescue"}
        defaultValue={current ?? ""}
      >
        <option value="">
          {role === "rescue"
            ? "Select an operator"
            : current
              ? "Keep current operator"
              : "My account"}
        </option>
        {choices.map((u) => (
          <option value={u.id} key={u.id}>
            {u.email}
          </option>
        ))}
      </select>
      {!choices.length && (
        <small>No {role} operators. Grant access in Administration.</small>
      )}
    </label>
  );
}

function HospitalForm({
  data,
  close,
  item,
}: {
  data: Context;
  close: () => void;
  item?: Hospital;
}) {
  const [point, change] = useState(fields());
  const task = useAction();
  return (
    <Dialog
      title={item ? "Edit capacity" : "Add hospital"}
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
              total_beds: Number(form.get("total")),
              available_beds: Number(form.get("free")),
              resources: form.get("resources"),
              ...(form.get("operator") &&
              Number(form.get("operator")) !== item?.operator_id
                ? { operator_id: Number(form.get("operator")) }
                : {}),
              ...(!item
                ? { name: form.get("name"), ...toPoint(point) }
                : { expected_updated_at: item.updated_at }),
            };
            if (payload.total_beds < payload.available_beds)
              throw new Error("Available beds cannot exceed total beds.");
            await api(
              "/hospitals" + (item ? "/" + item.id : ""),
              item ? "PATCH" : "POST",
              payload,
              data.user.id,
            );
            data.tell(
              item
                ? "Availability updated."
                : "Hospital added. An administrator must verify it before public display.",
            );
            data.refresh();
            close();
          });
        }}
      >
        {item ? (
          <h3>{item.name}</h3>
        ) : (
          <label>
            Hospital name
            <input required name="name" maxLength={100} />
          </label>
        )}
        <Operator data={data} current={item?.operator_id} role="hospital" />
        <div className="row">
          <label>
            Total beds
            <input
              name="total"
              type="number"
              min={0}
              max={100000}
              required
              defaultValue={item?.total_beds}
            />
          </label>
          <label>
            Available beds
            <input
              name="free"
              type="number"
              min={item?.reserved_beds ?? 0}
              max={100000}
              required
              defaultValue={item?.available_beds}
            />
          </label>
        </div>
        <small>
          Include all reserved beds ({item?.reserved_beds ?? 0}) in available
          beds. Saving confirms current availability.
        </small>
        <label>
          Other resources
          <textarea
            name="resources"
            rows={2}
            maxLength={500}
            defaultValue={item?.resources}
          />
        </label>
        {!item && <Picker value={point} change={change} />}
        <ErrorMessage message={task.error} />
        <Submit busy={task.busy}>
          {item ? "Save changes" : "Save hospital"}
        </Submit>
      </form>
    </Dialog>
  );
}
type Nearby = Point & { radius_km: number };
export function Hospitals({ data }: { data: Context }) {
  const [form, setForm] = useState<Hospital | "new">();
  const [search, setSearch] = useState(false);
  const [location, setLocation] = useState(fields());
  const [query, setQuery] = useState<Nearby>();
  const [results, setResults] = useState<Hospital[]>();
  const [fail, setFail] = useState("");
  const [history, setHistory] = useState<number>();
  const [focus, setFocus] = useState<Hospital>();
  const task = useAction();
  const admin = data.user.role === "admin";
  useEffect(() => {
    if (!query) return;
    let current = true;
    const params = new URLSearchParams({
      lat: String(query.lat),
      lng: String(query.lng),
      radius_km: String(query.radius_km),
    });
    api<Hospital[]>("/hospitals?" + params, "GET", undefined, data.user.id)
      .then((rows) => {
        if (current) {
          setResults(rows);
          setFail("");
        }
      })
      .catch((e) => {
        if (current) setFail(problem(e));
      });
    return () => {
      current = false;
    };
  }, [query, data.user.id, data.hospitals]);
  const list = query ? (results ?? []) : data.hospitals;
  const points = list.map((h) => ({
    ...h,
    kind: "hospital",
    label: h.name,
    select: () => {
      setFocus(h);
      document.getElementById("h" + h.id)?.scrollIntoView({ block: "nearest" });
    },
  }));
  return (
    <div className="split">
      <section className="panel">
        <div className="inset stack">
          <div className="spread">
            <h2>Bed availability</h2>
            <span className="count">{list.length}</span>
          </div>
          <div className="wrap">
            <button onClick={() => setSearch(true)}>
              <Search />
              Nearby
            </button>
            {(admin || data.user.role === "hospital") && (
              <button className="primary" onClick={() => setForm("new")}>
                <Plus />
                Add hospital
              </button>
            )}
          </div>
          {query && (
            <div className="stack small-gap">
              <p>
                Within {query.radius_km} km of {coords(query)} · straight line
              </p>
              <button
                className="text"
                onClick={() => {
                  setQuery(undefined);
                  setResults(undefined);
                  setFail("");
                  setFocus(undefined);
                }}
              >
                Clear search
              </button>
            </div>
          )}
          <ErrorMessage message={task.error || fail} />
        </div>
        {query && !results && !fail ? (
          <Loading />
        ) : (
          !list.length &&
          !fail && (
            <Blank icon={<HospitalIcon />} title="No hospitals listed">
              {query
                ? "Try a wider radius."
                : "Verified facilities and any registrations you manage will appear here."}
            </Blank>
          )
        )}
        {list.map((h) => (
          <article
            className={"record" + (focus?.id === h.id ? " selected" : "")}
            id={"h" + h.id}
            key={h.id}
          >
            <div className="spread">
              <span className={"badge " + (h.verified ? "ok" : "high")}>
                {h.verified ? "Verified" : "Pending review"}
              </span>
              {h.distance_km !== undefined && (
                <span>{h.distance_km.toFixed(1)} km</span>
              )}
            </div>
            <h3>{h.name}</h3>
            <p className="inline">
              <Bed />
              <strong>{beds(h)} free</strong> of {h.total_beds} ·{" "}
              {h.reserved_beds} reserved · {h.total_beds - h.available_beds}{" "}
              occupied or unavailable
            </p>
            <p className="muted">Reported {stamp(h.beds_updated_at)}</p>
            {stale(h.beds_updated_at, 1440) && (
              <strong className="warning">Stale · over 24 hours old</strong>
            )}
            {h.resources && <p className="description">{h.resources}</p>}
            <div className="wrap">
              <button className="text" onClick={() => setFocus({ ...h })}>
                <MapPin />
                {coords(h)}
              </button>
              <button className="text" onClick={() => data.openRoutes(h)}>
                <Route />
                Route
              </button>
            </div>
            {(admin || data.user.id === h.operator_id) && (
              <div className="wrap">
                <button onClick={() => setForm(h)}>Edit capacity</button>
                {admin && (
                  <button
                    disabled={task.busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          (h.verified
                            ? "Remove verification for "
                            : "Confirm your verification of ") +
                            h.name +
                            "?",
                        )
                      )
                        task.run(async () => {
                          await api(
                            "/hospitals/" + h.id,
                            "PATCH",
                            {
                              verified: !h.verified,
                              expected_updated_at: h.updated_at,
                            },
                            data.user.id,
                          );
                          data.refresh();
                        });
                    }}
                  >
                    <BadgeCheck />
                    {h.verified ? "Revoke verification" : "Verify hospital"}
                  </button>
                )}
              </div>
            )}
            <button
              className="text"
              aria-expanded={history === h.id}
              onClick={() => setHistory(history === h.id ? undefined : h.id)}
            >
              {history === h.id ? "Hide history" : "Update history"}
            </button>
            {history === h.id && (
              <History
                path={"/hospitals/" + h.id + "/history"}
                accountId={data.user.id}
                updatedAt={h.updated_at + h.reserved_beds + h.verified}
              />
            )}
          </article>
        ))}
      </section>
      <GeoMap
        points={
          query ? [...points, { ...query, label: "Search center" }] : points
        }
        focus={focus ?? query}
      />
      {form && (
        <HospitalForm
          data={data}
          item={form === "new" ? undefined : form}
          close={() => setForm(undefined)}
        />
      )}
      {search && (
        <Dialog title="Find nearby hospitals" close={() => setSearch(false)}>
          <form
            className="inset stack"
            onSubmit={(e) => {
              e.preventDefault();
              setResults(undefined);
              setFail("");
              setFocus(undefined);
              setQuery({
                ...toPoint(location)!,
                radius_km: Number(new FormData(e.currentTarget).get("radius")),
              });
              setSearch(false);
            }}
          >
            <label>
              Radius (km)
              <input
                type="number"
                step="any"
                name="radius"
                min=".1"
                max="21000"
                defaultValue={query?.radius_km ?? 25}
                required
              />
            </label>
            <Picker value={location} change={setLocation} />
            <button className="primary">Find hospitals</button>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function VehicleForm({
  data,
  close,
  item,
}: {
  data: Context;
  close: () => void;
  item?: Vehicle;
}) {
  const task = useAction();
  return (
    <Dialog
      title={item ? "Edit vehicle" : "Add vehicle"}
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
              capacity: Number(form.get("capacity")),
              ...(form.get("operator")
                ? { operator_id: Number(form.get("operator")) }
                : {}),
              ...(!item
                ? { name: form.get("name") }
                : { expected_updated_at: item.updated_at }),
            };
            await api(
              "/vehicles" + (item ? "/" + item.id : ""),
              item ? "PATCH" : "POST",
              payload,
              data.user.id,
            );
            data.tell(
              item
                ? "Vehicle updated."
                : "Vehicle registered. Share its position and confirm availability for dispatch.",
            );
            data.refresh();
            close();
          });
        }}
      >
        {item ? (
          <h3>{item.name}</h3>
        ) : (
          <label>
            Vehicle name
            <input required name="name" maxLength={100} />
          </label>
        )}
        <label>
          Capacity
          <input
            name="capacity"
            type="number"
            min={1}
            max={1000}
            required
            defaultValue={item?.capacity}
          />
        </label>
        <Operator data={data} role="rescue" current={item?.operator_id} />
        {item && data.user.role === "admin" && (
          <small>
            Changing operator clears the last position and marks the vehicle
            unavailable.
          </small>
        )}
        <ErrorMessage message={task.error} />
        <Submit busy={task.busy}>
          {item ? "Save changes" : "Save vehicle"}
        </Submit>
      </form>
    </Dialog>
  );
}

export function Fleet({ data }: { data: Context }) {
  const [form, setForm] = useState<Vehicle | "new">();
  const [focus, setFocus] = useState<Point>();
  const task = useAction();
  const points = data.vehicles.flatMap((v) =>
    v.lat != null && v.lng != null
      ? [
          {
            lat: v.lat,
            lng: v.lng,
            kind: "vehicle",
            label: v.name,
            select: () =>
              document
                .getElementById("v" + v.id)
                ?.scrollIntoView({ block: "nearest" }),
          },
        ]
      : [],
  );
  return (
    <div className="split">
      <section className="panel">
        <div className="inset stack">
          <div className="spread">
            <h2>Vehicles</h2>
            <span className="count">{data.vehicles.length}</span>
          </div>
          <button className="primary" onClick={() => setForm("new")}>
            <Plus />
            Add vehicle
          </button>
          <p className="muted">
            Dispatch requires a position from the past 30 minutes. Share your
            device location only while with the vehicle.
          </p>
          <ErrorMessage message={task.error} />
        </div>
        {!data.vehicles.length && (
          <Blank icon={<Truck />} title="No registered vehicles">
            Add a vehicle to manage its capacity, position and availability.
          </Blank>
        )}
        {data.vehicles.map((v) => {
          const owner = v.operator_id === data.user.id;
          const editable = owner || data.user.role === "admin";
          const ready = v.status === "available";
          const position =
            v.lat != null && v.lng != null
              ? { lat: v.lat, lng: v.lng }
              : undefined;
          const job = data.incidents.find(
            (i) =>
              i.vehicle_id === v.id &&
              ["assigned", "in_progress"].includes(i.status),
          );
          return (
            <article className="record" id={"v" + v.id} key={v.id}>
              <div className="spread">
                <span className={"badge " + (ready ? "ok" : "")}>
                  {words(v.status)}
                </span>
                <span>{v.capacity} seats</span>
              </div>
              <h3>{v.name}</h3>
              <p>
                Operator ·{" "}
                {owner
                  ? "You"
                  : (data.users.find((u) => u.id === v.operator_id)?.email ??
                    "#" + v.operator_id)}
              </p>
              {job && (
                <p>
                  Mission #{job.id} · {job.title}
                </p>
              )}
              {position && v.location_at ? (
                <div>
                  <button className="text" onClick={() => setFocus(position)}>
                    <MapPin />
                    {coords(position)}
                  </button>
                  <p className="muted">
                    Last position · {stamp(v.location_at)}
                  </p>
                  {stale(v.location_at, 30) && (
                    <strong className="warning">Position out of date</strong>
                  )}
                </div>
              ) : (
                <p className="muted">No location shared yet</p>
              )}
              <div className="wrap">
                {owner && (
                  <button
                    disabled={task.busy}
                    onClick={() =>
                      task.run(async () => {
                        const point = await locate();
                        await api(
                          "/vehicles/" + v.id + "/location",
                          "POST",
                          { ...point, expected_updated_at: v.updated_at },
                          data.user.id,
                        );
                        setFocus(point);
                        data.refresh();
                        data.tell(
                          "Position updated once. No continuous tracking.",
                        );
                      })
                    }
                  >
                    <Crosshair />
                    Share location
                  </button>
                )}
                {editable &&
                  ["available", "unavailable"].includes(v.status) && (
                    <>
                      <button
                        disabled={task.busy}
                        onClick={() =>
                          task.run(async () => {
                            await api(
                              "/vehicles/" + v.id,
                              "PATCH",
                              {
                                status: ready ? "unavailable" : "available",
                                expected_updated_at: v.updated_at,
                              },
                              data.user.id,
                            );
                            data.refresh();
                          })
                        }
                      >
                        {ready ? "Mark unavailable" : "Mark available"}
                      </button>
                      <button onClick={() => setForm(v)}>Edit vehicle</button>
                    </>
                  )}
                {job && (
                  <button
                    onClick={() => {
                      location.hash = "incidents";
                    }}
                  >
                    Review incidents
                    <ArrowRight />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>
      <GeoMap points={points} focus={focus} />
      {form && (
        <VehicleForm
          data={data}
          item={form === "new" ? undefined : form}
          close={() => setForm(undefined)}
        />
      )}
    </div>
  );
}

function Assignment({
  data,
  item,
  allocation,
  close,
}: {
  data: Context;
  item: Incident;
  allocation: Allocation;
  close: () => void;
}) {
  const task = useAction();
  const busy = new Set(
    data.vehicles
      .filter((v) => ["assigned", "in_progress"].includes(v.status))
      .map((v) => v.operator_id),
  );
  const fleet = data.vehicles.filter(
    (v) =>
      v.status === "available" &&
      v.capacity >= item.people &&
      v.location_at &&
      !stale(v.location_at, 30) &&
      !busy.has(v.operator_id) &&
      (data.user.role === "admin" || v.operator_id === data.user.id),
  );
  const centers = data.hospitals.filter(
    (h) =>
      h.verified && beds(h) >= item.people && !stale(h.beds_updated_at, 1440),
  );
  return (
    <Dialog title="Assign mission" close={close} busy={task.busy}>
      <form
        className="stack inset"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          task.run(async () => {
            await api(
              "/incidents/" + item.id + "/assign",
              "POST",
              {
                vehicle_id: Number(form.get("vehicle")),
                hospital_id: item.needs_beds
                  ? Number(form.get("center"))
                  : null,
                note: form.get("note"),
                expected_updated_at: item.updated_at,
              },
              data.user.id,
            );
            data.tell("Mission assigned. Manage progress from Incidents.");
            data.refresh();
            close();
          });
        }}
      >
        <h3>
          #{item.id} · {item.title}
        </h3>
        <p>
          {allocation.reason} Select any eligible resource to override this
          suggestion.
        </p>
        <label>
          Vehicle
          <select
            name="vehicle"
            required
            defaultValue={allocation.vehicle_id ?? ""}
          >
            <option value="">Select vehicle</option>
            {fleet.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.capacity} seats
              </option>
            ))}
          </select>
        </label>
        {!fleet.length && (
          <p className="warning">
            No vehicle you can assign has enough seats, a free operator and a
            recent position.
          </p>
        )}
        {item.needs_beds && (
          <label>
            Hospital
            <select
              required
              name="center"
              defaultValue={allocation.hospital_id ?? ""}
            >
              <option value="">Select hospital</option>
              {centers.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} · {beds(h)} free
                </option>
              ))}
            </select>
          </label>
        )}
        {item.needs_beds && !centers.length && (
          <p className="warning">
            No verified hospital has reported enough free beds in the past 24
            hours.
          </p>
        )}
        <label>
          Assignment note
          <textarea name="note" maxLength={500} />
        </label>
        <ErrorMessage message={task.error} />
        <Submit
          busy={
            task.busy || !fleet.length || (item.needs_beds && !centers.length)
          }
        >
          Confirm assignment
        </Submit>
      </form>
    </Dialog>
  );
}

export function Dispatch({ data }: { data: Context }) {
  const [list, setList] = useState<Allocation[]>();
  const [selected, setSelected] = useState<{
    item: Incident;
    allocation: Allocation;
  }>();
  const [error, setError] = useState("");
  const [focus, setFocus] = useState<Point>();
  useEffect(() => {
    let current = true;
    api<Allocation[]>("/allocations", "GET", undefined, data.user.id)
      .then((rows) => {
        if (current) {
          setList(rows);
          setError("");
        }
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [data.incidents, data.user.id]);
  const pending = data.incidents.filter((i) => i.status === "acknowledged");
  const markers = [
    ...pending.map((i) => ({ ...i, label: i.title, kind: i.severity })),
    ...data.vehicles.flatMap((v) =>
      v.lat != null && v.lng != null
        ? [{ lat: v.lat, lng: v.lng, kind: "vehicle", label: v.name }]
        : [],
    ),
    ...data.hospitals
      .filter((h) => h.verified)
      .map((h) => ({ ...h, label: h.name, kind: "hospital" })),
  ];
  return (
    <div className="split">
      <section className="panel">
        <div className="inset stack">
          <div className="spread">
            <h2>Suggested assignments</h2>
            <span className="count">{pending.length}</span>
          </div>
          <p className="muted">
            Priority first, then straight-line distance. Check roads before
            dispatch. Suggestions reserve nothing.
          </p>
        </div>
        {error ? (
          <ErrorMessage message={error} />
        ) : !list ? (
          <Loading />
        ) : !pending.length ? (
          <Blank icon={<Ambulance />} title="No incidents awaiting dispatch">
            Acknowledge a report in Incidents to review available resources.
          </Blank>
        ) : (
          list.map((a) => {
            const i = pending.find((p) => p.id === a.incident_id);
            if (!i) return null;
            const v = data.vehicles.find(
              (vehicle) => vehicle.id === a.vehicle_id,
            );
            const h = data.hospitals.find(
              (center) => center.id === a.hospital_id,
            );
            return (
              <article className="record" key={i.id}>
                <div className="spread">
                  <span className={"badge " + i.severity}>
                    {words(i.severity)}
                  </span>
                  #{i.id} · {i.people} affected
                </div>
                <h3>{i.title}</h3>
                {v && (
                  <strong>
                    {v.name}
                    {h ? " → " + h.name : ""} · {a.distance_km?.toFixed(1)} km
                  </strong>
                )}
                <p>{a.reason}</p>
                <div className="wrap">
                  <button
                    className="primary"
                    onClick={() => setSelected({ item: i, allocation: a })}
                  >
                    Assign
                  </button>
                  <button onClick={() => setFocus(i)}>
                    <MapPin />
                    Locate
                  </button>
                  <button
                    onClick={() =>
                      data.openRoutes(
                        i,
                        v?.lat != null && v.lng != null
                          ? { lat: v.lat, lng: v.lng }
                          : undefined,
                      )
                    }
                  >
                    <Route />
                    Route
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>
      <div className="map-region">
        <GeoMap points={markers} focus={focus} />
        <div className="legend">
          <span>
            <i className="vehicle" />
            Last positions
          </span>
          <span>
            <i className="hospital" />
            Hospitals
          </span>
        </div>
      </div>
      {selected && (
        <Assignment
          data={data}
          item={selected.item}
          allocation={selected.allocation}
          close={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

function RoleRow({ account, data }: { account: User; data: Context }) {
  const [role, setRole] = useState<Role>(account.role);
  const task = useAction();
  return (
    <form
      className="account"
      onSubmit={(e) => {
        e.preventDefault();
        if (
          window.confirm(
            "Grant " +
              roles[role] +
              " access to " +
              account.email +
              "? Existing sessions will end.",
          )
        )
          task.run(async () => {
            await api("/users/" + account.id, "PATCH", { role }, data.user.id);
            data.refresh();
            data.tell("Access updated. The account must sign in again.");
          });
      }}
    >
      <div>
        <strong>{account.email}</strong>
        <p className="muted">
          #{account.id} · {roles[account.role]}
        </p>
      </div>
      {account.id === data.user.id ? (
        <span className="badge">Your account</span>
      ) : (
        <div className="wrap">
          <select
            aria-label={"Role for " + account.email}
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
          >
            {Object.entries(roles).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
          <button disabled={task.busy || role === account.role}>
            Update role
          </button>
        </div>
      )}
      <ErrorMessage message={task.error} />
    </form>
  );
}
export function Administration({ data }: { data: Context }) {
  const [search, setSearch] = useState("");
  return (
    <div className="split admin">
      <section className="panel">
        <div className="inset stack">
          <h2>Account access</h2>
          <p className="muted">
            Verify the person’s identity and responsibilities before granting
            operator or administrator access.
          </p>
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Search accounts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search email addresses"
            />
          </div>
        </div>
        {data.users
          .filter((u) => u.email.toLowerCase().includes(search.toLowerCase()))
          .map((u) => (
            <RoleRow key={u.id + u.role} data={data} account={u} />
          ))}
      </section>
      <section className="panel inset stack">
        <h2>Recent audit events</h2>
        <History
          path="/audit"
          accountId={data.user.id}
          updatedAt={data.users}
        />
      </section>
    </div>
  );
}
