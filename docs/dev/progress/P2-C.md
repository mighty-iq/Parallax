# P2-C: Central Point and small fixes (v1.3 part 2)

Builder P2-C. Scope and acceptance: docs/dev/v1.3/PART2.md, section "P2-C (Central Point and small fixes): five items".
Started 2026-12-10 19:30 UTC.

## Item 1: Central Point weighted targets (version 2) (commits 67ad452, 0c32289; requests d021983)

### The simulation first (note C1 §3.2, §9 #8)

docs/research/v1.3/spikes/cp-weights/spike.mjs (plain Node, seeded, no app code) and its results table
docs/research/v1.3/spikes/cp-weights/results.md (1,000 accepted items per cell; 2026-12-10, 144 s). Five schemes on
version 1's board and strict policy, with a weight per target: S0 every target once (reproduces version 1: chance
1.30–1.74 % at 1 %, the 0.3-dot observer 50–60 %), S1 one ring ×2, S2 one ring ×3, S3 two rings ×2, S4 one ×2 and one
×3, each at a least gap of 0.5, 0.75 and 1 dot between the best spot with and without the numbers. The policy adds,
with numbers, the eleven picks computed without them, the heaviest ring(s) and the best spot without the numbers.

What it found (ranges over 4–8 targets; band 1 % unless said):
- **Without a gap the numbers can hardly matter**: S1 at 8 targets moves the best spot 0.6 dot (median), so "ignore
  the numbers, then a neighbour" lands in the band 15 % of the time (chance 1.5 %).
- **A single numbered ring makes the shift predictable**: with a gap of 1 dot, "move the unweighted answer 2 half-steps
  towards the heavy ring" is right 50–80 % (S1) and 23–60 % (S2); S2 cannot be placed at 4 targets (a ring marked 3
  holds half the weight there and is the best spot). S1 at 8 targets and 1 % also costs 16.9 ms CPU p95.
- **Two numbered rings (S3, S4) with a gap of 1 dot** keep every cheap pick and second-order guess near chance (fixed
  point 3–8 %, next to the weighted average 2–8 %, next to the no-numbers spot 0–2 %), make ignoring the numbers fail
  (right 0–1 %, mean credit 0.02–0.07) and under-weighting them (√w) mostly fail (S3 10–22 %, S4 7–14 % right),
  while players who know the numbers do as on version 1's items (0.3-dot observer 49–60 %, 0.5-dot 25–34 %).
  "Towards the heaviest ring" stays partial skill (S3 3–34 %, S4 32–39 %), as does one weighted Weiszfeld step
  (4–22 %). Acceptance 0.26–2.0 % per candidate, 4–35 % per layout with 8 placements tried; CPU p95 ≤ 7.6 ms.

### What was built (from that)

- js/ex/centralpoint/gen.js, **version 2**: dim `weights` ("Counting": each target once; two targets twice; one target
  twice and one three times), step +0.6 logit per level (as per band level; provisional), so the range is −0.6 to 3.4
  (3.4 logits per form, was 2.2). Level 0 is version 1 bit for bit (generic code with weight 1 multiplies exactly; a
  digest of 1,360 items in the node test, recorded from version 1). Weighted rated items: S3 or S4 placements (up to 8
  per layout, in a random order, the first that passes kept), the strict policy counted with the numbers, plus the
  picks without them, the heaviest ring(s) and the no-numbers best spot (on a target when the pulls test puts it
  there) kept out of the band, trap ≥ 1 dot from the weighted average, gap ≥ 1 dot. Validator written apart: weighted
  brute-force totals, its own vertex test and Weiszfeld, picks by name with and without the numbers, the numbers'
  multiset per level. chance by level and band (CHANCE_W), estMs +1.5 s (quick) / +2.5 s (exact) per level. Item JSON
  gains `w` (weights) and `params.weights` only when weighted. lib: weightsOf, WEIGHTS, WEXTRA, GAP, CHANCE_W, extraPicks;
  total, mean, pulls, weiszfeld, contour, bestSpot take the weights; solve, score and correction read item.w (value2
  runs from the weighted average).
