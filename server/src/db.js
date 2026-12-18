/* Parallax Online: every D1 statement (prepared statements only; values are always bound, never spliced in).
   db is env.DB (D1: prepare(sql).bind(…).first() / .all() / .run(), batch([…]) runs as one transaction).

   Reads stay small on the free plan (5 million rows read a day; RV-online-1.4 M1): boards read a histogram kept per
   board (hist, one row per score) and the player's neighbourhood by keyset queries on the board's index; the
   community goal reads one row per week (weeks); most improved reads one row per player and week (tally). hist,
   tally and weeks are kept in step by the statements below, in the same transaction as the change that moves them
   (a post, a hide, a switch, a deletion, the verify job), and the verify job rebuilds the recent ones now and then. */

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
// The players among ids still shown on boards, with their nicknames now (most improved is read from a stored copy).
export function shownPlayers(db, ids) {
  if (!ids.length) return Promise.resolve([]);
  const marks = ids.map((x, i) => '?' + (i + 1)).join(', ');
  return rows(db.prepare('SELECT id, nickname FROM players WHERE id IN (' + marks + ') AND hidden = 0 AND post_results = 1 AND nickname IS NOT NULL').bind(...ids));
}

/* ---------- sessions and sign-in values ---------- */

export function sessionPlayer(db, hash) {
  return db.prepare('SELECT s.expires AS s_expires, p.* FROM sessions s JOIN players p ON p.id = s.pid WHERE s.hash = ?1').bind(hash).first();
}
export const insertSession = (db, hash, pid, expires) => db.prepare('INSERT INTO sessions (hash, pid, expires) VALUES (?1, ?2, ?3)').bind(hash, pid, expires);
export const rollSession = (db, hash, expires) => db.prepare('UPDATE sessions SET expires = ?2 WHERE hash = ?1').bind(hash, expires);
export const deleteSession = (db, hash) => db.prepare('DELETE FROM sessions WHERE hash = ?1').bind(hash);

// One-time login codes (kind 'code', data = the player id, nh = the SHA-256 of the nonce of the device that started the
// sign-in: RV-online-1.4 H1). OAuth states are signed, never stored (auth.js).
export const insertLogin = (db, hash, kind, data, expires, nh) => db.prepare('INSERT INTO logins (hash, kind, data, expires, nh) VALUES (?1, ?2, ?3, ?4, ?5)').bind(hash, kind, data, expires, nh || null);
// Takes a code once: the row is deleted in the same statement that reads it.
export function takeLogin(db, hash, kind) {
  return db.prepare('DELETE FROM logins WHERE hash = ?1 AND kind = ?2 RETURNING data, expires, nh').bind(hash, kind).first();
}
export const pruneLogins = (db, now) => db.prepare('DELETE FROM logins WHERE expires < ?1').bind(now);

/* ---------- the key's fingerprint and other server values ---------- */

export const metaGet = (db, key) => db.prepare('SELECT value FROM meta WHERE key = ?1').bind(key).first();
export const metaAdd = (db, key, value) => db.prepare('INSERT OR IGNORE INTO meta (key, value) VALUES (?1, ?2)').bind(key, value);

/* ---------- limits ---------- */

// The count after this request (a request over the limit still counts, so retrying does not help).
export async function bump(db, pid, day, what) {
  const r = await db.prepare('INSERT INTO counters (pid, day, what, n) VALUES (?1, ?2, ?3, 1) ' +
    'ON CONFLICT (pid, day, what) DO UPDATE SET n = n + 1 RETURNING n').bind(pid, day, what).first();
  return r ? r.n : 1;
}
// The same as a statement for a batch (counted only when the batch's change goes through: a rename).
export function bumpStmt(db, pid, day, what) {
  return db.prepare('INSERT INTO counters (pid, day, what, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (pid, day, what) DO UPDATE SET n = n + 1').bind(pid, day, what);
}
export async function counted(db, pid, day, what) {
  const r = await db.prepare('SELECT n FROM counters WHERE pid = ?1 AND day = ?2 AND what = ?3').bind(pid, day, what).first();
  return r ? r.n : 0;
}

/* ---------- results and boards ---------- */

