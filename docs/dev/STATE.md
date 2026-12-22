# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-22 03:41 UTC. **v1.3 is released** (16 Dec; `main` 606312b). **v1.4 is a release candidate** on `build`:
the app's code, the pictures, the guide PDF and the single file are those of 56e04ae. It waits for the owner's yes.

## Phase
- **Built and reviewed:** elite levels (Rotate, Spin, Form), Rotate version 2 with three new figure kinds, Form version 5,
  Enlarge, Rotate's figures in two rows on upright phones, settings never dealt (`def.excludes`), the texts, the guide.
- **Parallax Online** (docs/dev/v1.4/ONLINE.md) is built, reviewed and tested against a local Worker, and **off**: the
  repository secrets are missing and js/core/net.js `ADDRESS` is empty. The app then shows none of it; the guide, README and
  CHANGELOG say that it shows once its server is open.
- No builder or reviewer is running.

## Next three steps
1. The owner decides: release with online off now (it follows in 1.4.1), or his setup first. Then his yes.
2. On his yes: if the UTC day is no longer 2026-12-22, move the date in js/engine/daily.js (epoch 4 `from`) and in the
   CHANGELOG, rebuild dist/Parallax.html, run daily, game and excludes in Node. Then `git push origin build:main` (a
   fast-forward), check Pages and CI, send the single file, the PDF and the post, write the build log, merge the lessons
   into the playbook, update this file and the project's status note.
3. Online live (1.4.1, or before the release): fill `ADDRESS`, push, watch the deploy job, check /v1/health and the
   X-Parallax-Cache header, take the "once its server is open" sentences out of the texts, post docs/dev/DISCORD-v1.4.md;
   his sign-in on the live site and from the home-screen app; his admin flag through the workflow's `player` input; the
   deploy rule becomes main-only (DECISIONS).

## Verified on the candidate (docs/dev/VERIFY-v1.4.md has the table)
- Node: CI on ae42317, six shards, green.
- Browser: all 59 files, 10,442 checks, on a copy of 313327e (the candidate adds one shorter label); the one file that failed
  passes since its check waits for enough items. Long runs on a phone, a desktop and in a sandboxed frame: no errors.
- Server: local integration 79/79; tests/e2e/online.py 120/0.
- Privacy: `--tree` and the release zip clean; `--history build main` finds only the two files below.
- Fresh players F1 to F3: every new form and the first session pass the two-minute start.

## Known and left for later (docs/dev/PLAN-v1.4.md items 8–16)
- Rotate 2: same-or-mirror at 20° and 40° is a scoped exception; one solver outside the set reads 26–29 % on some cells.
- Spin's ordinary pick form is never dealt in 1.4; a Spin 2 needs another format.
- The engine: random slips on easy items may pull a rating down too far (simulate before changing anything).
- A strip that also holds a note pushes the top of Rotate's reference off a phone's screen (about one answer in six).

## Open owner items
- Parallax Online setup (Cloudflare, Discord, four GitHub secrets): asked on 17, 18 and 21 Dec.
- Tags v1.1.0–v1.3.0 (his taps under Releases; the proxy refuses tags); the GitHub Support purge of the old commits;
  the side branches rk-v2-wip, wip-online-round and excludes-wip (the proxy cuts branch deletes). Unchecked by a person:
  Steer's motion, the sound, the feel on a real phone.

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`;
  private values in the git-ignored `.privacy.local`). Commit with `TZ=UTC`, no session-link line, keep
  `Co-Authored-By`. Times written in files come from `date -u` at that moment.
- `--history` calls dist/Parallax.html and the guide PDF of commit 3ba7bc4 "identical to one the owner sent": they are our
  own 1.3 release files, which the platform put back into the uploads folder (hashes compared on 22 Dec). Not a leak.
- Commit IDs cited from before 27 Nov refer to the old history. Clones made before 27 Nov 12:21 UTC must not push.

## Dead ends
- **Ending the lead's turn with agents running and no check-in armed** cost three days (18–21 Dec): keep a scheduled
  check-in while anything runs, and commit work in progress on a side branch.
- **The workspace can be replaced, not only restarted** (18 Dec 11:12 UTC); the session's process restarts too (twice on
  22 Dec): push at every step; keep tools in the repository; let long tests write to files outside the turn.
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load: rerun alone first.
- **Tags, branch deletes, the refs and Pages write APIs, and fetching github.io from the shell** fail through the proxy.
- **A tappable question blocks the lead's turn** until the owner answers: ask in a message when other work can go on.
- **`git commit -- docs/shots` commits tracked files only:** new figures need `git add` first.
- **tools/shots.py keeps an old picture when an item does not come up** ("no item came up"): read its log after every run.
- **The privacy check refuses home-folder paths in committed files**, and stamps later than their commit.
