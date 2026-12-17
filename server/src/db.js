/* Parallax Online: every D1 statement (prepared statements only; values are always bound, never spliced in).
   db is env.DB (D1: prepare(sql).bind(…).first() / .all() / .run(), batch([…]) runs as one transaction). */

const rows = async (stmt) => (await stmt.all()).results || [];

/* ---------- players ---------- */

export const playerById = (db, id) => db.prepare('SELECT * FROM players WHERE id = ?1').bind(id).first();
export const playerByUid = (db, uid) => db.prepare('SELECT * FROM players WHERE uid = ?1').bind(uid).first();

export function insertPlayer(db, p) {
  return db.prepare('INSERT INTO players (id, uid, created, seen) VALUES (?1, ?2, ?3, ?3)').bind(p.id, p.uid, p.at).run();
}
export function touchSeen(db, id, at) { return db.prepare('UPDATE players SET seen = ?2 WHERE id = ?1').bind(id, at); }

// fields: { nickname?: { nickname, key }, publicProfile?, postResults?, donate? } (validate.mePatch). Column names
// come from this fixed map, never from the request.
const COLS = { publicProfile: 'public_profile', postResults: 'post_results', donate: 'donate' };
export function patchPlayer(db, id, fields) {
  const sets = [], vals = [id];
  if (fields.nickname) { vals.push(fields.nickname.nickname, fields.nickname.key); sets.push('nickname = ?' + (vals.length - 1), 'nick_key = ?' + vals.length); }
  for (const k of Object.keys(COLS)) {
    if (fields[k] === undefined) continue;
    vals.push(fields[k] ? 1 : 0);
    sets.push(COLS[k] + ' = ?' + vals.length);
  }
  return db.prepare('UPDATE players SET ' + sets.join(', ') + ' WHERE id = ?1').bind(...vals);
}
export const setHiddenPlayer = (db, id, hidden) => db.prepare('UPDATE players SET hidden = ?2 WHERE id = ?1').bind(id, hidden ? 1 : 0);

/* ---------- sessions and sign-in values ---------- */

export function sessionPlayer(db, hash) {
  return db.prepare('SELECT s.expires AS s_expires, p.* FROM sessions s JOIN players p ON p.id = s.pid WHERE s.hash = ?1').bind(hash).first();
}
export const insertSession = (db, hash, pid, expires) => db.prepare('INSERT INTO sessions (hash, pid, expires) VALUES (?1, ?2, ?3)').bind(hash, pid, expires);
export const rollSession = (db, hash, expires) => db.prepare('UPDATE sessions SET expires = ?2 WHERE hash = ?1').bind(hash, expires);
export const deleteSession = (db, hash) => db.prepare('DELETE FROM sessions WHERE hash = ?1').bind(hash);

export const insertLogin = (db, hash, kind, data, expires) => db.prepare('INSERT INTO logins (hash, kind, data, expires) VALUES (?1, ?2, ?3, ?4)').bind(hash, kind, data, expires);
// Takes a state or a code once: the row is deleted in the same statement that reads it.
export function takeLogin(db, hash, kind) {
  return db.prepare('DELETE FROM logins WHERE hash = ?1 AND kind = ?2 RETURNING data, expires').bind(hash, kind).first();
}
export const pruneLogins = (db, now) => db.prepare('DELETE FROM logins WHERE expires < ?1').bind(now);

/* ---------- limits ---------- */

// The count after this request (a request over the limit still counts, so retrying does not help).
export async function bump(db, pid, day, what) {
  const r = await db.prepare('INSERT INTO counters (pid, day, what, n) VALUES (?1, ?2, ?3, 1) ' +
    'ON CONFLICT (pid, day, what) DO UPDATE SET n = n + 1 RETURNING n').bind(pid, day, what).first();
  return r ? r.n : 1;
}

/* ---------- results and boards ---------- */

export function insertResult(db, r) {
  return db.prepare('INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, app, status, at) ' +
    "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'new', ?11)")
    .bind(r.id, r.pid, r.kind, r.key, r.attempt, r.score, r.misses, JSON.stringify(r.extra), JSON.stringify(r.detail), r.app, r.at);
}
export const resultById = (db, id) => db.prepare('SELECT * FROM results WHERE id = ?1').bind(id).first();
export const setHiddenResult = (db, id, hidden) => db.prepare('UPDATE results SET hidden = ?2 WHERE id = ?1').bind(id, hidden ? 1 : 0);

