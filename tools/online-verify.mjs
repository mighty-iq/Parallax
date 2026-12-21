#!/usr/bin/env node
/* Parallax Online: the verify job (docs/dev/v1.4/ONLINE.md "Verify"). Code under the MIT licence.

   Re-scores posted results with the app's own engine (Node loads the classic scripts as tests/node/run.mjs does) and
   marks each `ok`, `flagged` or `old-version`: the Daily (the date's items by seed, each response scored by its
   exercise's score(), the points of the date's epoch), the weekly Climb (the run replayed rung by rung from its week
   and attempt with E.climb.item; the device's `cannot` list only as the app makes it, all or none of the pool's WebGL
   exercises; skipped rungs only where the replay passes them: RV-online-1.4 M3) and online challenges (the code decoded
   exactly as js/ui/share.js decodes it, and the items that code deals scored; a code of another exercise version is
   old-version: M2). Results flagged or old-version leave the boards and challenge pages. Each run keeps the boards'
   histograms and the weekly totals in step (server/src/db.js), rebuilds the recent ones every sixth hour, and writes
   the most-improved board (verified Dailies only: M4). It also deletes accounts without signed-in activity for 24
   months, expired sign-in codes, old limit counters, and challenges closed for over 30 days with their results. Speed
   is never checked: it is never ranked. Its log holds counts only, never an id (L6).

   Usage
     node tools/online-verify.mjs                       GitHub Actions: D1 through `wrangler d1 execute --remote --json`
                                                        (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID; the config written by
                                                        `node tools/deploy-server.mjs --config-only`)
     node tools/online-verify.mjs --local DIR           a local D1 kept in DIR (tests/online/run.mjs)
     node tools/online-verify.mjs --fixtures DIR        DIR/results.json and DIR/players.json (rows as D1 returns them);
                                                        prints the report and the SQL it would run, writes nothing
     node tools/online-verify.mjs --make-fixtures DIR   writes such files, made by simulated players (never real data)
   Options: --config FILE (default server/wrangler.generated.toml), --limit N (results per run, default 400),
            --now ISO (the clock, for fixtures), --dry-run (read and re-score, write nothing), --resync (rebuild the
            recent kept sums now; otherwise at 00, 06, 12 and 18 UTC). */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext } from '../tests/node/run.mjs';
import * as DB from '../server/src/db.js';
import { GAME, TTL, DAY, BOARD } from '../server/src/config.js';
import { ID_RE } from '../server/src/crypto.js';
import { compareVersions } from '../server/src/epochs.js';
import { mondayOf, dayNum, keyOf, utcDay, isDayKey } from '../server/src/validate.js';
import { improvedView } from '../server/src/rank.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MAX_SKIPS = 3; // a run with more rungs skipped (display failures) than this is flagged for a look

export function loadEngine() {
  const c = createContext();
  if (c.loadErrors.length) throw new Error('the app\'s scripts did not load: ' + c.loadErrors.slice(0, 3).join(' | '));
  return c.PX;
}

const parse = (s) => { if (s && typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return null; } };
const ok = (reason = null, extra = {}) => ({ status: 'ok', reason, ...extra });
const flag = (reason, extra = {}) => ({ status: 'flagged', reason, ...extra });
// A replay that does not match: flagged, unless the app that posted it is older than this engine (then old-version).
const mismatch = (reason, extra = {}) => ({ status: 'flagged', reason, replay: true, ...extra });
const oldVersion = (reason) => ({ status: 'old-version', reason });
function gen(PX, def, seed, params) { try { return def.generate(PX.rng(seed >>> 0), params); } catch (e) { return null; } }
function right(def, item, r) {
  if (!item || item.fallback || r === null || r === undefined) return false; // the app voids fallback items: never answered
  try { const x = def.score(item, r); return !!(x && x.correct); } catch (e) { return false; }
}

/* ---------- the Daily ---------- */

export function verifyDaily(PX, row) {
  const E = PX.engine, d = parse(row.detail);
  if (!d || !Array.isArray(d.items)) return flag('detail');
  const ep = E.daily.epoch(row.key);
  if (!ep) return flag('epoch: the date has no Daily');
  // dealt under an older epoch than the date's: an app that had not updated (ONLINE.md "Changes", 2026-12-17)
  if (d.ep < ep.n) return oldVersion('epoch: dealt under ' + d.ep + ', the date is ' + ep.n);
  if (d.ep > ep.n) return flag('epoch: ' + d.ep + ' is newer than this engine\'s ' + ep.n);
  const bySeed = new Map(E.daily.items(row.key).map((it) => [it.seed, it]));
  let last = -1, nRight = 0, points = 0;
  for (const x of d.items) {
    const it = bySeed.get(x.s);
    if (!it) return mismatch('item: a seed that is not one of the date\'s');
    if (it.index <= last) return mismatch('order: items out of the date\'s order');
    last = it.index;
    const def = PX.ex.get(it.exId);
    if (!def) return flag('exercise: ' + it.exId);
    if (right(def, gen(PX, def, x.s, it.params), x.r)) { nRight += 1; points += it.points; }
  }
  const expected = ep.ramp ? points : nRight;
  if (row.score !== expected) return mismatch('score: posted ' + row.score + ', re-scored ' + expected, { expected });
  if (d.right !== nRight) return mismatch('right: posted ' + d.right + ', re-scored ' + nRight, { expected });
  return ok(null, { expected });
}

