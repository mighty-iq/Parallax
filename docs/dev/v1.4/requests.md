# Parallax 1.4: requests to the lead (append only)

Builders append a dated section; the lead answers by appending to ONLINE.md "Changes" or to DECISIONS.md.

## 2026-12-17 22:32 UTC, ON-server (part A1, the server)

Status: every endpoint of ONLINE.md is built, `/me/donate` included; the Node tests and the local integration with
`wrangler dev --local` pass (docs/dev/progress/ON-server.md). Nothing below blocks the server; items 1 to 4 are the
contract the app builder needs.

1. **The `detail` of a posted result** (ONLINE.md says only what it carries; proposed for "Changes"; the server
   checks these shapes, tools/online-verify.mjs re-scores with them; server/src/validate.js has the same text):
   - Daily `{ ep, items: [{ s, r }], right }`: `ep` = the epoch the app dealt under (`plan.daily.ep`); `items` = the
     items the device dealt, in the date's order, `s` = the item's seed, `r` = the response exactly as the exercise's
     `score(item, response)` took it (null when not answered, e.g. skipped after its voids); `right` = `D.right`.
     `score` = the points (`D.points`; epoch 1 would be right answers). No times: speed is never ranked.
   - Climb `{ attempt, misses, steps: [{ rung, m, r }], skipped, cannot }`: every answered item in order (`rung` =
     `step.climb.rung`, `m` = `step.climb.misses` before it, `r` = the response), `skipped` = `K.skipped`, `cannot` = the
     ids of `E.daily.poolFor(week)` the device's `plan.can` refused. `score` = the height; `misses` = `K.misses`.
     Only a finished run is accepted (`E.climb.over`; 400 `climb-unfinished`): post when the run ends.
   - Challenge result `{ score, detail: { items: [{ s, r }] } }` (`s` = the seed `share.challenge.seedAt` gave item i).
   The app must keep the raw response of each Daily, Climb and challenge item (the player's `respond` value) until
   the result is posted. Responses are null, a boolean, a number, a list of up to 32 numbers, or `{ x, y }` / `{ x, z }`.
2. **Response shapes added beyond ONLINE.md:** board entries carry `rid` (the result id, for reports) beside `id` (the
   player id); boards carry `scores`, the board's histogram `[{ score, misses, n }]` (no names), so the app can say
   "your 6 of 8 would share 12th" without posting (`rank = 1 + entries with a better score`); `me` is
   `{ shown: true, rank, shared, score, misses }` or `{ shown: false, status, score, misses }` with status
   `flagged | hidden | posting-off | account-hidden | not-shown`. `POST /results` answers 201 `{ id, rank, of, board }`.
3. **Errors the app should know** (`{ error, message }`; messages are plain words fit to show): 401 `signed-out`;
   403 `nickname-needed`, `posting-off`, `account-hidden`, `profile-private`, `donate-off`, `admin-only`, `origin`;
   409 `already-posted` (treat as sent: drop it from the queue), `nickname-taken`; 410 `expired` (challenge);
   413 `too-large`; 415 `content-type`; 429 `limit` (with `limit`); 400 with a specific code (`key`, `score`,
   `detail-…`, `nickname-length`, `nickname-chars`, `nickname-reserved`, `login-expired`, …); 503 `not-configured`.
4. **Sign-in return:** the app lands on `<its address>#/online?login=<43 characters>` (exchange it at once with
   `POST /v1/auth/exchange`; it works once, for 2 minutes) or `#/online?error=denied` (cancelled at Discord) or
   `#/online?error=discord` (Discord failed). The start URL is `<worker>/v1/auth/discord/start?return=<app address>`;
   the return address must be on `https://mighty-iq.github.io` (or 127.0.0.1/localhost with DEV=1). The authorize
   link uses `prompt=none`, so a player who agreed once is not asked again.
5. **Decisions I took (logged in my progress note; please confirm or change, and append to DECISIONS):** inactivity =
   no signed-in call for 730 days (`seen`, written at most once a day); "post my results" off takes the player's
   entries off every board at once (on brings them back) and refuses posts, but not challenge results; a private
   profile keeps no snapshots (switching it off deletes them); donations: one a week, the latest kept, `device` and
   `nickname` removed before storage, switching off deletes it; nicknames ASCII only (no look-alike letters) with a
   reserved list checked on a "skeleton" (digit stand-ins read as letters); challenge results count toward the 30
   result posts a day; the verify job flags Climb runs with more than 3 skipped rungs; challenges are deleted 30 days
   after they close, challenge results 44 days after posting; community goal = 10 % above last week (floors 300 m and
   50 plays), one cleared rung = one metre (server/src/rank.js GOAL, config.js metresPerRung).
6. **Files outside my list:** `server/package.json` (`"type": "module"`, so Node loads the Worker's files as ES modules
   without a warning) and `tests/node/online-lib.mjs` (the D1 stand-in on node:sqlite shared by the online tests; not a
   test file). Both are mine to keep.
7. **Licence note (dev tooling only):** wrangler (MIT OR Apache-2.0) depends on miniflare, which depends on sharp
   (Apache-2.0), whose prebuilt libvips binaries (`@img/sharp-libvips-*`, optional, per platform) are
   LGPL-3.0-or-later. They are installed on the build machine and in the deploy job only; nothing of them is in the
   app, the single file, the guide or the release zip (`git archive` of tracked files). Rule 12 names GPL and AGPL;
   you may want a DECISIONS line saying LGPL dev tooling is accepted.
8. **A limit worth one line in the guide:** items are generated from public seeds, so the verify job catches a score
   that does not match its answers, not a player who computes the answers with the engine; reports and the admin's
   hide are the second line. Speed is not posted, so nobody can win on time.
9. **Open question, no rate limit on signed-out calls:** besides the per-player limits, nothing slows a flood of
   signed-out requests except Cloudflare's own protection and the free plan's 100,000 requests a day (a flood would
   stop the service for the day, not leak data). Cloudflare's Rate Limiting binding keyed by the caller's address
   (kept in memory at the edge, never in D1) would fix it, at the cost of a sentence in the privacy notice. Your call.
10. **The deploy:** the job runs on pushes to `build` and `main` touching `server/**` or the deploy script, both into the
    one Worker (the branch rule at release is yours, PLAN "Release round"); the verify job's schedule (every six hours)
    starts when server.yml reaches `main`; `workflow_dispatch` runs deploy, verify, admin (with a nickname) or unadmin.

## 2026-12-17 22:37 UTC, ON-server (addendum)

11. **When the app posts:** a Daily only when the attempt is whole (`res.daily.partial` false; the server keeps the
    first post of a date, so a part-way post would take the slot); a Climb run when it is over; never archive Dailies
    (the key must be within a day of the server's UTC date) or practice runs (attempt `P…`). Calls use the bearer
    header only (no cookies, no `credentials: 'include'`) and `Content-Type: application/json` (else 415).
12. **A future release that starts a Daily epoch:** results posted on that day by players still on the older version
    carry the old `ep` and are flagged `epoch` by the verify job (it runs the newer engine). Rare and harmless (the
    player sees "flagged" on that board only), but the guide or the app's "What's new" may want a line; or the verify
    job could skip, rather than flag, `epoch` mismatches posted on an epoch's first day. Your call when it happens.
13. **Donations and the free plan's CPU:** a request has 10 ms of CPU; parsing a 1 MB export takes about 6 ms here
    (the body is stored as sent, without a second stringify), so 1 MB is near the edge. Sending at most about 512 KB
    (the newest trials first) would leave room; the server's ceiling stays the 1 MB ONLINE.md names.

## 2026-12-17 22:48 UTC, ON-server (the lead's follow-ups to items 9 and 12: done)

14. **Error list, one more code (add to item 3):** `POST /results` answers **409 `old-version`** to a Daily dealt under an
    older epoch than its date's current one (the message says to reload Parallax). For the app (ON-app): show "A new
    version of Parallax is out: reload to post your results", and drop that result from the queue (it can never be
    posted: the scored attempt is spent). A board's `me.status` can now also be `old-version` (a result the verify job
    found to come from an older version): say "played on an older version, so it is not on the board".
