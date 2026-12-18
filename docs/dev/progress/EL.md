# EL: elite levels (1.4 part B) — progress

Scope: docs/dev/v1.4/ELITE.md; design: docs/research/v1.4/R-items.md §9.0–9.2, §9.6, §9.7.

## Log (UTC)
- 2026-12-17 22:43: started. Baseline before any change: `node tests/node/run.mjs rotate spin daily game mix plateau dims
  engine core layers-spin` → 2,414 checks, 15 files, all pass.
- 2026-12-17 (evening, before the server stop): committed 0762318 (engine: js/engine/elite.js, estimator, select,
  plateau, game.js Reach clamp), 5bc8314 (Rotate and Spin elite builders and validators, tips, views, Elite tag),
  a05df63 (screens: page switch, summary offer, "100 + n" displays, plateau ceiling card, one to three picks on five
  options). The same 15 files after the changes: all pass (dims-scoped needed the hook at order 88, not 95; the Rotate and
  Spin tip tests now accept triggers on the `elite` setting). The lead pushed the three commits.
- First elite item run: 3 shortcut cells over chance + 10 points, all Rotate pick-4 "picture moved" (the copies'
  pictures stay nearer the reference's at oblique 160–180°: 28.4 % against a bound of 26.7 %). The same cue reads 26–27 %
  on ordinary oblique 160–180° pick items (left as they are: no ordinary item may change). Fix for elite only: a
  role-blind balance rule (PIC_BAL 0.6 cube units); tried 0.4 (p95 22.6 ms, a fallback) and 0.5 (a fallback at e4).
- 2026-12-18 08:03 (resumed after the session server stopped ~8.5 h): `elite-items` → 103 checks pass (146 s); worst
  cells now within chance + 10 (Rotate 22.8 % vs 16.7 % at the most; Spin 20.6 % vs 16.7 %). Committed ec581ee (Rotate
  balance + tests/node/elite-items.test.mjs). NEXT: tests/node/elite.test.mjs (engine, dealing, simulation), run.mjs
  weights, tests/e2e/elite.py, DECISIONS, requests.md.
- 2026-12-18 08:35: tests/node/elite.test.mjs 108/0 (029d0b0; rec.elite moved to E.field/E.pooled like the other engine
  fields, engine.test's field list updated). Simulation: switch on, late blocks end at 113.8 (Rotate) and 108.0 (Spin),
  elite target items right 78.3 % vs target 78.8 % and 78.1 % vs 78.1 %; off, the same players get 94.5 % / 93.0 % of
  top items right against 85 % (the ceiling). Shard weight 150 s for elite-items: CI's four shards then expect 922 s
  and shards.test fails its 15-minute check (884 s before); .github/workflows is not mine: requests.md item 18.
- tests/e2e/elite.py 124/0 (page switch, displays, offer, plateau card, items at 360 × 640, 390 × 844, 1366 × 768).
  Fixes it found: the switch's status line was lost in the page's redraw (now carried over); the five-option items said
  "pick the two turned copies" (new kind 'pick:5' with its own goal 'pick5'). Adaptive Free play needs `run: '1'`.
  Screenshots looked at: 16-cube samediff clear at 360 × 640; five-option tiles 105–115 px on phones, figures small but
  readable (owner's phone check). DECISIONS appended; requests.md items 18–25.
- 2026-12-18 08:51: regression `node tests/node/run.mjs rotate spin daily game mix plateau dims engine core layers-spin
  pooled record4 events bets formats wave3 firstband measure trend practise section rebase merge shortcut-levels elite
  shards`: 4,211 checks, 1 failure (shards: the CI budget, item 18). tests/e2e/elite.py 127/0 (adds the continuous
  flow: offer → Switch on → the next Train session deals an elite item, logged with an elite code). harness_spin 82/0;
  harness_rotate 90/1 (index.html's online scripts missing in the harness: item 26); fit.py rotate+spin at 360 × 640 and
  390 × 844: one ordinary Spin item 4 px over, the same before elite (item 27). DONE apart from the lead's items.

## Design (decided before coding; reasons in DECISIONS)
- **Ladder.** Each elite level adds one setting on top of the hardest ordinary settings and keeps the ones below it
  (R-items §9.0 rule 5). Rotate: e1 double-oblique turns (+0.40), e2 14 cubes (+0.25), e3 16 cubes, a fifth arm
  allowed (+0.25), e4 equal end arms (+0.30), e5 pick the copies among five (+0.50, the pick form only). Spin (S+0 is
  the offer naming Speed mode): e1 10 cells (+0.35), e2 11 cells (+0.35), e3 pick the copies among five (+0.50).
  Elite items keep the angle free (variety) and start from the top levels of the other dims (Rotate axis oblique and
  12 cubes; Spin 9 cells), so b = b(top settings at that angle) + the steps up to e. Only combinations above the
  ordinary maximum are elite candidates: every elite item sits past level 100.
- **No version bump.** Elite settings live outside `dims`: `extraParams: ['elite']`, a custom `difficulty` and `chance`
  that equal today's for every ordinary combination (no `elite` key: identical floats), and elite rows log the code
  `baseCode + count(def) × e` (beyond the ordinary codes, so every existing reader skips them as it skips another
  version's rows; E.elite.decode reads them back). The ordinary pool, ranges, levels 1–100, the Daily, the Climb and the
  Check never see elite params.
- **Dealing.** A pick hook (order 88, before Your Train mix's forms and dims.scoped) adds the elite candidates to the pool in Train and in
  Free play's adaptive items when the switch is on and the rating's level is ≥ 95; warm-up, easy, closing and fluency
  items stay ordinary, and a target item stays ordinary with probability 0.3, so about one item in three at the top is an
  ordinary top-band item (R-items §9.0 rule 4). Never Path, Speed, Threshold, the Daily, the Climb, the Check, Section.
- **Levels.** One rating. With the switch on, levels past 100 read "100 + n" on the same logit scale
  (est.level(..., { elite: true }), est.shown reads the switch); with it off, nothing changes (clamped at 100).
- 2026-12-18 09:09: the lead's follow-up to requests item 5 (now 21): the trial CSV (js/core/store.js paramsText, js/ui/log.js
  paramsCsv) and the Log's Settings cell (log.js setText) name elite rows' settings: the dims at the values the item
  showed (def.elite.show), the elite settings that are no dim, then elite=<level> in the CSV and "Elite <level>: …" in
  the Log; ordinary rows unchanged. Tests: elite.test 110/0 (the CSV rows), elite.py 129/0 (the CSV and the Log).
