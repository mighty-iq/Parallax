/* Parallax Online: validation of everything a player sends (pure; tests/node/online-validate.test.mjs).
   Each check returns { ok: true, value } or { ok: false, code, message }; the handlers answer 400 with them.
   Shapes of `detail` (what tools/online-verify.mjs needs to re-score a result with the app's engine):
     Daily  { ep, items: [{ s, r }], right }   ep: the Daily epoch the app dealt under (E.daily.epoch(key).n);
            items: the items this device dealt, in the date's order, s = the item's seed (a shared seed, ≥ 2^31),
            r = the response in the shape the exercise's score() takes (null: not answered, e.g. skipped);
            right: the right answers the app counted. score = the points (E.daily: item k is worth k).
     Climb  { attempt, misses, steps: [{ rung, m, r }], skipped, cannot }   attempt 'A' | 'B' | 'C'; misses
            (0 to spare + 1); steps: every answered item in order, rung = its rung, m = the misses before it,
            r = the response; skipped: rungs skipped after their voids (v1.3); cannot: the exercise ids of the
            week's pool this device could not show (the `can` input of E.climb.item). score = the height.
     Challenge result  { items: [{ s, r }] } (s: the seed the challenge dealt for the item; score = right answers). */
import { GAME, ABILITIES } from './config.js';
import { ID_RE } from './crypto.js';

const DAY = 86400000;
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const EXID_RE = /^[a-z][a-z0-9-]{0,39}$/;
const PARAM_RE = /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/;
const VARIANT_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/;
const VERSION_RE = /^\d{1,3}\.\d{1,3}\.\d{1,3}(?:-[0-9A-Za-z.-]{1,20})?$/;
const CODE_RE = /^PXC-(\d{2})(?:V(\d{1,3}))?-([0-9A-Z]{1,12})-([0-9A-Z]{1,7})-(\d{1,2})([0-9A-Z])$/;
const SHARED_MIN = 2147483648, U32_MAX = 4294967295;

export const ok = (value) => ({ ok: true, value });
export const bad = (code, message) => ({ ok: false, code, message });

export function isPlain(x) { return !!x && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype; }
export function isInt(x, lo, hi) { return Number.isInteger(x) && x >= lo && x <= hi; }
function keysOnly(o, allowed) { return Object.keys(o).every((k) => allowed.includes(k)); }

/* ---------- dates (UTC day numbers; the app's keys are local dates, so the checks allow a day either way) ---------- */