// On boards, profiles and the community goal: not hidden, not flagged, not from an app that had not updated.
const VISIBLE = "r.hidden = 0 AND r.status NOT IN ('flagged', 'old-version') AND p.hidden = 0 AND p.post_results = 1 AND p.nickname IS NOT NULL";

// The statements that rebuild a player's board rows: one board (kind, key) or all of the player's boards.
export function refreshEntries(db, pid, kind, key) {
  if (kind) {
    return [
      db.prepare('DELETE FROM entries WHERE kind = ?1 AND key = ?2 AND pid = ?3').bind(kind, key, pid),
      db.prepare('INSERT INTO entries (kind, key, pid, rid, score, misses) SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses ' +
        'FROM results r JOIN players p ON p.id = r.pid WHERE r.kind = ?1 AND r.key = ?2 AND r.pid = ?3 AND ' + VISIBLE +
        ' ORDER BY r.score DESC, r.misses ASC, r.at ASC LIMIT 1').bind(kind, key, pid),
    ];
  }
  return [
    db.prepare('DELETE FROM entries WHERE pid = ?1').bind(pid),
    db.prepare('INSERT INTO entries (kind, key, pid, rid, score, misses) SELECT kind, key, pid, id, score, misses FROM (' +
      'SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses, ROW_NUMBER() OVER (PARTITION BY r.kind, r.key ' +
      'ORDER BY r.score DESC, r.misses ASC, r.at ASC) AS rn FROM results r JOIN players p ON p.id = r.pid ' +
      "WHERE r.pid = ?1 AND r.kind IN ('daily', 'climb') AND " + VISIBLE + ') WHERE rn = 1').bind(pid),
  ];
}

export function histogram(db, kind, key) {
  return rows(db.prepare('SELECT score, misses, COUNT(*) AS n FROM entries WHERE kind = ?1 AND key = ?2 GROUP BY score, misses').bind(kind, key));
}
export function boardRows(db, kind, key, limit, offset) {
  return rows(db.prepare('SELECT e.pid AS id, e.rid AS rid, p.nickname AS nickname, e.score AS score, e.misses AS misses, r.extra AS extra ' +
    'FROM entries e JOIN players p ON p.id = e.pid JOIN results r ON r.id = e.rid WHERE e.kind = ?1 AND e.key = ?2 ' +
    'ORDER BY e.score DESC, e.misses ASC, e.pid ASC LIMIT ?3 OFFSET ?4').bind(kind, key, limit, offset));
}
export const myEntry = (db, kind, key, pid) => db.prepare('SELECT score, misses FROM entries WHERE kind = ?1 AND key = ?2 AND pid = ?3').bind(kind, key, pid).first();
export async function tiesBefore(db, kind, key, score, misses, pid) {
  const r = await db.prepare('SELECT COUNT(*) AS n FROM entries WHERE kind = ?1 AND key = ?2 AND score = ?3 AND misses = ?4 AND pid < ?5')
    .bind(kind, key, score, misses, pid).first();
  return r ? r.n : 0;
}
export function myResults(db, kind, key, pid) {
  return rows(db.prepare('SELECT id, attempt, score, misses, status, hidden FROM results WHERE kind = ?1 AND key = ?2 AND pid = ?3 ORDER BY score DESC, misses ASC')
    .bind(kind, key, pid));
}

// The community goal's sums for a week (Monday key, Sunday key).
export async function weekSums(db, monday, sunday) {
  const climb = await db.prepare('SELECT COALESCE(SUM(r.score), 0) AS metres FROM results r JOIN players p ON p.id = r.pid ' +
    "WHERE r.kind = 'climb' AND r.key = ?1 AND " + VISIBLE).bind(monday).first();
  const daily = await db.prepare('SELECT COUNT(*) AS plays FROM results r JOIN players p ON p.id = r.pid ' +
    "WHERE r.kind = 'daily' AND r.key >= ?1 AND r.key <= ?2 AND " + VISIBLE).bind(monday, sunday).first();
  const players = await db.prepare('SELECT COUNT(DISTINCT r.pid) AS n FROM results r JOIN players p ON p.id = r.pid ' +
    "WHERE ((r.kind = 'climb' AND r.key = ?1) OR (r.kind = 'daily' AND r.key >= ?1 AND r.key <= ?2)) AND " + VISIBLE).bind(monday, sunday).first();
  return { rungs: climb ? climb.metres : 0, dailyPlays: daily ? daily.plays : 0, players: players ? players.n : 0 };
}

