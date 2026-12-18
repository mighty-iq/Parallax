/* Parallax Online (1.4 part A): the deploy script and the server workflow, without Cloudflare. The generated config
   fills the template (the Daily's epochs and the snapshot bounds from the app's engine) and refuses the local-test
   switches DEV and DEV_LOGIN; the template holds no secret and keeps logs off; the output filter blanks email
   addresses, ids and tokens; without the secrets the script (and so the job) passes with a note. With a stand-in for
   wrangler (RV-online-1.4 H2): a failed or unreadable secret list stops the deploy before any secret is set; the key
   is made only when it is missing and the players table is empty, with its fingerprint kept in D1, and never replaced;
   DEV secrets are refused; a key that does not match fails the deploy. The admin step finds the player once and sets
   the flag by uid, printing no nickname (L3). The workflow: secrets only in the steps that need them, actions pinned
   by commit (L4), the verify job hourly, inputs through env only. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

// A stand-in for wrangler: answers by the command, records every call (and what secret put received on stdin).
function fakeIo(opts = {}) {
  const calls = [], logs = [], puts = {}, sql = [], raws = [], seq = [];
  const ok = (out = '') => ({ status: 0, out, err: '' });
  const io = {
    env: { CLOUDFLARE_API_TOKEN: 'cf-token-for-tests', CLOUDFLARE_ACCOUNT_ID: 'acct', DISCORD_CLIENT_ID: '100000000000000001', DISCORD_CLIENT_SECRET: 'discord-secret-for-tests', ...(opts.env || {}) },
    log: (s) => { logs.push(String(s)); seq.push('log'); },
    raw: (s) => { raws.push(String(s)); seq.push('raw'); },
    readFile: (f) => { if (opts.files && Object.prototype.hasOwnProperty.call(opts.files, f)) return opts.files[f]; throw new Error('ENOENT: ' + f); },
    wait: async () => {},
    fetch: async () => (opts.health === 'key' ? new Response('{"ok":false,"error":"key"}', { status: 503 }) : new Response('{"ok":true,"version":"1.4.0"}', { status: 200 })),
    wrangler(args, o = {}) {
      calls.push(args.join(' '));
      seq.push('wrangler');
      const a = args.join(' ');
      if (a.startsWith('d1 list')) return ok(JSON.stringify([{ name: 'parallax', uuid: '12345678-90ab-4cde-8f01-234567890abc' }]));
      if (a.startsWith('d1 migrations apply')) return ok('Migrations applied ✅');
      if (a.startsWith('secret list')) {
        if (opts.list === 'fail') return { status: 1, out: '', err: 'Authentication error [code: 10000]' };
        if (opts.list === 'junk') return ok('<html>try again later</html>');
        return ok(JSON.stringify((opts.secrets || []).map((name) => ({ name, type: 'secret_text' }))));
      }
      if (a.startsWith('secret put')) { puts[args[2]] = String(o.input || '').replace(/\n$/, ''); return ok('Success'); }
      if (a.startsWith('d1 execute')) {
        const q = args[args.indexOf('--command') + 1];
        sql.push(q);
        if (/COUNT\(\*\) AS n FROM players/.test(q)) return opts.count === 'fail' ? { status: 1, out: '', err: 'D1 error' } : ok(JSON.stringify([{ results: [{ n: opts.players || 0 }], success: true }]));
        if (/^SELECT id, uid, created, admin FROM players/.test(q)) return ok(JSON.stringify([{ results: opts.rows || [] }]));
        if (/^UPDATE players SET admin/.test(q)) return ok(JSON.stringify([{ results: [] }, { results: [{ admin: /SET admin = 1/.test(q) ? 1 : 0 }] }]));
        return ok(JSON.stringify([{ results: [], success: true }]));
      }
      if (a.startsWith('deploy')) return ok('Uploaded parallax\nDeployed parallax triggers\n  https://parallax.example-sub.workers.dev\n');
      return { status: 1, out: '', err: 'unexpected ' + a };
    },
  };
  return { io, calls, logs, puts, sql, raws, seq };
}

export async function run(t) {
  const Dp = await import(pathToFileURL(path.join(t.root, 'tools/deploy-server.mjs')).href);
  const tpl = fs.readFileSync(path.join(t.root, 'server/wrangler.template.toml'), 'utf8');
  const wf = fs.readFileSync(path.join(t.root, '.github/workflows/server.yml'), 'utf8');

  t.section('the template and the generated config');
  t.ok(!Dp.devSwitches(tpl), 'the template sets neither DEV nor DEV_LOGIN');
  t.ok(!/^\s*(ID_HASH_KEY|DISCORD_CLIENT_SECRET)\s*=/m.test(tpl), 'the template holds no secret');
  for (const line of ['name = "parallax"', 'binding = "DB"', 'database_name = "parallax"', 'send_metrics = false', 'logpush = false', 'workers_dev = true']) {
    t.ok(tpl.includes(line), 'the template has ' + line);
  }
  t.ok(/\[observability\]\s*\nenabled = false/.test(tpl), 'Workers Logs off');
  const id = '12345678-90ab-4cde-8f01-234567890abc', out = Dp.render(tpl, id, '123456789012345678');
  t.ok(out.includes('database_id = "' + id + '"') && out.includes('DISCORD_CLIENT_ID = "123456789012345678"') && !/__[A-Z_]+__/.test(out), 'render fills the placeholders');
  const ep = JSON.parse(Dp.dailyEpochs());
  t.eq(ep, t.PX.engine.config.daily2.epochs.filter((e) => typeof e.from === 'string').map((e) => ({ n: e.n, from: e.from })), 'DAILY_EPOCHS: the epochs with a start day, from the app\'s engine');
  t.ok(ep.length >= 3 && out.includes("DAILY_EPOCHS = '" + JSON.stringify(ep) + "'"), 'written into the config as a literal string');
  const bounds = Dp.engineBounds();
  const E = t.PX.engine, expect = {};
  for (const d of t.PX.ex.list('train')) for (const a of d.abilities || []) if (a !== 'VB') expect[a] = Math.max(expect[a] || 0, E.elite.topLevel(d));
  t.eq(bounds.tops, expect, 'BOUNDS from the engine: each ability at the highest top of the exercises that train it, elite levels included');
  t.ok(bounds.tops.Vz > 100 && bounds.tops.SR > 100 && bounds.tops.MV === 100 && !('VB' in bounds.tops), 'elite levels raise Vz and SR past 100 (Form 148, Rotate 140, Spin 129 in 1.4); never the verbal control');
  t.ok(bounds.atlas > 100 && bounds.achievements.includes('summit') && bounds.dailyFrom === '2026-11-01' && bounds.goalFrom === '2026-10-26', 'the Atlas\'s cells, the achievement ids, Daily #1 and its week');
  t.ok(out.includes("BOUNDS = '" + JSON.stringify(bounds) + "'"), 'written into the config too');
  t.throws(() => Dp.render(tpl, id, '123456789012345678', '[]'), 'epochs', 'a config without epochs is refused');
  t.throws(() => Dp.render(tpl, id, '123456789012345678', undefined, '{}'), 'bounds', 'a config without bounds is refused');
  t.throws(() => Dp.render(tpl + '\nDEV = "1"\n', id, '123456789012345678'), 'refused', 'a config with DEV is refused');
  t.throws(() => Dp.render(tpl.replace('[vars]', '[vars]\nDEV_LOGIN = "1"'), id, '123456789012345678'), 'refused', 'a config with DEV_LOGIN is refused');
  t.throws(() => Dp.render(tpl, 'not-an-id', '123456789012345678'), 'does not look like an id', 'a database id must look like one');
  t.throws(() => Dp.render(tpl, id, 'abc'), 'DISCORD_CLIENT_ID', 'the client id is the application\'s number');
  t.ok(/server\/wrangler\.generated\.toml/.test(fs.readFileSync(path.join(t.root, '.gitignore'), 'utf8')), 'the generated config is git-ignored');

  t.section('the output filter');
  const mail = 'someone' + '@' + 'example.invalid';
  t.eq(Dp.clean('logged in as ' + mail), 'logged in as <email>', 'email addresses are blanked');
  t.eq(Dp.clean('account 0123456789abcdef0123456789abcdef'), 'account <id>', 'account ids (32 hex) are blanked');
  t.eq(Dp.clean('database 12345678-90ab-4cde-8f01-234567890abc'), 'database <id>', 'database ids are blanked');
  t.eq(Dp.clean('token ' + 'Zq_'.repeat(15)), 'token <token>', 'long tokens are blanked');
  t.eq(Dp.clean('https://parallax.example-sub.workers.dev/v1/health'), 'https://parallax.example-sub.workers.dev/v1/health', 'the Worker\'s address stays');

  t.section('the key: never replaced by a failed list (H2)');
  const gen = path.join(t.root, 'server/wrangler.generated.toml'), hadGen = fs.existsSync(gen), keepGen = hadGen ? fs.readFileSync(gen) : null;
  try {
    for (const [what, opts] of [['a failed list', { list: 'fail' }], ['an unreadable list', { list: 'junk' }]]) {
      const f = fakeIo(opts);
      await t.rejects(() => Dp.deploy(f.io), 'stops before any secret is set', what + ': the deploy stops');
      t.eq([Object.keys(f.puts), f.calls.some((c) => c.startsWith('deploy'))], [[], false], what + ': no secret set, nothing deployed');
    }
    const first = fakeIo({ secrets: [], players: 0 });
    t.eq(await Dp.deploy(first.io), 0, 'the first deploy (no key, no accounts) passes');
    t.eq(Object.keys(first.puts).sort(), ['DISCORD_CLIENT_SECRET', 'ID_HASH_KEY'], 'it sets the client secret and makes the key');
    t.ok(/^[A-Za-z0-9_-]{43}$/.test(first.puts.ID_HASH_KEY), 'a key of 32 random bytes, sent on stdin');
    const fp = first.sql.find((q) => /INSERT OR REPLACE INTO meta/.test(q));
    t.ok(!!fp && fp.includes(crypto.createHmac('sha256', first.puts.ID_HASH_KEY).update('parallax:key-check').digest('hex')), 'and keeps its fingerprint in D1 (as the Worker computes it)');
    t.ok(!first.logs.join('\n').includes(first.puts.ID_HASH_KEY) && !first.logs.join('\n').includes('discord-secret-for-tests'), 'no secret in the log');
    const again = fakeIo({ secrets: ['DISCORD_CLIENT_SECRET', 'ID_HASH_KEY'] });
    t.eq(await Dp.deploy(again.io), 0, 'a later deploy passes');
    t.ok(!('ID_HASH_KEY' in again.puts) && !again.sql.some((q) => /players|meta/.test(q)), 'and keeps the key (no count, no new fingerprint)');
    const lost = fakeIo({ secrets: ['DISCORD_CLIENT_SECRET'], players: 7 });
    await t.rejects(() => Dp.deploy(lost.io), 'holds 7 accounts', 'a missing key with accounts in the database: refused');
    t.eq(Object.keys(lost.puts), [], 'and nothing is set');
    const nocount = fakeIo({ secrets: [], count: 'fail' });
    await t.rejects(() => Dp.deploy(nocount.io), 'failed', 'a players count that fails stops it too');
    t.eq(Object.keys(nocount.puts), [], 'before any secret');
    const devs = fakeIo({ secrets: ['ID_HASH_KEY', 'DEV_LOGIN'] });
    await t.rejects(() => Dp.deploy(devs.io), 'DEV or DEV_LOGIN', 'a DEV secret on the Worker is refused');
    t.eq(Object.keys(devs.puts), [], 'before any secret is set');
    const wrong = fakeIo({ secrets: ['DISCORD_CLIENT_SECRET', 'ID_HASH_KEY'], health: 'key' });
    t.eq(await Dp.deploy(wrong.io), 1, 'a Worker whose key does not match its fingerprint fails the deploy');
    t.ok(wrong.logs.some((l) => /not the key its accounts were made with/.test(l)), 'and says why');
  } finally {
    if (hadGen) fs.writeFileSync(gen, keepGen); else if (fs.existsSync(gen)) fs.unlinkSync(gen);
  }

  t.section('the admin flag, by uid (L3)');
  const row = { id: 'abcdefghjkmn', uid: 'ab12'.repeat(16), created: Date.UTC(2026, 11, 17, 9), admin: 0 };
  const ad = fakeIo({ rows: [row] });
  t.eq(Dp.setAdmin(ad.io, ['--admin', 'Mira', '--local', 'state-dir', '--config', 'cfg.toml']), 0, 'set by nickname');
  t.ok(/WHERE nick_key = 'mira'/.test(ad.sql[0]) && /WHERE uid = 'ab12/.test(ad.sql[1]) && /AND id = 'abcdefghjkmn'/.test(ad.sql[1]), 'found once by the folded nickname, then set by uid and id');
  t.eq(ad.logs, ['Player abcdefghjkmn, account made on 2026-12-17 (UTC), uid starting ab12ab12.', 'Set the admin flag of player abcdefghjkmn.'], 'the log shows the id, the day and the uid\'s start, never the nickname');
  const byId = fakeIo({ rows: [row] });
  Dp.setAdmin(byId.io, ['--admin', 'abcdefghjkmn', '--remove', '--local', 'd', '--config', 'c']);
  t.ok(/WHERE id = 'abcdefghjkmn'/.test(byId.sql[0]) && /SET admin = 0/.test(byId.sql[1]) && /Removed/.test(byId.logs[1]), 'or by player id; --remove clears it');
  const none = fakeIo({ rows: [] });
  t.eq(Dp.setAdmin(none.io, ['--admin', 'Nobody', '--local', 'd', '--config', 'c']), 1, 'no such player: exit 1, nothing set');
  t.ok(none.sql.length === 1 && !/Nobody/.test(none.logs.join('')), 'only the lookup ran, and the log does not repeat the name');
  t.throws(() => Dp.setAdmin(fakeIo().io, ['--admin', "x'; DROP TABLE players; --"]), 'needs a nickname', 'anything that is no nickname or id is refused before SQL');

  t.section('the admin job reads its input from the event file, masked (L3)');
  const evIo = (inputs, env = {}) => fakeIo({ rows: [row], env: { GITHUB_EVENT_PATH: 'event.json', GITHUB_ACTIONS: 'true', ...env }, files: { 'event.json': JSON.stringify({ inputs }) } });
  const ev = evIo({ task: 'admin', player: ' M1ra ' });
  t.eq(Dp.adminFromEvent(ev.io, ['--admin-event', '--local', 'state-dir', '--config', 'cfg.toml']), 0, 'admin: set from the event file');
  t.eq([ev.raws, ev.seq.slice(0, 2)], [['::add-mask::M1ra', '::add-mask::mira'], ['raw', 'raw']], 'the name is masked, as typed and folded, before anything else');
  t.ok(/WHERE nick_key = 'mira'/.test(ev.sql[0]) && /SET admin = 1/.test(ev.sql[1]), 'found by its folded form, then set by uid');
  t.ok(ev.logs.length === 2 && !ev.logs.some((l) => /m[1il]ra/i.test(l)), 'no log line holds the name');
  const un = evIo({ task: 'unadmin', player: 'abcdefghjkmn' });
  Dp.adminFromEvent(un.io, ['--admin-event', '--local', 'd', '--config', 'c']);
  t.ok(/WHERE id = 'abcdefghjkmn'/.test(un.sql[0]) && /SET admin = 0/.test(un.sql[1]) && un.raws[0] === '::add-mask::abcdefghjkmn', 'unadmin clears it (by id here, masked too)');
  const quiet = evIo({ task: 'admin', player: 'Mira' }, { GITHUB_ACTIONS: '' });
  Dp.adminFromEvent(quiet.io, ['--admin-event', '--local', 'd', '--config', 'c']);
  t.eq(quiet.raws, [], 'off GitHub\'s runners nothing is masked');
  t.throws(() => Dp.adminFromEvent(fakeIo().io, ['--admin-event']), 'event file', 'without the event file: refused');
  t.throws(() => Dp.adminFromEvent(evIo({ task: 'deploy', player: 'Mira' }).io, ['--admin-event']), 'admin and unadmin', 'only for the admin tasks');
  const short = evIo({ task: 'admin', player: 'x' });
  t.throws(() => Dp.adminFromEvent(short.io, ['--admin-event']), 'needs a nickname', 'a value that is no nickname is refused before SQL');
  t.eq([short.raws, short.sql], [[], []], 'and is not masked (a one-letter mask would blank the log)');

  t.section('without the secrets');
  const env = { ...process.env, CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: '', DISCORD_CLIENT_ID: '', DISCORD_CLIENT_SECRET: '' };
  const r = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs')], { encoding: 'utf8', env });
  t.ok(r.status === 0 && /not set/.test(r.stdout), 'the deploy says what is missing and passes');
  const had = fs.existsSync(gen);
  const c = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs'), '--config-only'], { encoding: 'utf8', env });
  t.ok(c.status === 0 && fs.existsSync(gen) === had, '--config-only passes and writes nothing');
  const a = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs'), '--admin', 'x'], { encoding: 'utf8', env });
  t.ok(a.status === 1 && /needs a nickname/.test(a.stderr), '--admin checks the name first');
  const evDir = fs.mkdtempSync(path.join(os.tmpdir(), 'px-event-')), evFile = path.join(evDir, 'event.json');
  fs.writeFileSync(evFile, JSON.stringify({ inputs: { task: 'admin', player: 'Sam5' } }));
  const e = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs'), '--admin-event'], { encoding: 'utf8', env: { ...env, GITHUB_ACTIONS: 'true', GITHUB_EVENT_PATH: evFile } });
  fs.rmSync(evDir, { recursive: true, force: true });
  t.eq([e.status, e.stdout.split('\n').filter(Boolean)], [0, ['::add-mask::Sam5', '::add-mask::sams', 'CLOUDFLARE_API_TOKEN is not set: nothing to do.']], '--admin-event from the command line: the masks first, then the note');

  t.section('the workflow');
  t.ok(/push:\s*\n\s*branches: \[build, main\]\s*\n\s*paths:\s*\n\s*- 'server\/\*\*'\s*\n\s*- 'tools\/deploy-server\.mjs'\s*\n\s*- 'js\/engine\/daily\.js'/.test(wf),
    'deploys on pushes to build or main that touch server/, the deploy script or the Daily\'s epochs');
  t.ok(/schedule:\s*\n\s*- cron: '23 \* \* \* \*'/.test(wf) && /node tools\/online-verify\.mjs/.test(wf), 'the verify job runs every hour (L8)');
  t.ok(/run: node tools\/deploy-server\.mjs\n/.test(wf), 'the deploy step runs the script');
  // the text of every run: (one line, or a block indented under it)
  const lines = wf.split('\n'), scripts = [];
  lines.forEach((l, i) => {
    const m = /^(\s*)(?:- )?run:\s*(.*)$/.exec(l);
    if (!m) return;
    if (m[2] !== '|') { scripts.push(m[2]); return; }
    for (let j = i + 1; j < lines.length && (lines[j].trim() === '' || lines[j].search(/\S/) > m[1].length); j++) scripts.push(lines[j]);
  });
  t.ok(scripts.length >= 8, 'the run scripts are found (' + scripts.length + ' lines)');
  t.ok(scripts.every((l) => !l.includes('${{')), 'no run script interpolates an expression (inputs reach scripts through env only)');
  const jobsPart = wf.slice(wf.indexOf('\njobs:'));
  t.ok(!/inputs\.player/.test(jobsPart) && !/PLAYER/.test(jobsPart), 'the admin input is in no job: no env, command or condition holds it (L3)');
  t.ok(/run: node tools\/deploy-server\.mjs --admin-event\n/.test(wf), 'the admin step runs the script, which reads the event file');
  t.ok(/permissions:\s*\n\s*contents: read/.test(wf), 'the workflow may only read the repository');
  // steps: split each job's steps and look at where secrets appear (L4)
  const steps = wf.split(/\n\s{6}- /).slice(1);
  const top = wf.slice(0, wf.indexOf('\njobs:'));
  const SECRET = /\$\{\{\s*secrets\./;
  t.ok(!SECRET.test(top), 'no secret in the workflow-wide env');
  t.ok(steps.filter((s) => SECRET.test(s)).length >= 6 && steps.filter((s) => SECRET.test(s)).every((s) => !/^uses:/.test(s) && !/npm ci/.test(s)), 'secrets only in steps that run our own scripts: never an action\'s step or the install');
  const uses = [...wf.matchAll(/uses: ([^\s#]+)/g)].map((m) => m[1]);
  t.ok(uses.length >= 6 && uses.every((u) => /^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/.test(u)), 'every action pinned by its commit: ' + [...new Set(uses)].join(', '));
}
