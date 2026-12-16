# VERIFY v1.3: the owner's asks, the standing rules, Parallax's rules and the parts' acceptance, checked against the built files

Release candidates: RC1 0df85e8, RC2 d6d666d and RC3 3ba7bc4 (1.3.0, BUILD 'release'; RC2 adds "Don't ask again" at a tutorial's end and on the first-run card; RC3 adds "Your Train mix", the owner's request of 16 Dec). The browser suite ran on RC1; the files RC2's and RC3's changes touch were rerun on them. Every row names its evidence; known misses are listed again under "For the owner".
Fresh-player times are from agents that see only screenshots of the app (see the two-minute table).

## The owner's asks for 1.3 (BRIEF.md has his words; paraphrased here)
| # | Ask | What was built | Evidence | Status |
|---|---|---|---|---|
| 1 | 28 Nov: which is a player's real level on an exercise, the blue bar or the Path? | answered in the chat; the bar now says "Your level" and names its range as the likely range, and a line under the Path row says how a stage relates to the level (part 1, B1) | CHANGELOG 1.3.0 first line; practise.py and library node tests on test builds 1–2 | Done |
| 2 | 1 Dec: the Spatial Check's tasks in the Library, with a warning that training them spoils the check | a "Spatial Check tasks" section with pages and How to play; the first Practise tap shows a warning that names the cost; a practised task is marked for good (`rec.practised`) and the Check reports it apart, outside the trend, the meter, the combined result and the rungs; Word Links (the control) and Balance are never practised | practise.py (57/0 on test build 2); measure and record node tests; DECISIONS 4 Dec | Done |
| 3 | 4 Dec: at least a fifth of 1.3 now | part 1 (docs/dev/v1.3/PART1.md), published as test builds 1.3.0-test.1 and test.2 with playtest mode | the private test page; RV-part1-1.3 | Done |
| 4 | 10 Dec: keep building the rest | parts 2 and 3 (PART2.md, PART3.md): Reckon 4 and Steer, Central Point 2, the DAT-style fixes, Glimpse, Routes, Pen in mind, Orient's 3D board, Knots' rings | the rows below | Done |
| 5 | 15 Dec: look into a player's Form screenshot (the right answer did not look like the pattern) | the key was right (two independent checks agree), but the four pictures of an item were drawn from two camera heights at random (mixed in 74–77 % of starter items). Form version 4 draws them with one camera, isometric wherever sizes decide: items where a wrong size is drawn nearer the pattern's proportions than the key fell from 9.2 / 17.9 / 22.5 % (band, plain, marked foil 0) to 0 % | P2-D's note; form.test.mjs 190/0; shortcut levels for Form 209/0; fresh players G10 and G12 | Done |
| 7 | 16 Dec: before the release, a player's feedback: let players pick which trainings they get, as another trainer's settings do | "Your Train mix" (docs/dev/v1.3/MIX.md): Settings lists the training exercises by ability group, a switch and one line each, "N of M on", All on and All off; the same switch on each exercise's page; switches for Orient's 3D board (a bet trial, logged) and Knots' ring; at least three stay on; the DAT-style group is the DAT-style focus; the Daily, the Climb, Free play, Path and the Check unaffected; a record without the setting deals exactly as RC2 | mix.test.mjs 100/0 (4 × 200 Train picks identical to RC2's); mix.py 88/0 at 360 × 640, 390 × 844 and 1366 × 768 | Done |
| 6 | 15 Dec: a "don't show this again" button for the baseline check | "Don't ask again" on the Spatial Check's card at session start; Settings → Spatial Check, "Sessions ask for the Spatial Check", brings it back; tutorial ends stop pushing Baseline 1 while it is off; both switches go into the events table | check.py offers scenario (9/0, e6c1509); measure.test.mjs 163/0 | Done |

