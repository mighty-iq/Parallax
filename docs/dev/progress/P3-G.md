# P3-G: Glimpse (closure speed), v1.3 part 3

Builder P3-G. Scope: docs/dev/v1.3/PART3.md ("P3-G"); design source docs/research/v1.3/R3-new-exercises.md §2.5 (with §2.4, §5, §6). Times UTC.

## Plan (20:35)

1. The icon set (in js/ex/glimpse/gen.js, its own section): 40 everyday objects in 10 groups of four look-alikes, each a small parametric drawing (outlines as polylines, parts tagged, the telling parts named), drawn from a stored parameter vector so the validator can redraw the exemplar. A contact sheet of exemplars is checked by eye before the exercise is built on it.
2. The exercise: generator (pose, contour fragments, clutter, names), independent validator (fragments on the redrawn outline, kept share, an ideal observer that fits every distractor's exemplar bank to the fragments), score, shortcut solvers, difficulty dims with a starter band, the session guard's `sigOf`.
3. learn.js (rules card, Watch, Try with assist, strategy cards, tips, captions, bridge), view.js (timed glimpse with a mask, names after it, reveal, show me from the ideal observer's fits), css.
4. Tests: node (10,000+ seeds, validator, shortcut solvers per level, timing, learn data, Daily and Climb pools), harness e2e, fit.py sizes.
5. Shared files, small edits: index.html, js/ui/library.js (settings phrases, "new in 1.3"), js/ui/overlap.js (overlap note). Requests for the lead: Progress's CS row, home.js catalog line, anything else.

## Log

- 20:20 start; read PART3, R3 §2, EXERCISE-GUIDE, ARCHITECTURE, Hidden and Span as models, the player's present/respond path, the session guard (js/engine/select.js), the Daily's frozen pools.
- 21:25 the icon set and the generator (js/ex/glimpse/gen.js), built outside the repository first (/tmp/p3g/dev) and moved in once it loaded. Contact sheets of every drawing checked by eye (8 exemplars each); fixed: kettle spout, candle drip, hammer and axe heads, saw blade, shovel and ladle sizes, flower petals, the bus (a tall box, so its window row no longer lies on a car's cabin), the tractor, cutlery heads (larger: at the plate's scale a spoon's bowl and a fork's tines differed by a few pixels), and strokes that lay on one line in a drawing (tractor roof, bed mattress, turtle shell base, castle merlons, sofa arms, flower petals, ice-cream hatch ends, truck window).
- The ideal observer took four rounds (numbers from /tmp/p3g/dev/t2–t15.mjs, 120–480 fragment sets per row):
  1. a directed chamfer fit alone (mean distance of the fragments to a reading): shapes with dense lines (a fork's tines, a wheel's spokes, a bus's windows) explain their look-alikes' fragments; 
  2. the mean is dominated by parts look-alikes share (wheels, handles, rims): replaced by the share of points farther than 6 units (outliers);
  3. a reading must also predict ink where ink is: coverage of its outline at least 0.6 of the kept share, of each major part at least 0.5;
  4. and no long unseen stretch: in units of the mean gap it rejected too many same-category readings (bank exemplars differ in proportions), so 120 units plus one mean gap.
  Final rule (outliers ≤ 20 % of 64 points, coverage ≥ 0.6 k, parts ≥ 0.5 k, unseen run ≤ 120 + gap): a reading of the object's own bank fits 0.87 (kept 70 %), 0.92 (42 %), 0.88 (24 %), 0.91 (42 %, turned up to 30°), 0.88 (24 %, turned up to 90°); look-alikes 0.011, 0.017, 0.019, 0.031, 0.039; other groups 0 in every row.
- Generation time (warm banks, best of 3 × 150 items, shared machine): p95 CPU 15.9 ms at the hardest setting, 9.3 ms with names of different objects. A category's bank takes about 15 ms the first time it is needed.
