#!/usr/bin/env node
/* Parallax Online: deploys the Worker (docs/dev/v1.4/ONLINE.md "Deploy"). Code under the MIT licence.
   Run by .github/workflows/server.yml; the container that builds Parallax cannot reach Cloudflare, GitHub's runners can.

   node tools/deploy-server.mjs                 the deploy. Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, DISCORD_CLIENT_ID
                                                and DISCORD_CLIENT_SECRET in the environment; without them it prints a note and
                                                exits 0. Steps: find or create the D1 database `parallax`; write the git-ignored
                                                server/wrangler.generated.toml from server/wrangler.template.toml (with the
                                                Daily's epochs, DAILY_EPOCHS, and what a profile snapshot can hold, BOUNDS, both
                                                read from the app's engine); apply the migrations; read the Worker's secret names
                                                (a failed or unreadable list stops the deploy before any secret is set); refuse
                                                DEV or DEV_LOGIN secrets; set DISCORD_CLIENT_SECRET; make ID_HASH_KEY only when it
                                                is missing AND the players table is empty (the first deploy; it is never
                                                replaced: a new key would turn every account into a new one), and keep its
                                                fingerprint in D1; deploy; print the Worker's address and its /v1/health answer
                                                (which fails when the key does not match the fingerprint).
   node tools/deploy-server.mjs --config-only   only finds the database and writes the generated config (the verify job).
   node tools/deploy-server.mjs --admin WHO [--remove] [--local DIR --config FILE]
                                                sets (or clears) the admin flag of one player, the only way it is ever set (never
                                                by an endpoint). WHO is a nickname or a player id; the player is found once, the
                                                log shows the player id, the account's day of creation and the start of its uid
                                                for a check (never the nickname), and the flag is set by uid. --local: a local D1.
   node tools/deploy-server.mjs --admin-event   the same from the workflow's admin job: WHO and admin/unadmin come from the
                                                workflow_dispatch event file (GITHUB_EVENT_PATH: inputs.player, inputs.task),
                                                never from the step's env or command line, which a public log prints; on
                                                GitHub's runners WHO is masked (::add-mask::, as typed and folded) before
                                                anything else is printed (RV-online-1.4 L3).
   It refuses a configuration that sets DEV or DEV_LOGIN (the local-test switches), in the config or as Worker secrets.
   Output is filtered: email addresses and long hexadecimal ids are blanked before anything is printed. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext } from '../tests/node/run.mjs';
import { parseEpochs } from '../server/src/epochs.js';
import { fold, parseBounds } from '../server/src/validate.js';
import { ID_RE } from '../server/src/crypto.js';
import { KEY_CHECK } from '../server/src/config.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE = path.join(ROOT, 'server', 'wrangler.template.toml');
export const GENERATED = path.join('server', 'wrangler.generated.toml');
const DB_NAME = 'parallax';
const NICK_RE = /^[A-Za-z0-9 _.-]{3,20}$/;

// Blank what must never reach a public Actions log: email addresses, account and database ids, tokens.
export function clean(text) {
  return String(text || '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, '<email>')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<id>')
    .replace(/\b[0-9a-f]{32,}\b/gi, '<id>')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '<token>');
}

/* ---------- running wrangler (the tests give a stand-in) ---------- */

