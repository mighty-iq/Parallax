# P3-I: Pen in mind (EX-24, experimental), v1.3 part 3

Builder P3-I. Scope: docs/dev/v1.3/PART3.md ("P3-I"); design: docs/research/v1.3/R3-new-exercises.md §4.4 (with §4.1–4.3, §5, §6). Started 2026-12-10 22:30 UTC; this note written 2026-12-10 23:27 UTC.

## What was built

An invisible pen moves on a dot lattice (5, 6 or 7 dots a side, the start ringed). Its moves come one at a time on a card above the dots, an arrow and a count (→ 2), each for 80 % of its slot (2.0, 1.5, 1.1 or 0.8 s), then a blank; a 1.2 s lead-in before the first and a 0.7 s hold after the last. The pen and its line are never drawn. Then one question:

- **shape** (trained): which of four drawings did the pen make? (four options, chance 1/4)
- **cross** (trained): how many times did the line cross or touch itself, 0, 1, 2 or 3? (chance 1/4)
- **where** (Try 1–2 and Free play): tap the dot the pen stopped on (or arrow keys and Enter; chance 1/dots)

Bet `load`; ability `IM`; cell intrinsic-dynamic; `experimental: true` (name "Pen in mind (experimental)", the Library's note). Not in the Daily, the Climb or the Spatial Check (checked in its node test).

Files (mine): js/ex/penmind/{gen,learn,view}.js, css/ex/penmind.css, tests/node/penmind.test.mjs, tests/e2e/harness_penmind.py, this note. Shared, small edits: index.html (four lines), js/ui/library.js (variant names, NEW_IN, the experimental note, three setting phrases), js/ui/overlap.js (a near-format note and a helper kind) and tests/node/overlap.test.mjs (the kinds list), tests/dev/harness.js (layoutFor items), tests/e2e/fit.py (sideways list, the question line as a stimulus).

### The walk and its rules (gen.js)
Moves alternate between across and up-down, 1–3 dots each, on the lattice; no stretch between two dots is drawn twice and the line never ends on its start, so wherever it meets itself it does so at a dot, as a visible + or T, and a dot is met at most twice. The crossings count is the number of dots met twice. The validator replays the moves on its own grid (lib.trace), independent of the generator's incremental walk (lib.randomWalk); the node test checks they agree on 6,000 walks.

### Where the build departs from R3 §4.4, and why
1. **The drawings' choice points are exchanges, not "one move mirrored, one move a dot longer".** The note's choice points give each of the four drawings its own end point, so a running tally of the pen's position (the tally the strategy cards teach for the end point) would decide every drawing item, against the note's own risk 2. Here each choice point exchanges two moves on one axis: a flip (two moves of equal length in opposite directions: the stretch between them moves to the other side) and a length swap (two moves the same way with different lengths). Exchanges keep the end point, the total length, the number of lines and the lengths and directions used; a pair of choice points is kept only where all four drawings fill the same box on the lattice. The 2 × 2 structure stays (each drawing one exchange from two others and two from the third), and the key is drawn after the four drawings, so stem-blind solvers sit at chance.
2. **No flip keeps the box below seven moves** (a flipped stretch needs room on both sides; shown in this note's simulation and true for every walk at 4–6 moves), so from four to six moves the drawings are two length swaps: they share every turn and differ in where the corners fall. From seven moves on, the first of 30 walks that allows a flip with a length swap is taken: 40–59 % of drawing items have a flip.
3. **Moves 4–9, not 3–9**: four is the fewest that gives four drawings with the same end and box. Try 1 has four moves with the first one drawn.
4. **Crossings have three more moves than the setting (7–12).** A line needs four moves to meet itself and more to meet itself three times; the count 0–3 must be balanced at every level, so the count is drawn first and the walk after it. To keep the cheap cues R3 names from telling the count, each item also draws a cell of lib.CELLS (reversals, a span of start-to-end distances, a span of box areas, from 100,000–200,000 of the generator's own walks per length and lattice, where every count holds at least 0.08–0.2 %), by weight, never by count. The Library's setting words say "5 moves (8 when counting crossings)".
5. **The end point is out of trainVariants.** R3 keeps it to the starter band because a tally solves it at any length; the engine has no per-level variant filter, and a first-stage Train run takes one variant for up to twenty items, so the end point is the tutorial's question (Try 1, 2) and a Free play pick.
6. **No draw (production) variant yet.** R3 lists it as a layer; it can be appended later (variants are append-only, no version bump needed) with layers.produce.

### Difficulty (hand-set; pooled exports refit it)
base −2.2 (the four-move drawing item at 2 s, five dots: about 90 % right at θ = 0 against chance 1/4), +0.4 a move, +0.45 a pace level, +0.15 a lattice level, crossings +0.6; the end point as the drawings. Range −2.2 to 2.05 (4.25 logits). estMs = the lead-in, the moves, the hold and an answer (4.5 s drawings, 3.5 s counts, 3 s the end point).

### The view
Stem+options; the end point takes its own input on the dots (layoutFor → custom, collect: tap a dot to move the ring, tap it again or "This dot"; arrows and Enter). present() times the moves itself from the paint of the first frame and resolves with the paint of the question's frame (the answer clock), keeping its largest frame gap for the player (exposure(): over 100 ms voids). While the moves play a drawing item's grid is not laid out (the dots take its room) and a count item's numbers are veiled; at the question a drawing item's dots give way to its four drawings in one frame. A pause freezes the moves. Changes come at most every 0.8 s and nothing moves, so the stimulus needs nothing for reduced motion. Show me replays the moves with the pen drawing (on the dots, or in the key drawing's own cell for a drawing item, where a wrong pick's other lines are dashed); the Watch plays the moves with the pen drawing, then the same moves with the pen invisible, then the line and the answer (a drawing item shows its four drawings small under the dots until then). Sideways phones: the dots fill the left column; a drawing item's question takes the whole width with its drawings in one row.

## Commits
bc6dc42 (gen, learn) · eee97a7 (harness layoutFor) · e613332 (view, css, node test) · 998637a (index.html, fit.py list, wrongResponse, desktop board) · 5fc5f2a (Library, overlap) · ccd16ec (harness test, sideways and Watch layout, fit.py question line).

## Tests and results (2026-12-10, on this tree)
- node tests/node/run.mjs penmind: 129/0 in 29 s (10,152 items over all 216 combinations: every one valid and solved, no fallback, deterministic, the key the only right answer, malformed answers wrong; the key drawing's slot and the crossing counts spread evenly; fallbacks valid everywhere; p95 CPU under 20 ms at every question's hardest settings; not in the Daily, the Climb or the Check).
- Shortcut solvers (chance + 10 over the pool and at every level of every dim): drawings oddOneOut 25.6 %, mostAlike 24.4 %, closestPair 24.5 %, end point / box / lines / total 25.0 % (by construction); crossings, learned on a separate pool per length and lattice: moves 24.9 %, reversals 25.7 %, displacement 25.0 %, area 29.5 % (34.5 % at seven moves on one run, under the 35 % bound), total length 27.6 %, reversals with displacement 25.4 %; end point near the start 3.3 %, centre 3.3 %, the corners on the largest move's side 2.5 %, the last move alone 3.3 %.
- Reported, not bounded (partial memories of the moves): directions alone 25 % at 4–6 moves, 35–40 % at 7–9; lengths alone 100 % at 4–6, 71–80 % at 7–9; the first and last moves 100 % at 4, 44–55 % at 5–9. See the proposed DECISIONS line.
- node shortcut-levels (PX_SHORTCUT_IDS=penmind): 4/0 (the partial memories reported as info).
- node overlap 162/0; sw, section, formats 672/0 with mine; with every exercise loaded after the last commit: bets, daily, engine, engine-v11, engine-w2, formats, game, layers-offscreen, overlap, practise, rebase, rebase-builds, record4 2,371/0.
- e2e harness_penmind.py: 194/0 (phone 412 × 880 touch and desktop, light and dark; four cases; keyboard and pointer/tap answers; reveals; show me; real speed: one move at a time, nothing answerable, grid not laid out / veiled, exposure within 60 ms of plan; reduced motion shorter; pause, step, replay; the Watch; Try 1's assist; the rules pictures; sandboxed srcdoc; no console errors).
- e2e fit.py --ex penmind at 360x640, 390x844, 844x390, 640x360, 1366x768: 19/19 (30 items at 360 × 640 with the Watch, Your turn and the four Try items).
- App smoke (Free play, all three questions, phone and desktop; Watch to Your turn): no errors. Screenshots looked at: tests/e2e/out/penmind/, tests/e2e/out/fit_penmind/.

## Proposed DECISIONS lines (for the lead)
- 2026-12-10 · Pen in mind (EX-24, P3-I): the drawings' two choice points are exchanges of two moves on one axis (a flip, a length swap) kept only where all four drawings share their end point, box, length and number of lines, instead of R3 §4.4's "one move mirrored, one move a dot longer", which gave every drawing its own end point, so that a tally of the pen's position decided every item (R3 §4.4 risk 2). Below seven moves no flip keeps the box, so there the drawings differ in where the corners fall only.
- 2026-12-10 · Pen in mind: rule 5 for the drawings bounds the cheap cues (odd one out, most alike, closest pair; the end point, box, number of lines and length of the moves); partial memories of the moves (their directions, their lengths, the first and last moves) are reported per level, not bounded: each is part of the moves themselves, as remembering the moves in words is, and the strategy cards teach a count as a way in (R3 §4.4: a tally is a strategy, not a shortcut). Lengths alone pick the drawing at four to six moves.
- 2026-12-10 · Pen in mind: the crossings question has three more moves than the setting (7–12; a line needs four moves to meet itself), its count drawn first and balanced at every level, and each item drawn inside a cell of reversals, start-to-end distance and box area where every count is common (gen.js CELLS), so those cues carry about no information about the count (25–30 %).
- 2026-12-10 · Pen in mind: the end point question is taught in Try 1–2 and playable in Free play, out of trainVariants (R3 §4.4 keeps it to the start because a tally solves it; the engine has no per-level variant filter).
- 2026-12-10 · Pen in mind: four to nine moves (R3 §4.4 proposes three to nine): four is the fewest that gives four drawings with one end and box; difficulty hand-set (−2.2 base, +0.4 a move, +0.45 a pace level, +0.15 a lattice level, crossings +0.6), for pooled exports to refit.
- 2026-12-10 · Pen in mind is a near format in the test-overlap notes (following a line on a grid in your head is a task of imagery research, R3 §4.3); no test is named.

## Guide text it needs (draft for the texts agent; numbers from the code)
**Pen in mind (EX-24, experimental): imagery.** An invisible pen starts on the ringed dot of a lattice of 5 to 7 dots a side. Its moves come one at a time, an arrow and a number of dots (→ 2 is two dots to the right), every 2 to 0.8 seconds, and the line is never shown. Then a question: which of four drawings the pen made, or how many times its line crossed or touched itself (0 to 3). The tutorial starts with where the pen stops. Settings: 4 to 9 moves (crossing items have three more), the pace, the lattice. The four drawings always start and end on the same dots, fill the same space and have the same length, so a count of where the pen went never picks one alone; picturing the line, or holding the moves themselves, does.
*Why:* building a figure from input that never shows it and then inspecting it is the line-pattern task of the imagery-quality factor (Burton & Fogarty 2003), which correlated .52 to .72 with the spatial factors; image generation from verbal directions predicted spatial tests (Poltrock & Brown 1982). Every other exercise in Parallax shows the figure it asks about; this one asks you to make it. *The bet: load* (more moves, less time). *Experimental:* no study has yet shown that practising imagery tasks changes imagery itself (five days of imagery practice left imagery strength unchanged and improved metacognition, Rademaker & Pearson 2012), and people with little or no visual imagery solve such tasks with counts as accurately (Suggate, Milton & Tree 2026); both routes work here. Its learning curve goes into the pooled exports. Overlap: following a line on a grid in your head is a task used in imagery research.
Figures wanted: a drawing item's four drawings; a count item's reveal with the crossings ringed.

## Left or open
- Today's catalog line and the test weight: requests.md (2026-12-10 23:27 UTC).
- A fresh-player run (the two-minute start; the lead's).
- The draw (production) variant (R3 §4.4), not built.
- The dev harness's Demo presents the item before the demo (it does not set ctx.demo as the player's Watch does), so there the moves play once at speed before the Watch; Homing and Reckon behave the same there. Optional request.

## The lead's rule-5 request (direction-only drawings), measured 2026-12-10 from 23:38 UTC
The lead asked for drawings that share the key's ordered move lengths and differ only in directions (sign changes of a set of moves on one axis whose sum is zero: a flip of two equal opposite moves, the mirror of an axis whose net move is zero, and the like), keeping the end, box, length and lines rules, redrawing where no set is found. Scratch scripts in /tmp/p3i (dironly.mjs, dironly2.mjs, mixed.mjs, optc.mjs), on the generator's own walks; no app file changed.

**With the end and box rules kept, the construction fails outright below eight moves.** Walks (about 2,000 per cell) that admit two disjoint direction-only changes with all four drawings clean, distinct and in the same box:

| moves | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|
| 5 dots | 0 % | 0 % | 0 % | 0 % | 0.27 % | 0.27 % | 1.31 % | 2.37 % | 2.74 % |
| 6 dots | 0 % | 0 % | 0 % | 0 % | 0.19 % | 0.38 % | 1.70 % | 1.71 % | 2.64 % |
| 7 dots | 0 % | 0 % | 0 % | 0 % | 0.13 % | 0.61 % | 1.38 % | 2.61 % | 4.90 % |

Why: changing the signs of a zero-sum set of moves reflects the stretch between them; the box stays only where the rest of the walk already reaches past that reflection on both sides. With two moves on an axis (four moves) a flip always moves the box, and two flips would also close the loop (the line would end on its start); with three moves on an axis, every two-move flip moves the box too (checked case by case), so at least four moves on one axis and room around them are needed. **So the earliest starter band this construction could have is about ten moves** (eight is possible but one walk in 160–770; ten to twelve moves are 20–30 s of moves at 2 s a move).

**Without the box rule** it exists from five moves (four is impossible: both axes would cancel), but the running extent then picks the drawing: 100 % at five moves, 93–97 % at six, 78–92 % at seven to nine (the box size alone 25–67 %), against lengths alone 25 % and directions alone 100 % by construction.

**What can hold at the same time.** Below seven moves no flip keeps the box (above), so with the box rule every drawing item there differs in lengths only: the digit string decides, and nothing else can be built. From seven moves a flip plus a length swap exists in 1.2–15 % of walks, enough to require it in every item (optc.mjs, 150 items per cell at 7–12 moves and 5–7 dots: no failure, CPU p95 0.5–3.0 ms): lengths alone 50 %, directions alone 50 %, the first and last moves 39–48 %, every cheap cue (end, box, length, lines, odd one out, most alike) at 25 % by construction. Each partial memory then settles one choice point of two, so none decides, and none is within chance + 10.

**Options for the lead**
- A. As built: lengths decide at 4–6 moves (100 %) and pick 71–80 % at 7–9; extent 25 %.
- B. Direction-only drawings without the box rule, from five moves: lengths 25 %, extent 78–100 %.
- C (recommended). Drawing items from seven moves, as the crossings (the setting plus three, 7–12), every one with a flip and a length swap: lengths 50 %, directions 50 %, first and last 39–48 %, extent 25 %. The trained questions then start at seven moves (14 s at 2 s a move; the end-point question stays the gentle entry in Try 1–2 at four moves); the starter band is the seven-move level. About 30–45 minutes to build: countOf, MIX_TRIES with a redraw instead of a length-only fallback, the validator's kind check, Try 3 and the drawing Watch at seven moves, the tests' expectations, the Library phrase ("4 moves (7 for drawings and crossings)").
- D. Direction-only drawings with the box rule from ten moves (10–15): lengths and extent 25 %, directions 100 %; rare, atypical walks and long items.
