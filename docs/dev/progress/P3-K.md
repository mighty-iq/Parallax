# P3-K: Knots, rings and 3D (v1.3 part 3)

Builder P3-K, started 2026-12-10 21:12 UTC. Scope: docs/dev/v1.3/PART3.md "P3-K"; design source docs/research/v1.3/R3-knots-3d.md §3–§4. Build order: (1) rope through a ring, (2) three rings, (3) a depth-sorted SVG tube renderer, (4) the 3D "pull tight" Watch demo (keyframes computed offline, checked against strand passage), (5) the mirror variant, experimental.

## Rules kept

- Knots' version stays 1: the new variants are appended to `VARIANTS`, so every older params code keeps its meaning, and no item of pull, untie, tie or link changes for a seed (tests/node/knots.test.mjs digests one item per combination of those four against 1.2.0's: 2904924849, recorded from js/ex/knots/ at 8e5ef43, unchanged up to 91abf47).
- The Daily and the Climb deal 1.2's Knots items: `trainVariants` is the four variants of 1.2 (`lib.TRAIN_VARIANTS`), which daily.js's `variantsOf` and `nearestAt` read; every new variant's difficulties stay inside the range of 1.2 (−1.75 … 3.35, js/engine/rebase.js V11), so `M.range` and the Daily's aims are unchanged and stored levels need no re-basing. The node test checks both.
- So the new variants are explicit picks (Free play, the Library's exercise page), not part of Train, Path or Today's automatic choices. Whether they should join Train is the lead's call (requests.md).

## (1) Rope through a ring: variant `ring` (done)

- gen.js: `ringShadow` (the link variant's `ringLoop` and an open rope walked on the same lattice through it), `buildRing` (a caught and a free picture of one outline with the same cheap counts: the link variant's `linkPair`), `checkRing` (independent: crossings re-derived from the splines; legibility with the rope's ends off the plate; the ring has no crossing of its own; the rope crosses the ring the rung's number of times; the rope-over-ring count even and neither 0 nor all; the link proofs of `linkKind`: free only by moves leaving no crossing between rope and ring, caught by a linking number ≠ 0 or a Jones polynomial unlike the unlink's, with the rope unknotted by moves). Curve 0 is the rope, curve 1 the ring. Key true = caught. `V_OFFSET.ring` 0.8 (between pull and link). Format token `knots:rope-through-ring`.
- RING_RUNGS (measured, 20 outlines per cell at each spacing, single build attempts): a caught and a free picture with equal counts exist from 4 crossings with the ring and 3 of the rope with itself (n 7); none for n 4–6 with 4 with the ring, nor n 6–7 with 6 with the ring; every cell up to n 12 with 10 with the ring builds 19–20 of 20 at every spacing. Ladder: 7/4, 8/4, 8/6, 9/6, 10/6, 10/8, 11/6, 11/8, 12/8, 12/10 (n / with the ring).
- view.js: answers Caught / Free with glyphs; reveal, describe, show me as link (the replay stops when no crossing joins rope and ring, then the ring is lifted off; caught ends on the linking number in words); the Watch has a ring intro step.
- learn.js: goal, part, tip, captions, two demos (seed 3 caught: one slide, the rope winds twice round the ring; seed 7 free: three moves).
- library.js: the variant's name (commit 1d01a0c).

Tests (node): tests/node/knots-c.test.mjs (new, PART_C) runs the ring items: 10,020 items, 0 fallbacks, all valid, keys right, yes/no 50 %, CPU p50 6.6 ms, p95 25 ms (max 121 ms); every cue at chance (each ≤ 60 % overall and on every rope rung and spacing level: alternations along the rope 50.7 %, round the ring 50.3 %, |writhe| 50.2 %, visible slides 50.7 %, rope length 50.7 %, ring size 51.2 %, rope over the ring at the first meeting 50.2 %, the rope's own crossings descending 50.7 %; the signed count, a strategy, 75.8 %, reported); show me 963 of 1,002 reach the end, no step or frame changes the link.