export function realWrangler(args, opts = {}) {
  const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], {
    cwd: ROOT, encoding: 'utf8', input: opts.input, maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', CI: process.env.CI || '1' },
  });
  return { status: r.status, out: String(r.stdout || ''), err: String(r.stderr || '') };
}
// raw: unfiltered, only for the runner's workflow commands (clean() would break a mask of a long value)
export function defaultIo() {
  return { wrangler: realWrangler, env: process.env, fetch: (...a) => fetch(...a), log: (s) => console.log(clean(s)), raw: (s) => console.log(s),
    readFile: (f) => fs.readFileSync(f, 'utf8'), wait: (ms) => new Promise((r) => setTimeout(r, ms)) };
}
function run(io, args, opts = {}) {
  const r = io.wrangler(args, opts);
  if (r.status !== 0 && !opts.allowFail) {
    const tail = String(r.err || '') + '\n' + String(r.out || '');
    throw new Error('wrangler ' + args.slice(0, 2).join(' ') + ' failed:\n' + clean(tail.split('\n').filter((l) => l.trim()).slice(-8).join('\n')));
  }
  return r;
}
function jsonOut(text) {
  const i = String(text).search(/[[{]/);
  if (i < 0) throw new Error('wrangler printed no JSON');
  return JSON.parse(String(text).slice(i));
}

/* ---------- what the app's engine says ---------- */

let enginePX = null;
function engine() {
  if (enginePX) return enginePX;
  const c = createContext();
  if (c.loadErrors.length) throw new Error('the app\'s scripts did not load: ' + c.loadErrors.slice(0, 2).join(' | '));
  enginePX = c.PX;
  return enginePX;
}
// The DEV switches never reach a deployed Worker (ONLINE.md "Deploy").
export function devSwitches(configText) {
  return /^\s*(DEV|DEV_LOGIN)\s*=/m.test(configText) || /--var\s+DEV/.test(configText);
}
// The Daily's epochs that have a start day, from the app's own engine (js/engine/daily.js), as the Worker's
// DAILY_EPOCHS text: the Worker answers 409 old-version to a Daily dealt under an older epoch than its date's.
export function dailyEpochs() {
  const list = (engine().engine.config.daily2.epochs || []).filter((e) => e && typeof e.from === 'string').map((e) => ({ n: e.n, from: e.from }));
  return JSON.stringify(list);
}
// What a profile snapshot can hold (server/src/validate.js snapshot; RV-online-1.4 M4), from the app's engine: each
// ability's top level (the highest top of the exercises that train it, elite levels included), the Atlas's cells, the
// achievement ids the app awards, Daily #1 and the Monday of its week.
export function engineBounds() {
  const PX = engine(), E = PX.engine, tops = {};
  let atlas = 0;
  for (const d of PX.ex.list('train')) {
    const top = E.elite && typeof E.elite.topLevel === 'function' ? E.elite.topLevel(d) : 100;
    for (const a of d.abilities || []) if (a !== 'VB') tops[a] = Math.max(tops[a] || 0, top);
    const at = E.game.atlas({}, d);
    if (at && Number.isFinite(at.total)) atlas += at.total;
  }
  const achievements = E.achievements.DEFS.map((d) => d.id).filter((x) => /^[A-Za-z0-9][A-Za-z0-9._:-]{0,47}$/.test(x)).sort();
  const dailyFrom = E.config.daily.epoch;
  return { tops, atlas, achievements, dailyFrom, goalFrom: E.streak.weekKey(dailyFrom) };
}

/* ---------- the generated configuration ---------- */

export function render(template, databaseId, clientId, epochs = dailyEpochs(), bounds = JSON.stringify(engineBounds())) {
  if (!/^[0-9a-f-]{36}$/i.test(databaseId)) throw new Error('the D1 database id does not look like an id');
  if (!/^\d{5,25}$/.test(clientId)) throw new Error('DISCORD_CLIENT_ID must be the application\'s number');
  if (!parseEpochs(epochs).length || /'/.test(epochs)) throw new Error('the Daily epochs could not be read from the app\'s engine');
  if (!parseBounds(bounds).tops || /'/.test(bounds)) throw new Error('the snapshot bounds could not be read from the app\'s engine');
  const out = template.replaceAll('__DATABASE_ID__', databaseId).replaceAll('__DISCORD_CLIENT_ID__', clientId).replaceAll('__DAILY_EPOCHS__', epochs).replaceAll('__BOUNDS__', bounds);
  if (/__[A-Z_]+__/.test(out)) throw new Error('the template has a placeholder this script does not fill');
  if (devSwitches(out)) throw new Error('refused: the configuration sets DEV or DEV_LOGIN (local tests only)');
  return out;
}

// create: false for the verify job and --admin, which never make a database (null when there is none yet)
function databaseId(io, create = true) {
  const find = () => (jsonOut(run(io, ['d1', 'list', '--json']).out) || []).find((d) => d && d.name === DB_NAME);
  let db = find();
  if (!db && !create) return null;
  if (!db) {
    io.log('Creating the D1 database "' + DB_NAME + '" (first deploy) ...');
    run(io, ['d1', 'create', DB_NAME]);
    db = find();
  }
  const id = db && (db.uuid || db.database_id || db.id);
  if (!id) throw new Error('the D1 database "' + DB_NAME + '" could not be found or created');
  return id;
}

// placeholder: a configuration only for database commands (the verify job, --admin) may lack the Discord client id
function writeConfig(io, placeholder = false) {
  const id = databaseId(io, !placeholder), client = String(io.env.DISCORD_CLIENT_ID || '').trim() || (placeholder ? '00000' : '');
  if (!id) { io.log('There is no D1 database "' + DB_NAME + '" yet (the deploy makes it): no config written.'); return null; }
  const text = render(fs.readFileSync(TEMPLATE, 'utf8'), id, client);
  fs.writeFileSync(path.join(ROOT, GENERATED), text);
  io.log('Wrote ' + GENERATED + ' (git-ignored).');
  return GENERATED;
}

/* ---------- steps ---------- */

// The Worker's secret names. A failed or unreadable list stops the deploy: it must never look like a missing key
// (RV-online-1.4 H2: a transient Cloudflare error replaced ID_HASH_KEY and every account with it).
export function secretNames(io, config) {
  const r = io.wrangler(['secret', 'list', '--config', config, '--format', 'json'], {});
  if (r.status !== 0) throw new Error('wrangler secret list failed, so the deploy stops before any secret is set (run it again later):\n' + clean(String(r.err || r.out).split('\n').filter(Boolean).slice(-4).join('\n')));
  let list;
  try { list = jsonOut(r.out); } catch (e) { list = null; }
  if (!Array.isArray(list) || !list.every((s) => s && typeof s.name === 'string')) throw new Error('wrangler secret list gave an answer this script cannot read, so the deploy stops before any secret is set.');
  return list.map((s) => s.name);
}
function putSecret(io, config, name, value) {
  run(io, ['secret', 'put', name, '--config', config], { input: value + '\n' });
  io.log('Set the Worker secret ' + name + '.');
}
// SQL on the deployed (or a local) D1; the results of each statement. Values are written in only after the checks of
// the caller (ids, uids and nickname keys match the server's own patterns).
function d1(io, config, sql, local) {
  const where = local ? ['--local', '--persist-to', local] : ['--remote'];
  const out = run(io, ['d1', 'execute', DB_NAME, ...where, '--config', config, '--json', '--yes', '--command', sql]).out;
  const parsed = jsonOut(out);
  if (!Array.isArray(parsed)) throw new Error('wrangler d1 execute gave an answer this script cannot read');
  return parsed.map((x) => (x && x.results) || []);
}
export function playerCount(io, config) {
  const [rows] = d1(io, config, 'SELECT COUNT(*) AS n FROM players');
  const n = rows && rows[0] ? rows[0].n : null;
  if (!Number.isInteger(n) || n < 0) throw new Error('the players table could not be counted, so the deploy stops before any secret is set');
  return n;
}
// The key's fingerprint, as the Worker computes it (server/src/auth.js keyMatches: HMAC-SHA256 of KEY_CHECK, hex).
export function keyCheckValue(key) { return crypto.createHmac('sha256', Buffer.from(String(key), 'utf8')).update(KEY_CHECK).digest('hex'); }

async function health(io, url) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await io.fetch(url + '/v1/health', { signal: AbortSignal.timeout(10000) });
      const body = await r.text();
      if (r.ok) return { ok: true, body };
      if (/"error"\s*:\s*"key"/.test(body)) return { ok: false, key: true, body };
    } catch (e) { /* the new version may take a moment */ }
    await io.wait(5000);
  }
  return { ok: false };
}

