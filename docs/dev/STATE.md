# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-21 21:30 UTC. **v1.3 is released** (16 Dec; `main` 606312b). **v1.4 is being built** on the owner's go of 17 Dec:
plan docs/dev/v1.4/PLAN.md. All four parts are built; the verification round is in its last third. The build sat idle
from 18 Dec 15:54 to 21 Dec 21:18 UTC (the session's server stopped with two agents running); nothing was lost.

## Phase
- **A Online** (docs/dev/v1.4/ONLINE.md): server, app, deploy and verify jobs built. Security review RV-online-1.4 (2 high,
  5 medium, 12 low) and its re-check: both highs and every medium fixed; two lows accepted in part (DECISIONS 18 Dec). Node online- 1,000/0,
  local integration 79/79, tests/e2e/online.py 120/0. **Not live:** the repository secrets are missing (the deploy job
  says so), and js/core/net.js `ADDRESS` is empty, so online stays off everywhere.
- **B Elite levels** (ELITE.md): Rotate, Spin, Form; top levels by the engine 140, 129, 148 (Rotate to be recomputed at the
  release). After the reviews: the switch sits under the level, plain words, the level passes 100 after ten rated elite
  answers, Enlarge for options, Spin's elite picks five options only, Form's pictures from below say so.
- **C Rotate** (VARIETY.md): bent tubes, branched blocks, balls and sticks; then **Rotate version 2** for every form
  (0ebda45): copies and mirrors posed so neither lies nearer the reference, one solver set per cell
  (tests/node/rotate-cues.mjs), Daily epoch 4 with `from: null` until the release day.
- **Form version 5**: the easiest foil level no longer gives the key away through the markings.
- **D Texts** (T1): guide, CHANGELOG "1.4.0 · unreleased", README, docs/dev/DISCORD-v1.4.md (1,859 characters) cover
  everything except Rotate 2, the cells never dealt, and Form's last follow-up.

## In progress (agents; each writes only the files named)
- **RK**, in a second worktree on branch rk-v2-wip (WIP commits; backup on origin `excludes-wip`): `def.excludes(params)`, a
  definition's list of cells no fair item fills, read wherever items are chosen or built (DECISIONS 18 Dec, "on RK's
  Rotate 2 report"). Also: js/engine/trainmix.js keep() drops a form with no dealt setting, three spots in plateau.js, the
  desktop fit of Rotate's hardest pick. Comes to `build` as one commit when every test passes.
- **RV-items**: re-check of Rotate 2, Spin's elite items and Form 5 → "Re-check" section in
  docs/dev/reviews/RV-items-1.4.md.

## Next three steps
1. Fix what the item re-check finds; T1 round 5 (Rotate 2, the cells never dealt, Form's follow-up); RV-guide-1.4.
2. Release candidate: switches (px.js and index.html 1.4.0, playtest BUILD 'release', Daily epoch 4 `from` and the
   CHANGELOG date = merge day, guide cover, colophon and meta), figures, PDF, dist/Parallax.html; browser suite in chunks
   and long runs on a snapshot; VERIFY-v1.4; the checklist page.
3. The owner: online setup, or a release with online off; then the checklist and his yes.

## Verified
- CI on 98683b7: the full Node suite in six shards, green. The three red runs before it were the shard budget (901 s
  against 900 s), solved by the sixth shard, and patviews' p95 timing (60.8 ms against 60 ms on a busy runner).
- Browser, during the fix rounds: play.py 328/0, check.py 113/0, flows 72/0, elite.py (all parts), form_elite 114/0,
  harness_rotate 91/0, harness_form 263/0, harness_spin 82/0, practise 57/0. The full suite on one commit is still to do.
- Fresh players F1 and F2: every new Rotate kind, elite Spin and Form, and Form as a newcomer were playable; findings
  fixed. Form's path was at the two-minute limit before its texts were cut from 353 to 244 words: rerun it.
- 1.3's tables: docs/dev/VERIFY-v1.3.md.

## Known and left for later (docs/dev/PLAN-v1.4.md items 8–13)
- Rotate 2: same-or-mirror at 20° and 40° is a scoped exception; one solver outside the set reads 26–29 % on some cells.
- Spin's ordinary pick form (33–45 % on the pair cues) is never dealt in 1.4; a Spin 2 needs another format.
- The engine: random slips on easy items may pull a rating down too far (simulate before changing anything).

## Open owner items
- Parallax Online setup (Cloudflare, Discord, four GitHub secrets): asked on 17, 18 and 21 Dec; he can also choose a
  release with online off.
- Tags v1.1.0–v1.3.0 (his taps under Releases; the proxy refuses tags); the GitHub Support purge of the old commits;
  the side branches rk-v2-wip, wip-online-round and excludes-wip (the proxy cuts branch deletes). Unchecked by a person:
  Steer's motion, the sound, the feel on a real phone.

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`;
  private values in the git-ignored `.privacy.local`). Commit with `TZ=UTC`, no session-link line, keep
  `Co-Authored-By`. Times written in files come from `date -u` at that moment.
- `--tree` can call dist/Parallax.html and the guide PDF "identical to one the owner sent": the platform may put our own
  released files back into the uploads folder. Compare hashes before you treat it as a leak; the next build ends it.
- Commit IDs cited from before 27 Nov refer to the old history. Clones made before 27 Nov 12:21 UTC must not push.

## Dead ends
- **Ending the lead's turn with agents running and no check-in armed** cost three days (18–21 Dec): keep a scheduled
  check-in while anything runs, and commit work in progress on a side branch.
- **The workspace can be replaced, not only restarted** (18 Dec 11:12 UTC): push at every step; keep tools in the repository.
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load: rerun alone first.
- **Tags, branch deletes, the refs and Pages write APIs, and fetching github.io from the shell** fail through the proxy.
- **A tappable question blocks the lead's turn** until the owner answers: ask in a message when other work can go on.
- **`git commit -- docs/shots` commits tracked files only:** new figures need `git add` first.
- **The privacy check refuses home-folder paths in committed files**, and stamps later than their commit.
