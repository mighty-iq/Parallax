# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-16 10:03 UTC. **v1.2 is RELEASED** (27 Nov 2026). **v1.3 release candidate 3 is verified** (3ba7bc4: RC2 plus "Your Train mix", the owner's request of 16 Dec; published on the private test page with the checklist). Waiting for the owner's yes. `main` stays at the 1.2 release plus docs until then (a fast-forward: main is an ancestor of build).

## Phase
- **v1.2: released** 27 Nov (DECISIONS 27 Nov).
- **v1.3: phase 3 (review, fix and release).** Parts 1 to 3 built (docs/dev/v1.3/PART1.md, PART2.md, PART3.md); the owner chose on 10 Dec to build all of 1.3 before a release, and on 15 Dec asked to look into a player's Form screenshot and for a "don't show this again" on the baseline check.
  - Part 1 (4 Dec): check tasks practisable after a warning, the level caption, fit and layout, the Daily and Climb guard, Missing View 4, Reckon 3.
  - Part 2 (10 Dec): Reckon 4 (stops, curved legs, drift panel) and Steer (EX-21, experimental), Central Point 2 (weights), Hole Punch 4, Painted Cubes 5, Openings 4, Daily epoch 3.
  - Part 3 (10–11 Dec): Glimpse (EX-22), Routes (EX-23), Pen in mind (EX-24, experimental), Orient's 3D board (the `look` bet layer), Knots' ring, three rings, mirror and tube look.
  - Review round (11 and 15 Dec): RV-code-1.3, RV-items-1.3 (Level 2, Word Links 2, Routes, Openings, Glimpse fixed), RV-guide-1.3, fresh players G7–G11; Form version 4 (one camera per item, isometric wherever sizes decide), "Don't ask again" (setting `measureOffers`), the How to play sheet's form tutorials, Knots' Try items and the ring's own Watch and Try.
- Owner decisions in force: the standing rules (since 1.2), the DAT-style focus opt-in, no Duolingo-style streaks (the weekly goal keeps its forgiving count), first session = one tutorial, then Baseline 1, then training.

## Release candidates
- RC1 0df85e8, RC2 d6d666d (RC2 adds "Don't ask again" at a tutorial's end and on the first-run card). Switches: px.js and index.html 1.3.0; playtest.js BUILD 'release'; js/engine/daily.js epoch 3 `from: '2026-12-16'` and CHANGELOG "1.3.0 · 2026-12-16" (the planned merge day: move both to the merge day if it differs, then rerun node game and daily, rebuild dist, rerun single.py).
- Guide 73 pages (What's new in 1.3; 1.3.0, December 2026); figures retaken; dist/Parallax.html 6,296 KiB.
- Published privately: the test page (RC2) and the 1.3 checklist page; links in BRIEF.md and the project status note.

## Verified (docs/dev/VERIFY-v1.3.md has the tables)
- Node: full suite 9,097/0 (73 files) on the code-complete candidate, then every file touched after it.
- Browser: RC1 55 files (two failures: a load flake passing alone, a stale count in a test, fixed); RC2 reruns of the touched files pass (play, check, flows, single).
- Long runs on RC2: phone 21/0, desktop with srcdoc 33/0, 0 voided.
- Privacy: `--history build main` (947 commits), `--tree` and the release zip clean.
- Fresh players G7–G12: every new exercise and form passes the two-minute start except what screenshots cannot judge (Steer's motion: the owner's checklist line); minor findings in docs/dev/PLAN-v1.4.md.

## Release candidate 3 (3ba7bc4)
- "Your Train mix" (docs/dev/v1.3/MIX.md, DECISIONS 16 Dec): js/engine/trainmix.js, js/ui/trainmix.js, css/trainmix.css.
- Verified: full node 9,205/0 (74 files) on its code; the browser files it touches (mix, check, play, flows, practise, overlap, variants, harness_rotate, shell, screens, bets, plateau, game, single, twotabs) all pass; phone long run 24/0; `--tree` and the zip clean. Guide 73 pages; dist 6,336 KiB.

## Next three steps
1. The owner's checklist answers (saved word for word in BRIEF.md) and his yes; fix any Fail first.
2. The merge: date check (epoch 3 and the CHANGELOG to the merge day), push build, then `git push origin build:main` (fast-forward), the Pages deployment and CI.
3. The owner gets the single file, the PDF and the Discord text; build log and playbook lessons in the project; STATE and the status note.

Open owner items: the 1.2 tags and the GitHub Support purge from the 27 Nov rewrite; papers he may send (ACCESS.md).

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`; private values in the git-ignored `.privacy.local`). Commit with `TZ=UTC`, no session-link line, keep `Co-Authored-By`. Times written in files come from `date -u` at that moment (a stamp later than its commit blocks the push).
- The 27 Nov release rewrite: commit IDs cited in docs from before 27 Nov refer to the old history. Clones made before 27 Nov 12:21 UTC must not push.
- Tools that render the app (tools/shots.py, tools/build-pdf.py) run the browser in UTC; the PDF's dates are stored in UTC.

## Dead ends
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load: rerun alone before calling a failure real.
- **A container restart** stops background runs; their logs survive.
- **Tags, the GitHub refs and Pages write APIs, and fetching github.io from the shell** are blocked through the proxy. Branch pushes and `gh run`/deployment reads work.
- **A tappable question blocks the lead's turn** until the owner answers: ask in a message when other work can go on.
- **`git commit -- docs/shots` commits tracked files only:** new figures need `git add` first (the 1.3 figures of the new exercises sat untracked until 7f02635).
- **The privacy check refuses home-folder paths in committed files:** name private notes generically (a STATE line naming one was rewritten locally before the push, 15 Dec).