15. **Old versions in the verify job:** a Daily with an older `ep` than its date's is marked `old-version` (off boards,
    profiles and the community goal; not flagged; not a report). I also applied the same status to a Daily or Climb
    result that fails its replay when the app version it was posted with is older than the verify job's engine (the
    Climb carries no epoch, and a release that changes an exercise of the pool changes that week's rungs). Posting an
    old version gains nothing: old-version never shows. Results from an app newer than the engine stay flagged.
16. **Where the server learns the epochs:** tools/deploy-server.mjs reads them from the app's own engine
    (js/engine/daily.js) into the Worker's `DAILY_EPOCHS` variable, and server.yml now also deploys on pushes that
    change js/engine/daily.js, so a release that starts an epoch gives the Worker the new table in the same push.
17. **Edge cache (item 9):** signed-out GETs of the three boards and the community goal go through the Cache API for
    60 s (server/src/cache.js); the answer carries `X-Parallax-Cache: hit | miss` and `Cache-Control: no-store`. Any
    Authorization header bypasses it, so the app sees fresh boards whenever it is signed in. Caveat: Cloudflare
    documents the Cache API as working for Workers on custom domains and does not list workers.dev, so on the workers.dev
    address it may do nothing (every read then runs as before; check `X-Parallax-Cache` on two signed-out reads after
    the first deploy). If it stays `miss`, the alternative that works on workers.dev is Workers Cache (`[cache] enabled =
    true` in the template; it skips requests with an Authorization header by itself); the stored copies would then
    need `Cache-Control: public, s-maxage=60` and `Vary: Origin` on those answers. Not switched on: your call.

## 2026-12-18 08:28 UTC, ON-app (part A2, the app)

Status: the app side is built and tested against the local Worker (docs/dev/progress/ON-app.md); nothing below blocks
it. Items 1 to 3 are for the lead's texts and decisions, 4 to 6 are notes.

1. **The Worker's address** is one constant: `ADDRESS` at the top of js/core/net.js (`''` now; with no address nothing
   of Parallax Online shows anywhere, the website line included). Fill it with `https://parallax.<subdomain>.workers.dev`
   (no trailing slash) once the owner's setup is done; js/core/net.js `APP_ORIGIN`/`SITE` already name the live site.
2. **Texts that are no longer true for a signed-in player** (not my files): js/ui/app.js footer "Everything you do
   stays on this device." and js/ui/settings.js foot "Your data stays in this browser; nothing is sent anywhere."
   Suggested: "… stays on this device unless you sign in to Parallax Online." Also docs/privacy.md's first paragraph
   ("If you never sign in, … the app sends nothing anywhere"): signed out, a Daily or Climb result screen reads the
   public board once to say where the score would rank (the request carries nothing about the player; Cloudflare
   sees its address as for any page), and the Boards screen reads it when opened. With "Don't ask again" (setting
   `onlineOffers` off) a signed-out player's result screens make no request at all. Suggested: "Signed out, Parallax
   only reads the public boards (to show where a result would rank, or when you open them); nothing about you is
   sent." The app's own notice (`PRIVACY` in js/ui/online.js, a condensed copy) leaves that sentence out until you
   decide; tests/node/online-ui.test.mjs checks that its sections follow docs/privacy.md's.
3. **Decisions I took (logged in my progress note; please confirm and append to DECISIONS):**
   - Online runs only on https://mighty-iq.github.io from the multi-file app (the installed app is the same); a file,
     the single file, a frame or another origin show one line with the website's address, in Settings only (no
     other screen gets a line: that would be one more invitation).
   - The record field `online` exists only where online can run (elsewhere the record is exactly 1.3's); it is a
     `secret` field (a store.js addition: never in a backup whatever device details say, nor in the community
     export; an import keeps this device's session).
   - Raw responses come from `result.response` (play.js and climb.js hand it to `E.modes.answer`) through an engine
     answer hook; an attempt answered partly on another device is marked `other-device` and never posted (its kept
     answers do not add up, and the verify job would flag it).
   - "A line at personal bests" (ONLINE.md) is the result screen's own invitation leading with "Your best Daily yet."
     or "Your highest Climb yet."; a training summary's personal best keeps its Chimera invite alone (the Chimera
     invite wins, so an online line there would never show).
   - The Home card comes after a first session that is not a Spatial Check (a Daily counts), never before: the first
     screens stay the two-minute start. Later ends the card for good; Don't ask again turns every invitation off.
   - The Boards screen's tabs read Daily, Climb, Improved, Goal (four fit one row at 360 px; each board's heading says
     "Most improved" and "Community goal" in full).
   - An admin (flag set by the workflow) gets "Reports (admin)" at the foot of the Boards screen: the open reports
     with Hide and Show again. ONLINE.md's App list has no admin screen, but without one the owner would need curl.
   - The profile snapshot goes once a UTC day, on menus, while the profile is public; the donation once a UTC week,
     the community export without nickname or device facts, cut to 512 KB keeping the newest trials (`donated:
     { trials, of }` notes the cut).
   - An online challenge's summary panel finds its link through the record (`online.play`): play.js replaces a
     challenge's route params with the code's own on purpose, so the link id cannot ride on the route.
   - Settings switches show no toast on success (as every Settings switch); errors do.
4. **Call sites in files not mine (few lines each, all committed in e90ae01):** js/ui/play.js (`response` in
   afterTrial's result; the `onlinePanel` helper; the Daily's end; a challenge's summary), js/ui/climb.js (`response`;
   the end screen), js/ui/share.js (the challenge sheet's online link), js/ui/app.js (the Online entry in the header
   and the More sheet, shown only where online runs), js/core/store.js (`exportRule(..., { secret })`, 105fdcf),
   tests/node/run.mjs (js/engine/online.js in the MANIFEST, 105fdcf).
