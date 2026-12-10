# P3-G: Glimpse (closure speed), v1.3 part 3

Builder P3-G. Scope: docs/dev/v1.3/PART3.md ("P3-G"); design source docs/research/v1.3/R3-new-exercises.md §2.5 (with §2.4, §5, §6). Times UTC.

## Plan (20:35)

1. The icon set (in js/ex/glimpse/gen.js, its own section): 40 everyday objects in 10 drawing families of four look-alikes, each a small parametric drawing (outlines as polylines, parts tagged, the telling parts named), drawn from a stored parameter vector so the validator can redraw the exemplar. A contact sheet of exemplars is checked by eye before the exercise is built on it.
2. The exercise: generator (pose, contour fragments, clutter, names), independent validator (fragments on the redrawn outline, kept share, an ideal observer that fits every distractor's exemplar bank to the fragments), score, shortcut solvers, difficulty dims with a starter band.
3. learn.js (rules card, Watch, Try with assist, strategy cards, tips, captions, bridge), view.js (timed glimpse with a mask, names after it, reveal, show me from the ideal observer's fits), css.
4. Tests: node (10,000+ seeds, validator, shortcut solvers per level, timing, learn data, Daily and Climb pools), harness e2e, fit.py sizes.
5. Shared files, small edits: index.html, js/ui/library.js (settings phrases, "new in 1.3"), js/ui/overlap.js (overlap note). Requests for the lead: Progress's CS row, home.js catalog line, anything else.

## Commits

- 4c1453a the icon set and the generator; 94a0399 EX-22 (Steer is EX-21) and no session guard; e70fb5e Library (settings words, new in 1.3) and the test-overlap note (naming broken pictures); 7e5d67f the player's files (learn, view, css), node and browser tests, index.html, the similar-shapes sets, three drawings fixed; 460d4f0 the Watch shows the names throughout, 64 px word buttons on desktop, the test's spread checks scale with short runs.
- The lead's commit for Glimpse (requests.md, 21:38): home.js CATALOG line, WEIGHTS 90, bets.test MAIN, daily.js pre-epoch pool (3a82b86).

## Log

- 20:20 start; read PART3, R3 §2, EXERCISE-GUIDE, ARCHITECTURE, Hidden and Span as models, the player's present/respond path, the session guard (js/engine/select.js), the Daily's frozen pools.
- 21:15 the icon set and the generator (js/ex/glimpse/gen.js), built outside the repository first (/tmp/p3g/dev) and moved in once it loaded. Contact sheets of every drawing checked by eye (8 exemplars each); fixed: kettle spout, candle drip, hammer and axe heads, saw blade, shovel and ladle sizes, flower petals, the bus (a tall box, so its window row no longer lies on a car's cabin), the tractor, cutlery heads (larger: at the plate's scale a spoon's bowl and a fork's tines differed by a few pixels), and strokes that lay on one line in a drawing (tractor roof, bed mattress, turtle shell base, castle merlons, sofa arms, flower petals, ice-cream hatch ends, truck window).
- The ideal observer took four rounds (numbers from /tmp/p3g/dev/t2–t15.mjs, 120–480 fragment sets per row):
  1. a directed chamfer fit alone (mean distance of the fragments to a reading): shapes with dense lines (a fork's tines, a wheel's spokes, a bus's windows) explain their look-alikes' fragments;
  2. the mean is dominated by parts look-alikes share (wheels, handles, rims): replaced by the share of points farther than 6 units (outliers);
  3. a reading must also predict ink where ink is: coverage of its outline at least 0.6 of the kept share, of each major part at least 0.5;
  4. and no long unseen stretch: in units of the mean gap it rejected too many same-category readings (bank exemplars differ in proportions), so 120 units plus one mean gap.
  Final rule (outliers ≤ 20 % of 64 points, coverage ≥ 0.6 k, parts ≥ 0.5 k, unseen run ≤ 120 + gap): a reading of the object's own bank fits 0.87 (kept 70 %), 0.92 (42 %), 0.88 (24 %), 0.91 (42 %, turned up to 30°), 0.88 (24 %, turned up to 90°); look-alikes 0.011, 0.017, 0.019, 0.031, 0.039; other families 0 in every row.
- Generation time (warm banks, best of 3 × 150 items, shared machine): p95 CPU 15.9 ms at the hardest setting, 9.3 ms with names of different shapes. A category's bank takes about 15 ms the first time it is needed.
- 21:25 EX-21 → EX-22 (Steer had EX-21), on its own commit as the lead asked. The session guard dropped (no lib.sigOf, below).
- 21:40–22:20 rule 5 at the similar-shapes level (the lead's message of 21:40): sets from the classifier's feature space, two generator-side equalisations tried and dropped; numbers below.
- 22:00–22:20 three drawings fixed where two lines ran within half a unit for a stretch (the validator's overlap rule; 6 items of 10,350): the car's wheel arches rose above the bonnet's line on low bodies (body height now at least the wheel radius + 5), the snail's body line ran along a turn of the shell's spiral (the shell now sits on the back with a small gap, the head clear of it), the windmill's sails ran along the cap and the tower (the cap is now a dome centred on the hub, so the sails cross it square, and the sails keep 11° or more from the tower's sides). Every one of the 10,350 pool items now validates.
- 22:25 the Watch: fit.py at 360 × 640 needs the answer controls on screen during the demo; the names now show from the first caption (as at the untimed level, where they show with the picture). Desktop 1366 × 768: the hardest item's names fell 12 px below the screen on a new kind's first item (header, the new-kind line and a tip above the plate); word buttons are now 4rem (64 px) on desktop and the plate keeps to min(23rem, 100vh − 25rem).

## Decisions (proposed DECISIONS lines, for the lead to append)

- 2026-12-10 P3-G Glimpse (EX-22): closure speed (CS), bet variety, format glimpse:fragments-to-name, not in the Daily, the Climb or the Spatial Check (PART3.md; the epoch pools stay frozen). Line icons of 40 everyday objects in 10 drawing families of four, each drawn by Parallax from 16 stored numbers (proportions, part shapes and optional parts vary), so no picture repeats; no copied icons, fonts, clip art or test pictures (rule 3; R3 §2.4); the validator redraws the exemplar from item.u.
- Fragmentation: an on/off process along the resampled outline (on stretches 18 × U(0.5, 1.5) units, off stretches sized for the kept share, a random phase), ends moved until the share is within 0.4 %, no piece under 8 units of arc; each telling part keeps 45/35/25 % of its length at the first three kept levels and nothing is guaranteed at the top two. Reason: even contour deletion as in the classic fragmented-picture work without its drawings, and R3 §2.5's rule that a telling part survives to the middle levels.
- Exposure (the `glimpse` dim): until the answer, then 3, 1.5, 0.8 and 0.5 s followed by a mask of other objects' strokes; never under 0.5 s; the swap to the mask is timed from the painted frame like Pattern Memory's and a late frame voids the trial. Reason: rule 7 (a dropped frame on a phone must not decide an item) and one onset per item (rule 8).
- Dims and steps [DJ]: kept 70/55/42/32/24 % (0.55 logits a level), glimpse 0/0.3/0.65/1.1/1.6, stray lines none/some/many (0.5), turn upright/≤ 30°/≤ 90° (0.25), names different/similar shapes (0.6); base −2.2; the starter band is the untimed glimpse. Every trial logs the category (value2) so pooled exports can refit category offsets and retire objects people fail.
- The ideal observer (validator, and the generator's own check): 16 bank exemplars per object; a reading as a distractor fits when at most 20 % of 64 fragment points lie over 6 units off it, it covers at least 0.6 × the kept share of its outline and 0.5 × of each major part, and leaves no unseen run over 120 units + one mean gap; an item is kept only when no distractor reading fits. Reason: a chamfer fit alone let dense shapes explain their look-alikes; calibrated so own readings fit 87–92 %, look-alikes 1–4 %, others none.
- No session guard (no lib.sigOf) for Glimpse. Reason: keeping each object to one appearance per session would let a player rule out every name already answered, a shortcut that grows through the session; without it the recency solvers sit at chance (24.9 % and 25.0 %).
- Names: at the similar-shapes level the key's set, one of ten fixed sets of four objects whose ink has similar overall statistics (lib.SETS: the partition with the smallest spread of the objects' mean lib.features over 4,000 plates); at the different-shapes level one name from each of four drawing families. Reason: the lead's rule-5 decision of 10 Dec 21:40 (distractors among the key's neighbours in the classifier's own feature space); fixed sets keep each name the key on a quarter of its showings. Different shapes stays on drawing families: requiring four sets as well raised the ink solver's no-stray-lines cell to 75.1 %, over the 75 % cap.
- Rule 5 (scope pending the lead; numbers below): stem-blind solvers bounded at chance + 10 everywhere; at different shapes the shape-statistics solvers (aspect, ink length, a nearest-centroid classifier over lib.features) are reported per cell under 75 % (the lead's exception); at similar shapes aspect and ink are bounded at chance + 10 on plates with stray lines (they sit at 25 %), and reported under 65 % on plates without stray lines and for the centroid classifier, because what is left is the object's own ink (its amount and extent, the directions and curvature of its pieces), which four different objects cannot share.

## Rule 5 at the similar-shapes level: the report the lead asked for

Full pool, 10,350 items (tests/node/glimpse.test.mjs prints these lines; 5,175 at similar shapes; chance 25 %):

| solver | where | over the level | cells (dims kept, glimpse, clutter, turn) |
|---|---|---|---|
| aspect | with stray lines | 25.2 % | 23.0–26.8 % (bounded, passes) |
| ink | with stray lines | 25.4 % | 23.8–27.5 % (bounded, passes) |
| aspect | no stray lines | 42.4 % | 31.7 % (turned ≤ 90°) to 56.5 % (upright) |
| ink | no stray lines | 58.6 % | 55.4–62.8 % |
| centroid | every plate | 43.9 % | 32.2 % (turned ≤ 90°), 39.9–48.7 % elsewhere, 55.5 % upright |

At different shapes (the lead's exception, cap 75 %): aspect 33.2 % (worst cell no stray lines 48.8 %), ink 42.8 % (no stray lines 71.4 %), centroid 56.4 % (upright 67.9 %).

Why the cells stay over (measured in /tmp/p3g/dev/t23–t33.mjs, 2,000–4,000 plates each):
- The centroid classifier's edge is the directions and curvature of the visible pieces: with only the orientation histogram and the curvature it scores 40 % (48 % upright, 55 % upright without stray lines); with only aspect, ink and stroke count 31 %. That is the local shape of the object's parts, the thing closure works from.
- Without stray lines the ink is exactly the object's: its length over the kept share is the outline's length (a fork's tines, a balloon's plain curve), its box the object's proportions. Four objects that can be told apart do not share them.
- What was tried: (1) sets by smallest feature spread (adopted): centroid 50 → 43 %; (2) sets chosen to minimise the solvers' accuracy directly on a training pool: no better on a fresh pool (43 %); (3) sets chosen with ink per unit kept share and aspect weighted 3–5×: ink without stray lines 55 → 46 %, aspect about the same, the centroid worse (43 → 45 %); (4) a generator that draws a random name of the set and keeps the plate whose statistics lie nearest that name's (a balancing generator): centroid 38 %, upright cell 46 %, at 4× the generation time (p95 95 ms) and with 5 % fallbacks; (5) pulling every plate's statistics toward its set's centre: no gain (a classifier trained on the generator's own output adapts). Equalising ink by varying the kept share per object (each object of a set shows the same amount of ink) would remove the ink cells but not the aspect cell (upright, 56 %); not built.
- Options for the lead: (a) accept the scope above as the DECISIONS exception (the test already holds it); (b) also build the ink equaliser (kept share per object at similar shapes), leaving aspect and the centroid reported; (c) use the drawing families (look-alikes to the eye: cup, jug, kettle, bucket) as the similar-shapes sets, which people likely find harder but which score higher (centroid 49.6 %, ink without stray lines 61 %). Recommendation: (a).

## Tests (last runs)

- node `tests/node/run.mjs glimpse`: 309 checks, all pass (45.7 s; 10,350 items; validity, scores, determinism, JSON round trip, no fallbacks, key slots 25 ± 2 %, objects 2.5 ± 0.9 %, each name's key rate 0.25 ± 0.05, the observer finds the key on every sixth item, the mutation cases, the observer branch, fallbacks for all 450 combinations, timing, the Daily, Climb and Check pools). Shortcuts over the pool: names 24.4–25.3 %, baseRate 25.3 %, recency 24.9/25.0 %. Short runs (PX_TEST_ITEMS=900, 2000) pass.
- node `PX_SHORTCUT_IDS=glimpse tests/node/run.mjs shortcut-levels`: passes (bounded cells within; the reported cells printed as info).
- browser `tests/e2e/harness_glimpse.py`: 117 passed, 0 failed (desktop 1366 × 768 and phone 412 × 880, light and dark, untimed and timed hard items, keyboard and pointer answers, the 0.5 s glimpse measured at 500 ± 50 ms, show me with the fit overlay in normal and reduced motion, pause/step/replay, the Watch, the assist ring, rules figures, srcdoc). Screenshots in tests/e2e/out/glimpse/ looked at.
- browser `tests/e2e/fit.py --ex glimpse --tag p3g`: 360 × 640 19/19 (with Watch, Try, Go), 390 × 844, 640 × 360, 844 × 390 and 1366 × 768 1/1 each. Screenshots in tests/e2e/out/p3g/ looked at.

## Guide text the exercise needs (for the guide's exercise pages)

**Glimpse (EX-22): closure speed.** A familiar object, drawn as a line picture with most of its outline missing, shows for a moment; then four names appear, and you pick the object. It trains closure speed: seeing what a broken picture shows without knowing what is coming. The settings: how much of the outline is kept (70 % down to 24 %), how long the picture shows (until you answer, then 3 s down to half a second, followed by a mask of stray strokes), stray lines from other objects, turned objects, and whether the four names belong to different shapes or to objects whose lines look alike overall. Every picture is new: the forty objects are drawn from numbers that change their proportions and parts each time. Two ways to play, on the strategy cards: take in the whole plate and let the shape come, or find one telling part (a handle, a spout, wheels) and check the rest.

*The bet: variety.* Learning to recognise degraded pictures tends to stay with the pictures trained unless the exemplars vary (Furmanski & Engel 2000; Hussain et al. 2011); with varied exemplars it reached new exemplars and partly new objects (Baeck 2016). Glimpse bets that pictures, poses and breaks that never repeat make the closure process, not the pictures, what is learned. Reading a sign through rain or spotting an animal in brush use quick closure; whether practice here changes them has not been tested.

*Test note.* Naming broken pictures is part of some ability tests and of visual-perception tests used in clinics. Practising it here will likely raise such scores through practice with the format (the overlap note in the app says the same).

## Open items and requests

- The lead's call on the rule-5 scope above, then the DECISIONS lines.
- Guide page (text above), a guide figure of a Glimpse plate (tools/shots.py), CHANGELOG line, README's exercise list: the lead's or the texts round's files.
- Not run: a fresh-player two-minute check on a fresh agent (PART3's acceptance for new exercises), the full node suite and the full browser suite (other builders' files are changing in the same tree).
- The names are English words; a non-English player meets a vocabulary load (R3 §2.5 risk 3).
