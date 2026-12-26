# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-26 04:34 UTC. **v1.4.1 is live** (22 Dec 2026; `main` = e228236). **1.4.2 is a tested release candidate on `build`**
(app code a9a084e): Hard mode, the faster climb, elite that shows up. The owner said go to building it on 25 Dec; **releasing it
needs his yes**, asked in the chat on 26 Dec. Nothing is running. Parallax Online opens in the update after it.

## 1.4.2 in short (contract docs/dev/v1.4/HARD.md; checks in docs/dev/VERIFY-v1.4.md)
- **Hard mode:** the engine's three styles got a control: Relaxed, Normal, Hard (Settings, "How hard") and a Hard mode switch on
  Today. Hard aims at 0.55 above chance, with one warm-up and no easy item; near the top of an exercise, where no harder item is
  left, up to four in ten items carry Speed's deadline.
- **The faster climb, for everyone:** big steps until an exercise's second miss (at most 30 answers); a new exercise starts well up
  its range once three others have 20 answers. A best counts the block's items in an exercise's first 50 answers while its level
  is still settling, and the screens say so.
- **Elite that shows up:** an exercise with its switch on takes a place in about every second session; Play elite now from level 60
  (Form 70); elite items join at 80 in Hard, at 95 otherwise.
- **Settled players in Normal are dealt exactly what 1.4.1 dealt** (tests/node/fixtures/hard-141.json; two reviewers checked it).
- Reviews: docs/dev/reviews/RV-1.4.2.md. Three fix rounds; DECISIONS 26 Dec has them; tokens in USAGE.md.
- The standing rules changed on 24 Dec (reviews, models per role, fix rounds): 1.4.2 follows the new ones.

## Next three steps
1. **The owner's yes for 1.4.2.** Then: the release day in CHANGELOG.md (and nothing else dated: the Daily's epochs do not
   change), `node tools/build-single.mjs`, `node tests/node/run.mjs daily game excludes`, push `build` to `main`, look at the live
   site (version, Today's switch, a session in Hard mode), send dist/Parallax.html, the PDF and docs/dev/DISCORD-v1.4.2.md, write
   the build log, the playbook and the status note. Compare the project's standing rules with the local copy first.
2. **The next update, Parallax Online live**, when the owner says his setup is done and gives the Worker's address: fill `ADDRESS`
   in js/core/net.js (no trailing slash), bump the version, push `build`, watch the deploy job, check /v1/health and the
   X-Parallax-Cache header, take the "once its server is open" sentences out of the texts, rebuild the PDF and the single file.
   Then his yes for `main`; his sign-in on the live site and from the home-screen app; his admin flag through the workflow's
   `player` input; the deploy rule becomes main-only (DECISIONS); the post is docs/dev/DISCORD-v1.4.md.
3. Players' feedback that the owner forwards: small fixes go on `build` and reach `main` only with his yes. The backlog is
   docs/dev/PLAN-v1.4.md, its table and items 7 to 20; item 19 (elite ladders for more exercises) is the answer to players at the
   top of the other exercises.

## What is live (1.4.0 and 1.4.1, both 22 Dec)
- **1.4.0:** elite levels (Rotate, Spin, Form), Rotate version 2 with three new figure kinds, Form version 5, Enlarge, settings never
  dealt (`def.excludes`). **1.4.1:** Parallax as an app (js/ui/install.js; the standing rule "Install on the phone").
- **Parallax Online** (docs/dev/v1.4/ONLINE.md) is built, reviewed and tested against a local Worker, and **off**: the
  repository secrets are missing and js/core/net.js `ADDRESS` is empty. The app then shows no online screen, card or button.

## Open owner items
- His yes for 1.4.2, with the checklist page (how Hard mode feels is for a person to say).
- Parallax Online's setup (Cloudflare, Discord, four GitHub secrets): asked on 17, 18, 21 and 22 Dec.
- Tags v1.1.0 to v1.4.1 (his taps under Releases; the proxy refuses tags); the GitHub Support purge of the old commits; the
  side branches rk-v2-wip, wip-online-round and excludes-wip (the proxy cuts branch deletes).
- No person has checked: installing on a real phone, figures and Enlarge on one, Steer's motion, the sound.

## Known and left for later (docs/dev/PLAN-v1.4.md)
- Rotate 2: same-or-mirror at 20° and 40° is a scoped exception; one solver outside the set reads 26–29 % on some cells.
- The engine: random slips on easy items may pull a rating down too far (simulate before changing anything).
- 1.4.2's smaller points: item 20.

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`;
  private values in the git-ignored `.privacy.local`). Commit with `TZ=UTC`, no session-link line, keep
  `Co-Authored-By`. Times written in files come from `date -u` at that moment.
- `--history` calls dist/Parallax.html and the guide PDF of commit 3ba7bc4 "identical to one the owner sent": they are our
  own 1.3 release files, which the platform put back into the uploads folder (hashes compared on 22 Dec). Not a leak. The
  files of later releases may show up the same way.
- Commit IDs cited from before 27 Nov refer to the old history. Clones made before 27 Nov 12:21 UTC must not push.

## Dead ends
- **Ending the lead's turn with agents running and no check-in armed** cost three days (18–21 Dec): keep a scheduled
  check-in while anything runs, and commit work in progress on a side branch.
- **The workspace can be replaced, not only restarted** (18 Dec 11:12 UTC); the session's process restarts too, about every half
  hour on 26 Dec: push at every step; keep tools in the repository; let long tests run with nohup and write to files outside the
  turn; subagents are cut off and resumed, so they write their notes as they go.
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load: rerun alone first.
- **Tags, branch deletes, the refs and Pages write APIs, and fetching github.io from the shell** fail through the proxy (the
  cloud browser and WebFetch read the live site).
- **A tappable question blocks the lead's turn** until the owner answers: ask in a message when other work can go on.
- **`git commit -- docs/shots` commits tracked files only:** new figures need `git add` first.
- **tools/shots.py keeps an old picture when an item does not come up** ("no item came up"): read its log after every run.
- **The privacy check refuses home-folder paths in committed files**, and stamps later than their commit.
- **A rule on the rating's width is not a rule about new players** (K1, 26 Dec): settled ratings are wide too. Test every new
  engine rule on players away for weeks and in every style, not only on the tidy fixture.