export function insertResult(db, r) {
  return db.prepare('INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, app, status, at) ' +
    "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'new', ?11)")
    .bind(r.id, r.pid, r.kind, r.key, r.attempt, r.score, r.misses, JSON.stringify(r.extra), JSON.stringify(r.detail), r.app, r.at);
}
export const resultById = (db, id) => db.prepare('SELECT * FROM results WHERE id = ?1').bind(id).first();
export const setHiddenResult = (db, id, hidden) => db.prepare('UPDATE results SET hidden = ?2 WHERE id = ?1').bind(id, hidden ? 1 : 0);

// On boards, profiles, challenge pages and the community goal: not hidden, not flagged, not from an app that had not
// updated, and its player shown with posting on.
export const VISIBLE = "r.hidden = 0 AND r.status NOT IN ('flagged', 'old-version') AND p.hidden = 0 AND p.post_results = 1 AND p.nickname IS NOT NULL";
// The Monday of a result's week, in SQL (as validate.mondayOf: the Climb's key is its Monday already).
const WEEK_OF = "CASE WHEN r.kind = 'climb' THEN r.key ELSE date(r.key, '-6 days', 'weekday 1') END";

export const boardCacheKey = (kind, key) => 'board:' + kind + ':' + key;
export const dropBoardCaches = (db) => db.prepare("DELETE FROM cache WHERE key LIKE 'board:%'");

// The statements that rebuild a player's board rows (one board, or all of the player's boards) with the boards'
// histograms: the player's old entry leaves its score's count, the best visible result comes back as the entry and
// joins its count, and the board's stored public part is dropped (it is computed again at the next read).
export function refreshEntries(db, pid, kind, key) {
  if (kind) {
    return [
      db.prepare('UPDATE hist SET n = n - 1 WHERE kind = ?1 AND key = ?2 AND (score, misses) IN (SELECT score, misses FROM entries WHERE kind = ?1 AND key = ?2 AND pid = ?3)').bind(kind, key, pid),
      db.prepare('DELETE FROM entries WHERE kind = ?1 AND key = ?2 AND pid = ?3').bind(kind, key, pid),
      db.prepare('INSERT INTO entries (kind, key, pid, rid, score, misses) SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses ' +
        'FROM results r JOIN players p ON p.id = r.pid WHERE r.kind = ?1 AND r.key = ?2 AND r.pid = ?3 AND ' + VISIBLE +
        ' ORDER BY r.score DESC, r.misses ASC, r.at ASC LIMIT 1').bind(kind, key, pid),
      db.prepare('INSERT INTO hist (kind, key, score, misses, n) SELECT kind, key, score, misses, 1 FROM entries WHERE kind = ?1 AND key = ?2 AND pid = ?3 ' +
        'ON CONFLICT (kind, key, score, misses) DO UPDATE SET n = n + 1').bind(kind, key, pid),
      db.prepare('DELETE FROM cache WHERE key = ?1').bind(boardCacheKey(kind, key)),
    ];
  }
  return [
    db.prepare('UPDATE hist SET n = n - 1 WHERE (kind, key, score, misses) IN (SELECT kind, key, score, misses FROM entries WHERE pid = ?1)').bind(pid),
    db.prepare('DELETE FROM entries WHERE pid = ?1').bind(pid),
    db.prepare('INSERT INTO entries (kind, key, pid, rid, score, misses) SELECT kind, key, pid, id, score, misses FROM (' +
      'SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses, ROW_NUMBER() OVER (PARTITION BY r.kind, r.key ' +
      'ORDER BY r.score DESC, r.misses ASC, r.at ASC) AS rn FROM results r JOIN players p ON p.id = r.pid ' +
      "WHERE r.pid = ?1 AND r.kind IN ('daily', 'climb') AND " + VISIBLE + ') WHERE rn = 1').bind(pid),
    db.prepare('INSERT INTO hist (kind, key, score, misses, n) SELECT kind, key, score, misses, 1 FROM entries WHERE pid = ?1 ' +
      'ON CONFLICT (kind, key, score, misses) DO UPDATE SET n = n + 1').bind(pid),
    dropBoardCaches(db),
  ];
}

