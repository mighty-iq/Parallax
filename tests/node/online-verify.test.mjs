/* Parallax Online (1.4 part A): the verify job (tools/online-verify.mjs) with the app's own engine. Fixtures made by
   simulated players (never real data): honest Daily, Climb and challenge results are ok on every date and week tried;
   tampered copies (points or height raised, answers changed, another epoch, a foreign seed, items out of order, the
   device's `cannot` list dropped, another attempt's answers, too many skips) are flagged. The SQL it writes runs on
   the real schema (node:sqlite): statuses change, flagged results leave the boards, inactive accounts go. The CLI's
   --make-fixtures and --fixtures modes give the same decisions. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { freshDb, loadSqlite } from './online-lib.mjs';

const DAY = 86400000;

export async function run(t) {
  const V = await import(pathToFileURL(path.join(t.root, 'tools/online-verify.mjs')).href);
  const PX = t.PX;

  t.section('the fixture set');
  const f = V.makeFixtures(PX);
  const rep = V.verifyAll(PX, f.rows, f.players, f.now);
  for (const d of rep.decisions) {
    const row = f.rows.find((r) => r.id === d.id);
    t.eq(d.status, row.expect, row.why + (d.reason ? ' (' + d.reason + ')' : ''));
  }
  t.ok(rep.decisions.filter((d) => d.status === 'flagged').every((d) => typeof d.reason === 'string' && d.reason.length > 3), 'every flag says why');
  t.eq(rep.inactive, ['p00000000099'], 'only the account unseen for more than 24 months is deleted');
  t.ok(f.rows.some((r) => r.kind === 'daily') && f.rows.some((r) => r.kind === 'climb') && f.rows.some((r) => r.kind === 'challenge'), 'both kinds (and challenges) are in the fixtures');

  t.section('honest players on many dates and weeks');
  let bad = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(Date.parse('2026-12-16T00:00:00Z') + i * DAY).toISOString().slice(0, 10);
    for (const p of [0.25, 0.6, 0.95]) {
      const r = V.simulateDaily(PX, day, p, 'h' + p);
      const v = V.verifyDaily(PX, { ...r, detail: JSON.stringify(r.detail) });
      if (v.status !== 'ok') bad.push(day + ' p' + p + ': ' + v.reason);
      // one answer changed from right to wrong (the score kept): caught
      const t2 = JSON.parse(JSON.stringify(r.detail)), at = t2.items.findIndex((x, k) => V.verifyDaily(PX, { ...r, detail: JSON.stringify({ ...t2, items: t2.items.filter((y, j) => j !== k) }) }).status === 'flagged');
      if (r.score > 0 && at >= 0) {
        const it = PX.engine.daily.items(day).find((x) => x.seed === t2.items[at].s), def = PX.ex.get(it.exId);
        const item = def.generate(PX.rng(it.seed), it.params);
        t2.items[at].r = V.responseFor(def, item, false);
        const v2 = V.verifyDaily(PX, { ...r, detail: JSON.stringify(t2) });
        if (v2.status !== 'flagged') bad.push(day + ' p' + p + ': a changed answer was not caught');
      }
    }
  }
  t.eq(bad, [], 'Daily: 21 honest attempts ok, and a right answer turned wrong is caught');
  bad = [];
  for (const week of ['2026-12-14', '2026-12-21', '2026-12-28']) {
    for (const att of ['A', 'B', 'C']) {
      const r = V.simulateClimb(PX, week, att, 0.8, 'w' + week);
      const v = V.verifyClimb(PX, { ...r, detail: JSON.stringify(r.detail) });
      if (v.status !== 'ok') bad.push(week + att + ': ' + v.reason);
      const lie = { ...r, score: r.score + 1, detail: JSON.stringify(r.detail) };
      if (V.verifyClimb(PX, lie).status !== 'flagged') bad.push(week + att + ': a raised height was not caught');
    }
  }
  t.eq(bad, [], 'Climb: 9 honest runs ok over three weeks, and each with its height raised is caught');

  t.section('SQL for D1');
  t.eq(V.literal("it's"), "'it''s'", 'quotes are doubled');
  t.eq(V.inline('?1 ?10 ?2', [1, 'b', 3, 4, 5, 6, 7, 8, 9, 'ten']), "1 'ten' 'b'", '?10 is not ?1 followed by 0');
  t.throws(() => V.inline('?3', [1]), 'no value', 'a missing value is an error');
  t.throws(() => V.literal({}), 'cannot write', 'objects are never written');
  t.ok(rep.sql.every((s) => !/\?\d/.test(s)), 'every value is written in');
  if (await loadSqlite()) {
    const db = await freshDb();
    const ins = db.raw.prepare('INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, status, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)');
    const pids = [...new Set(f.rows.map((r) => r.pid).concat(f.players.map((p) => p.id)))];
    pids.forEach((pid, i) => db.raw.prepare('INSERT INTO players (id, uid, nickname, nick_key, created, seen) VALUES (?1, ?2, ?3, ?4, 0, ?5)')
      .run(pid, 'uid' + i, 'Player' + i, 'player' + i, (f.players.find((p) => p.id === pid) || { seen: f.now }).seen));
    f.rows.forEach((r, i) => ins.run(r.id, r.pid, r.kind, r.key, r.attempt, r.score, r.misses, '{}', r.detail, 'new', f.now - 1000 * i));
    db.raw.exec("INSERT INTO entries (kind, key, pid, rid, score, misses) SELECT kind, key, pid, id, score, misses FROM results WHERE kind <> 'challenge' AND attempt IN ('', 'A')");
    db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, detail, at) VALUES ('x00000000001', 'p00000000099', 'daily', '2024-01-01', '', 3, 0, '{}', 0)").run();
    for (const s of rep.sql) db.raw.exec(s);
    const st = Object.fromEntries(db.raw.prepare('SELECT id, status FROM results').all().map((r) => [r.id, r.status]));
    t.eq(f.rows.filter((r) => st[r.id] !== r.expect).map((r) => r.id), [], 'every result has the status the verify gave it');
    const flaggedIn = db.raw.prepare("SELECT COUNT(*) AS n FROM entries e JOIN results r ON r.id = e.rid WHERE r.status = 'flagged'").get().n;
    t.eq(flaggedIn, 0, 'no flagged result is left on a board');
    t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM players WHERE id = 'p00000000099'").get().n + db.raw.prepare("SELECT COUNT(*) AS n FROM results WHERE pid = 'p00000000099'").get().n, 0,
      'the inactive account and its results are gone');
    t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM players WHERE id = 'p00000000002'").get().n, 1, 'an account seen 700 days ago stays');
    db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, detail, at) VALUES ('g00000000077', 'p00000000001', 'challenge', 'oldchallenge', '', 1, 0, '{}', ?1)").run(f.now - 50 * DAY);
    for (const s of V.plan([], [], f.now)) db.raw.exec(s);
    t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM results WHERE kind = 'challenge'").get().n, 2, 'challenge results older than 44 days are removed, newer ones stay');
  }

  t.section('the command line');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'px-verify-'));
  try {
    const node = process.execPath, tool = path.join(t.root, 'tools/online-verify.mjs');
    const mk = spawnSync(node, [tool, '--make-fixtures', dir], { encoding: 'utf8' });
    t.eq(mk.status, 0, '--make-fixtures runs: ' + String(mk.stderr).slice(0, 200));
    const out = spawnSync(node, [tool, '--fixtures', dir], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    t.eq(out.status, 0, '--fixtures runs: ' + String(out.stderr).slice(0, 200));
    const cli = JSON.parse(out.stdout), rows = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));
    t.eq(cli.decisions.map((d) => d.status), rows.map((r) => r.expect), 'the CLI gives the expected decision for every fixture');
    t.eq(cli.inactive, ['p00000000099'], 'and the same deletion');
    const none = spawnSync(node, [tool], { encoding: 'utf8', env: { ...process.env, CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: '' } });
    t.ok(none.status === 0 && /not set/.test(none.stdout), 'without the Cloudflare secrets the job says so and passes');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
