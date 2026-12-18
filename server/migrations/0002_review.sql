-- Parallax Online: the 1.4 review round (docs/dev/reviews/RV-online-1.4.md; docs/dev/v1.4/ONLINE.md "Changes",
-- 18 Dec). Times are milliseconds since 1970 (UTC); days and weeks are 'YYYY-MM-DD' keys. Nothing here holds an IP
-- address, a browser string, a language, a time zone, or a Discord name, avatar, email or raw id.

-- H1: a one-time login code is bound to the device that started the sign-in: nh is the SHA-256 of that device's
-- nonce, and the exchange must present the nonce. OAuth states are signed by the Worker and no longer stored.
ALTER TABLE logins ADD COLUMN nh TEXT;
DELETE FROM logins WHERE kind = 'state';

-- H2: server values; 'key-check' is the fingerprint of ID_HASH_KEY (its HMAC of a fixed text), written by the deploy
-- that makes the key. A Worker whose key does not match fails /v1/health and refuses sign-ins.
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- M1: sums kept as results change, so that reads stay small on the free plan.
-- A board's histogram: how many entries have each score (and misses); boards rank from it.
CREATE TABLE hist (
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  score INTEGER NOT NULL,
  misses INTEGER NOT NULL,
  n INTEGER NOT NULL,
  PRIMARY KEY (kind, key, score, misses)
);
-- A player's totals for a week (its Monday) from their visible results: metres (cleared rungs of every Climb run),
-- runs, Daily plays, and the points and count of the Dailies the verify job found ok (most improved).
CREATE TABLE tally (
  week TEXT NOT NULL,
  pid TEXT NOT NULL,
  metres INTEGER NOT NULL,
  runs INTEGER NOT NULL,
  plays INTEGER NOT NULL,
  vpoints INTEGER NOT NULL,
  vplays INTEGER NOT NULL,
  PRIMARY KEY (week, pid)
);
CREATE INDEX tally_pid ON tally(pid);
-- A week's sums for the community goal (players = the week's tally rows).
CREATE TABLE weeks (
  week TEXT PRIMARY KEY,
  metres INTEGER NOT NULL,
  runs INTEGER NOT NULL,
  plays INTEGER NOT NULL,
  players INTEGER NOT NULL
);

-- L2: nicknames are unique on a folded form (case, and 0/o, 1/l/i, 5/s: server/src/validate.js fold). A name that
-- would collide keeps its old key.
UPDATE OR IGNORE players SET nick_key = replace(replace(replace(replace(lower(nickname), '0', 'o'), '1', 'i'), 'l', 'i'), '5', 's')
  WHERE nickname IS NOT NULL;

-- The kept sums for what the database holds already (server/src/db.js rebuildStatements; a new database has nothing).
INSERT INTO hist (kind, key, score, misses, n) SELECT kind, key, score, misses, COUNT(*) FROM entries GROUP BY kind, key, score, misses;
INSERT INTO tally (week, pid, metres, runs, plays, vpoints, vplays) SELECT wk, pid,
  SUM(CASE WHEN kind = 'climb' THEN score ELSE 0 END), SUM(kind = 'climb'), SUM(kind = 'daily'),
  SUM(CASE WHEN kind = 'daily' AND status = 'ok' THEN score ELSE 0 END), SUM(kind = 'daily' AND status = 'ok')
  FROM (SELECT r.pid AS pid, r.kind AS kind, r.score AS score, r.status AS status,
    CASE WHEN r.kind = 'climb' THEN r.key ELSE date(r.key, '-6 days', 'weekday 1') END AS wk
    FROM results r JOIN players p ON p.id = r.pid
    WHERE r.kind IN ('daily', 'climb') AND r.hidden = 0 AND r.status NOT IN ('flagged', 'old-version') AND p.hidden = 0
      AND p.post_results = 1 AND p.nickname IS NOT NULL)
  GROUP BY wk, pid;
INSERT INTO weeks (week, metres, runs, plays, players) SELECT week, SUM(metres), SUM(runs), SUM(plays), COUNT(*) FROM tally GROUP BY week;
DELETE FROM cache;
