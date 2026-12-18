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
