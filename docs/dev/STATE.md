# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-04 12:00 UTC. **v1.2 is RELEASED** (27 Nov 2026); **v1.3 part 1 is being built** on `build` (the owner asked on 4 Dec for at least a fifth of 1.3 now). `main` stays at the 1.2 release plus docs until the next release.

## Phase
- **v1.2: released.** The owner gave the go on 27 Nov without tapping through the release checklist (DECISIONS 27 Nov). `build` and `main` were pushed together after the release rewrite (below); the Pages deployment of the release commit succeeded at 12:21 UTC.
- **v1.3 part 1 (building since 4 Dec 11:55 UTC):** scope, owners and acceptance in docs/dev/v1.3/PART1.md (DECISIONS 4 Dec); requests between owners in docs/dev/v1.3/requests.md. Builders B1 (Library, check tasks practisable, level caption), B2 (fit and layout), B3 (Daily and Climb guard, Missing View, Cube Match, Reckon generators) write docs/dev/progress/P1-B1.md, P1-B2.md, P1-B3.md. After them the lead moves the session guard into the player, runs the suites, a fresh-player run, an independent review, the texts (guide, README, CHANGELOG, CLAUDE.md rule 10), and a private test build 1.3.0-test.1; releasing this part is the owner's call.
- **Rest of v1.3:** docs/dev/PLAN-v1.3.md; items that need research wait for a planned round.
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
1. Builders B1–B3 finish (docs/dev/v1.3/PART1.md); the lead reads their progress files, appends their DECISIONS lines, pushes `build`, and does item 7 (the session guard in the player).
2. Full node suite and the touched browser files, then the full browser suite; a fresh-player run of a practised check task and Pattern Memory; an independent review of the part's diff; the texts.
3. Test build 1.3.0-test.1 on the private test page (playtest mode on); ask the owner whether to release this part. His taps still open: tags, the Discord post for 1.2, the GitHub Support purge (IDs in the project status note).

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
