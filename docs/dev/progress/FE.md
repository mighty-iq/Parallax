# FE: Form's elite levels (1.4 part B) — progress

Scope: docs/dev/v1.4/ELITE.md ("Form F+1 to F+3 follow once the mechanism lands, by Form's own builder"); design:
docs/research/v1.4/R-items.md §9.0 and §9.3; mechanism: js/engine/elite.js (builder EL, docs/dev/progress/EL.md).

## Log (UTC)
- 2026-12-18 08:56: started. Read ELITE.md, R-items §5, §9.0, §9.3, js/engine/elite.js, Rotate's and Spin's elite blocks,
  tests/node/elite-items.test.mjs and elite.test.mjs, EL.md, requests.md items 18–27.
- 2026-12-18 09:10–10:05: built in js/ex/form/gen.js (ladder, chain patterns, new solids, cameras from below, builder,
  validator), view.js (Elite tag, description), learn.js (four elite tips); tests/node/elite-form.test.mjs (ladder,
  levels 1–3) and elite-form-b.test.mjs (levels 4–6); tests/e2e/form_elite.py. Ordinary items byte-identical to HEAD
  (a digest of 1,008 items, 6 per combination, the same before and after every change to shared code).
- 2026-12-18 10:00: elite-form.test.mjs at 10,000 items per level: 265 checks, all pass (levels 1–3; 336 s CPU on a
  busy two-core machine). elite-form-b.test.mjs running.
- 2026-12-18 10:05–10:30: browser test tests/e2e/form_elite.py: the desktop check found Form's option row below a
  1366 × 768 screen, also for ordinary items at HEAD (fit.py --sizes 1366x768 --ex form failed by 3 px; 25 px with a
  two-line tip): css/ex/form.css lowers the pattern on short desktop screens (30vh). Elite tips shortened to one line;
  the Elite tag kept in the stage's label strip. Validator speedups with identical answers (rays in scalars, the cut
  check's far edges skipped, face keys by hand).
- 2026-12-18 10:32: final runs (HEAD 154d19a plus these files, in a copy without other builders' work in progress):
  elite-form.test.mjs 54 checks (+ load) 307 s CPU; elite-form-b.test.mjs 41 checks 206 s; regression `form.test
  elite.test game daily formats wave3 firstband engine core section overlap mix plateau dims bets record events pooled
  rebase measure trend practise shards chimera` 4,310 checks in 30 files, all pass; browser: form_elite 73/0,
  elite.py 129/0, harness_form 263/0, fit.py --ex form 16/0 (and 1366 × 768 1/1), phones.py dat 33/0.

## Results (10,000 items per elite level)
- Validator, key, every other answer, determinism, JSON, no fallback, every elite promise checked again by the test's
  own code: 0 failures on 60,000 items. Timing at the hardest level (e6, upside down, close foils): p50 2.9 ms, p95
  7.5 ms CPU.
- Rule 5, worst solver over each level / worst cell of ≥ 200 items (chance 25 %, bound 35 %): e1 33.3 / 33.3 (v2 f1,
  "a shaded face seen meeting a half-shaded one", 1 of 3 by design); e2 33.4 / 34.2 (v2 f0, "like the others"); e3
  33.3 / 34.0; e4 33.3 / 34.2; e5 33.3 / 33.9; e6 33.3 / 33.7. Solvers: Form's own (form.test.mjs shortcutScores) and
  marks seen meeting (most, fewest), a shaded face seen meeting a half-shaded one, the marked area drawn (largest,
  smallest), the solid drawn (largest, smallest).
- Phones: every elite pattern's shortest edge ≥ 22 px at 390 × 844 and ≥ 13 px at 360 × 640; ≥ 30 px at 390 × 844 in
  25–30 % of items on levels 1–3, 40 % on level 4, 64–65 % on levels 5–6.
- Kinds (600 items a level): e1–e3 L 31–37 %, T 29–42 %, U 27–34 % (up to six solids of the drawn kind are tried, so
  kinds whose patterns fit a phone less often still come up); e4 hexagonal, octagonal, stepped, notched 22–27 % each;
  e5–e6 towers 26–30 % and hipped roofs 24–25 % (compound about every other item), the e4 kinds 10–15 % each.

## Design (reasons in DECISIONS 18 Dec)
- **Ladder** (each level keeps the ones below; steps hand-set from R-items §9.3): base = the hardest ordinary solids and
  marks (solid 3: L-, T- and U-prisms; marks 6: one shaded and two half-shaded faces), pictures and foils free, so only
  combinations past the ordinary top are candidates (level 1: upside down with close foils only; from level 4 every
  picture and foil level).
  e1–e3 (+0.5 each) fold chains: a shaded and a half-shaded face that meet on the solid lie exactly 3, 4, 5 fold lines
  apart in the pattern, the path turning at least once (an inner piece's fold lines in and out not parallel), both in
  clear view on the right solid; every two marked faces that meet on the solid at least that far apart with a turn; no
  two marks on pieces joined by a fold line. e4 (+0.5) more faces and non-convex prisms: hexagonal (8 faces) and
  octagonal (10) prisms, a three-riser staircase (10), a box notched along two opposite edges (Z-shaped end, 10). e5
  (+0.5) compound solids join them (every other item): a box capped by a pyramid (9), a box with a hipped roof (9). e6
  (+0.4) pictures from below: the item's one camera under the solid (35°, 60° or isometric below).
- **Patterns**: a depth-first search lays the chain piece by piece (no overlap, no touch but at a hinge), then the other
  faces compactly for a phone's wide stage, a random root, a quarter turn when taller than wide, no gap closed in;
  corners stored to 1e-4 (long chains fold back true).
- **Lure** (R3 §8.6's net-adjacency foil, as on "shaded, apart in the pattern"): the right solid and two wrong ones show a
  shaded face meeting a half-shaded one; exactly one wrong solid shows none (at foil level 0 the one in other
  proportions). The marked area drawn joins the set's balance.
- **Phones**: at most 10 faces; the pattern's shortest edge at least 22 px at 390 × 844 and 13 px at 360 × 640 (the
  median of today's hardest ordinary patterns: 21.5 and 12.6 px). R3's 30 px cannot hold at 360 × 640 for 8–10 faces
  (the pattern box is 136 px tall); measured share of elite items with 30 px at 390 × 844 below.
- **Version 4 rules kept**: one camera per item; isometric at quarter turns exactly where a solid of other proportions
  is dealt (foil 0), drawn farther from the pattern's proportions than the right one.
- **No version bump**: elite settings outside `dims` (extraParams 'task', 'elite'); a custom difficulty equal to the
  registry's default for every ordinary combination (Form's `at` values included); the shared validator code paths of
  ordinary items unchanged (refactors checked: digests equal; the rays rewritten in scalars give identical shares on
  1,008 pictures; the cut check's skipped edges give identical answers on 20,000 synthetic patterns).
