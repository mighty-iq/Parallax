# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-10 23:45 UTC. **v1.2 is RELEASED** (27 Nov 2026). **v1.3 is built** (parts 1 to 3; the owner chose on 10 Dec to keep building before a release): fix rounds from fresh-player runs are running, then one verification round and the release round. `main` stays at the 1.2 release plus docs.

## Phase
- **v1.2: released.** The owner gave the go on 27 Nov without tapping through the release checklist (DECISIONS 27 Nov). `build` and `main` were pushed together after the release rewrite (below); the Pages deployment of the release commit succeeded at 12:21 UTC.
- **v1.3 part 1 (built 4 Dec):** scope and acceptance in docs/dev/v1.3/PART1.md (DECISIONS 4 Dec). Built by B1 (Library: check tasks practisable after a warning, the level caption), B2 (fit and layout), B3 (the Daily and Climb skip of device-voided items, Missing View 4, Reckon 3, Cube Match logged) and the lead (the stem guard in the player, record format 5, texts); notes in docs/dev/progress/P1-*.md. An independent review (docs/dev/reviews/RV-part1-1.3.md: 0 high, 5 medium, 12 low) and a fresh-player run led to one fix round (all mediums fixed or logged; lows fixed or logged). Test build 1.3.0-test.2 (24b0881) is on the private test page with playtest mode on.
  - Verified: node 8,017 checks on the part's first tree (2 failures: a timing check under load, passing alone, and a format number fixed since); the touched node files again after the fix round; browser files screens, fit, flows, play, bets, check, game, phones, plateau, practise, sw and twotabs on test build 1 (all passing); on test build 2 single 17/0, preview 10/0 and fit, flows, play, check, game, phones, practise, twotabs and the Mechanisms, Openings and Pattern Memory harnesses passing, screens 387/1 (a game-layer chart label under 13 px that fails now and then, before part 1 too: backlog); node 2,783/0 on the fix round's files; the guide 57 pages without overflow.
  - To release this part (as 1.3.0): BUILD 'release' in js/ui/playtest.js, PX.version and the px-version meta '1.3.0', the CHANGELOG and guide cover dates, the full browser suite and long runs on the candidate, VERIFY, the privacy history pass, then `main` with the owner's yes.
