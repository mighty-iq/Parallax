# F-probes: Level and Word Links after the item review (v1.3)

Builder F-probes (Opus). Brief: fix RV-items-1.3 H1 (Level's longest line) and H2 (Word Links' letter and length
cues), look at M5 (Word Links' small pools), bump both probes under the 1.2 probe-upgrade convention. Files:
js/ex/level/*, js/ex/wordlinks/*, css/ex/level.css, css/ex/wordlinks.css, tests/node/level.test.mjs,
tests/node/wordlinks.test.mjs, tests/node/probe-upgrade.mjs (new, shared by the two). Scratch scripts in /tmp/fprobes/.

## Log (UTC)
- 2026-12-11 00:36 started; reviewer's scripts copied to /tmp/fprobes (read only at /tmp/rvitems).
- 2026-12-11 01:26 Level version 2 built and tested (below); committed.

## Level (PR-5) version 2

### What was wrong (version 1, measured from the drawings, 9,600 items)
The review's "longest line" (47 % on water items) was one of many. My own battery of cheap rules found, pooled over both
tasks: "the most water" 49.0 % (85.8 % at the largest tilt), the key second against the container's lean 46.3 %
(59.2 % at the smallest tilt), turned furthest against the lean 41.8 %, least parallel to the container 38.3 %,
second least parallel 46.0 %, one of the closest pair 37.2 % (47.2 % at the 4° gap), "excluding the frame foil, the
middle one" 46.3 %. Causes: lines ran wall to wall in a tapered glass (length and water followed the angle to the
glass), and the foil families (frame, half, beyond, steep, side on the container's side; only "over" and one "near"
on the other) put the key at the edge of the set.

### What version 2 does
- **Water: a round flask, half full.** Every water line is a diameter of the round body through its centre: one
  length, half the flask below it, one midpoint. The base (half-width 0.2) and the neck (0.2) corners sit at 78.5°
  from the frame foil's direction; no line goes beyond XMAX = 76°.
- **Plumb:** the string is 0.95 (was 1.0) so a weight turned up to 76° from the frame's down direction stays inside.
- **Foils** (in the container's lean, key at 0, frame foil at T = |tilt|): frame (always), near (the gap band),
  over (< 0), between (0 … T), past (T … 2T); at least the gap from the key, the nearest within 15 % (or the frame
  foil itself when the tilt is that close), options ≥ max(3°, gap/3) apart, within 76° of the frame foil, within 80°
  of the true direction.
- **Balance.** The frame foil is always shown, so a rule that knows it reaches 1 in 3: every rule is held at that
  floor. The lean class A (foils leaning against the container: 0, 1, 2) is drawn uniformly; the order of the lines and
  their order by distance from the frame foil follow it. Per class 40 candidate sets (32 random, 4 beside the near foil,
  4 beside the frame foil) are typed by the key's credit under six spacing rules (nearest the mean, farthest from it,
  the most isolated, the odd one of the three non-frame lines, one of the closest pair of four, of three); one type
  per class is chosen among the triples whose credits add to ≤ 1 per rule (preferring triples that do the same for
  "excluding the frame foil, nearest / farthest from the mean of four"). An offline LP (scipy, /tmp/fprobes/lp.py)
  confirmed 1/3 is reachable for every rule at every tilt and gap except tilts 29–35° (and 36–37° partly) at the 16°
  gap, where "excluding the frame foil, nearest the mean of four" cannot be held with the rank rules.
- **Tilt bins** 16–18, 24–28, 38–42, 46–50 (were 16–20, 26–30, 36–40, 46–50): at the 16° gap a tilt of 19–20° leaves
  no set with no foil leaning against the container, and 29–37° is the zone above. Labels about 17°, 26°, 40°, 48°.
- Item model unchanged (base −2.2, steps 0.35 / 0.25 / 0.95; range −2.2 … 1.95). def.past { 1: −2.2 … 1.95 }.

### Numbers after (tests/node/level.test.mjs, 24,000 items from the drawings; bound 35 % + 2 SE at a level)
Worst rules: ends nearest a corner of the base or neck 33.9 % (worst level 35.3 %), turned furthest against the lean
33.6 % (34.8 %), least parallel to the container 33.6 % (34.8 %), page angle rank 2 33.4 % (34.5 %); longest, shortest,
most and least water, midpoints 25 % (ties); the task itself (the line nearest the true direction; plumb: the lowest
weight) 100 %, reported. 32,000-item run (/tmp/fprobes/lv_v2c.txt): every rule ≤ 34.5 % at every dimension level.

### Probe upgrade
version 2; def.past keeps version 1's range. tests/node/probe-upgrade.mjs plays a B1 relabelled as version 1 (rows
'level@1', pv 1) and a B2: version 2 counts as new (two easy items, the worked example, first items at 0.85), entries
keep their versions, rows by version {1: 8, 2: 8}, trend input [['level@1'], ['level@2']], version 1 centred on
def.past, the fit holds both as two probes; a practice mark made on version 1 stays, and the report apart reads
version 2's readings only. measure, trend, pooled, record4, practise, formats, engine, core tests pass unchanged.

## For the lead (requests; not my files)
- Guide (docs/guide/guide.html, "PR-5 · Level" figure): alt text "a tilted glass" → "a round flask"; reshoot
  pr5-level.png (tools/shots.py, seed 7, tilt:2,task:0,gap:1) after the change; any text that says glass.
- tests/node/run.mjs WEIGHTS: level.test.mjs now takes about 12–14 s (was about 2).

## Proposed DECISIONS lines
- (F-probes, RV-items-1.3 H1) Level version 2 for everyone: the water task draws a round flask, half full, and every
  option a diameter of its round body (one length and one amount of water), the plumb string 0.95 long; foils chosen so
  that no cheap rule finds the key more than 1 time in 3 (the floor set by the always-shown frame foil): the lean class
  (0, 1, 2 foils against the container) drawn uniformly, then one configuration type per class with the six spacing
  rules' credits adding to ≤ 1 across the three classes. Version 1's "longest line" 47 %, "most water" 49 %, second
  against the lean 46 %; version 2 every rule ≤ 34.5 % at every dimension level (32,000 items). Tilt bins 16–18,
  24–28, 38–42, 46–50: at the 16° gap 19–20° and 29–37° leave no balanced set. Same item model and range; def.past
  keeps version 1's range; versions never mix (DECISIONS 19 Nov).

## Guide and CHANGELOG text the change needs
- CHANGELOG (1.3.0): "Level (a Spatial Check task) is version 2: the water task shows a round flask, half full, and
  every picture's water line has the same length and leaves the same amount of water, so only its angle tells; the
  wrong lines are spread so that no rule of thumb about their order or spacing finds the right one more than one time
  in three. Earlier Level results stay as version 1 and are never mixed with version 2's."
- Guide, the Level card: "a round flask, half full of water" for "a glass partly full".
