-- Parallax Online: the D1 schema (docs/dev/v1.4/ONLINE.md). Times are milliseconds since 1970 (UTC); days and weeks
-- are 'YYYY-MM-DD' keys. Nothing here holds an IP address, a browser string, a language, a time zone, or a Discord
-- name, avatar, email or raw id. Foreign keys are not declared: deletions are explicit (server/src/db.js deleteAll).

-- A player: a random public id, the HMAC of the Discord id (uid), the nickname they picked and their switches.
CREATE TABLE players (
  id TEXT PRIMARY KEY,                  -- random public id (12 characters)
  uid TEXT NOT NULL UNIQUE,             -- HMAC-SHA256(ID_HASH_KEY, Discord user id), hex
  nickname TEXT,                        -- null until the player picks one; nothing is posted before
  nick_key TEXT UNIQUE,                 -- the nickname in lower case: unique ignoring case
  public_profile INTEGER NOT NULL DEFAULT 0,
  post_results INTEGER NOT NULL DEFAULT 1,
  donate INTEGER NOT NULL DEFAULT 0,
  admin INTEGER NOT NULL DEFAULT 0,     -- set only by a workflow run (tools/deploy-server.mjs --admin)
  hidden INTEGER NOT NULL DEFAULT 0,    -- hidden by an admin after a report
  created INTEGER NOT NULL,
  seen INTEGER NOT NULL                 -- last signed-in activity (written at most once a day)
);
CREATE INDEX players_seen ON players(seen);

-- Sessions: only the SHA-256 of each token is stored.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  pid TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_pid ON sessions(pid);
CREATE INDEX sessions_expires ON sessions(expires);

-- OAuth states (10 minutes; data = the app address to return to) and one-time login codes (2 minutes;
-- data = the player id), each stored as the SHA-256 of the value.
CREATE TABLE logins (
  hash TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX logins_expires ON logins(expires);

-- Posted results: the Daily (key = date), the weekly Climb (key = its Monday, attempt A, B or C) and online
-- challenges (key = the challenge id). status: new until the verify job re-scores it, then ok or flagged.
CREATE TABLE results (
  id TEXT PRIMARY KEY,
  pid TEXT NOT NULL,
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  attempt TEXT NOT NULL DEFAULT '',
  score INTEGER NOT NULL,
  misses INTEGER NOT NULL DEFAULT 0,
  extra TEXT NOT NULL DEFAULT '{}',
  detail TEXT NOT NULL,
  app TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  reason TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  UNIQUE (pid, kind, key, attempt)
);
CREATE INDEX results_status ON results(status, at);
CREATE INDEX results_board ON results(kind, key);

-- Boards read this: one row per player and board, the player's best visible result there (refreshed whenever a
-- result, a player's switches or a hide change).
CREATE TABLE entries (
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  pid TEXT NOT NULL,
  rid TEXT NOT NULL,
  score INTEGER NOT NULL,
  misses INTEGER NOT NULL,
  PRIMARY KEY (kind, key, pid)
);
CREATE INDEX entries_order ON entries(kind, key, score DESC, misses, pid);
CREATE INDEX entries_pid ON entries(pid);

-- Stat snapshots a player with a public profile chose to show (one a day; deleted when the profile goes private).
CREATE TABLE snapshots (
  pid TEXT NOT NULL,
  day TEXT NOT NULL,
  data TEXT NOT NULL,
  mean REAL,
  PRIMARY KEY (pid, day)
);
CREATE INDEX snapshots_day ON snapshots(day);

-- Online challenges: the fields of a PXC challenge code; open for 14 days.
CREATE TABLE challenges (
  id TEXT PRIMARY KEY,
  pid TEXT NOT NULL,
  spec TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX challenges_pid ON challenges(pid);
CREATE INDEX challenges_expires ON challenges(expires);

-- Reports on a nickname or a result; target_pid is the player the report is about.
CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  by_pid TEXT NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  target_pid TEXT,
  reason TEXT NOT NULL,
  at INTEGER NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0,
  UNIQUE (by_pid, kind, target)
);
CREATE INDEX reports_open ON reports(resolved, at);
CREATE INDEX reports_target ON reports(target_pid);

-- Requests per player and UTC day, for the limits (rows older than two days are removed by the verify job).
CREATE TABLE counters (
  pid TEXT NOT NULL,
  day TEXT NOT NULL,
  what TEXT NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (pid, day, what)
);

-- Opted-in data donations (the community export; one kept per player, replaced by the next).
CREATE TABLE donations (
  pid TEXT PRIMARY KEY,
  week TEXT NOT NULL,
  data TEXT NOT NULL,
  size INTEGER NOT NULL,
  at INTEGER NOT NULL
);

-- Computed boards (the most-improved board), at most an hour old.
CREATE TABLE cache (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  at INTEGER NOT NULL
);
