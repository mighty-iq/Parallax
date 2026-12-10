# v1.3 part 2: scope, owners and acceptance

Started 2026-12-10 19:35 UTC, when the owner asked to keep building the rest of v1.3 rather than ship part 1 alone (DECISIONS 10 Dec). The backlog is docs/dev/PLAN-v1.3.md. Part 2 builds every backlog item whose research already exists or that needs none; part 3 builds the items that need research first (three new exercises, Orient as a 3D tabletop, Knots in 3D and R2's later ideas), and that research starts now in parallel (docs/research/v1.3/). The Game layer's option C pieces stay parked until the community asks for them (PLAN-v1.3.md).

## Rules for every builder

The rules of docs/dev/v1.3/PART1.md "Rules for every builder" hold, with these paths: progress notes in docs/dev/progress/P2-<your name>.md; requests between owners appended to docs/dev/v1.3/requests.md. In short: edit only your files; commit after each working step with `TZ=UTC git commit -m "…" -- <your paths>`, author `Claude <noreply@anthropic.com>`, the single trailer line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push; UTC times and repository-relative paths in anything you write; numbers in texts come from the code; the owner is never quoted. A generator change keeps its validator and shortcut tests at 10,000 seeds or more and bumps the exercise's `version` when items change for a seed; a level-scale change goes through the registry's steps and js/engine/rebase.js (CLAUDE.md, "Working on the code"). A new script or stylesheet goes into index.html through its PENDING blocks and `python3 tools/sync-index.py`; index.html is shared, so commit that edit at once. Write proposed DECISIONS lines in your progress file (the lead appends them). Do not edit the guide, README, CHANGELOG or CLAUDE.md; list the text changes they need in your progress file.

## P2-R (Reckon): three items

Files: js/ex/reckon/*, css/ex/reckon.css, js/ex/homing/view.js, css/ex/homing.css, js/ui/progress.js (a new Reckon section only), a new engine module if the drift trend needs one (with its node test), tests/node/reckon*.test.mjs, tests/e2e/harness_reckon.py and harness_homing.py, and the 640 × 360 size in tests/e2e/fit.py for Reckon and Homing.

1. **Later rungs** (docs/research/v1.2/N1-reckon.md §4.1–4.3 and §6 #12–14, with the addendum A3): "point to the start now" mid-route items, where only the final answer is rated; curved legs (at most 30°/s while moving); and active steering (the "firefly" rung) with its own rating (a steady target 2–6 m away, 2 m/s, 60°/s, a 0.3 s time constant). Decide from the note which come as new levels above the current range and which as variants; follow the motion-comfort rules of §5.4.
2. **Drift trend on Progress** (N1 §4.4): drift on return routes as a weekly median with its interquartile range, only for weeks with 15 or more return routes (thin weeks merge with the next), restricted to one band of outbound length or adjusted for length; the median absolute angle error for point items; worded as a tendency with a range, saying nothing about change unless the ranges separate.
3. **Sideways phones from 640 × 360**: Reckon and Homing fit without a scroll (fit.py at 640x360; review M3 of part 1).

Acceptance: validators and shortcut tests at 10,000 seeds or more for every new rung, with the bounded and reported answers listed as in version 3; a version bump and re-basing where levels change; the drift trend's numbers checked against a simulated log in a node test; fit.py at 360x640, 390x844, 640x360, 844x390 and 1366x768 passes for Reckon and Homing; harness_reckon and harness_homing pass; motion stays within §5.4.

## P2-C (Central Point and small fixes): five items

Files: js/ex/centralpoint/*, css/ex/centralpoint.css, the view.js and css of otherway, motiongraphs, patterns and span, js/ex/patterns/learn.js, js/ui/game.js (the history chart only), css/game.css, their node and e2e tests, and the 640 × 360 size in tests/e2e/fit.py for Other Way Round, Motion Graphs and Span.

1. **Central Point weighted targets** (docs/research/v1.2/C1-central-point.md §3.2 and §9): simulate first, as the note asks, then build them as the note's simulations support (where on the level scale, how weights are shown without colour alone, how Quick's partial credit reads them); Quick stays the default form.
2. **A show-me of their own for Other Way Round and Motion Graphs** in check-task practice, marking the parts that decide the answer (PLAN-v1.3.md, 4 Dec), instead of replaying the worked example. Nothing changes in the Spatial Check, which gives no feedback.
3. **Pattern Memory's tutorial**: the heading "Mark the squares" waits until the demo's pattern is gone, and Confirm sits where scored items put it (fresh-player run of part 1).
4. **The history chart's labels** (.gm-hist-t in js/ui/game.js) never render under 13 px on a 360 px phone (screens.py).
5. **Sideways phones from 640 × 360**: Other Way Round, Motion Graphs and Span's label fit without a scroll.

Acceptance: Central Point's validator and shortcut tests at 10,000 seeds or more with weights, its simulation written to docs/research/v1.3/ or the progress file; screens.py, phones.py and fit.py (all five sizes) pass for every exercise you touched; harness_centralpoint, harness_otherway, harness_motiongraphs and harness_patterns pass where they exist; practise.py passes.

## P2-D (DAT-style formats): five items

Files: js/ex/patfold/*, js/ex/cubes/*, js/ex/openings/*, js/ex/patviews/gen.js, their css, node tests and harness e2e tests.

1. **Hole Punch rebalance** (RV-items-1.2 H1; DECISIONS 22 and 26 Nov): the two- and three-fold diagonal and mixed combinations, where colour, distance from the centre and touching holes still beat chance + 10 (scoped in 1.2); remove each scoped cell the change makes unnecessary.
2. **Hole Punch half folds** (docs/research/v1.2/D1-pat-formats.md §6.8).
3. **Painted Cubes residuals** (PLAN-v1.3.md, W3-bandA 22 Nov): a figure coming back within a session, the lean to "2" on later questions at flat 6–9 cubes, and "count painted sides except the top" on 3–4-high first questions.
4. **Missing View's starter band**: retune the chooser (middle weight 6, symmetry 3, as B3 measured on 4 Dec) once band generation time is measured in Chromium at 4× CPU slowdown as a phone stand-in; keep the retune only if p95 stays under 250 ms there, and remove the seven scoped "middle" cells it makes unnecessary.
5. **Openings**: the solid reads at 390 px in every Try and scored item (no wireframe-only drawing that small); then the curved features (quarter-circle notches) with their own solver, and the remaining top-level foils of D1 §6.6 (interaction outlines, "face, not outline", "too large", the strict-superset foil, the 15 % proportion level, the congruent-silhouette report).

Acceptance: validators and shortcut tests at 10,000 seeds or more per changed generator; each scoped cell that stays has its DECISIONS line and per-cell test; version bumps where items change (none of these exercises is in the Daily or the Climb; check that this still holds); the harness tests and phones.py pass for the three exercises.

## R3 (research for part 3)

One research agent writes notes in docs/research/v1.3/ with references and, for every source, how much of it was read (full text, abstract, secondary report); papers it could not open go to docs/research/ACCESS.md. Questions: (a) the best trainable tasks for closure speed, spatial scanning and visual imagery that fit Parallax (generated items, a solver, a shortcut analysis, a two-minute start, a transfer bet each), what existing apps and tests do, and what the transfer evidence says; (b) Orient as a 3D tabletop (perspective taking with 3D objects); (c) Knots in 3D (the mirror variant, the "pull tight" demo) and R2's later ideas, as engineering questions with whatever research bears on them.

## After part 2 (lead)

Full node suite; the browser files the changes touch, then the full suite; fresh-player runs of Reckon's new rungs and Central Point's weights; an independent review of the part's diff; the item review where 1.2's stopped early (Level, Word Links, an independent solver for Missing View's solids); the texts (guide, README, CHANGELOG); a private test build 1.3.0-test.3. Then part 3 from R3's notes.
