# ON-server: progress (Parallax 1.4, part A1: the online server)

Scope and contract: docs/dev/v1.4/ONLINE.md ("Server"). Requests to the lead: docs/dev/v1.4/requests.md.
Times are UTC.

## Log
- 2026-12-17 22:05 UTC: started. Read ONLINE.md, PLAN.md, DECISIONS 17 Dec, CLAUDE.md, daily.js, climb.js,
  registry.js (generate/validate/score), modes.js makeStep, play.js (items are `def.generate(PX.rng(seed), params)`,
  right = `def.score(item, response).correct`), tests/node/run.mjs. Installed wrangler 4.176.0 (exact) as a
  devDependency (licence MIT OR Apache-2.0).

- 2026-12-17 22:23 UTC: DONE server/src (index, http, config, crypto, validate, rank, limits, db, auth, me,
  results, social), server/migrations/0001_init.sql, server/wrangler.template.toml, server/package.json
  ("type": "module", so Node loads the Worker's files without a warning); Node tests online-validate, -rank,
  -crypto, -handlers, -social (the Worker's handlers end to end over node:sqlite, tests/node/online-lib.mjs),
  -verify; tools/online-verify.mjs. All online Node tests pass (601 checks with the load and shard checks).
  NEXT: tests/online/ (wrangler dev --local + a Discord mock), deploy script + workflow, docs/privacy.md.

- 2026-12-17 22:32 UTC: LOCAL INTEGRATION PASSES: `node tests/online/run.mjs` (wrangler 4.176.0 `dev` in local
  mode, a local D1, the Discord mock) 49 of 49 checks in about 18 s: sign-in through the real OAuth redirects, the
  stored rows hold no Discord id, name or token, nicknames, Daily and Climb results of simulated players (one
  tampered), boards signed in and out, a challenge round trip, a report, the admin flag set by
  `tools/deploy-server.mjs --admin`, a hide, the daily limits, the verify job against the local D1 (the tampered
  result flagged and gone from the board), export, delete (every table checked), logout. The app builder can start
  from it. Also DONE: tools/deploy-server.mjs, .github/workflows/server.yml, /me/donate (one a week) with tests,
  docs/privacy.md (draft), docs/dev/v1.4/requests.md (contract details for the app and questions for the lead).

- 2026-12-17 22:38 UTC: hardening after the integration: the admin's report list in one joined query (a free-plan
  Worker may make 50 D1 calls per request; the tests now hold every request under 20, the most is 8); the verify
  job and `--admin` never create a database (only the deploy does); the dev login needs DEV=1 as well as
  DEV_LOGIN=1; donations stored as sent (one JSON.parse, no stringify: about 6 ms of CPU for 1 MB); an ended
  challenge still shows its results (`open: false`), new results get 410; tests/node/online-deploy.test.mjs (the
  template, the output filter, runs without secrets, the workflow). Email-like test strings are built at run time
  (the lead's note). Node: 7 online test files, 597 checks with the load check; integration 49/49 again.
  STATUS: part A1 done; waiting for the lead (requests.md items 5, 7, 9, 12).

- 2026-12-17 22:48 UTC: the lead's follow-ups (ONLINE.md "Changes" 2026-12-17). Item 9: server/src/cache.js, signed-out
  board and community reads through the Cache API for 60 s (key = origin + path; any Authorization header bypasses;
  200 only; stored without CORS; caller's copy no-store with X-Parallax-Cache), tests/node/online-cache.test.mjs, one
  line in docs/privacy.md. Item 12: server/src/epochs.js; the Worker's DAILY_EPOCHS (written by the deploy from the
  engine; server.yml also deploys when js/engine/daily.js changes); `POST /results` → 409 `old-version` for a Daily
  dealt under an older epoch; status `old-version` (off boards, profiles, the community goal; `me.status`); the verify
  job marks older-epoch Dailies, and replay failures from older app versions, old-version. requests.md items 14–17.
  Node: 8 online test files, 657 checks with the load check. Integration: 55/55 (the cache hit seen in local mode).

## How to run
- Node tests (no packages, no wrangler; part of `npm test` and CI): `node tests/node/run.mjs online-`.
- Local integration (needs `npm install` for the pinned wrangler): `node tests/online/run.mjs` (`--keep` keeps the
  temporary folder with the local D1 and wrangler.log). Nothing is written into the repository.
- Verify job on fixtures: `node tools/online-verify.mjs --make-fixtures DIR` then `--fixtures DIR`.
- The tooling worked in this container: `wrangler dev` (local) starts in about 2 s; its attempts to reach Cloudflare
  for update checks are refused by the proxy and harmless.

## Decisions (mine, for the lead to confirm or change)
- Boards read an `entries` table (one row per player and board: the best visible result), rebuilt for that player
  whenever a result, a switch (post my results), a hide or the verify job changes something. Board reads are then
  simple indexed queries; ranks come from a histogram of the board (score, misses, count) computed in JS, so
  shared ranks and the neighbourhood are pure, tested code (server/src/rank.js).
- Board responses add `scores` (the histogram: no names) so the app can say what an unposted score would rank,
  and `rid` (the result id) beside `id` (the player id) in each entry, for reports.
- Climb ranking: height, then fewer misses. A finished run below the top always has two misses (one spare), so
  misses only separate Summits (20) and runs that reached the top through a skipped rung.
- Challenge results live in `results` with kind 'challenge' and key = the challenge id (reports, hides, export
  and delete work the same); they need no board entry. They count against the 30 result posts a day.
- "Post my results" off removes the player's entries from every board at once (and on brings them back);
  posting is then refused (403 posting-off). Challenge results are not blocked by it.
- Nicknames: ASCII letters only (no look-alike letters from other scripts); reserved words checked on a
  "skeleton" (lower case, digit stand-ins read as letters, separators dropped): exact for short words (mod, root,
  owner, ...), contained for brand words (admin, moderator, parallax, chimera, discord, anthropic, official).
- A private profile keeps no snapshots: switching it off deletes them. Switching donations off deletes the kept
  donation. Donations drop `device` and `nickname` before storage; one is kept per player (replaced).
- Inactivity = no signed-in activity (any authenticated call, written at most once a day) for 730 days.
- Admin flag: set by `node tools/deploy-server.mjs --admin <nickname>` from a workflow run (never an endpoint).
- The verify job also flags a Climb run with more than 3 skipped rungs (MAX_SKIPS), and runs that cannot be
  replayed. Challenge results made with another exercise version are marked ok with a note "unchecked".
- Old data: limit counters older than two days, expired logins and sessions, challenges closed for 30 days and
  challenge results older than 44 days are removed by the verify job.
- uid = HMAC-SHA256(ID_HASH_KEY, 'discord:' + id): the prefix keeps dev logins ('dev:' + name) in their own space.
- The verify job and the admin step write SQL through `wrangler d1 execute --command`, which binds no values: they
  render the Worker's own statements (server/src/db.js) with values written in, and only ids, keys and nicknames
  that pass the server's own patterns, quotes doubled. The Worker itself uses prepared statements only.
- Sign-in failures a browser opens directly (expired state, a return address off the app) answer a short HTML page
  rather than JSON; every other answer is JSON.

## Plan (in order; all done)
1. server/src: pure modules first (validate, rank, crypto, limits), then db, auth, handlers, index.
2. server/migrations/0001_init.sql, server/wrangler.template.toml.
3. tests/node/online-*.test.mjs (pure logic, then handlers over node:sqlite).
4. tools/online-verify.mjs + fixtures by simulated players + tests.
5. tests/online/ local integration (wrangler dev --local, DEV=1, DEV_LOGIN=1, a mock of Discord).
6. tools/deploy-server.mjs + .github/workflows/server.yml.
7. docs/privacy.md draft. 8. /me/donate.
