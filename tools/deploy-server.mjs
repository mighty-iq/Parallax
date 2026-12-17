#!/usr/bin/env node
/* Parallax Online: deploys the Worker (docs/dev/v1.4/ONLINE.md "Deploy"). Code under the MIT licence.
   Run by .github/workflows/server.yml; the container that builds Parallax cannot reach Cloudflare, GitHub's runners can.

   node tools/deploy-server.mjs                 the deploy. Needs CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, DISCORD_CLIENT_ID
                                                and DISCORD_CLIENT_SECRET in the environment; without them it prints a note and
                                                exits 0. Steps: find or create the D1 database `parallax`; write the git-ignored
                                                server/wrangler.generated.toml from server/wrangler.template.toml (with the
                                                Daily's epochs read from the app's engine, DAILY_EPOCHS); apply the
                                                migrations; set DISCORD_CLIENT_SECRET and, only when missing, a fresh random
                                                ID_HASH_KEY (Worker secrets, sent on stdin, never printed); deploy; print the
                                                Worker's address and its /v1/health answer.
   node tools/deploy-server.mjs --config-only   only finds the database and writes the generated config (the verify job).
   node tools/deploy-server.mjs --admin NICK [--remove] [--local DIR --config FILE]
                                                sets (or clears) the admin flag of the player with that nickname, the only way it
                                                is ever set (never by an endpoint). --local: a local D1 (tests/online/).
   It refuses a configuration that sets DEV or DEV_LOGIN (the local-test switches), in the config or as Worker secrets.
   Output is filtered: email addresses and long hexadecimal ids are blanked before anything is printed. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createContext } from '../tests/node/run.mjs';
import { parseEpochs } from '../server/src/epochs.js';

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
const say = (s) => console.log(clean(s));

function wrangler(args, opts = {}) {
  const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], {
    cwd: ROOT, encoding: 'utf8', input: opts.input, maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', CI: process.env.CI || '1' },
  });
  if (r.status !== 0 && !opts.allowFail) {
    const tail = String(r.stderr || '') + '\n' + String(r.stdout || '');
    throw new Error('wrangler ' + args.slice(0, 2).join(' ') + ' failed:\n' + clean(tail.split('\n').filter((l) => l.trim()).slice(-8).join('\n')));
  }
  return { status: r.status, out: String(r.stdout || ''), err: String(r.stderr || '') };
}
function jsonOut(text) {
  const i = text.search(/[[{]/);
  if (i < 0) throw new Error('wrangler printed no JSON');
  return JSON.parse(text.slice(i));
}

/* ---------- the generated configuration ---------- */

// The DEV switches never reach a deployed Worker (ONLINE.md "Deploy").
export function devSwitches(configText) {
  return /^\s*(DEV|DEV_LOGIN)\s*=/m.test(configText) || /--var\s+DEV/.test(configText);
}
// The Daily's epochs that have a start day, from the app's own engine (js/engine/daily.js), as the Worker's
// DAILY_EPOCHS text: the Worker answers 409 old-version to a Daily dealt under an older epoch than its date's.
export function dailyEpochs() {
  const c = createContext();
  if (c.loadErrors.length) throw new Error('the app\'s scripts did not load: ' + c.loadErrors.slice(0, 2).join(' | '));
  const list = (c.PX.engine.config.daily2.epochs || []).filter((e) => e && typeof e.from === 'string').map((e) => ({ n: e.n, from: e.from }));
  return JSON.stringify(list);
}
export function render(template, databaseId, clientId, epochs = dailyEpochs()) {
  if (!/^[0-9a-f-]{36}$/i.test(databaseId)) throw new Error('the D1 database id does not look like an id');
  if (!/^\d{5,25}$/.test(clientId)) throw new Error('DISCORD_CLIENT_ID must be the application\'s number');
  if (!parseEpochs(epochs).length || /'/.test(epochs)) throw new Error('the Daily epochs could not be read from the app\'s engine');
  const out = template.replaceAll('__DATABASE_ID__', databaseId).replaceAll('__DISCORD_CLIENT_ID__', clientId).replaceAll('__DAILY_EPOCHS__', epochs);
  if (/__[A-Z_]+__/.test(out)) throw new Error('the template has a placeholder this script does not fill');
  if (devSwitches(out)) throw new Error('refused: the configuration sets DEV or DEV_LOGIN (local tests only)');
  return out;
}

// create: false for the verify job and --admin, which never make a database (null when there is none yet)
function databaseId(create = true) {
  const find = () => (jsonOut(wrangler(['d1', 'list', '--json']).out) || []).find((d) => d && d.name === DB_NAME);
  let db = find();
  if (!db && !create) return null;
  if (!db) {
    say('Creating the D1 database "' + DB_NAME + '" (first deploy) ...');
    wrangler(['d1', 'create', DB_NAME]);
    db = find();
  }
  const id = db && (db.uuid || db.database_id || db.id);
  if (!id) throw new Error('the D1 database "' + DB_NAME + '" could not be found or created');
  return id;
}