- **v1.3 part 2 (built 10 Dec):** docs/dev/v1.3/PART2.md. P2-R: Reckon version 4 (stops, curved legs), its drift panel on Progress, 640 × 360 for Reckon and Homing, and Steer (EX-21, experimental, its own rating; the lead's choice). P2-C: Central Point version 2 (weighted targets), show-me for Other Way Round and Motion Graphs, Pattern Memory's tutorial, 640 × 360. P2-D: Hole Punch 4 (and creases through positions), Painted Cubes 5, Openings 4 (near fits; the phone solid); Missing View's retune measured and not kept. B3: Daily epoch 3 (`from` null until the release day) and item-by-item 1.2.0 digests. The lead: the Quick deadline's per-item factor, the guard carrying figure sets, each epoch's frozen variants, the dims switch for ignored dims, the Library's "New in 1.3" row.
- **v1.3 part 3 (built 10 Dec):** docs/dev/v1.3/PART3.md from R3's notes. Glimpse (EX-22, closure speed), Routes (EX-23, spatial scanning), Pen in mind (EX-24, imagery, experimental), Orient's 3D board (the `scene` variant, in Train only through the `look` bet-trial layer), Knots' rope through a ring (in Train), three rings and the mirror variant (explicit picks; mirror experimental) and the tube look (Free play). Rule-5 calls in DECISIONS 10 Dec (Glimpse's shape statistics, Pen in mind's partial memories).
  - Fix rounds running (from fresh-player runs g7 and g8, /tmp/w1a/fp/g7-report.md, g8-report.md): Steer's tutorial (P2-R), Orient's board figure and tags (P3-O), Pen in mind's drawings from seven moves (P3-I); texts round 2 (T1). Glimpse and Routes passed (3 of 3 practice, 5 of 5 scored).
  - At release: set epoch 3's `from` in js/engine/daily.js to the release day and change tests/node/game.test.mjs as docs/dev/v1.3/requests.md says (B3, 10 Dec).
  - Owner's answers in 1.2: every board recommendation; priorities progress > proof > transfer > fun > start > phone > community > PAT; Central Point Quick by default; Climb sounds, new-best sound, Summit; first session = one tutorial, then Baseline 1, then training; the history rewrite at the merge.

Owner decisions:
- D1: the standing rules and the game layer came in v1.2. D2: the DAT-style focus is opt-in. D3: closed on 17 Nov (DECISIONS).
- 14 Nov: no Duolingo-style streaks (a standing rule for every tool); the weekly goal keeps its forgiving weeks-in-a-row count.

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`; private values in the git-ignored `.privacy.local`, recreated in a new container from the script's header). Commit with `TZ=UTC`, no session-link line, keep `Co-Authored-By`.
- **The release rewrite (27 Nov, the owner's yes of 26 Nov):** every old version of four guide files (docs/shots/app-summary.png, app-settings.png, app-section-review.png, docs/Parallax-Guide.pdf) that showed the container's local clock now holds the release copy, and 41 old versions of docs/dev/STATE.md and docs/dev/progress/B4.md (13, 14 and 17 Nov) whose "Updated … UTC" line lay after its own commit now carry that commit's time. All 712 commits got new IDs; authors, dates and file contents elsewhere are unchanged. `python3 tools/privacy_check.py --history build main` is clean over the whole history (commit data included), as are `--tree` and the release zip.
- Commit IDs cited in docs from before 27 Nov refer to the history before that rewrite (their messages are unchanged). Clones made before 27 Nov 12:21 UTC must not push.
- Tools that render the app (tools/shots.py, tools/build-pdf.py) run the browser in UTC.

## Release 1.2.0
- **Shipped:** milestones 1–11. Version 1.2.0; playtest mode behind its Settings switch; Daily v2 from 2026-11-27 (UTC); guide 57 pages (docs/Parallax-Guide.pdf); dist/Parallax.html 5,416 KiB; docs/dev/DISCORD-v1.2.md (1,993 characters) for the owner to post.
- **Verified:** node 7,858/0 on both release candidates; RC1's full browser suite (46 files) and RC2's reruns of the 17 files its fixes touched (3,333/0); long runs on RC2 in every mode (phone 24/0, desktop and srcdoc 33/0); on the release commit the Daily-related node files, single.py 17/0 and game.py 158/0; fresh-player runs of every exercise but Track; independent reviews of code, items, claims, accessibility and the guide. Known misses: VERIFY-v1.2.md "For the owner".

## Next three steps
1. The fix rounds finish; fresh players again for Steer, Orient's board, Pen in mind and Knots' ring (the driver at /tmp/w1a/fp now drags and holds keys).
2. One verification round for parts 2 and 3 (DECISIONS 10 Dec): full node (a run on snapshot /tmp/lead/snap_p23a is under way) and browser suites, an independent review, the item review where 1.2's stopped (Level, Word Links, Missing View's solids, Openings' "fits inside another opening"), the guide figures and PDF; test build 1.3.0-test.3.
3. The 1.3 release round with the owner's yes. His taps still open: tags, the 1.2 Discord post, the GitHub Support purge.

Open owner items: papers he may send (ACCESS.md); the Support purges; the tags. Not run: the O45 search (Reckon's wording about training effects stays as in 1.1).

## Last verified
- **Live site:** the GitHub Pages deployment of 8e5ef43 (the release commit) succeeded on 27 Nov 12:21 UTC; px.js and index.html's px-version read 1.2.0 at that commit. CI passed on both branches for the release push (the rewritten history).
- **v1.2:** see VERIFY-v1.2.md (suites, fresh players, reviews, known misses).

## Dead ends
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load (a Climb run with 9 of 15 items voided beside the long run; harness_views once): rerun alone before calling a failure real.
- **A container restart** stops background runs; their logs survive.
- **Tags, the GitHub refs and Pages write APIs, and fetching github.io from the shell** are blocked through the proxy. Branch pushes and `gh run`/deployment reads work.
- **A tappable question blocks the lead's turn** until the owner answers: on 22 Nov it held the build for four days. Ask in a message when other work can go on.
- **A history pass belongs in every rewrite:** the 27 Nov dry run checked the figures only; `privacy_check.py --history` on the rewritten clone found the late stamps before the push.
