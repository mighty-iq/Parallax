# v1.3 part 1: scope, owners and acceptance

Started 2026-12-04 11:45 UTC, when the owner asked for at least a fifth of 1.3 now. The backlog is docs/dev/PLAN-v1.3.md; this part takes the owner's two asks, the player-facing fixes and four item-quality fixes, about a fifth of the backlog by size (DECISIONS 4 Dec). Items that need new research (Reckon's later rungs, Knots 3D, Orient 3D, new exercises, Openings' curves) wait for a planned round.

## Rules for every builder

- Read CLAUDE.md (repository root), docs/dev/ARCHITECTURE.md, docs/dev/EXERCISE-GUIDE.md and the parts of docs/dev/ENGINE.md your items touch before you edit.
- Edit only the files your section lists. If you need a change in another owner's file, append a line to docs/dev/v1.3/requests.md (who, what, why) and carry on.
- Commit after each working step: `git add <new files>` then `TZ=UTC git commit -m "…" -- <your paths>`, author `Claude <noreply@anthropic.com>`, message ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and no other trailer. Do not push; the lead pushes. Times you write in files are UTC (`date -u`); paths are repository-relative.
- Tests: `node tests/node/run.mjs <names>` for your files; browser tests through `tests/e2e/pwslot.sh python3 tests/e2e/<file>.py` (two browser slots for the whole machine, so expect waits). A generator change keeps its validator and shortcut tests at 10,000 seeds or more; an exercise whose items change for a given seed gets a `version` bump (CLAUDE.md, "Working on the code") and follows the Daily's rule for changed exercises in docs/dev/ENGINE.md and js/engine/daily.js.
- Numbers in any text you write come from the code. No owner words quoted; the owner is "the owner".
- Write your progress and final notes to docs/dev/progress/P1-<your name>.md as you go (what changed, commits, tests run, anything left).

## B1 (check tasks and the Library): items 1 and 2

