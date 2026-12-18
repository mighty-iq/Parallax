#!/usr/bin/env node
/* Parallax Online: the local integration run (docs/dev/v1.4/ONLINE.md "Tests and acceptance").

   How to run it (from the repository root, after `npm install`, which brings the pinned wrangler):
     node tests/online/run.mjs           about a minute; one line per check, a summary, exit code 1 on any failure
     node tests/online/run.mjs --keep    keeps the temporary folder (the local D1, the wrangler log) and prints where

   What it does. Nothing is written into the repository: a temporary folder gets a wrangler config made from
   server/wrangler.template.toml (absolute paths to server/src and server/migrations), a file of throwaway secrets
   (ID_HASH_KEY, DISCORD_CLIENT_SECRET, random each run) and the local D1. It starts a tiny mock of Discord's
   authorize, token and users endpoints on 127.0.0.1 (tests/online/discord-mock.mjs), applies the migrations to the
   local D1, starts `npx wrangler dev` (local mode, no Cloudflare account) with DEV=1 and DEV_LOGIN=1, and walks:
     sign-in with "Discord" through the real OAuth redirects (start with the device's nonce hash → authorize → callback
     → login code → exchange with the nonce; another device's nonce refused; the Discord token revoked), the stored
     rows hold no Discord id, name or token; dev sign-ins for more players; nickname rules; Daily and Climb results made
     by simulated players with the app's engine (tools/online-verify.mjs), one of them tampered; boards signed in and
     out, with the edge cache for public reads; a challenge round trip (only visible results listed); a report, the admin
     flag set by tools/deploy-server.mjs --admin (by uid), the admin's list and hide; the daily limits; a Daily from an
     app that has not updated (409 old-version); the verify job against the local D1 (the tampered result flagged, an
     older-epoch one old-version, both gone from the board; most improved written); 300 players seeded, and the rows D1
     reads for each public request held under a stated bound (RV-online-1.4 M1; the Worker's DEV_METER headers); export;
     delete (every table checked: nothing left); CORS; logout.
   Needs: Node 22, the ports it picks free on 127.0.0.1, and nothing from the network (wrangler may try to reach
   Cloudflare for update checks; those failures are harmless). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startDiscordMock } from './discord-mock.mjs';
import { loadEngine, simulateDaily, simulateClimb, simulateChallenge } from '../../tools/online-verify.mjs';
import { dailyEpochs, engineBounds } from '../../tools/deploy-server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KEEP = process.argv.includes('--keep');
const APP = 'http://127.0.0.1:8000'; // the app's origin in local tests (nothing listens there: it is only a name)
const WENV = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', CI: '1' };
const CLIENT_ID = '100000000000000777'; // a made-up Discord application number

let passed = 0, failed = 0;
function check(cond, msg, detail) {
  if (cond) { passed++; console.log('  ok   ' + msg); } else { failed++; console.log('  FAIL ' + msg + (detail !== undefined ? ' — ' + JSON.stringify(detail).slice(0, 300) : '')); }
  return !!cond;
}
const section = (s) => console.log('\n' + s);

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

function setup(dir, mockBase, secrets) {
  const tpl = fs.readFileSync(path.join(ROOT, 'server/wrangler.template.toml'), 'utf8');
  const cfg = tpl.replaceAll('__DATABASE_ID__', '00000000-0000-4000-8000-000000000000').replaceAll('__DISCORD_CLIENT_ID__', CLIENT_ID).replaceAll('__DAILY_EPOCHS__', dailyEpochs()).replaceAll('__BOUNDS__', JSON.stringify(engineBounds()))
    .replace('main = "src/index.js"', 'main = ' + JSON.stringify(path.join(ROOT, 'server/src/index.js')))
    .replace('migrations_dir = "migrations"', 'migrations_dir = ' + JSON.stringify(path.join(ROOT, 'server/migrations')));
  fs.writeFileSync(path.join(dir, 'wrangler.toml'), cfg);
  fs.writeFileSync(path.join(dir, 'dev.env'), Object.entries(secrets).map(([k, v]) => k + '=' + v).join('\n') + '\n', { mode: 0o600 });
  return { config: path.join(dir, 'wrangler.toml'), envFile: path.join(dir, 'dev.env'), state: path.join(dir, 'state'), secrets, clientId: CLIENT_ID, mockBase };
}

function wrangler(args, opts = {}) {
  const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], { cwd: ROOT, encoding: 'utf8', env: WENV, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0 && !opts.allowFail) throw new Error('wrangler ' + args.slice(0, 3).join(' ') + ' failed: ' + String(r.stderr).split('\n').filter(Boolean).slice(-4).join(' | '));
  return r.stdout;
}
// SQL on the local D1 (one or more statements); the results of each statement.
function sql(S, text) {
  const out = wrangler(['d1', 'execute', 'parallax', '--local', '--persist-to', S.state, '--config', S.config, '--json', '--yes', '--command', text]);
  return JSON.parse(out.slice(out.indexOf('['))).map((x) => x.results || []);
}

async function startWorker(S, port, inspector) {
  const log = fs.openSync(path.join(path.dirname(S.config), 'wrangler.log'), 'a');
  const child = spawn('npx', ['--no-install', 'wrangler', 'dev', '--config', S.config, '--persist-to', S.state, '--ip', '127.0.0.1', '--port', String(port),
    '--inspector-port', String(inspector), '--show-interactive-dev-session=false', '--env-file', S.envFile,
    '--var', 'DEV:1', '--var', 'DEV_LOGIN:1', '--var', 'DEV_METER:1', '--var', 'DISCORD_API_BASE:' + S.mockBase + '/api', '--var', 'DISCORD_AUTHORIZE_URL:' + S.mockBase + '/authorize',
    '--var', 'APP_URL:' + APP + '/'], { cwd: ROOT, env: WENV, stdio: ['ignore', log, log], detached: true });
  const base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 90; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    try { const r = await fetch(base + '/v1/health'); if (r.ok) return { child, base }; } catch (e) { /* not up yet */ }
    if (child.exitCode !== null) break;
  }
  try { process.kill(-child.pid, 'SIGTERM'); } catch (e) { /* gone */ }
  throw new Error('wrangler dev did not start (see wrangler.log in the temporary folder; run with --keep)');
}
async function stopWorker(w) {
  if (!w) return;
  const gone = new Promise((r) => { if (w.child.exitCode !== null) r(); else w.child.once('exit', r); });
  try { process.kill(-w.child.pid, 'SIGTERM'); } catch (e) { /* gone */ }
  await Promise.race([gone, new Promise((r) => setTimeout(r, 10000))]);
  for (let i = 0; i < 20; i++) { try { await fetch(w.base + '/v1/health'); } catch (e) { return; } await new Promise((r) => setTimeout(r, 250)); }
}

