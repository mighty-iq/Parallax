# RV-online-1.4: independent review of Parallax Online (1.4 part A)

Reviewer: an agent that built none of it. Written 2026-12-18 11:33 UTC. Code read at 3ffd6ec; none of the online files
changed up to 0be5dac. Read against docs/dev/v1.4/ONLINE.md (with "Changes"), docs/dev/v1.4/requests.md, docs/privacy.md,
CLAUDE.md rules 7 and 13 and the DECISIONS lines of 17 and 18 Dec.

Run: `node tests/node/run.mjs online-` 728/0 (517 online checks and the load file); the local integration
(`node tests/online/run.mjs --keep`) 55/55. Probes from a scratch folder outside the repository: requests against the
local Worker (`wrangler dev`, DEV=1, the Discord mock of tests/online/); a small meter Worker on the same local D1 to read
D1's `rows_read`; one headless-browser run of the app against the local Worker, reusing tests/e2e/online.py's Site,
Worker and boot; the deploy script with a stand-in `wrangler` on PATH. Nothing in the repository was changed but this file.

Outline: 2 high, 5 medium, 12 low. No SQL injection, no cross-player leak from the edge cache, no stored address,
browser string or Discord profile, no XSS path found in the app.

## High

H1. A sign-in link made by one account signs a signed-out device into that account, and the device then uploads its
player's data to it (login CSRF). js/ui/online.js:110-127 (`finishSignIn`), :98-106 (`signIn`), :281-288 and :658 (idle
work after the route change); server/src/auth.js:35-45 (`start`), :80-97 (`callback`), :112-121 (`exchange`).
- What goes wrong: the state and the one-time login code are bound to nothing on the device that started the sign-in.
  Anyone can run start → Discord → callback with their own Discord account, stop at the last redirect, and send
  `<app address>#/online?login=<code>` to someone. `finishSignIn` exchanges any well-formed code unless the device is
  already signed in (`o.ret` is optional and never checked). The attacker's account can have "Share my training data" and
  "Public profile" on; 0.8 s after the sign-in's route change, idle work posts the victim's profile snapshot and their
  community export to the attacker's account, posts any queued Daily and Climb results there, and GET /v1/me/export then
  hands the victim's training history to the attacker. The players most exposed are those who never use online at all.
  The code lives 2 minutes, but with `prompt=none` (auth.js:43) an account that authorised once is sent straight back by
  Discord, so a page of the attacker's can mint a fresh code per visitor and redirect at once (reasoning only for this
  last part).
- Confirmed: in a headless browser, a fresh device opened such a link; the app showed "Signed in" with the attacker's
  nickname and, within 6 s, made POST /v1/me/snapshot and POST /v1/me/donate; the attacker's export then held one
  donation whose `created` equals the victim record's. Also by direct requests (snapshot shown on the attacker's public
  profile; donation in the attacker's export).