// The statements that recompute a player's weekly totals (one week: its Monday; or every week of the player) and keep
// the weeks' sums in step: the old totals leave the week's sums, the totals are counted again from the player's
// visible results (metres = cleared rungs of every Climb run, runs, Daily plays; vpoints and vplays: the points and the
// count of Dailies the verify job found ok, for most improved), and the new ones join the sums. A week's player count
// is the number of its tally rows: a row exists while the player has a visible Daily or Climb result that week.
export function tallyStatements(db, pid, week, weekEnd) {
  const one = typeof week === 'string';
  const tw = one ? ' AND week = ?2' : '';
  const args = one ? [pid, week] : [pid];
  return [
    db.prepare('UPDATE weeks SET metres = metres - (SELECT t.metres FROM tally t WHERE t.week = weeks.week AND t.pid = ?1), ' +
      'runs = runs - (SELECT t.runs FROM tally t WHERE t.week = weeks.week AND t.pid = ?1), ' +
      'plays = plays - (SELECT t.plays FROM tally t WHERE t.week = weeks.week AND t.pid = ?1), players = players - 1 ' +
      'WHERE week IN (SELECT week FROM tally WHERE pid = ?1' + tw + ')').bind(...args),
    db.prepare('DELETE FROM tally WHERE pid = ?1' + tw).bind(...args),
    db.prepare('INSERT INTO tally (week, pid, metres, runs, plays, vpoints, vplays) SELECT wk, ?1, ' +
      "SUM(CASE WHEN kind = 'climb' THEN score ELSE 0 END), SUM(kind = 'climb'), SUM(kind = 'daily'), " +
      "SUM(CASE WHEN kind = 'daily' AND status = 'ok' THEN score ELSE 0 END), SUM(kind = 'daily' AND status = 'ok') " +
      'FROM (SELECT r.kind AS kind, r.score AS score, r.status AS status, ' + WEEK_OF + ' AS wk FROM results r JOIN players p ON p.id = r.pid ' +
      "WHERE r.pid = ?1 AND r.kind IN ('daily', 'climb')" + (one ? ' AND r.key >= ?2 AND r.key <= ?3' : '') + ' AND ' + VISIBLE + ') GROUP BY wk')
      .bind(...(one ? [pid, week, weekEnd] : [pid])),
    db.prepare('INSERT INTO weeks (week, metres, runs, plays, players) SELECT week, metres, runs, plays, 1 FROM tally WHERE pid = ?1' + tw + ' ' +
      'ON CONFLICT (week) DO UPDATE SET metres = metres + excluded.metres, runs = runs + excluded.runs, plays = plays + excluded.plays, players = players + 1')
      .bind(...args),
  ];
}

// A board's histogram (one row per score and misses) and its first rows.
export function histRows(db, kind, key) {
  return rows(db.prepare('SELECT score, misses, n FROM hist WHERE kind = ?1 AND key = ?2 AND n > 0').bind(kind, key));
}
const ENTRY_COLS = 'e.pid AS id, e.rid AS rid, p.nickname AS nickname, e.score AS score, e.misses AS misses, r.extra AS extra, r.status AS status ' +
  'FROM entries e JOIN players p ON p.id = e.pid JOIN results r ON r.id = e.rid WHERE e.kind = ?1 AND e.key = ?2';
export function boardRows(db, kind, key, limit) {
  return rows(db.prepare('SELECT ' + ENTRY_COLS + ' ORDER BY e.score DESC, e.misses ASC, e.pid ASC LIMIT ?3').bind(kind, key, limit));
}
// The player's neighbours in board order (higher score, then fewer misses, then player id), by keyset queries on the
// board's index (entries_order): up to n just after the entry (score, misses, pid) and up to n just before it, each
// part reading only the rows it returns. The caller sorts them and keeps the nearest.
export function after(db, kind, key, score, misses, pid, n) {
  return rows(db.prepare(
    'SELECT * FROM (SELECT ' + ENTRY_COLS + ' AND e.score = ?3 AND e.misses = ?4 AND e.pid > ?5 ORDER BY e.pid ASC LIMIT ?6) ' +
    'UNION ALL SELECT * FROM (SELECT ' + ENTRY_COLS + ' AND e.score = ?3 AND e.misses > ?4 ORDER BY e.misses ASC, e.pid ASC LIMIT ?6) ' +
    'UNION ALL SELECT * FROM (SELECT ' + ENTRY_COLS + ' AND e.score < ?3 ORDER BY e.score DESC, e.misses ASC, e.pid ASC LIMIT ?6)')
    .bind(kind, key, score, misses, pid, n));
}
export function before(db, kind, key, score, misses, pid, n) {
  return rows(db.prepare(
    'SELECT * FROM (SELECT ' + ENTRY_COLS + ' AND e.score = ?3 AND e.misses = ?4 AND e.pid < ?5 ORDER BY e.pid DESC LIMIT ?6) ' +
    'UNION ALL SELECT * FROM (SELECT ' + ENTRY_COLS + ' AND e.score = ?3 AND e.misses < ?4 ORDER BY e.misses DESC, e.pid DESC LIMIT ?6) ' +
    'UNION ALL SELECT * FROM (SELECT ' + ENTRY_COLS + ' AND e.score > ?3 ORDER BY e.score ASC, e.misses DESC, e.pid DESC LIMIT ?6)')
    .bind(kind, key, score, misses, pid, n));
}
// The player's own row on a board (none when their best result there is not shown).
export function boardRowsOf(db, kind, key, pid) {
  return rows(db.prepare('SELECT ' + ENTRY_COLS + ' AND e.pid = ?3').bind(kind, key, pid));
}
export function myResults(db, kind, key, pid) {
  return rows(db.prepare('SELECT id, attempt, score, misses, status, hidden FROM results WHERE pid = ?1 AND kind = ?2 AND key = ?3 ORDER BY score DESC, misses ASC')
    .bind(pid, kind, key));
}