// A client for the Worker: { status, body, headers } for each call; JSON in and out; the app's Origin by default.
function client(base) {
  return async function call(method, p, opts = {}) {
    const headers = {};
    if (opts.origin !== null) headers.Origin = opts.origin || APP;
    if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
    let body;
    if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body); }
    const r = await fetch(base + p, { method, headers, body, redirect: 'manual' });
    const text = await r.text();
    let parsed = text;
    try { parsed = text ? JSON.parse(text) : null; } catch (e) { /* a page or nothing */ }
    return { status: r.status, body: parsed, headers: r.headers };
  };
}

const today = () => new Date().toISOString().slice(0, 10);
const mondayOf = (k) => { const n = Math.round(Date.parse(k + 'T00:00:00Z') / 86400000); return new Date((n - ((n + 3) % 7)) * 86400000).toISOString().slice(0, 10); };
const b32 = (n) => { let s = ''; do { s = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[n % 32] + s; n = Math.floor(n / 32); } while (n > 0); return s; };

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'px-online-'));
  let mock = null, worker = null, ok = false;
  try {
    // throwaway secrets for this run only (never real values)
    const secrets = { ID_HASH_KEY: crypto.randomBytes(32).toString('base64url'), DISCORD_CLIENT_SECRET: crypto.randomBytes(24).toString('base64url') };
    mock = await startDiscordMock({ clientId: CLIENT_ID, clientSecret: secrets.DISCORD_CLIENT_SECRET });
    const S = setup(dir, mock.base, secrets);
    console.log('Parallax Online, local integration (temporary folder ' + (KEEP ? dir : 'removed at the end') + ')');
    wrangler(['d1', 'migrations', 'apply', 'parallax', '--local', '--persist-to', S.state, '--config', S.config]);
    const ports = { port: await freePort(), inspector: await freePort() };
    worker = await startWorker(S, ports.port, ports.inspector);
    // Another process writing the local D1 (the verify job, the admin step, a seed) runs while the Worker is stopped:
    // two workerd processes on one local database do not mix (the dev server stopped answering after such writes).
    const offline = async (fn) => { await stopWorker(worker); worker = null; try { return await fn(); } finally { worker = await startWorker(S, ports.port, ports.inspector); } };
    const { walk } = await import('./walk.mjs');
    await walk({ S, mock, call: client(worker.base), base: worker.base, PX: loadEngine(), simulateDaily, simulateClimb, simulateChallenge, check, section, sql, offline, ROOT, APP, today, mondayOf, b32 });
    ok = failed === 0;
  } catch (e) {
    failed++;
    console.log('  FAIL the run stopped: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e));
  } finally {
    if (worker) { try { process.kill(-worker.child.pid, 'SIGTERM'); } catch (e) { /* gone */ } }
    if (mock) await mock.close();
    if (KEEP || !ok) console.log('\nKept ' + dir + ' (wrangler.log, the local D1).');
    else fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log('\n' + (failed ? 'FAILED: ' + failed + ' of ' + (passed + failed) + ' checks' : 'All ' + passed + ' checks passed'));
  process.exit(failed ? 1 : 0);
}

main();
