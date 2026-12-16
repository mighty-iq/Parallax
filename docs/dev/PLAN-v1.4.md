# PLAN v1.4: backlog (items deferred from v1.3)

Started 2026-12-15 at the v1.3 release candidate. Add each item the moment it is deferred, with its reason and source.
The items of PLAN-v1.3.md that 1.3 did not build are carried over below (the rest shipped in 1.3: see CHANGELOG 1.3.0).

| Item | Source | Why deferred | Size |
|---|---|---|---|
| Word Links: a larger word table, so a player's checks over 12 weeks stop meeting the same questions about half the time (pools of 6 to 27 questions per setting) | F-probes M5; DECISIONS 15 Dec | repeats can only lift the control, the safe direction; the stemKey keeps a question from repeating inside one check | M |
| Word Links: the learned word-role prior (81 %) and word-class cues (vowels, partner counts, letters shared with C in "part of"), reported, not bounded | F-probes; DECISIONS 15 Dec | they need memory of the closed table, not a look at the item | M |
| Word Links "sound of": the shortest option is the key 40–43 % (scoped, capped at 47 %) | F-probes; DECISIONS 15 Dec | sounds are the short words of their pools | S |
| Form: on the starter band, items whose solid has no clear low view use the high view for all four pictures (about 5 in 100 there, mostly upright wedges); a wider choice of yaw for those solids could keep every band item low | P2-D, 15 Dec | one height per item already makes the sizes comparable | S |
| Routes: the Watch and Try show maps first while the starter band deals wires | fresh-player run g7, 10 Dec | minor; both kinds are taught | S |
| Steer: the bearing is shown and the distance is fixed per item (a scoped cue, kept) | RV-items-1.3; DECISIONS 11 Dec | the distance is the skill Steer trains | S |
| Bets: the look layer starts mid-period for players already in a 1.2 crossover period; the first period's arm has no 'assign' event (RV-code-1.3 L3) | RV-code-1.3; DECISIONS 11 Dec | exports can rebuild the arm from the trials | S |
| dims.idleForAuto caches before modes.js loads if anything asks that early (RV-code-1.3 L4) | RV-code-1.3 | nothing asks that early today | S |
| Reckon's route log: two different answers in the same second with the same numbers collapse into one on a two-tab merge (RV-code-1.3 L5) | RV-code-1.3 | negligible | S |
| Openings' curved features (quarter-circle notches) and the remaining top-level foils (interaction outlines, "face, not outline", "too large", the strict superset, the 15 % proportion level, the congruent-silhouette report) | PLAN-v1.3 (O50; note D1 §6.6) | curves need a new solver | L |
| Hole Punch: seven settings keep scoped exceptions with per-cell bounds (1.2 had sixteen) | PLAN-v1.3; Hole Punch version 4 | the remaining cells need another generator change | M |
| Missing View's starter band: the scoped "middle" cells (the chooser retune was measured in 1.3 and not kept) | PLAN-v1.3; P2-D, 10 Dec | the retune's generation cost on phones | M |
| Fold's draw-the-answer squares under 44 px on sideways phones shorter than about 377 px | PLAN-v1.3; DECISIONS 4 Dec | from 377 px tall they reach 44 px | S |
| Progress, game layer: the history chart's labels (.gm-hist-t) at 9.4 px on a 360 px phone when the data puts one there (screens.py fails on it now and then) | PLAN-v1.3 | an SVG label scaled with its chart | S |
| Central Point on sideways phones: the labels shown after an answer at about 9 to 12 px | PLAN-v1.3 (P2-C, 10 Dec) | fit.py measures before the answer only | S |
| Check-task practice: a more compact Watch, Try and Go header, so Pattern Memory's Try puts Confirm where scored items do | PLAN-v1.3 (P2-C, 10 Dec) | js/ui/play.js | S |
| Every Try: after a practice answer the walkthrough bar has no direct Next (Done, then Next practice item) | PLAN-v1.3 (P2-R, 10 Dec) | needs a look at the Try's promise flow | S |
| Dev harness: the Demo calls next() without ctx.demo, so views that skip their stimulus in a Watch play it once at speed first | PLAN-v1.3 (P3-I, 10 Dec) | tests/dev/harness.js | S |
| Game option C pieces: the cooperative tile on the Climb card, a ghost comparison on the summary only | PLAN-v1.3 (note G1 §4) | only if the community asks | M |
| Try after a wrong answer: the solution plays at once and its bar (Replay, Close, Auto-play, Next step) stands where the result buttons were; the last Next step runs on into the next practice item with no clear stop, and a worked example between Try items says "practice item 2 of 4" though it does not count | fresh-player runs g10 (Form) and g11 (Knots), 15 Dec | js/ui/play.js; pairs with the Try's direct Next above | S |
| Watch: Close in the walkthrough bar goes on to "Your turn" instead of leaving (Skip leaves) | fresh-player run g11 (Orient), 15 Dec | js/ui/play.js | S |
| Orient's 3D board: the "point to" tag hides while the camera rises; in some solutions the names and the you, facing and point-to tags crowd | fresh-player run g11, 15 Dec | P3-O's fix round thinned them; a few items remain | S |
| Form's show me: the last caption ("the face marked x cannot look like that") is hard to tie to a face of the pattern | fresh-player run g10, 15 Dec | js/ex/form/learn.js | S |
| Form on phones: proportion-only choices (a wrong size about a third off in one direction) are hard to judge at 390 px even in isometric pictures; an Enlarge sheet as in Openings, or larger option drawings | fresh-player run g12, 15 Dec (2/4 practice, 4/5 scored) | the format's distinctions are fine at phone width | S |
| A form's own tutorial (Knots' ring, Orient's board): its Go screen names the exercise, not the form, and Free play from it opens on the first form | fresh-player run g12, 15 Dec | js/ui/play.js watch end | S |
| Knots' ring: a stated rule for "caught" beyond "winds round the ring in a way nothing undoes" (practice 2/3 after its tutorial), if one can be taught without a wrong rule for knotted cases; the Watch's lettered-items caption shows while the buttons are still Knot / No knot | fresh-player run g12, 15 Dec | needs P3-K's check that a counting rule holds for every generated ring item | S |
| Your Train mix: a locked switch (the last three) is disabled, so Tab skips it; an aria-disabled switch that stays focusable would let keyboard users hear why | MIX builder, 16 Dec | the line under the summary says why for everyone | S |