// The community goal's sums: a week's row and the week before's (one row each).
export function weekRows(db, week, prev) {
  return rows(db.prepare('SELECT week, metres, runs, plays, players FROM weeks WHERE week IN (?1, ?2)').bind(week, prev));
}

/* ---------- profiles and most improved ---------- */

export function upsertSnapshot(db, pid, day, data, mean) {
  return db.prepare('INSERT INTO snapshots (pid, day, data, mean) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (pid, day) DO UPDATE SET data = ?3, mean = ?4')
    .bind(pid, day, JSON.stringify(data), mean);
}
export const latestSnapshot = (db, pid) => db.prepare('SELECT day, data FROM snapshots WHERE pid = ?1 ORDER BY day DESC LIMIT 1').bind(pid).first();
export const earliestSnapshot = (db, pid) => db.prepare('SELECT day, data FROM snapshots WHERE pid = ?1 ORDER BY day ASC LIMIT 1').bind(pid).first();
export const deleteSnapshots = (db, pid) => db.prepare('DELETE FROM snapshots WHERE pid = ?1').bind(pid);
export function recentDaily(db, pid, limit) {
  return rows(db.prepare("SELECT r.id AS rid, r.key AS key, r.score AS score, r.extra AS extra, r.status AS status FROM results r JOIN players p ON p.id = r.pid WHERE r.pid = ?1 AND r.kind = 'daily' AND " +
    VISIBLE + ' ORDER BY r.key DESC LIMIT ?2').bind(pid, limit));
}
export function climbBest(db, pid) {
  return db.prepare("SELECT r.id AS rid, r.key AS week, r.score AS height, r.misses AS misses, r.status AS status FROM results r JOIN players p ON p.id = r.pid WHERE r.pid = ?1 AND r.kind = 'climb' AND " +
    VISIBLE + ' ORDER BY r.score DESC, r.misses ASC, r.key DESC LIMIT 1').bind(pid).first();
}
// Most improved's input (rank.js improvedBoard): every shown player's verified Daily totals per week, from..to (Mondays).
export const IMPROVED_SQL = 'SELECT t.pid AS pid, p.nickname AS nickname, t.week AS week, t.vpoints AS vpoints, t.vplays AS vplays FROM tally t JOIN players p ON p.id = t.pid ' +
  'WHERE t.week >= ?1 AND t.week <= ?2 AND t.vplays > 0 AND p.hidden = 0 AND p.post_results = 1 AND p.nickname IS NOT NULL';
export const improvedTallies = (db, from, to) => rows(db.prepare(IMPROVED_SQL).bind(from, to));

export const readCache = (db, key) => db.prepare('SELECT data, at FROM cache WHERE key = ?1').bind(key).first();
export const writeCache = (db, key, data, at) => db.prepare('INSERT INTO cache (key, data, at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET data = ?2, at = ?3').bind(key, data, at);

/* ---------- challenges ---------- */

