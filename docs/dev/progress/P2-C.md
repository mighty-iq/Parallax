# P2-C: Central Point and small fixes (v1.3 part 2)

Builder P2-C. Scope and acceptance: docs/dev/v1.3/PART2.md, section "P2-C (Central Point and small fixes): five items".
Started 2026-12-10 19:30 UTC.

## Item 1: Central Point weighted targets (version 2)

### The simulation first (note C1 §3.2, §9 #8)

docs/research/v1.3/spikes/cp-weights/spike.mjs (plain Node, seeded, no app code) and its results table
docs/research/v1.3/spikes/cp-weights/results.md (1,000 accepted items per cell; 2026-12-10, 144 s). Five schemes on
version 1's board and strict policy, with a weight per target: S0 every target once (reproduces version 1: chance
1.30–1.74 % at 1 %, the 0.3-dot observer 50–60 %), S1 one ring ×2, S2 one ring ×3, S3 two rings ×2, S4 one ×2 and one
×3, each at a least gap of 0.5, 0.75 and 1 dot between the best spot with and without the numbers. The policy adds,
with numbers, the eleven picks computed without them, the heaviest ring(s) and the best spot without the numbers.

What it found (ranges over 4–8 targets; band 1 % unless said):
- **Without a gap the numbers can hardly matter**: S1 at 8 targets moves the best spot 0.6 dot (median), so "ignore
  the numbers, then a neighbour" lands in the band 15 % of the time (chance 1.5 %).
- **A single numbered ring makes the shift predictable**: with a gap of 1 dot, "move the unweighted answer 2 half-steps
  towards the heavy ring" is right 50–80 % (S1) and 23–60 % (S2); S2 cannot be placed at 4 targets (a ring marked 3
  holds half the weight there and is the best spot). S1 at 8 targets and 1 % also costs 16.9 ms CPU p95.
- **Two numbered rings (S3, S4) with a gap of 1 dot** keep every cheap pick and second-order guess near chance (fixed
  point 3–8 %, next to the weighted average 2–8 %, next to the no-numbers spot 0–2 %), make ignoring the numbers fail
  (right 0–1 %, mean credit 0.02–0.07) and under-weighting them (√w) mostly fail (S3 10–22 %, S4 7–14 % right),
  while players who know the numbers do as on version 1's items (0.3-dot observer 49–60 %, 0.5-dot 25–34 %).
  "Towards the heaviest ring" stays partial skill (S3 3–34 %, S4 32–39 %), as does one weighted Weiszfeld step
  (4–22 %). Acceptance 0.26–2.0 % per candidate, 4–35 % per layout with 8 placements tried; CPU p95 ≤ 7.6 ms.

### What was built (from that)

- js/ex/centralpoint/gen.js, **version 2**: dim `weights` ("Counting": each target once; two targets twice; one target
  twice and one three times), step +0.6 logit per level (as per band level; provisional), so the range is −0.6 to 3.4
  (3.4 logits per form, was 2.2). Level 0 is version 1 bit for bit (generic code with weight 1 multiplies exactly; a
  digest of 1,360 items in the node test, recorded from version 1). Weighted rated items: S3 or S4 placements (up to 8
  per layout, in a random order, the first that passes kept), the strict policy counted with the numbers, plus the
  picks without them, the heaviest ring(s) and the no-numbers best spot (on a target when the pulls test puts it
  there) kept out of the band, trap ≥ 1 dot from the weighted average, gap ≥ 1 dot. Validator written apart: weighted
  brute-force totals, its own vertex test and Weiszfeld, picks by name with and without the numbers, the numbers'
  multiset per level. chance by level and band (CHANCE_W), estMs +1.5 s (quick) / +2.5 s (exact) per level. Item JSON
  gains `w` (weights) and `params.weights` only when weighted. lib: weightsOf, WEIGHTS, WEXTRA, GAP, CHANCE_W, extraPicks;
  total, mean, pulls, weiszfeld, contour, bestSpot take the weights; solve, score and correction read item.w (value2
  runs from the weighted average).
