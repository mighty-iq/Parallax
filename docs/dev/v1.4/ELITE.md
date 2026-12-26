# Elite levels: scope (1.4, part B)

Written 2026-12-17 by the lead from docs/research/v1.4/R-items.md (§3, §6, §7, §9.0–9.3, §9.6, §9.7). The design lives in
those sections; this file fixes the decisions, the files and the acceptance. DECISIONS 17 Dec holds the reasons.

## Decisions
- **Mechanism.** An opt-in switch per exercise (`rec.elite[exId]`, events `'elite'`). It continues the ladder past level
  100 with harder settings; levels 1–100 and every existing item stay exactly as they are (no re-basing, no change to any
  ordinary item, the Daily and Climb fixtures and per-item digests identical). Elite settings are dealt only when the
  rating reaches them (the success target holds), mixed about one in three with ordinary top-band items. Shown levels
  past 100 read "100 + n" with a range, on the same logit scale as the ladder below.
- **Never elite:** the Daily, the Climb, the Spatial Check, Section practice, Path stages, challenge codes made before
  the switch (a code carries its own settings).
- **Offer:** once per exercise on the summary between blocks, the first time the shown level is ≥ 95 with the low end of
  its range ≥ 90; Not now waits four weeks; Don't ask again is honoured (as the 1.3 check offers are); never inside a
  block, never a blocking dialog. Any player may switch elite on from the exercise page at any time (one line says
  nothing changes until the rating gets there). At the top of the ladder the plateau detector offers elite instead of a
  settings change. The first offer is a natural high point for the Chimera invite (rule 1, one per screen).
- **What players see:** a small "Elite" tag on elite items; the Library caption names the elite settings handled; no
  points, badges or "mastered" for choosing elite (rule 11); an achievement may mark the first elite item answered right.
- **First content:** Rotate R+1 to R+4 and Spin S+0 to S+2 (R-items §9.1–9.2, steps as given, hand-set and logged for
  the refits). Form F+1 to F+3 follow once the mechanism lands, by Form's own builder.
- **Deferred to a later version (DECISIONS 17 Dec):** "turn it the same way" and Form's reverse question. Both train an
  operation the near probe Other Way Round tests (R-items §8); 1.4 keeps the probe clean instead of adding strand marks.

## Changed in 1.4.2 (HARD.md C)
- An exercise with the switch on takes a place in about every second Train session (every third with all three on), whatever its level.
- Play elite now, from level 60: ten minutes of the exercise alone, elite items from the first.
- In Hard mode the gate is 80 and the offer comes at 80 with the low end of the range at 75 (95 and 90 otherwise).

## Builder EL: files
New: `js/engine/elite.js` (state, offer rules, level formatting helper), `js/ui/elite.js` + `css/elite.css` (the switch,
the offer card and the tag, registered through js/ui/hooks.js points where they exist), `tests/node/elite.test.mjs`,
`tests/e2e/elite.py`, `docs/dev/progress/EL.md`.
Edits: `js/engine/model.js`, `js/engine/estimator.js`, `js/engine/select.js`, `js/engine/plateau.js`, the record and
export rules for the new field (`store.field`, `store.exportRule`), `js/ex/rotate/gen.js` and `learn.js`,
`js/ex/spin/gen.js` and `learn.js`, the level displays in `js/ui/library.js`, `js/ui/progress.js`, `js/ui/play.js` and
`js/ui/home.js` (only where a level is printed), index.html (PENDING blocks + tools/sync-index.py), the Rotate and Spin
Node tests and tests/node/run.mjs weights, docs/dev/DECISIONS.md (append only), docs/dev/v1.4/requests.md (append).
Not yours: anything online (`js/core/net.js`, `js/ui/online.js`, `server/`), Form, the Daily and Climb engines.

## Acceptance
- Node: every elite level of Rotate and Spin passes its validator on ≥ 10,000 seeds (chirality, symmetry, uniqueness)
  and the shortcut solvers stay within chance + 10 points per elite cell (rule 5); simulated strong players keep their
  success near the target at the top and climb into elite; players with elite off see exactly today's levels and items
  (fixtures); the Daily, Climb and check pools are untouched (their tests and digests).
- Browser: the switch, the offer (thresholds, Not now, Don't ask again), the tag, "100 + n" displays, phone 360 × 640
  legibility of 14- and 16-cube figures and of five-option picks (tests/e2e/fit.py), keyboard play.
- A fresh player with a seeded record at the top of Rotate gets the offer, switches elite on and answers elite items.
