# VERIFY v1.4: the owner's asks, the standing rules, Parallax's rules and the parts' acceptance, checked against the built files

Release candidate 1, 2026-12-22: the suites ran on a copy of commit 313327e; the candidate is 56e04ae, which adds one shorter
label in the Library, the pictures, the PDF and the rebuilt single file. **Released on 2026-12-22 as 1.4.0** with Parallax Online
switched off. Fresh-player results come from agents that see only screenshots of the app; they cannot follow motion or hear.

## The owner's asks for 1.4 (BRIEF.md has his words; paraphrased here)
| # | Ask | What was built | Evidence | Status |
|---|---|---|---|---|
| 1 | 17 Dec: ideas for 1.4, with his hunch that Rotate and Form need more variety | Rotate: three new figure kinds (bent tubes, branched blocks, balls and sticks), each with its own Watch and Try, dealt as one item in four once a player's level has settled. Form: solids with more faces, notched and two-part solids, pictures from below (elite). Asking to turn a figure the same way, and Form's reverse question, were left out: they train what the held-out check Other Way Round tests | R-items.md, VARIETY.md, rotate-kinds and elite-form tests | Done; two ideas overruled, with the reason |
| 2 | 17 Dec: higher levels, perhaps an "elite level" mode switched on per exercise | elite levels for Rotate, Spin and Form: a switch under the level on the exercise page, an offer at the top of the ladder, levels shown as "100 + n" after ten rated elite answers | ELITE.md, elite, elite-items and elite-form tests, elite.py, form_elite.py | Done |
| 3 | 17 Dec: make Parallax online: a leaderboard, profiles, challenges, stats | Parallax Online: sign-in with Discord, Daily and Climb boards, most improved, a community goal, profiles, challenge links, reports; results re-scored with the app's own engine | ONLINE.md, RV-online-1.4 and its re-check, the local integration, online.py | Built and tested; off in 1.4.0 and 1.4.1, opens in 1.4.2 after his setup |
| 4 | 17 Dec: the online layer inside 1.4; start; simple steps for his part; encourage people to sign up | the steps were sent on 17 Dec; one card on Today, a line on Daily and Climb results that shows the rank a result would share, the announcement's call to sign in; every invitation has "Don't ask again" | online-ui tests, DISCORD-v1.4.md | Done; the setup is his |

## The standing rules (RULES.md)
| Requirement | Evidence | Status |
|---|---|---|
| Fun: clear goals, fast feedback, visible growth, variety, wins worth sharing, a reason to come back that never punishes a missed day | boards on identical items with the player's neighbourhood, a goal reached together, challenge links; new figures and elite levels for players who had reached the top | Done |
| No Duolingo-style streaks | unchanged; no day counts online either | Done |
| Fast progress at the edge on every dimension | elite items are dealt only near a player's level; a player at the top of a ladder gets items that are still hard | Done |
| Transfer by portfolio | variety is Rotate's bet; the kinds put different figures under the same transformation | Done |
| Measurement | no Spatial Check result goes online; the near check Other Way Round is protected (ask 1) | Done |
| Two-minute start, tested on fresh agents | the table below | Done |
| Chimera | node chimera; shell.py 274/0; the online screens and share texts included | Done |
| Licences and originality | the Worker is MIT and uses no library; every new item is generated and checked | Done |
| Data | everything stays on the device unless the player signs in; a record that never went online is exactly 1.3's; export and delete online | online-ui, RV-code-1.4 L2 | Done |
| Interactive check-ins | the release checklist page: eight taps before the release, two after it on the live site | Done |