- How the numbers are shown (C1 §2.2: never by size): a ring with a number > 1 shows it in place of its centre dot,
  bold, 13 px or more on screen, same ring size and stroke as the others; the screen-reader text says "counted 2
  times". After the answer a numbered ring's length reads "3.1 ×2"; the totals and Map count the numbers; Why? draws a
  ring's pull as that many arrows (side by side in the fan, end to end in the line), so the line closes where the
  weighted pulls cancel; its first guess counts a numbered ring that many times.
- How Quick's partial credit reads them: unchanged rule (1 in the band, 0 at four times it) on the relative excess of the
  weighted total; in the node test an observer who ignores the numbers earns a mean credit of at most 0.15 per cell
  (asserted) and is right at most 5 % of the time (asserted).
- learn.js: tips 'weights' (levels 1–2) and 'weights3' (level 2) first in the list (the player shows the first unshown
  tip that fits); the part 'numbers'; one step on Balance the pulls and on Count the sides; the four-target tip and card
  step say "four plain rings" (the crossing holds only without numbers); the far-target tip says "Being far does not make
  a target pull harder" (true with numbers too); captions targetAtW, lenW, whyCountW, whyPullsW, whyBackW; the
  tutorial's params name `weights: 0` (validParams needs every dim). The tutorial itself has no numbers.
- layers.js: equal pulls and the crossing hold only without numbers, so a weighted step takes no comparison round
  (`applies`); the statements read weighted items as false.
- css/ex/centralpoint.css: `.ex-cp-wnum`.

### Tests

- node centralpoint + layers-centralpoint at full size (10,000 items per plain cell, 5,000 per weighted cell quick,
  1,000 / 500 exact; 165,000 weighted items): 508/0 (centralpoint 267 checks in 234 s, was 84 s; layers 52).
- e2e harness_centralpoint: run_weighted 102/0 (360x640, 390x844, 1366x768 dark; numbers inside same-size rings at
  13 px or more, screen-reader text, a right tap, ×2/×3 lengths, Map, Why? with one arrow per count and a closed line,
  the exact form by keys, a slow Why? at 360 x 640 pictured); the other parts passed (the Free play route needed
  `weights: 0`: deadline and srcdoc 6/0 after that). Screenshots tests/e2e/out/centralpoint/cp_w_*.png looked at.

- Follow-up (commit 0c32289): fit.py at 640 x 360 and 844 x 390 measured the numbers at 9.4 to 11.7 px (a sideways
  phone's plate is about 210 to 265 px; the number was 13 px at 292). view.js numScale measures the plate once per
  numbered item before its paint (after the player has placed its new-kind line) and scales the number to 13.3 px or
  more there (factor 1 on larger plates, so upright phones and desktop are unchanged); a rim in the plate's colour
  (paint-order stroke) keeps it readable where it meets the ring's line on the smallest plates. fit.py centralpoint
  12/0 at 640 x 360, 844 x 390 and 390 x 844; harness_centralpoint weights 102/0 again.

### Proposed DECISIONS lines

- 2026-12-10 (P2-C): Central Point version 2 adds weighted targets as a third dim above version 1's range (Counting:
  two targets twice; one twice and one three times; +0.6 logit a level, provisional), shown as a number in the ring, never
  by size or colour alone. Reason: the spike (docs/research/v1.3/spikes/cp-weights/results.md): two numbered rings with a
  1-dot gap keep every cheap pick and second-order guess near chance and make ignoring the numbers fail (0–1 %), while a
  single numbered ring makes "nudge the unweighted answer towards it" win up to 80 %; the range grows from 2.2 to 3.4
  logits per form (the guide's 4 still not reached; pooled data refit the steps).
- 2026-12-10 (P2-C): Central Point reports, does not bound, two more partial-skill guesses on weighted items: the best spot
  without the numbers moved 1–3 half-steps towards the heaviest ring, and one weighted Weiszfeld step from the weighted
  average (printed per cell by tests/node/centralpoint.test.mjs). Reason: both apply the exercise's rule (equal pulls,
  each as strong as its number) crudely, as "nudge the average towards the group" does (18 Nov).