export function isDayKey(s) {
  if (typeof s !== 'string' || !DAY_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2020 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
export function dayNum(key) { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); }
export function keyOf(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
export function utcDay(now) { return new Date(now).toISOString().slice(0, 10); }
// Monday on or before the date (js/engine/streak.js weekKey: 1970-01-01 was a Thursday).
export function mondayOf(key) { const n = dayNum(key); return keyOf(n - ((n + 3) % 7)); }
// A Daily key: within one day of the server's UTC date (local day keys differ from it by at most a day).
export function dailyKeyOk(key, now) {
  if (!isDayKey(key)) return false;
  const d = dayNum(key) - dayNum(utcDay(now));
  return d >= -1 && d <= 1;
}
// A Climb week: the Monday of a week holding a date within one day of the server's UTC date.
export function climbWeekOk(week, now) {
  if (!isDayKey(week) || mondayOf(week) !== week) return false;
  const t = dayNum(utcDay(now));
  return [t - 1, t, t + 1].some((n) => mondayOf(keyOf(n)) === week);
}

/* ---------- nicknames ---------- */

// Letters (ASCII: no look-alike letters from other scripts), digits, space, _ - . (ONLINE.md).
const NICK_RE = /^[A-Za-z0-9 _.-]+$/;
const RESERVED_EXACT = ['admin', 'administrator', 'mod', 'mods', 'moderator', 'moderators', 'owner', 'owners', 'staff', 'team',
  'support', 'system', 'official', 'parallax', 'chimera', 'discord', 'anthropic', 'claude', 'root', 'null', 'undefined', 'none',
  'everyone', 'here', 'nobody', 'anonymous', 'deleted', 'server', 'bot', 'player', 'guest'];
const RESERVED_PART = ['admin', 'moderator', 'parallax', 'chimera', 'discord', 'anthropic', 'official'];
// Lower case, common digit stand-ins read as letters, separators dropped: "Adm1n_" and "a.d.m.i.n" read "admin".
export function skeleton(s) {
  return String(s).toLowerCase().replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a')
    .replace(/5/g, 's').replace(/7/g, 't').replace(/[^a-z0-9]/g, '');
}
export function reserved(name) {
  const k = skeleton(name);
  return RESERVED_EXACT.includes(k) || RESERVED_PART.some((w) => k.includes(w));
}
export function nickname(raw) {
  if (typeof raw !== 'string') return bad('nickname', 'Pick a nickname.');
  const v = raw.normalize('NFC').trim().replace(/ {2,}/g, ' ');
  if (v.length < 3 || v.length > 20) return bad('nickname-length', 'A nickname has 3 to 20 characters.');
  if (!NICK_RE.test(v) || !/[A-Za-z0-9]/.test(v)) return bad('nickname-chars', 'Use letters, digits, spaces and _ - . only.');
  if (reserved(v)) return bad('nickname-reserved', 'That nickname is reserved. Pick another.');
  return ok({ nickname: v, key: v.toLowerCase() });
}

/* ---------- responses and seeds ---------- */

// A response in the shape an exercise's score() takes: null (not answered), a boolean (yes/no), a number (an
// option, an angle), a short list of numbers (pick two, a sequence) or a small point { x, y } / { x, z }.
export function responseOk(r) {
  const num = (x) => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= 1e6;
  if (r === null || typeof r === 'boolean' || num(r)) return true;
  if (Array.isArray(r)) return r.length <= 32 && r.every((x) => typeof x === 'boolean' || num(x));
  if (isPlain(r)) {
    const k = Object.keys(r);
    return k.length >= 1 && k.length <= 4 && k.every((n) => /^[a-z]{1,8}$/.test(n) && num(r[n]));
  }
  return false;
}
export function sharedSeed(s) { return isInt(s, SHARED_MIN, U32_MAX); }
export function appVersion(v) { return typeof v === 'string' && VERSION_RE.test(v) ? ok(v) : bad('app-version', 'appVersion must look like 1.4.0.'); }

function itemList(list, max) {
  if (!Array.isArray(list) || list.length < 1 || list.length > max) return bad('detail-items', 'detail.items must hold 1 to ' + max + ' items.');
  const out = [], seen = new Set();
  for (const it of list) {
    if (!isPlain(it) || !keysOnly(it, ['s', 'r']) || !sharedSeed(it.s)) return bad('detail-items', 'Each item is { s: its seed, r: the response }.');
    const r = it.r === undefined ? null : it.r;
    if (!responseOk(r)) return bad('detail-response', 'A response has an unknown shape.');
    if (seen.has(it.s)) return bad('detail-items', 'An item appears twice.');
    seen.add(it.s);
    out.push({ s: it.s, r });
  }
  return ok(out);
}

/* ---------- results ---------- */

function dailyDetail(d, score) {
  if (!isPlain(d) || !keysOnly(d, ['ep', 'items', 'right'])) return bad('detail', 'A Daily detail is { ep, items, right }.');
  if (!isInt(d.ep, 1, 99)) return bad('detail-epoch', 'detail.ep must be the Daily epoch (an integer).');
  const items = itemList(d.items, GAME.dailyItems);
  if (!items.ok) return items;
  const answered = items.value.filter((it) => it.r !== null).length;
  if (!isInt(d.right, 0, answered)) return bad('detail-right', 'detail.right must count right answers among the answered items.');
  if (score > 0 && d.right === 0) return bad('score', 'A score needs right answers.');
  return ok({ ep: d.ep, items: items.value, right: d.right });
}

function climbDetail(d, height) {
  const { climbRungs: R, climbSpare: S } = GAME;
  if (!isPlain(d) || !keysOnly(d, ['attempt', 'misses', 'steps', 'skipped', 'cannot'])) return bad('detail', 'A Climb detail is { attempt, misses, steps, skipped, cannot }.');
  if (!GAME.climbAttempts.includes(d.attempt)) return bad('detail-attempt', 'detail.attempt must be A, B or C.');
  if (!isInt(d.misses, 0, S + 1)) return bad('detail-misses', 'detail.misses must be 0 to ' + (S + 1) + '.');
  const skipped = d.skipped === undefined ? [] : d.skipped, cannot = d.cannot === undefined ? [] : d.cannot;
  if (!Array.isArray(skipped) || skipped.length > R || !skipped.every((x) => isInt(x, 1, R)) || new Set(skipped).size !== skipped.length) {
    return bad('detail-skipped', 'detail.skipped must list distinct rungs.');
  }
  if (!Array.isArray(cannot) || cannot.length > 40 || !cannot.every((x) => typeof x === 'string' && EXID_RE.test(x)) || new Set(cannot).size !== cannot.length) {
    return bad('detail-cannot', 'detail.cannot must list distinct exercise ids.');
  }
  const steps = d.steps;
  if (!Array.isArray(steps) || steps.length > R + S + 1) return bad('detail-steps', 'detail.steps must list the answered items.');
  if (steps.length !== height + d.misses) return bad('detail-steps', 'Each answered item clears a rung or leaves a miss: steps = height + misses.');
  let rung = 1, m = 0;
  const out = [];
  for (const st of steps) {
    if (!isPlain(st) || !keysOnly(st, ['rung', 'm', 'r']) || !isInt(st.rung, 1, R) || !isInt(st.m, 0, S)) return bad('detail-steps', 'Each step is { rung, m, r }.');
    const r = st.r === undefined ? null : st.r;
    if (!responseOk(r)) return bad('detail-response', 'A response has an unknown shape.');
    if (st.rung < rung || st.m < m) return bad('detail-steps', 'Steps go up the ladder in order.');
    rung = st.rung; m = st.m;
    out.push({ rung: st.rung, m: st.m, r });
  }
  if (height + skipped.length > R) return bad('score', 'The height and the skipped rungs exceed the ladder.');
  // a run is posted when it is over (E.climb.over): past the top rung, or past the spare
  const done = d.misses > S || height + skipped.length >= R;
  if (!done) return bad('climb-unfinished', 'Post a Climb run when it is over.');
  return ok({ attempt: d.attempt, misses: d.misses, steps: out, skipped: skipped.slice().sort((a, b) => a - b), cannot: cannot.slice().sort() });
}

// POST /results { kind, key, score, detail, appVersion } → { kind, key, attempt, score, misses, extra, detail, app }
export function resultBody(body, now) {
  if (!isPlain(body) || !keysOnly(body, ['kind', 'key', 'score', 'detail', 'appVersion'])) return bad('body', 'A result is { kind, key, score, detail, appVersion }.');
  const app = appVersion(body.appVersion);
  if (!app.ok) return app;
  if (body.kind === 'daily') {
    if (!dailyKeyOk(body.key, now)) return bad('key', 'The Daily date must be today (a day either way).');
    if (!isInt(body.score, 0, GAME.dailyMax)) return bad('score', 'A Daily score is 0 to ' + GAME.dailyMax + '.');
    const d = dailyDetail(body.detail, body.score);
    if (!d.ok) return d;
    return ok({ kind: 'daily', key: body.key, attempt: '', score: body.score, misses: 0,
      extra: { right: d.value.right, n: d.value.items.length }, detail: d.value, app: app.value });
  }
  if (body.kind === 'climb') {
    if (!climbWeekOk(body.key, now)) return bad('key', 'The Climb week must be this week (its Monday).');
    if (!isInt(body.score, 0, GAME.climbRungs)) return bad('score', 'A Climb height is 0 to ' + GAME.climbRungs + '.');
    const d = climbDetail(body.detail, body.score);
    if (!d.ok) return d;
    return ok({ kind: 'climb', key: body.key, attempt: d.value.attempt, score: body.score, misses: d.value.misses,
      extra: { misses: d.value.misses, attempt: d.value.attempt }, detail: d.value, app: app.value });
  }
  return bad('kind', 'kind must be daily or climb.');
}

/* ---------- challenges ---------- */

const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function unb32(s) { let n = 0; for (const c of s) { const k = B32.indexOf(c); if (k < 0) return NaN; n = n * 32 + k; } return n; }

// POST /challenges { spec }: the fields of a PXC challenge code (js/ui/share.js create()).
export function challengeSpec(spec) {
  if (!isPlain(spec) || !keysOnly(spec, ['code', 'exId', 'params', 'seed', 'n'])) return bad('spec', 'A challenge is { code, exId, params, seed, n }.');
  const m = typeof spec.code === 'string' ? CODE_RE.exec(spec.code) : null;
  if (!m) return bad('spec-code', 'The challenge code does not look like PXC-02-3M-9F2K7QA-8T.');
  if (typeof spec.exId !== 'string' || !EXID_RE.test(spec.exId)) return bad('spec-exercise', 'exId must be an exercise id.');
  if (!isInt(spec.seed, 0, U32_MAX) || unb32(m[4]) !== spec.seed) return bad('spec-seed', 'The seed does not match the code.');
  if (!isInt(spec.n, GAME.challengeMin, GAME.challengeMax) || Number(m[5]) !== spec.n) return bad('spec-items', 'n must be 4 to 20 and match the code.');
  const p = spec.params;
  if (!isPlain(p) || Object.keys(p).length > 16) return bad('spec-params', 'params must be the exercise settings.');
  for (const [k, v] of Object.entries(p)) {
    if (k === 'variant' ? !(typeof v === 'string' && VARIANT_RE.test(v)) : !(PARAM_RE.test(k) && isInt(v, 0, 999))) return bad('spec-params', 'params must be the exercise settings.');
  }
  return ok({ code: spec.code, exId: spec.exId, params: { ...p }, seed: spec.seed, n: spec.n });
}

// POST /challenges/:id/results { score, detail }
export function challengeResult(body, spec) {
  if (!isPlain(body) || !keysOnly(body, ['score', 'detail', 'appVersion'])) return bad('body', 'A challenge result is { score, detail }.');
  if (!isInt(body.score, 0, spec.n)) return bad('score', 'The score is the right answers, 0 to ' + spec.n + '.');
  if (!isPlain(body.detail) || !keysOnly(body.detail, ['items'])) return bad('detail', 'A challenge detail is { items }.');
  const items = itemList(body.detail.items, spec.n);
  if (!items.ok) return items;
  if (body.score > items.value.filter((it) => it.r !== null).length) return bad('score', 'The score cannot exceed the answered items.');
  const app = body.appVersion === undefined ? ok(null) : appVersion(body.appVersion);
  if (!app.ok) return app;
  return ok({ score: body.score, detail: { items: items.value }, app: app.value });
}

/* ---------- profiles ---------- */

// PATCH /me { nickname?, publicProfile?, postResults?, donate? }
export function mePatch(body) {
  const keys = ['nickname', 'publicProfile', 'postResults', 'donate'];
  if (!isPlain(body) || !keysOnly(body, keys) || !Object.keys(body).length) return bad('body', 'Send one or more of: ' + keys.join(', ') + '.');
  const out = {};
  if (body.nickname !== undefined) { const n = nickname(body.nickname); if (!n.ok) return n; out.nickname = n.value; }
  for (const k of keys.slice(1)) {
    if (body[k] === undefined) continue;
    if (typeof body[k] !== 'boolean') return bad('body', k + ' must be true or false.');
    out[k] = body[k];
  }
  return ok(out);
}

// POST /me/snapshot { data }: whitelisted fields only; anything else is dropped, never stored. Levels may pass 100
// (elite levels, 1.4 part B). Never Spatial Check results (rule 10).
export function snapshot(data) {
  if (!isPlain(data)) return bad('snapshot', 'data must be an object.');
  const out = {};
  if (data.abilities !== undefined) {
    if (!isPlain(data.abilities)) return bad('snapshot-abilities', 'abilities must be { <code>: { level, lo, hi } }.');
    const ab = {};
    for (const [code, v] of Object.entries(data.abilities)) {
      if (!ABILITIES.includes(code)) continue;
      const num = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 1000;
      if (!isPlain(v) || !num(v.level) || !num(v.lo) || !num(v.hi) || v.lo > v.level || v.level > v.hi) return bad('snapshot-abilities', 'Each ability is { level, lo, hi } with lo ≤ level ≤ hi.');
      ab[code] = { level: Math.round(v.level * 10) / 10, lo: Math.round(v.lo * 10) / 10, hi: Math.round(v.hi * 10) / 10 };
    }
    out.abilities = ab;
  }
  if (data.achievements !== undefined) {
    const a = data.achievements;
    if (!Array.isArray(a) || a.length > 300 || !a.every((x) => typeof x === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,47}$/.test(x))) return bad('snapshot-achievements', 'achievements must be a list of achievement ids.');
    out.achievements = [...new Set(a)];
  }
  for (const [k, hi] of [['atlas', 100000], ['weeksAtGoal', 10000], ['dailyDays', 100000], ['climbBest', GAME.climbRungs]]) {
    if (data[k] === undefined) continue;
    if (!isInt(data[k], 0, hi)) return bad('snapshot-' + k, k + ' must be a whole number from 0 to ' + hi + '.');
    out[k] = data[k];
  }
  if (!Object.keys(out).length) return bad('snapshot', 'The snapshot holds none of the fields a profile shows.');
  return ok(out);
}
// The mean of a snapshot's ability levels (null without any): the most-improved board compares abilities two
// snapshots share (rank.js), this is kept for a quick look only.
export function meanLevel(snap) {
  const v = snap && snap.abilities ? Object.values(snap.abilities).map((x) => x.level) : [];
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
}

/* ---------- reports and admin ---------- */

export function reportBody(body) {
  if (!isPlain(body) || !keysOnly(body, ['kind', 'id', 'reason'])) return bad('body', 'A report is { kind, id, reason }.');
  if (body.kind !== 'player' && body.kind !== 'result') return bad('kind', 'kind must be player or result.');
  if (typeof body.id !== 'string' || !ID_RE.test(body.id)) return bad('id', 'id must be a player or result id.');
  const reason = typeof body.reason === 'string' ? body.reason.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (reason.length < 1 || reason.length > 200) return bad('reason', 'Say in 1 to 200 characters what is wrong.');
  return ok({ kind: body.kind, id: body.id, reason });
}
export function hideBody(body) {
  if (!isPlain(body) || !keysOnly(body, ['kind', 'id', 'hidden'])) return bad('body', 'A hide is { kind, id, hidden }.');
  if (body.kind !== 'player' && body.kind !== 'result') return bad('kind', 'kind must be player or result.');
  if (typeof body.id !== 'string' || !ID_RE.test(body.id)) return bad('id', 'id must be a player or result id.');
  if (typeof body.hidden !== 'boolean') return bad('hidden', 'hidden must be true or false.');
  return ok({ kind: body.kind, id: body.id, hidden: body.hidden });
}
