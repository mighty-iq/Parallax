# Parallax 1.4: plan

The owner gave the go for 1.4 on 2026-12-17 with the online layer inside it (DECISIONS 17 Dec). Candidate themes and
the backlog: docs/dev/PLAN-v1.4.md. Builders: one owner per file, progress notes in docs/dev/progress/, requests in
docs/dev/v1.4/requests.md. At most four agents at once.

## Parts, in order
**A. Parallax Online** (docs/dev/v1.4/ONLINE.md). Opt-in profiles, Daily and Climb boards, most improved, a community
goal, online challenges, reports, a privacy notice with export and delete, invitations to sign up, a verify job, and
(phase 2) opt-in data donation for refitting the hand-set difficulty steps.
- A1 server (builder ON-server): Worker, D1 schema, auth, endpoints, deploy workflow, verify script, local integration.
- A2 app (builder ON-app, after A1's local integration passes): net layer, screens, invitations, tests.
- A3 live: the owner's setup (below), first deploy, his sign-in on a phone.
- Acceptance: ONLINE.md "Tests and acceptance".

**B. Elite levels** (after research R-items). An opt-in switch per exercise (Library page, beside Your Train mix) that
continues the ladder past level 100 with harder settings; the app offers it when a player's range reaches the top.
Levels 1–100 keep their meaning; the Daily, the Climb and the Spatial Check never deal elite items. First Rotate, Spin
and Form, then the exercises where simulated strong players reach the top.
- Acceptance: simulations keep targeting at the top band; validators and shortcut solvers on every elite cell (rule 5);
  a fresh player reaches elite Rotate and plays it correctly.

**C. Variety** (after B). Rotate: new figure kinds as forms with their own Watch and Try (bent tubes, ball-and-stick
figures, compact blocks) and a "turn it the same way" question; Form: new solids, the reverse question, marks on hidden
faces. Each switchable in Your Train mix and dealt as a share of Train items.
- Acceptance: 10,000 seeds per form with chirality and symmetry checks; shortcut solvers; the two-minute start for
  each new form (fresh players).

**D. Polish and texts.** The small items in docs/dev/PLAN-v1.4.md; the guide (online, elite, variety, privacy),
README, CHANGELOG, Discord post (with the invitation to sign up), figures and PDF.

**Release round** as for 1.3: suites, long runs, privacy, fresh players, VERIFY-v1.4, checklist page, the owner's yes.
At release: the verify job's schedule on `main`, the deploy job's branch rule (DECISIONS).

## Research (phase 1, parallel with A)
- R-items: rotation variety and transfer, the features that make rotation items hard at the top, Form difficulty beyond
  the DAT format, and how optional harder modes affect motivation → docs/research/v1.4/R-items.md. Feeds B and C.
- The online layer's design rests on the 1.2 game-layer notes (docs/research/v1.2/G1-game-layer.md); the privacy notice
  on the standing rules.

## The owner's setup (only he can do it; the steps he got on 17 Dec)
1. Cloudflare: a free account; Workers & Pages → create a Worker from the Hello World start named `parallax` (a neutral
   account subdomain); note the Worker's address; copy the Account ID; create an API token from the "Edit Cloudflare
   Workers" template with one more permission, Account · D1 · Edit.
2. Discord: a new application named Parallax in the Developer Portal; OAuth2 → copy the Client ID, reset and copy the
   Client Secret, add the redirect `https://parallax.<subdomain>.workers.dev/v1/auth/discord/callback`.
3. GitHub: four repository secrets (CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, DISCORD_CLIENT_ID,
   DISCORD_CLIENT_SECRET).
4. He says done (with the Worker's address, which is public); the lead pushes and the deploy job runs.
