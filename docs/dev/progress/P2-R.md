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
- Steering (N1 §4.3): task 'steer' items: a flag 2–8 m away (log-uniform) within ±30°, shown 1 s, steady; the ground
  always the short-lived dots; the fixed control law (forward 0–2 m/s, turn ±60°/s, a 0.3 s first-order lag, a
  10 % dead zone; gentle motion: 2/3 of the top speeds); a pad (drag up to walk, sideways to turn) and ↑ ← →; Here
  answers where you stopped, in the start's frame; right within τ × the distance, τ 0.25 / 0.2 / 0.15 / 0.1. N1's
  2–6 m and τ 0.5 / 0.35 / 0.25 would let one fixed stop find 77 % / 36 % / 19 % of targets (chance + 10: 27 / 21
  / 18 %); with 2–8 m and these τ the cross-validated fixed stop finds 15 / 8 / 8 / 2 % (node test). Reveal: the
  flag back with rings at τ·d, 2τ·d and 3τ·d (Noel 2020's bull's-eye), the miss in words (past or short, left or
  right); show me: your path from above.
  Unrated for now: the engine keeps ratings per exercise and screen class, not per variant (lead's choice in
  requests.md: an engine slot per variant, or its own exercise id; a third Reckon variant would take the pool past
  5 000).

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

## Commits
- 75ff8bd Reckon and Homing fit sideways phones from 640 x 360 (item 3)
- 8a7d17a Reckon version 4: the later rungs in the generator (item 1)
- (pending) the view: stops, curved legs, steering; the drift trend; tests

## Tests run (UTC)
- 19:40 fit.py 640x360 before: Homing 0/1, Reckon 0/2. After the CSS: fit.py 640x360 and 844x390 12/0.
- 20:10 node reckon 378/0 (23 040 main items over 4 608 combinations, plus curved cells of 240–1 200 items and
  4 000 steering items); homing 297/0.
- 20:20 harness_homing 173/0 (with the kit's changes).

## Proposed DECISIONS lines
- 2026-12-10 (P2-R, v1.3 part 2 item 1): Reckon version 4. The later rungs of note N1 §4.1–4.2 come as one new dim,
  'rung' (none, a stop to point, two stops to point, curved legs), not two: PX.ex.enumerate samples 400 combinations
  above 5 000, and two dims would take Reckon to 6 912 (one makes 4 608). Stops (after two legs or more, rated on the
  final answer only, the rung-0 route of the seed) cost 0.2 per stop; curved legs (3- and 4-leg routes with small or
  medium turns, radius ≥ 3.82 m, so ≤ 30°/s) cost 0.4; both hand-set, to refit from pooled exports. Curved legs never
  on 2-leg routes ("back along the last leg" 43 % at ±40°) and never with the legs-decide construction (it rarely
  fits); there the rung takes that level's place. Range −1.55…5.25 (stored levels re-based); trials index reckon@4.
  Every no-integration answer stays within chance + 10 per cell, curved cells included (node test).
- 2026-12-10 (P2-R, v1.3 part 2 item 1): Reckon's steering rung (N1 §4.3) is built as task items ('steer'), never
  chosen by the engine and never rated, until the lead decides how it gets a rating of its own (an engine slot per
  variant, or its own exercise id; requests.md). Targets 2–8 m within ±30°, τ 0.25 / 0.2 / 0.15 / 0.1 (N1's 2–6 m
  and τ 0.5–0.25 let a fixed stop find up to 77 % of targets); a flag, not a ground ring, marks the target (seen at
  8 m on a phone); the control law is N1's, fixed; gentle motion scales its top speeds by 2/3.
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

## Open
- The steering rung's rating (lead's choice, requests.md).
- Pre-existing, reported: version 3's last-leg pre-pass makes generation slow on routes 0 and 1 at ±40° and ±30°
  (p95 30–80 ms CPU on a desktop; the hardest level stays under 20 ms). Curved items cap the pre-pass at 500
  candidates (p95 15–17 ms there).