export const insertChallenge = (db, c) => db.prepare('INSERT INTO challenges (id, pid, spec, created, expires) VALUES (?1, ?2, ?3, ?4, ?5)').bind(c.id, c.pid, JSON.stringify(c.spec), c.at, c.expires);
export const challengeById = (db, id) => db.prepare('SELECT c.*, p.nickname AS nickname, p.hidden AS p_hidden FROM challenges c LEFT JOIN players p ON p.id = c.pid WHERE c.id = ?1').bind(id).first();
// The results a challenge page lists: visible ones only (never flagged, old-version or hidden, never a player's whose
// posting is off: RV-online-1.4 M2, M5); a player sees their own through `me` (myChallengeResult).
export function challengeResults(db, id, limit) {
  return rows(db.prepare('SELECT r.id AS rid, r.pid AS id, p.nickname AS nickname, r.score AS score, 0 AS misses, r.extra AS extra, r.status AS status ' +
    "FROM results r JOIN players p ON p.id = r.pid WHERE r.kind = 'challenge' AND r.key = ?1 AND " + VISIBLE + ' ORDER BY r.score DESC, r.pid ASC LIMIT ?2').bind(id, limit));
}
export function myChallengeResult(db, id, pid) {
  return db.prepare("SELECT id, attempt, score, misses, status, hidden, extra FROM results WHERE pid = ?1 AND kind = 'challenge' AND key = ?2").bind(pid, id).first();
}

/* ---------- reports ---------- */

export function insertReport(db, r) {
  return db.prepare('INSERT INTO reports (id, by_pid, kind, target, target_pid, reason, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ' +
    'ON CONFLICT (by_pid, kind, target) DO NOTHING').bind(r.id, r.by, r.kind, r.target, r.targetPid, r.reason, r.at);
}
// Open reports grouped by what they are about, with that player or result and its owner, in one query (a Worker on
// the free plan may make only 50 D1 calls per request); a page of `limit` groups from `offset` (RV-online-1.4 L10).
export function openReports(db, limit, offset = 0) {
  return rows(db.prepare('SELECT g.kind AS kind, g.target AS target, g.n AS n, g.first AS first, g.last AS last, g.reasons AS reasons, ' +
    'pl.id AS p_id, pl.nickname AS p_nickname, pl.hidden AS p_hidden, r.id AS r_id, r.kind AS r_kind, r.key AS r_key, r.attempt AS r_attempt, ' +
    'r.score AS r_score, r.misses AS r_misses, r.status AS r_status, r.reason AS r_reason, r.hidden AS r_hidden, ' +
    'o.id AS o_id, o.nickname AS o_nickname, o.hidden AS o_hidden FROM (' +
    "SELECT kind, target, COUNT(*) AS n, MIN(at) AS first, MAX(at) AS last, GROUP_CONCAT(reason, ' | ') AS reasons FROM reports " +
    'WHERE resolved = 0 GROUP BY kind, target ORDER BY n DESC, last DESC, kind, target LIMIT ?1 OFFSET ?2) g ' +
    "LEFT JOIN players pl ON g.kind = 'player' AND pl.id = g.target " +
    "LEFT JOIN results r ON g.kind = 'result' AND r.id = g.target " +
    'LEFT JOIN players o ON o.id = r.pid ORDER BY g.n DESC, g.last DESC, g.kind, g.target').bind(limit, offset));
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
    weekTotals: await q('SELECT week, metres, runs, plays, vpoints, vplays FROM tally WHERE pid = ?1 ORDER BY week'),
    snapshots: await q('SELECT day, data FROM snapshots WHERE pid = ?1 ORDER BY day'),
    challenges: await q('SELECT id, spec, created, expires FROM challenges WHERE pid = ?1 ORDER BY created'),
    reportsMade: await q('SELECT id, kind, target, target_pid, reason, at, resolved FROM reports WHERE by_pid = ?1 ORDER BY at'),
    reportsAbout: (await q('SELECT COUNT(*) AS n FROM reports WHERE target_pid = ?1'))[0].n,
    donations: await q('SELECT week, size, at, data FROM donations WHERE pid = ?1'),
    counters: await q('SELECT day, what, n FROM counters WHERE pid = ?1 ORDER BY day, what'),
  };
}
// The Daily and Climb boards a player is on from `since` on, newest first, at most ten (their edge copies are dropped
// when the account is deleted: me.remove).
export async function recentBoards(db, pid, since) {
  const r = await db.prepare('SELECT DISTINCT kind, key FROM entries WHERE pid = ?1 AND key >= ?2 ORDER BY key DESC, kind LIMIT 10').bind(pid, since).all();
  return (r && r.results) || [];
}
// The stored most-improved copy without one player (RV-online-1.4 N1): their row leaves `top` and the total drops by one;
// reads rank the rest again (results.js stillShown). Nothing changes when the player is not listed.
export function dropFromImproved(db, pid) {
  return db.prepare("UPDATE cache SET data = json_set(json_remove(data, (SELECT '$.top[' || j.key || ']' FROM json_each(cache.data, '$.top') AS j " +
    "WHERE json_extract(j.value, '$.id') = ?1 LIMIT 1)), '$.total', MAX(0, json_extract(data, '$.total') - 1)) " +
    "WHERE key = 'improved' AND json_valid(data) AND EXISTS (SELECT 1 FROM json_each(cache.data, '$.top') AS j WHERE json_extract(j.value, '$.id') = ?1)").bind(pid);
}