## The standing rules (RULES.md)
| Requirement | Evidence | Status |
|---|---|---|
| Fun: clear goals, fast feedback, visible growth, variety, wins worth sharing, a reason to come back that never punishes a missed day | four new exercises, Orient's 3D board, Knots' rings and tube look, Reckon's drift panel, the Library's "New in 1.3" row; the 1.2 game layer unchanged; Daily epoch 3 | Done |
| No Duolingo-style streaks | game.test.mjs (no day chains); unchanged since 1.2 | Done |
| Fast progress at the edge on every dimension | each new exercise rates every dimension through the same engine (dims, starter band, the edge rule); Pen in mind's and Glimpse's difficulties are hand-set for the pooled exports to refit (DECISIONS 10–11 Dec) | Done, hand-set steps noted |
| Plateau-breaking | unchanged since 1.2 (plateau.test.mjs) | Done |
| Transfer by portfolio, one bet new or under-tested | every new exercise names its bet (`def.bet`, bets.test.mjs); Orient's 3D board is dealt as a bet trial (the `look` layer), so pooled exports can test whether a 3D picture carries over | Done |
| Progression modes | unchanged; Free play picks variants (rings, mirror, tube look, the 3D board) | Done |
| Measurement | Level 2 and Word Links 2 are probes of their own (versions never mix; probe-upgrade.mjs); practised check tasks are kept out of every measure (rule 10 row) | Done |
| Two-minute start, tested on fresh agents | the table below | Done (Steer's motion is the owner's checklist line) |
| Chimera | node chimera (every tutorial end and share text, the new exercises included); the welcome and the one-tap card unchanged | Done |
| Licences and originality | every new item is generated and checked by its own validator; Glimpse's forty objects are drawn by code from parameters; no test's items or drawings | Done |
| Data on the device; versioned saves; export and import | record format 5 with its upgrade hook (record node tests); 1.2 records upgrade (probe-upgrade.mjs, daily 1.2.0 digests) | Done |
| Interactive check-ins | test builds 1.3.0-test.1 and test.2 with playtest mode; the release checklist page | Done |
| Verification before release | this file | Done |

## Parallax's rules (CLAUDE.md 1–16)
| # | Rule | Evidence | Status |
|---|---|---|---|
| 1 | Chimera | node chimera 107/0 (every tutorial end and share text, the new exercises included); shell.py on RC1 | Done |
| 2 | Wording | RV-guide-1.3 (0 high, 3 medium, 7 low, all fixed, c3bf005); T1's rounds | Done |
| 3 | Test hygiene | every item generated; the DAT-style formats follow the formats only, with the ADA line | Done |
| 4 | Solver-verified items | the full node suite: 9,097 checks in 73 files on RC1's code, 9,205 in 74 files on RC3's, 0 failed; the files touched after it on RC1's code (form 190/0, knots 458/0, firstband, wave3, chimera, formats); RV-items-1.3 checked keys on every new and changed generator | Done |
| 5 | Shortcut solvers ≤ chance + 10 | shortcut-levels 70/0 in the full run, and Form's cells 209/0 after its isometric change; scoped exceptions with DECISIONS lines and per-cell tests (Glimpse's shape statistics, Pen in mind's partial memories, Word Links' "sound of", Hole Punch's seven settings, Steer's bearing) | Done, with the scoped exceptions |
| 6 | Runs everywhere | single.py 17/0 on RC2's single file; sw.py and twotabs.py on RC1; the long run's srcdoc host | Done |
| 7 | Timing validity | clock.py in its full mode (5-minute real-time sessions, 26 minutes) on RC1; every harness's void checks; Steer's ready moment and flag timed from their painted frames | Done |
| 8 | Accessibility | fit.py at 360 × 640, 390 × 844, 640 × 360, 844 × 390 and 1366 × 768 on RC1 (all exercises); phones.py; 44 px targets; keyboard play in every harness | Done |
| 9 | Track as attention practice | unchanged | Done |
| 10 | Measurement | practised check tasks reported apart; no IQ, index, percentile, norm or brain age | Done |
| 11 | Game layer | game.test.mjs (also with epoch 3 dated); game.py on RC1; nothing decorative during `body.px-stim` | Done |
| 12 | Licences | unchanged files (LICENSE, LICENSE-GUIDE.md, vendor and font licences) | Done |
| 13 | Privacy | the privacy check on every push (it stopped one local STATE line with a home-folder path; the unpushed commits were rewritten before any push); `--history build main` clean over 947 commits; `--tree` and the release zip (22 MB, tracked files only) clean on RC2 | Done |
| 14 | Plateaus | unchanged | Done |
| 15 | Transfer bets | every new exercise has `def.bet`; the look layer's exposure is logged | Done |
| 16 | Two-minute start and modes | the table below; the mode lines unchanged | Done |

