# v1.3 part 3: scope, owners and acceptance

Written 2026-12-10 from research R3 (docs/research/v1.3/R3-new-exercises.md, R3-orient-3d.md, R3-knots-3d.md; DECISIONS 10 Dec). Part 3 adds three exercises for abilities Parallax does not train yet, a 3D tabletop form of Orient and Knots' 3D and ring ideas. Builders start as slots free up (at most four agents at once, with part 2's), in this order: P3-G, P3-K, P3-O, P3-S, P3-I.

Exercise codes: Steer is EX-21 (part 2, P2-R), Glimpse EX-22, Routes EX-23, Pen in mind EX-24 (the registry refuses a duplicate code).

## Rules for every builder

The rules of docs/dev/v1.3/PART1.md "Rules for every builder" hold; progress notes go to docs/dev/progress/P3-<your name>.md and requests to docs/dev/v1.3/requests.md. A new exercise follows docs/dev/EXERCISE-GUIDE.md end to end: generator, independent validator, shortcut solvers bounded at chance + 10 on every pool (10,000 seeds or more), difficulty dims with a starter band, Watch, Try and Go with a two-minute start, rules card, tips, strategy cards, one transfer bet (`def.bet`), a Library page, harness and phone tests (fit.py at 360x640, 390x844, 640x360, 844x390 and 1366x768). Test hygiene (CLAUDE.md rule 3): the protected tests R3 names (the ETS kit's closure-speed and scanning tests, KABC-II's Gestalt Closure and Rover, the Hooper, Wechsler and Porteus mazes, a driving maze screen) are never copied; each new format gets an overlap note in js/ui/overlap.js saying what it shares with them. A new exercise stays out of the Daily and the Climb (their epochs' pools are fixed lists; check that this holds) and out of the Spatial Check. Progress's ability rows for the new factors are the lead's (js/ui/progress.js is shared): write what you need in requests.md. Shared files (index.html, js/engine/model.js, js/ui/overlap.js, js/ui/library.js): small edits, committed at once.

## P3-G: "Glimpse", closure speed (R3-new-exercises.md §2, proposal §2.5)

A named object from a brief, fragmented view, answered from four words, drawn from Parallax's own parametric icon set so exemplars always vary (the note's reason: learning stays with trained objects unless exemplars vary). Bet `variety`. Build the icon set first (original drawings, generated from parameters, enough categories and exemplars that no item repeats within a session), then the exercise. Cost L.

## P3-K: Knots, rings and 3D (R3-knots-3d.md §3 and §4)

In the note's order: rope through a ring (a sub-variant of link, reusing the ring loop and the link proofs); three rings ("which ring holds them"); a depth-sorted SVG tube renderer; the 3D "pull tight" Watch demo as keyframes computed offline and checked against strand passage; the mirror variant last and experimental (two same and two mirrors, so no odd one out). The tube look is a Free play look only (logged, unrated); the colour gradient a teaching aid only; Tuck and Hang not now.

## P3-O: Orient, the `scene` variant (R3-orient-3d.md §4)

The same pointing question and arrow circle on a square board of 3D landmarks seen at a slant; a camera-elevation dim from straight down to 32°, a figure at the stand point on the early levels; drawn in SVG from the validator's own projection; Show me rises to a view from straight above and never renders the stand point's own view. Keep View Match's look and picture-choice answer out (the note's main risk), and log scene exposure.

## P3-S: "Routes", spatial scanning (R3-new-exercises.md §3.4)

"Which letter does the shortest route pass?" on a street grid with barriers, checked by breadth-first search, with a wire-tracing first band. Bet `strategy`. Cost M.

## P3-I: "Pen in mind", imagery, experimental (R3-new-exercises.md §4.4)

Pen moves the player never sees on a dot lattice, then where the pen stops, which of four drawings, or how many crossings. Bet `load`, labelled experimental in the app and the guide (the note grades its transfer evidence D and names the aphantasia risk). Cost M.

## After part 3 (lead)

Progress's ability rows for the new factors; full node and browser suites; fresh-player runs of every new exercise and variant (phone and desktop); an independent review; the texts (guide pages, README, CHANGELOG, the Discord post); test builds as parts land; then the 1.3 release round with the owner's yes.
