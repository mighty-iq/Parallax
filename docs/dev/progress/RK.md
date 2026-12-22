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

- 2026-12-18 14:56 UTC: **Rotate version 2** (DECISIONS 18 Dec, lead and RK). One role-blind option selector for
  the cube forms, the kinds and the elite levels (gen.js blindOptions; cube forms through the kinds' builder), sides
  and answers drawn once per seed, the pair rule binding on vertical and oblique 20–60° cells, `version: 2`, items
  `v: 2`; lib.excluded for the cells where the pick form is not dealt (no registry hook: requests.md); Daily epoch 4
  (`from: null`); demos and two fixed Try items chosen again and looked at on screen. Tests: tests/node/rotate-cues.mjs
  (the shared picture solvers and the role-blind check), rotate 312/0 (14,400 cube items), rotate-kinds 437/0,
  elite-items 317/0, daily 125/0 (epoch 4 section), 31 other files 4,232/0, shards at 900 s. Open: requests.md items
  1–3 (the hook, branched at 20° horizontal, the pair structure).
- 2026-12-18 15:38 UTC: the lead's additions: Spin frozen in Daily epochs 1–3 (epoch 4 takes trainVariants), Spin's
  trainVariants line held on rk-v2-wip (elite level 3 would never be dealt; the mix baseline changes: requests.md item
  7); Rotate's elite labels in plain words. Final runs: rotate 312/0, rotate-kinds 437/0, elite-items 317/0, daily
  126/0, 12 more files 1,587/0, shards 900 s; browser harness_rotate 91/0, fit rotate 16/0, rotate_kinds 148/3 and
  elite 237/2 (both pre-existing, requests.md item 10).
- 2026-12-21 22:52 UTC: **def.excludes built** (registry.js: excludes, excluded, nearestDealt, dealtVariants, enumerate's
  `dealt`; read in select.js, daily.js, share.js, tools/online-verify.mjs, Free play's grid). Forms with nothing to deal:
  trainmix.js keep(), three spots in plateau.js, fieldnotes.js. Spin's tutorial, page, Free play and How to play name its
  ordinary form alone; the elite form has words of its own (`formName` in js/ui/library.js). Rotate's laptop fit
  (css/ex.css). Tests: excludes.test.mjs (new, 42), plateau (a section of twins), game (weekly notes), online-verify,
  daily and mix (the left-out cells put back: the old digests and picks hold), rotate-kinds (the item re-check's cell, new
  branched caps). Runs: requests.md, RK 21 Dec, item 4.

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

## Two rows on upright phones (22 Dec)
- `js/ex/rotate/view.js` layOut picks the layout per item from the screen (constants ROWS_FROM, ROWS_MAX, SIDE); the room comes
  from `.ex-rotate-room` in `css/ex.css`, a hidden element whose height is a CSS sum the view can read in px. The stage's
  height is `--rot-h`, set once per item. DECISIONS 22 Dec has the numbers and the reasons.
- Checks: tests/node/rotate.test.mjs "two rows on phones" (the limit against the figures' real sizes; no left or right in the
  texts), tests/e2e/rotate_kinds.py section 6 (eight phone sizes: layout, labels, verdict, strip, solution, a window that
  grows; `--layout` runs it alone), tests/e2e/fit.py (390 x 664 and 384 x 700 with every run), tests/e2e/elite.py kinds (the
  Elite tag against the labels and the floating Pause).

## Open
- Rotate version 2: the pair structure a combined solver reads (requests.md, RK 18 Dec 15:38 UTC, item 3; accepted, backlog).
  The small open points of def.excludes: requests.md, RK 21 Dec, item 3.