## The parts' acceptance (docs/dev/v1.3/PART1.md, PART2.md, PART3.md)
| Part | Acceptance | Result | Status |
|---|---|---|---|
| 1 (B1, B2, B3) | check tasks practisable with the warning; fit at five sizes; validators and shortcut tests ≥ 10 000 seeds; the Daily's rule followed | RV-part1-1.3 (0 high, 5 medium, 12 low; fixed or logged); test builds 1–2 | Done |
| 2 (P2-R, P2-C, P2-D) | new rungs, weights and residual fixes with validators and shortcut tests; 640 × 360 | progress notes P2-R, P2-C, P2-D; DECISIONS 10–15 Dec | Done |
| 3 (P3-G, P3-K, P3-O, P3-S, P3-I) | each new exercise or variant with its validator, shortcut tests, tutorial and a fresh-player run | progress notes P3-*; fresh-player runs G7–G11 | Done |

## Two-minute start: fresh agents that see only the app (phone, 390 × 844)
The testers play from screenshots, so their counts run slower than a person's, and they cannot follow motion. Exercises unchanged since 1.2 keep their 1.2 rows (VERIFY-v1.2.md).

| Exercise | Result | Status |
|---|---|---|
| Glimpse (new) | G7: 3/3 practice, 5/5 scored, 13 actions | Pass |
| Routes (new) | G7 and G9: 3/3 practice, 5/5 scored, 12 actions | Pass |
| Pen in mind (new, experimental) | G9: 3/4 practice at first try, 27 actions; its five findings fixed (2156869) | Pass |
| Steer (new, experimental) | G8 and G9: the flag's motion is invisible to screenshots; first right answer at Try 3 in G9; a ready moment added since (e867341) | The owner's checklist line |
| Orient, 3D board | G11: its own Watch, Try, Go (found under Practise; now also under How to play, a65bb3f): rules right, 3/3 practice, 5/5 scored (map items: the board comes in about 3 in 10 target items while its bet arm is on) | Pass |
| Knots, rope through a ring | G11 (before the fix): Knots' Try 0/3 at first try, then 5/5 scored; the ring 2/5 in Free play with no tutorial of its own. Fixed by P3-K (86c48ac, d178be5): clearer Try items, the ring's own Watch and Try, the first ring item names it. G12 on RC1: Knots 2/3 practice, 5/5 scored; the ring's own tutorial found under How to play, 2/3 practice (its Free play items not played: the driver cannot open a native select) | Pass; the ring's rule wording in PLAN-v1.4 |
| Form version 4 | G10 (one height, before the isometric change): rules right, 3/4 practice, 3/5 scored, one loss to a foreshortened key. G12 on RC1 (isometric): rules right, 2/4 practice, 4/5 scored; proportion-only choices hard to judge at 390 px (PLAN-v1.4) | Pass |
| A practised check task, Pattern Memory | part 1's fresh run on test build 1; its findings fixed in the fix round (DECISIONS 4 Dec) | Pass |

