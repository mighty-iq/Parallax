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
- `GET /auth/discord/start?return=<url>` → 302 to Discord (state stored 10 min; `return` must be on an allowed origin).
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
  on the same screen wins), never inside a training block, and a setting `onlineOffers` that Don't ask again turns off.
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