- 2026-12-10 (P2-C): A weighted Central Point step takes no comparison round. Reason: both principles (equal pulls, the
  crossing of four) hold only when every target counts once; a weighted principle would need its own menu and shortcut
  check (later).

### Text changes needed (guide, README, CHANGELOG; not edited here)

- Guide, Central Point page: the third setting, Counting (two rings marked 2; a 2 and a 3), how a number works ("counts
  that many times, pulls that many times as hard"), the ×2 beside a length, the range now 3.4 logits per form;
  "Four plain rings" wording of the four-target tip; the strategy cards' new steps.
- CHANGELOG 1.3.0: "Central Point: rings with a number (a ring marked 2 counts twice) at higher levels; levels rescaled
  once (version 2)".
- README: nothing beyond the CHANGELOG line, unless the exercise list names Central Point's settings.

## Item 2: a show-me of their own for Other Way Round and Motion Graphs (commit 81fd037)

- js/ex/otherway/view.js `showMe` (its view had none: practice replayed the worked example): after an answer in practice
  (the player runs no show-me where feedback is off, so the Check is unchanged) up to four captioned steps, each marking
  in the signal colour and drawn heavier the parts its caption names: (1) the stem's deciding parts with a line from the
  item (turn: the axis, the arrow and its angle, "a quarter turn"/"a half turn"; fold back: the sheet's holes and their
  number; cut back: the face; net back: the faces' letters on both pictures; view from: the flat drawing and its column
  heights; where am I: the landmarks on the circle); (2) when the pick was wrong, the pick and what is wrong with it, from
  the foil's own record (item.why: mirrored, turned the other way, a crease a square off, another plane…; view from: the
  heights from that side); (3) the key and why it fits (turn: its faces; fold back: its creases, flaps and punch; cut
  back: the face beside the key's cut, side lengths in cube widths from lib.sig; net back: the first picture's corner
  letters on the key net; view from: the key's side arrow and the heights; where am I: dashed lines from the key spot to
  each landmark shown, the facing arrow, the spot); (4) "So the answer is …". The captions name the marks, so colour is
  never the only cue; nothing moves or flashes. css/ex/otherway.css `.is-owmark` and `.ow-show*`.
