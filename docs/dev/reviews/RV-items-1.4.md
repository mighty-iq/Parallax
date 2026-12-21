# RV-items-1.4: independent item-validity review (elite levels, Rotate's figure kinds)

Reviewer: an agent that did not build Parallax. Tree: `build`, working copy as it stood on 2026-12-18 UTC (HEAD moved while I worked; no file of the app was
changed by me). Written 2026-12-18 11:50 UTC.

Method. Items came from each exercise's own `def.generate(PX.rng(seed), params)` in the node test context (`createContext` of tests/node/run.mjs), over every
level cell with hashed seeds (Rotate: 14,400 items per variant, elite 12,000 + 9,000; Spin elite 12,600 + 12,600, ordinary Spin 18,000 as a baseline; Form elite
10,800 over 27 cells at n = 400 per cell). Keys were re-checked with code I wrote that never calls the exercise's validator or `lib` checks: exact-integer
proper/improper congruence over the 48 signed permutations for cube figures, a polygon isometry check for Spin, my own symmetry-group finder and mark mapping for
Form. Cues are my own, run per cell; a cue that picks the highest score shares ties. "Bound" is chance + 10 points unless DECISIONS names a scoped cap (18 Dec: cube
pick "most alike pair" 45 %; cube same/mirror 2D distance 85/67/60 % by angle level, same pair cap for the kinds' pick form). Mutation tests (21 injected faults in Form
items) were all caught by my checks. Scripts stay outside the repository.

## Findings

Counts: 2 high, 4 medium, 8 low. No wrong key, no second right answer, no achiral figure and no failed chirality was found on any item I checked.

### High

H1. **Rotate kinds, pick form: "the two options nearest the reference by picture" finds the copies on horizontal-axis turns.**
js/ex/rotate/gen.js (kinds, `tubes-pick`, `branched-pick`, `balls-pick`). Cue: the two options whose projected cell centres lie nearest the reference's (mean
nearest-neighbour distance); chance 16.7 %, bound 26.7 %, no scoped exception covers this cue (the DECISIONS cap is on "most alike pair"). Cell axis 1 (horizontal),
angle levels 0 to 3, n = 400 per cell: tubes 53 / 53 / 47 / 47 %, branched 69 / 64 / 65 / 47 %, balls 64 / 58 / 55 / 48 %. Pooled by angle level 0 / 1 / 2:
tubes 30.5 / 33.0 / 27.1, branched 34.6 / 32.8 / 28.8, balls 30.0 / 30.4 %. The builders' tests read 11 to 19 % because their metric (role-blind tolerance) differs
from the mean-distance one; a Hausdorff-type distance reads about 15 % so the cue depends on the metric, and a player judging overall likeness uses the mean.
The ordinary cube pick has the same cue at 77 to 78 % on the same cells (pre-existing, unscoped), so the kinds inherit rather than fix it.
Repro: v=tubes-pick, params angle:0 axis:1 cubes:3, seed 425219 shows two look-alike pairs. Fix: apply the role-blind tolerance to the mean-distance metric in the
generator's rejection rule, or raise the minimum turn on axis 1 for pick forms; add this cue (mean distance, per cell) to tests/node/rotate-kinds.test.mjs.

H2. **Form elite, foil level 0 (cells e2 to e6): the option whose marking equals the odd-sized option's marking is the key, 100 %.**
js/ex/form/gen.js (foil level 0 around lines 850 to 860; `sizeFoils`). At foil 0 the options are the key, two mark foils and one wrong-size solid that carries the
key's marking. Rule: find the option with odd proportions, pick the other option showing the same marking. 960 of 960 items (80 per cell over the foil-0 cells)
resolved, with exactly one such pair on every item. It needs no pattern reading, only comparing the options with each other (proportions, then marks), so it is a cheap
heuristic in rule 5's sense. Not tested by the builders ("like the others" reads 34 %, a Hamming-style version of the same fact at 49 %). Whether ordinary Form
foil 0 has the same structure I did not measure; its "like the others" cue reads 46 to 48 %, which suggests it does. Repro: loop `def.generate` over `EL.candidates(def)`
with `foil: 0` and compare `options[].marks` and `options[].solid.dims`. Fix: let the size foil carry a mark foil's marking on some items (or a third, new marking),
so the odd-sized option's twin is not always the key; add the cue to elite-form.test.mjs.

### Medium