export async function deploy(io) {
  const need = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'].filter((k) => !io.env[k]);
  if (need.length) {
    io.log('Parallax Online is not deployed: the repository secrets ' + need.join(', ') + ' are not set. Nothing to do; the job passes.');
    io.log('(docs/dev/v1.4/PLAN.md "The owner\'s setup" lists them.)');
    return 0;
  }
  const config = writeConfig(io);
  io.log('Applying the database migrations ...');
  io.log(run(io, ['d1', 'migrations', 'apply', DB_NAME, '--remote', '--force', '--config', config]).out.split('\n').filter((l) => /migrat|✅|No migrations/i.test(l)).slice(-6).join('\n'));
  // every check before any secret is set
  const names = secretNames(io, config);
  if (names.includes('DEV') || names.includes('DEV_LOGIN')) throw new Error('refused: the Worker has a DEV or DEV_LOGIN secret (local tests only). Delete it in the dashboard.');
  let newKey = null;
  if (!names.includes('ID_HASH_KEY')) {
    const n = playerCount(io, config);
    if (n > 0) {
      throw new Error('refused: ID_HASH_KEY is missing but the database holds ' + n + ' accounts. A new key would make every returning player a new account, ' +
        'and the old key cannot be read back. Restore the secret if it was deleted by mistake (docs/dev/v1.4/ONLINE.md "Changes"); nothing was changed.');
    }
    newKey = crypto.randomBytes(32).toString('base64url');
  }
  putSecret(io, config, 'DISCORD_CLIENT_SECRET', String(io.env.DISCORD_CLIENT_SECRET));
  if (newKey) {
    putSecret(io, config, 'ID_HASH_KEY', newKey);
    d1(io, config, "INSERT OR REPLACE INTO meta (key, value) VALUES ('key-check', '" + keyCheckValue(newKey) + "')");
    io.log('Made ID_HASH_KEY (first deploy: no accounts yet) and kept its fingerprint in D1.');
  } else io.log('ID_HASH_KEY is set already: kept (a new one would turn every account into a new one).');
  io.log('Deploying the Worker ...');
  const d = run(io, ['deploy', '--config', config]);
  const url = (/(https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev)/.exec(d.out + '\n' + d.err) || [])[1];
  if (!url) { io.log('Deployed, but wrangler printed no workers.dev address.'); return 0; }
  io.log('Parallax Online: ' + url);
  const h = await health(io, url);
  if (h.key) { io.log(url + '/v1/health: the Worker\'s ID_HASH_KEY is not the key its accounts were made with. Sign-ins are refused until the right key is restored.'); return 1; }
  io.log(h.ok ? url + '/v1/health → ' + h.body : 'The health check did not answer yet: open ' + url + '/v1/health in a minute.');
  return h.ok ? 0 : 1;
}