// placeholder: a configuration only for database commands (the verify job, --admin) may lack the Discord client id
function writeConfig(placeholder = false) {
  const id = databaseId(!placeholder), client = String(process.env.DISCORD_CLIENT_ID || '').trim() || (placeholder ? '00000' : '');
  if (!id) { say('There is no D1 database "' + DB_NAME + '" yet (the deploy makes it): no config written.'); return null; }
  const text = render(fs.readFileSync(TEMPLATE, 'utf8'), id, client);
  fs.writeFileSync(path.join(ROOT, GENERATED), text);
  say('Wrote ' + GENERATED + ' (git-ignored).');
  return GENERATED;
}

/* ---------- steps ---------- */

function secretNames(config) {
  const r = wrangler(['secret', 'list', '--config', config, '--format', 'json'], { allowFail: true });
  if (r.status !== 0) return [];
  try { return (jsonOut(r.out) || []).map((s) => s.name); } catch (e) { return []; }
}
function putSecret(config, name, value) {
  wrangler(['secret', 'put', name, '--config', config], { input: value + '\n' });
  say('Set the Worker secret ' + name + '.');
}

async function health(url) {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(url + '/v1/health', { signal: AbortSignal.timeout(10000) });
      const body = await r.text();
      if (r.ok) return body;
    } catch (e) { /* the new version may take a moment */ }
    await new Promise((res) => setTimeout(res, 5000));
  }
  return null;
}

async function deploy() {
  const need = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET'].filter((k) => !process.env[k]);
  if (need.length) {
    say('Parallax Online is not deployed: the repository secrets ' + need.join(', ') + ' are not set. Nothing to do; the job passes.');
    say('(docs/dev/v1.4/PLAN.md "The owner\'s setup" lists them.)');
    return 0;
  }
  const config = writeConfig();
  say('Applying the database migrations ...');
  say(wrangler(['d1', 'migrations', 'apply', DB_NAME, '--remote', '--force', '--config', config]).out.split('\n').filter((l) => /migrat|✅|No migrations/i.test(l)).slice(-6).join('\n'));
  const names = secretNames(config);
  if (names.includes('DEV') || names.includes('DEV_LOGIN')) throw new Error('refused: the Worker has a DEV or DEV_LOGIN secret (local tests only). Delete it in the dashboard.');
  putSecret(config, 'DISCORD_CLIENT_SECRET', String(process.env.DISCORD_CLIENT_SECRET));
  if (!names.includes('ID_HASH_KEY')) putSecret(config, 'ID_HASH_KEY', crypto.randomBytes(32).toString('base64url'));
  else say('ID_HASH_KEY is set already: kept (a new one would turn every account into a new one).');
  say('Deploying the Worker ...');
  const d = wrangler(['deploy', '--config', config]);
  const url = (/(https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev)/.exec(d.out + '\n' + d.err) || [])[1];
  if (!url) { say('Deployed, but wrangler printed no workers.dev address.'); return 0; }
  say('Parallax Online: ' + url);
  const h = await health(url);
  say(h ? url + '/v1/health → ' + h : 'The health check did not answer yet: open ' + url + '/v1/health in a minute.');
  return h ? 0 : 1;
}

function setAdmin(argv) {
  const at = argv.indexOf('--admin'), nick = String(argv[at + 1] || '').trim(), remove = argv.includes('--remove');
  if (!NICK_RE.test(nick)) throw new Error('--admin needs a nickname (3 to 20 letters, digits, spaces, _ - .)');
  const li = argv.indexOf('--local'), ci = argv.indexOf('--config');
  const local = li >= 0 ? argv[li + 1] : null;
  if (local && ci < 0) throw new Error('--local needs --config FILE');
  if (!local && !process.env.CLOUDFLARE_API_TOKEN) { say('CLOUDFLARE_API_TOKEN is not set: nothing to do.'); return 0; }
  const config = ci >= 0 ? argv[ci + 1] : writeConfig(true);
  if (!config) return 0;
  // the nickname is checked against the nickname rule above, so it can be written into the statement
  const key = nick.toLowerCase().replace(/'/g, "''");
  const sql = 'UPDATE players SET admin = ' + (remove ? 0 : 1) + " WHERE nick_key = '" + key + "'; SELECT COUNT(*) AS n FROM players WHERE nick_key = '" + key + "' AND admin = " + (remove ? 0 : 1);
  const where = local ? ['--local', '--persist-to', local] : ['--remote'];
  const res = jsonOut(wrangler(['d1', 'execute', DB_NAME, ...where, '--config', config, '--json', '--yes', '--command', sql]).out);
  const n = res && res[1] && res[1].results && res[1].results[0] ? res[1].results[0].n : 0;
  say(n ? (remove ? 'Removed the admin flag of ' : 'Set the admin flag of ') + nick + '.' : 'No player has the nickname ' + nick + '.');
  return n ? 0 : 1;
}

export async function main(argv) {
  if (argv.includes('--admin')) return setAdmin(argv);
  if (argv.includes('--config-only')) {
    if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ACCOUNT_ID) { say('The Cloudflare secrets are not set: no config written.'); return 0; }
    writeConfig(true);
    return 0;
  }
  return deploy();
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).then((c) => process.exit(c || 0), (e) => { console.error(clean('deploy-server: ' + (e && e.message || e))); process.exit(1); });
}