/* ---------- profiles ---------- */

export function upsertSnapshot(db, pid, day, data, mean) {
  return db.prepare('INSERT INTO snapshots (pid, day, data, mean) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (pid, day) DO UPDATE SET data = ?3, mean = ?4')
    .bind(pid, day, JSON.stringify(data), mean);
}
export const latestSnapshot = (db, pid) => db.prepare('SELECT day, data FROM snapshots WHERE pid = ?1 ORDER BY day DESC LIMIT 1').bind(pid).first();
export const deleteSnapshots = (db, pid) => db.prepare('DELETE FROM snapshots WHERE pid = ?1').bind(pid);
export function recentDaily(db, pid, limit) {
  return rows(db.prepare("SELECT r.id AS rid, r.key AS key, r.score AS score, r.extra AS extra FROM results r JOIN players p ON p.id = r.pid WHERE r.pid = ?1 AND r.kind = 'daily' AND " +
    VISIBLE + ' ORDER BY r.key DESC LIMIT ?2').bind(pid, limit));
}
export function climbBest(db, pid) {
  return db.prepare("SELECT r.id AS rid, r.key AS week, r.score AS height, r.misses AS misses FROM results r JOIN players p ON p.id = r.pid WHERE r.pid = ?1 AND r.kind = 'climb' AND " +
    VISIBLE + ' ORDER BY r.score DESC, r.misses ASC, r.key DESC LIMIT 1').bind(pid).first();
}
// The most-improved board's input: each public player's earliest snapshot since `since` and their latest one.
export function improvedPairs(db, since) {
  return rows(db.prepare('SELECT s.pid AS pid, p.nickname AS nickname, s.day AS day, s.data AS data FROM snapshots s JOIN players p ON p.id = s.pid ' +
    'WHERE p.public_profile = 1 AND p.hidden = 0 AND p.nickname IS NOT NULL AND s.day >= ?1 AND (' +
    's.day = (SELECT MIN(day) FROM snapshots WHERE pid = s.pid AND day >= ?1) OR s.day = (SELECT MAX(day) FROM snapshots WHERE pid = s.pid))').bind(since));
}
export const readCache = (db, key) => db.prepare('SELECT data, at FROM cache WHERE key = ?1').bind(key).first();
export const writeCache = (db, key, data, at) => db.prepare('INSERT INTO cache (key, data, at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET data = ?2, at = ?3').bind(key, data, at);
export const dropCache = (db) => db.prepare('DELETE FROM cache');

/* ---------- challenges ---------- */

export const insertChallenge = (db, c) => db.prepare('INSERT INTO challenges (id, pid, spec, created, expires) VALUES (?1, ?2, ?3, ?4, ?5)').bind(c.id, c.pid, JSON.stringify(c.spec), c.at, c.expires);
export const challengeById = (db, id) => db.prepare('SELECT c.*, p.nickname AS nickname, p.hidden AS p_hidden FROM challenges c LEFT JOIN players p ON p.id = c.pid WHERE c.id = ?1').bind(id).first();
export function challengeResults(db, id, limit) {
  return rows(db.prepare("SELECT r.id AS rid, r.pid AS id, p.nickname AS nickname, r.score AS score, 0 AS misses, r.extra AS extra FROM results r JOIN players p ON p.id = r.pid " +
    "WHERE r.kind = 'challenge' AND r.key = ?1 AND r.hidden = 0 AND p.hidden = 0 AND p.nickname IS NOT NULL ORDER BY r.score DESC, r.pid ASC LIMIT ?2").bind(id, limit));
}

/* ---------- reports ---------- */