M1. **Kinds, same/mirror, 20° turns, smallest figures.** Cue: mean nearest-neighbour picture distance with the best threshold (2-fold cross-validation). Cubes level 0,
angle level 0, n = 400 per cell: tubes 79 %, branched 82.5 %, balls 86 %; pooled over angle level 0 (n = 1,600) 61.1 / 64.6 / 61.2 %. Angle level 1 (40°) at most
55 %. The builders' metric reads 53 to 56 %. Ordinary cube same/mirror at 20° reads 83.1 % pooled (scoped cap 85 %); the kinds fall under that cap pooled but have
no scoped line of their own, and the cells above are over the generic bound. Fix: scope with a cap per cell, or minimum 40° for the smallest figures.

M2. **Spin elite e1/e2 four-option picks: "the two most unlike pictures are the copies/mirrors" reads 36.0 % (e1, n = 1,800) and 37.0 % (e2, n = 2,700)**, bound 26.7 %.
A partition (two pairs) is recovered in 72 % of items, so a guess between the pairs gives about 36 %. Ordinary Spin pick has the same cue at 37.2 % (n = 9,000), so it is
pre-existing; the builders' tests cover odd-one-out and most-alike-pair, not "most apart pair". Fix: add the cue and scope or flatten it.

M3. **Spin elite e3, five options with 1 / 2 / 3 copies (n = 3,600).** With the number of copies unknown, a fixed guess hits about 20 % (guess one copy: the lone copy
is the most unlike option in 93.4 % of k = 1 items) or 24.1 % (guess three: the three most alike are the copies in 61.5 % of k = 3 items), against a guess rate of 4 %
(bound 14 %). A partition solver recovers the classes in 42 % of items. Fix: make the pool of options for k = 1 and k = 3 less separable (the odd option differs less
than the others differ among themselves), or accept it as scoped with a cap.

M4. **Form foil level 0, marks-Hamming "most like the others" 49 % in every foil-0 cell (e2 to e6; chance 25 %, bound 35 %), pooled 36 to 37 % at e4 to e6.** Same
cause as H2 (the key and the size foil share a marking, so the key has a twin). Ordinary Form foil 0 reads 46 to 48 %, so pre-existing. Fix as H2.

### Low

L1. Scoped pair cap (45 %, "most alike pair", my metric) is exceeded in single horizontal-axis cells at n = 400: tubes-pick a5x1 49.5 %, branched-pick a5x1 51.0 %,
cube pick a5x1 52.8 %. The cap is metric-dependent; pooled by axis it holds (cube 42.8, tubes 41.6, branched 42.8, balls 34.3 %).
L2. Ordinary cube same/mirror per angle x axis cells exceed the per-angle caps (a0x1 92.3 %, a1x1 82.5 %, a2x1 67.5 % against 85 / 67 / 60); pooled they hold. Pre-existing.
L3. Spin e1 same/mirror IoU cue 59.9 % pooled (n = 1,800), at the bound; e2 55.7 %; ordinary 52.5 %.
L4. Rotate elite apart-pair cue about 25 to 30 % in some e2/e3 cells (pooled 24 to 26 %), near the bound; same/mirror Hausdorff 62 % in e3/a8 and e4/a8 (n = 400).
L5. One fallback item in 14,400 `branched-pick` items (params angle:0 axis:1 cubes:0, one seed of mine, about 1 in 400 in that cell).
L6. js/ex/rotate/learn.js: the branched demo (seed 6) is a mirror and its key is right, but the cells that differ are the trunk's end cubes, not the side branch as
the code comment says. Comment only.
L7. js/ex/form/learn.js: tips `elite-compound` ("a box with a pyramid or a hipped roof") and `elite-faces` ("every other face runs between the end faces") match by
level only, so about 49 % of e5/e6 items (prisms: e5 1,221 of 2,400; e6 1,202 of 2,400) can show a tip that does not describe them. Fix: match on the solid's kind.
L8. End-cube visibility, my own ray-cast: minimum 0.22 on one elite item (seed 425219, angle 6 axis 3 cubes 3 elite 3) against the builders' END_FRAC 0.30 (a single-item
minimum against a rule on a different measure). Branched-pick worst-end item (seed 425219, angle 3 axis 1 cubes 2): options 1 and 3 render near edge-on, almost planar
S/Z shapes with weak depth cues. Minimum picture distance among an item's pictures is under 0.15 in at most 1.4 % of items per variant.

