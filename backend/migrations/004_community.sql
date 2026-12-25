CREATE TABLE community_state (
    incident_id INTEGER PRIMARY KEY REFERENCES incidents(id),
    need TEXT CHECK(need IN ('supplies','translation','remote_support')),
    verdict TEXT NOT NULL DEFAULT 'unverified' CHECK(verdict IN ('unverified','verified','rejected')),
    revision INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE community_flags (
    incident_id INTEGER NOT NULL REFERENCES incidents(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    reason TEXT NOT NULL CHECK(reason IN ('duplicate','inaccurate','spam')),
    pending INTEGER NOT NULL DEFAULT 1 CHECK(pending IN (0,1)),
    PRIMARY KEY(incident_id,user_id)
);
CREATE TABLE community_offers (
    incident_id INTEGER NOT NULL REFERENCES incidents(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    PRIMARY KEY(incident_id,user_id)
);
CREATE INDEX community_active ON incidents(id DESC) WHERE status NOT IN ('withdrawn','resolved');