Files: js/ui/library.js, js/ui/measure.js, js/ui/play.js, js/ui/progress.js, js/engine/assess.js, js/engine/modes.js (only the functions probe practice needs), js/engine/model.js (fields and config only), js/engine/record.js, js/core/store.js (export rules only), the `learn.js` of otherway, cubematch, viewmatch, patterns, mechanisms, motiongraphs and level, css/screens.css, and their tests (tests/node/*.test.mjs, tests/e2e/*.py) except fit.py and phones.py.

1. **Caption the level bar** on an exercise page: "Your level" with the range named as the likely range, and one line under the Path row on how Path stages relate to it (a stage is a tenth of the range; it passes at about N in 10 right while you practise that stage alone, N from the code's gate for this exercise; so it can run ahead of your level). Source: PLAN-v1.3.md, owner 28 Nov.
2. **Spatial Check tasks practisable after a warning** (DECISIONS 1 Dec; PLAN-v1.3.md). Other Way Round, Cube Match, View Match, Pattern Memory, Mechanisms, Motion Graphs and Level get Library entries (their own section, "Spatial Check tasks", with one line on why they are check-only by default) and pages with How to play and a Practise button. The first Practise tap shows a warning before anything starts: the Check measures carry-over on tasks you never train; once you practise this one your Check stops counting it, because any gain could just be practice; your other check tasks keep counting; this cannot be undone. Buttons: practise anyway, or keep it check-only. Confirming stores a permanent per-task mark in the record (a `store.field` with a repair function; backups keep it, and the pooled export carries it under `store.exportRule`, with no local day key). Practice gives feedback and See solution like a training exercise, a short Try at the easiest level built from the task's own worked example, and its own rating and level. From then on the Check reports that task apart (as it reports Level) and leaves it out of the carry-over result, the rung results and the meter; a rung with no untrained task says so. Word Links stays check-only and gets no Practise button. Probes never join the Train mix, Path, the Daily, the Climb or Today's suggestions. tests/node/formats.test.mjs keeps training exercises off the reserved probe formats; extend it rather than loosen it. Texts in the app say "tasks you have not practised" where they said "tasks you never train" only if a player could now have practised one.
Acceptance: node tests for library, measure, assess, record, play and the probes pass; a browser test opens a check task's page, meets the warning, declines it (nothing stored), accepts it (mark stored, practice starts with feedback), and a following check reports that task apart; flows, play, measure and single pass.

Shared files: js/engine/model.js is shared with B3 (B1 adds only fields and probe-practice config, B3 only Daily and Climb config); commit each model.js edit at once and keep it small. A probe `view.js` change goes to B2 through requests.md.

## B2 (fit and layout): items 3, 4, 5, 8

Files: the `view.js` of fold, track, rotate, patviews, cubes, form, cubematch, otherway, viewmatch, mechanisms, patterns and openings; their `css/ex/<id>.css`; css/play.css and css/ex.css (layout only); tests/e2e/fit.py and tests/e2e/phones.py.

3. **Pattern Memory**: Confirm stays in one place across grid sizes, and the Look screen shows a countdown (a calm one, nothing that flashes). Source: fresh-player first session on RC1, 26 Nov.
4. **Openings on phones**: larger option drawings, or a tap that enlarges an option (closing it again keeps the answer state unchanged), so proportion foils read at 390 px. Source: fresh-player runs, 19 and 26 Nov.
5. **Fold's draw-the-answer item on sideways phones**: hide the title row so the cells reach 44 px (39.2 px in 1.2). Source: DECISIONS 26 Nov.
8. **Desktop 1366 × 768**: Track, Rotate, Missing View, Painted Cubes, Form, Cube Match, Other Way Round, View Match and Mechanisms show their options without a scroll (`tests/e2e/pwslot.sh python3 tests/e2e/fit.py --sizes 1366x768`). Source: PLAN-v1.3.md.

Acceptance: fit.py at 360x640, 390x844, 640x360, 844x390 and 1366x768 passes for every exercise; phones.py passes; nothing decorative moves during a stimulus; touch targets stay at 44 px or more.

## B3 (items and seeded play): items 6, 9, 10, 11

Files: js/engine/daily.js, js/engine/climb.js, js/engine/game.js, js/ex/patviews/gen.js, js/ex/cubematch/gen.js, js/ex/reckon/gen.js, their node tests, and docs/dev/ENGINE.md (sections on these).

6. **Climb and Daily**: an item voided twice is skipped instead of dealt again (a dead-end guard behind 1.2's `nearestAt` fix), and the Daily stays identical for everyone on the same version. Source: PLAN-v1.3.md, lead 26 Nov.
9. **Missing View, "the middle" cue**: a lighter area rule at levels 1–2's outline level, and wider starter-band drawings, so the drawing neither busiest nor emptiest stops beating chance + 10 (39 % solid lines, 47 % area and 39.8–53 % at levels 1–2 in 1.2, scoped exceptions in DECISIONS). Remove each scoped exception the change makes unnecessary, and keep a per-cell test for any that stays. Source: PLAN-v1.3.md (two lines).
10. **Cube Match quarter turn with swapped symbols**: "most symbols in the reference's places" at 36.4 % (1.4 points over); bring it within chance + 10, or log it with the existing exceptions and a per-cell test. Source: RV-items-1.2 L6.
11. **Reckon route 2 fold-back routes**: "the start is straight back along the last leg" beats chance + 10 in 16 of 98 cells; rebalance the generator so no cell is over. Source: RV-items-1.2 L4.

Acceptance: validators and shortcut tests at 10,000 seeds or more pass; version bumps where items change, with the Daily's rule followed; daily, game, climb, patviews, cubematch and reckon node tests pass.

## After the builders (lead)

Item 7, the session guard moved into the player (no stem twice in a session, for every exercise with small pools; from js/ex/patviews' lib.sessionGuard, Missing View keeping its behaviour; source PLAN-v1.3.md, 22 Nov). Then the full node suite; the browser files the changes touch, then the full suite; a fresh-player run of one practised check task and of Pattern Memory; an independent review of the part's diff (code and claims); the guide, README, CHANGELOG and CLAUDE.md rule 10 updated for practisable check tasks; a private test build (1.3.0-test.1, playtest mode on) on the test page; then the owner's call on releasing this part.