/* ---------- the weekly Climb ---------- */

/* What a device cannot show, as the app decides it (js/ui/play.js canRun): an exercise whose view needs WebGL, when the
   one shared 3D renderer is not available; every other view always runs. So a Climb's `cannot` list is either empty or
   every WebGL exercise of the week's pool, never a choice (RV-online-1.4 M3). The views (js/ex/<id>/view.js) declare
   `needs: 'webgl'`; Node loads no views, so their files are read for it (tests check the set). */
const NEEDS_GL = /\bneeds\s*:\s*(?:(['"])webgl\1|\[[^\]]*(['"])webgl\2[^\]]*\])/;
let glMemo = null;
export function webglIds(root = ROOT) {
  if (glMemo && glMemo.root === root) return glMemo.ids;
  const dir = path.join(root, 'js', 'ex'), ids = new Set();
  for (const id of fs.readdirSync(dir).sort()) {
    const f = path.join(dir, id, 'view.js');
    if (fs.existsSync(f) && NEEDS_GL.test(fs.readFileSync(f, 'utf8'))) ids.add(id);
  }
  glMemo = { root, ids };
  return ids;
}
// The one `cannot` list besides [] that a device can post for a week: the pool's WebGL exercises, sorted.
export function climbCannot(PX, week) {
  const gl = webglIds();
  return PX.engine.daily.poolFor(week).map((d) => d.id).filter((id) => gl.has(id)).sort();
}

export function verifyClimb(PX, row) {
  const E = PX.engine, d = parse(row.detail), R = GAME.climbRungs, S = GAME.climbSpare;
  if (!d || !Array.isArray(d.steps) || !GAME.climbAttempts.includes(d.attempt)) return flag('detail');
  if (row.attempt !== d.attempt) return flag('attempt');
  if (E.streak.weekKey(row.key) !== row.key || !E.daily.epoch(row.key)) return flag('week: no Climb that week');
  const list = (Array.isArray(d.cannot) ? d.cannot.slice() : []).sort();
  if (list.length && JSON.stringify(list) !== JSON.stringify(climbCannot(PX, row.key))) return flag('cannot: not a list the app makes (all or none of the pool\'s 3D exercises)');
  const cannot = new Set(list);
  const can = cannot.size ? (def) => !cannot.has(def.id) : null;
  const skipped = new Set(Array.isArray(d.skipped) ? d.skipped : []), cleared = new Set();
  if (skipped.size > MAX_SKIPS) return flag('skips: ' + skipped.size + ' rungs skipped');
  let rung = 1, height = 0, misses = 0;
  const events = []; // the run in order: { ok } for an answer, { skip: rung, m: misses then } for a skipped rung
  for (const st of d.steps) {
    if (rung > R || misses > S) return mismatch('steps: answers after the run ended');
    while (st.rung > rung && skipped.has(rung)) { events.push({ skip: rung, m: misses }); rung += 1; } // a rung skipped after its voids (v1.3): no height
    if (st.rung !== rung || st.m !== misses) return mismatch('steps: expected rung ' + rung + ' after ' + misses + ' misses');
    const it = E.climb.item(row.key, d.attempt, rung, misses, can), def = it && PX.ex.get(it.exId);
    if (!def) return mismatch('item: rung ' + rung);
    const good = right(def, gen(PX, def, it.seed, it.params), st.r);
    events.push({ ok: good });
    if (good) { cleared.add(rung); height += 1; rung += 1; } else misses += 1;
  }
  while (rung <= R && skipped.has(rung)) { events.push({ skip: rung, m: misses }); rung += 1; }
  for (const s of skipped) if (s >= rung || cleared.has(s)) return mismatch('skips: rung ' + s + ' was not passed by a skip');
  if (height !== row.score) return mismatch('height: posted ' + row.score + ', re-scored ' + height, { expected: height });
  if (misses !== d.misses || misses !== row.misses) return mismatch('misses: posted ' + d.misses + ', re-scored ' + misses, { expected: height });
  if (!(rung > R || height >= R || misses > S)) return mismatch('unfinished: the run had not ended', { expected: height });
  // Skips as the app's engine makes them (js/engine/climb.js voidHook: an item voided twice for a technical reason, its
  // rung passed with no height and no miss): on every device only where the rung's item is a fallback (built by the
  // exercise's last resort) or cannot be built at all, and that the engine can tell here. Any other skip came from the
  // device (two stutters, a lost 3D context, a drawing error on one item), which nothing posted can show, so on the
  // board it counts as a miss (RV-online-1.4 M3): the run's height and misses as if each such skip had been a miss,
  // ending where such misses pass the spare. The result stays ok; its detail keeps what was posted.
  const device = events.filter((e) => e.skip && !fallbackAt(PX, row.key, d.attempt, e.skip, e.m, can));
  if (!device.length) return ok(null, { expected: height });
  let h = 0, m = 0;
  for (const e of events) {
    if (m > S) break;
    if (e.skip) { if (device.includes(e)) m += 1; } else if (e.ok) h += 1; else m += 1;
  }
  const rescore = { score: h, misses: Math.min(m, S + 1) };
  if (rescore.score === height && rescore.misses === misses) return ok(null, { expected: height });
  const moved = [rescore.score !== height ? 'height ' + height + ' to ' + rescore.score : '', rescore.misses !== misses ? 'misses ' + misses + ' to ' + rescore.misses : ''].filter(Boolean).join(', ');
  return ok('skips: ' + (device.length === 1 ? '1 rung skipped by the device counts as a miss' : device.length + ' rungs skipped by the device count as misses') +
    ' on the board (' + moved + ')', { expected: height, rescore });
}
// true when the climb skips this rung's item on every device: a fallback item, or one that cannot be built
export function fallbackAt(PX, week, attempt, rung, m, can) {
  const it = PX.engine.climb.item(week, attempt, rung, m, can), def = it && PX.ex.get(it.exId);
  if (!def) return true;
  const item = gen(PX, def, it.seed, it.params);
  return !item || item.fallback === true;
}

/* ---------- online challenges ---------- */

// Challenge codes exactly as js/ui/share.js writes and reads them (encode, decode; tests compare the two on many codes):
// PXC-<exercise number>[V<version>]-<settings>-<seed>-<items><check>, Crockford base 32, O read as 0 and I, L as 1.
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const SHARE_RE = /PXC\s*-\s*(\d{2})(?:V(\d+))?\s*-\s*([0-9A-Z]{1,12})\s*-\s*([0-9A-Z]{1,7})\s*-\s*(\d{1,2})([0-9A-Z])(?![0-9A-Z])/;
function b32(n) { n = Math.floor(n); if (!(n >= 0)) return '0'; let s = ''; do { s = B32.charAt(n % 32) + s; n = Math.floor(n / 32); } while (n > 0); return s; }
function unb32(s) { let n = 0; for (let i = 0; i < s.length; i++) { const k = B32.indexOf(s.charAt(i)); if (k < 0) return NaN; n = n * 32 + k; } return n; }
function exNum(def) { const m = /(\d+)$/.exec(def.code || ''); return m ? ('0' + (+m[1])).slice(-2) : null; }
function checkOf(PX, body) { return B32.charAt(PX.rng.hash('px-challenge-check', body) % 32); }
export function encodeChallenge(PX, ch) {
  const def = PX.ex.get(ch.exId);
  if (!def) throw new Error('unknown exercise ' + ch.exId);
  const body = 'PXC-' + exNum(def) + (def.version && def.version !== 1 ? 'V' + def.version : '') + '-' + b32(PX.ex.paramsCode(def, ch.params)) + '-' + b32(ch.seed >>> 0) + '-' + ch.n;
  return body + checkOf(PX, body);
}
// { ok: true, code, exId, def, params, seed, n } or { ok: false, why: 'code' | 'check' | 'exercise' | 'version' | 'settings' }
export function decodeChallenge(PX, text) {
  const m = SHARE_RE.exec(String(text || '').toUpperCase());
  if (!m) return { ok: false, why: 'code' };
  const norm = (x) => x.replace(/O/g, '0').replace(/[IL]/g, '1');
  m[3] = norm(m[3]); m[4] = norm(m[4]); m[6] = norm(m[6]);
  const body = 'PXC-' + m[1] + (m[2] ? 'V' + m[2] : '') + '-' + m[3] + '-' + m[4] + '-' + m[5];
  if (checkOf(PX, body) !== m[6]) return { ok: false, why: 'check' };
  let def = null;
  PX.ex.list('train').forEach((d) => { if (exNum(d) === m[1]) def = d; });
  if (!def) return { ok: false, why: 'exercise' };
  if ((+m[2] || 1) !== (def.version || 1)) return { ok: false, why: 'version', exId: def.id, version: +m[2] || 1, current: def.version || 1 };
  let params;
  const seed = unb32(m[4]), n = +m[5];
  try { params = PX.ex.decodeParams(def, unb32(m[3])); } catch (e) { params = null; }
  if (!params || PX.ex.validParams(def, params) !== true || !(seed >= 0 && seed <= 4294967295) || !(n >= 4 && n <= 20)) return { ok: false, why: 'settings' };
  // settings the exercise never deals (def.excludes, 1.4): share.js refuses such a code, so no app has played it
  if (PX.ex.excluded(def, params)) return { ok: false, why: 'settings' };
  return { ok: true, code: body + m[6], exId: def.id, def, params, seed, n };
}

// The items the code deals (whatever the stored spec's exId and params say: the app plays the code).
export function verifyChallenge(PX, row) {
  const spec = parse(row.spec), d = parse(row.detail);
  if (!spec) return ok('unchecked: the challenge is gone');
  const c = decodeChallenge(PX, spec.code);
  if (!c.ok && c.why === 'version') return oldVersion('code: made with ' + c.exId + ' version ' + c.version + ', this engine has ' + c.current);
  if (!c.ok) return flag('code: ' + c.why);
  if (!d || !Array.isArray(d.items)) return flag('detail');
  if ((spec.seed >>> 0) !== c.seed || spec.n !== c.n) return flag('spec: its seed or item count differ from its code');
  const seeds = new Map();
  for (let i = 0; i < c.n; i++) seeds.set(PX.engine.select.sharedSeed(PX.rng.hash('px-challenge', c.seed >>> 0, i)), i);
  let nRight = 0;
  const used = new Set();
  for (const x of d.items) {
    if (!seeds.has(x.s) || used.has(x.s)) return flag('item: a seed that is not the challenge\'s');
    used.add(x.s);
    if (right(c.def, gen(PX, c.def, x.s, c.params), x.r)) nRight += 1;
  }
  if (row.score !== nRight) return flag('score: posted ' + row.score + ', re-scored ' + nRight, { expected: nRight });
  return ok(null, { expected: nRight });
}

export function verifyRow(PX, row) {
  let v;
  try {
    v = row.kind === 'daily' ? verifyDaily(PX, row) : row.kind === 'climb' ? verifyClimb(PX, row) : row.kind === 'challenge' ? verifyChallenge(PX, row) : flag('kind');
  } catch (e) {
    v = flag('error: ' + String(e && e.message).slice(0, 80));
  }
  // An app older than this engine may have dealt other items (a release changed an exercise of the pool): its result is
  // left off the boards as old-version, not flagged. Nothing is gained by posting an old version: old-version never shows.
  if (v.replay && (row.kind === 'daily' || row.kind === 'climb') && compareVersions(row.app, PX.version) === -1) v = oldVersion('app ' + row.app + ': ' + v.reason);
  return { id: row.id, kind: row.kind, key: row.key, pid: row.pid, status: v.status, reason: v.reason ? String(v.reason).slice(0, 200) : null, rescore: v.status === 'ok' && v.rescore ? v.rescore : null };
}

/* ---------- SQL for D1 (the server's own statements, with their values written in) ---------- */

export function literal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'string' && !v.includes('\u0000')) return "'" + v.replace(/'/g, "''") + "'";
  throw new Error('cannot write ' + typeof v + ' into SQL');
}
export function inline(sql, args) {
  return sql.replace(/\?(\d+)/g, (m, n) => {
    if (+n < 1 || +n > args.length) throw new Error('no value for ?' + n);
    return literal(args[+n - 1]);
  });
}
// A stand-in for env.DB whose statements are only rendered (server/src/db.js builds them).
const recorder = { prepare: (sql) => ({ sql, args: [], bind(...a) { return { sql, args: a }; } }) };
const render = (stmts) => stmts.map((s) => inline(s.sql, s.args));

// The statements a run writes: the statuses; for each board a flagged or old-version result leaves, its player's row
// and the board's histogram; for each player and week a decision touches, the weekly totals and the week's sums (an ok
// Daily joins most improved's verified points); deletions of inactive accounts; old rows; with opts.resync, a rebuild
// of the kept sums of last week and this week (server/src/db.js rebuildStatements).
export function planGroups(decisions, inactive, now, opts = {}) {
  // groups: statements that must reach D1 in one call (a player's board row with its histogram, a player's weekly
  // totals with the week's sums, an account's deletion), so another request never lands between their parts
  const out = [], one = (sql) => out.push([sql]), good = decisions.filter((x) => x.status === 'ok' && ID_RE.test(x.id));
  for (let i = 0; i < good.length; i += 50) {
    one("UPDATE results SET status = 'ok', reason = NULL WHERE id IN (" + good.slice(i, i + 50).map((x) => literal(x.id)).join(', ') + ')');
  }
  // an ok with a note (a challenge that could not be checked) keeps its note
  for (const x of good.filter((x) => x.reason)) one(inline('UPDATE results SET reason = ?2 WHERE id = ?1', [x.id, x.reason]));
  const boards = new Map(), weeks = new Map(), onBoard = (x) => (x.kind === 'daily' || x.kind === 'climb') && ID_RE.test(x.pid || '') && isDayKey(x.key);
  for (const x of decisions.filter((x) => (x.status === 'flagged' || x.status === 'old-version') && ID_RE.test(x.id))) {
    one(inline('UPDATE results SET status = ?3, reason = ?2 WHERE id = ?1', [x.id, x.reason || x.status, x.status]));
    if (onBoard(x)) boards.set(x.pid + '|' + x.kind + '|' + x.key, x);
  }
  // a Climb run whose device skips count as misses (verifyClimb): its board height and misses
  for (const x of decisions.filter((x) => x.status === 'ok' && x.rescore && ID_RE.test(x.id) && onBoard(x) && Number.isInteger(x.rescore.score) && Number.isInteger(x.rescore.misses))) {
    one(inline("UPDATE results SET score = ?2, misses = ?3, extra = CASE WHEN json_valid(extra) THEN json_set(extra, '$.misses', ?3) ELSE json_object('misses', ?3) END WHERE id = ?1",
      [x.id, x.rescore.score, x.rescore.misses]));
    boards.set(x.pid + '|' + x.kind + '|' + x.key, x);
  }
  for (const x of decisions.filter((x) => ID_RE.test(x.id) && onBoard(x))) { const w = mondayOf(x.key); weeks.set(x.pid + '|' + w, { pid: x.pid, week: w }); }
  for (const b of boards.values()) out.push(render(DB.refreshEntries(recorder, b.pid, b.kind, b.key)));
  for (const w of weeks.values()) out.push(render(DB.tallyStatements(recorder, w.pid, w.week, keyOf(dayNum(w.week) + 6))));
  for (const pid of inactive.filter((p) => ID_RE.test(p))) out.push(render(DB.deleteAllStatements(recorder, pid)));
  const twoDaysAgo = new Date(now - 2 * DAY).toISOString().slice(0, 10);
  one(inline('DELETE FROM counters WHERE day < ?1', [twoDaysAgo]));
  one(inline('DELETE FROM logins WHERE expires < ?1', [now]));
  one(inline('DELETE FROM sessions WHERE expires < ?1', [now]));
  one(inline("DELETE FROM results WHERE kind = 'challenge' AND at < ?1", [now - TTL.challenge - 30 * DAY]));
  one(inline('DELETE FROM challenges WHERE expires < ?1', [now - 30 * DAY]));
  if (opts.resync) out.push(render(DB.rebuildStatements(recorder, keyOf(dayNum(mondayOf(utcDay(now))) - 7))));
  return out;
}
export function plan(decisions, inactive, now, opts = {}) { return planGroups(decisions, inactive, now, opts).flat(); }

// Groups packed into calls of at most 40 statements and 60,000 characters (D1 takes 100 KB a statement), never
// splitting a group.
export function packGroups(groups, maxN = 40, maxLen = 60000) {
  const calls = [];
  let cur = [], len = 0;
  for (const g of groups) {
    const gl = g.reduce((a, x) => a + x.length + 2, 0);
    if (cur.length && (cur.length + g.length > maxN || len + gl > maxLen)) { calls.push(cur); cur = []; len = 0; }
    cur.push(...g); len += gl;
  }
  if (cur.length) calls.push(cur);
  return calls;
}

// Most improved (verified Dailies only: server/src/rank.js), written as the stored copy the Worker serves.
export function improvedRange(now) { const week = mondayOf(utcDay(now)); return { week, from: keyOf(dayNum(week) - 7 * (BOARD.improvedWeeks - 1)) }; }
export function improvedSql(rows, now) {
  const view = improvedView(rows || [], improvedRange(now).week, now);
  return { view, sql: inline('INSERT INTO cache (key, data, at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET data = ?2, at = ?3', ['improved', JSON.stringify(view), now]) };
}

// The log line: counts by status and by the reason's first word, never an id (results' ids are public on boards).
export function summary(rep) {
  const why = (st) => {
    const by = {};
    for (const d of rep.decisions.filter((x) => x.status === st)) { const k = String(d.reason || st).split(':')[0].replace(/[^A-Za-z -]/g, '').trim().slice(0, 24) || st; by[k] = (by[k] || 0) + 1; }
    const keys = Object.keys(by).sort();
    return keys.length ? ' (' + keys.map((k) => k + ' ' + by[k]).join(', ') + ')' : '';
  };
  return 'online-verify: ' + rep.checked + ' results re-scored: ' + rep.ok + ' ok' + (rep.rescored ? ' (' + rep.rescored + ' with device skips counted as misses)' : '') +
    ', ' + rep.flagged + ' flagged' + why('flagged') + ', ' + rep.oldVersion + ' old-version' + why('old-version') +
    '; ' + rep.inactive.length + ' inactive accounts to delete' + (rep.resync ? '; the recent kept sums rebuilt' : '') + '.';
}

export function inactiveIds(players, now) {
  const cut = now - TTL.inactive;
  return players.filter((p) => ID_RE.test(p.id) && typeof p.seen === 'number' && p.seen < cut).map((p) => p.id);
}

export const SELECT_NEW = "SELECT r.id AS id, r.pid AS pid, r.kind AS kind, r.key AS key, r.attempt AS attempt, r.score AS score, r.misses AS misses, " +
  "r.detail AS detail, r.app AS app, c.spec AS spec FROM results r LEFT JOIN challenges c ON r.kind = 'challenge' AND c.id = r.key " +
  "WHERE r.status = 'new' ORDER BY r.at LIMIT ";
export const selectInactive = (now) => inline('SELECT id, seen FROM players WHERE seen < ?1 LIMIT 500', [now - TTL.inactive]);

export function verifyAll(PX, rows, players, now, opts = {}) {
  const decisions = rows.map((r) => verifyRow(PX, r));
  const inactive = inactiveIds(players, now);
  return {
    checked: decisions.length, ok: decisions.filter((x) => x.status === 'ok').length, flagged: decisions.filter((x) => x.status === 'flagged').length,
    oldVersion: decisions.filter((x) => x.status === 'old-version').length, rescored: decisions.filter((x) => x.rescore).length, resync: !!opts.resync,
    decisions, inactive, groups: planGroups(decisions, inactive, now, opts),
    get sql() { return this.groups.flat(); },
  };
}

/* ---------- D1 through wrangler ---------- */

function wrangler(args) {
  const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' } });
  if (r.status !== 0) throw new Error('wrangler ' + args.slice(0, 3).join(' ') + ' failed: ' + String(r.stderr || r.stdout).split('\n').filter(Boolean).slice(-3).join(' | '));
  return r.stdout;
}
function d1(target, sql) {
  const where = target.local ? ['--local', '--persist-to', target.local] : ['--remote'];
  const out = wrangler(['d1', 'execute', 'parallax', ...where, '--config', target.config, '--json', '--yes', '--command', sql]);
  const start = out.indexOf('[');
  const parsed = JSON.parse(out.slice(start));
  return parsed.map((x) => x.results || []);
}
function d1Write(target, groups) {
  for (const call of packGroups(groups)) d1(target, call.join('; '));
}

/* ---------- fixtures made by simulated players ---------- */

// A response that scores right (or wrong) for an item (the player's own rule, js/ui/play.js responseFor).
export function responseFor(def, item, correct) {
  const key = item.key, type = item.answer || (def.answers && item.params && def.answers[item.params.variant]) || def.answer;
  if (correct) return Array.isArray(key) ? key.slice() : key && typeof key === 'object' ? { ...key } : key;
  const n = type === 'yesno' ? 2 : Array.isArray(item.options) && item.options.length >= 2 ? item.options.length : item.nOptions || def.nOptions || 2;
  let cands = [];
  if (type === 'yesno') cands = [!key];
  else if (type === 'choice') for (let i = 1; i < n; i++) cands.push((key + i) % n);
  else if (type === 'angle') cands = [(key + 180) % 360, (key + 90) % 360];
  else if (type === 'point' && key) { const nl = Number.isFinite(item.lattice) ? item.lattice - 1 : 12; cands = (item.wrongResponse ? [item.wrongResponse] : []).concat([{ x: key.x < nl / 2 ? nl : 0, y: key.y < nl / 2 ? nl : 0 }]); }
  else if (Array.isArray(key)) {
    cands.push(key.slice().reverse());
    if (key.length > 1) cands.push(key.slice(1).concat(key[0]));
    const other = [];
    for (let j = 0; j < Math.max(n, 12); j++) if (key.indexOf(j) < 0) other.push(j);
    if (other.length) cands.push(key.slice(0, -1).concat(other[0]).sort((a, b) => a - b));
    cands.push([]);
  }
  for (const c of cands) if (!right(def, item, c)) return c;
  return null;
}

// One simulated player's Daily: each dealt item answered right with chance p (a seeded draw), as the app posts it.
export function simulateDaily(PX, key, p, salt, cannot = []) {
  const E = PX.engine, rng = PX.rng(PX.rng.hash('px-online-sim', salt, key)), ep = E.daily.epoch(key);
  const items = E.daily.items(key).filter((it) => !cannot.includes(it.exId));
  let nRight = 0, points = 0;
  const list = items.map((it) => {
    const def = PX.ex.get(it.exId), item = gen(PX, def, it.seed, it.params), good = rng.next() < p;
    const r = item ? responseFor(def, item, good) : null;
    if (right(def, item, r)) { nRight += 1; points += it.points; }
    return { s: it.seed, r };
  });
  return { kind: 'daily', key, attempt: '', score: ep.ramp ? points : nRight, misses: 0, detail: { ep: ep.n, items: list, right: nRight } };
}

// One simulated Climb run, played as E.climb plays it (a skip passes a rung with no height and no miss).
export function simulateClimb(PX, week, attempt, p, salt, opts = {}) {
  const E = PX.engine, rng = PX.rng(PX.rng.hash('px-online-sim', salt, week, attempt)), R = GAME.climbRungs, S = GAME.climbSpare;
  const cannot = opts.cannot || [], can = cannot.length ? (d) => !cannot.includes(d.id) : null, skipAt = opts.skip || [];
  const steps = [], skipped = [];
  let rung = 1, height = 0, misses = 0;
  while (rung <= R && height < R && misses <= S) {
    if (skipAt.includes(rung) && !skipped.includes(rung)) { skipped.push(rung); rung += 1; continue; }
    const it = E.climb.item(week, attempt, rung, misses, can), def = PX.ex.get(it.exId), item = gen(PX, def, it.seed, it.params);
    const r = item ? responseFor(def, item, rng.next() < p) : null;
    steps.push({ rung, m: misses, r });
    if (right(def, item, r)) { height += 1; rung += 1; } else misses += 1;
  }
  return { kind: 'climb', key: week, attempt, score: height, misses, detail: { attempt, misses, steps, skipped, cannot: cannot.slice().sort() } };
}

// A challenge result: item i is dealt with the challenge's seed i (js/ui/share.js seedAt).
export function simulateChallenge(PX, spec, p, salt) {
  const def = PX.ex.get(spec.exId), rng = PX.rng(PX.rng.hash('px-online-sim', salt, spec.seed));
  let nRight = 0;
  const items = [];
  for (let i = 0; i < spec.n; i++) {
    const s = PX.engine.select.sharedSeed(PX.rng.hash('px-challenge', spec.seed >>> 0, i)), item = gen(PX, def, s, spec.params);
    const r = item ? responseFor(def, item, rng.next() < p) : null;
    if (right(def, item, r)) nRight += 1;
    items.push({ s, r });
  }
  return { kind: 'challenge', key: 'chal00000001', attempt: '', score: nRight, misses: 0, detail: { items } };
}

// The fixture set of the tests: honest players (ok) and tampered copies (flagged), each with what it expects.
export function makeFixtures(PX, opts = {}) {
  const day = opts.day || '2026-12-17', week = PX.engine.streak.weekKey(day), now = opts.now || Date.parse(day + 'T12:00:00Z');
  const rows = [], add = (id, pid, r, expect, why, app) => rows.push({ id, pid, ...r, detail: JSON.stringify(r.detail), app: app || PX.version, spec: r.spec || null, expect, why });
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const h1 = simulateDaily(PX, day, 0.9, 'p1'), h2 = simulateDaily(PX, day, 0.5, 'p2'), h3 = simulateDaily(PX, day, 0.2, 'p3');
  add('d00000000001', 'p00000000001', h1, 'ok', 'an honest Daily (a strong player)');
  add('d00000000002', 'p00000000002', h2, 'ok', 'an honest Daily (a middling player)');
  add('d00000000003', 'p00000000003', h3, 'ok', 'an honest Daily (a beginner)');
  const exOut = PX.engine.daily.items(day)[0].exId, h4 = simulateDaily(PX, day, 0.7, 'p4', [exOut]);
  add('d00000000004', 'p00000000004', h4, 'ok', 'a device that could not show ' + exOut + ' (fewer items)');
  const t1 = clone(h2); t1.score += 5; add('d00000000005', 'p00000000005', t1, 'flagged', 'points raised by hand');
  const t2 = clone(h2); t2.detail.items.forEach((x) => { x.r = 0; }); add('d00000000006', 'p00000000006', t2, 'flagged', 'answers changed, score kept');
  const t3 = clone(h1); t3.detail.ep -= 1; add('d00000000007', 'p00000000007', t3, 'old-version', 'dealt under the previous epoch (an app not yet updated)');
  const t3b = clone(h1); t3b.detail.ep += 1; add('d00000000011', 'p00000000011', t3b, 'flagged', 'an epoch newer than the engine');
  const t3c = clone(h2); t3c.score += 3; add('d00000000012', 'p00000000012', t3c, 'old-version', 'an older app whose items differ (score mismatch)', '1.2.0');
  const t4 = clone(h1); t4.detail.items[0].s = 2147483649; add('d00000000008', 'p00000000008', t4, 'flagged', 'a seed from no Daily');
  const t5 = clone(h1); t5.detail.items.reverse(); add('d00000000009', 'p00000000009', t5, 'flagged', 'items out of order');
  const t6 = clone(h3); t6.detail.right += 1; add('d00000000010', 'p00000000010', t6, 'flagged', 'right count raised');
  const c1 = simulateClimb(PX, week, 'A', 0.85, 'p1'), c2 = simulateClimb(PX, week, 'B', 0.6, 'p2');
  add('c00000000001', 'p00000000001', c1, 'ok', 'an honest Climb run');
  add('c00000000002', 'p00000000002', c2, 'ok', 'an honest Climb run (attempt B)');
  const c3 = simulateClimb(PX, week, 'C', 0.97, 'p3', { skip: [6] });
  add('c00000000003', 'p00000000003', c3, 'ok', 'a run with a rung skipped after its voids (on the board the skip counts as a miss)');
  const gl = climbCannot(PX, week), c4 = simulateClimb(PX, week, 'A', 0.8, 'p4', { cannot: gl });
  add('c00000000004', 'p00000000004', c4, 'ok', 'a device without WebGL: ' + gl.join(', ') + ' swapped for the next ones');
  const c5 = clone(c1); c5.score += 2; add('c00000000005', 'p00000000005', c5, 'flagged', 'height raised by hand');
  const c9 = clone(c1); c9.score += 2; add('c00000000009', 'p00000000009', c9, 'old-version', 'a run from an older app that does not replay', '1.2.0');
  const c6 = clone(c4); c6.detail.cannot = []; add('c00000000006', 'p00000000006', c6, 'flagged', 'the cannot list dropped (other items)');
  const c7 = clone(c2); c7.attempt = c7.detail.attempt = 'C'; add('c00000000007', 'p00000000007', c7, 'flagged', 'answers of attempt B posted as C');
  const c8 = clone(c3); c8.detail.skipped = [6, 7, 8, 9]; add('c00000000008', 'p00000000008', c8, 'flagged', 'too many skips');
  const c12 = simulateClimb(PX, week, 'A', 1, 'p12', { skip: [5, 10, 15] });
  add('c00000000012', 'p00000000012', c12, 'ok', 'three hard rungs skipped by a modified client: ok, but each skip counts as a miss on the board (the run ends at the second)');
  const best = PX.engine.climb.order(week, 'B', null)[0].id, pick = PX.engine.daily.poolFor(week).map((d) => d.id).filter((id) => id !== best).sort();
  const c10 = simulateClimb(PX, week, 'B', 0.9, 'p10', { cannot: pick });
  add('c00000000010', 'p00000000010', c10, 'flagged', 'a cannot list of every exercise but one (every rung from ' + best + '): not one the app makes');
  const c11 = simulateClimb(PX, week, 'C', 0.9, 'p11', { cannot: gl.slice(0, 1) });
  add('c00000000011', 'p00000000011', c11, 'flagged', 'a cannot list of one 3D exercise of several: not one the app makes');
  const spin = PX.ex.get('spin'), spec = { code: '', exId: 'spin', params: PX.engine.model.pool(spin)[5].params, seed: 1234567890, n: 6 };
  spec.code = encodeChallenge(PX, spec);
  const g1 = simulateChallenge(PX, spec, 0.7, 'p1');
  add('g00000000001', 'p00000000001', { ...g1, spec: JSON.stringify(spec) }, 'ok', 'an honest challenge result');
  const g2 = clone(g1); g2.score = spec.n; add('g00000000002', 'p00000000002', { ...g2, spec: JSON.stringify(spec) }, 'flagged', 'a challenge score raised');
  const rot = PX.ex.get('rotate'), wrong = { ...spec, exId: 'rotate', params: PX.engine.model.pool(rot)[3].params };
  add('g00000000003', 'p00000000003', { ...g1, spec: JSON.stringify(wrong) }, 'ok', 'a spec whose exId and params differ from its code: the code\'s items are scored (as the app plays them)');
  const body = 'PXC-' + spin.code.slice(-2) + 'V' + ((spin.version || 1) + 7) + spec.code.slice(spec.code.indexOf('-', 4), -1);
  const vcode = body + '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.charAt(PX.rng.hash('px-challenge-check', body) % 32);
  add('g00000000004', 'p00000000004', { ...g1, spec: JSON.stringify({ ...spec, code: vcode }) }, 'old-version', 'a code made with another version of the exercise: its items differ, so old-version, not checked');
  const bad = spec.code.slice(0, -1) + (spec.code.endsWith('0') ? '1' : '0');
  add('g00000000005', 'p00000000005', { ...g1, spec: JSON.stringify({ ...spec, code: bad }) }, 'flagged', 'a code whose check letter is wrong (the app refuses to play it)');
  add('g00000000006', 'p00000000006', { ...g1, spec: JSON.stringify({ ...spec, seed: spec.seed + 1 }) }, 'flagged', 'a spec whose seed is not its code\'s');
  const gone = { ...spec, params: PX.engine.model.pool(spin).find((c) => PX.ex.excluded(spin, c.params)).params };
  gone.code = encodeChallenge(PX, gone);
  add('g00000000007', 'p00000000007', { ...simulateChallenge(PX, gone, 0.7, 'p7'), spec: JSON.stringify(gone) }, 'flagged', 'a code for settings Spin never deals, its answers right: the app refuses to play it');
  const players = [
    { id: 'p00000000001', seen: now - DAY }, { id: 'p00000000002', seen: now - 700 * DAY },
    { id: 'p00000000099', seen: now - 731 * DAY, expect: 'deleted' },
  ];
  return { now, day, week, rows, players };
}

/* ---------- main ---------- */

function args(argv) {
  const o = { config: path.join('server', 'wrangler.generated.toml'), limit: 400 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--fixtures') o.fixtures = v(); else if (a === '--make-fixtures') o.make = v(); else if (a === '--local') o.local = v();
    else if (a === '--config') o.config = v(); else if (a === '--limit') o.limit = Math.max(1, Math.min(2000, parseInt(v(), 10) || 400));
    else if (a === '--now') o.now = Date.parse(v()); else if (a === '--dry-run') o.dry = true; else if (a === '--resync') o.resync = true;
    else throw new Error('unknown option ' + a);
  }
  return o;
}

export async function main(argv) {
  const o = args(argv), PX = loadEngine();
  if (o.make) {
    const f = makeFixtures(PX, { now: o.now });
    fs.mkdirSync(o.make, { recursive: true });
    fs.writeFileSync(path.join(o.make, 'results.json'), JSON.stringify(f.rows, null, 1) + '\n');
    fs.writeFileSync(path.join(o.make, 'players.json'), JSON.stringify(f.players, null, 1) + '\n');
    fs.writeFileSync(path.join(o.make, 'now.json'), JSON.stringify({ now: new Date(f.now).toISOString() }) + '\n');
    console.log('wrote ' + f.rows.length + ' results and ' + f.players.length + ' players to ' + o.make);
    return 0;
  }
  if (o.fixtures) {
    const read = (n, d) => (fs.existsSync(path.join(o.fixtures, n)) ? JSON.parse(fs.readFileSync(path.join(o.fixtures, n), 'utf8')) : d);
    const now = Number.isFinite(o.now) ? o.now : Date.parse(read('now.json', { now: new Date().toISOString() }).now);
    const rep = verifyAll(PX, read('results.json', []), read('players.json', []), now);
    console.log(JSON.stringify(rep, null, 1));
    return 0;
  }
  const missing = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'].filter((k) => !process.env[k]);
  if (!o.local && missing.length) { console.log('online-verify: ' + missing.join(' and ') + ' not set: nothing to verify here (the job passes).'); return 0; }
  const target = { local: o.local || null, config: o.config };
  if (!fs.existsSync(path.resolve(ROOT, target.config))) {
    if (target.local) throw new Error('no wrangler config at ' + target.config);
    console.log('online-verify: no ' + target.config + ' (Parallax Online has not been deployed yet): nothing to verify.');
    return 0;
  }
  const now = Number.isFinite(o.now) ? o.now : Date.now();
  const [rows] = d1(target, SELECT_NEW + o.limit);
  const [players] = d1(target, selectInactive(now));
  const resync = !!o.resync || new Date(now).getUTCHours() % 6 === 0;
  const rep = verifyAll(PX, rows, players, now, { resync });
  console.log(summary(rep));
  if (o.dry) { console.log('dry run: nothing written.'); return 0; }
  d1Write(target, rep.groups);
  // most improved from the weekly totals as they stand now (the statuses above included)
  const r = improvedRange(now);
  const [tallies] = d1(target, inline(DB.IMPROVED_SQL, [r.from, r.week]));
  const imp = improvedSql(tallies, now);
  d1Write(target, [[imp.sql]]);
  console.log('online-verify: written (' + (rep.sql.length + 1) + ' statements); most improved lists ' + imp.view.total + (imp.view.total === 1 ? ' player.' : ' players.'));
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).then((c) => process.exit(c || 0), (e) => { console.error('online-verify: ' + (e && e.message || e)); process.exit(1); });
}