## Checked and found sound

- Keys, chirality, uniqueness: 0 key errors, 0 achiral figures, 0 chirality failures on all Rotate variants (ordinary, tubes, branched, balls, same/mirror and pick,
  elite); Spin ordinary and elite 0 bad; Form elite 0 bad (net coverage, area, edge lengths, hinges, overlap, marks of the key equal the pattern's, no foil equal to a
  symmetry image of the key's marking).
- Structure: tubes are paths with two ends; branched blocks are trees with one junction and three ends; balls are trees (angles 90 and 180 on the cubic lattice, 109.5
  only on the diamond one); no contact between non-neighbours.
- Elite Rotate settings: 12 / 14 / 16 cubes; five arms in about 40 % from e3; equal end arms in 100 % at e4/e5; copies 20 / 40 / 40 % for k = 1 / 2 / 3; the axis is
  at least 30.7 degrees from the line of sight, horizontal and lattice directions. Form's chain claim holds: closest shaded and half marks lie exactly 3 / 4 / 5 folds
  apart at e1 / e2 / e3 and up. Wrong options ruled out by exactly one clearly seen face: 58 to 76 % (ordinary 57 to 85 %).
- Rule 5 on Rotate elite: every cue at or under chance + 10 apart from L4. Form's other cues at most 33 %.
- Leakage: digests of ordinary items byte-identical to the 1.3.0 tag (Rotate ca8161247bc0, Spin 39f44ac96e5c, Form 803ed1a080b5 on one in six level combinations, Daily
  fbae5b2eb893 over 500 days, Climb 7d2dec490c18 over 80 weeks x 3 attempts x 6 rungs). 5,440 Daily and Climb items: none with a kind or elite param. A mode simulation
  with the elite switch on and a strong learner: Path, Speed, Threshold, Daily, Climb and Check dealt 0 elite and 0 kind items; Train and adaptive Free play deal them
  (intended); kinds reach Train with elite off (33 of 291 Rotate items) and not at the top with elite on (by design).
- Depth cue of the kinds is no worse than the cubes; elite is better.
- Demos: Rotate samediff seeds 4 (same) and 7 (mirror), tubes 34, branched 6, balls 21; Spin seeds 2 and 9; the Form demo: all produce the key the text claims (L6 aside).
- Pictures at 360 x 640 and 1366 x 768 (a subset I looked at): elite five-option figures are small (about 6 px per cube in options at 360 wide) but legible; Spin e3
  and Form e6 ("from below": near cap on top, consistent with a camera below) look right.

## Could not check

- Human legibility beyond the screenshots I looked at (7 of 57 viewed closely); 390 x 844; the real perspective and fog look on a device; keyboard play; the elite
  switch and offer UI (not an item question).
- The builders' picture-distance metric exactly: mine differs, which is why H1 and L1 depend on the metric.
- Ordinary Form digest was sampled (one in six level combinations); visibility of end pieces on tubes and balls uses approximate geometry.
- The builders' own tests (elite-items, elite-form, rotate-kinds): started, but the run had not printed its summary when I stopped; the earlier run of elite, kinds-deal
  and mix tests (442 checks) passed.

## Re-check, 2026-12-21

Tree: an export of `build` at 98683b7 (Rotate version 2, Spin's elite change, Form version 5). The same scripts as above, fresh seeds where the generator changed. The
`def.excludes` hook is not built at this commit, so I generated the cells DECISIONS names (Rotate pick on the horizontal axis and at 160 to 180 degrees vertical,
branched same-or-mirror at 20 degrees horizontal, ordinary Spin's pick) and list them as excluded, not as findings.

### First report's findings

| id | state | now |
|----|-------|-----|
| H1 | fixed in dealt cells | "two nearest the reference" by mean distance, pooled by axis at most 18.2 % (chance 16.7); worst dealt cell 26.5 % (tubes-pick, 20° about the picture axis, n = 1,500, bound 26.7). Was 47 to 78 %. 5,000 dealt items per pick form. |
| H2 | fixed | Twin of the odd-sized option is the key in 30.7 % of elite foil-0 items (295 of 960) and 34.3 % of ordinary ones (n = 6,000); was 100 %. A third is the floor DECISIONS states. |
| M1 | fixed pooled, the rest scoped | Same-or-mirror: pooled over axes and figure sizes at most 55.5 % at 20° or 40°; worst single cell tubes 63.0 %, branched 66.5 % (20° horizontal, the excluded cell), balls 62.0 % (n = 200). Inside the scoped caps. Was 79 to 86 %. |
| M2 | fixed for elite; ordinary excluded | Elite deals no four-option picks now (levels 1 and 2 are same-or-mirror). Ordinary Spin pick still reads "most unlike pair" 36.8 % (n = 4,500): the excluded form. |
| M3 | fixed | Five options, number of copies unknown, best fixed guess 13.8 % (bound 14; was 20 to 24). With one copy and k known the lone copy is the most unlike option in 67.8 % (was 93). k known, per cell (n = 800): width, height and aspect closeness 22.9 to 23.4 % at 180° against 22, about 1 point over: Low. |
| M4 | fixed | "Like the others" by marks 16.3 % in foil-0 elite items; its reverse 34.1 % (worst cell 38.7 %, n = 300), inside chance + 10 plus two standard errors (40). |
| L1 | fixed in dealt cells | Worst dealt "most alike pair" 26.0 % (cube pick, n = 200); the 38 to 50 % cells are all excluded ones. |
| L2 | fixed | Cube same-or-mirror per angle × axis cell at most 61 % (n = 200). |
| L3 | fixed | Spin elite e1 outline overlap 51.9 and 52.9 % (n = 800), was 59.9. |
| L4 | fixed pooled | Elite Rotate: five-option picks, k unknown, best guess at most 7.1 % (bound 14); four-option pooled at most 25.5 % (bound 26.7); same-or-mirror cells at most 59 %. Single cells of 200 items reach 30 %, which is sampling spread. |
| L5 | changed | branched-pick 0 fallbacks in 7,200. Branched same-or-mirror 5 in 7,200, all 5 in the excluded cell (20° horizontal, 5 of 200). No other Rotate, Spin or Form fallback. |
| L8 | unchanged | End cube of the reference: minimum 0.22 on my ray-cast; under 0.30 in 12 of 7,200 same-or-mirror, 20 of 7,200 pick and 8 of 6,000 elite items. Low, a different measure from the builders'. |

### Rule 4 on the changed generators

- Rotate: 7,200 items per form (cube, tubes, branched, balls; same-or-mirror and pick) and 6,000 elite: 0 key errors, 0 achiral figures, 0 chirality failures.
- Spin elite: 7,200 items, 0 bad. Ordinary Spin: 9,000, 0 bad.
- Form: 8,100 elite and 28,800 ordinary foil-0 and foil-1 items, 0 bad.
- Minimum picture distance among an item's pictures is under 0.15 in at most 0.3 % of dealt items on any Rotate form (first percentile 0.18 to 0.27).
- Form foil level 1 (unchanged from version 4) has one cell at 40.25 % on the reverse "like the others" (n = 300, pooled 28.7 %): at the edge, Low.

### New

N1 (Low). **Balls and sticks pick, 40° about the picture axis: "the two most unlike pictures are the copies" reads 30.3 %** (n = 1,500; chance 16.7, bound 26.7;
no scoped line). The other three pick forms sit at the bound in the same cell (cube 26.6, tubes 27.3, branched 27.2 %). Repro: `balls-pick`, angle level 1, axis
level 2. Fix: a per-cell cap with a DECISIONS line, or hold the pair rule on the picture axis from 40°.

### Excluded cells, measured for the record (not findings)

- Rotate pick on the horizontal axis and at 160 to 180° vertical (2,200 items per form): "most alike pair" 29 to 36 % pooled, up to 50 % (40° to 60° horizontal);
  "nearest the reference" at most 17.1 % pooled.
- Branched same-or-mirror at 20° horizontal: distance from the left picture 66.5 % (n = 200), 2.5 % fallbacks.
- Ordinary Spin pick: "most unlike pair" 36.8 %, the same as before.

The hook that keeps these cells from being dealt is not in 98683b7, so whether Train, Free play, the Daily and codes skip them is **not checked**.

### Leakage and tutorial data

- Ordinary Spin items are byte-identical to 1.3.0 (same digest). Rotate (version 2) and ordinary Form (version 5, foil 0) differ, as intended. The Daily's and the
  Climb's item lists (which exercise, settings and seed) are identical to 1.3.0 over 500 days and 80 weeks, with no kind or elite setting in 5,440 entries. Because
  the lists hold seeds, the Rotate items of the running epoch are now drawn by version 2. I did not rerun the mode simulation.
- L6 fixed: the branched demo (seed 20) highlights the side branch. All Rotate, Spin and Form demo seeds still give the answer they claim.
- L7 fixed: the Form tips `elite-compound` and `elite-faces` are now matched by the solid's kind.

### Phone size

Ten items in the dev harness at 360 x 640, looked at: cube pick and same-or-mirror, the branched, balls and tubes picks, elite five-option Rotate and Spin, Form
elite 3 and 6, ordinary Form. All decidable as drawn. Elite five-option Rotate figures are still small (the harness has no Enlarge button), and half-face marks
on Form's narrow faces at elite 3 are the tightest reading in the sample.

### Could not check

- The `def.excludes` behaviour (not built at this commit), the Enlarge sheet and the elite screens in the app, real devices.
- The builders' tests: not rerun.
- "Less its flip's" variants of the same-or-mirror distance cue, which the scoped caps also name: my solvers do not have them.
- Single cells of the large tables hold 200 to 300 items; readings within a few points of a bound can be sampling spread.

Re-check counts: 0 HIGH, 0 MEDIUM open in dealt cells; 1 new LOW (N1); L8 unchanged.

## Never-dealt settings, 2026-12-21

Tree: an export of `build` at d743a8b, compared with 98683b7 and, for the pick form's share, with 1.3.0 (6a0bfb1). My own scripted players and my own reading of
the left-out settings (DECISIONS 18 Dec); the builder's tests and `lib.excluded` were not used to judge a dealt item.

**Result: no finding.** About 201,000 Rotate and Spin items dealt, none in a left-out setting.

Players: new, and at levels 15, 55 and 99 without elite levels, 55, 99 and 118 with them; each also with Your Train mix narrowed (Rotate's kinds all off, only
branched blocks, only bent tubes, with Spin, Rotate and Fold the only exercises left in). Rotate and Spin items counted:

| mode | items | left-out |
|---|---|---|
| Train (also Today's plan), mixed and pinned | 53,341 | 0 |
| Path | 62,280 | 0 |
| Speed, default and by form | 56,790 | 0 |
| Threshold (spin-deadline), default and by form | 3,360 | 0 |
| Free play adaptive, default and by form | 9,520 | 0 |
| Free play fixed: every angle x axis of every form, elite switch on and off | 3,024 | 0 |
| Daily, epochs 1 to 3 (2,000 days and 120 played) and epoch 4 with a date set (3,000 days and 120 played) | 7,713 | 0 |
| Climb, 600 weeks x 3 attempts x 8 rungs x 2 | 5,296 | 0 |

- Challenge codes (js/ui/share.js): all 225 left-out ordinary Rotate and Spin settings are refused with a plain sentence when written by hand; `create` never
  makes one; all 1,017 allowed settings come back exactly as asked. A 1.3 code for Spin's pick form is now refused too (Spin keeps version 1).
- Free play fixed: all 288 allowed requests (one cube level) were served as asked; left-out requests were served another setting. Speed, Free play and Threshold asked for Spin's
  pick form with the switch off serve same-or-mirror.
- Elite Spin's five-option picks are still dealt with the switch on: 714 in the mixed Train runs, 705 pinned, 264 in adaptive Free play.
- Rotate's pick form, same scripted players on each tree: Train 28.3 % of Rotate items (1.3: 32.1), Path 22.3 % (24.5), adaptive Free play 26.1 % (30.9).
- Ratings: difficulty, guess rate and code of all 1,281 ordinary and elite cells are unchanged from 98683b7; shown level, range and named settings agree at 1,288
  rating points; 12,000 answers replayed through `est.rate` on both trees (left-out cells included) give identical records in all 80 runs. The settings named for a
  level are never left-out ones (1,280 readings).
- Nothing hung or fell back: slowest `next()` 20 ms, 15,437 modes-run items plus 1,333 others generated with 0 fallbacks (slowest 149 ms, on this shared machine); no session
  failed to end and no hook error. The only "unavailable" answer was Speed for a new player, as intended.

Not checked: the screens (the Free play grid's "not offered" marks, Library words, the plateau and share screens), since I drove the engine and share.js only.
Note: a result from an elite five-option Spin item shared as a challenge becomes a same-or-mirror code, as codes hold no elite level.
