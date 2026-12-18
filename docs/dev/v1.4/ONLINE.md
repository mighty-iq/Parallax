# Parallax Online: scope and contract (1.4, part A)

Written 2026-12-17 by the lead on the owner's go for 1.4 (DECISIONS 17 Dec). Builders work against this file; a change to
an interface below is settled by the lead and appended here (section "Changes"), never assumed.

## What it is
An opt-in online layer next to the offline app. Signed out, Parallax works exactly as 1.3 (offline, everything on the
device). Signed in with Discord, a player gets:
- **A profile:** a nickname they choose, plus the stats they choose to show (levels by ability with ranges, achievements,
  Atlas tiles, weeks at goal, Daily days, Climb best). Never Spatial Check results (rule 10).
- **Boards** for the Daily (per date key) and the weekly Climb (per week key): everyone plays the same items there.
  Shown as the top 3 plus the player's own neighbourhood (two above, two below) and the total count; equal scores share a
  rank (no speed tie-break: speed cannot be verified). Plus a "most improved" board (from profile snapshots) and a
  community goal for the week (metres climbed together, Daily plays). Design reasons: docs/research/v1.2/G1-game-layer.md
  "Leaderboards and social comparison" (absolute boards lowered motivation for the bottom third; boards work like a hard
  goal for those who opt in; competition works best beside cooperation).
- **Challenges:** an online challenge wraps the existing seeded challenge (js/ui/share.js PXC codes): a link
  `#/c/<id>` that anyone signed in can play; both results show side by side.
- **Reports** on nicknames and results, hidden by an admin.

## Stack (DECISIONS 17 Dec)
- Cloudflare Worker (ES modules, plain JavaScript, no framework, MIT) with a D1 database named `parallax`, on the free
  plan, at `https://parallax.<account-subdomain>.workers.dev`. The Worker name is `parallax`; the owner creates it once in
  the dashboard (a token that may only edit Workers cannot create one).
- Sign-in with Discord OAuth2, scope `identify` only.
- Deployed by GitHub Actions with repository secrets the owner adds: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
  `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`. The container cannot reach Cloudflare; GitHub's runners can.
