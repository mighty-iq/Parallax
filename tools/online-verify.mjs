#!/usr/bin/env node
/* Parallax Online: the verify job (docs/dev/v1.4/ONLINE.md "Verify"). Code under the MIT licence.

   Re-scores posted results with the app's own engine (Node loads the classic scripts as tests/node/run.mjs does) and
   marks each `ok` or `flagged`: the Daily (the date's items by seed, each response scored by its exercise's score(),
   the points of the date's epoch), the weekly Climb (the run replayed rung by rung with E.climb.item and the device's
   `cannot` list) and online challenges (the challenge code's seeds). Results flagged leave the boards. It also
   deletes accounts without signed-in activity for 24 months, expired sign-in values, old limit counters, and
   challenges closed for over 30 days with their results. Speed is never checked: it is never ranked.

   Usage
     node tools/online-verify.mjs                       GitHub Actions: D1 through `wrangler d1 execute --remote --json`
                                                        (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID; the config written by
                                                        `node tools/deploy-server.mjs --config-only`)
     node tools/online-verify.mjs --local DIR           a local D1 kept in DIR (tests/online/run.mjs)
     node tools/online-verify.mjs --fixtures DIR        DIR/results.json and DIR/players.json (rows as D1 returns them);
                                                        prints the report and the SQL it would run, writes nothing
     node tools/online-verify.mjs --make-fixtures DIR   writes such files, made by simulated players (never real data)
   Options: --config FILE (default server/wrangler.generated.toml), --limit N (results per run, default 400),
            --now ISO (the clock, for fixtures), --dry-run (read and re-score, write nothing). */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext } from '../tests/node/run.mjs';
import * as DB from '../server/src/db.js';
import { GAME, TTL, DAY } from '../server/src/config.js';
import { ID_RE } from '../server/src/crypto.js';
import { compareVersions } from '../server/src/epochs.js';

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

export function verifyClimb(PX, row) {
  const E = PX.engine, d = parse(row.detail), R = GAME.climbRungs, S = GAME.climbSpare;
  if (!d || !Array.isArray(d.steps) || !GAME.climbAttempts.includes(d.attempt)) return flag('detail');
  if (row.attempt !== d.attempt) return flag('attempt');
  if (E.streak.weekKey(row.key) !== row.key || !E.daily.epoch(row.key)) return flag('week: no Climb that week');
  const cannot = new Set(Array.isArray(d.cannot) ? d.cannot : []);
  const can = cannot.size ? (def) => !cannot.has(def.id) : null;
  const skipped = new Set(Array.isArray(d.skipped) ? d.skipped : []), cleared = new Set();
  if (skipped.size > MAX_SKIPS) return flag('skips: ' + skipped.size + ' rungs skipped');
  let rung = 1, height = 0, misses = 0;
  for (const st of d.steps) {
    if (rung > R || misses > S) return mismatch('steps: answers after the run ended');
    while (st.rung > rung && skipped.has(rung)) rung += 1; // a rung skipped after its voids (v1.3): passed with no height
    if (st.rung !== rung || st.m !== misses) return mismatch('steps: expected rung ' + rung + ' after ' + misses + ' misses');
    const it = E.climb.item(row.key, d.attempt, rung, misses, can), def = it && PX.ex.get(it.exId);
    if (!def) return mismatch('item: rung ' + rung);
    if (right(def, gen(PX, def, it.seed, it.params), st.r)) { cleared.add(rung); height += 1; rung += 1; } else misses += 1;
  }
  while (rung <= R && skipped.has(rung)) rung += 1;
  for (const s of skipped) if (s >= rung || cleared.has(s)) return mismatch('skips: rung ' + s + ' was not passed by a skip');
  if (height !== row.score) return mismatch('height: posted ' + row.score + ', re-scored ' + height, { expected: height });
  if (misses !== d.misses || misses !== row.misses) return mismatch('misses: posted ' + d.misses + ', re-scored ' + misses, { expected: height });
  if (!(rung > R || height >= R || misses > S)) return mismatch('unfinished: the run had not ended', { expected: height });
  return ok(null, { expected: height });
}

