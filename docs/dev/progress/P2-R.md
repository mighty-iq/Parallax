# P2-R: v1.3 part 2, Reckon (three items)

Started 2026-12-10 19:30 UTC. Scope and acceptance: docs/dev/v1.3/PART2.md, section P2-R. Files: js/ex/reckon/*,
css/ex/reckon.css, js/ex/homing/view.js, css/ex/homing.css, js/ui/progress.js (a new Reckon section only),
tests/node/reckon*.test.mjs, tests/e2e/harness_reckon.py and harness_homing.py, the 640 × 360 size in
tests/e2e/fit.py for Reckon and Homing (fit.py itself needed no change: `--sizes 640x360` already runs it).

## Plan (in order)
1. Item 3, sideways phones from 640 × 360: Reckon and Homing fit without a scroll (CSS of the first-person kit).
2. Item 1, the later rungs (note docs/research/v1.2/N1-reckon.md §4.1–4.3, §6 #12–14, addendum A3), version 4.
3. Item 2, the drift trend on Progress (N1 §4.4).
4. Harness tests, fit.py at the five sizes, this file's final notes.

## What changed
### Item 3: 640 × 360 (75ff8bd)
- At 640 px the side column is under 18.5rem, where the larger-text container query stacked the circle over the four
  fine buttons (too tall), and Reckon's upright rule for walks back (max-width 42rem) also shrank the view. Now, under
  26rem of height: smaller gaps, a circle of at most 28 % of the height, 44 px buttons (Walk and Here too); where the
  column is also narrow the fine buttons flank the circle (◀1° 1°▶ beside it, ◀5° 5°▶ under them). The upright rule
  for walks back no longer applies sideways.

### Item 1: the later rungs, Reckon version 4 (8a7d17a, then the view)
- One new dim, `rung` ("Later rung": none, a stop to point, two stops to point, curved legs). One dim, not two:
  PX.ex.enumerate samples 400 combinations above 5 000, and stops (×3) and curves (×2) as two dims would take
  Reckon from 1 152 to 6 912; with one dim of four levels it is 4 608.
- Which come as levels and which as a variant (N1 §4.1–4.3, §6 #12–14): stops and curved legs are later rungs of the
  same rated task (levels above the old top: the range goes from −1.55…4.85 to −1.55…5.25 and stored levels are
  re-based by js/engine/rebase.js); active steering is a different task with its bias the other way (N1 §4.3,
  Lappe 2007), so it needs a rating of its own (below).
- Stops (N1 §4.1): the walk halts at the end of a leg, before the turn after it; after two legs or more (after one,
  the start is straight behind, or 180° − the turn), so one stop on 3- and 4-leg routes, two on 4-leg routes. The
  dial alone (the view stays), Set (Enter) goes on, no feedback until the end; only the final answer is rated, the
  stops' errors go to score().detail.stops, the reveal's notes and show me (each believed way to the start at its
  stop). The item keeps the rung-0 route of its seed (the stops have their own fork). Step 0.2 per stop (hand-set).
  In fast mode (tests, bots) a stop goes on unanswered after 1.5 s, so scripted runs never hang.
- Curved legs (N1 §4.2): the turns between legs are walked as arcs (the last leg straight, the turn on the spot at
  the end kept), on 3- and 4-leg routes with small or medium turns (sweeps 30–120°), radius ≥ 3.82 m so the view
  turns at most 30°/s at any speed up to 2 m/s (§5.4: one rotation axis; the turns on the spot go to 45°/s). Not on
  2-leg routes: one arc and a straight leg leave the start within half the sweep of straight back along the last leg
  (43 % at ±40° against 32 % in a trial). Not with the legs-decide construction (two answers > 2·w + 8° apart rarely
  fit; 6 of 6 trial items at ±40° fell back), so there the curved rung takes that level's place. Own search
  (searchCurved), route check (checkRouteCurved, closed-form arcs, the near-start rule along the arc), plan and pose
  (lib.plan, lib.poseAt), motion check (arc yaw ≤ 30°/s) and gentle profile; the kit's walker plays a plan's own
  poseAt and the kit's map draws arcs. Step 0.4 (hand-set; one turn-size level).
- Steering (N1 §4.3): first built as Reckon task items ('steer', unrated); since the lead's choice (B) of 10 Dec it
  is an exercise of its own, Steer (EX-21), below.

### Item 2: the drift trend (view, gen, progress.js)
- The view keeps a longer log beside the last 40 routes: the record field `reckonLog` ({ v: 1, rows }, the last 600
  entries in lib.entry's form; backups keep it, the pooled export leaves it out (the trial rows carry each answer's
  value and value2), two tabs merge it (lib.logRows: both sides' routes once each, in time order)).
- gen's lib.driftTrend (pure, node-tested on a simulated log): per screen class, walks back of 15–28 m (one length
  band, N1 §4.4: drift per metre falls on longer routes with no change in skill) give the end error per metre in
  cm; pointing routes the absolute angle error; weekly (local Monday) medians with quartiles, a week of fewer than
  15 routes joining the next, a trailing thin week left pending; change named only when the latest middle half and
  the first no longer overlap ('lower' / 'higher').
- Progress: a "Reckon: drift over the weeks" panel after Learning curves (on phones in the Curves tab), only when
  Reckon has routes: per screen class, a chart (median dot, middle-half bar per week) and one line each for walks
  back and pointing, the change line only when the ranges separate; worded as a tendency with a range.

### Steer (EX-21), the lead's choice (B): its own exercise over Reckon's view (847d28d)
- js/ex/steer/gen.js owns the model; it reads only Homing's maths, and only when an item is made, so nothing has
  to load before it (def.requires: ['reckon'], for the view; tests/dev/harness.js needs no PRELOAD). A flag 2–8 m
  away (log-uniform) within ±30° (inside the 70° view), shown 1 s, steady; then the pad (drag up to walk, sideways
  to turn) or ↑ ← →, under one velocity law: a 0.3 s first-order lag, a 10 % dead zone, 60°/s; Here answers where
  you stopped, in the start's frame; right within τ × the distance.
- New against the unrated rung: the top forward speed changes per item (1.2–2.4 m/s, log-uniform; N1 §6 #9: vary
  the gain, keep the dynamics; Lakshminarasimhan 2018: doubling the speed limits changed nothing), so counting
  seconds cannot replace the ground's flow; log-uniform draws use a series exp (only + − × ÷), so a seed gives the
  same item in every engine.
- dims: ground (dense, medium, sparse short-lived dots: 0.6, 0.3, 0.15 per m²; step 0.3) × tolerance (τ 0.25,
  0.2, 0.15, 0.1; step 0.9, Reckon's); 12 combinations; base −2.45 (≈ 90 % at θ = 0 against chance 8 %); range 3.3
  logits (the guide's 4 is a guideline: distance bands would let fixed stops pay, the bearing must stay in view,
  and the control law stays fixed). perDisplay, bet calibrate, format steer:flag-steer-stop, no layers, no
  variants; estMs about 6.3 s (hand-set: check it against the fresh-player run and the trial log).
- Shortcuts (rule 5): one fixed stop for every flag (cross-validated over a grid) finds 14 / 8 / 4 / 2 % against
  chance + 10 of 18 / 16 / 15 / 13 %; stops 3, 4 and 5 m ahead are bounded per ground × tolerance cell (and exported
  per item to shortcut-levels). Reported, not bounded (half the flag used, the way still walked): straight ahead to
  the true distance 48 / 39 / 28 / 18 %, the true bearing to one distance 36 / 29 / 22 / 14 %, counting seconds
  with the distance known 74 / 59 / 44 / 29 %.
- The view: js/ex/reckon/view.js is now a factory, make(id): Reckon's view registers make('reckon') and exposes
  make; js/ex/steer/view.js registers make('steer'). Per-instance state and captions (id's learn.js first, then
  Reckon's for the shared words); Steer-only captions go through scap() so that Reckon's caption scan
  (homing.test.mjs viewCaptionKeys) reads Reckon's keys only; a Steer answer never enters Reckon's record fields
  ('reckon', 'reckonLog'). New: a Watch demo (the flag, gone, a turn towards it, a straight walk, Here, the way from
  above; the steering then starts again from the start) and the verdict's two decimals when the miss and the limit
  round alike. css/ex/steer.css holds the pad (moved from reckon.css); on upright phones the pad and Here share a
  row so the view keeps its height under a Try's goal and tip.
- Reckon loses its 'steer' task (TASKS heading, distance), the steering captions and tip (to Steer's learn.js)
  and its steering tests (to tests/node/steer.test.mjs and tests/e2e/harness_steer.py).
- Shared lists (small edits, committed with Steer): index.html loads css/ex/steer.css and js/ex/steer/{gen,learn,
  view}.js after Reckon's; js/engine/model.js puts Steer with Homing and Reckon in the similar-looking group and
  after Reckon in the beginner order; js/engine/assess.js adds it to the new exercises' learning curves (Lab);
  tests/node/bets.test.mjs names it among the calibrate bets. Kept out of the Daily and the Climb (perDisplay: the
  Daily's eligible() drops it, and the Climb uses the Daily's pool) and of the Spatial Check (a training exercise);
  steer.test checks all three. In Train like Reckon (experimental exercises are in the default mix).

### Texts that name the exercise count (for the lead or the texts agent)
- CLAUDE.md line 3: "20 procedurally generated exercises" → 21.
- README.md line 17: "Fourteen training exercises:" and its list → fifteen, with Steer.
- docs/guide/guide.html line ~1562 (Reach): "the 14 training exercises outside the DAT-style focus, 0 to 1,400" →
  15 and 0 to 1,500 (game.js reach(): max = 100 × the non-PAT training exercises, now 15).
- docs/guide/guide.html line ~1759: "nineteen of the twenty exercises" (shortcut solvers level by level) → twenty
  of the twenty-one (Steer exports per-item scores to shortcut-levels).
- Not counts but lists that need Steer: the guide's exercise table (EX-21 row, NAV, extrinsic-dynamic) and an
  exercise page; the guide's bets table (calibrate: Reckon, Homing, Central Point, Steer); js/ui/home.js CATALOG
  and js/ui/library.js (requests.md, 21:06 UTC). No app text states the count (About, welcome, tour checked).

### Steer fix round after fresh-player runs g7 and g8 (10 Dec 23:26–23:47 UTC; b8687ff 01952fe 6a619e4)
1. Try 1 keeps the flag in view while you steer (practice entry `{ params, assist: { flag: true }, tip: 'calibrate' }`,
   its phase line says so); Try 2 and 3 hide it after a second.
2. Watch: the turn waits for a tap, so the walk is its own step, captioned with the cue and the flag's distance; the
   demo's captions sit over the sky (stage class is-skycap); the ground ages at most 0.25 s per demo frame (a tap
   that ended the walk had left every dot faded).
3. Near flags: Steer's stage pitch −17°, a vertical field of at least 55° (kit option vfovMin), a flag three quarters
   as tall with a 0.25 m foot ring (kit option flag): a 2 m flag's ring and an 8 m flag's cloth stay in view.
4. Show me is one step, so one tap (Done) ends it after an answer; the "Next practice item" tap after it is the
   player's (requests.md 23:34 UTC: play.js gives practice no direct Next).
5. A line under Here while it waits for a walk; on sideways phones the pad sits beside Here so it fits 640 × 360.
Tests: node steer 55/0, reckon 194/0, homing 108/0; harness_steer 40/0 (+ fit and touch 11/0 after the last CSS);
harness_reckon v13 and demo 28/0; harness_homing 173/0; fit.py steer at 360x640, 390x844, 640x360, 844x390 and
1366x768 all pass (the line under Here first overflowed 640 × 360 by 39 px, fixed by the sideways row).

### Steer after fresh-player run g9 (11 Dec 01:31–01:36 UTC; e867341 7c98a84)
- A ready moment before each flag: 0.7 s of the empty plain (lib.READY_MS), "Look ahead" over the sky and in the phase
  line, timed from its painted frame (a pause holds it, nothing voids); the flag keeps its full second, counted from
  the frame it is painted in. estMs adds the 0.7 s.
- The pad shows from the start of each item, dimmed and resting (is-idle), and wakes when the flag has gone.
- Tests: node steer 56/0; harness_steer 43/0; fit.py steer at the five sizes 19/0.

## Commits
- 75ff8bd Reckon and Homing fit sideways phones from 640 x 360 (item 3)
- 8a7d17a Reckon version 4: the later rungs in the generator (item 1)
- 39c06e7 the view: stops, curved legs, steering; the drift trend on Progress; tests (items 1 and 2)
- 847d28d Steer (EX-21): the steering rung as an exercise of its own (with index.html and the engine's lists)
- 6b9fbf3 requests: Steer in Today's catalog and the Library's phrases
- (pending) fit.py's sideways list (+ reckon, homing, steer; P2-C's request) and Steer's upright phone row

## Tests run (UTC)
- 19:40 fit.py 640x360 before: Homing 0/1, Reckon 0/2. After the CSS: fit.py 640x360 and 844x390 12/0.
- 20:10 node reckon 378/0 (23 040 main items over 4 608 combinations, plus curved cells of 240–1 200 items and
  4 000 steering items); homing 297/0.
- 20:20 harness_homing 173/0 (with the kit's changes).
- 20:34 node reckon 392/0; harness_reckon v13 28/0 (before the move of steering to Steer).
- 20:37 fit.py 360x640, 390x844, 640x360, 844x390, 1366x768 for reckon and homing: 29/0.
- 20:35–20:55 harness_reckon full: every section passed up to v13's steering part, which failed when Reckon lost its
  'steer' task mid-run (expected; the part moved to harness_steer).
- 20:59 node steer 49/0 (12 000 items); node bets, chimera, engine (4 files), formats, game, homing, hooks,
  layers-offscreen, pooled, practise, rebase (2), record4, shards, wave3 all pass; daily 96/2: the 1.2.0 digests of
  the Daily and the Climb (Central Point version 2 is in the Daily's pool: P2-C's and the lead's epoch 3, not Steer).
- 21:03 harness_steer 31/0 (keys light and dark, touch, demo, pause, fit at four sizes, srcdoc).
- 21:05 fit.py steer, reckon, homing at the five sizes: 39/0 (Steer's Watch, Try and items at 360 x 640 included).
- 21:08 node reckon 387/0 (the steering section moved to steer.test).
- 21:09 fit.py steer at the five sizes after the upright row: 19/0; harness_steer fit and touch 11/0.
- 21:11 shortcut-levels (PX_SHORTCUT_IDS=steer,reckon) 7/0: both checked level by level; node core, core-clock,
  dims, dims-scoped, events, firstband, level, measure, overlap, plateau, playtest, section all pass.
- 21:12 the app (index.html) on a 390 × 844 phone and at 1366 × 768: Steer's Library page renders (goal, the
  experimental note, level, Path, the calibrate bet, Practise), no console errors.
- 21:19 harness_reckon full 125/0 (Reckon on the factory view, every section).

## Proposed DECISIONS lines
- 2026-12-10 (P2-R, v1.3 part 2 item 1): Reckon version 4. The later rungs of note N1 §4.1–4.2 come as one new dim,
  'rung' (none, a stop to point, two stops to point, curved legs), not two: PX.ex.enumerate samples 400 combinations
  above 5 000, and two dims would take Reckon to 6 912 (one makes 4 608). Stops (after two legs or more, rated on the
  final answer only, the rung-0 route of the seed) cost 0.2 per stop; curved legs (3- and 4-leg routes with small or
  medium turns, radius ≥ 3.82 m, so ≤ 30°/s) cost 0.4; both hand-set, to refit from pooled exports. Curved legs never
  on 2-leg routes ("back along the last leg" 43 % at ±40°) and never with the legs-decide construction (it rarely
  fits); there the rung takes that level's place. Range −1.55…5.25 (stored levels re-based); trials index reckon@4.
  Every no-integration answer stays within chance + 10 per cell, curved cells included (node test).
- 2026-12-10 (P2-R, v1.3 part 2 item 1; the lead's choice B): Reckon's steering rung (N1 §4.3) is an exercise of its
  own, Steer (EX-21), with its own rating per screen class, over Reckon's view (make('steer')). Flags 2–8 m within
  ±30°, τ 0.25 / 0.2 / 0.15 / 0.1 (N1's 2–6 m and τ 0.5–0.25 let a fixed stop find up to 77 % of targets); a flag,
  not a ground ring, marks the target (seen at 8 m on a phone); one control law (0.3 s lag, 10 % dead zone,
  60°/s) with the top speed varied per item, 1.2–2.4 m/s (N1 §6 #9), so counting seconds fails; gentle motion
  scales the top speeds by 2/3. Dims ground × tolerance, base −2.45, range 3.3 logits (no honest third dim).
  Rule 5: the fixed stop is bounded; answers that use half the flag (straight ahead, one distance, seconds) are
  reported, as Reckon's turn-only answers are. Out of the Daily and the Climb (perDisplay) and of the Check.
- 2026-12-10 (P2-R, v1.3 part 2 item 2): Reckon's drift trend on Progress reads a longer log (record field
  reckonLog, the last 600 routes; backups keep it, the pooled export does not); one length band (15–28 m) rather
  than a length adjustment; weekly medians with quartiles, weeks under 15 routes merged forward; a change is named
  only when the middle halves separate (N1 §4.4).
- 2026-12-10 (P2-R, v1.3 part 2 item 3): Reckon and Homing fit sideways phones from 640 × 360: under 26rem of height
  the kit's side column packs tighter and, where it is also narrow, the fine buttons flank the circle.

## Text changes the guide, README and CHANGELOG need (for the lead)
- CHANGELOG: Reckon version 4: later rungs (stops to point mid-route, rated on the final answer; curved legs); the
  drift trend on Progress; Reckon and Homing on sideways phones from 640 × 360; stored Reckon levels re-based once.
- Guide, Reckon page: the later rungs (stops: point to the start from where the walk halts, only the last answer
  scored; curved legs: the view turns while walking); the drift panel (what it shows, weeks of 15 routes, one length
  band, a tendency with a range). Reckon's level scale grew (stored levels are converted).
- Library How to play: the two new parts (stops, curved legs) are in learn.js; the dim's words need library.js's
  PHRASE (requests.md).
- CHANGELOG: Steer (EX-21, experimental), new: a flag shows for a second, then steer to where it stood (a pad, or
  the arrow keys) across a plain of short-lived dots; its own rating, apart from Reckon's; the rings after each stop
  show the habit (past or short, left or right); not in the Daily, the Climb or the Spatial Check.
- Guide: a Steer page (what it trains, the bet: calibrate; the research: Lakshminarasimhan et al. 2018, Noel et al.
  2020, Stavropoulos et al. 2022, Lappe et al. 2007; the numbers: 2–8 m, ±30°, 1 s, 1.2–2.4 m/s, 60°/s, 0.3 s lag,
  τ 25/20/15/10 %; the comfort note), the exercise table row and the bets table; a figure (tools/shots.py has no
  Steer shot yet). CLAUDE.md map: js/ex/steer/ (a thin exercise over Reckon's view; js/ex/reckon/view.js make()).

## Open
- BLOCKING, not mine to fix (requests.md 21:20 UTC; the lead told by message): P3-G's Glimpse also took EX-21
  (4c1453a, 21:15 UTC, ten minutes after Steer's 847d28d). PX.ex.define refuses a second exercise with the same code:
  in node's pureFiles Glimpse loads first, so Steer fails to load in every all-exercise context (the load test and
  steer.test's engine section fail since 21:15; Steer's own sections pass). Proposed: Glimpse takes EX-22.
- Steer: a fresh-player run (the lead's, later); Today's catalog line and the Library's phrases (requests.md);
  the guide page, figure and tables; the counts above.
- The Daily test's 1.2.0 digests fail on Central Point version 2 (not Steer: perDisplay exercises are in no pool).
- Pre-existing, reported: version 3's last-leg pre-pass makes generation slow on routes 0 and 1 at ±40° and ±30°
  (p95 30–80 ms CPU on a desktop; the hardest level stays under 20 ms). Curved items cap the pre-pass at 500
  candidates (p95 15–17 ms there).