- Fix: bind the code to the device. In `signIn`, make a random nonce, keep it in the record with a time, and send its
  SHA-256 in the start URL; the Worker stores that hash with the state, copies it to the login-code row, and
  POST /auth/exchange must present the nonce. The app refuses `#/online?login=` with no pending nonce ("This sign-in was
  not started on this device: tap Sign in"). Defence in depth: keep the donation and public-profile consent on the device
  too (a local switch the player turned on), so a server-side switch alone never uploads anything, and do no snapshot or
  donation in the visit where the sign-in happened.

H2. The deploy replaces ID_HASH_KEY whenever `wrangler secret list` fails. tools/deploy-server.mjs:111-115 (`secretNames`
returns [] on any error or unparsable output), :143-147.
- What goes wrong: a transient Cloudflare API error on any later deploy makes the script believe the secret is missing; it
  writes a fresh random key and the job ends green. Every returning player then gets a new uid, so a new empty account;
  their old rows keep their nicknames (unique), results and profiles until the 24-month deletion, and the old key cannot be
  read back. The same failure silently skips the refusal of DEV / DEV_LOGIN secrets (:144).
- Confirmed: with a stand-in `npx wrangler` whose `secret list` exits 1, the script printed "Set the Worker secret
  ID_HASH_KEY." and exited 0; with a working list it kept the key.
- Fix: treat a failed or unparsable list as fatal before any `secret put`. Make the key only on an explicit first run
  (for example a workflow input, or only when the players table is empty). Optionally store a fingerprint (HMAC of a fixed
  string) in D1 at first deploy and have /v1/health fail when the Worker's key no longer matches it.

## Medium

M1. The free plan's daily D1 read quota can be used up by a few hundred requests. server/src/cache.js:18-19 (any
Authorization header skips the edge cache); server/src/results.js:120-127 with db.js:108-116 (the community goal: three
aggregate queries per week, run for two weeks); db.js:88-90 and :91-95 with rank.js nearWindow (histogram scan, OFFSET
window); results.js:100-117 with db.js:135-139 (most improved recomputed) and me.js:27, me.js:68, social.js:148 (any
profile change, snapshot or hide drops its cache); me.js:17-33 (PATCH /me has no limit and rewrites all of the player's
board entries, db.js:79-85); auth.js:41 (each anonymous sign-in start writes a row).
- What goes wrong: Cloudflare's free D1 allows 5 million rows read a day; past it every query fails until 00:00 UTC, so
  the whole service stops. Measured on the local D1 (300 players, a week of Dailies and three Climb runs each): the
  community goal reads 12,002 rows per week computed (about 24,000 per request once last week has as many); a signed-in
  board read about 800 (histogram 301, the near window at offset 150 465); the most-improved recompute 25,510 rows with
  300 public profiles of 28 snapshots. At that size about 200 anonymous GET /v1/community/<week> with
  `Authorization: x`, or about 200 PATCH-then-GET cycles on the improved board from one account, empty the quota, and
  ordinary signed-in use of the Goal tab (once a day each) gets there too. The improved recompute also parses every
  returned snapshot (603 rows of 2 KB: 2–16 ms in Node here), near the 10 ms CPU limit; past it the board fails on every
  read and its cache is never written. The edge cache may also do nothing on workers.dev (requests.md item 17).
- Confirmed: rows read with the meter Worker; cache bypass with a junk header (no X-Parallax-Cache); 40 of 40 nickname
  changes in a row accepted; 50 anonymous starts wrote 50 rows. The quota arithmetic is reasoning.
- Fix: keep weekly sums incrementally (a small table updated on post, flag and hide, or by the verify job) and cache the
  community answer and the public part of boards in D1 for 60 s regardless of the caller, adding `me` and `near` per
  player; skip the edge cache only for a request whose token maps to a session; a keyset query (score, misses, pid) for
  the near window; recompute most improved on a timer (at most hourly) instead of after every profile change; a daily
  limit on PATCH /me; a self-contained OAuth state (the return address and expiry signed with a Worker secret), so that
  a start writes nothing and only a callback carrying a real Discord code writes.

