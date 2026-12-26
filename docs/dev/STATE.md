# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-25 23:41 UTC. **v1.4.1 is live** (22 Dec 2026; `main` = e228236). **1.4.2 is being built on `build`** on the owner's go of
25 Dec: Hard mode, the faster climb, elite that shows up. Releasing it needs his yes. Parallax Online opens in the update after it.

## In progress: 1.4.2 (contract docs/dev/v1.4/HARD.md)
Lead alone, in this order: engine (estimator, modes, schedule, elite) with tests/node/hard.test.mjs; screens (js/ui/hard.js, Settings,
Today, the elite button) with tests/e2e/hard.py; texts, guide, changelog, post; simulations; then two engine reviews of one frozen
commit, one review of screens and texts, one fresh player; fixes; test page and the owner's question.
**The standing rules changed on 24 Dec** (reviews, models per role, fix rounds): 1.4.2 is a new piece, so it follows the new ones.

## Phase
- **1.4.0 holds:** elite levels (Rotate, Spin, Form), Rotate version 2 with three new figure kinds, Form version 5, Enlarge,
  Rotate's figures in two rows on upright phones, settings never dealt (`def.excludes`), the guide (80 pages).
- **Parallax Online** (docs/dev/v1.4/ONLINE.md) is built, reviewed and tested against a local Worker, and **off**: the
  repository secrets are missing and js/core/net.js `ADDRESS` is empty. The app then shows no online screen, card or button;
  only the privacy sentence in the footer and at the end of Settings names it. The guide, README and CHANGELOG say that it
  shows once its server is open.
- No builder or reviewer is running.

## Releases (both 22 Dec, both on the owner's yes)
- **1.4.0** at 09:39 UTC (b2db4fb), with Parallax Online switched off.
- **1.4.1, Parallax as an app,** at 12:50 UTC (7d55975). It brings the standing rule "Install on the phone" (added 21 Dec; the
  1.4.0 release was checked against an older copy of the rules: compare the project's copy before every release). js/ui/install.js
  and css/install.css hold the screen `#/install`, Today's one offer, the toast and card for a new version and Update now; the
  entries are in More, the footer and Settings; a fresh home-screen app on an iPhone says how to bring progress over; sw.js
  checks on request. No file of the exercises, the engine or the player changed. DECISIONS 22 Dec has the choices, and
  VERIFY-v1.4.md ends with the rule, line by line.
- Looked at on the live site after the deploy: version 1.4.1, the browser's own install offer held and shown as the Install
  button, "saved on this device" after the first visit. The checklists were not answered; the phone install is on the 1.4.1 one.
- The owner has the single file, the guide and the posts (docs/dev/DISCORD-v1.4.1.md; DISCORD-v1.4.1-both.md covers 1.4.0
  too). The build log and the playbook's lessons are in the project.

## Next three steps
1. **1.4.2, online live**, when the owner says his setup is done and gives the Worker's address: fill `ADDRESS` (no trailing
   slash), bump the version, push `build`, watch the deploy job, check /v1/health and the X-Parallax-Cache header, take the
   "once its server is open" sentences out of the texts, rebuild the PDF and the single file. Then his yes for `main`; his
   sign-in on the live site and from the home-screen app; his admin flag through the workflow's `player` input; the deploy
   rule becomes main-only (DECISIONS); the post is docs/dev/DISCORD-v1.4.md.
2. Players' feedback that the owner forwards: small fixes go on `build` and reach `main` only with his yes.
3. The next version waits for his word. Backlog: docs/dev/PLAN-v1.4.md, its table and items 7 to 17.

## Verified on the releases (docs/dev/VERIFY-v1.4.md has the tables)
- Node: CI's six shards green on every pushed candidate commit.
- Browser: all 59 files, 10,442 checks, on a copy of 313327e (the candidate adds one shorter label); the one file that failed
  passes since its check waits for enough items. Long runs on a phone, a desktop and in a sandboxed frame: no errors.
- 1.4.1: the 25 files that load the whole app, 4,009 checks; one timer check failed once on a busy machine and passes alone.
- Server: local integration 79/79; tests/e2e/online.py 120/0.
- Privacy: `--tree` and the release zip clean; `--history build main` finds only the two files below.
- Fresh players F1 to F3: every new form and the first session pass the two-minute start.

## Known and left for later (docs/dev/PLAN-v1.4.md)
- Rotate 2: same-or-mirror at 20° and 40° is a scoped exception; one solver outside the set reads 26–29 % on some cells.
- Spin's ordinary pick form is never dealt in 1.4; a Spin 2 needs another format.
- The engine: random slips on easy items may pull a rating down too far (simulate before changing anything).
- A strip that also holds a note pushes the top of Rotate's reference off a phone's screen (about one answer in six).

## Open owner items
- Parallax Online's setup (Cloudflare, Discord, four GitHub secrets): asked on 17, 18, 21 and 22 Dec.
- Tags v1.1.0 to v1.4.1 (his taps under Releases; the proxy refuses tags); the GitHub Support purge of the old commits; the
  side branches rk-v2-wip, wip-online-round and excludes-wip (the proxy cuts branch deletes).
- No person has checked: installing on a real phone, figures and Enlarge on one, Steer's motion, the sound.

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`;
  private values in the git-ignored `.privacy.local`). Commit with `TZ=UTC`, no session-link line, keep
  `Co-Authored-By`. Times written in files come from `date -u` at that moment.
- `--history` calls dist/Parallax.html and the guide PDF of commit 3ba7bc4 "identical to one the owner sent": they are our
  own 1.3 release files, which the platform put back into the uploads folder (hashes compared on 22 Dec). Not a leak. The
  1.4.0 files may show up the same way.
- Commit IDs cited from before 27 Nov refer to the old history. Clones made before 27 Nov 12:21 UTC must not push.

## Dead ends
- **Ending the lead's turn with agents running and no check-in armed** cost three days (18–21 Dec): keep a scheduled
  check-in while anything runs, and commit work in progress on a side branch.
- **The workspace can be replaced, not only restarted** (18 Dec 11:12 UTC); the session's process restarts too (several times
  on 22 Dec): push at every step; keep tools in the repository; let long tests write to files outside the turn.
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load: rerun alone first.
- **Tags, branch deletes, the refs and Pages write APIs, and fetching github.io from the shell** fail through the proxy (the
  cloud browser and WebFetch read the live site).
- **A tappable question blocks the lead's turn** until the owner answers: ask in a message when other work can go on.
- **`git commit -- docs/shots` commits tracked files only:** new figures need `git add` first.
- **tools/shots.py keeps an old picture when an item does not come up** ("no item came up"): read its log after every run.
- **The privacy check refuses home-folder paths in committed files**, and stamps later than their commit.
