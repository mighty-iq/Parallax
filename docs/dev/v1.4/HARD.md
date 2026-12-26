# 1.4.2: Hard mode, the faster climb, elite that shows up

Written 2026-12-25 by the lead on the owner's go. Why: PLAN-v1.4.md item 18 (players' feedback and the simulations). This file
fixes the decisions, the files and the acceptance; DECISIONS 25 Dec has the reasons.

## A. The faster climb (js/engine/estimator.js, config `start`)
- **Big steps until the second miss.** While an exercise's untimed rating has at most one miss among its first 30 rated answers,
  each update starts from a belief at least σ = 1.4 wide. One slip does not stop the climb; the second miss does.
- **A new exercise starts near the player's level on the others.** At its first rated answer the belief is not the plain prior
  (easiest item + 1) but, when three or more other training exercises have 20 rated answers: the player's mean place on their
  ranges less 15 % of the range, and no higher than the mean height above their easiest items less 0.63 logits; σ = 1.3; never
  below the plain prior. The first item itself is still picked from the plain prior, so it is an easy one.
- **The other screen class.** An exercise rated per screen class (Track, Homing, Reckon, Steer) starts on a new class 0.5 logits
  below the other class's rating once that has 20 answers.
- Training exercises only; Speed's timed rating, check tasks and the Spatial Check are as they were. Nothing new is stored.

## B. Hard mode (`rec.train.style` = 'stretch'; words in js/ui/hard.js)
- The engine's three styles get a control: Settings, Training, "How hard": Relaxed (0.85), Normal (0.70, the default), Hard (0.55);
  and a "Hard mode" switch on Today. The names on screen are Relaxed, Normal and Hard; the stored keys stay.
- In Hard: targets at 0.55 above chance (66 % right with four options), one warm-up instead of two, the deck's easy item becomes a
  target item (a timed fluency item stays), stretch items at 0.40, more mixing from the start (stage 3, as before).
- Stretch items sit at least 0.15 below the target in every style (0.50 at Normal, as before).
- A block of ten counts for a personal best at 0.05 above the style's target, at most the level reference 0.75: Normal and Relaxed
  as before, Hard at 0.60. So bests, grades and Reach stay as reachable in Hard; levels never depend on the style.
- The Daily, the Climb, Section practice, challenge codes and the Spatial Check ignore the style. Path keeps its pass rule.
- A session keeps its style in the record when it is not Normal (`session.style`); a change is an event `style`.

## C. Elite that shows up (js/engine/elite.js, schedule.js, js/ui/elite.js)
- **A regular place.** An exercise with its elite switch on that the last Train session did not hold takes a slot of the next one
  (the longest rested first; never a pinned slot, nor the DAT-style focus's), whatever its level. One exercise: every second session.
- **Play elite now.** A button beside the switch and in the offer's answer: a rated Train session of that exercise alone, 10
  minutes, its target items elite from the first (one in seven ordinary at the gate, every second one below it: R-items §6.2
  asks to mix hard items with ones at the player's level). From level 60; below the gate it says how many right to expect.
- **Earlier in Hard.** Elite items join at level 95 in Normal and Relaxed, at 80 in Hard, where the target already lies past 100.
  The one-time offer moves with the gate (Hard: level 80 with the low end of its range at 75 or more).

## Files
New: js/ui/hard.js, css/hard.css (if needed), tests/node/hard.test.mjs, tests/e2e/hard.py.
Edits: js/engine/{model,estimator,modes,schedule,bandit,elite,trainmix}.js; js/ui/{elite,home,play,settings,library,lab,progress}.js;
js/core/store.js (session.style); index.html; the texts (guide, README, CHANGELOG, ENGINE.md, CLAUDE.md).

## Acceptance
- With the style Normal, no elite switch and every exercise past its first 30 answers, the app deals exactly what 1.4.1 dealt
  (a fixture of picks from the 1.4.1 engine).
- Simulated players on the real exercises: strong ones (level 70 to 90) reach their level in about a third of the answers;
  beginners (level 8 and 20) meet no more items under 0.25 above chance; the first-band test still holds.
- The 200-learner simulation: success within ±3 points of the target in every style, 95 % ranges hold the true ability 93 to 98 %.
- Hard: target items 63 to 69 % right with four options in the simulation; bests per block within a third of Normal's rate.
- Elite: one exercise switched on comes in every second Train session; Play elite now deals elite target items in its first ten.
- Browser: the control and the switch agree, Today says Hard mode, the button starts the session, phone 360 × 640 and desktop.