5. **For the server (no change needed for the app):** a signed-out board read returns the edge's copy for up to 60 s
   after a change, as designed. In every full run of tests/e2e/online.py one copy was wrong, not just old: right after
   the phone signs in a second time (the app reads the board signed out while the boards screen draws, then exchanges
   the login code), the stored copy held 0 entries while signed-in reads just before and after showed 7 and 6; it then
   lived its 60 s (the run's log: signed in 6, signed out 0 at 0, 5 and 10 s, both 6 at 15 s). Shorter replays of the
   same server calls (posts, verify job, admin flag, hide, logout, concurrent reads) gave right copies, so I could not
   pin it down; the test now waits for the copy to match before it checks a preview, and prints what it saw. Worth a
   look (cache.js, or miniflare's local cache) before the live deploy.
6. **Not testable here (the owner's phone check):** the installed app (home-screen icon) going to Discord and back;
   the Chimera one-tap card shows after the return from Discord (it is a later launch), above the boards.

## 2026-12-18 08:30 UTC, EL (elite levels: requests and notes for the lead)

18. **CI shards (blocking a green suite):** tests/node/elite-items.test.mjs weighs 150 s (10,000 items per elite level,
    eight levels; Rotate's generation is about 2.5 ms an item, most of it the raster checks every Rotate item needs).
    With it CI's four shards expect 922 s each and tests/node/shards.test.mjs fails "at most half its 30 minutes"
    (884 s before). I may not touch .github/workflows/. Options: (a, recommended) five shards: tests.yml `shard: [1, 2,
    3, 4, 5]` and `--shard ${{ matrix.shard }}/5`, and shards.test.mjs's CI section (its regex and the loop over 1..4);
    each shard then expects about 737 s; (b) raise the bound to 16 minutes; (c) run elite-items only in full-suite runs.
19. **History note:** ON-app's commit 105fdcf carried my MANIFEST line for js/engine/elite.js (tests/node/run.mjs)
    before elite.js itself was committed (0762318); both are pushed, nothing is broken.
20. **Files touched outside ELITE.md's list:** js/engine/game.js (Reach parts at most 100), js/ui/plateau.js (the
    ceiling card's elite offer), js/ex/rotate/view.js and js/ex/spin/view.js (the Elite tag, five-option grids),
    tests/dev/harness.html and harness.js (elite.js loaded; one to three picks), tests/node/engine.test.mjs (the field
    list), tests/node/rotate.test.mjs and spin.test.mjs (tips triggered by the elite setting).
21. **The Log and the trial CSV** print no settings text for elite rows (store.js paramsText and log.js paramsOf decode
    with PX.ex.decodeParams, which refuses elite codes on purpose); the code column and the pooled header 'eliteCodes'
    carry them. A fallback to E.elite.rowParams in both (appending `elite=<e>`) would name them; core/store.js and
    log.js are not my files. Your call.
22. **Ordinary Rotate picks, a rule-5 finding:** "the two options whose pictures moved least are the copies" reads 25.8–
    27.3 % against chance 16.7 % (bound 26.7 %) on ordinary oblique 160–180° pick cells, reversed at vertical 180°
    (scratch runs of 1,000 items a cell while fixing the elite cells). tests/node/shortcut-levels does not run this
    solver. Elite items now balance it; ordinary items were left alone (no ordinary item may change in part B). For a
    later Rotate version: add the solver to the ordinary tests, then a balance rule or a scoped exception.
23. **Challenge codes** keep dims and the variant only, so a challenge made past 100 plays the ordinary top combination;
    a code never decodes to elite settings. Fine for 1.4.
24. **Not built (not in ELITE.md):** an achievement or field note for a first elite item; Progress's learning curve
    stays on 1–100 (the row and the Library show "100 + n"); the Log and the CSV as in item 21.
25. **The offer's threshold in practice:** level ≥ 95 with the range's low end ≥ 90 means a rating above the ordinary
    top (the simulated players' ratings settle at an sd of 0.3–0.4, which puts the low end of a player at exactly 96 near
    80); players clearly at the top get it, players on the edge get the plateau's ceiling card first. Kept as R-items
    §9.6 has it.
26. **tests/dev/harness.html** lacks js/core/net.js and js/engine/online.js, which index.html loads since the online
    app's commits, so harness_rotate.py fails its order check ("harness.html loads index.html's core/engine scripts in
    order"; 90 passed, 1 failed). Two lines in the harness (ON-app's files; I left them alone). harness_spin.py: 82/0.
27. **fit.py, a failure from before elite levels:** at 360 × 640 Spin's pick item at angle 8 with 9 cells ends its
    Confirm button 4 px below the screen (y 600–644 of 640); the same at 105fdcf, before any elite commit. Ordinary
    Rotate 20/20 and the rest of Spin pass; elite items are checked by tests/e2e/elite.py (all on screen).

## 2026-12-18 10:05 UTC, RK (Rotate's figure kinds, part C: requests and notes for the lead)
1. **Variant names in js/ui/library.js** (its VARIANTS table; not my file): Rotate's kinds are appended variants
   `tubes`, `tubes-pick` (later `branched`, `branched-pick`, `balls`, `balls-pick`). Until they have names, Free play's
   variant list, the Practise sheet's "Watch, Try, Go: tubes" and How to play show the raw ids. Suggested: tubes 'bent
   tubes, same or mirror', 'tubes-pick' 'bent tubes, pick two', branched 'branched blocks, same or mirror',
   'branched-pick' 'branched blocks, pick two', balls 'balls and sticks, same or mirror', 'balls-pick' 'balls and
   sticks, pick two'. The Practise sheet then reads "Watch, Try, Go: bent tubes, same or mirror"; a shorter name per
   kind for the tutorial (kindName) would read better.
2. **dimText of `cubes` for a kind's items** (library.js): a tube item says "8 cubes" in Free play's settings and the
   level caption; for tubes "8 cells long" (or "a tube of 8 cells"), for ball-and-stick figures the ball count. The
   cube twin's levels are the kind's levels (one rating), so only the words differ.
3. **PX.ex.count(rotate)** grows from 288 to 576 with tubes (1152 with all three kinds), so elite rows' codes (base +
   count × e) move with it (nothing stored: 1.4 is unreleased; the pooled header 'eliteCodes' carries the count). Two
   lines of EL's files changed for it: the elite ladder's level 1 now names `variants: ['samediff', 'pick']` (so no kind
   becomes an elite candidate; the candidates and their items are unchanged, checked by a digest of 1,044 cube and elite
   items before and after), and tests/node/elite-items.test.mjs seeds its items from the code a candidate had before
   the kinds (base + the cube forms' count × e), so its numbers stay the ones EL measured. Without that line the reseeded
   items put "elite picture moved (angle cue)" at level 1 at 60.8 % (bound 60 %, EL measured 57.2 %) and needed one
   fallback: the level-1 same-or-mirror elite pool sits near its bound on that cue, a point for EL (kind items use a
   role-blind picture rule for it, DECISIONS 18 Dec).
4. **CI shards** (tests/node/run.mjs WEIGHTS, not mine): rotate-kinds.test.mjs takes about 70 s per kind on the build
   machine (about 210 s with all three), rotate-kinds-deal.test.mjs about 4 s.
5. **Two rule-5 findings on the cube form (for a later Rotate version):** (a) pick items, "the two options whose
   pictures are most alike are the copies" (a blind 2D cue: two copies turned about one axis by angles at most 40°
   apart look alike, and so do the two mirrors): 29 % pooled, 36 % at vertical and 41 % at horizontal turns, against
   chance 16.7 %; the kinds inherit it (bounded at a scoped cap of 45 %, printed beside the cube form's numbers in
   tests/node/rotate-kinds.test.mjs). A fix needs the format (copies far apart in orientation, or EL's five options).
   (b) same-or-mirror items, "the right figure looks like the left one in 2D": 81 % at 20° and 63 % at 40° (best
   threshold), since a copy turned 20° is nearly the reference and its mirror is not; the kinds' role-blind rule
   (lib.KIND_BAL / KIND_BAL_SD) brings it to 53–58 % at every angle and could serve the cube form too (it would change
   the cube items, so a version bump of Rotate).
6. **Texts** (T1 or the lead): the guide's Rotate page and figures, the CHANGELOG ("Rotate: new figure kinds, bent
   tubes first; one item in four in Train once the block figures are familiar; switchable in Your Train mix"), the
   README's exercise list if it names Rotate's forms.
7. **Observation, not changed:** a Rotate Watch ends on the solved state (the reference turned onto the compare figure,
   the differing arm highlighted), and "Your turn: answer the demo item yourself" then asks for that item with the
   answer still on screen; the same for the cube demo.

## 2026-12-18 10:30 UTC, FE (Form's elite levels: requests and notes for the lead)
1. **CI shards** (tests/node/run.mjs WEIGHTS, not mine): two new files, `'elite-form.test.mjs': 310,
   'elite-form-b.test.mjs': 210` (10,000 items per elite level, three levels each; 307 s and 206 s of CPU here). With
   them five shards expect about 845 s each, under shards.test's 900 s; without them the runner counts 2 s each and may
   deal both to one shard.
2. **Fixed in Form's own css, from before elite levels:** at 1366 × 768 the hardest ordinary Form items ended their
   option row 3 px below the screen at HEAD (tests/e2e/fit.py --sizes 1366x768 --ex form failed), 25 px with a two-line
   tip. css/ex/form.css lowers the pattern on short desktop screens (30vh); fit.py at 1366 × 768 now passes for Form and
   phones are unchanged (fit.py --ex form 16/0, phones.py dat 33/0, harness_form 263/0). A guide figure of Form taken at
   such a size would change when retaken.
3. **tests/dev/harness.html** (not mine) lacks css/elite.css: there the Elite tag sits over the PATTERN label (Rotate's
   and Spin's tags too); the app is right.
4. **Texts** (T1 or the lead): Form's six elite levels in the guide (What's new in 1.4, Form's page), the CHANGELOG. The
   exercise page's line reads "… one setting at a time: marks 3 folds apart, marks 4 folds apart, marks 5 folds apart,
   more faces and non-convex prisms, compound solids and pictures from below." (js/ui/elite.js from the labels).
5. **The Log and the CSV** (3177a2c) print a Form elite row's solids as the item showed them (e.g. "hexagonal,
   octagonal, stepped and notched prisms") and elite=<level>; the fold chain and the camera are extras with text
   ("marks 5 folds apart", "pictures from below"), which paramsText leaves out, as Rotate's "equal end arms".
6. **`node tests/node/run.mjs form`** now also runs the elite files (about 9 minutes); substring filters cannot pick
   form.test.mjs alone (`form.test` matches elite-form.test.mjs). An exact-name option in run.mjs would help.
7. **Observations, not changed:** pictures from below of an upright compound solid hide its roof (the base and walls
   show, the deciding marks among them); some pictures read flat with a face square on (at the rates of ordinary items:
   the best corner's smallest face under 12 % of the picture in 12–25 % of elite pictures, 14 % of ordinary marked
   ones). A stricter "looks solid" rule for elite items would cost retries; worth a line on the owner's phone check.
8. **Not built** (not in ELITE.md): a first-elite-item achievement; elite items in Form's Watch or Try.

## 2026-12-18 11:02 UTC, RK part 2 (branched blocks and balls and sticks: requests and notes for the lead)
1. **tests/e2e/mix.py** (the MIX builder's file): one hunk. Rotate's page block now holds the kinds' switches too, so
   `blk.locator('input')` matched four inputs (a strict-mode error); the check now reads the exercise's own switch,
   `[data-mix-page="rotate"]`. Nothing else in the file changed.
2. **Rule 5, a stronger 2D shortcut than the tests try** (for the cube form and every kind): "the shown figure's picture
   is nearer the reference than its own left–right mirror picture, so it is a copy". Measured on 80 items per angle:
   cube same-or-mirror 94 % at 20° (50 % at 60°); cube pick 60 % at 20°, and reversed ("the two farther than their own
   mirror") 47 % at 100°; tubes 80 % (same or mirror) and 31 % (pick) at 20°; branched blocks 69 % at 20°, 36 % reversed
   at 100° (pick); balls 52 % (same or mirror, with the drawn side) and 32 % at 20°, 28 % reversed at 100° (pick).
   Neither tests/node/rotate.test.mjs nor rotate-kinds.test.mjs has this solver. Balls' same-or-mirror items draw the
   side from the seed (DECISIONS 18 Dec RK; K.signed in gen.js), which neutralises it there; the same for tubes and
   branched blocks would change their items and cost generation time at 20°, and the pick form
   would need a per-option side. Your call whether it counts as a cheap heuristic (it needs a mental mirror of each
   picture).
3. **Generation cost** (balls): slowest cells are small turns about the vertical or horizontal axis with 7–8 balls:
   median 5–13 ms, p95 up to about 60 ms on the build machine (the cube form's slowest cell 14 ms p95, tubes' 38 ms).
   The test's timing check (hardest level and 20° oblique) passes (p95 6.4 and 12.6 ms). On a slow phone the worst
   cell may take a few hundred ms between items.
4. **CI weights** (tests/node/run.mjs): rotate-kinds.test.mjs now runs three kinds, about 200 s on the build machine
   (`PX_KINDS=balls` or `PX_KIND_ITEMS=2000` for quick runs); rotate-kinds-deal.test.mjs about 2 s.
5. **PX.ex.count(rotate) is now 1152** (eight variants): elite codes are base + 1152 × e. tests/node/elite-items.test.mjs
   seeds from the pre-kinds code (count / variants × trainVariants), so its numbers did not move.
6. **library.js names** (item 1 of part 1) now apply to all six kind variants; suggested short names for the tutorial
   sheet: bent tubes, branched blocks, balls and sticks. The level caption's `cubes` words: for balls and sticks the
   ball count is 5, 6, 7, 8 (not 6–12 cubes), and from 7 balls the sticks meet at the tetrahedral angle.
7. **Elite and kinds**: no kind is an elite candidate (elite level 1 names the cube variants); at the top with elite on,
   kinds take only easier items (DECISIONS 18 Dec RK, dealing).

## 2026-12-18 12:17 UTC, ON-app (the review fix round: RV-online-1.4, RV-code-1.4; app side)

What changed in the app (details: docs/dev/progress/ON-app.md; DECISIONS 18 Dec, ON-app):
1. **Sign-in bound to the device** (H1): `GET /v1/auth/discord/start?ret=<this page's path>&nh=<SHA-256 hex of the
   nonce>` (the nonce: 32 random bytes as 64 lowercase hex, kept 10 minutes in `online.pending`, never sent), then
   `POST /auth/exchange { code, nonce }`; a return with a login code is refused with no request when this device started
   no sign-in ("This sign-in was not started on this device. Tap Sign in to start one."); `error=server` has its own
   line. Matches ON-server's server/src/auth.js as it stands in the tree; `return` is no longer sent.
2. **Sharing consent on the device** (H1, defence in depth): `online.consent { pid, publicProfile, donate }`, set only by
   the player's tap on the switch; a switch on for the account but not here shows Off with a line saying so.
3. **Post my results off** (M5): no result is posted, challenge results included; results that end meanwhile are
   marked `kept` and their screens say "…so this result stayed on this device."; the challenge page says so before
   play. The server's refusal (403 posting-off) is still handled.
4. **Rule 7** (L7, RV-code M1): the idle chain stops as soon as a session runs or starts; **sign-out slot** (L5):
   `online.bye`, one more try at the next menu; **checked** (L8): the app shows "checking" for `checked: false` on
   boards, challenge results and a profile's Dailies and best Climb (the Worker's fields as in the tree).
5. **Record** (RV-code L1, L2): `online` and the new `onlineAsk` are registered everywhere with no default; the 1.4
   setting `onlineOffers` is gone (Don't ask again is `onlineAsk.off`). js/core/store.js: an optional field's absence
   is no repair (one hunk in guard()).
6. **Most improved** follows the Worker's new rule (`unit: 'points'`, `minPlays`; rows `rise`, `before`, `after`,
   `plays`); a profile's `climbBest` may be an object `{ height, misses, checked }`.

For the lead:
7. CLAUDE.md (repository) map: "The online record field is `online`" → add `onlineAsk` (the invitations' answers, in
   backups); rule 6's "a record that never went online is exactly 1.3's" now holds on the live site too.
8. ONLINE.md "App" names the setting `onlineOffers` (gone: `onlineAsk.off`); ON-server's "Changes" entry may say it.
9. docs/privacy.md (ON-server is rewriting it): the app copies "Your choices" word for word (tests/node/online-ui checks
   every line, so a change there fails that test until the app follows). Suggested lines: under Your choices,
   "**Public profile** and **Share my training data** send only from a device where you switched them on." and, if the
   Post my results line changes, keep "challenge results included" in it.
10. tests/e2e/online.py ran 114/0 against the Worker as it stands in the working tree (ON-server's uncommitted round);
    `PX_ONLINE_SERVER_ROOT=<a copy of the repository>` runs it against another copy of the server (for example HEAD)
    while the server files change.

## 2026-12-18 12:30 UTC, ON-server-2 (the review round of RV-online-1.4: server side)

Status: every finding the lead routed to the server is fixed and tested (docs/dev/progress/ON-server.md, round 2;
contract changes in ONLINE.md "Changes" 2026-12-18). Commits db5a906, 255d54e and the docs commit after them.
Node online files except online-ui pass; local integration 72/72.

For ON-app (tests/node/online-ui.test.mjs fails 3 checks until these lines change; nothing in the app's behaviour):
1. testClimb, "a device that cannot show one exercise": a device lacks only WebGL views, so `cannot` must be all or none
   of the pool's 3D exercises (M3). Use `const gl = V.climbCannot(PX, wk)` and `can: (d) => !gl.includes(d.id)`, and
   expect `q2.detail.cannot` to equal `gl` (rotate, slice, views).
2. testChallenge: the spec's code is hand-made ('PXC-02-1-2-8X': its seed is 2, not 123456789, and its check letter is
   wrong), and the verify job now scores the code itself (M2). Build it with
   `V.encodeChallenge(PX, { exId: 'rotate', params, seed: spec.seed, n: spec.n })` (tools/online-verify.mjs; the same
   text as js/ui/share.js encode, tested against it).
3. testPrivacy, "every choice ... word for word": docs/privacy.md's "Your choices" now has (M5 and your item 9)
   `POST_OFF = 'your results leave every board and challenge page at once, and nothing new is posted, challenge results included.'`
   and a new line, your own suggestion word for word:
   `'Public profile and Share my training data send only from a device where you switched them on.'` (after the Post
   line). The section headings did not change.
4. The answers the app reads changed as ONLINE.md "Changes" 2026-12-18 says (you followed the tree already): challenge
   `me` has `shown`/`status`; POST challenge result → `id` is the result's, `challenge` the challenge's; PATCH /me may
   answer 429 `limit` (a second rename in a UTC day, or the 41st change); `#/online?error=server`.

For the lead:
5. DECISIONS lines worth appending (mine, in ONLINE.md "Changes"): ID_HASH_KEY only on a first deploy with an empty
   players table (not a workflow input: nothing for the owner to remember, and a lost key with accounts in D1 stops the
   deploy instead of orphaning them); no prompt=none (sign-ins are rare; nothing to prove); most improved = mean points of
   verified Dailies, two weeks against two, at least 3 each, no public-profile requirement (it uses board data only);
   "counts bounded by days since sign-up" read as a growth bound from the first kept snapshot (history before it is
   self-reported and can predate the account); the verify job hourly; a DEV-only rows meter (DEV=1 and DEV_METER=1:
   X-Parallax-Rows-Read and X-Parallax-D1-Calls headers) for the local integration's read bound.
6. The Climb's WebGL exercises are read from the views' source (`needs: 'webgl'` in js/ex/<id>/view.js), because Node
   loads no views; tests/node/online-verify.test.mjs pins the pool's set (rotate, slice, views). An engine-side flag
   (for example `webgl: true` in the three gen.js definitions) would be cleaner; not needed, so not asked.
7. Lows left: L5 and L7 are the app's (ON-app has them). `npm ci --ignore-scripts` is not used: the secrets are no longer
   in the install step's environment, and wrangler's dependencies (workerd, esbuild) need their install scripts.
8. docs/privacy.md is rewritten for this round (the lead edits the wording); the in-app copy follows "Your choices" word
   for word (item 3).
9. Not testable here: the Discord revoke endpoint and the consent screen on discord.com, D1's real rows-read accounting
   (the local meter approximates it), the Cache API on workers.dev (item 17 above). First deploy: the job log should
   say "Made ID_HASH_KEY (first deploy: no accounts yet)"; a later push says "ID_HASH_KEY is set already: kept".
10. (12:41 UTC) Items 1-3 are done on the app side (ab4608d): Node online- 950/0 with online-ui 111/0. For the lead:
    tests/node/run.mjs WEIGHTS `online-verify.test.mjs` 6 → 9 (it now also reads 1,200 codes through js/ui/share.js and
    replays the Climb fixtures of a device without WebGL: 7.6–8.6 s here, 16 s under load). The admin workflow's input is
    now `player` (a nickname or a player id) instead of `nickname`.

## 2026-12-18 13:28 UTC, ON-server-2 (the re-check of RV-online-1.4: M3, L3, N1, N2, server side)

Status: done and tested, not pushed (docs/dev/progress/ON-server.md, round 3; contract in ONLINE.md "Changes", the
13:27 UTC entry). Node online- 993/0; local integration 79/79.

For ON-app:
1. POST /v1/me/snapshot (N2) answers 201 `{ day, data, clamped }`; `clamped` is [] or a list of
   `{ field, sent, shown, why }` with `field` one of dailyDays, weeksAtGoal, atlas, climbBest, and `why` `growth` (it
   catches up as days pass) or `limit` (the most the app can produce by now). `data` is what the profile shows. Nothing
   that was refused before for a count is refused now; 400 stays for a malformed count and a level past its top. The
   e2e mock (tests/e2e/online_worker.mjs) can answer `clamped: []`. A suggested line when it is not empty: "Your profile
   shows 26 Daily days for now (your record: 40); after a merge or an imported backup it catches up as days pass."
2. docs/privacy.md "Fair play" gained two sentences (the app's copy in js/ui/online.js PRIVACY follows the notice):
   "A Climb rung your device skipped (its item voided twice, by stutters or a drawing problem) counts as a miss on the
   board, because a posted run cannot show why it was skipped; a rung skipped on every device, where the app cannot
   build the item, does not." and, after "profile stats are the player's own report and say so": ", with counts held to
   what the app can make by then (after an imported backup or a merge of two devices, Daily days and weeks at your goal
   catch up as days pass)". The Climb board's rule line (js/ui/boards.js) could say the first one in a few words.
3. Nothing more to send for the Climb (M3): a device skip cannot be proven by anything the app posts (a modified client
   could post the same), so the board counts it as a miss; the result's `reason` says so ("skips: 1 rung skipped by the
   device counts as a miss on the board (misses 0 to 1)"). What would remove the rule is an engine
   change, not data: after two technical voids, deal a seeded replacement item for the rung instead of a skip; the
   replay could then check it like any other answer (a 1.5 idea; it changes the Climb's rules, so not done here).

For the lead:
4. DECISIONS lines worth appending: a Climb skip the replay cannot attribute to a fallback item counts as a miss on the
   board, the result stays ok and keeps its posted detail (an honest device with two stutters on one item loses that
   rung's pass; the accepted cost of having no free passes); snapshot counts clamped, never refused, with the growth
   bound at two a day and two a week from the first kept snapshot; DELETE /me waits for the edge drops in its data
   centre; the admin input comes from the event file and is masked.
5. tests/node/run.mjs WEIGHTS: online-verify.test.mjs now takes 9-12 s here (a few more Climb replays), still near 9.


## 2026-12-18 14:18 UTC, FE (Form fix round: RV-items-1.4 H2, M4, L7; the Enlarge check)
1. **Enlarge covers part of option D on phones (js/ui/play.js, css/play.css; EL's).** On Form items the button sits over the
   bottom of option D's picture: at 360 × 640 strips of 58–71 × 10–20 px of a 71–97 px picture box, at 390 × 844 77–85 ×
   10–18 px of 123–139 px (tests/e2e/form_elite.py prints them as notes; a screenshot showed the button over D's solid).
   Proposal: when Enlarge is offered, the grid keeps a strip for it under the last row (or the button sits under the grid);
   then the note in form_elite.py can become a check. Otherwise Enlarge works for Form: the sheet (the pattern and one option
   at 202 px on 360 × 640) fits with no scrolling, the option's shortest edge grows 2.2–3.4 times (6–16 px in the grid,
   15–70 px in the sheet), and since 18 Dec it draws Form's plain look as the item does (css/ex/form.css; checked in
   form_elite.py at 360 × 640 and 390 × 844).
2. **Texts for Form version 5 (CHANGELOG, guide; not my files).** A CHANGELOG 1.4.0 line: Form's foil level 0 rebalanced
   (the solid in other proportions no longer carries the right solid's marks every time); Form challenge codes made with
   1.3 (Form version 4) are refused as another version. The guide does not describe that foil's marking, so it needs no
   change; a figure of Form's Try 4 (now seed 786) changes if the guide's figures are rebuilt.
3. **Rules at a third by design.** Form's foil-0 marking rules (form.test `tol`) sit at a third, the floor once the odd-sized
   solid is set aside; the tests allow two standard errors over chance + 10. Cells of the elite test (600 items) read up to
   37 % against a limit near 39 %; shortcut-levels lists some Form cells as "over by less than two standard errors". A
   reviewer who bounds these rules at 35 % without sampling error will see such cells (DECISIONS 18 Dec, FE).
4. **Times.** Foil-0 marked items now build both kinds of twin: 2–6 ms an ordinary item, 6–12 ms an elite one (the elite
   timing check: p95 5–7 ms CPU at the hardest level). CI weights unchanged (elite-form 319 s, elite-form-b 187 s alone).

## 2026-12-18 14:14 UTC, EL fix round 2 (Spin items, elite UI, the player): requests and notes for the lead
1. **Texts to update** (guide, What's new 1.4, CHANGELOG 1.4.0, repo CLAUDE.md's 1.4 line, DISCORD-v1.4.md if it names
   them): Spin's elite levels are now 1 shapes of 10 squares and 2 shapes of 11 squares (same or mirror only), 3 five
   options turned both ways with one to three turned copies (docs/guide/guide.html near lines 103 and 1575 still say
   "10 and 11 cells, the copies among five"); the plain ladder words ("turns about axes tilted two ways", "end arms of
   the same length", "five options with one to three turned copies"; Form "shaded marks 3 folds apart", "prisms with
   more faces, some with notches or steps", "solids made of two parts"); the switch now sits in the Your level panel;
   a level shows past 100 only after 10 rated elite answers, with "elite settings 1 to 2 of 5, the newest: 14 cubes";
   **Enlarge** (new for every picture-option item in Train, Path, Free play, the Daily, the Climb and Watch, Try: a
   button at the grid's corner or Z, a sheet with the reference and one option large; not in Speed, Threshold, the
   Check, Section practice or measurement blocks); after a Watch, Your turn is a new item of the same kind; a pick
   past the most an item takes is refused with a line.
2. **RK**: Rotate's ELITE labels and eliteShow texts in plain words (js/ex/rotate/gen.js; then the PLAIN entries in
   js/engine/elite.js go). tests/e2e/rotate_kinds.py desk_fit fails 3 of 148 at 1366 × 768 (Confirm 5 px under the
   fold, page scroll 21 px): it fails the same at f31223e, before this round. Worth a check with a picture measure:
   Rotate's pick forms likely carry Spin's reference cue too ("the two least like the reference": a copy is a pure
   turn of the reference, a mirror is not), the cue that made elite Spin drop four-option picks.
3. **FE**: Form's labels 'more faces and non-convex prisms' and 'compound solids' have plainer words in PLAIN;
   tests/e2e/form_elite.py run_page now expects them and the 10-answer gate (switch on: the level stays at 100 and
   the line says when it moves; with rec.elite.form.n = 10 it goes past 100).
4. **Ordinary Spin** stays version 1 (DECISIONS): its four-option picks read 33–45 % per cell on the alike and unlike
   pair cues as released. A Spin 2 after 1.4 could take the elite format at every level (five options, one to three
   copies, turned both ways, shape choice), with its own Daily epoch and refused Spin 1 codes as RK did for Rotate 2.
5. tests/node/run.mjs WEIGHTS: elite-items 150 → 230 (the review's picture measures on every Spin form; about 320 s
   under load here).
6. FYI: tests/node/online-verify.test.mjs fails one check ("the log line counts statuses and reasons") with the
   uncommitted tools/online-verify.mjs in the tree (another agent's work), not with HEAD's.

## 2026-12-18 14:59 UTC, EL (the lead's note on Enlarge's place, after FE's 14:18 entry item 1)
1. Done (b23d2e1, 434eaa9): Enlarge never covers an option. Its place: the free cell of a last row that is not full (elite
   five-option grids on phones and sideways), else the start of the confirm row (pick items: the magnifier alone on
   narrow and sideways screens), else a strip under the grid (single-choice items such as Form on portrait phones), and
   the title row beside Help in Watch and Try or where the strip would not fit (Form at 640 × 360). Checked by
   tests/e2e/elite.py places (Rotate five and four, Spin five and four, Form at 360 × 640, 390 × 844 and 640 × 360: over
   no option, on the screen, at least 44 px, no height that makes the page scroll; 48/0), fit.py rotate, spin, form at
   the three sizes 24/0, play.py 328/0.
2. FE's note in tests/e2e/form_elite.py is now a check (made by EL: "the Enlarge button covers no option"; form_elite
   104/0). FE may want to know.
3. Seen while checking, not this round's: Spin's ordinary four-option pick at 360 × 640 overflows by 12 px (Confirm to
   644 px) on the first meeting of the kind in Free play, when the three-line "New kind of item" line shows; the same
   without Enlarge.
## 2026-12-18 15:38 UTC, RK (Rotate version 2: requests and notes for the lead)

1. **Registry hook for the excluded pick cells (decide before it is added).** The registry has none:
   PX.ex.validParams checks structure only and js/engine/model.js pool() enumerates every combination, so Train, Path,
   Speed, Free play's fixed settings, the Daily, the Climb and challenge codes can all ask for a pick item in a cell the
   lead's decision leaves out. gen.js exports `lib.excluded(params)` (the horizontal axis, the vertical axis at 160° and
   180°; cube form and kinds; never elite). Proposal: an optional `def.excludes(params)` in the exercise contract,
   read by PX.ex.enumerate (so model.pool, the Daily's and the Climb's nearest combinations, settingsAt and the bands
   never meet those cells), by Free play's settings grid (the combination greyed) and by share.js (a code for such a
   cell refused in words); `def.elite.skip` (EL) is the same idea for elite candidates. Until then a request for an
   excluded cell still gets a valid pick item under the same rules (three times the poses there; the tests report its
   fallbacks apart), with "the most alike pair is the copies" at 33–46 %. The Library's handles line names the first
   variant's settings only (same or mirror) and the level words name no form per cell, so neither promises a pick item
   there.
2. **Branched blocks' same-or-mirror form at 20° about the horizontal axis.** About one branched figure in 45 allows a
   role-blind item there: 11 of the cell's 280 test items fall back (the trial is voided), p95 176 ms, and "distance
   less its flip's (mean)" reads 85 % (scoped cap 91 %). Recommendation: leave that one cell undealt through the hook
   of item 1 (the 40° cell and every other branched cell are fine). Tubes, balls and the cube form are fine there.
3. **A pair structure outside the agreed solver set.** The binding pair rule (vertical axis, oblique 20–60°) removes
   "the most alike pair is the copies" (25–39 % → 6–18 %) but a solver that takes both extreme pairs as one copy and
   one mirror reads 26–29 % at vertical 100–140° and oblique 20–60° (Hausdorff; bound 26.7 %). Measured alternative:
   draw per seed which pair of option slots is the most alike and which the most unlike (both metrics); every pair
   solver and this one then read 14–19 %, but those picks take about four times as long (median about 11 ms, p95
   45–110 ms; two fallbacks in 240 items at 60° about the picture axis if applied there too). Not built; say if you
   want it (vertical and oblique cells only), and the CI weights would need room (item 5).
4. **Generation at small turns.** Same-or-mirror items at 20° about the vertical or horizontal axis: p95 11–43 ms (CPU,
   here); elite level 5 (five options) at 80°: median 15 ms, p95 about 50 ms; every hardest-level budget holds (cube
   pick 9 ms, kinds 4–12 ms, elite 16–19 ms).
5. **CI shards.** Build's five shards were at 899 s of the 900 s each may expect. Rotate's files now weigh rotate 27
   (14,400 items, 50 per combination: 200 per axis × angle cell, the solvers' minimum), rotate-kinds 190 (independent
   checks on a quarter of the items instead of a third) and elite-items 230, and the shards check passes at the edge;
   a sixth shard would give room (tests.yml and shards.test.mjs are yours).
6. js/ui/play.js untouched (the Watch "Your turn" item was given to EL).
7. **Spin's trainVariants (the lead's addition).** Done in the Daily: epochs 1–3 freeze `spin: ['samediff', 'pick']`
   (their days and the seeded 1.2 digests unchanged), epoch 4 takes Spin's trainVariants; tests/node/daily.test.mjs
   checks both. The one line `trainVariants: ['samediff']` in js/ex/spin/gen.js is **held** (commit on the branch
   rk-v2-wip, not on build): with it, spin, daily, game and bets pass, but (a) tests/node/elite.test.mjs fails "spin:
   every elite level is dealt (1, 2)": Train opens runs of one variant chosen among trainVariants
   (js/engine/schedule.js lruVariant), so it never opens a pick run and elite level 3 (five options, variant pick) is
   never dealt; letting elite candidates past modes.js autoFilter is not enough (tried), the run choice has to allow a
   pick run of elite candidates when the switch is on at that level; (b) tests/node/mix.test.mjs's 1.3.0 picks
   (fixtures/mix-baseline.json) change at the plain player's 118th pick, a Spin pick, so the baseline needs writing
   again with a DECISIONS line. Both are outside my files.
8. **Elite labels in plain words.** Rotate's ELITE labels and eliteShow texts now say "turns about axes tilted two
   ways", "end arms of the same length", "five options with one to three turned copies" (the axis value stays
   "double-oblique": the trial CSV's data); js/engine/elite.js's PLAIN entries for rotate can go.
9. EL's note (Spin's reference cue on Rotate's pick forms): "the two farthest from the reference" reads at most 22.5 %
   in any cell of any Rotate pick form under either metric (bound 26.7 %), so no.
10. Browser runs: harness_rotate 91/0, fit --ex rotate 16/0, rotate_kinds 148/3 (the three are desk_fit at 1366 × 768,
   Confirm 5 px under the fold, as EL found before this round), elite 237/2 (the two "Confirm held until a pick" checks
   at 1366 × 768 fail the same on build itself).

## 2026-12-18 15:39 UTC, FE (a fresh player's Form findings: from below, elite kinds, How to play, wrong sizes)
1. **The new-kind line for Form's elite kinds (js/ui/play.js, EL's).** Every elite Form item now names its kind in `item.task`
   (elite-chain, elite-faces, elite-compound, elite-below) and learn.goals has a line for each; the goal line shows it on
   desktop and in Help, but on phones the goal waits behind Help during items. For the one-time line, kindKey needs the task:
   `+ (item && item.elite && typeof item.task === 'string' ? ':' + item.task : '')` at the end of kindKey's return. Checked in a
   copy at 390 × 844: the first item of each elite kind showed "New kind of item: elite: …" in view, later ones did not.
   tests/e2e/elite.py's SEEN_KINDS_JS would then also mark `kind:form::elite-chain` and the other three for its steady screen.
2. **How to play's other lines.** Form's sheet is now 244 words without the key line (353 before); of these, the format note
   (42, js/ui/overlap.js) and the bet line (17, js/ui/bets.js) are not Form's. A shorter format note would take the path to
   the first right answer further under two minutes.
3. **Texts.** A CHANGELOG 1.4.0 line could add: Form's pictures from below say so, elite wrong sizes differ more, shorter How
   to play. The guide quotes none of the changed Form texts.

## 2026-12-21 22:52 UTC, RK (def.excludes: settings no fair item fills): requests and notes for the lead
Items 1, 2 and 7 of my entry of 18 Dec 15:38 UTC are settled by this: the hook exists, branched blocks' cell is no longer
dealt, and Spin's trainVariants line (and the Daily's Spin freeze) are gone.
1. **The hook.** A definition's `excludes(params) → true` names the settings it never deals (js/ex/registry.js; Rotate's in
   lib.excluded, Spin's in its gen.js). Read through `PX.ex.excluded(def, params)`, `PX.ex.nearestDealt(def, params)` (the
   same form first, then the fewest level steps) and `PX.ex.dealtVariants(def)` (the forms with a setting to deal).
   `PX.ex.enumerate(def)` and the item pool keep every cell on purpose (DECISIONS 21 Dec); `enumerate(def, { dealt: true })`
   gives the dealt ones.
2. **Texts that are now untrue or silent (documents; not changed by me):**
   - docs/dev/EXERCISE-GUIDE.md: no word on `excludes` (where an exercise builder should meet it: beside `trainVariants` and
     the shortcut-solver section; solver pools leave the cells out, a direct request still generates a valid item); its
     harness example (line 41) opens a pick item about the horizontal axis, which works there but is never dealt.
   - docs/dev/ARCHITECTURE.md: the definition's fields (near line 75) and the registry's functions lack it; line 119 names
     Spin's two forms as if both were ordinary.
   - docs/dev/ENGINE.md: line 48 (item choice) does not say that left-out settings are skipped; line 87 says Spin's formats
     mix in Path (only same or mirror now); the notes and plateau sections could say that a version named to the player is
     one Train may deal.
   - docs/dev/v1.3/MIX.md: keep() also drops forms with nothing to deal.
   - CLAUDE.md, 1.4 specifics: one clause on `excludes` would help the next builder.
3. **Left open, small.**
   - A player on Spin's elite levels (switch on, level 95 or more) who trains only in Path can still be told at a plateau to try
     "pick every copy": Path never deals elite items, so nothing changes there. keep() cannot see the mode; plateau.js
     knows it (`trainy` in signals()).
   - After an elite five-option Spin item, stage 2 of a comparison round takes an ordinary pick item as its second solved
     example (js/ex/spin/layers.js `vary` keeps the form and drops the elite level). Nobody answers it, and the picture
     shows the shape, one copy and one mirror image only.
   - The Log calls an elite five-option row "pick two" (js/ui/log.js, Rotate's and Spin's); `PX.ui.exinfo.formName` has the
     elite words for Spin.
   - At 1280 × 720 the pick form's first meeting (tip and new-kind line) still needs a scroll of 36–41 px to show Confirm
     whole; at 1366 × 768 and 1024 × 768 it fits.
   - tools/shots.py lines 645 and 662 ask Free play for a pick item about the horizontal axis; the app now gives the same
     setting about the vertical axis.
4. **Runs.** Node: 57 files 6,195/0 (all that read the pool, the screens or the online verifier), rotate 101/0, rotate-kinds
   209/0, shortcut-levels 70/0, shards 47/0 (the busiest of six at 765 s with Rotate's three weights set from this run).
   elite-items 105/1: its timing check (the hardest elite item, p95 under 20 ms) reads 21–23 ms on today's slower machine,
   and the same on build; no generator changed here, so I left the bound alone. Browser: harness_spin 82/0, harness_rotate
   91/0, rotate_kinds 165/0, elite 242/0, fit 16/0 each for Rotate and Spin, variants 7/0, flows 72/0, play 327/0, screens
   388/0, bets 386/0, game 158/0, plateau 30/0, mix 88/0, practise 57/0, overlap 58/0, frontier 33/0, twotabs 11/0, phones
   459/0, check 113/0. Two notes: play.py's "the day is done" check fails when a run crosses the machine's midnight (its fake
   session starts 20 minutes earlier, on the day before), which happened once here; screens.py's CSV check still expected
   Rotate version 1 since my Rotate 2 commit and now reads the version from the exercise.