- How the numbers are shown (C1 §2.2: never by size): a ring with a number > 1 shows it in place of its centre dot,
  bold, 13 px or more on screen, same ring size and stroke as the others; the screen-reader text says "counted 2
  times". After the answer a numbered ring's length reads "3.1 ×2"; the totals and Map count the numbers; Why? draws a
  ring's pull as that many arrows (side by side in the fan, end to end in the line), so the line closes where the
  weighted pulls cancel; its first guess counts a numbered ring that many times.
- How Quick's partial credit reads them: unchanged rule (1 in the band, 0 at four times it) on the relative excess of the
  weighted total; in the node test an observer who ignores the numbers earns a mean credit of at most 0.15 per cell
  (asserted) and is right at most 5 % of the time (asserted).
- learn.js: tips 'weights' (levels 1–2) and 'weights3' (level 2) first in the list (the player shows the first unshown
  tip that fits); the part 'numbers'; one step on Balance the pulls and on Count the sides; the four-target tip and card
  step say "four plain rings" (the crossing holds only without numbers); the far-target tip says "Being far does not make
  a target pull harder" (true with numbers too); captions targetAtW, lenW, whyCountW, whyPullsW, whyBackW; the
  tutorial's params name `weights: 0` (validParams needs every dim). The tutorial itself has no numbers.
- layers.js: equal pulls and the crossing hold only without numbers, so a weighted step takes no comparison round
  (`applies`); the statements read weighted items as false.
- css/ex/centralpoint.css: `.ex-cp-wnum`.

### Tests

- node centralpoint + layers-centralpoint at full size (10,000 items per plain cell, 5,000 per weighted cell quick,
  1,000 / 500 exact; 165,000 weighted items): 508/0 (centralpoint 267 checks in 234 s, was 84 s; layers 52).
- e2e harness_centralpoint: run_weighted 102/0 (360x640, 390x844, 1366x768 dark; numbers inside same-size rings at
  13 px or more, screen-reader text, a right tap, ×2/×3 lengths, Map, Why? with one arrow per count and a closed line,
  the exact form by keys, a slow Why? at 360 x 640 pictured); the other parts passed (the Free play route needed
  `weights: 0`: deadline and srcdoc 6/0 after that). Screenshots tests/e2e/out/centralpoint/cp_w_*.png looked at.

### Proposed DECISIONS lines

- 2026-12-10 (P2-C): Central Point version 2 adds weighted targets as a third dim above version 1's range (Counting:
  two targets twice; one twice and one three times; +0.6 logit a level, provisional), shown as a number in the ring, never
  by size or colour alone. Reason: the spike (docs/research/v1.3/spikes/cp-weights/results.md): two numbered rings with a
  1-dot gap keep every cheap pick and second-order guess near chance and make ignoring the numbers fail (0–1 %), while a
  single numbered ring makes "nudge the unweighted answer towards it" win up to 80 %; the range grows from 2.2 to 3.4
  logits per form (the guide's 4 still not reached; pooled data refit the steps).
- 2026-12-10 (P2-C): Central Point reports, does not bound, two more partial-skill guesses on weighted items: the best spot
  without the numbers moved 1–3 half-steps towards the heaviest ring, and one weighted Weiszfeld step from the weighted
  average (printed per cell by tests/node/centralpoint.test.mjs). Reason: both apply the exercise's rule (equal pulls,
  each as strong as its number) crudely, as "nudge the average towards the group" does (18 Nov).
- 2026-12-10 (P2-C): A weighted Central Point step takes no comparison round. Reason: both principles (equal pulls, the
  crossing of four) hold only when every target counts once; a weighted principle would need its own menu and shortcut
  check (later).

### Text changes needed (guide, README, CHANGELOG; not edited here)

- Guide, Central Point page: the third setting, Counting (two rings marked 2; a 2 and a 3), how a number works ("counts
  that many times, pulls that many times as hard"), the ×2 beside a length, the range now 3.4 logits per form;
  "Four plain rings" wording of the four-target tip; the strategy cards' new steps.
- CHANGELOG 1.3.0: "Central Point: rings with a number (a ring marked 2 counts twice) at higher levels; levels rescaled
  once (version 2)".
- README: nothing beyond the CHANGELOG line, unless the exercise list names Central Point's settings.

## Requests (docs/dev/v1.3/requests.md)

See that file (P2-C lines).