## Reviews (docs/dev/reviews/)
| Review | Findings | Status |
|---|---|---|
| RV-part1-1.3 | 0 high, 5 medium, 12 low | Mediums fixed or logged; lows fixed or logged |
| RV-code-1.3 | 0 high, 1 medium, 5 low | M1 fixed (epoch 1's Orient, a fixture of 208 items), L1–L2 fixed, L3–L5 kept (PLAN-v1.4) |
| RV-items-1.3 | 5 high | Level 2, Word Links 2, Routes, Openings and Glimpse fixed; Steer's bearing kept (scoped) |
| RV-guide-1.3 | 0 high, 3 medium, 7 low | All fixed (c3bf005) |

## Deliverables
| Deliverable | Where | Status |
|---|---|---|
| Repository ready for GitHub Pages | `main` = `build` (fast-forward 6fad831 -> 6a0bfb1 on 16 Dec after the owner's yes) | Released; Pages deployed 6a0bfb1, the live page reports 1.3.0 |
| One self-contained HTML file | dist/Parallax.html (RC3, 6,336 KiB) | single.py 17/0 |
| PDF guide | docs/Parallax-Guide.pdf (73 pages, no overflow; metadata names the Chimera community, dates in UTC) | Built on RC3 |
| Discord announcement under 2,000 characters | docs/dev/DISCORD-v1.3.md (1,943 characters) | Sent to the owner at release |
| Build log and playbook lessons | project docs (the v1.3 build log; lessons merged into the playbook) | Written at release |

## Suites on the release candidates
| Suite | Where | Result |
|---|---|---|
| Node, full | b86b1ff (the code-complete candidate) | 9,097 checks in 73 files, 0 failed (54 minutes) |
| Node, files touched after it | RC1 and RC2 code | form 190, formats 76, chimera 107, firstband 21, wave3 69, knots 458, measure 163 (with playtest, sw), all passed |
| Browser, harnesses and format files | RC1 | 36 files, 6,501 checks; 1 failure under load (harness_views), passing alone (180/0) |
| Browser, app files | RC1 | 19 files, 2,989 checks; 1 failure, a stale count in the test (20 training exercises; 1.3 has 24), fixed and passing (388/0) |
| Browser, files RC2's change touches | RC2 | play 328/0, check 111/0, flows 72/0, single 17/0 |
| Long runs (a bot playing every mode, 150+ items each) | RC2's app | phone 21/0 (Train, Path, Speed, Threshold, Free play, Daily, a check: about 940 answered items, 0 voided); desktop with the sandboxed srcdoc host 33/0 (about 990 items, 0 voided) |
| Privacy | RC2 | `--history build main` clean (947 commits); `--tree` clean; the release zip clean |
| Node, full | RC3's code (38aa3ed; later commits texts, figures, PDF and the single file only) | 9,205 checks in 74 files, 0 failed |
| Browser, files RC3's change touches | RC3 | mix 88/0, check 111/0, play 328/0, flows 72/0, practise 57/0, overlap 58/0, variants 7/0, harness_rotate 91/0, shell 274/0, screens 388/0, bets 387/0, plateau 30/0, game 155/0, single 17/0, twotabs 11/0 |
| Long run, phone | RC3 | 24/0 (Train, Path, Speed, Threshold, Free play, Daily, a check: about 680 answered items, 2 voided while the node suite ran beside it) |
| Privacy | RC3 | every push checked by the hook since RC2's full-history pass; `--tree` and the release zip clean |

## For the owner
- He said yes on 16 Dec without answering the release checklist (as at 1.2); the merge was a fast-forward on the day the Daily's epoch 3 and the CHANGELOG already name (2026-12-16), so nothing moved. Not checked by a person: Steer's motion, the sound, the feel on a real phone.
- Known misses to accept: Steer's one-second flag and the walk cannot be judged from screenshots (his checklist line); Form's proportion-only choices stay hard at 390 px, and Knots' ring has no counting rule in its tutorial (both in PLAN-v1.4); Word Links' small word pools repeat over months (safe for a control, PLAN-v1.4); the scoped shortcut exceptions in rule 5's row; Glimpse's and Pen in mind's difficulty steps are hand-set for the pooled exports to refit; 1.2's known misses stand (VERIFY-v1.2.md).
- Tags: v1.1.0, v1.2.0 and v1.3.0 are his taps under Releases (the proxy refuses tags). The GitHub Support purge of the commits replaced on 27 Nov is still open (IDs in the project status note).
- Not run: the O45 search for a randomised path-integration training study, so Reckon's and Steer's wording about training effects stays modest.
