# ON-app: progress (Parallax 1.4, part A2: the online layer in the app)

Scope and contract: docs/dev/v1.4/ONLINE.md ("App", "Changes"), docs/dev/v1.4/requests.md (the server's shapes).
Times are UTC.

## Log
- 2026-12-17 22:50 UTC: started. Read ONLINE.md, requests.md, CLAUDE.md, ARCHITECTURE.md, hooks.js, app.js, router.js,
  store.js (field, exportRule, exportJSON, pooled), daily.js, climb.js (engine and screen), play.js (afterTrial, the
  Daily end, the summary), share.js (PXC codes), settings.js, welcome.js (invite), measure.js (offers), server/src
  (every handler), tools/online-verify.mjs (how a detail is re-scored), tests/online/. The server's local integration
  runs here (2 of 49 checks failed at 22:47: the signed-out board cache while ON-server is still changing it; not mine).
- 2026-12-17 23:00 UTC (approx.): js/ui/online.js, js/ui/boards.js, css/online.css, index.html entries, call sites
  (play.js, climb.js, share.js, app.js), tests/e2e/online_worker.mjs and tests/e2e/online.py written; e2e phone run
  26/0 up to the sign-in, then the signed-in flows up to the challenge passed; the challenge summary panel did not show.
  The session server stopped (about 8.5 h).
- 2026-12-18 08:03 UTC: resumed. Cause of the missing challenge panel: play.js replaces a challenge's route params with the code's own
  (`p = CH.route(ch)`, on purpose: params can be stale or crafted), so `online` never reached the summary. Fix: the
  record says which link was opened last (`online.play`, with `done` once its result is taken); the summary's call
  site passes the code and js/ui/boards.js matches its seed. play.js call sites tidied into one helper (`onlinePanel`).
- 2026-12-18 08:43 UTC: DONE. Committed e90ae01 (screens, call sites, browser test) and this round's fixes. Board rows keep the
  nickname's width at 360 px (scores in two short parts); switches show no toast; the Today card has a row of its own
  on wide screens (before the data strip); the website line is the address as text with Copy; the privacy notice opens
  at its top. Results: tests/e2e/online.py 82/0 (phone 360 x 640 with touch, desktop 1366 x 768, file, single file,
  srcdoc, no address); Node online-ui 67/0 and the related files (online-*, chimera, core, hooks, playtest, pooled)
  1,357/0; online off unchanged: play.py 328/0, flows.py 72/0, longrun phone train + daily 15/0 (0 voided). Requests
  and open questions: docs/dev/v1.4/requests.md (2026-12-18 08:28 UTC section).
- 2026-12-18 12:07 UTC: FIX ROUND from docs/dev/reviews/RV-online-1.4.md (H1 app part, its defence in depth, M5, L5, L7, L8,
  the token's storage key) and RV-code-1.4.md (M1, L1, L2), with the contract the lead fixed (`start?ret=<path>&nh=<hex>`,
  `POST /auth/exchange { code, nonce }`). Committed 48b7f48:
  - js/core/net.js: `nonce()` (32 random bytes as 64 hex), `sha256Hex()` (crypto.subtle), `signInUrl(nh)` with `ret`
    (this page's path) and `nh`; `return` (the whole address) still goes along until the Worker's change lands (drop it
    then); no WebCrypto: online off with why 'browser' (nothing shown).
  - js/engine/online.js: the block gains `pending` ({ nonce, t }, 10 minutes, `pendingOk`), `consent` ({ pid,
    publicProfile, donate }) and `bye` (a token whose sign-out failed); `home` moved to the new field `onlineAsk`
    ({ at, off, home }: in backups, never in the community export; absent until an answer); a result that ends while
    its player is signed in with posting off is marked 'kept', never queued; capture takes a target block (a signed-out
    player's answers stay in memory); merge returns undefined when neither tab has a block.
  - js/ui/online.js: fields registered everywhere with no default (a record that never went online is exactly 1.3's;
    js/core/store.js now treats an optional field's absence as no repair); Sign in makes the block, keeps the nonce and
    copies the answers kept in memory; `finishSignIn` refuses a code with no pending nonce ("This sign-in was not started
    on this device. Tap Sign in to start one.") without a request, else posts { code, nonce }; sharing only with this
    device's consent for that player and never on its own in the sign-in's visit (the player's own tap on the switch
    does send at once: decision below); posting off covers challenges; the idle chain re-checks before each step, before
    building either payload and before saving; sign-out slot tried once at the next menu (a reset's failed call: in
    memory for that visit); Settings lines from docs/privacy.md (POST_OFF).
  - js/ui/boards.js: the challenge page and summary with posting off ("…stayed on this device"); the "checking" word for
    an entry with `checked: false` (asked of the Worker in requests.md).
  - Decisions to confirm: (1) a switch tapped on in the sign-in's visit sends at once (it is this device's own act;
    automatic sends wait for the next visit); (2) results finished while posting was off are never posted later;
    (3) "Don't ask again" and the Home card's Later live in `onlineAsk`, a non-secret field, so backups keep them.
- 2026-12-18 12:38 UTC: fix round DONE. Commits 48b7f48 a3573f8 b4e250c 0b20bc5 ffd4dd2 a7fb9b3 ab4608d. Follow-ups to the Worker
  as ON-server changed it: `return` dropped, `error=server`, Most improved from re-scored Daily points, a profile's
  best Climb as an object, the in-app notice and the Post my results line from the rewritten docs/privacy.md, online-ui
  with real challenge codes and the WebGL-only `cannot`. Results: online-ui 111/0; related Node files 2,175/0;
  tests/e2e/online.py 115/0 against the Worker in the tree (screenshots looked at: the kept Climb and challenge, the
  sharing switch "on elsewhere", the refused link, most improved); flows.py 72/0; play.py 327/1, the srcdoc check
  "no console errors" failing on Chromium's "Permissions policy violation: focus-without-user-activation": the same at
  d438b01 and 40d0cf5 in this workspace (328/0 before the workspace was replaced), so it comes from the browser build,
  not this round; privacy `--tree HEAD` clean. ab4608d copies docs/privacy.md's choices as ON-server rewrote them
  (that file was uncommitted at the time): push the two together, or online-ui fails until both are in.
- 2026-12-18 13:48 UTC: follow-up to ON-server-2's re-check round (requests.md 13:28 UTC). Commits 6303935 2f1d075: POST
  /me/snapshot's `clamped` kept in `online.clamp` and said in one line under the Public profile switch (E.online.clampLine,
  the Worker's suggested words; 'limit': "…that is the most Parallax can count by now."), cleared when the profile goes
  private; Fair play copied word for word (the Node check now compares it too); the Climb board's rule line says a
  skipped rung counts as a miss. tests/e2e/online_worker.mjs runs the real Worker, which already answers `clamped: []`
  (no mock to change); online.py checks that no line shows then, and a real clamped answer (a record counting 400
  Dailies). The lead's router.forget call and assertion kept. Results: online-ui 118/0, online- 1,000/0; online.py
  120/0 from an export of build (`git archive HEAD`, PX_ONLINE_SERVER_ROOT set to it).

## How to run
- Node: `node tests/node/run.mjs online-ui` (pure part; re-scores the app's results with tools/online-verify.mjs).
- Browser (needs `npm install` for the pinned wrangler): `tests/e2e/pwslot.sh python3 tests/e2e/online.py` (about 6
  minutes; screenshots in tests/e2e/out/online/). It starts tests/e2e/online_worker.mjs (a local Worker, the Discord
  mock, a local D1 in a temporary folder) and serves the repository at http://127.0.0.1:<port>/Parallax/.
- A local Worker by hand: `node tests/e2e/online_worker.mjs --app http://127.0.0.1:<port>/Parallax/` (prints its
  address; stops when its stdin closes), then open the app with `window.PX_ONLINE_TEST = { base: '<address>' }` set
  before the scripts (Playwright's add_init_script does this).

## Design (decided before coding)
- **Files.** `js/core/net.js` (PX.core.net: where online can run, requests with timeouts, plain-word errors, the rule-7
  guard), `js/engine/online.js` (PX.engine.online, pure: the record field's repair, capturing responses, the Daily,
  Climb and challenge details, the queue, rank words, invite rules, the profile snapshot, the donation trim; Node-tested),
  `js/ui/online.js` (account, sign-in, nickname sheet, Settings section, invitations, result panels, posting, Today),
  `js/ui/boards.js` (Boards screen, profiles, reports, challenge links, the admin's list), `css/online.css`.
- **Where online runs.** `PX.core.net.ADDRESS` (the Worker's address, '' until the owner's setup; the lead fills it).
  Online only on `https://mighty-iq.github.io` from the multi-file app (the installed app is the same), or on
  http://127.0.0.1 / localhost when a test sets `window.PX_ONLINE_TEST = { base }` before the app loads. From a file,
  the single-file build, a frame or another origin: one line with the website's address (Settings, the More sheet's
  entry hidden). No address: nothing online shows anywhere.
- **Record.** One field `online`, registered only where online can run (else the record is exactly 1.3's). Its rule
  `secret` (a store.js addition: never in a backup, whatever device details say) and pooled false. It holds the
  session token, the player, the Home card's answer, captured responses, the queue of unsent results, marks of posted
  ones, the snapshot day and the donation week.
- **Responses.** play.js and climb.js hand the player's raw response to `E.modes.answer` as `result.response` (one field
  each); an engine answer hook (`online.capture`, registered only where online can run) keeps it for the scored Daily
  (by seed), the scored Climb attempt (rung, misses before, response) and an online challenge (by seed). When an
  attempt or run ends, its result goes into the queue; a consistency check (right answers recounted from the kept
  ones) keeps a result answered partly on another device out of it.
- **Posting.** The queue goes out on result screens, after sign-in and the nickname, and on menus (never while an item
  or a session runs); 201 and 409 already-posted mark it sent; 409 old-version drops it with "reload for the update";
  400 key (expired) drops it; network failures keep it while its key is valid.
- **Invitations.** Home card (once; Later ends the card, Don't ask again turns `onlineOffers` off), the result preview
  with "Sign in to post it" (its words lead with a personal best when there is one: the "line at personal bests"),
  the Settings section. One per screen: a Chimera invite or the one-tap card on the screen wins (checked after the
  screen is drawn). With offers off, a signed-out player's result screens make no request at all.
- **Call sites in other files (few lines each, noted in requests.md):** play.js (response field, the Daily end, the
  challenge summary), climb.js (response field, the end screen), share.js (the challenge sheet's online link),
  app.js (the More sheet entry), store.js (the `secret` rule).
