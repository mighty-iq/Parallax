# ON-server: progress (Parallax 1.4, part A1: the online server)

Scope and contract: docs/dev/v1.4/ONLINE.md ("Server"). Requests to the lead: docs/dev/v1.4/requests.md.
Times are UTC.

## Log
- 2026-12-17 22:05 UTC: started. Read ONLINE.md, PLAN.md, DECISIONS 17 Dec, CLAUDE.md, daily.js, climb.js,
  registry.js (generate/validate/score), modes.js makeStep, play.js (items are `def.generate(PX.rng(seed), params)`,
  right = `def.score(item, response).correct`), tests/node/run.mjs. Installed wrangler 4.176.0 (exact) as a
  devDependency (licence MIT OR Apache-2.0).

## Plan (in order)
1. server/src: pure modules first (validate, rank, crypto, limits), then db, auth, handlers, index.
2. server/migrations/0001_init.sql, server/wrangler.template.toml.
3. tests/node/online-*.test.mjs (pure logic).
4. tools/online-verify.mjs + fixtures by simulated players + tests.
5. tests/online/ local integration (wrangler dev --local, DEV=1, DEV_LOGIN=1, a mock of Discord).
6. tools/deploy-server.mjs + .github/workflows/server.yml.
7. docs/privacy.md draft. 8. /me/donate if time allows.
