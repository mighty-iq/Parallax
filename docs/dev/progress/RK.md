# RK: Rotate's new figure kinds (1.4 part C)

Builder RK, scope docs/dev/v1.4/VARIETY.md, research docs/research/v1.4/R-items.md §2, §8, §9.4, §9.7.
Times are UTC.

## Log

- 2026-12-18 09:09 UTC: started. Read VARIETY.md, R-items §2/§8/§9.4/§9.7, the Rotate files, the elite block
  (gen.js, js/engine/elite.js, tests/node/elite-items.test.mjs), Knots' ring (learn.js forVariant entries,
  DECISIONS 10 Dec), js/engine/trainmix.js, js/ui/trainmix.js, js/engine/daily.js, the pick hooks in modes.js,
  select.js, bets.js. Baseline runs: rotate 84 checks ok (13.6 s); game, daily, elite, elite-items, mix running.

- 2026-12-18 10:08 UTC: **bent tubes built.** gen.js (KINDS, rasterSpheres, tubeSamples, visTube, buildK, checkK,
  blindTurn, turnPoolK; norm/make/validate dispatch; elite level 1 names the cube variants), learn.js (goals, part,
  demo seed 19 (34 since branched), Try with forVariant, tips, '.tubes' captions), view.js (tubeGroup: per-cell pieces with rounded ends,
  rim, fog; kind-aware framing, data-variant = answer format), js/engine/trainmix.js (rotate:tubes form, kindsHook
  order 87), js/ui/trainmix.js (the sub-switch's words). Tests: rotate 90/0 (cube items identical: digest of 1,044
  cube and elite items equal to HEAD's), rotate-kinds 70/0 (10,000 items per variant), rotate-kinds-deal 21/0, mix
  100/0, game 191/0, daily 114/0, elite 110/0, elite-items 103/0 (numbers equal to the baseline); e2e rotate_kinds.py
  harness + app 11/0 (app part; harness part passed in the first run). Screenshots looked at: harness 1366 and 360,
  Free play hardest pick at 360, Watch and Try at 360.
- Findings: the cube form's pick items have a blind "most alike pair in 2D" cue (29–41 %), inherited by kinds
  (scoped cap 45 %); its same-or-mirror items a 2D-similarity cue at 20–40° (81 %, 63 %), which the kinds' role-blind
  rule removes (requests.md items 3 and 5).

- 2026-12-18 ~10:50 UTC: **branched blocks built** (gen.js makeBranched, checkBranch, treeArms, treeReadable,
  visBranched; drawn with the cube renderer, no fog; learn.js part, demo seed 6, Try, tip, captions; trainmix FORMS).
  The tubes demo moved to seed 34 (seed 19 became a "same" item once the shared pose search changed).
- 2026-12-18 11:01 UTC: **balls and sticks built** (gen.js makeBalls, checkBalls, ballSpheres, visBalls, BALL_LIM, the tetrahedral
  base pose; view.js ballGroup; learn.js goals, part, demo seed 21, Try with a 7-ball item, tip, captions). Shared
  changes for every kind: the mirror option's rotation from the reflection's transpose (mirrorK; only the tetrahedral
  lattice ever picked a rotoreflection), turn axes checked against the validator's bounds before use (axisFits).
  Balls only: the drawn side (K.signed), a larger pose budget, lazy reference visibility and an early give-up.
  Tests: rotate-kinds with balls (10,080 items per variant, 92 checks for balls), e2e rotate_kinds.py 134/0 for the
  three kinds plus a desktop fit check (7/0 after the pick goals and two tips were cut to one line). Screenshots:
  harness 1366 and 360 (light and dark), Watch and Try 360, Free play hardest pick at 360 and 1366.
- Findings (requests.md 18 Dec RK, part 2): a flip-comparison shortcut ("nearer the reference than its own mirror
  picture") reads 94 % on cube same-or-mirror items at 20°; at 20° the balls' 2D distance cue read 68 % before the
  drawn side (57 % after).

- 2026-12-18 11:18 UTC: the lead's follow-ups (after the workspace was replaced at about 11:12 UTC; the edits were redone on a fresh
  clone of build at 3ffd6ec): js/ui/library.js names the six kind variants and words each kind's cubes level;
  tests/e2e/rotate_kinds.py checks them (words 7/0; app and desktop parts 40/0); practise.py 57/0; tests/node/run.mjs
  WEIGHTS for rotate-kinds (200 s) and rotate-kinds-deal (2 s): shards 47/0, five shards of 881–883 s.

- 2026-12-18 11:23 UTC: the cube form's two scoped readings asserted per cell in tests/node/rotate-kinds.test.mjs (section 4b, 2,016
  cube items per form, about 5 s): pick "most alike pair in 2D" pool 31.0 %, worst axis=1 36.9 % (cap 45 %); same or
  mirror 2D distance 77.2 % at 20° (cap 85 %), 63.8 % at 40° (cap 67 %), from 60° on at most 59.4 % (axis=0) and 58.9 %
  (160°) against 60 %. No cube item changed; the file stays within its 200 s weight.

## Design (decided 09:09 UTC; reasons below)

1. **A kind is a pair of appended variants** of Rotate, as Knots' ring is: `tubes` / `tubes-pick`,
   `branched` / `branched-pick`, `balls` / `balls-pick` (the plain name answers same or mirror, `-pick` picks the
   turned copies). Kept out of `trainVariants` (still samediff and pick), so automatic choices, the Daily, the Climb,
   challenge codes from the level, the plateau's variant changes and the field notes deal exactly what they dealt.
   - Why not an extra param (like `elite`): the per-form Watch and Try (learn.practice forVariant), the Library's and
     How to play's "Watch, Try, Go: <form>", the new-kind line, Free play's form picker and the Train mix forms all
     key on variants (js/ui/play.js, js/ui/library.js); an extra param would need those files changed.
   - Ordinary codes keep their meaning (the variant is the last digit of the params code), so 1.3's rows, the
     fixtures and digests stay as they are; difficulty ignores the variant, so every kind item has its cube twin's
     difficulty ("on the same rating"), the range, refChance (median 1/3) and levels 1–100 do not move.
   - Cost: PX.ex.count(rotate) goes 288 → 1152, and elite codes are base + count × e, so elite rows' codes move
     (1.4 is unreleased, nothing stored). Elite level 1 gets `variants: ['samediff', 'pick']` so no elite candidate is
     a kind (kinds join elite only after their own validation). Both in requests.md for the lead.
   - The per-trial log of the kind is the row's params code (its variant): pooled exports decode it.
2. **Dealing**: a pick hook in js/engine/trainmix.js (order 87: after dims, plateau and bets, before elite 88, the
   mix forms 89 and dims.scoped 90) turns a share of Train's deck items (target, easier, stretch; never warm-ups, the
   closing item or fluency items) into kind items: config `kinds.share` 0.25, only after 60 rated Rotate answers with
   σ ≤ 0.45 (the bar Speed opens at: the cube form is learnt first, Raviv et al. 2022 via R-items §2.2), a kind the
   player switched off never. The kind item keeps every earlier constraint: its filter is the earlier filter applied
   to the candidate's cube twin (same dims, the run's answer format). Free play's adaptive items: the same share
   (else cubes), so an adaptive Free play is not three-quarters kinds; fixed settings pick any form.
3. **Train mix**: FORMS gains rotate:tubes, rotate:branched, rotate:balls; a form token names both its variants.

## Open
- The flip-comparison shortcut on tubes and branched blocks and on every pick form (requests.md part 2, item 2).
- Generation cost of balls at 20° vertical or horizontal turns with 7–8 balls (requests.md part 2, item 3).
