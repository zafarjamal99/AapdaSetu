CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'citizen' CHECK(role IN ('citizen','admin','hospital','rescue')),
    created_at TEXT NOT NULL
);

CREATE TABLE sessions (
    digest TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);

CREATE TABLE hospitals (
    id INTEGER PRIMARY KEY,
    operator_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90),
    lng REAL NOT NULL CHECK(lng BETWEEN -180 AND 180),
    verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
    total_beds INTEGER NOT NULL CHECK(total_beds BETWEEN 0 AND 100000),
    available_beds INTEGER NOT NULL CHECK(available_beds BETWEEN 0 AND total_beds),
    reserved_beds INTEGER NOT NULL DEFAULT 0 CHECK(reserved_beds BETWEEN 0 AND available_beds),
    resources TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX hospital_operator ON hospitals(operator_id);
CREATE INDEX hospital_search ON hospitals(verified,lat,lng);

CREATE TABLE vehicles (
    id INTEGER PRIMARY KEY,
    operator_id INTEGER NOT NULL REFERENCES users(id),
    name TEXT UNIQUE NOT NULL COLLATE NOCASE,
    capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 1000),
    status TEXT NOT NULL DEFAULT 'unavailable' CHECK(status IN ('unavailable','available','assigned','in_progress')),
    lat REAL CHECK(lat BETWEEN -90 AND 90),
    lng REAL CHECK(lng BETWEEN -180 AND 180),
    location_at TEXT,
    updated_at TEXT NOT NULL
);
CREATE INDEX vehicle_operator ON vehicles(operator_id);
CREATE INDEX available_vehicles ON vehicles(status,location_at);
CREATE UNIQUE INDEX operator_mission ON vehicles(operator_id) WHERE status IN ('assigned','in_progress');

CREATE TABLE incidents (
    id INTEGER PRIMARY KEY,
    client_id TEXT NOT NULL,
    reporter_id INTEGER NOT NULL REFERENCES users(id),
    request_digest TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    severity TEXT NOT NULL CHECK(severity IN ('low','medium','high','critical')),
    sos INTEGER NOT NULL CHECK(sos IN (0,1) AND (sos=0 OR severity='critical')),
    lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90),
    lng REAL NOT NULL CHECK(lng BETWEEN -180 AND 180),
    people INTEGER NOT NULL CHECK(people BETWEEN 1 AND 1000),
    needs_beds INTEGER NOT NULL CHECK(needs_beds IN (0,1)),
    status TEXT NOT NULL DEFAULT 'reported' CHECK(status IN ('reported','acknowledged','assigned','in_progress','resolved','withdrawn')),
    vehicle_id INTEGER REFERENCES vehicles(id),
    hospital_id INTEGER REFERENCES hospitals(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(reporter_id,client_id)
);
CREATE INDEX incidents_queue ON incidents(status,severity,created_at);
CREATE INDEX incidents_reporter ON incidents(reporter_id,updated_at);
CREATE INDEX incidents_recent ON incidents(updated_at);
CREATE UNIQUE INDEX vehicle_mission ON incidents(vehicle_id) WHERE status IN ('assigned','in_progress');

CREATE TABLE images (
    incident_id INTEGER PRIMARY KEY REFERENCES incidents(id) ON DELETE CASCADE,
    content BLOB NOT NULL
);

CREATE TABLE audit_log (
    id INTEGER PRIMARY KEY,
    actor_id INTEGER REFERENCES users(id),
    entity TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    action TEXT NOT NULL,
    changes TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX audit_history ON audit_log(entity,entity_id,id);
CREATE TRIGGER no_audit_updates BEFORE UPDATE ON audit_log BEGIN
    SELECT RAISE(ABORT,'Audit records are append-only.');
END;
CREATE TRIGGER no_audit_deletes BEFORE DELETE ON audit_log BEGIN
    SELECT RAISE(ABORT,'Audit records are append-only.');
END;

CREATE TABLE hazards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lat REAL NOT NULL CHECK(lat BETWEEN -90 AND 90),
    lng REAL NOT NULL CHECK(lng BETWEEN -180 AND 180),
    kind TEXT NOT NULL CHECK(kind IN ('hazard','closure')),
    description TEXT NOT NULL,
    radius_m INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    cleared_at TEXT
);
CREATE INDEX hazards_active ON hazards(cleared_at);