// --admin WHO: found once (by player id, or by the nickname's folded key), shown by id, day of creation and the start
// of its uid, then set by uid (RV-online-1.4 L3: a nickname taken or changed between the two steps cannot get the flag).
export function setAdmin(io, argv) {
  const at = argv.indexOf('--admin'), who = String(argv[at + 1] || '').trim(), remove = argv.includes('--remove');
  const byId = ID_RE.test(who);
  if (!byId && !NICK_RE.test(who)) throw new Error('--admin needs a nickname (3 to 20 letters, digits, spaces, _ - .) or a player id');
  const li = argv.indexOf('--local'), ci = argv.indexOf('--config');
  const local = li >= 0 ? argv[li + 1] : null;
  if (local && ci < 0) throw new Error('--local needs --config FILE');
  if (!local && !io.env.CLOUDFLARE_API_TOKEN) { io.log('CLOUDFLARE_API_TOKEN is not set: nothing to do.'); return 0; }
  const config = ci >= 0 ? argv[ci + 1] : writeConfig(io, true);
  if (!config) return 0;
  // who matches the id or nickname pattern (no quotes), and the key is its folded form
  const find = 'SELECT id, uid, created, admin FROM players WHERE ' + (byId ? "id = '" + who + "'" : "nick_key = '" + fold(who) + "'");
  const [rows] = d1(io, config, find, local);
  if (rows.length !== 1) { io.log('No player has that ' + (byId ? 'id' : 'nickname') + ': nothing changed.'); return 1; }
  const p = rows[0];
  if (!ID_RE.test(String(p.id)) || !/^[0-9a-f]{64}$/.test(String(p.uid)) || !Number.isFinite(p.created)) throw new Error('the player row does not look like one');
  io.log('Player ' + p.id + ', account made on ' + new Date(p.created).toISOString().slice(0, 10) + ' (UTC), uid starting ' + p.uid.slice(0, 8) + '.');
  const res = d1(io, config, 'UPDATE players SET admin = ' + (remove ? 0 : 1) + " WHERE uid = '" + p.uid + "' AND id = '" + p.id + "'; SELECT admin FROM players WHERE uid = '" + p.uid + "'", local);
  const done = res[1] && res[1][0] && res[1][0].admin === (remove ? 0 : 1);
  io.log(done ? (remove ? 'Removed the admin flag of player ' : 'Set the admin flag of player ') + p.id + '.' : 'The admin flag of player ' + p.id + ' did not change.');
  return done ? 0 : 1;
}

