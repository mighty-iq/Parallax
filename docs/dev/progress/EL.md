# EL: elite levels (1.4 part B) — progress

Scope: docs/dev/v1.4/ELITE.md; design: docs/research/v1.4/R-items.md §9.0–9.2, §9.6, §9.7.

## Log (UTC)
- 2026-12-17 22:43: started. Baseline before any change: `node tests/node/run.mjs rotate spin daily game mix plateau dims
  engine core layers-spin` → 2,414 checks, 15 files, all pass.
- 2026-12-17 (evening, before the server stop): committed 0762318 (engine: js/engine/elite.js, estimator, select,
  plateau, game.js Reach clamp), 5bc8314 (Rotate and Spin elite builders and validators, tips, views, Elite tag),
  a05df63 (screens: page switch, summary offer, "100 + n" displays, plateau ceiling card, one to three picks on five
  options). The same 15 files after the changes: all pass (dims-scoped needed the hook at order 88, not 95; the Rotate and
  Spin tip tests now accept triggers on the `elite` setting). The lead pushed the three commits.
- First elite item run: 3 shortcut cells over chance + 10 points, all Rotate pick-4 "picture moved" (the copies'
  pictures stay nearer the reference's at oblique 160–180°: 28.4 % against a bound of 26.7 %). The same cue reads 26–27 %
  on ordinary oblique 160–180° pick items (left as they are: no ordinary item may change). Fix for elite only: a
  role-blind balance rule (PIC_BAL 0.6 cube units); tried 0.4 (p95 22.6 ms, a fallback) and 0.5 (a fallback at e4).
- 2026-12-18 08:03 (resumed after the session server stopped ~8.5 h): `elite-items` → 103 checks pass (146 s); worst
  cells now within chance + 10 (Rotate 22.8 % vs 16.7 % at the most; Spin 20.6 % vs 16.7 %). Committed ec581ee (Rotate
  balance + tests/node/elite-items.test.mjs). NEXT: tests/node/elite.test.mjs (engine, dealing, simulation), run.mjs
  weights, tests/e2e/elite.py, DECISIONS, requests.md.
- 2026-12-18 08:35: tests/node/elite.test.mjs 108/0 (029d0b0; rec.elite moved to E.field/E.pooled like the other engine
  fields, engine.test's field list updated). Simulation: switch on, late blocks end at 113.8 (Rotate) and 108.0 (Spin),
  elite target items right 78.3 % vs target 78.8 % and 78.1 % vs 78.1 %; off, the same players get 94.5 % / 93.0 % of
  top items right against 85 % (the ceiling). Shard weight 150 s for elite-items: CI's four shards then expect 922 s
  and shards.test fails its 15-minute check (884 s before); .github/workflows is not mine: requests.md item 18.
- tests/e2e/elite.py 124/0 (page switch, displays, offer, plateau card, items at 360 × 640, 390 × 844, 1366 × 768).
  Fixes it found: the switch's status line was lost in the page's redraw (now carried over); the five-option items said
  "pick the two turned copies" (new kind 'pick:5' with its own goal 'pick5'). Adaptive Free play needs `run: '1'`.
  Screenshots looked at: 16-cube samediff clear at 360 × 640; five-option tiles 105–115 px on phones, figures small but
  readable (owner's phone check). DECISIONS appended; requests.md items 18–25.
- 2026-12-18 08:51: regression `node tests/node/run.mjs rotate spin daily game mix plateau dims engine core layers-spin
  pooled record4 events bets formats wave3 firstband measure trend practise section rebase merge shortcut-levels elite
  shards`: 4,211 checks, 1 failure (shards: the CI budget, item 18). tests/e2e/elite.py 127/0 (adds the continuous
  flow: offer → Switch on → the next Train session deals an elite item, logged with an elite code). harness_spin 82/0;
  harness_rotate 90/1 (index.html's online scripts missing in the harness: item 26); fit.py rotate+spin at 360 × 640 and
  390 × 844: one ordinary Spin item 4 px over, the same before elite (item 27). DONE apart from the lead's items.

## Design (decided before coding; reasons in DECISIONS)
- **Ladder.** Each elite level adds one setting on top of the hardest ordinary settings and keeps the ones below it
  (R-items §9.0 rule 5). Rotate: e1 double-oblique turns (+0.40), e2 14 cubes (+0.25), e3 16 cubes, a fifth arm
  allowed (+0.25), e4 equal end arms (+0.30), e5 pick the copies among five (+0.50, the pick form only). Spin (S+0 is
  the offer naming Speed mode): e1 10 cells (+0.35), e2 11 cells (+0.35), e3 pick the copies among five (+0.50).
  Elite items keep the angle free (variety) and start from the top levels of the other dims (Rotate axis oblique and
  12 cubes; Spin 9 cells), so b = b(top settings at that angle) + the steps up to e. Only combinations above the
  ordinary maximum are elite candidates: every elite item sits past level 100.
- **No version bump.** Elite settings live outside `dims`: `extraParams: ['elite']`, a custom `difficulty` and `chance`
  that equal today's for every ordinary combination (no `elite` key: identical floats), and elite rows log the code
  `baseCode + count(def) × e` (beyond the ordinary codes, so every existing reader skips them as it skips another
  version's rows; E.elite.decode reads them back). The ordinary pool, ranges, levels 1–100, the Daily, the Climb and the
  Check never see elite params.
- **Dealing.** A pick hook (order 88, before Your Train mix's forms and dims.scoped) adds the elite candidates to the pool in Train and in
  Free play's adaptive items when the switch is on and the rating's level is ≥ 95; warm-up, easy, closing and fluency
  items stay ordinary, and a target item stays ordinary with probability 0.3, so about one item in three at the top is an
  ordinary top-band item (R-items §9.0 rule 4). Never Path, Speed, Threshold, the Daily, the Climb, the Check, Section.
- **Levels.** One rating. With the switch on, levels past 100 read "100 + n" on the same logit scale
  (est.level(..., { elite: true }), est.shown reads the switch); with it off, nothing changes (clamped at 100).
- 2026-12-18 09:09: the lead's follow-up to requests item 5 (now 21): the trial CSV (js/core/store.js paramsText, js/ui/log.js
  paramsCsv) and the Log's Settings cell (log.js setText) name elite rows' settings: the dims at the values the item
  showed (def.elite.show), the elite settings that are no dim, then elite=<level> in the CSV and "Elite <level>: …" in
  the Log; ordinary rows unchanged. Tests: elite.test 110/0 (the CSV rows), elite.py 129/0 (the CSV and the Log).

## Fix round 2 (the lead's message after RV-items-1.4, RV-code-1.4 and the fresh player F1)
- 2026-12-18 12:10: started (the workspace was replaced at about 11:12 UTC; nothing of mine was uncommitted). Plan, in order:
  A Spin items: M3 five options role blind (no picture rule tells copies, mirrors or their number), M2 "most unlike
  pair" for elite e1/e2 and, if contained, ordinary Spin as Spin version 2 (Daily epoch 4 is RK's: CHANGED in
  tests/node/daily.test.mjs and the epoch through requests.md), L3 e1 IoU at the bound; the review's picture metric
  (mean nearest-neighbour distance between drawings) beside ours, per cell, bound chance + 10.
  B UI: (7) RV-code L3 L4 L6; (2) plain words in the offer; (3) no elite level shown before elite answers, handles
  words that name what is new; (1) the switch findable where the offer says; (6) a refused extra pick says so;
  (5) the feedback panel off the options; (4) Enlarge for an option (play.js, css/play.css). Tests for each; fit at
  360 × 640 and 390 × 844; play.py once at the end.
- 2026-12-18 13:05: A done (measured per cell with three picture measures: corners, outlines as the review reads
  likeness, and fill overlap; bound chance + 10). Elite Spin, js/ex/spin/gen.js:
  - five-option picks pose their options both ways (two or three at +angle, the rest at −angle, each within 10° of
    it, 16° past 150°), and every elite item takes, of six shapes, the one whose copy and mirror at the item's turns lie
    most nearly as far from the reference (blindCost; branch and bound, same choice). Worst five-option cue per cell
    13.0 % (chance 4 %, bound 14 %); "the lone copy is the most unlike" and "guess the number of copies" are gone
    (counts are dealt 1 : 2 : 3 evenly and no measure tells them).
  - four-option elite picks are not dealt (def.elite.skip, js/engine/elite.js): no posing and no shape choice brought
    "the two least like the reference" under 26.7 % (27–36 % in every variant tried: a copy is a pure turn of the
    reference and a mirror is not, so at small turns copies look nearer and at large turns mirrors do). Elite levels 1
    and 2 are same-or-mirror at the top angles (worst threshold cue 60.0 % at e2 angle 7 against 60), level 3 the
    five-option picks. Top level stays 129.
  - plain words: "shapes of 10 squares", "shapes of 11 squares", "five options with one to three turned copies".
  - ordinary Spin stays version 1: its four-option picks read 33–45 % on "the two most alike/unlike" per cell and
    the fix that works for elite (no four-option picks) is no fix for ordinary items; a contained version 2 needs a
    format change (requests.md).
  Tests: spin, elite.test, elite-items 538/0 (the review's picture measures added on every Spin form); elite-items now
  about 320 s under load (CI weight 230).
- 2026-12-18 13:15: B1, B2, B3, B7 done.
  - B1: the elite switch sits in the Your level panel right under the level (js/ui/library.js), on the first screen at
    390 × 844 (it was 2,900 px down, at the foot of Practise); the offer and its answers say "Rotate's page in the
    Library, under Your level", and an answer shows "Open Rotate's page".
  - B2: plain words: Spin's own labels; Rotate's and Form's through a PLAIN table in js/engine/elite.js (label(),
    names()) until their gen.js labels say the same (requests.md): "turns about axes tilted two ways", "end arms of the
    same length", "five options with one to three turned copies", "shaded marks 3 folds apart", "prisms with more
    faces, some with notches or steps", "solids made of two parts".
  - B3: rec.elite[id].n counts rated elite answers (answer hook order 40; repair: whole counts; merge: the larger);
    E.elite.shows(rec, def) = switch on and n ≥ config.elite.minAnswers (10). The level displays ask shows() instead
    of on() (js/engine/estimator.js shown, js/ui/library.js level, js/ui/home.js, js/ui/elite.js bar and shown: one
    word each), so switching on moves nothing until ten elite answers; the page line says so ("until your first 10
    elite answers are in (3 so far)"). Past 100 the settings name the elite step the level works in, the lowest
    level whose hardest item is at or above it (grows with the level), as "elite settings 1 to 2 of 5, the newest:
    14 cubes", never the free angle.
  - B7: RV-code L3 (the same summary drawn again keeps its offer, answered if it was: a WeakMap of drawn summaries),
    L4 (an answer moves the focus to the status line, tabindex −1), L6 (game.js near() counts a best past 100 as 100
    while the level is not shown past 100; the Library's best reads "elite level 100 + 12").
  Tests: elite.test 123/0; engine, game, online-social, online-validate, rotate-kinds-deal, chimera, plateau, mix,
  pooled, record4, events, hooks, online-ui, measure, trend, daily, shards pass (online-verify's one failure is in
  tools/online-verify.mjs, another agent's uncommitted work); e2e elite page + offer 59/0, form_elite page 5/0.
- 2026-12-18 13:37: B4, B5, B6 and the Watch item done (js/ui/play.js, css/play.css).
  - B6: a pick past the most an item takes (2 of 4, or 3 of 5) is refused, by key or touch, and the confirm line says
    "2 picked already: tap or press one of them again to take it back first."; Enter too early says "Pick 2 first, then
    confirm."; the line is a polite status.
  - B5: after an answer the room under the item is the strip's own height (--pl-fb-room, set in marksIntoView), so
    every option can scroll above a strip grown by a note; the "New kind of item" line's clamp gives way when the
    marks would otherwise stay covered.
  - B4: Enlarge: a button in the grid's lower right corner (in five-option grids the free sixth cell), only while an
    item waits for an answer and only where every option is a picture; Z too. The sheet (ui.modal, so it pauses the
    item) shows the reference (the live 3D view redrawn and copied in the same task, or the stem's largest picture)
    and one option, each as large as the screen allows, cut to what the options show with one scale for all of them;
    Previous, Close, Next, the arrows and the digits. Never with a time limit or a timed stimulus, in Speed or
    Threshold, or without feedback (the Check, Section practice, measurement blocks).
  - Watch: after the demo, Your turn is a new item of the demo's settings (another answer where one comes in six
    tries) in the same run (run() split into begin(), swapItem()); Watch again brings the demo's item back and plays
    it, then the same new item; the example before a Try item is unchanged (it asks for the example's answer).
  Tests: e2e elite fixes (360 × 640, 390 × 844) 42/0 and watch 7/0; fit rotate, spin, form at 360 × 640 and 390 × 844
  16/0 (with Watch, Try, Go at 360 × 640); harness_spin 82/0.
- 2026-12-18 14:19: regression after the player changes: play.py 324/4 at first (round 9 "Your turn moves nothing": Fold's and
  Painted Cubes' new item had a shorter stem than the demo's unfolded sheet), fixed by keeping the demo's room for the
  new item (round 9 28/0); variants 7/0, harness_centralpoint 349/0, harness_starter_b 74/0, harness_views 180/0 (one
  flaky reveal check under load, alone 0 failures), harness_cubes 281/0, practise 57/0, flows 72/0, check 113/0,
  rotate_kinds 148/3 (the desktop fit of the kinds' pick items fails the same at f31223e: not this round's; requests.md);
  elite.py whole 190/1, the one a desktop Spin five-option item pushed under the fold by the longer elite tip, which went
  back to its shorter words (items at 1366 × 768 25/0). DECISIONS and requests.md written (eec5745).
- 2026-12-18 15:00: the lead's note after FE's check (Enlarge's button covered part of Form's option D): the button now has a place
  of its own (the free cell of a last row that is not full, the start of the confirm row, a strip under the grid, or the
  title row in Watch and Try and where the strip would not fit, decided before the item paints); words never count as
  pictures. Checks: elite.py places (Rotate, Spin, Form at 360 × 640, 390 × 844, 640 × 360) 48/0 within fixes, watch,
  places 99/0; fit rotate, spin, form at the three sizes 24/0; form_elite 104/0 with FE's cover note made a check;
  play.py 328/0 (round 9 needed Watch and Try to use the title row: a strip pushed the header off at 390 × 844).
  Privacy check of HEAD clean.
- 2026-12-18 15:22: the lead's two items after the fresh player at the top of Spin and Form. (1) The summary gets an "Elite levels"
  panel when a session dealt elite items and the level has not gone past 100 yet (or went past it in that session):
  "Rotate: 1 elite item this session; elite answers so far: 1 of the 10 that let your level go past 100." (Free play:
  "…, which is never rated, so elite answers stay at …"); E.elite.sessionCounts(plan, def) counts them from the log.
  The exercise page shows "Elite answers: 0 of the 10 that let your level go past 100." under the switch until the
  level moves. (2) A level's range shows only when it has width, else "about 100": PX.ui.play.rangeText, likelyText,
  likelyWords, used by the player's notes and summary, the Library, Today, Progress (rows, averages, the trend line),
  the elite offer, the plateau texts and online profiles. Tests: elite.test 124/0; elite.py page and offer 66/0 (the
  count line, "about 100" and no "100–100" on the Library, Today and Progress, the summary line); practise 57/0,
  form_elite page 5/0; screens.py 387/1, the one Chromium's srcdoc focus message, which tests/e2e/common.py treats as
  noise since 18 Dec and tests/e2e/shell_common.py does not yet.
