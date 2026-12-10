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
- tests/node/patfold.test.mjs: version 4; SCOPED_CELLS cut from sixteen cells (25 solver entries) to five (9);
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

### Texts for the lead (guide, README, CHANGELOG)
- CHANGELOG: "Hole Punch version 4: wrong sheets are chosen so that no cue on where the holes sit (centre, colour,
  touching, spread) finds the answer more than one time in five plus ten points, in all but five settings (was sixteen)."
- Guide: if a figure shows Hole Punch's Watch item, reshoot it (the Watch is now seed 8).