/* ---------- online challenges ---------- */

const CODE_RE = /^PXC-(\d{2})(?:V(\d{1,3}))?-/;
export function verifyChallenge(PX, row) {
  const spec = parse(row.spec), d = parse(row.detail);
  if (!spec) return ok('unchecked: the challenge is gone');
  if (!d || !Array.isArray(d.items)) return flag('detail');
  const def = PX.ex.get(spec.exId), m = CODE_RE.exec(spec.code || '');
  if (!def || !m) return flag('exercise: ' + spec.exId);
  if ((+m[2] || 1) !== (def.version || 1)) return ok('unchecked: made with ' + def.id + ' version ' + (+m[2] || 1));
  if (PX.ex.validParams(def, spec.params) !== true) return flag('params');
  const seeds = new Map();
  for (let i = 0; i < spec.n; i++) seeds.set(PX.engine.select.sharedSeed(PX.rng.hash('px-challenge', spec.seed >>> 0, i)), i);
  let nRight = 0;
  const used = new Set();
  for (const x of d.items) {
    if (!seeds.has(x.s) || used.has(x.s)) return flag('item: a seed that is not the challenge\'s');
    used.add(x.s);
    if (right(def, gen(PX, def, x.s, spec.params), x.r)) nRight += 1;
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
  return { id: row.id, kind: row.kind, key: row.key, pid: row.pid, status: v.status, reason: v.reason ? String(v.reason).slice(0, 200) : null };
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

export function plan(decisions, inactive, now) {
  const out = [], good = decisions.filter((x) => x.status === 'ok' && ID_RE.test(x.id));
  for (let i = 0; i < good.length; i += 50) {
    out.push("UPDATE results SET status = 'ok', reason = " + 'NULL' + ' WHERE id IN (' + good.slice(i, i + 50).map((x) => literal(x.id)).join(', ') + ')');
  }
  // an ok with a note (a challenge that could not be checked) keeps its note
  for (const x of good.filter((x) => x.reason)) out.push(inline('UPDATE results SET reason = ?2 WHERE id = ?1', [x.id, x.reason]));
  for (const x of decisions.filter((x) => (x.status === 'flagged' || x.status === 'old-version') && ID_RE.test(x.id))) {
    out.push(inline('UPDATE results SET status = ?3, reason = ?2 WHERE id = ?1', [x.id, x.reason || x.status, x.status]));
    if ((x.kind === 'daily' || x.kind === 'climb') && ID_RE.test(x.pid)) out.push(...render(DB.refreshEntries(recorder, x.pid, x.kind, x.key)));
  }
  for (const pid of inactive.filter((p) => ID_RE.test(p))) out.push(...render(DB.deleteAllStatements(recorder, pid)));
  const twoDaysAgo = new Date(now - 2 * DAY).toISOString().slice(0, 10);
  out.push(inline('DELETE FROM counters WHERE day < ?1', [twoDaysAgo]));
  out.push(inline('DELETE FROM logins WHERE expires < ?1', [now]));
  out.push(inline('DELETE FROM sessions WHERE expires < ?1', [now]));
  out.push(inline("DELETE FROM results WHERE kind = 'challenge' AND at < ?1", [now - TTL.challenge - 30 * DAY]));
  out.push(inline('DELETE FROM challenges WHERE expires < ?1', [now - 30 * DAY]));
  return out;
}

export function inactiveIds(players, now) {
  const cut = now - TTL.inactive;
  return players.filter((p) => ID_RE.test(p.id) && typeof p.seen === 'number' && p.seen < cut).map((p) => p.id);
}

export const SELECT_NEW = "SELECT r.id AS id, r.pid AS pid, r.kind AS kind, r.key AS key, r.attempt AS attempt, r.score AS score, r.misses AS misses, " +
  "r.detail AS detail, r.app AS app, c.spec AS spec FROM results r LEFT JOIN challenges c ON r.kind = 'challenge' AND c.id = r.key " +
  "WHERE r.status = 'new' ORDER BY r.at LIMIT ";
export const selectInactive = (now) => inline('SELECT id, seen FROM players WHERE seen < ?1 LIMIT 500', [now - TTL.inactive]);

export function verifyAll(PX, rows, players, now) {
  const decisions = rows.map((r) => verifyRow(PX, r));
  const inactive = inactiveIds(players, now);
  return {
    checked: decisions.length, ok: decisions.filter((x) => x.status === 'ok').length, flagged: decisions.filter((x) => x.status === 'flagged').length,
    oldVersion: decisions.filter((x) => x.status === 'old-version').length,
    decisions, inactive, sql: plan(decisions, inactive, now),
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
function d1Write(target, statements) {
  for (let i = 0; i < statements.length; i += 40) d1(target, statements.slice(i, i + 40).join('; '));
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
  add('c00000000003', 'p00000000003', c3, 'ok', 'a run with a rung skipped after its voids');
  const firstEx = PX.engine.climb.order(week, 'A', null)[0].id, c4 = simulateClimb(PX, week, 'A', 0.8, 'p4', { cannot: [firstEx] });
  add('c00000000004', 'p00000000004', c4, 'ok', 'a device that could not show ' + firstEx + ' (swapped rungs)');
  const c5 = clone(c1); c5.score += 2; add('c00000000005', 'p00000000005', c5, 'flagged', 'height raised by hand');
  const c9 = clone(c1); c9.score += 2; add('c00000000009', 'p00000000009', c9, 'old-version', 'a run from an older app that does not replay', '1.2.0');
  const c6 = clone(c4); c6.detail.cannot = []; add('c00000000006', 'p00000000006', c6, 'flagged', 'the cannot list dropped (other items)');
  const c7 = clone(c2); c7.attempt = c7.detail.attempt = 'C'; add('c00000000007', 'p00000000007', c7, 'flagged', 'answers of attempt B posted as C');
  const c8 = clone(c3); c8.detail.skipped = [6, 7, 8, 9]; add('c00000000008', 'p00000000008', c8, 'flagged', 'too many skips');
  const b32 = (n) => { let s = ''; do { s = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[n % 32] + s; n = Math.floor(n / 32); } while (n > 0); return s; };
  const spin = PX.ex.get('spin'), spec = { code: '', exId: 'spin', params: PX.engine.model.pool(spin)[5].params, seed: 1234567890, n: 6 };
  spec.code = 'PXC-' + spin.code.slice(-2) + (spin.version !== 1 ? 'V' + spin.version : '') + '-' + b32(PX.ex.paramsCode(spin, spec.params)) + '-' + b32(spec.seed) + '-6A';
  const g1 = simulateChallenge(PX, spec, 0.7, 'p1');
  add('g00000000001', 'p00000000001', { ...g1, spec: JSON.stringify(spec) }, 'ok', 'an honest challenge result');
  const g2 = clone(g1); g2.score = spec.n; add('g00000000002', 'p00000000002', { ...g2, spec: JSON.stringify(spec) }, 'flagged', 'a challenge score raised');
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
    else if (a === '--now') o.now = Date.parse(v()); else if (a === '--dry-run') o.dry = true;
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
  const rep = verifyAll(PX, rows, players, now);
  console.log('online-verify: ' + rep.checked + ' results re-scored: ' + rep.ok + ' ok, ' + rep.flagged + ' flagged, ' + rep.oldVersion + ' old-version; ' +
    rep.inactive.length + ' inactive accounts to delete.');
  for (const x of rep.decisions.filter((d) => d.status !== 'ok')) console.log('  ' + x.status + ' ' + x.kind + ' ' + x.key + ' (' + x.id + '): ' + x.reason);
  if (o.dry) { console.log('dry run: nothing written.'); return 0; }
  d1Write(target, rep.sql);
  console.log('online-verify: written (' + rep.sql.length + ' statements).');
  return 0;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).then((c) => process.exit(c || 0), (e) => { console.error('online-verify: ' + (e && e.message || e)); process.exit(1); });
}
