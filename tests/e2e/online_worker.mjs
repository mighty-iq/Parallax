#!/usr/bin/env node
/* A local Parallax Online Worker for the browser tests of the app (tests/e2e/online.py). Nothing is written into the
   repository: like tests/online/run.mjs, it makes a temporary folder with a wrangler config from
   server/wrangler.template.toml, throwaway secrets and a local D1, starts the Discord mock (tests/online/discord-mock.mjs)
   and `wrangler dev` in local mode with DEV=1 and DEV_LOGIN=1 (refused by the deploy script), and keeps them running.

     node tests/e2e/online_worker.mjs --app http://127.0.0.1:<port>/Parallax/
   prints one JSON line { base, mock, dir, config, state } once /v1/health answers, then runs until it gets SIGTERM or
   SIGINT, or its stdin closes (the test ends), and removes the temporary folder.
     node tests/e2e/online_worker.mjs --admin NICK --dir DIR   sets the admin flag of a nickname in that local D1
   (tools/deploy-server.mjs --admin, the way a workflow run sets it).
   --server-root DIR (both forms): the Worker, its migrations and the deploy script from another copy of the
   repository (for example `git archive HEAD` unpacked, with a link to this repository's node_modules), so the app's
   tests can run while the server files are being changed in this one. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startDiscordMock } from '../online/discord-mock.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WENV = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1', CI: '1' };
const CLIENT_ID = '100000000000000778'; // a made-up Discord application number
const arg = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const SRV = arg('--server-root') ? path.resolve(arg('--server-root')) : ROOT; // the server's files: this repository or a copy

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}
function wrangler(args) {
  const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], { cwd: ROOT, encoding: 'utf8', env: WENV, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error('wrangler ' + args.slice(0, 3).join(' ') + ' failed: ' + String(r.stderr).split('\n').filter(Boolean).slice(-4).join(' | '));
  return r.stdout;
}

async function serve() {
  const app = arg('--app');
  if (!app || !/^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(app)) throw new Error('--app http://127.0.0.1:<port>/… is needed');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'px-online-app-'));
  const secrets = { ID_HASH_KEY: crypto.randomBytes(32).toString('base64url'), DISCORD_CLIENT_SECRET: crypto.randomBytes(24).toString('base64url') };
  const mock = await startDiscordMock({ clientId: CLIENT_ID, clientSecret: secrets.DISCORD_CLIENT_SECRET });
  const tpl = fs.readFileSync(path.join(SRV, 'server/wrangler.template.toml'), 'utf8');
  const cfg = tpl.replaceAll('__DATABASE_ID__', '00000000-0000-4000-8000-000000000000').replaceAll('__DISCORD_CLIENT_ID__', CLIENT_ID)
    .replace('main = "src/index.js"', 'main = ' + JSON.stringify(path.join(SRV, 'server/src/index.js')))
    .replace('migrations_dir = "migrations"', 'migrations_dir = ' + JSON.stringify(path.join(SRV, 'server/migrations')));
  const config = path.join(dir, 'wrangler.toml'), envFile = path.join(dir, 'dev.env'), state = path.join(dir, 'state');
  fs.writeFileSync(config, cfg);
  fs.writeFileSync(envFile, Object.entries(secrets).map(([k, v]) => k + '=' + v).join('\n') + '\n', { mode: 0o600 });
  wrangler(['d1', 'migrations', 'apply', 'parallax', '--local', '--persist-to', state, '--config', config]);
  const port = await freePort(), inspector = await freePort();
  const log = fs.openSync(path.join(dir, 'wrangler.log'), 'w');
  const child = spawn('npx', ['--no-install', 'wrangler', 'dev', '--config', config, '--persist-to', state, '--ip', '127.0.0.1', '--port', String(port),
    '--inspector-port', String(inspector), '--show-interactive-dev-session=false', '--env-file', envFile,
    '--var', 'DEV:1', '--var', 'DEV_LOGIN:1', '--var', 'DISCORD_API_BASE:' + mock.base + '/api', '--var', 'DISCORD_AUTHORIZE_URL:' + mock.base + '/authorize',
    '--var', 'APP_URL:' + app], { cwd: ROOT, env: WENV, stdio: ['ignore', log, log], detached: true });
  const base = 'http://127.0.0.1:' + port;
  let up = false;
  for (let i = 0; i < 90 && !up; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    try { up = (await fetch(base + '/v1/health')).ok; } catch (e) { /* not yet */ }
    if (child.exitCode !== null) break;
  }
  let ended = false;
  const end = async (code) => {
    if (ended) return;
    ended = true;
    try { process.kill(-child.pid, 'SIGTERM'); } catch (e) { /* gone */ }
    await mock.close();
    if (!process.argv.includes('--keep')) fs.rmSync(dir, { recursive: true, force: true });
    process.exit(code);
  };
  if (!up) { process.stderr.write('wrangler dev did not start (see ' + path.join(dir, 'wrangler.log') + ')\n'); await end(1); return; }
  process.stdout.write(JSON.stringify({ base, mock: mock.base, dir, config, state }) + '\n');
  process.on('SIGTERM', () => end(0));
  process.on('SIGINT', () => end(0));
  process.stdin.on('end', () => end(0));
  process.stdin.on('close', () => end(0));
  process.stdin.resume();
}

function admin() {
  const nick = arg('--admin'), dir = arg('--dir');
  const r = spawnSync(process.execPath, [path.join(SRV, 'tools/deploy-server.mjs'), '--admin', nick, '--local', path.join(dir, 'state'), '--config', path.join(dir, 'wrangler.toml')],
    { cwd: SRV, encoding: 'utf8', env: WENV });
  process.stdout.write(r.stdout + r.stderr);
  process.exit(r.status || 0);
}

if (process.argv.includes('--admin')) admin();
else serve().catch((e) => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(1); });
