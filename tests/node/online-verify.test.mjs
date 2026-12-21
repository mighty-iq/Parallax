/* Parallax Online (1.4 part A): the verify job (tools/online-verify.mjs) with the app's own engine. Fixtures made by
   simulated players (never real data): honest Daily, Climb and challenge results are ok on every date and week tried;
   tampered copies (points or height raised, answers changed, another epoch, a foreign seed, items out of order, the
   device's `cannot` list dropped or chosen, another attempt's answers, too many skips, a challenge code of another
   version, a wrong check letter, a spec that is not its code's) are flagged or old-version (RV-online-1.4 M2, M3). The
   challenge code is read exactly as js/ui/share.js reads it (both loaded here). The SQL it writes runs on the real
   schema (node:sqlite): statuses change, flagged results leave the boards, the kept sums agree with a rebuild,
   inactive accounts go, most improved is written. The log holds counts, never ids (L6). The CLI's --make-fixtures and
   --fixtures modes give the same decisions. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createContext, wrapSource } from './run.mjs';
import { freshDb, loadSqlite, keptSumsDiffer } from './online-lib.mjs';

const DAY = 86400000;

// js/ui/share.js in a context of its own (it needs only PX.ui.h and window.document at load)
function shareOf(t) {
  const c = createContext();
  c.window.document = {};
  c.PX.ui = c.PX.ui || {};
  c.PX.ui.h = () => null;
  c.run(wrapSource(fs.readFileSync(path.join(t.root, 'js/ui/share.js'), 'utf8')));
  return { PX: c.PX, share: c.PX.ui.share.challenge };
}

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
  t.ok(rep.decisions.filter((d) => d.status !== 'ok').every((d) => typeof d.reason === 'string' && d.reason.length > 3), 'every flag and old-version says why');
  t.eq(rep.inactive, ['p00000000099'], 'only the account unseen for more than 24 months is deleted');
  t.ok(f.rows.some((r) => r.kind === 'daily') && f.rows.some((r) => r.kind === 'climb') && f.rows.some((r) => r.kind === 'challenge'), 'both kinds (and challenges) are in the fixtures');
  const resc = Object.fromEntries(rep.decisions.filter((d) => d.rescore).map((d) => [d.id, d.rescore]));
  t.eq(resc, { c00000000003: { score: 19, misses: 1 }, c00000000012: { score: 8, misses: 2 } },
    'skips the engine cannot tell apart count as misses on the board: one skip, one miss; three skips end the run at the second (M3)');
  t.ok(rep.decisions.filter((d) => d.rescore).every((d) => d.status === 'ok' && /skipped by the device counts? as (a miss|misses) on the board/.test(d.reason)), 'such a run stays ok, with a note saying why');
  const line = V.summary(rep);
  t.ok(/\d+ results re-scored: \d+ ok \(2 with device skips counted as misses\), \d+ flagged \(.*cannot \d.*\), \d+ old-version/.test(line), 'the log line counts statuses and reasons: ' + line);
  t.ok(!f.rows.some((r) => line.includes(r.id) || line.includes(r.pid)), 'and names no result or player (ids are public on boards: L6)');

  t.section('challenge codes read exactly as js/ui/share.js reads them (M2)');
  const S = shareOf(t);
  const ids = ['rotate', 'spin', 'fold', 'nets', 'views', 'orient', 'knots', 'centralpoint', 'glimpse', 'routes', 'openings', 'form'];
  let same = 0, diff = [];
  const sameDecode = (text) => {
    const a = S.share.decode(text), b = V.decodeChallenge(PX, text);
    const pick = (x) => (x.ok ? { ok: true, code: x.code, exId: x.exId, params: x.params, seed: x.seed, n: x.n } : { ok: false });
    if (JSON.stringify(pick(a)) === JSON.stringify(pick(b))) same += 1; else diff.push(text);
  };
  for (let i = 0; i < 240; i++) {
    const def = PX.ex.get(ids[i % ids.length]);
    if (!def) continue;
    const pool = PX.engine.model.pool(def), params = pool[(i * 7919) % pool.length].params;
    const ch = { exId: def.id, params, seed: (i * 2654435761) >>> 0, n: 4 + (i % 17) };
    const mine = V.encodeChallenge(PX, ch), theirs = S.share.encode(ch);
    if (mine !== theirs) diff.push('encode ' + mine + ' vs ' + theirs);
    sameDecode(mine);
    sameDecode(mine.toLowerCase());
    sameDecode('Here is my code: ' + mine.replace(/0/g, 'O').replace(/1/g, 'I') + ' good luck');
    sameDecode(mine.slice(0, -1) + (mine.endsWith('A') ? 'B' : 'A'));
    sameDecode(mine.replace(/^PXC-(\d\d)/, 'PXC-$1V9'));
  }
  for (const junk of ['', 'PXC-02', 'PXC-99-1-2-8X', 'pxc - 02 - 3m - 9f2k7qa - 8t', null, 42]) sameDecode(junk);
  t.eq(diff.slice(0, 3), [], 'encode and decode agree with share.js on ' + same + ' codes (canonical, lower case, O/I read as 0/1, a typo, another version, junk)');
  // v1.4 (def.excludes): settings an exercise never deals are refused by both, and their results end as those of any code
  // the app cannot read: flagged ('code: settings')
  let refused = 0, n = 0;
  for (const id of ['rotate', 'spin']) {
    const def = PX.ex.get(id), out = PX.engine.model.pool(def).filter((c) => PX.ex.excluded(def, c.params));
    for (let i = 0; i < out.length; i += 7) {
      const code = V.encodeChallenge(PX, { exId: id, params: out[i].params, seed: 1000 + i, n: 8 }), a = S.share.decode(code), b = V.decodeChallenge(PX, code);
      n++;
      if (a.ok === false && /no longer deals/.test(a.error) && b.ok === false && b.why === 'settings') refused++;
    }
  }
  t.eq([refused, n > 20], [n, true], `settings Rotate and Spin never deal: refused by the app and by the verifier (${n} codes)`);
  const gone = rep.decisions.find((d) => d.id === 'g00000000007');
  t.eq([gone && gone.status, gone && gone.reason], ['flagged', 'code: settings'], 'a result on such a code: flagged, as for a code with a wrong check letter');
  const vbody = V.encodeChallenge(PX, { exId: 'spin', params: PX.engine.model.pool(PX.ex.get('spin'))[2].params, seed: 77, n: 6 }).slice(0, -1).replace(/^PXC-(\d\d)/, 'PXC-$1V9');
  const vr = V.decodeChallenge(PX, vbody + '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.charAt(PX.rng.hash('px-challenge-check', vbody) % 32));
  t.eq(S.share.decode(vbody + '0123456789ABCDEFGHJKMNPQRSTVWXYZ'.charAt(PX.rng.hash('px-challenge-check', vbody) % 32)).ok, false, 'share.js refuses it too (its items would differ)');
  t.eq([vr.ok, vr.why, vr.exId], [false, 'version', 'spin'], 'another version is named as such (old-version, not ok)');

  t.section('the Climb: what a device cannot show (M3)');
  const gl = V.webglIds();
  t.ok(['rotate', 'slice', 'views', 'track', 'homing', 'reckon', 'openings', 'viewmatch'].every((id) => gl.has(id)) && !gl.has('spin') && !gl.has('fold'), 'the views that need WebGL are found: ' + [...gl].join(', '));
  const pools = PX.engine.config.daily2.epochs.map((e) => e.from).filter(Boolean).map((from) => V.climbCannot(PX, PX.engine.streak.weekKey(from)).join(','));
  t.eq([...new Set(pools)], ['rotate,slice,views'], 'every Daily epoch\'s pool: rotate, slice and views are the 3D ones');
  let bad = [];
  for (const week of ['2026-12-14', '2026-12-21']) {
    for (const att of ['A', 'B', 'C']) {
      const r = V.simulateClimb(PX, week, att, 0.85, 'gl' + week + att, { cannot: V.climbCannot(PX, week) });
      const v = V.verifyClimb(PX, { ...r, detail: JSON.stringify(r.detail) });
      if (v.status !== 'ok') bad.push(week + att + ': ' + v.reason);
      const one = { ...r, detail: JSON.stringify({ ...r.detail, cannot: ['rotate'] }) };
      if (V.verifyClimb(PX, one).status !== 'flagged') bad.push(week + att + ': a chosen cannot list passed');
    }
  }
  t.eq(bad, [], 'a device without WebGL climbs ok on every attempt; a cannot list it did not make is flagged');

  t.section('the Climb: skips as the app\'s engine makes them (M3)');
  {
    // A rung is skipped after its item is voided twice for a technical reason (js/engine/climb.js voidHook). Only a
    // fallback item (or one that cannot be built) is voided on every device, and only that the replay can tell.
    const week = PX.engine.streak.weekKey('2026-12-17');
    const run7 = V.simulateClimb(PX, week, 'B', 1, 'skip7', { skip: [7] }), row7 = { ...run7, detail: JSON.stringify(run7.detail) };
    const it = PX.engine.climb.item(week, 'B', 7, 0, null), def = PX.ex.get(it.exId);
    // a stand-in engine whose generator builds rung 7's item by the exercise's last resort (a fallback item)
    const realRng = PX.rng, tagged = Object.assign((s) => { const r = realRng(s); r.seedTag = s; return r; }, realRng);
    const patched = { ...def, generate: (rng, params) => { const x = def.generate(rng, params); return x && rng.seedTag === (it.seed >>> 0) ? { ...x, fallback: true } : x; } };
    const PXf = { ...PX, rng: tagged, ex: { ...PX.ex, get: (id) => (id === def.id ? patched : PX.ex.get(id)) } };
    t.ok(V.fallbackAt(PXf, week, 'B', 7, 0, null) && !V.fallbackAt(PX, week, 'B', 7, 0, null), 'the stand-in builds rung 7\'s item as a fallback; the real engine builds it whole');
    const vf = V.verifyClimb(PXf, row7), vd = V.verifyClimb(PX, row7);
    t.eq([vf.status, vf.reason, vf.rescore], ['ok', null, undefined], 'a skip where the item is a fallback (skipped on every device): ok as posted, height ' + run7.score);
    t.eq([vd.status, vd.rescore, vd.reason], ['ok', { score: run7.score, misses: 1 }, 'skips: 1 rung skipped by the device counts as a miss on the board (misses 0 to 1)'], 'the same skip where the item builds: the device\'s own, a miss on the board (height kept, misses 0 to 1)');
    const two = V.simulateClimb(PX, week, 'B', 1, 'skip2', { skip: [3, 4] });
    t.eq(V.verifyClimb(PX, { ...two, detail: JSON.stringify(two.detail) }).rescore, { score: 2, misses: 2 }, 'two such skips end the run at the second (the spare is one miss)');
    const late = V.simulateClimb(PX, week, 'C', 1, 'late', { skip: [20] });
    t.eq(V.verifyClimb(PX, { ...late, detail: JSON.stringify(late.detail) }).rescore, { score: 19, misses: 1 }, 'a skip on the last rung: the height stays, one miss more');
    let bad = [];
    for (const wk of ['2026-12-14', '2026-12-21']) {
      for (const att of ['A', 'B', 'C']) {
        for (const p of [0.6, 0.9]) {
          const rng = PX.rng(PX.rng.hash('m3', wk, att, p)), skips = [1 + Math.floor(rng.next() * 19)];
          if (rng.next() < 0.5) skips.push(Math.min(20, skips[0] + 1 + Math.floor(rng.next() * 5)));
          const r = V.simulateClimb(PX, wk, att, p, 'm3' + p, { skip: skips }), v = V.verifyClimb(PX, { ...r, detail: JSON.stringify(r.detail) });
          if (v.status !== 'ok') { bad.push(wk + att + p + ': ' + v.reason); continue; }
          if (v.rescore && !(v.rescore.score <= r.score && v.rescore.misses >= r.misses && v.rescore.misses <= 2)) bad.push(wk + att + p + ': ' + JSON.stringify([r.score, r.misses, v.rescore]));
        }
      }
    }
    t.eq(bad, [], 'on 12 runs with one or two device skips: always ok, never a higher height or fewer misses than posted');
  }

  t.section('honest players on many dates and weeks');
  bad = [];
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
  const calls = V.packGroups(rep.groups);
  const starts = new Set(calls.map((c) => c[0]));
  t.ok(calls.every((c) => c.length <= 40 && c.join('; ').length <= 60000) && rep.groups.every((g) => g.length === 1 || calls.some((c) => c.join('\n').includes(g.join('\n')))) &&
    calls.flat().length === rep.sql.length && rep.groups.filter((g) => g.length > 1).every((g) => !starts.has(g[1])), 'written in calls of at most 40 statements and 60,000 characters, never splitting a group (a board row with its histogram, a player\'s week with its sums)');
  if (await loadSqlite()) {
    const DBm = await import(pathToFileURL(path.join(t.root, 'server/src/db.js')).href);
    for (const resync of [false, true]) {
      const db = await freshDb();
      const ins = db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, extra, detail, status, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, '{}', ?8, 'new', ?9)");
      const pids = [...new Set(f.rows.map((r) => r.pid).concat(f.players.map((p) => p.id)))];
      pids.forEach((pid, i) => db.raw.prepare('INSERT INTO players (id, uid, nickname, nick_key, created, seen) VALUES (?1, ?2, ?3, ?4, 0, ?5)')
        .run(pid, 'uid' + i, 'Player' + i, 'player' + i, (f.players.find((p) => p.id === pid) || { seen: f.now }).seen));
      f.rows.forEach((r, i) => ins.run(r.id, r.pid, r.kind, r.key, r.attempt, r.score, r.misses, r.detail, f.now - 1000 * i));
      db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, detail, at) VALUES ('x00000000001', 'p00000000099', 'daily', '2024-01-01', '', 3, 0, '{}', 0)").run();
      await db.batch(DBm.rebuildStatements(db)); // the boards and sums as the Worker kept them before the run
      t.eq(keptSumsDiffer(db), [], 'the start is consistent');
      const run1 = V.verifyAll(PX, f.rows, f.players, f.now, { resync });
      for (const s of run1.sql) db.raw.exec(s);
      const st = Object.fromEntries(db.raw.prepare('SELECT id, status FROM results').all().map((r) => [r.id, r.status]));
      t.eq(f.rows.filter((r) => st[r.id] !== r.expect).map((r) => r.id), [], 'every result has the status the verify gave it' + (resync ? ' (with the resync)' : ''));
      const flaggedIn = db.raw.prepare("SELECT COUNT(*) AS n FROM entries e JOIN results r ON r.id = e.rid WHERE r.status IN ('flagged', 'old-version')").get().n;
      t.eq(flaggedIn, 0, 'no flagged or old-version result is left on a board');
      t.eq(keptSumsDiffer(db), [], 'the histograms and weekly totals agree with a rebuild' + (resync ? ' (resync)' : ' (kept step by step)'));
      const c12 = db.raw.prepare("SELECT score, misses, json_extract(extra, '$.misses') AS em, status, reason FROM results WHERE id = 'c00000000012'").get();
      const e12 = db.raw.prepare("SELECT score, misses FROM entries WHERE rid = 'c00000000012'").get();
      t.eq([c12.score, c12.misses, c12.em, c12.status, e12 && e12.score, e12 && e12.misses], [8, 2, 2, 'ok', 8, 2],
        'the run with device skips is kept at its board height and misses, on its board too (M3)' + (resync ? ' (resync)' : ''));
      t.ok(/height 17 to 8, misses 0 to 2/.test(c12.reason || ''), 'its note says what was posted and what counts');
      t.ok(db.raw.prepare('SELECT SUM(vplays) AS n FROM tally').get().n > 0, 'ok Dailies count as verified for most improved');
      t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM players WHERE id = 'p00000000099'").get().n + db.raw.prepare("SELECT COUNT(*) AS n FROM results WHERE pid = 'p00000000099'").get().n, 0,
        'the inactive account and its results are gone');
      t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM players WHERE id = 'p00000000002'").get().n, 1, 'an account seen 700 days ago stays');
      const r = V.improvedRange(f.now), tallies = db.raw.prepare(V.inline(DBm.IMPROVED_SQL, [r.from, r.week])).all();
      const imp = V.improvedSql(tallies, f.now);
      db.raw.exec(imp.sql);
      const kept = JSON.parse(db.raw.prepare("SELECT data FROM cache WHERE key = 'improved'").get().data);
      t.eq([kept.rule, kept.week, kept.windowDays], ['daily-points-2w', r.week, 28], 'most improved is written as the copy the Worker serves');
      if (!resync) {
        db.raw.prepare("INSERT INTO results (id, pid, kind, key, attempt, score, misses, detail, at) VALUES ('g00000000077', 'p00000000001', 'challenge', 'oldchallenge', '', 1, 0, '{}', ?1)").run(f.now - 50 * DAY);
        for (const s of V.plan([], [], f.now)) db.raw.exec(s);
        t.eq(db.raw.prepare("SELECT COUNT(*) AS n FROM results WHERE kind = 'challenge'").get().n, f.rows.filter((x) => x.kind === 'challenge').length, 'challenge results older than 44 days are removed, newer ones stay');
      }
    }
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
