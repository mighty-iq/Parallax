# v1.3: "Your Train mix" (the owner's request of 16 Dec, before the release)

A player compared Parallax with a relational reasoning trainer whose settings let the player pick which kinds of
question appear: grouped switches with "N of M on", All on / All off per group, and one line under each switch saying
what it does. Parallax lets a player pick one exercise (Free play, Path, the Library) but not which exercises Train,
Today's plan and the beginner order deal. This adds that choice without changing anything for a player who never
opens it.

## Scope
1. **Exercises in Train.** Settings gains a section "Your Train mix": every training exercise as a switch, grouped
   the way Progress groups abilities (the groups and names come from the code, e.g. js/ui/progress.js, not from this
   file), each group with "N of M on", All on and All off, and under each switch the exercise's one-line description
   (the Library card's line). The DAT-style formats are one more group, off by default as now: the group's switches
   and the existing DAT-style focus are one setting seen two ways (turning any DAT-style format on turns the focus on;
   the focus's own switch, Settings and its history entry keep working).
2. **The same switch on each exercise's Library page** ("In your Train mix"), so a player can change it where they
   read about the exercise.
3. **Forms Train deals by default can be switched off:** Orient's 3D board (dealt as a bet trial, the `look` layer)
   and Knots' rope through a ring. A switched-off form is never dealt automatically; Free play still offers it. The
   board's switch says that it is a bet trial and that switching it off takes this player out of that comparison;
   the switch is logged so pooled exports can leave those periods out.
4. **Guard:** at least three exercises stay on (counting what the DAT-style focus adds); the switch that would leave
   fewer is disabled with one line saying why and pointing to Free play or Path for training one exercise alone.

## Rules
- One gate: js/engine/schedule.js `auto(rec, def, now)` already decides every automatic choice (Train, Today's plan,
  the beginner order, Path without a chosen exercise); the mix joins it there. Explicit picks (Library, Free play, a
  chosen Path, Section, pins, a practised check task) are never filtered. The Daily and the Climb deal the same seeded
  challenge to everyone and ignore the mix. The Spatial Check is unaffected.
- Since 1.4 `keep()` also drops a form with no setting to deal (`def.excludes`: Spin's pick), unless the player's
  elite levels deal it and have joined.
- With no mix setting stored, everything deals exactly as before (same items for the same seeds).
- Every change goes into the events table (what: 'mix', the ids switched off and on), and the setting rides in
  backups; the community export carries the events as it does today.
- If rest days from a plateau change or a test pause leave fewer than three exercises, Train still runs with what is
  left (no dead end); the guard only limits the player's own switches.
- Texts follow CLAUDE.md rule 2. Keyboard and 44 px targets; no new colours.

## Acceptance
- Node: a new test (tests/node/mix.test.mjs) covers the gate (Train, Today's plan, beginner order, Path without a pick
  never deal a switched-off exercise or form over many sessions; explicit picks still do), the guard's count with and
  without the DAT-style focus, the focus and group as one setting, the events, and that a record without the setting
  deals exactly as before (a fixed seed's first 200 Train picks unchanged).
- Browser: a new tests/e2e/mix.py at 390 × 844 and 1366 × 768: the section's groups, counts, All on / All off, the
  guard, the Library page switch, a Train session dealing only switched-on exercises, the board and ring switches,
  no console errors; screenshots looked at. fit.py for Settings at 360 × 640.
- Rerun what the change touches (schedule, bets, modes, the Today plan tests, check.py, play.py, flows.py, practise.py).