// Every row about the player, in one transaction: first out of the boards' histograms, the weeks' sums and the stored
// most-improved copy, then gone; the boards' stored public parts are dropped. Other players' results on this player's
// challenges stay theirs.
export function deleteAllStatements(db, pid) {
  return [
    db.prepare('UPDATE hist SET n = n - 1 WHERE (kind, key, score, misses) IN (SELECT kind, key, score, misses FROM entries WHERE pid = ?1)').bind(pid),
    ...tallyStatements(db, pid, null).slice(0, 2),
    dropFromImproved(db, pid),
  ].concat([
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
  ].map((sql) => db.prepare(sql).bind(pid))).concat([dropBoardCaches(db)]);
}
// The tables and columns that name a player (tests check that a deletion leaves none).
export const PLAYER_COLUMNS = [['players', 'id'], ['sessions', 'pid'], ['results', 'pid'], ['entries', 'pid'], ['tally', 'pid'], ['snapshots', 'pid'],
  ['challenges', 'pid'], ['reports', 'by_pid'], ['reports', 'target_pid'], ['donations', 'pid'], ['counters', 'pid'], ['logins', 'data']];

/* ---------- rebuilding the kept sums (the migration, the verify job's resync, tests) ---------- */

// Full rebuild of the boards' entries and hist, and of tally and weeks, from the results, for boards and weeks from `from` (a Monday;
// '' for all: then a Daily's week holds only dates from its Monday on, so r.key >= the Monday finds every result of
// those weeks). INSERT OR REPLACE keeps it right beside a post that lands while it runs.
export function rebuildStatements(db, from = '') {
  const since = from || '0000-00-00';
  return [
    db.prepare('DELETE FROM entries WHERE key >= ?1').bind(since),
    db.prepare('INSERT OR REPLACE INTO entries (kind, key, pid, rid, score, misses) SELECT kind, key, pid, id, score, misses FROM (' +
      'SELECT r.kind, r.key, r.pid, r.id, r.score, r.misses, ROW_NUMBER() OVER (PARTITION BY r.kind, r.key, r.pid ORDER BY r.score DESC, r.misses ASC, r.at ASC) AS rn ' +
      "FROM results r JOIN players p ON p.id = r.pid WHERE r.kind IN ('daily', 'climb') AND r.key >= ?1 AND " + VISIBLE + ') WHERE rn = 1').bind(since),
    db.prepare('DELETE FROM hist WHERE key >= ?1').bind(since),
    db.prepare('INSERT OR REPLACE INTO hist (kind, key, score, misses, n) SELECT kind, key, score, misses, COUNT(*) FROM entries WHERE key >= ?1 GROUP BY kind, key, score, misses').bind(since),
    db.prepare('DELETE FROM tally WHERE week >= ?1').bind(since),
    db.prepare('INSERT OR REPLACE INTO tally (week, pid, metres, runs, plays, vpoints, vplays) SELECT wk, pid, ' +
      "SUM(CASE WHEN kind = 'climb' THEN score ELSE 0 END), SUM(kind = 'climb'), SUM(kind = 'daily'), " +
      "SUM(CASE WHEN kind = 'daily' AND status = 'ok' THEN score ELSE 0 END), SUM(kind = 'daily' AND status = 'ok') " +
      'FROM (SELECT r.pid AS pid, r.kind AS kind, r.score AS score, r.status AS status, ' + WEEK_OF + ' AS wk FROM results r JOIN players p ON p.id = r.pid ' +
      "WHERE r.kind IN ('daily', 'climb') AND r.key >= ?1 AND " + VISIBLE + ') GROUP BY wk, pid').bind(since),
    db.prepare('DELETE FROM weeks WHERE week >= ?1').bind(since),
    db.prepare('INSERT OR REPLACE INTO weeks (week, metres, runs, plays, players) SELECT week, SUM(metres), SUM(runs), SUM(plays), COUNT(*) FROM tally WHERE week >= ?1 GROUP BY week').bind(since),
    dropBoardCaches(db),
  ];
}
