# P2-D: v1.3 part 2, the DAT-style formats (five items)

Started 2026-12-10 19:30 UTC. Scope and acceptance: docs/dev/v1.3/PART2.md, section P2-D. Files: js/ex/patfold/*,
js/ex/cubes/*, js/ex/openings/*, js/ex/patviews/gen.js, their css, node tests and harness e2e tests.
None of the four exercises is in the Daily or the Climb: js/engine/daily.js `eligible` leaves out every definition with
`pat: true` (patfold, cubes, openings and patviews all have it), and the Climb deals from the Daily's pool
(js/engine/climb.js `E.daily.poolFor`), checked 2026-12-10.

## Item 1: Hole Punch rebalance (RV-items-1.2 H1; DECISIONS 22 and 26 Nov)

What changed (js/ex/patfold/gen.js, version 3 → 4; dims, levels, steps and range unchanged, so no re-basing):
- The foil pool adds one hole one cell off in all eight directions for every key (any hole but the punch's, so the
  sheet keeps the hole under the punch). 1.2 added the four diagonal moves only where every true hole has the punch
  cell's checkerboard colour.
- The selection: a key tied at a cue's top or bottom pays the cheap answer's share there when its random target asks
  for another rank (tieCost; the same idea as Fold's "a key tied for the most like the others"); the shared colour cap
  weighs 30 (was 10), a two-coloured key gets a cap from below (W_FLOOR 12: a straight half fold's punch and twin are
  the least one-coloured pair possible), the hole under the punch weighs 40 (was 20), and the random search takes twice
  as many tries (1,200, or 1,800 where counts may differ).
- An acceptance step (standsOut): when the chosen foils still leave the key at a cue's top or bottom (alone, or tied
  with too few foils) against its random target, the attempt fails with the cheap answer's share there (1 alone, 1/2
  with one tie, …) and other folds and a punch are drawn. Cues: the five on where the holes sit, "most like the others"
  and "odd one out", the nearest neighbour, the hole under the punch. An item with no such miss draws nothing extra.
- Tutorial: every tutorial item changed with the foil choice; the Watch takes seed 8 (was 14: its foils of four kinds,
  as the learn test asks) and Try 2 seed 2 (was 13), so the Try answers sit in four places (D, B, C, E); lib.TUTORIAL
  holds the new stems. Try 1, 3, 4 and Try 4's worked example keep their seeds.
- tests/node/patfold.test.mjs: version 4; SCOPED_CELLS cut from sixteen cells (22 solver entries) to five (10);
  testEveryCell checks every full combination: on the main loop's items (140 a cell) a share over chance + 10 by
  more than two standard errors is measured again on 400 fresh items and must stay within 2.5 standard errors of the
  bound (deterministic: the seeds are fixed).

Measured (400 items per full combination, two seed sets, chance 20 %, bound 30 %): every cheap rule in every cell
within chance + 10 or within two standard errors of it, except the five cells below; per dimension level every rule
within chance + 10 (shortcut-levels for patfold, 66 s). Generation: median 3–4 ms CPU per item in node, p95 under
16 ms in every cell (the hardest level well under the test's 20 ms).

Removed scoped cells (1.2 share → version 4 share, test seeds): 2 folds diagonal no idle, counts may differ: nearest
the centre 42.1 → under 30, the punch's colour 35.0 → under 30; 3 folds diagonal no idle, counts may differ: most like
the others 37.5 → 30.4; 2 folds mixed no idle, counts may differ: farthest 43.7 → 32.2 (second set 30.5); 3 folds mixed
no idle, counts may differ: fewest side by side 37.9 → 30.8; 3 folds diagonal one idle, counts may differ: the punch's
colour 35.6 → 30.0; 2 folds diagonal no idle, all at the key's count: the punch's colour 36.7 → 31.6, nearest 36.7 →
30.7 (second set 33.9); 3 folds diagonal one idle, all at the key's count: the punch's colour 37.9 → under 30; 3 folds
mixed one idle, all at the key's count: farthest 35.5 → under 30; the band's straight fold, counts may differ, idle
0/1/2: the least one-coloured sheet 34.9 → 31.5/31.4/31.6; the band's corner fold, all at the key's count, idle 0/1:
the most spread out 37.0/36.9 → under 30.

Kept (scoped, each bounded in the test at its share + 3 points, 400 items, test seeds; second seed set in brackets):
- 3 folds, half (straight), no idle, counts may differ: nearest the centre 35.5 % (34.0) (1.2: 34.8 %).
- 3 folds, diagonal, one idle, counts may differ: nearest the centre 44.8 % (45.6), the most spread out 35.2 % (35.8),
  the nearest neighbour 34.3 % (34.6) (1.2: nearest 42.4 %; the other two were under the line).
- 2 folds, mixed, no idle, all at the key's count: farthest from the centre 43.9 % (47.4) (1.2: 47.6 %).
- 3 folds, mixed, no idle, all at the key's count: fewest side by side 38.7 % (38.8), most like the others 34.2 % (35.0)
  (1.2: 50.3 %, 37.7 %).
- 3 folds, diagonal, one idle, all at the key's count: nearest the centre 42.0 % (42.1), the most spread out 40.2 %
  (40.1), the nearest neighbour 35.1 % (35.2) (1.2: 36.8 %, 36.8 %; the nearest neighbour was under the line).
Why they stay: in these cells nearly every item has the same shape. With two slanted creases through the centre that
matter (and an idle corner fold between them: 95 % of the diagonal one-idle items), the four true holes are one orbit
round the centre, at distance 0 and spread to the sheet's edges; only one other set of four holes is like that (the
answer turned), so "nearest the centre" picks the key at least half the time. A slanted fold through the centre then a
straight one (every 2-fold mixed item) leaves the four holes in a corner cluster that no four-hole sheet a fold mistake
makes lies beyond. Drawing such items again cannot help where they are the cell (the acceptance step rejected 40 % of
attempts there and the next draw has the same shape). More pool and weight changes were tried (below).

Tried: the acceptance step alone (12 significant cells left); with ties priced (11); with the eight-direction moves
(12: colour got worse with the straight moves until the colour weight went to 30); twice the tries (7 → 7, fewer
borderline cells); the hole under the punch at 40 (it was 31–34 % in most idle cells; now under 30 %, but the band's
least one-coloured sheet rose to 35.5 % until the floor cap).

### Proposed DECISIONS lines (item 1)
- 2026-12-10 (P2-D, v1.3 part 2 item 1; RV-items-1.2 H1): Hole Punch version 4. The foil pool adds one hole one cell
  off in all eight directions for every key; a key tied at a cue's top or bottom pays the cheap answer's share when its
  random target asks for another rank; the shared colour weighs 30 and the hole under the punch 40 (10 and 20), a
  two-coloured key gets a cap from below, and the search takes twice the tries; an attempt whose foils still leave the
  key at a cue's top or bottom against its target fails with the cheap answer's share there, and other folds and a punch
  are drawn. Reason: the scoped cells of 22 and 26 Nov; now every cheap rule is within chance + 10 (or within two
  standard errors of it) in every full combination but five, measured on 400 items per cell and two seed sets, and the
  test checks every cell (testEveryCell). Levels, steps and range unchanged (no re-basing); trials index patfold@4. The
  Watch and Try 2 take new seeds (8, 2) so the Try answers sit in four places.
- 2026-12-10 (P2-D, item 1): Hole Punch keeps five full combinations as scoped exceptions (eleven of 1.2's sixteen are
  removed), each bounded in tests/node/patfold.test.mjs at its share on 400 items plus 3 points (chance 20 %): three
  straight folds, no idle, counts may differ: nearest the centre 35.5 %; three slanted folds, one idle, counts may
  differ: nearest the centre 44.8 %, the most spread out 35.2 %, the nearest neighbour 34.3 %; two folds, mixed, no
  idle, all at the key's count: farthest from the centre 43.9 %; three folds, mixed, no idle, all at the key's count:
  fewest side by side 38.7 %, most like the others 34.2 %; three slanted folds, one idle, all at the key's count:
  nearest the centre 42.0 %, the most spread out 40.2 %, the nearest neighbour 35.1 %. Reason: in these cells nearly
  every item has the same shape (two slanted creases through the centre leave the true holes as one orbit round the
  centre; a slanted then a straight fold leave them in a corner cluster), so no foil a fold mistake makes can match them
  and drawing again finds the same shape; every dimension level stays within chance + 10 (shortcut-levels).

Commit: 9d5949a (2026-12-10 20:06 UTC). Tests: node patfold 345/0 (70 s), shortcut-levels (patfold only) 193/0;
section, firstband, engine-v11, overlap, bets, rebase, rebase-builds, formats 1233/0; harness_patfold 244/0.

## Item 2: Hole Punch, creases through a row of positions (note D1 §2.4, §6.8)

What changed (js/ex/patfold/*, still version 4: nothing shipped between items 1 and 2):
- A fifth fold type, 'through positions' (type 4): straight folds only, at least one fold that matters on a line
  through the middle of a row of positions (D1's "half folds"; the existing type 'half' is Fold's name for straight
  folds, so the new level needed another name). Tagged beyond the test range (testRange.dims.type; note: prep
  material, reported as rare on the test), so Section practice and Free play's "test range only" never deal it.
  Rated as mixed folds (TYPE_AT [0, 0.45, 0.9, 1.35, 1.35]; the type dim now has `at`), so the level range and every
  stored level stay as they were (no re-basing). 90 level combinations (72 + 18).
- Its own model in gen.js (Fold's model lays creases on grid lines and its check cuts cells into triangles that such
  a crease would split; Fold's file is not this builder's and stays unchanged): hfAttempt (each cell's centre, a
  depth-first fold search with backtracking: lines at multiples of ½, the flap no wider than the rest, at least two
  cells, holding a cell centre off the crease; the punch only through whole, uncreased layers, so no half holes, as
  D1 §6.8 accepts), hfSteps (the drawn states, Fold's item shape), hfPool (Fold's mistakes on lines at every multiple
  of ½: the nearest grid line for a crease through positions is among them) then widenPool and the same selection
  (selectFoils, standsOut) as every other item. hfCheck: an independent simulation on 8 × 8 squares of half a cell
  (exact integers; no code shared with the generator) of the folds, the paper in one piece, the punch, the folds that
  matter, the holes, the key and every drawn step (outline, faces, layers, flags, arrows, holes per face).
- Half folds lay three layers on one spot (three holes from two folds that matter); counts seen: 2, 3, 4, 6, 8.
- view.js: the spoken description names a crease through positions ("through column 2 of the positions"); on the
  starter band a position on the paper's edge (folded in half) gets no faint dot.
- learn.js: a tip for the new type (shown first in Try and Go where it applies).
- tests/node/patfold.test.mjs: 12,600 items (140 per combination); testThrough (straight folds only, a crease through
  positions matters in every item, the punch's cell wholly on the folded paper, odd hole counts occur, the band's one
  crease and two holes, eleven broken items rejected, each model rejects the other's items); two scoped cells (below);
  tests/e2e/harness_patfold.py: two more settings (three folds; the band).

Measured (400 items per combination, test seeds): every cheap rule within chance + 10 or within two standard errors of
it in 16 of the 18 new combinations; generation p50 2–10 ms, p95 5–24 ms CPU (node, loaded machine); no fallback in
720 items; crease symmetry (the format's method, reported) finds the key in 95.4 % of these items.
Scoped (new): three folds through positions with two idle folds: farthest from the centre 38.1 % (counts may differ)
and 39.2 % (all at the key's count). The two idle folds' flaps cover the middle rows, so the punch and its twin across
the crease lie along an edge, farther from the centre than most mistakes; a stronger rejection (every tie at an
extreme) brought them to 32–37 % but made generation three times slower and gave fallback items in three older cells
(up to 64 of 400), so it was not kept.

### Proposed DECISIONS lines (item 2)
- 2026-12-10 (P2-D, v1.3 part 2 item 2; note D1 §2.4, §6.8): Hole Punch appends a fold type, creases through a row of
  positions ('through positions': straight folds, at least one that matters on a line through the middle of a row of
  positions), tagged beyond the test range, rated as mixed folds so the range is unchanged. The punch never sits on a
  crease, so there are no half holes (note D1 accepts dropping them). Fold's model and check keep creases on grid
  lines (Fold unchanged), so these items have their own model and an independent check on half-cell squares in
  js/ex/patfold/gen.js, with the same item shape, view and foil choice. Reason: D1 §6.8 plans half folds as an
  appended type level beyond the common test range; an appended level keeps every older code's items.
- 2026-12-10 (P2-D, item 2): Hole Punch scopes two new cells, each bounded at its share on 400 items plus 3 points:
  three folds through positions with two idle folds, farthest from the centre 38.1 % (counts may differ) and 39.2 %
  (all at the key's count). Reason: the idle folds' flaps cover the middle rows, so the punch and its twin lie along an
  edge; drawing every tied extreme again cut it to 32–37 % but tripled generation time and produced fallback items in
  older cells.

### Texts for the lead (guide, README, CHANGELOG)
- CHANGELOG: "Hole Punch version 4: wrong sheets are chosen so that no cue on where the holes sit (centre, colour,
  touching, spread) finds the answer more than one time in five plus ten points, in all but seven settings (1.2 had
  sixteen such exceptions). A new fold type, creases through a row of positions, beyond the test's usual range:
  straight folds whose crease runs through the middle of a row of hole positions."
- Guide (Hole Punch page): one sentence on the new fold type (a crease through a row of positions; the punch is never
  on a crease; tagged beyond the test range); if a figure shows Hole Punch's Watch item, reshoot it (the Watch is now
  seed 8).

Commit: 942d9c0 (2026-12-10 20:28 UTC). Tests: node patfold 368/0 (112 s), shortcut-levels (patfold) 193/0, section,
firstband, engine-v11, overlap, bets, rebase, rebase-builds, formats 1233/0, dims-scoped, dims, engine, engine-v12,
engine-w2, wave3 1153/0; harness_patfold 360/0 (two new settings; screenshots tests/e2e/out/patfold/patfold_through*.png
looked at: the half-row strips and the crease through a row draw right, the band's dots skip the crease's positions).

## Item 3: Painted Cubes residuals (PLAN-v1.3, W3-bandA 22 Nov)

What changed (js/ex/cubes/gen.js, version 4 → 5; dims, levels, steps and range unchanged, so no re-basing):
- "Leaving the top out" (a top cube's painted top not counted; the mirror of "counting the bottom as painted"): the
  count it gives is redrawn 85 % of the time on stacked figures above the starter band (askOk, NT_REDRAW; partials
  gains `notop`). It found the count of first questions about one or two painted sides 36–46 % of the time three and
  four high (my reading of W3-bandA's "count painted sides except the top", which matched its 33–39 %), and 32 % of
  questions about three or four on 6–9 cubes four high once those were held (so every N, not just one or two). The
  starter band is left as it was (its figures and the tutorial's first four items unchanged).
- Later questions held per level: LATER_W weighs a later question's count once more per level (cubes, height, class
  asked first; factors for 1–5 cubes in keptLater, beside KEEP, which pools a size's heights and classes against NAT and
  ignores the figure's first question). Calibrated in seven rounds (each factor times min(1, 0.24 / its count's share),
  500 figures a level, seeds of their own).
- sigOf: once the engine carries a figure set along when the session guard moves its first question
  (E.select.carriesSets), sigOf names the figure above the band too (params.ask left out, so a set's later questions name
  the figure of their first); without the flag it names the seed as in version 4. The engine part is requested
  (docs/dev/v1.3/requests.md, 20:46 UTC): until it lands, a figure above the band can still come back in a session.
- Tutorial: Try 4 and Try 5 (one figure, two questions) take seed 10 (was 324: the figure changed with the later-
  question weights): again six cubes two high with one hidden support among the counted, answers B then A; lib.TUTORIAL
  updated. The Watch and Try 1–3 are unchanged.
- tests/node/cubes.test.mjs: version 5; the solver "leaving the top out" bounded on every question (all, first, later,
  the band; per dimension level through shortcut-levels); every level's later answers ("always c" on one level's later
  questions) within chance + 10, flagged levels measured again on 400 fresh figures; sigOf with the engine flag set.

Measured (400 figures per level, seeds of their own): leaving the top out at most 29.5 % on first questions at every
level (was 36–46 % at three and four high, one or two painted sides); later answers' most common count per level 31.4 %
at most (flat 6–9 cubes, was 41.9 %; 30.8 %, 30.5 % next; the rest 22–29 %), within two standard errors of the bound.
Generation CPU (node, loaded machine): p50 1–9 ms, p95 up to 46 ms at 18–22 cubes two high (39 ms there at version 4;
the hardest level 12 ms, the test's bound 20 ms). Restricting the top redraw to one or two painted sides made it
faster but left 6–9 cubes four high at 32.5 %, so every N is held.

### Proposed DECISIONS lines (item 3)
- 2026-12-10 (P2-D, v1.3 part 2 item 3; PLAN-v1.3, W3-bandA 22 Nov): Painted Cubes version 5. Leaving a top cube's
  painted top out of the count (the mirror of counting the bottom) is a novice error bounded at chance + 10: on stacked
  figures above the starter band a figure whose count it gives is redrawn 85 % of the time (it found 36–46 % of first
  questions about one or two painted sides three and four high; now at most 29.5 % at every level). Later questions are
  held per level as well as per size (LATER_W: one factor per level and count, calibrated on version 5's own figures),
  so no level's later answers lean on one count (flat 6–9 cubes answered 2 on 41.9 % of them; now at most 31.4 % on
  every level, within two standard errors). Levels, steps and range unchanged (no re-basing); trials index cubes@5. Try 4
  and Try 5 take seed 10 (the same kind of figure). The starter band is unchanged.
- 2026-12-10 (P2-D, item 3): Painted Cubes names the figure above the starter band in lib.sigOf only once the engine
  carries a figure set along when the session guard moves its first question (E.select.carriesSets; requested from the
  lead); until then a figure set's first question keeps its seed, as in version 4. Reason: the engine opens the set on
  the step's seed before the guard runs, so moving only the first question would give its later questions another
  figure.

### Texts for the lead (guide, README, CHANGELOG)
- CHANGELOG: "Painted Cubes version 5: a figure's later questions no longer lean to one answer at any level (flat 6–9
  cubes answered 2 on two in five of them), and forgetting that a top cube's top is painted no longer finds the answer
  more than three times in ten."
- Guide: if a figure shows Painted Cubes' Try 4 or Try 5, reshoot it (seed 10).

Commit: c5b967b (2026-12-10 20:54 UTC). Tests: node cubes 439/0 (46 s), shortcut-levels (cubes) 193/0; section,
firstband, overlap, bets, rebase, rebase-builds, formats, dims-scoped, engine, wave3 1752/0; harness_cubes 281/0.

## Item 4: Missing View's starter band, the chooser retune (P1-B3's option (b)): not kept

Tried exactly as B3 measured it (js/ex/patviews/gen.js BAND_W: the middle in solid units and in filled area 6 instead
of 3, the most symmetric drawing 3 instead of 1.5; the tutorial's items on the old weights, as AREA_END is gated), then
timed band generation in Chromium: the dev harness page inlined with Missing View and Views (tests/e2e/patb_common.py
page_url), CDP Emulation.setCPUThrottlingRate 4, 40 items for each of the band's 18 combinations (720), after warm-up,
performance.now() around def.generate. Same page and machine, back to back (load average about 3 on two CPUs while the
other builders ran, so both absolute figures are high):
- 1.2 weights (committed): p50 14 ms, p90 158, p95 298, p99 565, max 852 ms (1×: p50 5, p95 70 ms).
- the retune: p50 29 ms, p90 414, p95 618, p99 907, max 1,542 ms (1×: p50 6, p95 145 ms).
The retune doubles the p95; even on a quiet machine it would stay well over 250 ms. By PART2's rule it is not kept:
js/ex/patviews/gen.js is unchanged, and the band's seven scoped "middle" cells stay with their DECISIONS line (26 Nov)
and per-cell caps in tests/node/patviews.test.mjs.
What the retune did to the cells (1,000 items per foil-0 cell, seeds of my own): the middle in filled area 49.9 → 37.9 %
with the front view missing, 47.3 → 30.1 % (end), 40.9 → 31.1 % (top); the middle in solid units 41.9 → 32.8 % (top),
38.8 → under 29 % (front); but the extremes rose where the middle fell, since the band's drawings have filled areas of
4, 5 or 6 only: the drawing most like a given view of any size 29.2 → 33.4 % (top), the fewest solid units 33.0 % (end,
from about 13 %), the smallest area 32.7 % (end). With the middle at 9 instead of 6 the middle in filled area fell to
30 % but the smallest area rose to 39–44 %. So even with the time, one scoped cell would have stayed and others would
have hovered at the line.

### Proposed DECISIONS line (item 4)
- 2026-12-10 (P2-D, v1.3 part 2 item 4; P1-B3's option (b)): Missing View's starter band keeps its 1.2 chooser weights and
  its seven scoped "middle" cells. Reason: the retune (the middle 6, symmetry 3) doubled band generation time in
  Chromium at 4× CPU slowdown, the phone stand-in PART2 set (p95 618 ms against 298 ms on the same loaded machine, over
  the 250 ms allowed), and the cells it fixed moved the key to the extremes instead (the band's filled areas are 4, 5
  or 6): the middle in filled area with the front view missing still 37.9 %, the fewest solid units and the smallest
  area with the end missing 33 %, the likeness to a given view of any size with the top missing 33 %.
- Not done here (for a later plan): a band with more area values (5–8 cubes) is what would free those cells (P1-B3's
  option (c)); it moves the band's difficulty, label and tutorial seeds.

Commit: f37b1eb (2026-12-10 21:09 UTC; progress only).

## Item 5: Openings

### 5a. The solid reads on a phone (fresh-player run of part 1: small and wireframe-only at 390 px)
Solid and openings share one scale (the format's rule; fitScale), so in the player the solid is drawn at the openings'
9–15 px a step (measured in the app: 9.1–11.8 at 360 × 640, 11.7–15.4 at 390 × 844), where the plain look's white faces
and 0.085-step edges (0.8–1.3 px) read as a wire frame. js/ex/openings/view.js: below SMALL_K (16 px a step) the plain
look shades its faces lightly by direction (a light grey Lambert material, TONE, lit as the band's faces are), and every
edge is drawn at least MIN_EDGE (1.6 px) wide on screen at any size (the solid is rebuilt when the scale changes the
width or the look); larger drawings (desktop, 17.7 px a step in the harness) keep the white line drawing, and the band
keeps its own look. The stem reports data-look and data-edge-px; tests/e2e/harness_openings.py checks both on every
case (desktop, 390 and 360 px). Screenshots of the app at 360 × 640 and 390 × 844 (three test-look items each, before
and after) looked at: the toned solid reads as a solid at both sizes. The Enlarge sheet's solid is the same scene,
so it is toned too when the item's drawing is small.
Tests: harness_openings 174/0 (the first run failed six desktop checks at 1.50 px: a rebuild threshold left the edge a
little under 1.6 px; fixed by rebuilding on any change).
Commit: 8c41680 (2026-12-10 21:15 UTC).

### 5b. Curved features (quarter-circle notches): not built, left for a planned round
The exact quarter-cell model holds no arcs: profiles, silhouettes (silZ/silX/silY), compare and dist work on quarter
grids, and the validator's polygons (okPoly) allow only straight, upright and 45° edges on a half-step lattice. Arcs need
an exact representation of their own or a validated tolerance (D1 §6.6, risks), a validator path that rasterises arcs
apart from the generator, the corner-count solvers redefined (an arc has no corners), the 3D drawing of curved
profiles in view.js (the intersection of three extrusions with an arc in one is no longer a union of lattice cells) and
the guide's figure. That is the L of PLAN-v1.3, more than this round had left.

### 5c. The remaining top-level foils (note R3 §8.5, D1 §6.6)
- **Near fits (built, version 4).** A third level of dim foils, 'near fits', tagged beyond the test range: the one
  proportion foil is a single step off along one side (12.5–20 % of a side of five to eight steps) instead of a quarter
  or more (D1 addendum A.1 row 17 keeps a quarter or more in the test range and puts about 15 % beyond it). The band
  gets it too. Step 0.3 as before, so near fits sits 0.3 past the proportion level (hand-set, to be refitted from
  pooled exports); the range grows from 5.6 to 5.9 logits and stored levels convert once (js/engine/rebase.js, the
  definition version 3 → 4). Levels 0 and 1 draw exactly as before (the random stream is unchanged there; the
  tutorial's stems and hashes are the same). Tip 'near' for the level (learn.js). Not in the Daily or the Climb
  (`pat: true`).
- **Too large, the strict superset (built, left OFF: the lead's call).** js/ex/openings/gen.js `SUPERSET` (false). With
  it on, near fits above the band makes the hidden parent of the key's family an opening the solid passes through
  with room to spare (the key's profile with one feature taken out or made smaller: loosen), and the key and its
  siblings are that parent with one cut added back (tighten), so the key is not the one with the most cut away and
  its siblings keep its corner count. Measured with it on (720 items above the band, 4 per combination): every item
  valid, no fallback, one such foil in every item; but the key always fits inside that foil, so "pick the opening that
  fits inside another of the same box" finds the key 55.8 % of the time and "one of the most alike pair" 34.2 %
  (chance + 10 is 30 %). No choice of the other foils can bring the first under 33 % (the key, the too-large foil and
  three more options). Shipping it needs a scoped exception at near fits (beyond the test range) or a dropped foil.
  Conservative choice meanwhile: off. view.js and learn.js already name the kind ('Too large', whySuperset), and the
  node test checks the foil whenever SUPERSET is on, so turning it on is one line plus that DECISIONS line.
- **Interaction outlines and "face, not outline": not built, left.** Both need solids whose profiles cut into each
  other's outlines, which build() rejects today (`stats.interact`): the key then comes from the true silhouette, not a
  profile; foils from the silhouettes of neighbouring solids; featuresSeen and featuresShown checked on interacting
  features; the show-me's outline taken from the silhouette. The "face, not outline" foil (the face's own polygon
  where it differs from the silhouette) exists only on such solids. L as well.
- **The congruent-silhouette report (done).** A node check: no two outlines of a solid are alike under a turn or flip
  (0 of 10,368 items), by construction, since the box's three sides differ pairwise in every item.
- **A new reported solver** (tests/node/openings.test.mjs, not bounded): "fits inside another opening" (same box, under
  a turn or flip, with room to spare): 13.5 % above the band, 34.1 % on the starter band (25 % at foils 0, 35 % at foils
  1 and 2 in 432-item samples each): the band's parent and its resized siblings nest. Over chance + 10 on the band; for
  the item review after part 2 (it is reported, so nothing fails).

### Proposed DECISIONS lines (item 5)
- 2026-12-10 (P2-D, Openings version 4): a third foils level, 'near fits', beyond the test range: its one proportion
  foil is a single step off (12.5–20 % of a side), where the test range keeps a quarter or more (D1 addendum A.1 row
  17); hand-set 0.3 past the proportion level (range 5.6 → 5.9 logits, stored levels convert once); the other levels'
  items are unchanged.
- 2026-12-10 (P2-D): the too-large (strict-superset) foil of R3 §8.5 and D1 §6.6 is built behind gen.js SUPERSET and
  left off: the key always fits inside it, and with it on "fits inside another opening" found the key 55.8 % and "one
  of the most alike pair" 34.2 % of the time (720 near-fits items above the band; bound 30 %). Turning it on needs a
  scoped exception for near fits.
- 2026-12-10 (P2-D): the congruent-silhouette report of R3 §8.5 is a node check, and it is 0 by construction (the box's
  sides differ pairwise).
- 2026-12-10 (P2-D): Openings' curved features and the interaction outlines with the "face, not outline" foil wait
  for a planned round (reasons in docs/dev/progress/P2-D.md, item 5).

### Texts for the lead (guide, README, CHANGELOG)
- Guide, Openings card, "Wrong ones": other features → also an outline stretched or squeezed (a quarter or more) →
  near fits: stretched or squeezed by a single step (beyond the test range).
- CHANGELOG: Openings has a 'near fits' level beyond the test range: one opening is only a step too long or too short.
- Library phrase for the new level: requests.md (21:28 UTC, js/ui/library.js:139).

Tests: node openings 375/0 (353.8 s wall under a load of about 2.3, 264 s CPU; the file's shard weight in
tests/node/run.mjs says 116 s); section, firstband, engine-v11, overlap, bets, rebase, rebase-builds, formats 1259/0;
dims-scoped, dims, engine, engine-v12, engine-w2, wave3 1281/0; harness_openings 215/0 (a near-fits case added);
phones.py holes dat zoom 128/0 (Hole Punch, Form and Painted Cubes, Openings' Enlarge).

Commit: 03c950a (2026-12-10 21:39 UTC).

## Status at the end of the round (2026-12-10 21:40 UTC)
- Done: item 1 (9d5949a), item 2 (942d9c0), item 3 (c5b967b), item 4 measured and not kept (f37b1eb), item 5's phone
  look (8c41680), near fits and the congruent-silhouette report (03c950a).
- Left for the lead's call: Openings' too-large foil (built, SUPERSET off; needs a scoped exception to ship).
- Left for a planned round: Openings' curved features; interaction outlines with the "face, not outline" foil
  (item 5, 5b and 5c above).
- Open requests (docs/dev/v1.3/requests.md): 20:46 UTC, js/engine/select.js carrying figure sets through the session
  guard and `E.select.carriesSets = true` (until then a Painted Cubes figure above the band can come back within a
  session); 21:28 UTC, js/ui/library.js's phrase for 'near fits'.
- Shard weights (tests/node/run.mjs, the lead's): openings.test.mjs took 353.8 s wall here under a load of about 2.3
  (264 s CPU) against its weight of 116; patfold.test.mjs about 112 s (already set).

## Item 5, follow-up (2026-12-11, from 01:25 UTC): the containment order (item review RV-items-1.3 H4)
- Finding: "the opening the most other openings fit inside" (same box after a turn or flip, with room to spare) found
  the key 36 % of the time (45 % at two in all and 1 + 1 + 1, 39.5 % at near fits; bound 30 %).
- Cause: the key came first and its hidden parent was a change of it. A feature cannot shrink below its least size,
  so the parent and its children were more often cut deeper than the key, and the key held them.
- Fix (js/ex/openings/gen.js):
  - build() and buildBand() draw the parent's features first and the key as one of its children, exactly as the
    siblings are drawn (one change that keeps the corner count, a second one four times in ten). A key whose solid
    fails the sight or interaction check is drawn once more (on the band up to twelve times) before the solid is.
  - The foil chooser holds two more rules: "contains the most others" (weight 3, never aimed at the key) and "fits
    inside another" (weight 2, aimed at it one time in ten). It computes each candidate's eight turned grids once.
- Results:
  - node openings 388/0. "Contains the most others" 10.2 % above the band and 27.5 % on the band; "fits inside
    another opening" 13.3 % and 25.4 %. Both are now bounded in tests/node/openings.test.mjs (the second was reported).
  - shortcut-levels (openings) 209/0: every level within chance + 10.
  - A 1,296-item sample by features level: 30.6 (216 starter items; 27.5 on the test's 1,728, 25.7 on another 648),
    16.1, 15.3, 8.5, 6.4, 7.1 %; by foils level 9.5, 15.9, 16.6 %.
  - The starter band stays nearest the bound for a structural reason: a slanted cut's only relative on its own box
    is the same cut two sizes apart, and the two always nest. On band items with a slanted cut, "contains the most
    others" is 33 % and "fits inside another" 35 % (324 items each); notches 15 %, steps 25 %.
  - Generation: 4.07 attempts per item (3.94 before), no fallback in 10,368 items. p95 at the hardest levels is
    13.8–15.3 ms CPU (bound 20). harness_openings 215/0, phones.py zoom 47/0; section, firstband, formats, overlap 686/0.
- Items change at every level, foils levels 0 and 1 included (the parent-first order). Version 4 has never been
  published (test builds 1.3.0-test.1 and .2 carry version 3), so it needs no new version.
- Tutorial seeds: Watch 13; Try 6, 2, 6 (its worked example 2), 5. lib.TUTORIAL updated. The guide's figure
  ex14-openings (tools/shots.py, seed 7) shows a new item: reshoot.
- Superseded above: "fits inside another opening" is no longer only reported.

### Proposed DECISIONS line (item 5, follow-up)
- 2026-12-11 (P2-D, Openings version 4; item review RV-items-1.3 H4): the key is drawn as one of its hidden
  parent's children, the same way as its siblings (the parent first), and the foil chooser holds "contains the most
  others" (never aimed at the key) and "fits inside another" (one time in ten). Both rules are bounded at chance + 10:
  10.2 and 13.3 % above the starter band, 27.5 and 25.4 % on it (its slanted cuts nest by construction), every level
  within the bound. Items change at every level of version 4, which has not been published.

## Form version 4: one camera height per item (the lead's job of 2026-12-15; written 13:02 UTC)
- Finding (a player's screenshot): on a starter item the key, seen from 60°, looked flatter than the pattern, and a
  wrong-size solid beside it, seen from 35°, looked closer to the pattern's proportions. randomView drew each
  picture's height on its own; upright edges show at 0.82 of their length from 35° and at half from 60°.
  74–77 % of starter items mixed the two heights, and in about a third the key was at 60° beside a wrong-size solid
  at 35° (the lead's count, 500 seeds per cell).
- Change (js/ex/form/gen.js, version 3 → 4; dims and levels unchanged, so stored levels need no rebase):
  - keyView draws the key's picture and with it the item's one height; every other picture uses it (randomView
    takes the height).
  - Wherever a wrong-size solid is dealt (sizeFoils: the starter band, the plain kind, the marked kinds' foil level
    0) the height is 35°. The one exception is a solid with no clear 35° picture at the level (every view tried,
    anyView): then the whole item is seen from 60°. An upright wedge has a clear 35° picture in only 16 of 100
    solids; with 35° strictly, marked wedge-and-pyramid items at foil level 0 needed the fallback (2 in 1,008 items).
  - Elsewhere (marked kinds, foil level 1) the item draws 35° or 60°, and the other height if the first gives no
    picture.
  - The validator checks both rules: one height per item; 35° at those levels unless the solid has no clear 35°
    picture.
- Results on the test's 10,080 items:
  - One height in every item.
  - At the levels with wrong-size solids, 353 of 6,480 items (5.4 %) are seen from 60°, all of them solids
    without a clear 35° picture: upright wedges and pyramids 327, upright triangular prisms 23, L-, T- and
    U-prisms 3.
  - Starter band at 60°: 11 of 360 (boxes and prisms), 55 of 360 (wedges and pyramids), 0 and 1 of 360 above that.
  - Marked kinds at foil level 1: 47.5 % at 60°.
  - No fallback in the test's 10,080 items.
- Tests:
  - node form 189/0, which covers the band's 2 × 2, the camera checks and timing (formats 76/0 in the same run).
  - shortcut-levels (form) 209/0. One cell was flagged inside two standard errors: "the smallest solid" on the
    plain kind at L-, T- and U-prisms, +11.7 on 360 items. It is 33.7 % on 900 items now and 33.3 % before the
    change, so it is not new.
  - Generation p95 at most 10.0 ms (8.7 before).
  - harness_form 263/0 (show me's fold-up lands on the key's picture, as it uses the key's own height);
    fit.py --ex form 16/0; phones.py dat 33/0.
  - Screenshots at 390 × 844 of six starter items and one plain item, all 35°. In the two viewed (a triangular
    prism and a box), the key and the same-size mark foil read at the pattern's proportions, and the wrong-size
    solids read clearly longer or shorter.
- Tutorial: the Watch (5) and Try 1, 2 and 4 (12, 14, 250) keep their seeds. Try 3 33 → 5 and its example 51 → 14
  (wrong sizes twice the pattern's, two other kinds each showing a face the pattern lacks). Every tutorial picture
  is from 35°. lib.TUTORIAL is updated.
- Figure to reshoot: ex19-form (tools/shots.py, seed 7, solid 1, marks 2, view 1, foil 1): its item changes.

### Proposed DECISIONS line (Form version 4)
- 2026-12-15 (P2-D, Form version 4; a player's screenshot): every picture of an item is seen from one camera
  height. Before, each picture drew its own (35° or 60°), which mixed the heights in 74–77 % of starter items and
  showed the key at 60° beside a wrong-size solid at 35° in about a third. The height is 35° wherever a wrong-size
  solid is dealt (starter band, plain kind, marked kinds at foil level 0), unless the solid has no clear 35° picture
  (then 60° for the whole item: 5.4 % of those items, mostly upright wedges). It is 35° or 60° per item elsewhere.
  The validator checks both rules. Shortcut levels and the band's 2 × 2 are unchanged within noise.

## Form version 4, part 2: isometric pictures wherever wrong sizes are dealt (the lead's job of 2026-12-15; written 13:36 UTC)
- Finding (fresh player g10): one height per item still lost a starter item. Each picture had its own turn, and 30°
  off an axis the two level axes are drawn at 0.91 and 0.71 of their length; seen end-on, the key looked shorter
  than the pattern while a longer wrong-size solid looked nearer to it.
- Measured first (480 items each; the share where a same-kind wrong-size solid is drawn nearer the pattern's
  proportions than the key: the three extents along the solid's axes as drawn, centred log ratios against the
  pattern's, summed). Version 4 as committed (281db25): band 9.2 %, plain 17.9 %, marked kinds at foil 0 22.5 %; the
  key's mean distance 0.34. Now: 0, 0 and 0 %; the key's mean distance 0.08 to 0.10.
- Change (js/ex/form/gen.js, view.js; Form stays version 4):
  - A third camera, ISO: azimuth 45°, elevation 35.26°, used only at quarter turns. All three axes are drawn at
    0.816 of their length. Each camera has its own right-hand vector (RIGHTS; the view's drawing and fold-up use it).
  - Wherever a wrong-size solid is dealt (sizeFoils), every picture of the item is isometric.
  - Not followed from the proposal (a solid with no clear isometric picture gets another foil kind instead): the
    starter band's 2 × 2 and the plain kind are built from wrong sizes. Upright prisms on a triangle, pyramids and
    wedges show two faces, not three, from the isometric camera at every quarter turn (100 %, 100 % and 93 % of
    them), so dropping them would leave no upright wedges or pyramids on the band and no prism for Try 2.
  - Instead, such a solid is drawn from a 35° or 60° turn near its own proportions (truestView: random among the clear
    views within 0.1 of the best). Every wrong-size solid of its kind whose proportions differ is then drawn farther
    from the pattern's proportions than the key, by 0.1 or half its own difference (sizeGap). The validator checks
    isometric where the solid allows it, quarter turns, and that gap.
  - The plain kind: the isometric pictures pushed "the smallest solid" to 38 % on L-, T- and U-prisms (32 % before;
    small sizes had more room to grow than to shrink). resized() now grows or shrinks as often, and the plain
    chooser weighs "most like the others in its sizes" 4 (was 1).
- Results on the test's 10,080 items:
  - 83.9 % of the 6,480 items with wrong sizes are isometric. The rest: upright wedges 339, pyramids on a side 194,
    upright pyramids 178, upright prisms on a triangle 153, prisms on a triangle on a side 93 and upside down 60,
    upside-down trapezoid prisms 14, upright U-prisms 10.
  - No fallback (at most 20 attempts). Generation p95 at most 11.4 ms.
- Tests:
  - node form 190/0 (with formats 471/0), which covers the band's 2 × 2, the camera, isometric and gap checks.
  - shortcut-levels (form) 209/0, with no cell inside two standard errors. The plain kind's highest cells on
    1,800 or 900 items: "most like the others in its sizes" at foil 1 34.2 % (33.1 before), "least like the others
    in its sizes" at foil 0 32.2 %, "the smallest solid" on L-, T- and U-prisms 31.6 % (32.4).
  - harness_form 263/0 (the fold-up lands on the key's picture), fit.py --ex form 16/0, phones.py dat 33/0.
  - Screenshots at 390 × 844: isometric boxes read at their own proportions. A starter prism on a triangle is drawn
    near end-on, and its wrong-size solids side-on, clearly longer.
- What is left: on upright prisms on a triangle the clear views are near end-on, so the key's own length still reads
  short beside the pattern, although every wrong-size solid is drawn farther off. To end that, allow a two-face
  isometric picture for those solids (against "three faces seen") or keep them off the levels with wrong sizes
  (changes Try 2). That is the lead's call.
- Tutorial seeds: the Watch 5 and Try 1 12 (isometric boxes); Try 2 14 → 1 (the band's prism, at its nearest clear
  view); Try 3 → 3 with its example → 7; Try 4 → 137 (isometric). lib.TUTORIAL is updated.
- Texts for the lead: the CHANGELOG and guide lines on Form version 4 ("one camera height per item") should say:
  every picture of an item shares one camera, isometric wherever wrong sizes are dealt. ex19-form (marked kind, foil
  1) keeps version 4's views.

### Proposed DECISIONS line (Form version 4; extends this morning's)
- 2026-12-15 (P2-D, Form version 4; a fresh player): wherever wrong-size solids are dealt, every picture of an
  item is isometric (azimuth 45°, elevation 35.26°, quarter turns), so the key is drawn at the pattern's own
  proportions. A solid with no three-face isometric picture (upright prisms on a triangle, pyramids, wedges; 16 % of
  those items) is drawn near its own proportions, and every wrong-size solid of its kind is drawn farther off than
  the key. Items with a wrong-size solid drawn nearer the pattern's proportions than the key: 9.2, 17.9 and 22.5 % on
  the band, the plain kind and the marked kinds' foil level 0 before, 0 % after. The plain kind's resizes grow or
  shrink as often.
