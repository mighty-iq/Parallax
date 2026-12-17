/* Parallax Online (1.4 part A): the deploy script and the server workflow, without Cloudflare. The generated config
   fills the template and refuses the local-test switches DEV and DEV_LOGIN; the template holds no secret and keeps
   logs off; the output filter blanks email addresses, ids and tokens before anything reaches a public Actions log;
   without the secrets the script (and so the job) passes with a note; the workflow deploys on pushes to build or
   main that touch the server, runs the verify job on a schedule, and never writes an input straight into a script. */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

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
  t.throws(() => Dp.render(tpl, id, '123456789012345678', '[]'), 'epochs', 'a config without epochs is refused');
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

  t.section('without the secrets');
  const env = { ...process.env, CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: '', DISCORD_CLIENT_ID: '', DISCORD_CLIENT_SECRET: '' };
  const r = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs')], { encoding: 'utf8', env });
  t.ok(r.status === 0 && /not set/.test(r.stdout), 'the deploy says what is missing and passes');
  const gen = path.join(t.root, 'server/wrangler.generated.toml'), had = fs.existsSync(gen);
  const c = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs'), '--config-only'], { encoding: 'utf8', env });
  t.ok(c.status === 0 && fs.existsSync(gen) === had, '--config-only passes and writes nothing');
  const a = spawnSync(process.execPath, [path.join(t.root, 'tools/deploy-server.mjs'), '--admin', 'x'], { encoding: 'utf8', env });
  t.ok(a.status === 1 && /needs a nickname/.test(a.stderr), '--admin checks the nickname first');

  t.section('the workflow');
  t.ok(/push:\s*\n\s*branches: \[build, main\]\s*\n\s*paths:\s*\n\s*- 'server\/\*\*'\s*\n\s*- 'tools\/deploy-server\.mjs'\s*\n\s*- 'js\/engine\/daily\.js'/.test(wf),
    'deploys on pushes to build or main that touch server/, the deploy script or the Daily\'s epochs');
  t.ok(/schedule:\s*\n\s*- cron:/.test(wf) && /node tools\/online-verify\.mjs/.test(wf), 'the verify job runs on a schedule');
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
  t.ok(/NICKNAME: \$\{\{ inputs\.nickname \}\}/.test(wf), 'the nickname input goes through the environment');
  t.ok(/permissions:\s*\n\s*contents: read/.test(wf), 'the workflow may only read the repository');
}
