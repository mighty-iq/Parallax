# STATE: Parallax (rewritten at every milestone; under 100 lines)

Updated 2026-12-18 11:22 UTC. **v1.3 is released** (16 Dec). **v1.4 is being built** on the owner's go of 17 Dec: plan
docs/dev/v1.4/PLAN.md. Parts A (Parallax Online), B (elite levels) and C (Rotate's figure kinds) are built and their
texts written; the verification round has started. Part A goes live after the owner's setup (Cloudflare, Discord, four
GitHub secrets) and the Worker address in js/core/net.js `ADDRESS`.

## Phase
- **v1.4** (DECISIONS 17–18 Dec):
  - Research R-items (docs/research/v1.4/R-items.md): elite bands, Rotate kinds; "turn it the same way" and Form's
    reverse question deferred (they train what Other Way Round tests).
  - **A Online.** A1 server (server/, tools/deploy-server.mjs, tools/online-verify.mjs, .github/workflows/server.yml;
    Node online- 450 checks; local integration 55/55 with `npm install` then `node tests/online/run.mjs`). A2 app
    (js/core/net.js, js/engine/online.js, js/ui/online.js, js/ui/boards.js, css/online.css; tests/e2e/online.py 82/0,
    online-ui 67/0). A3 live waits for the owner: fill `ADDRESS`, push (the server workflow deploys), check /v1/health
    and the X-Parallax-Cache header on workers.dev (requests.md item 17), rerun the file:// suites that open Settings,
    his sign-in on a phone (also from the home-screen app), the admin flag through the workflow.
  - **B Elite levels** (docs/dev/v1.4/ELITE.md): Rotate R+1–R+5, Spin S+1–S+3 (EL), Form e1–e6 (FE). Top levels by
    the engine: Rotate 140, Spin 129, Form 148. elite-items 103/0, elite 110/0, elite-form 54/0 and 41/0; e2e elite
    129/0, form_elite 73/0.
  - **C Rotate's figure kinds** (docs/dev/v1.4/VARIETY.md): bent tubes, branched blocks, balls and sticks, each with
    same-or-mirror and pick; Train deals one item in four as a kind after 60 rated answers with σ ≤ 0.45
    (js/engine/trainmix.js); Library words per kind. rotate-kinds 188/0, deal 21/0, e2e rotate_kinds 134/0 plus the
    Library words 7/0.
  - **D Texts** (T1): guide (What's new in 1.4, Elite levels page, Online sections, Rotate kinds panel), CHANGELOG
    "1.4.0 · unreleased", README, Discord post (docs/dev/DISCORD-v1.4.md, 1,859 characters, with the sign-up call).
    At release: cover, colophon and meta 1.4.0 + month; the CHANGELOG date = merge day.
  - Rotate's cube form: two rule-5 readings found by RK are scoped for 1.4 and fixed in a Rotate version 2 with its own
    Daily epoch (DECISIONS 18 Dec; docs/dev/PLAN-v1.4.md item 10).
- **v1.3: released** 16 Dec; **v1.2** 27 Nov (DECISIONS). Owner decisions in force: the standing rules, the DAT-style
  focus opt-in, no Duolingo-style streaks (the weekly goal keeps its forgiving count), first session = one tutorial,
  then Baseline 1, then training; online opt-in inside 1.4 (17 Dec).

## In progress (agents; each writes only the files named)
- RV-online: security and privacy review of server/ and the app's online parts → docs/dev/reviews/RV-online-1.4.md.
- RV-items-1.4: independent review of the elite and kind item pools → docs/dev/reviews/RV-items-1.4.md.
- FP: the fresh-player driver, now kept in the repository → tests/e2e/fp_driver.py (+ one CLAUDE.md line).
- RK: per-level caps for the cube form's scoped readings → tests/node/rotate-kinds.test.mjs (or rotate.test.mjs).

## Next three steps
1. Fix rounds from RV-online and RV-items; fresh players on the driver: each Rotate kind's two-minute start, elite
   Rotate and Form for a player seeded at the top, the online screens signed out.
2. RV-code-1.4 (elite and kinds UI, record fields, merge, accessibility) and RV-guide-1.4; browser e2e chunks and long
   runs on a snapshot (CI's five shards are the full Node suite on every push).
3. The owner's setup → A3 live; then the release round (switches, PDF, dist, VERIFY-v1.4, checklist page, his yes).

## Verified
- CI (the full Node suite in five shards) green through 4f3bfb9; later pushes run on GitHub.
- The builders' own runs above; privacy `--tree HEAD` clean at 4e54340.
- 1.3's tables: docs/dev/VERIFY-v1.3.md.

## Open owner items
- Parallax Online setup: asked at ~08:05 UTC on 18 Dec whether it is done and for the workers.dev address; no answer.
- Tags v1.1.0–v1.3.0 (his taps under Releases; the proxy refuses tags); the GitHub Support purge of the old commits
  (27 Nov rewrite); papers he may send (ACCESS.md). Unchecked by a person: Steer's motion, the sound, the feel on a
  real phone.

## Privacy (standing rules, binding since 17 Nov)
- Every push runs tools/privacy_check.py through the pre-push hook (`git config core.hooksPath tools/githooks`;
  private values in the git-ignored `.privacy.local`). Commit with `TZ=UTC`, no session-link line, keep
  `Co-Authored-By`. Times written in files come from `date -u` at that moment (a stamp later than its commit blocks
  the push).
- The 27 Nov release rewrite: commit IDs cited in docs from before 27 Nov refer to the old history. Clones made before
  27 Nov 12:21 UTC must not push.
- Tools that render the app (tools/shots.py, tools/build-pdf.py) run the browser in UTC; the PDF's dates are in UTC.

## Dead ends
- **Browser slots** are the bottleneck (two). Timing-sensitive browser files fail under full CPU load: rerun alone
  before calling a failure real.
- **The workspace can be replaced, not only restarted** (18 Dec ~11:12 UTC): everything outside the fresh clone was
  lost, unpushed commits and git-ignored files included. Push at every step; keep test tools in the repository (the
  fresh-player driver lived outside it and is being rebuilt inside).
- **Tags, the GitHub refs and Pages write APIs, and fetching github.io from the shell** are blocked through the proxy.
  Branch pushes and `gh run`/deployment reads work.
- **A tappable question blocks the lead's turn** until the owner answers: ask in a message when other work can go on.
- **`git commit -- docs/shots` commits tracked files only:** new figures need `git add` first.
- **The privacy check refuses home-folder paths in committed files:** name private notes generically.
- **Never take a date from a system notice:** they show the owner's local date; write `date -u`.