## Parallax's rules (CLAUDE.md 1–16)
| # | Rule | Evidence | Status |
|---|---|---|---|
| 1 | Chimera | node chimera; shell.py 274/0 (the welcome, the card, the links, the sandboxed frame) | Done |
| 2 | Wording | RV-guide-1.4 (2 high, 8 medium, 13 low; all fixed) | Done |
| 3 | Test hygiene | every item generated; the DAT-style formats follow the formats only, with the ADA line | Done |
| 4 | Solver-verified items | RV-items-1.4 and its re-check with the reviewer's own code: 0 key errors, 0 achiral figures, 0 chirality failures in 57,600 Rotate, 6,000 elite Rotate, 16,200 Spin and 36,900 Form items | Done |
| 5 | Shortcut solvers ≤ chance + 10 | the re-check: every dealt cell within bound or scoped with a cap (Rotate's same-or-mirror at 20° and 40°, its pick forms at 40° about the picture axis; Form's rules with a floor of a third); cells no fair item fills are never dealt (`def.excludes`): the reviewer's own simulated players got about 201,000 Rotate and Spin items in every mode, none in a left-out setting, and 12,000 replayed answers give the same records and levels as before | Done |
| 6 | Runs everywhere | file://, a server with its service worker (sw.py 75/0), the single file (single.py), the sandboxed frame (shell, screens, play), five phone sizes; online parts only on the live site, elsewhere one line with the address (online.py 120/0) | Done |
| 7 | Timing validity | the online layer sends and saves nothing while a session runs or starts (RV-code-1.4 M1, fixed); long runs with stimuli at their real speed: 2 of about 1,350 answers voided | Done |
| 8 | Accessibility | Enlarge for options, by keyboard and touch; every item fits at seven phone sizes and a laptop's (fit.py 31/0, phones.py 459/0); at 130 % text the answer strip leaves the marks in view | Done |
| 9 | Track as attention practice | unchanged | Done |
| 10 | Measurement | unchanged; the Check never deals elite items or the new kinds | Done |
| 11 | Game layer | boards: top three and the neighbourhood, shared ranks, speed never ranked, most improved and a cooperative goal; DECISIONS names the harm each choice avoids | Done |
| 12 | Licences | unchanged files; the local test tools' LGPL library is a development dependency only (DECISIONS 17 Dec) | Done |
| 13 | Privacy | RV-online-1.4: what is stored matches docs/privacy.md; the check runs on every push; `--tree` and the release zip clean; `--history build main` finds only our own 1.3 release files, put back into the uploads folder by the platform (hashes compared) | Done |
| 14 | Plateaus | a plateau and the weekly notes never name a form that is not dealt (excludes.test) | Done |
| 15 | Transfer bets | unchanged | Done |
| 16 | Two-minute start and modes | the table below; elite Spin names Speed mode first | Done |

