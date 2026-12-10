# P2-R: v1.3 part 2, Reckon (three items)

Started 2026-12-10 19:30 UTC. Scope and acceptance: docs/dev/v1.3/PART2.md, section P2-R. Files: js/ex/reckon/*,
css/ex/reckon.css, js/ex/homing/view.js, css/ex/homing.css, js/ui/progress.js (a new Reckon section only),
tests/node/reckon*.test.mjs, tests/e2e/harness_reckon.py and harness_homing.py, the 640 × 360 size in
tests/e2e/fit.py for Reckon and Homing.

## Plan (in order)
1. Item 3, sideways phones from 640 × 360: Reckon and Homing fit without a scroll (CSS of the first-person kit).
2. Item 1, the later rungs (note docs/research/v1.2/N1-reckon.md §4.1–4.3, §6 #12–14, addendum A3), version 4.
3. Item 2, the drift trend on Progress (N1 §4.4).
4. Harness tests, fit.py at the five sizes, this file's final notes.

## Log
- 19:40 UTC: fit.py at 640 × 360 before any change: Homing 0/1, Reckon 0/2 (Confirm 44 px below the screen; Walk,
  Back and Here 37 px below). Cause: at 640 px the side column is under 18.5rem, so the larger-text container query
  stacks the circle over the four buttons; and Reckon's portrait rule for walks back (max-width 42rem) also applies
  at 640 px wide.