M2. Challenge pages keep flagged results, never check some codes, and check the wrong exercise for others.
server/src/db.js:148-151 (`challengeResults` has no status filter); tools/online-verify.mjs:114-117 (a code whose version
differs from the exercise's is "ok: unchecked"; exId and params come from the stored spec); server/src/validate.js:189-202
(the code is checked against the spec only for seed and n).
- What goes wrong: anyone can post 5 of 5 with dummy answers to any open challenge; the verify job flags it, and it stays
  first on the challenge page, against the notice ("flagged and leaves the boards"). A spec carrying a code with another
  version (V99) makes every result on it pass unchecked. The app plays the code (js/ui/boards.js:241, 227), the verify job
  scores `spec.exId` and `spec.params`, so a spec whose fields differ from its code gets honest players flagged (no visible
  effect today only because flags are ignored there).
- Confirmed: local Worker and verify job (fake 5 of 5 flagged and still rank 1); verifyChallenge on a V99 code ("ok,
  unchecked") and on a spec with exId rotate and a Spin code (honest perfect answers flagged).
- Fix: leave flagged and old-version results out of `challengeResults` (the poster still sees their own through `me`);
  derive exId and params from the code (decode it in the Worker's validation or in the verify job) and refuse a spec that
  does not match; mark a foreign version old-version instead of ok.

M3. The Climb's `cannot` list and skipped rungs are taken as posted. tools/online-verify.mjs:86-89; server/src/validate.js
:132-138.
- What goes wrong: a modified request can list every exercise of the week's pool but one as "cannot show", and every rung
  is then dealt from the player's best exercise; up to three rungs can be "skipped" instead of missed. A real device lacks
  only exercises whose view needs WebGL (js/ui/play.js canRun), and skips come only from repeated display failures.
- Confirmed: verifyClimb returns ok for runs with `cannot` = the pool minus Rotate (all 20 rungs Rotate) and for runs with
  three skipped rungs (height 17, at most one miss).
- Fix: accept `cannot` only as all or none of the pool's WebGL exercises (give the engine a per-exercise flag the verify
  job can read) and flag any other list; count skipped rungs as misses on the board, or flag every run with a skip for a
  look.

M4. Most improved and the profile stats are self-reported. server/src/validate.js:235-261 (levels 0–1000 accepted as
sent), server/src/rank.js:51-80, results.js:100-117.
- What goes wrong: a public profile tops the board with two snapshot posts a week apart; achievements, Atlas tiles, weeks
  at goal, Daily days and the Climb best on a profile are whatever the client sends. The notice's "Fair play" section and
  the board's own line suggest everything is checked.
- Confirmed: an older low snapshot inserted into the local D1 (standing in for a week's wait), then POST /v1/me/snapshot
  with level 1000: the board showed the player first with +999.
- Fix: base most improved on verified results (for example Daily points or Climb heights over 28 days), or bound a
  snapshot's change per day and say on the board that levels are the player's own report; take the Climb best on
  profiles from results only (social.js already returns `climbBest` from results).

M5. "Post my results off" does not cover challenge results, though the notice and the Settings line say it does.
docs/privacy.md:50 ("your results leave every board at once, and nothing new is posted"); js/ui/online.js:610 (Settings:
"nothing new is posted"), :217 (challenge results are posted while off); server/src/social.js:72-91 (no `post_results`
check); db.js:148-151 (listed whatever the switch says).
- Confirmed: with posting off, a new challenge result was accepted (201) and an earlier one stayed listed on its page.
- Fix: either apply the switch to challenge results (refuse, skip in the app, filter `p.post_results = 1`) or reword the
  notice, the in-app notice and the Settings line ("Daily and Climb results; a challenge result you post stays on its
  challenge").

## Low

L1. The Worker trusts the whole GitHub Pages origin, not the app's path (auth.js:20-27 accepts any path on
`APP_ORIGIN`; http.js:19-23). Every other Pages site of the same account shares that origin and its localStorage, where
the record `parallax.v1` holds the session token (sw.js:12 already notes that other tools may share the origin), so a
flaw in any of them reaches Parallax Online sessions. Confirmed: another path on the allowed origin is accepted as a
return address. Fix: accept only returns under `APP_URL`'s path; a domain of its own is the full fix.

L2. Nicknames can change without limit (confirmed: 40 in a row) and uniqueness ignores look-alikes ("Mira" and "M1ra",
"Mlra" coexist: validate.js:74-81, the skeleton is used for reserved words only), so a player can impersonate another or
rename after a report. Fix: a few renames a day (counters) and uniqueness on the skeleton.

L3. The admin flag is set by nickname (tools/deploy-server.mjs:158-175, .github/workflows/server.yml:104-109): whoever
holds that nickname when the run starts gets it, so a typo or a name taken first hands the flag to someone else, and the
nickname is printed in the public run log. Fix: set it by player id (shown in Settings or the export) and print the
account's creation date for a check.

L4. The workflow's top-level env (server.yml:36-40) puts CLOUDFLARE_API_TOKEN in every step, including the third-party
actions (pinned by tag, not by commit) and `npm ci`, whose install scripts run with it. Fix: set the secrets on the steps
that need them, try `npm ci --ignore-scripts`, pin actions by commit SHA.

L5. Sign out drops the token on the device even when POST /auth/logout fails (js/ui/online.js:567-575), so the server
session stays valid for up to 180 days; the notice says sign out ends the session. Fix: keep the token as "logout
pending" and retry on the next menu, or say so.

L6. The verify job prints each flagged result's id and reason in the public Actions log (tools/online-verify.mjs:380);
result ids are public on boards and challenge pages, so anyone can see whose result was flagged, where the notice says
its owner sees it. Fix: print counts only.

L7. Rule 7: the idle chain (js/ui/online.js:281-288) checks `busy()` only inside each request. Building the snapshot
(E.stats.overview) and the community export (store.pooled and trim, a deep copy of the record) runs in promise callbacks
even if the player started a session after the chain began (it starts 0.8–1.5 s after a menu screen). Saves are held
during stimuli, so the risk is a stutter, not a save (reasoning only). Fix: re-check `inSession() || net.busy()` before
each step and before building either payload.

L8. Results show at once and are checked up to six hours later (server.yml:27; 400 results a run), so a fake Daily score
can hold first place for hours of its own day. Fix: run the verify job every 15–30 minutes, or show unchecked results as
such.

L9. POST /v1/challenges/:id/results answers the challenge's id as `id` (social.js:90: the spread of the challenge view
comes after the result's id), not the result id the contract names. The app does not use it today.

L10. The admin list shows the 100 most-reported targets (social.js:127, db.js:161-171); a few accounts reporting many
targets twice push genuine single reports out of view. Fix: page the list, or also sort by the oldest open report.

L11. The Discord access token is dropped but not revoked (auth.js:47-61); it stays valid at Discord for about a week.
Revoking it after the /users/@me call would match the notice's "used once" more strictly.

L12. The export gives reports about the player as a count only (db.js:196), sensibly (they are other players' words),
but the notice says "everything the server stores about you"; one clause in the notice would make it exact.

## Checked and found sound
- Sessions: tokens of 32 random bytes from WebCrypto, stored as SHA-256 only, 180 days rolled at most daily; bearer
  header only, no cookies; logout deletes the session; account deletion deletes all of them; a garbage token gets 401.
- Sign-in: state and login code 256 bits each, stored hashed, taken once with DELETE … RETURNING (reuse of either gives
  400, confirmed); `return` must be http(s) on an allowed origin without user info (another origin, a look-alike host,
  user info, javascript: and scheme-relative addresses refused, confirmed); the callback redirects only to the stored
  address, so no open redirect; redirect_uri is the Worker's own origin; the Discord token serves one /users/@me call and
  only `id` is read; dev login needs DEV=1 and DEV_LOGIN=1 and has its own uid namespace.
- CORS and origins: only the app's origin (localhost only with DEV=1); `Origin: null` gets 403 (confirmed); no
  Allow-Credentials; calls without Origin are allowed, which is fine with bearer tokens.
- Input: whitelisted keys and plain objects everywhere; bounded numbers; response shapes checked; nicknames limited to
  ASCII letters, digits, space and `_ - .` (no HTML characters); report reasons stripped of control characters, 1–200
  characters; the 64 KB limit counted on the stream (a chunked 70 KB body gets 413, confirmed); donations 1 MB, snapshots
  16 KB; prototype keys cannot pass the key lists.
- SQL: every Worker statement is prepared with bound values; the dynamic parts (patchPlayer's SET list, VISIBLE) come from
  fixed text; the admin script writes only a nickname matching `[A-Za-z0-9 _.-]`; the verify job inlines database values
  through `literal()` (quotes doubled, NUL refused) and wrangler's statement splitter respects quotes.
- Authorisation: every write uses the session's player; admin endpoints check the D1 flag, which no endpoint can set
  (PATCH with `admin` refused, confirmed); private profiles show the nickname only and hidden players 404 (confirmed); no
  way found to read or change another player's data.
- Edge cache: only GETs of the four public paths with no Authorization header; the key is the Worker origin and path;
  only 200s are stored, CORS added per request, browsers told no-store; a signed-in answer is never looked up or stored
  (confirmed). requests.md's "wrong copy" (ON-app item 5) was not reproduced: any signed-out read made before the posts
  keeps its copy for 60 s, which fits the log it describes.
- Privacy: the Worker reads only Origin, Authorization, Content-Type and Content-Length, never addresses or `request.cf`;
  its one log line has an error's name and message; observability and logpush are off in the template; the HMAC key is
  made in the deploy from 32 random bytes and sent on stdin; deploy output is filtered; stored rows after a sign-in hold no
  Discord id, name or token (integration); the export returns the player's rows from every table (sessions as expiry
  times); delete leaves nothing in any of the ten player columns and drops the computed cache (integration); the app's
  donation is `store.pooled({ nickname: false, device: false })` (no device facts, no viewports) and the server strips
  top-level `device` and `nickname` again; signed-out calls carry no token, cookie or referrer.
- Workflows: no pull_request or pull_request_target trigger, so forks and pull requests never see the secrets;
  `permissions: contents: read`; inputs reach scripts through env, not inline; missing secrets give a note and a pass;
  DEV and DEV_LOGIN refused in the generated config; without `keep_vars`, variables set in the dashboard are reset on
  deploy.
- App: no innerHTML in js/core or js/ui (`h()` makes text nodes), so nicknames, report reasons in the admin list,
  challenge fields and server messages render as text; online stays off in frames, files, the single file and other
  origins; the token lives only in the secret `online` field (never in a backup or the community export), and the
  playtest report holds no record data (its trail names routes, not the login code); requests wait while an item or a
  session runs, and only user-started Settings and sign-in calls skip that guard; offline results wait in the queue.
- D1 calls per request: at most about 12 (the export), well under 50.

## Not checked
- Anything live: the Cache API on workers.dev, D1's real `rows_read` accounting (the local meter only approximates it),
  CPU time in a real isolate, Discord's real OAuth (the `prompt=none` minting in H1), GitHub Actions' log masking and the
  schedule.
- The browser suites (tests/e2e/online.py and the others) were not rerun; one headless-browser probe only.
- Whether each exercise's `score()` agrees with what the app shows the player (the verify job relies on it; its fixtures
  pass).

## Re-check, 2026-12-18

Written 2026-12-18 13:05 UTC, on an export of e2259e4 (server: db5a906 255d54e 3d9a7a8 1c3a113 ab618f9 00e09d1; app:
48b7f48 a3573f8 b4e250c 0b20bc5 ffd4dd2 a7fb9b3 ab4608d 0f042d3; contract in docs/dev/v1.4/ONLINE.md "Changes", 18 Dec).
Runs: `node tests/node/run.mjs online-` 950/0; the local integration 72/72 (with its 300-player read bound);
tests/e2e/online.py 115/0. My probes again: the local Worker with DEV_METER and the Discord mock, the deploy script with
a stand-in `wrangler`, the verify job's functions, and a headless browser running the app against the local Worker.

Outline: both highs fixed; M1, M2, M4, M5 fixed, M3 partly; ten lows fixed, L1 and L3 partly; new: 0 high, 0 medium,
3 low.

### Highs
- H1 fixed. Browser: a device that never started a sign-in opened a link carrying a code minted by another account and
  showed "This sign-in was not started on this device", made no exchange call and stayed signed out; a device whose own
  sign-in start had been cut off opened such a link, sent its nonce, got 400 `device` and stayed signed out; the other
  account's export held no donation and no snapshot. Requests: an exchange without the nonce or with another device's
  gives 400 `device` and spends the code; the starting device with its nonce signs in; a start without `nh`, or with a
  return path outside the app's (`..`, `//`, an absolute address, a query) gives 400; a forged state gives 400. Sharing
  needs a switch turned on on the device, and nothing is sent on its own in the visit of the sign-in (read in
  js/ui/online.js).
- H2 fixed. Stand-in `wrangler`: a failed or unreadable `secret list` stops the deploy with exit 1 before any secret is
  set; a DEV secret is refused first; a missing key with 3 accounts is refused and nothing is set; a missing key on an
  empty players table makes the key and writes its fingerprint; a present key is kept. A Worker started with another key
  answers /v1/health 503 `key` and returns a sign-in as `#/online?error=server`; with the right key, 200.

### Mediums
- M1 fixed. 300 players posted through the API (300 Dailies, 100 Climb runs), then rows read and D1 calls from the
  DEV_METER headers: a board signed out 1 row (D1's copy), then 0 (edge hit); with a junk token 0 rows, 1 call, edge
  hit, so a header no longer bypasses the cache; signed in mid-board and in last place 27 rows, 5 calls; the Climb 27;
  the community goal 3; most improved 0 (edge copy); a profile 1. A sign-in start writes nothing (signed state). PATCH
  /me: the 41st of a day gives 429; a second rename in a day gives 429. The kept sums equal a full rebuild after posts,
  "post my results" off and on and an account deletion (hist 54 rows, tally 298, weeks, entries 397), with no negative
  counts.
- M2 fixed. A fake 5 of 5 on a challenge is off the page after the verify job and the poster's `me` says `flagged`; a
  spec whose exId differs from its code is scored on the code's items (honest answers ok); a code with version 99 and a
  valid check character is `old-version`; a code whose check fails is flagged.
- M3 partly. A `cannot` list other than [] or the pool's WebGL exercises (rotate, slice and views this week) is flagged;
  a run with three posted skips still passes (4 of 4 runs), so a modified client keeps three free passes per run. The
  WebGL list itself can be claimed to leave out the three 3D exercises; that cannot be told from a device without
  WebGL, an accepted residue. Suggest counting a skipped rung as a miss for ranking, or flagging any run with a skip for
  a look.
- M4 fixed. Most improved comes from re-scored Dailies (rule `daily-points-2w`); a snapshot with level 1000 gives 400,
  Vz 148 gives 201; a profile's snapshot says `selfReported`. Residue of any rise rule: deliberately poor early Dailies
  inflate a rise, at the cost of those Dailies' ranks.
- M5 fixed. With posting off, a challenge result gives 403 `posting-off` and the player's earlier result leaves the
  page; the notice, the in-app notice and the Settings line say challenge results are included.

### Lows
- L1 partly: the return path is held to the app's own path (confirmed); keeping the token in the storage of an origin
  the owner's other Pages apps share was accepted (DECISIONS 18 Dec).
- L2 fixed: "M1RA" beside "Mira" gives 409; one rename a day.
- L3 partly: the flag is set by uid and the log shows an id, a day and the start of the uid, never the nickname. But the
  workflow hands the input to the step as `env: PLAYER` (.github/workflows/server.yml:139), and GitHub prints a step's
  env values at the head of its public log; read the input from `$GITHUB_EVENT_PATH` in the script instead (reasoning,
  from how Actions logs steps).
- L4 fixed (read): secrets only on the steps that use them, actions pinned by commit. I could not compare the pinned
  commits with their tags (no GitHub access to those repositories here).
- L5 fixed (read): a failed sign-out is tried again at the next online moment (`bye`), and the toast says so.
- L6 fixed: the verify job prints counts and reason words, no ids (confirmed).
- L7 fixed (read): every step of the idle chain and both payload builders check `stopIdle()` again.
- L8 fixed: the verify job runs hourly; board entries, a profile's Dailies and its Climb best carry `checked`.
- L9 fixed: the answer's `id` is the result's and `challenge` the challenge's (confirmed).
- L10 fixed (read, and the server's own tests): pages of 50 reports with `next`.
- L11 fixed: the Discord mock saw every access token revoked (3 revoked, none left live).
- L12 fixed: the export adds `reportsMade` with `target_pid` and `weekTotals`; its `about` text and the notice explain
  the count of reports about the player.

### New
- N1 LOW (confirmed). The stored most-improved copy (`cache` row `improved`) keeps a deleted player's id, nickname and
  Daily means until it is next written: hourly by the verify job after release, and before that only once the copy is
  12 hours old. Reads leave the player out once the edge minute has passed, but "deleted at once" is then not literal;
  server/src/db.js deleteAllStatements drops only the `board:%` rows. Fix: delete the `improved` row there too (the
  next read recomputes it from the tally rows), or rewrite it without the player.
- N2 LOW (read). A profile snapshot is refused whole when Daily days or weeks at the goal grow faster than a day a day
  since the first kept snapshot (server/src/validate.js snapshot), which a legitimate import or a merge of another
  device's record does; the app ignores that 400 and tries again each day (js/ui/online.js snapshotSoon), so the public
  profile stops updating without a word. Fix: clamp the counts to the cap and keep the rest, or tell the player.
- N3 LOW (confirmed in part). When the app refuses a login code it did not start, the code stays in the address bar
  (`#/online?login=…`, alive for 2 minutes). A start link carrying an attacker's `nh`, if the victim authorises it at
  Discord, makes a code for the victim's account that the attacker could redeem with their own nonce, should it leak
  from that address bar in time (reasoning). Fix: replace the route as soon as `login=` has been read, whatever the
  outcome.

Not checked, as before: anything live (Cloudflare, Discord, Actions).