## Two-minute start: fresh agents that see only the app (phone, 390 × 844)
| Exercise | Result | Status |
|---|---|---|
| Rotate, bent tubes | F1: first right answer after 9 actions and about 160 words | Pass |
| Rotate, branched blocks | F1: about 13 actions, 150 words, one miss on a flat-looking first item, since replaced | Pass |
| Rotate, balls and sticks | F1: 7 actions, 140 words | Pass |
| Rotate, elite | F1: no right answer in five; figures too small. Since then Enlarge, plain words, the switch under the level. F3: 4 of 4 right; its first tilted turn came with the Elite tag alone, so each new kind of elite item now says in one line what is new | Pass |
| Spin, elite | F2: 3 of 5 right; Enlarge "works well and is needed" | Pass |
| Form, elite | F2: 3 of 5 right; pictures from below had no cue, since added | Pass |
| Form for a newcomer | F2: 7 actions, about 470 words, at the two-minute limit; How to play cut since. F3: 6 actions, about 345 words (1.5 minutes at 230 words a minute), right at the first try | Pass |
| The first session (welcome, Spin's tutorial, the starting-point check) | F3, with Spin's shorter tutorial: first right answer after 7 actions and about 235 words, the tutorial's end at 14 actions and 430 words, first real answer at 16 actions and 460 words; 4/4 in practice, 6/6 in the session | Pass |

## Reviews (docs/dev/reviews/)
| Review | Findings | Status |
|---|---|---|
| RV-online-1.4 (security and privacy) | 2 high, 5 medium, 12 low; re-check: 3 new lows | Highs, mediums and the new lows fixed; two lows accepted in part (DECISIONS 18 Dec) |
| RV-code-1.4 | 0 high, 1 medium, 7 low | The medium and five lows fixed (L1–L4, L6); L5 and L7 stay in PLAN-v1.4.md item 12 |
| RV-items-1.4 | 2 high, 4 medium, 8 low; re-check: 1 new low | Fixed, scoped with a cap, or never dealt |
| RV-guide-1.4 | 2 high, 8 medium, 13 low | All fixed |

## Deliverables
| Deliverable | Where | Status |
|---|---|---|
| Repository ready for GitHub Pages | `main` = `build` (fast-forward 606312b -> b2db4fb on 22 Dec after the owner's yes) | Released; Pages deployed b2db4fb, the live site reports 1.4.0 |
| One self-contained HTML file | dist/Parallax.html (6,778 KiB) | Done |
| PDF guide | docs/Parallax-Guide.pdf (80 pages, 133 links, no overflow; every changed picture looked at) | Done |
| Discord announcement under 2,000 characters | docs/dev/DISCORD-v1.4-offline.md (1,329 characters); docs/dev/DISCORD-v1.4.md (1,786) for the day online opens | Given to the owner at the release |
| Build log and playbook lessons | project docs | Written at the release |

## Suites on the release candidate
| Suite | Where | Result |
|---|---|---|
| Node, full (six CI shards) | GitHub, on 313327e, 4864bd1 and ae42317 | green |
| Browser, all 59 files beside the long runs and the online part | a copy of 313327e | 10,442 checks passed, 2 failed: rotate_kinds.py's Your Train mix check needed more Rotate items than the busy machine dealt; the check now waits for them, and the file passes (360/0) |
| The online part in the browser (online.py) | the same copy, with a local Worker and a Discord mock | 120/0 |
| A 1.3 record opened in 1.4 | every exercise rated in 1.3, exported, imported | every level and range the same, no errors |
| Long runs: a bot in every mode | phone: 1,078 answers; desktop: 268 and two complete Spatial Checks; the sandboxed frame: Train, the Daily and Free play | no errors, no stalls, 2 answers voided; the export opens again unchanged. The sandboxed run first stood still because its bot pressed Escape before any click in the frame, which the new Chromium sends to the page around it; a player closes the welcome with a tap |
| Local integration of the server | the Worker on this machine with the mock | 79/79 |
| Privacy: `--history build main`, `--tree`, the release zip | row 13 above | clean |

## 1.4.1, Parallax as an app
The standing rules gained "Install on the phone" on 21 Dec, the evening before 1.4.0 went out; the table above was filled from
an older copy of them, so it missed the line. 1.4.1 adds what was missing. The exercises, the engine and the player are those of
1.4.0, file for file. **Released on 2026-12-22** (`main` 8f42de3 -> 7d55975 after the owner's yes); the live site reports 1.4.1, and
Chrome offers the install there.

| The rule | Where | Checked by |
|---|---|---|
| Installs from the web address, and the app offers it | manifest.webmanifest, icons/ and sw.js (since 1.2); js/ui/install.js | tests/e2e/install.py; on a real phone: open, below |
| A permanent entry, with an install button where the browser provides one and the steps for iPhone | More → Parallax as an app, the footer, Settings → Your data; the screen `#/install` | install.py: entry, ios, elsewhere |
| One offer between sessions after two finished sessions, never in a session, never a second time | Today's card on phones and tablets; the setting `installOffer` | install.py: offer; tests/node/install.test.mjs |
| Works offline; a new version at the next launch or on "Update now", never during a session | sw.js; the toast, Today's card and the screen's Updates | sw.py; install.py: update; sw.test.mjs |
| iPhone: storage of its own, apart from Safari, with the backup steps | the steps, Today's card, the home-screen app's first welcome, Settings | install.py: ios |
| No store, no APK, no name of the owner | the manifest names the Chimera community | read |
| Installing on a real phone is on the release checklist | the private checklist page, items 4 to 6 | the owner, after the release |

| Suite | Result |
|---|---|
| Node, full (six CI shards) | green on efb9098 and on the candidate c252c34 |
| Browser: the 25 files that load the whole app (install.py is new) | 4,009 checks passed, one failed once: clock.py reads the deadline bar 200 ms after "Time is up", and on the busy machine the bar had stopped a little short of empty; alone it passes (32/0). The other files draw single exercises, which this version does not touch |
| The update players will get: the files of the live 1.4.0, then these, on one site | the first launch after it still runs 1.4.0 and fetches 1.4.1, the next runs 1.4.1, also offline; the saved record is the same except for the new setting and the version stamp |
| Guide: 80 pages, 133 links; pages 3, 8, 11, 12 and 71 read | fine |

## 1.4.2, Hard mode, the faster climb, elite that shows up
Asked for on 25 December: a player had said that Parallax feels light most of the time and that elite levels he had switched on
did not come up; the owner thought of a faster progression or a tough mode, saw the proposal of three parts and said go.
**Released on 2026-12-26** (`main` e228236 -> 7ffd1bf after the owner's yes); the live site reports 1.4.2, How hard is in Settings,
and choosing Hard there puts the switch on Today.

| What was promised | What was built | Checked by |
|---|---|---|
| Hard mode: a switch in Settings and on Today, off by default, about 2 in 3 right with fewer easy questions | "How hard" (Relaxed, Normal, Hard) in Settings, Training; the Hard mode switch on Today's session card after a first session; js/ui/hard.js | hard.py at 390, 360 and 1366 px; hard.test; in the 200-learner simulation Hard's target items came out 67.4 % right against 65.5 % aimed at |
| Hard mode for players at the top | up to four in ten items with Speed's deadline where no ordinary item is hard enough: at level 90 79 % right in Normal, 74 % in Hard | hard.test; the check of the fixes (none at level 75, 7 exercises at 85, 35 % of items there) |
| A faster climb for everyone | big steps until the second miss; a start by the levels on three other exercises | sim-climb.mjs, 60 players a level: light items in the first ten sessions at level 90 67 % (1.4.1), 36 % (Normal), 9 % (Hard); at level 8 far too hard 1, 1 and 2 % |
| Elite that shows up | the exercise takes a place in about every second session; Play elite now; elite items from level 80 in Hard | elite.py, hard.py, form_elite.py; the check of the fixes in 11 settings |
| Nothing moves for a player who changes nothing | settled players in Normal are dealt what 1.4.1 dealt, item for item, bests included | tests/node/fixtures/hard-141.json (11 cases); review B 240 cases; the check 40 cases and 60 sessions |

| Standing rule or Parallax rule touched | Evidence |
|---|---|
| Fast progress; the default holds difficulty at the edge | the climb above; ranges hold the true ability 96.9 % (Normal), 96.8 % (Hard), 96.5 % (Relaxed) of the time |
| Fun without harm (rule 11) | off by default, never asked about, named only on the results of a session far above Normal's aim, one tap back; bests stay as reachable; DECISIONS 26 Dec names the harm |
| Wording (rule 2) | review of texts and claims: 18 findings, all fixed; no outcome promised; numbers from the scripts named in ENGINE.md §16 |
| Two-minute start (rule 16) | fresh players below |
| Privacy | nothing new is stored but the style, its changes, two marks on a session and one on a best, all without text; the check runs on every push |
| Phone install (1.4.1) | the update path below |

| Fresh player (sees only screenshots) | Result |
|---|---|
| FP1, a newcomer, 390 × 844 | first session: Spin right from the first item after the lesson, 19 of 20; level 16 to 54 after ten items; found the Hard mode switch without help. Found: grade 3 (levels 21–30) under level 54, fixed (fix round 3) |
| FP2 as a strong returner (Rotate at 100, 390 × 844) | found the elite switch on Rotate's page, said in its own words what it adds and how often it comes, and it came out so; Play elite now dealt elite items after the warm-up (1 of 6 right). Found: a baseline card came before them; fixed |
| FP2 as a newcomer | Spin 9 of 12 in the first session; before touching the switch: "harder items, no easy ones, more misses"; in Hard mode 6 of 6 right on new exercises under "misses are part of the plan"; the line now says that a new exercise starts easy |

| Suite | Result |
|---|---|
| Node, full (six CI shards) | green on every pushed commit of the version (the last three runs before the candidate too) |
| Browser: the 26 files that load the whole app, on 2d869bb | 4,218 checks passed, 2 failed: both still asked for wording that a fix round had changed; updated |
| Browser: the 14 files that show what fix round 3 changed, on 8a9f910; 13 files again on the candidate a9a084e | 2,765 and 1,743 checks, none failed |
| Browser: the two timing files, alone, on the candidate | 78 checks, none failed |
| A long run at real speed as a strong player in Hard mode, elite on (phone, 412 × 880) | 355 answers in Train and Path, 0 voided, no stall, no error |
| The update players will get: the files of the live 1.4.1, then these, on one site | the first launch after it still runs 1.4.1 and fetches 1.4.2, the next runs it, also offline; the saved record is the same but for the version stamp |
| Privacy | `--tree` and the release zip clean; `--history build main` finds only our own two 1.3 files, as before |

## For the owner
- The setup for Parallax Online (the update after 1.4.2).
- How Hard mode and Play elite now feel, and whether Parallax still feels light to the players who said so.
- What only a person can judge: installing on a real phone and opening it in airplane mode, the steps on an iPhone, figures and Enlarge on a real phone, Discord sign-in from the browser and from the home-screen app, Steer's motion, the sound.