- Free-plan limits that shape the design: 100,000 requests a day; 10 ms of CPU per request (so no item generation in the
  Worker: re-scoring runs in GitHub Actions with the app's own engine); D1 free daily read/write row limits.

## Privacy (binding; CLAUDE.md rule 13 and the standing rules)
- Stored: a random player id; `uid` = HMAC-SHA256(secret `ID_HASH_KEY`, Discord user id) (the raw Discord id, name,
  avatar and email are never stored; the Discord access token is used once and dropped); the nickname; settings; posted
  results; opted-in stat snapshots; challenge entries; reports; SHA-256 hashes of session tokens; opted-in data donations.
- Not stored by Parallax: IP addresses, user agents, languages, time zones (no request logging to D1; Worker logs off or
  minimal).
- Every player can export everything stored about them (`GET /v1/me/export`) and delete it all (`DELETE /v1/me`) from the
  app. Inactive accounts (no sign-in for 24 months) are deleted by the verify job.
- A privacy notice (docs/privacy.md, also shown in the app) says the above in plain words, names Cloudflare as the host,
  says Discord's own minimum age applies, and gives the repository's issues page as the contact. Not legal advice.
- The public address uses a neutral subdomain; nothing in the repository names the owner (the privacy check runs as
  always). Secrets live only in GitHub secrets and Worker secrets, never in files, logs or chat.

## Server (owner: builder ON-server)
Files: `server/src/*.js`, `server/migrations/*.sql`, `server/wrangler.template.toml`, `tools/deploy-server.mjs`,
`tools/online-verify.mjs`, `.github/workflows/server.yml`, `tests/node/online-*.test.mjs` (pure logic, no wrangler),
`tests/online/` (local integration with `wrangler dev`), `docs/privacy.md` (draft; the lead edits the wording).

All JSON; `Authorization: Bearer <token>` for signed-in calls; errors `{ error: '<code>', message }` with 4xx/5xx.
CORS: `https://mighty-iq.github.io` always; `http://127.0.0.1:*` and `http://localhost:*` only when the Worker runs with
`DEV=1` (local tests). Request bodies ≤ 64 KB (donations ≤ 1 MB). Prepared statements only.

Endpoints (prefix `/v1`):
- `GET /health` → `{ ok, version }`.
- `GET /auth/discord/start?ret=<path>&nh=<64 hex>` → 302 to Discord (since the review round of 18 Dec: a signed state,
  the app's path on the live origin only, and the SHA-256 of a nonce the app keeps; see Changes, 2026-12-18).
- `GET /auth/discord/callback?code&state` → exchange, `/users/@me`, upsert player by `uid`, one-time login code (2 min),
  302 to `return#/online?login=<code>`.
- `POST /auth/exchange { code }` → `{ token, player }` (token 32 random bytes; stored hashed; 180 days, rolling).
- `POST /auth/logout`. Dev only (`DEV_LOGIN=1`, refused by the deploy script): `POST /auth/dev { name }`.
- `GET /me`, `PATCH /me { nickname?, publicProfile?, postResults?, donate? }`, `DELETE /me`, `GET /me/export`.
  Nickname: 3–20 characters, letters, digits, space, `_ - .`; unique ignoring case; a small reserved list (admin,
  moderator, parallax, chimera, discord, owner and the like). New players have no nickname until they pick one; nothing
  is posted before.
- `POST /results { kind: 'daily'|'climb', key, score, detail, appVersion }` → `{ rank, of, board }`. Daily: the first
  scored attempt of a key only (replays are practice, as in the app); key within one day of the server's UTC date
  (local day keys). Climb: keeps the week's best (height, then fewer misses). `detail` carries what re-scoring needs
  (epoch, per-item answers, the Climb's attempt letter, rungs, misses and the device capability input of
  `climb.item`), validated for shape and size.
- `GET /boards/daily/:key`, `GET /boards/climb/:week` → `{ key, total, top: [...], near: [...], me }` (`near` and `me`
  when signed in); entries `{ rank, id, nickname, score, extra }`; hidden and flagged entries left out.
- `GET /boards/improved` → the largest rise of a player's mean ability level over 28 days (needs two snapshots at least 7
  days apart; public profiles only). Provisional rule; the lead may change it after research.
- `GET /community/:week` → `{ climbMetres, dailyPlays, players, goal }`.
- `POST /me/snapshot { data }` (whitelisted fields, one per day, only while the profile is public);
  `GET /players/:id` → nickname and, for public profiles, the latest snapshot, recent Daily results and the Climb best.
- `POST /challenges { spec }` → `{ id, url }` (spec = the PXC challenge fields; 14 days); `GET /challenges/:id`;
  `POST /challenges/:id/results { score, detail }`.
- `POST /reports { kind: 'player'|'result', id, reason }` (10 a day); admin only: `GET /admin/reports`,
  `POST /admin/hide { kind, id, hidden }`. The admin flag is set in D1 by a workflow run, never by an endpoint.
- `POST /me/donate { data }` (the community export, opt-in, one a week; phase 2 of part A).
- Limits per player and day: 30 result posts, 1 snapshot, 20 challenges, 10 reports.

Deploy (`tools/deploy-server.mjs`, run by `.github/workflows/server.yml` on pushes to `build` or `main` that touch
`server/**` or the deploy script, and only when the secrets exist; otherwise the job prints a note and passes):
find or create the D1 database, write the generated wrangler config (git-ignored), apply migrations, set
`DISCORD_CLIENT_SECRET` and (only if missing) a fresh random `ID_HASH_KEY`, deploy, then print the Worker URL and
`/v1/health`. It refuses a config with `DEV` or `DEV_LOGIN` set.

Verify (`tools/online-verify.mjs`): reads results with status `new`, regenerates the Daily or Climb items with the app's
own engine (Node loads the classic scripts as the tests do), re-scores, and marks `ok` or `flagged`; deletes accounts
inactive for 24 months. Tested in Node on fixtures; scheduled on `main` at release (scheduled workflows run only there).

## App (owner: builder ON-app, after the server's local integration passes)
Files: `js/core/net.js` (fetch with timeouts, JSON, offline detection), `js/ui/online.js`, `css/online.css`, index.html
entries (PENDING blocks + tools/sync-index.py), hook registrations (js/ui/hooks.js points: `summary:panels`,
`today:slots`, `settings:sections`, `exercise:lines`), small call sites in the Daily and Climb result screens, and
`tests/e2e/online.py` against the local Worker.
- Online works only on `https://mighty-iq.github.io` (and the installed app), plus test origins behind a test switch.
  From a file, the single-file build or a sandboxed preview it shows one line with the website's address instead.
- No network work during a stimulus or a training block (rule 7): calls happen on menus, result screens and sheets
  only. A failed call never blocks play; unsent results wait in a small queue and go out later while their key is valid.
- The session token is a private record field: never in backups, the community export or the playtest report.
- **Inviting players to sign up (the owner asked for it):** a Home card once ("See how you rank on today's Daily and
  challenge friends: sign in with Discord", with Sign in, Later and Don't ask again); on the Daily and Climb results a
  board preview anyone can read ("34 played today; your 6 of 8 would share 12th") with "Sign in to post it"; a line at
  personal bests; the Settings section; the guide and the Discord post. At most one invite per screen (a Chimera invite
  on the same screen wins), never inside a training block, and Don't ask again kept in the small record field `onlineAsk` (since 18 Dec; the setting `onlineOffers` is gone).
- Screens: Settings "Parallax Online" (sign in or signed in as X; nickname; public profile; post my results; share my
  training data; privacy notice; export my data; delete my online account; sign out); a Boards screen (Daily, Climb,
  Most improved, the community goal); profiles (tap a name); challenge links (`#/c/<id>`); Report on profiles.
- Sign-in flow: Sign in → the Worker's start URL with `return` = the app's address → back with `#/online?login=` →
  exchange → nickname sheet (required before anything is posted).

## Tests and acceptance
- Node: validation, nickname rules, ranking with shared ranks, neighbourhood windows, HMAC, token hashing, verify
  re-scoring on fixtures (Daily and Climb), limits.
- Local integration (`wrangler dev --local`, dev login): sign in, pick a nickname, post Daily and Climb results, read
  boards as signed in and signed out, challenge round trip, report and hide, export, delete (everything gone).
- Browser (ON-app): the flows above against the local Worker at phone and desktop sizes; the app unchanged when signed
  out (long runs); no request during stimuli (test hooks fetch); file, single file and srcdoc show the website line.
- Live (after the owner's setup): the deploy job passes, `/v1/health` answers, the owner signs in on his phone.

## Changes
(none yet)
- 2026-12-17 (lead, answering docs/dev/v1.4/requests.md ON-server items 1–13): items 1–4 are the contract for the app
  (the `detail` shapes, `rid` and `scores` on boards, the `me` shapes, `POST /results` → 201 `{ id, rank, of, board }`,
  the error codes, the sign-in return `#/online?login=` / `#/online?error=`). Item 5 confirmed: inactivity counts from the
  last signed-in call (730 days); "post my results" off hides the player's entries at once; a private profile deletes
  its snapshots; nicknames are ASCII letters, digits, space and `_ - .` in 1.4 (fewer look-alike names; revisit if
  players ask); a Climb run with more than 3 skipped rungs is flagged for a look (skips come only from display
  failures); the community goal as built. Item 9: no rate-limiting binding (it would need request addresses); instead
  the Worker caches signed-out board and community answers at the edge for 60 seconds. Item 12: a result dealt under an
  older Daily epoch is marked `old-version` (off the board, not counted as flagged), and the app asks the player to
  reload for the update. Item 13: the app sends donations of at most 512 KB; the server keeps its 1 MB cap. Until the
  release both branches deploy; at the release only `main` will (DECISIONS then).
- 2026-12-18 (ON-server-2, the review round of docs/dev/reviews/RV-online-1.4.md; contract items marked for the app):
  - **Sign-in (H1, L1, L11; app):** `GET /v1/auth/discord/start?ret=<path>&nh=<64 lower-case hex>` replaces `return=`
    (ignored now). `nh` = SHA-256 hex of the app's nonce (32 random bytes as 64 lower-case hex); missing or malformed:
    400 page. `ret` must be the app's own path or one below it (`/Parallax/…` on the live origin; plain path characters,
    no `.`/`..` segments, no `//`, no query); missing: the app's own path; else 400 page. The OAuth state is signed by the
    Worker (HMAC with ID_HASH_KEY, 10 minutes) and never stored, so a start writes nothing. No `prompt=none`: Discord's
    consent screen shows on every sign-in. The callback copies nh beside the one-time login code; `POST /auth/exchange
    { code, nonce }` takes the code once (whatever follows) and only when SHA-256(nonce) = nh, else 400 `device`. New
    return `#/online?error=server` (the key check failed). The Discord access token is revoked after the one users call.
  - **The key (H2):** table `meta`, row `key-check` = HMAC-SHA256(ID_HASH_KEY, 'parallax:key-check'), written by the
    deploy that makes the key (or by the first health check of a database without one); `/v1/health` answers 503
    `{ ok: false, error: 'key' }` and the callback refuses sign-ins when the Worker's key does not match. The deploy
    stops before any secret is set when `wrangler secret list` fails or cannot be read, makes ID_HASH_KEY only when it is
    missing AND the players table is empty (the first deploy), never replaces it, and refuses DEV/DEV_LOGIN secrets first.
  - **Reads (M1):** migration 0002 adds `hist` (a board's count per score and misses), `tally` (a player's totals per
    week: metres, runs, Daily plays, and the points and count of Dailies found ok) and `weeks` (a week's sums), kept in
    step in the same transaction as every change (post, hide, switch, deletion, verify job) and rebuilt for last week and
    this week every sixth hour by the verify job. A board's public part (total, scores, top) comes from D1's 60-second
    copy (`cache` row `board:<kind>:<key>`, dropped on change) whoever asks; a signed-in player's own part (`near`, `me`)
    is read by keyset queries. Most improved is the copy the verify job writes each run (the Worker computes it only when
    that copy is missing, of another week or over 12 hours old) minus players who left the boards since. The edge cache
    (cache.js) now serves most improved and the community goal whatever the Authorization header, and a board to any
    caller answered signed out (a token that maps to no session included); a post or a hide drops that board's edge copy
    in its data centre. Measured locally with 300 players: every public read at most 77 rows (bound 100), a post 92.
  - **Limits (M1, L2; app):** PATCH /me at most 40 a day; a nickname may change once a day after the first pick (429
    `limit` with `limit: 1`; a refused rename is not counted). Nicknames are unique on a folded form: case, 0/o, 1/l/i,
    5/s ("M1RA" is taken when "Mira" exists: 409 `nickname-taken`).
  - **Challenges (M2, M5, L9; app):** a challenge page lists visible results only (not flagged, old-version or hidden,
    not from a player with posting off); `me` is the caller's own result whatever its state: `{ rank, id, rid, nickname,
    score, extra, checked, shown: true }` when listed, else `{ rank: null, …, shown: false, status }` with the board
    statuses. POST /challenges/:id/results answers 403 `posting-off` when "Post my results" is off, and returns the page's
    view with `id` = the result's id and `challenge` = the challenge's id. The verify job decodes the code as
    js/ui/share.js does and scores the items the code deals (the stored exId and params play no part); a code of another
    exercise version is `old-version`; a code that does not decode, or whose seed or item count differ from the spec, is
    flagged.
  - **The Climb (M3):** `cannot` must be [] or exactly the week's pool exercises whose view needs WebGL (rotate, slice,
    views in every epoch so far; read from js/ex/<id>/view.js `needs: 'webgl'`), else flagged; skipped rungs as before
    (only where the replay passes them; more than 3 flagged).
  - **Most improved (M4; app):** from verified Dailies only: the mean points of a player's Dailies found ok in the last
    two weeks (by Mondays: this week and last) minus the mean in the two weeks before, at least 3 in each half; players
    on the boards (posting on, not hidden), public profile no longer needed; snapshots play no part. Answer `{ rule:
    'daily-points-2w', unit: 'points', week, since, windowDays: 28, minPlays: 3, total, top: [{ rank, id, nickname,
    rise, before, after, plays }], at }`. Provisional, as before; the lead may change the rule.
  - **Profiles (M4; app):** `snapshot: { day, data, selfReported: true }`; snapshots are refused (400 `snapshot-<field>`)
    past what the app can produce: ability levels and ranges up to the top of the exercises that train the ability, elite
    levels included (the Worker variable BOUNDS from the engine: Vz 148, SR 140, others 100 in 1.4), Atlas tiles up to the
    Atlas's cells, Daily days and weeks at the goal up to the calendar since Daily #1 and, from the profile's first kept
    snapshot on, growing at most a day a day and a week a week (+1 and +2 of room); an ability no exercise trains and an
    achievement id the app never awards are dropped. The lead's "counts bounded by days since sign-up" is read as this
    growth bound: history before the first snapshot is the player's own report (it can predate the account). The
    profile's Dailies carry `checked`; `climbBest` is `{ rid, week, height, misses, checked }`.
  - **Boards (L8; app):** entries carry `checked` (re-scored ok); the verify job runs every hour (cron at :23).
  - **Admin (L3, L10):** the workflow input is `player` (a nickname or a player id): found once, logged by id, account day
    and the start of its uid (no nickname), set by uid. GET /admin/reports?page=n: 50 groups a page, `{ reports, page,
    next }`.
  - **Export (L12):** `reportsMade` in full (with `target_pid`), `weekTotals` (the tally rows), reports about the player
    still a count; the `about` text says so.
  - **Verify log (L6):** counts by status and reason word only, never an id.
- 2026-12-18 (ON-server-2, the re-check of docs/dev/reviews/RV-online-1.4.md: M3 and L3 finished, N1, N2; 13:27 UTC):
  - **The Climb (M3):** the verify job accepts a skipped rung as posted only where the app's engine skips it on every
    device: the rung's item is a fallback (built by the exercise's last resort) or cannot be built. Any other skip (an
    item voided twice by stutters, a lost 3D view or a drawing error) cannot be shown by anything the app posts, so it
    counts as a miss on the board: the result stays `ok`, its `score` and `misses` (and `extra.misses`) are rewritten
    as if each such skip had been a miss, the run ending where those misses pass the spare (three skips at rungs 5, 10
    and 15 of a perfect run: 17/0 posted, 8/2 kept), and its `reason` says what was posted and what counts. The posted
    detail is kept as sent. The app needs to send nothing more; more than 3 skips is still flagged.
  - **Profiles (N2; app):** POST /me/snapshot never refuses a count over its bound: it stores the count at the bound and
    answers 201 `{ day, data, clamped }`, `clamped` = [{ field, sent, shown, why }] ([] when nothing was clamped;
    `data` is what the profile shows). `why` is `growth` (faster than the profile's first kept snapshot allows: it
    catches up as days pass) or `limit` (past the most the app can produce: Atlas cells, Climb rungs, days since Daily
    #1, weeks since the first goal week). The growth bound is now two days a day and two weeks a week (+1 and +2 of
    room) from the first kept snapshot, so a jump from an imported backup or a merge of two devices catches up a day a
    day while the player keeps playing (a first snapshot of 10 Daily days, 15 more merged the next day: shown in full
    after 14 days). 400 stays for a count that is not a whole number from 0 up and for a level past its ability's top.
  - **Deleting an account (N1):** the stored most-improved copy drops the player in the same transaction (their row
    leaves `top`, `total` one less; reads rank the rest again), and DELETE /me waits until this data centre's edge copies
    of most improved, this and last week's community goal and the player's boards of the last eight days are dropped.
  - **Admin (L3):** the admin step runs `node tools/deploy-server.mjs --admin-event`: the script reads `inputs.player`
    and `inputs.task` from the event file (GITHUB_EVENT_PATH) and masks the name, as typed and folded, before it prints
    anything; no step's env or command line holds the input.