- js/ex/motiongraphs/view.js `showMe`: the same steps: the stem's dots, numbers or graph points with the cart's steps
  per flash (lib.velOf; the frame kind adds the bus's steps so far and the steps seen from the bus, lib.keyOf), the
  pick with its foil role (position shape for speed, time reversed, mirrored, sign, the frame's mistakes…), the key's
  points beside the stem's, the answer. css/ex/motiongraphs.css `.is-mgmark`.
- Tests: new tests/e2e/harness_otherway.py (every strand, 158/0) and tests/e2e/harness_motiongraphs.py (every kind,
  114/0): at 360 x 640 (touch, light) and 1366 x 768 (dark) a wrong pick by tap or click, four steps, the pick step
  marks the pick, the key steps mark the key, the last says "So the answer is", the harness runner leaves no marks;
  screenshots tests/e2e/out/otherway/ and tests/e2e/out/motiongraphs/ (*_showme_*.png) looked at. tests/e2e/practise.py: its Other Way Round case now
  expects the view's own four-step show-me after a wrong answer (wording and one assertion).

## Item 3: Pattern Memory's tutorial (commit b19a414)

- The fresh-player run of part 1 saw the heading "Mark the squares" while the Watch's pattern still showed, and Confirm
  140 px lower in Try than in scored items at 390 x 844 (666 against 526). The worked example (view.demo) now keeps a
  scored item's phases: while the pattern shows, the Look screen (heading "Look", no marking bar, no Confirm, no
  marking time); once it is gone, the marking screen (its heading, the bar with Confirm, the counter following the
  example's marks). Every step sets its whole state, so Replay and Step work from any step.
- In the tutorial's own items (ctx.practice and not the Check: the Watch item and Try) the player's goal line above the
  item already says what to do, so the phase words sit in the plate's label ("LOOK", "MARK THE SQUARES THAT WERE
  FILLED") and the heading line is visually hidden (screen readers still hear it): Confirm moved up 35 px (644 to 609
  at 390 x 844), the stage 238 to 203. The rest of the gap (about 83 px) is the player's Watch, Try, Go header
  (js/ui/play.js, not P2-C's file): see Open below. Scored items and the Check are unchanged.
- Tests: tests/e2e/harness_patterns.py part 7 (new) plays the tutorial in the app at 390 x 844 on a touch phone: a
  scored practice item keeps its heading line and the label "Pattern"; the worked example shows "Look" in the label
  with no bar while its pattern shows, then the marking words, the bar and "Marked: 0", the counter following the
  example's marks, the marking screen with Confirm on the screen after it; Try's pattern on the Look screen, then its
  marking screen with Confirm on the screen within 90 px of the scored item's. harness_patterns 122/0; screenshots
  tests/e2e/out/patterns/patterns_tut_*.png looked at.

## Item 4: the history chart's labels (commit 9e0bdac)

- The bins' labels were SVG text scaled with the chart (9.4 px on a 360 px phone; screens.py's "phone 360 data:
  progress" failed now and then). They are now an HTML row under the bars (`.gm-hist-axis`, one equal grid column per
  bar, aria-hidden: the chart's name lists every bin and its count), at max(--fs-xs, 13 px) on any screen. The bars stay
  SVG (viewBox height 46, was 56).
- Tests: screens.py 388/0 (was 387/1 with "phone 360 data: progress has no text under 13 px", text.gm-hist-t @9.4);
  a close shot of the chart at 360 x 640 with six weeks of simulated data, light and dark: nine labels at 13 px, each
  under its bar.

## Item 5: phones held sideways from 640 x 360 (commit 37ecbfb)

- Before (fit.py --sizes 640x360): Other Way Round 11 of 16 Check items fit (turn level 0 with its kind's line, fold
  back and cut back level 2, where am I twice: up to 545 px of 360), Motion Graphs 1 of 5, Span's board labels 12.0 px.
- css/ex/otherway.css and css/ex/motiongraphs.css, sideways only (max-height 500px, wider than tall): the stage takes
  --pl-avail less the time bar (4 px + 0.4rem; in the Check the labelled bar, 13 px + 0.25rem), padding 0.625/0.5rem,
  the question at 15 px and the kind's line at 14 px, and the pictures flex into the rest (an SVG at 100 % of what is
  left, capped at its old maximum); a Motion Graphs strobe picture keeps its own height (its numbers are text). Where
  am I answers in letters, so its stem takes two thirds of the width (the map at about 170 px keeps its words at 13 px);
  Motion Graphs gives its graph-answer kinds (pos, vel) 1.25 : 1 for the longest questions, while strobe answers keep
  half the width so their numbers stay apart.
- css/ex/span.css: the board's labels 58 units sideways (were 52): 13.4 px at 640 x 360 with the new-kind line.
- tests/e2e/fit.py: a run without --sizes also plays SIDEWAYS_SMALL_EX (otherway, motiongraphs, span) at 640 x 360;
  P2-R may add 'reckon' and 'homing' to that list.
- Checked: fit.py --sizes 640x360,844x390 for the three: 18/0 (every item at 352 of 360 and 382 of 390, no text under
  13 px); Motion Graphs again after the strobe kinds went back to half width: 10/0; a private copy of fit.py that also
  fails on clipped stage content (scrollHeight > clientHeight): 14/0. Screenshots of every item looked at
  (tests/e2e/out/fit640d/, fit640e/).

## Tests run (all items, 2026-12-10 UTC)

- node otherway motiongraphs patterns span game layers (11 files): 962/0. node centralpoint, layers-centralpoint and
  load at full size: 508/0 (item 1, above).
- fit.py --sizes 360x640,390x844,640x360,844x390,1366x768 --ex otherway,motiongraphs,span,patterns,centralpoint
  (tag fitp2c): every item of every exercise fits at every size (360 x 640: span 27, centralpoint 25, patterns 10,
  otherway 32, motiongraphs 10; the others 2 to 16 each); the one failure, Central Point's ring numbers under 13 px at
  640 x 360 and 844 x 390, was fixed (item 1's follow-up) and rerun: 12/0. A run without --sizes (--ex span --quick)
  adds 640 x 360: 20/0.
- harness_centralpoint 349/0 (all parts) and weights 102/0 after the follow-up; harness_otherway 158/0;
  harness_motiongraphs 114/0; harness_patterns 122/0; practise.py 55/0; phones.py 459/0 (every part, pm included);
  screens.py 388/0.

## Proposed DECISIONS lines (items 2–5)

- 2026-12-10 (P2-C): Other Way Round and Motion Graphs get a show-me of their own, in practice only: the stem's deciding
  parts, the pick and what is wrong with it, the key and why it fits, in captions that name the marks. Reason: replaying
  the worked example after a wrong answer explained a different item (PLAN-v1.3, 4 Dec); the Check stays without
  feedback.
- 2026-12-10 (P2-C): Pattern Memory's tutorial items put the phase words in the plate's label, not in a heading line,
  and the worked example keeps a scored item's Look and marking screens. Reason: the fresh-player run of part 1 (a
  "Mark" heading over a showing pattern; Confirm 140 px lower in Try than in scored items); the goal line above a
  tutorial item already says what to do.
- 2026-12-10 (P2-C): On sideways phones the stems of Other Way Round and Motion Graphs take the item's full height and
  flex their pictures, and some kinds widen the stem's column (where am I 2 : 1; Motion Graphs' graph answers
  1.25 : 1). Reason: fit.py at 640 x 360 (part 1's review M3); the narrow column wrapped the questions and kind lines
  into 6–9 lines.

## Text changes needed (guide, README, CHANGELOG; items 2–5)

- CHANGELOG 1.3.0: "Other Way Round and Motion Graphs: after an answer in practice, a solution of their own that marks
  the parts that decide it"; "Pattern Memory's tutorial: the pattern shows on the Look screen, marking comes after";
  "Progress: the Daily points chart's numbers are larger on phones"; "Phones held sideways (from 640 × 360): Other Way
  Round, Motion Graphs and Span fit one screen".
- Guide: the check-task practice paragraph (part 1) says practice replays the worked example after a wrong answer for
  Other Way Round; it now shows its own solution (and so does Motion Graphs).

## Open

- Pattern Memory's Try: Confirm still sits about 83 px lower than in scored items at 390 x 844 because of the player's
  Watch, Try, Go header (js/ui/play.js, the lead's or W2-core's file); optional, in requests.md.
- Seen, not changed (before part 2 too): on a phone held sideways Central Point's plate is 210 to 265 px, so the
  labels drawn after an answer in plate units (lengths, "you", "best", the Map's values; 12 to 13 units, about 14 px
  on a 360 px phone) come out at about 9 to 12 px there. fit.py measures items before the answer, so it does not see
  them; the ring numbers (before the answer) are scaled since 0c32289. The same numScale could serve those labels.
- Motion Graphs' strobe answers with three rows of numbers above the track bring the top number close to the
  option's key number (1 to 4) in its corner; the key numbers show only with a keyboard, so phones do not see it.

## Requests (docs/dev/v1.3/requests.md)

See that file (P2-C lines).
