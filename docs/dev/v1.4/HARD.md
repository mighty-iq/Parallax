# 1.4.2: Hard mode, the faster climb, elite that shows up

Written 2026-12-25 by the lead on the owner's go. Why: PLAN-v1.4.md item 18 (players' feedback and the simulations). This file
fixes the decisions, the files and the acceptance; DECISIONS 25 Dec has the reasons.

## A. The faster climb (js/engine/estimator.js, config `start`)
- **Big steps until the second miss.** While an exercise's untimed rating has at most one miss among its first 30 rated answers,
  each update starts from a belief at least σ = 1.4 wide. One slip does not stop the climb; the second miss does.
- **A new exercise starts well up its range, by the player's level on the others.** At its first rated answer the belief is not the plain prior
  (easiest item + 1) but, when three or more other training exercises have 20 rated answers: the player's mean place on their
  ranges less 15 % of the range, and no higher than the mean height above their easiest items less 0.63 logits; as wide; never
  below the plain prior. The first item itself is still picked from the plain prior, so it is an easy one.
- **Bests wait for the level** (fix rounds 1 and 3). In an exercise's first 50 rated answers, while its rating is wider than
  σ = 0.5, a block of ten counts for a personal best with the mean level of its own items if that is lower than the level shown:
  the big steps overshoot in lucky blocks, and bests, grades and Reach never fall. Such a best is marked (`best.block.items`), and
  every screen that names it says that it counts the items. Later a wide rating is ordinary, and blocks count as in 1.4.1.
- **The other screen class.** An exercise rated per screen class (Track, Homing, Reckon, Steer, Angles) starts on a new class 0.5 logits
  below the other class's rating once that has 20 answers.
- Training exercises only; Speed's timed rating, check tasks and the Spatial Check are as they were. Nothing new is stored.

## B. Hard mode (`rec.train.style` = 'stretch'; words in js/ui/hard.js)
- The engine's three styles get a control: Settings, Training, "How hard": Relaxed (0.85), Normal (0.70, the default), Hard (0.55);
  and a "Hard mode" switch on Today, once a first session is finished or the style was ever changed; switched off it goes back to
  the style it replaced (read from the `style` events, so also days later). The names on screen are Relaxed, Normal and Hard; the
  stored keys stay. During a Train session the strip above the item reads "Hard mode · about 19 min left" (Play elite now:
  "Elite session"), because a phone hides the session's first line while an item shows.
- In Hard: targets at 0.55 above chance (66 % right with four options), one warm-up instead of two, the deck's easy item becomes a
  target item (a timed fluency item stays), stretch items at 0.40, more mixing from the start (stage 3, as before).
- Stretch items sit at least 0.15 below the target in every style (0.50 at Normal, as before).
- In Train a block of ten counts for a personal best at 0.05 above the style's target, at most the level reference 0.75: Normal and
  Relaxed as before, Hard at 0.60. So bests, grades and Reach stay as reachable in Hard; the level is measured the same way in
  every style. Path's blocks keep the reference (its items are bound to the stage).
- **Near the top** (fix round 1): from about level 80 even an exercise's hardest item is easier than Hard aims. Where that gap is
  above 0.05 and Speed is open, up to four in ten of its Train items carry Speed's deadline (not with elite items in the pool).
- Speed, Train's timed items, Threshold, the Daily, the Climb, Section practice, challenge codes and the Spatial Check ignore the
  style (a deadline settles where the target says, and the timed level would fall with it). Path keeps its pass rule.
- A session keeps its style in the record when it is not Normal (`session.style`); a change is an event `style`.

## C. Elite that shows up (js/engine/elite.js, schedule.js, js/ui/elite.js)
- **A regular place.** An exercise with its elite switch on that the last Train session did not hold takes a slot of the next one
  (the longest rested first; never a pinned slot nor the only DAT-style format under that focus; where one slot is left free, not
  in two sessions running), whatever its level. One exercise: about every second session; two take turns; three: every third
  session each, and the page says so.
- **Play elite now.** A button beside the switch and in the offer's answer: a rated Train session of that exercise alone, 10
  minutes, its target items elite from the first (one in seven ordinary at the gate, every second one below it). From level 60, or
  where the easiest elite item is still predicted 0.30 above guessing (Form: 70). Below the gate this departs from R-items §6.2
  and §9.0 rule 3 on purpose, which hold elite items to the success target: the player asks for it with a tap, and the page says
  to expect many misses.
- **Earlier in Hard.** Elite items join at level 95 in Normal and Relaxed, at 80 in Hard, where the target already lies past 100 in
  Rotate and Spin (in Form from about 84).
  The one-time offer moves with the gate (Hard: level 80 with the low end of its range at 75 or more).

## Files
New: js/ui/hard.js, css/hard.css (if needed), tests/node/hard.test.mjs, tests/e2e/hard.py.
Edits: js/engine/{model,estimator,modes,schedule,bandit,elite,trainmix}.js; js/ui/{elite,home,play,settings,library,lab,progress}.js;
js/core/store.js (session.style); index.html; the texts (guide, README, CHANGELOG, ENGINE.md, CLAUDE.md).

## Acceptance
- With the style Normal, no elite switch and every exercise past its first 30 answers, the app deals exactly what 1.4.1 dealt
  (a fixture of picks from the 1.4.1 engine).
- Simulated players on the real exercises: strong ones (level 70 to 90) reach their level in about a third of the answers;
  beginners (level 8 and 20) meet hardly more items under 0.25 above chance (answers 11 to 20: 1.2 and 1.0 % against 0.4 and
  0.2 % in 1.4.1; review A); the first-band test still holds.
- Personal bests more than 20 levels above the true level stay about as rare as in 1.4.1 (fix round 1).
- The 200-learner simulation: success within ±3 points of the target in every style (Relaxed 3.5: its target lies above what these
  learners' easiest items give), 95 % ranges hold the true ability 93 to 98 %.
- Hard: target items 63 to 69 % right with four options in the simulation; bests per block within a third of Normal's rate.
- Elite: one exercise switched on comes in every second Train session; Play elite now deals elite target items in its first ten.
- Browser: the control and the switch agree, Today and the strip say Hard mode, the button starts the session, phone 360 × 640 and desktop.