// --admin-event: the admin job's way in (RV-online-1.4 L3). The nickname or id is read from the workflow_dispatch event
// file, so it is never in the step's env or on its command line (both printed at the head of a public log), and on
// GitHub's runners it is masked, as typed and folded (the lookup's SQL holds the folded form), before anything else is
// printed; a later line that held it would show *** instead. setAdmin itself never prints it.
export function adminFromEvent(io, argv) {
  let ev = null;
  try { ev = io.env.GITHUB_EVENT_PATH ? JSON.parse(io.readFile(io.env.GITHUB_EVENT_PATH)) : null; } catch (e) { ev = null; }
  const inputs = ev && ev.inputs && typeof ev.inputs === 'object' ? ev.inputs : null;
  if (!inputs) throw new Error('--admin-event needs the workflow_dispatch event file (GITHUB_EVENT_PATH)');
  const typed = String(inputs.player == null ? '' : inputs.player), who = typed.trim(), task = String(inputs.task || '');
  if (io.env.GITHUB_ACTIONS === 'true') {
    // (a value under 3 characters is no nickname or id, so nothing prints it, and its mask would blank every such letter)
    const masks = new Set([typed, who, fold(who)].flatMap((v) => v.split(/\r?\n/)).map((v) => v.trim()).filter((v) => v.length >= 3));
    for (const v of masks) io.raw('::add-mask::' + v);
  }
  if (task !== 'admin' && task !== 'unadmin') throw new Error('--admin-event runs only for the admin and unadmin tasks');
  return setAdmin(io, ['--admin', who, ...(task === 'unadmin' ? ['--remove'] : []), ...argv.filter((a) => a !== '--admin-event' && a !== '--admin' && a !== '--remove')]);
}

export async function main(argv, io = defaultIo()) {
  if (argv.includes('--admin-event')) return adminFromEvent(io, argv);
  if (argv.includes('--admin')) return setAdmin(io, argv);
  if (argv.includes('--config-only')) {
    if (!io.env.CLOUDFLARE_API_TOKEN || !io.env.CLOUDFLARE_ACCOUNT_ID) { io.log('The Cloudflare secrets are not set: no config written.'); return 0; }
    writeConfig(io, true);
    return 0;
  }
  return deploy(io);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).then((c) => process.exit(c || 0), (e) => { console.error(clean('deploy-server: ' + (e && e.message || e))); process.exit(1); });
}
