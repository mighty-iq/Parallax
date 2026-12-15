# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-15 14:12 UTC. **v1.2 is RELEASED** (27 Nov 2026). **v1.3 release candidate 1 is built** (0df85e8, version 1.3.0, playtest mode behind its setting) and published on the private test page with the owner's release checklist; the browser suites are running on it. `main` stays at the 1.2 release plus docs until the owner's yes (a fast-forward: main is an ancestor of build).

## Phase
- **v1.2: released** 27 Nov (DECISIONS 27 Nov).
- **v1.3: phase 3 (review, fix and release).** Parts 1 to 3 built (docs/dev/v1.3/PART1.md, PART2.md, PART3.md); the owner chose on 10 Dec to build all of 1.3 before a release, and on 15 Dec asked to look into a player's Form screenshot and for a "don't show this again" on the baseline check.
  - Part 1 (4 Dec): check tasks practisable after a warning, the level caption, fit and layout, the Daily and Climb guard, Missing View 4, Reckon 3.
  - Part 2 (10 Dec): Reckon 4 (stops, curved legs, drift panel) and Steer (EX-21, experimental), Central Point 2 (weights), Hole Punch 4, Painted Cubes 5, Openings 4, Daily epoch 3.
  - Part 3 (10–11 Dec): Glimpse (EX-22), Routes (EX-23), Pen in mind (EX-24, experimental), Orient's 3D board (the `look` bet layer), Knots' ring, three rings, mirror and tube look.
  - Review round (11 and 15 Dec): RV-code-1.3, RV-items-1.3 (Level 2, Word Links 2, Routes, Openings, Glimpse fixed), RV-guide-1.3, fresh players G7–G11; Form version 4 (one camera per item, isometric wherever sizes decide), "Don't ask again" (setting `measureOffers`), the How to play sheet's form tutorials, Knots' Try items and the ring's own Watch and Try.
- Owner decisions in force: the standing rules (since 1.2), the DAT-style focus opt-in, no Duolingo-style streaks (the weekly goal keeps its forgiving count), first session = one tutorial, then Baseline 1, then training.

## Release candidate 1 (0df85e8)
- Switches: px.js and index.html 1.3.0; playtest.js BUILD 'release'; js/engine/daily.js epoch 3 `from: '2026-12-16'` and CHANGELOG "1.3.0 · 2026-12-16" (the planned merge day: move both to the merge day if it differs, then rerun node game and daily, rebuild dist).
- Guide: 73 pages (docs/Parallax-Guide.pdf), What's new in 1.3, version 1.3.0 and December 2026; figures retaken (83). dist/Parallax.html 6,295 KiB.
- Published: the private test page (version 1797343619-4457) and the 1.3 checklist page; links in BRIEF.md and the project status note.

## Verified so far
- Node: the full suite on b86b1ff (code-complete RC): 9,097 checks, 0 failed (73 files, 54 min). After it, the touched files on RC1's code: form 190/0, formats 76/0, chimera 107/0, firstband 21/0, wave3 69/0, knots 458/0 (with knots-b); P2-D's shortcut levels for Form 209/0; P3-K's harness_knots 625/0.
- Browser on RC1 so far: variants.py 7/0; harness_form 263/0, fit.py Form and Knots, phones.py dat (builders' runs).
- Fresh players: G10 Form (before the isometric change: 3/4 practice, 3/5 scored); G11 Orient's board (3/3, 5/5) and Knots (0/3 practice before the fix, 5/5 scored; ring 2/5 before its tutorial).

## In progress
- Browser suite chunk A (harnesses) on /tmp/lead/snap_rc13 -> /tmp/lead/rc13_e2e_a.txt; then chunk B (app files), long runs (phone, desktop, srcdoc), single, twotabs, sw; privacy `--history build main` and the zip; fresh player G12 (Form isometric, Knots after the fix); docs/dev/VERIFY-v1.3.md (draft).

## Next three steps
1. Finish the suites on RC1; fix and cut RC2 if anything real fails (rerun timing-sensitive failures alone first).
2. VERIFY-v1.3.md filled; the project notes (status, brief) synced.
3. The owner's checklist and yes; then the merge per the lead's release runbook (kept outside the repository): date check, push build, push build:main, Pages and CI, Discord text, build log, playbook.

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