export function insertReport(db, r) {
  return db.prepare('INSERT INTO reports (id, by_pid, kind, target, target_pid, reason, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ' +
    'ON CONFLICT (by_pid, kind, target) DO NOTHING').bind(r.id, r.by, r.kind, r.target, r.targetPid, r.reason, r.at);
}
// Open reports grouped by what they are about, with that player or result and its owner, in one query (a Worker on
// the free plan may make only 50 D1 calls per request).
export function openReports(db, limit) {
  return rows(db.prepare('SELECT g.kind AS kind, g.target AS target, g.n AS n, g.first AS first, g.last AS last, g.reasons AS reasons, ' +
    'pl.id AS p_id, pl.nickname AS p_nickname, pl.hidden AS p_hidden, r.id AS r_id, r.kind AS r_kind, r.key AS r_key, r.attempt AS r_attempt, ' +
    'r.score AS r_score, r.misses AS r_misses, r.status AS r_status, r.reason AS r_reason, r.hidden AS r_hidden, ' +
    'o.id AS o_id, o.nickname AS o_nickname, o.hidden AS o_hidden FROM (' +
    "SELECT kind, target, COUNT(*) AS n, MIN(at) AS first, MAX(at) AS last, GROUP_CONCAT(reason, ' | ') AS reasons FROM reports " +
    'WHERE resolved = 0 GROUP BY kind, target ORDER BY n DESC, last DESC LIMIT ?1) g ' +
    "LEFT JOIN players pl ON g.kind = 'player' AND pl.id = g.target " +
    "LEFT JOIN results r ON g.kind = 'result' AND r.id = g.target " +
    'LEFT JOIN players o ON o.id = r.pid ORDER BY g.n DESC, g.last DESC').bind(limit));
}
export const resolveReports = (db, kind, target) => db.prepare('UPDATE reports SET resolved = 1 WHERE kind = ?1 AND target = ?2').bind(kind, target);

/* ---------- donations ---------- */

export function upsertDonation(db, pid, week, data, at) {
  return db.prepare('INSERT INTO donations (pid, week, data, size, at) VALUES (?1, ?2, ?3, ?4, ?5) ' +
    'ON CONFLICT (pid) DO UPDATE SET week = ?2, data = ?3, size = ?4, at = ?5').bind(pid, week, data, data.length, at);
}
export const donationOf = (db, pid) => db.prepare('SELECT week, size, at FROM donations WHERE pid = ?1').bind(pid).first();
export const deleteDonations = (db, pid) => db.prepare('DELETE FROM donations WHERE pid = ?1').bind(pid);

/* ---------- export and delete (everything about one player) ---------- */

export async function exportAll(db, pid) {
  const q = (sql) => rows(db.prepare(sql).bind(pid));
  const [player] = await q('SELECT id, uid, nickname, public_profile, post_results, donate, admin, hidden, created, seen FROM players WHERE id = ?1');
  return {
    player: player || null,
    sessions: await q('SELECT expires FROM sessions WHERE pid = ?1 ORDER BY expires'),
    results: await q('SELECT id, kind, key, attempt, score, misses, extra, detail, app, status, reason, hidden, at FROM results WHERE pid = ?1 ORDER BY at'),
    boards: await q('SELECT kind, key, rid, score, misses FROM entries WHERE pid = ?1 ORDER BY kind, key'),
    snapshots: await q('SELECT day, data FROM snapshots WHERE pid = ?1 ORDER BY day'),
    challenges: await q('SELECT id, spec, created, expires FROM challenges WHERE pid = ?1 ORDER BY created'),
    reportsMade: await q('SELECT id, kind, target, reason, at, resolved FROM reports WHERE by_pid = ?1 ORDER BY at'),
    reportsAbout: (await q('SELECT COUNT(*) AS n FROM reports WHERE target_pid = ?1'))[0].n,
    donations: await q('SELECT week, size, at, data FROM donations WHERE pid = ?1'),
    counters: await q('SELECT day, what, n FROM counters WHERE pid = ?1 ORDER BY day, what'),
  };
}
// Every row about the player, in one transaction. Other players' results on this player's challenges stay theirs.
export function deleteAllStatements(db, pid) {
  return [
    'DELETE FROM entries WHERE pid = ?1',
    'DELETE FROM results WHERE pid = ?1',
    'DELETE FROM snapshots WHERE pid = ?1',
    'DELETE FROM sessions WHERE pid = ?1',
    'DELETE FROM challenges WHERE pid = ?1',
    'DELETE FROM reports WHERE by_pid = ?1 OR target_pid = ?1',
    'DELETE FROM donations WHERE pid = ?1',
    'DELETE FROM counters WHERE pid = ?1',
    "DELETE FROM logins WHERE kind = 'code' AND data = ?1",
    'DELETE FROM players WHERE id = ?1',
  ].map((sql) => db.prepare(sql).bind(pid)).concat([db.prepare('DELETE FROM cache')]);
}
// The tables and columns that name a player (tests check that a deletion leaves none).
export const PLAYER_COLUMNS = [['players', 'id'], ['sessions', 'pid'], ['results', 'pid'], ['entries', 'pid'], ['snapshots', 'pid'],
  ['challenges', 'pid'], ['reports', 'by_pid'], ['reports', 'target_pid'], ['donations', 'pid'], ['counters', 'pid'], ['logins', 'data']];
