# Variety: Rotate's new figure kinds (1.4, part C)

Written 2026-12-18 by the lead from docs/research/v1.4/R-items.md §2 and §9.4 (design and sources) and DECISIONS
17 Dec (what is deferred). Form's new solids went into Form's elite band (ELITE.md, R-items §9.3).

## Decisions
- **Three new kinds of Rotate figure, in this build order:** bent tubes (the cube figures' skeleton drawn as a smooth
  tube: same arms, same validator, no cubes to count), branched blocks (a cube figure with one side branch), and
  ball-and-stick figures (balls at the joints, sticks between them, all one colour). Hands, bodies, everyday objects,
  patterned or lettered faces, axes, arrows and angle labels stay out (R-items §2.3, §8, §9.1).
- **Each kind is a form of Rotate** with its own Watch and Try (the two-minute start), on the same rating, switchable in
  Your Train mix like Knots' ring (the sub-switch pattern in js/ui/trainmix.js), and dealt as a share of Rotate's Train
  items (start at one in four, logged per trial as the figure kind so pooled exports can test the variety bet,
  R-items §9.7). The same/different and pick variants work with every kind.
- **Unchanged:** ordinary cube items, the Daily and Climb pools and fixtures (epochs freeze Rotate as it is), the
  Spatial Check (Cube Match must not be trained: no faces with patterns), Rotate's elite band (EL's work: kinds may join
  elite only after their own validation, not in this part).

## Builder RK: files
js/ex/rotate/* (gen.js: the kinds' generators, validators and shortcut solvers; learn.js: the kinds' Watch and Try
texts and tips; view.js: drawing tubes and balls with the shared renderer, js/core/stage3d.js, inside one WebGL
context), css/ex/rotate.css, the Train mix sub-switch (js/engine/trainmix.js, js/ui/trainmix.js: a few lines),
tests/node/rotate*.test.mjs (new files for the kinds), tests/e2e for Rotate's kinds and fit at 360 × 640,
docs/dev/progress/RK.md, DECISIONS (append), docs/dev/v1.4/requests.md (append).

## Acceptance
- ≥ 10,000 seeds per kind and variant: one right answer, mirror foils checked for chirality (no figure equal to its
  mirror after any turn), every option visibly different at phone width, no fallbacks.
- Shortcut solvers within chance + 10 per kind and level (rule 5), including tube-specific cues (silhouette, end
  shapes, bend count) and ball-and-stick cues (ball count, longest stick).
- The Daily and Climb tests and digests unchanged; Rotate's elite tests still pass.
- Browser: each kind's Watch and Try, a scored item, fit at 360 × 640 and 1366 × 768, keyboard play, the Train mix
  sub-switch; a fresh-player run per kind follows in the verification round.
