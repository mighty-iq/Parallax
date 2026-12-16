# MIX: "Your Train mix" (v1.3, before the release)

Builder MIX. Scope and acceptance: docs/dev/v1.3/MIX.md. This note: 2026-12-16 08:36 UTC.

## What was built (commit 3c4ac18)

**Engine** (js/engine/trainmix.js, `PX.engine.trainmix`; pure, Node-tested). The setting `settings.trainMix` is
null (no setting: every choice deals exactly as before) or `{ off: [exId], forms: ['exId:variant'] }`.
- One gate: `schedule.auto(rec, def, now)` adds `E.trainmix.inMix(rec, def)` (true without a setting). So Train,
  Today's plan (a Train plan on a copy of the record), the beginner order (choose() skips what is off; the order
  itself is unchanged), Path without a chosen exercise and the mode suggestions (modes.suggest) never deal a
  switched-off exercise. Explicit picks (a pin, "Train, with X as focus", a chosen Path, Free play, Section, a
  practised check task) never ask; the Daily, the Climb and the Spatial Check never read the record's mix.
- Forms (`FORMS`: Orient `scene` = the 3D board, dealt by the bets `look` layer; Knots `ring`, in its trainVariants).
  A form switched off is never dealt in Train or Path, by any route: schedule's `lruVariant` (a stage-1 run never
  opens on it), modes' `autoFilter(def, extra, rec)` (the record now passed at the five Train and Path call sites,
  rechecks and fallbacks included; dims.js calls it without the record, unchanged), plateau's variants
  (`playerVariants`: a variant swap or "new variant" change never names it; without this the swap would pick it,
  as the least used), bets' pick hook (no look item when the board is off), and a pick hook `trainmix.forms` at
  order 89 that removes the form from whatever filter an earlier hook set (a plateau's wider mix) and falls back to
  the Train variants without it. Order 89, not last: dims.scoped (90) stays the last hook (dims-scoped.test asserts
  it), and no switchable form has scoped cells, so the two never act on one exercise. Free play is untouched.
- The DAT-style formats and the focus are one setting: a format is on when `patFocus` is on and it is not in `off`;
  the focus on with every format in `off` counts as all on (so the focus's own switches in Settings and the Library
  keep working); turning a format on with the focus off turns the focus on and puts the other five in `off` (they
  stay as they were shown: off); turning the last one off turns the focus off. The focus keeps its history entry
  (overlap.js `setFocus` when loaded, else the same two writes).
- Guard: `MIN` 3 exercises on, counting the DAT-style formats the focus adds; `set()` refuses a change that leaves
  fewer (`{ ok: false, why: 'min' }`), `guard()` names the locked switches, `can()` answers for an All off. Rest days
  and test pauses do not count: three on and two paused gives a one-exercise Train plan that runs.
- Events: kind `mix` (owner MIX): `{ off: [ids and form tokens], on: [...], n: exercises on after it, src:
  settings | library | focus }`, exId set when one exercise changed. A DAT-style focus switch made elsewhere is a mix
  event too (`focusEvent`, called from the UI on bus 'settings' patFocus). The store's repair (`fix`) keeps ids
  (a newer build's survive a round trip) and only the forms FORMS lists; empty lists are null.

**UI** (js/ui/trainmix.js, css/trainmix.css).
- Settings, section "Your Train mix" (`data-section="trainmix"`, hook order 42, after the Spatial Check's section,
  right above DAT-style formats). A summary ("18 of 24 exercises on." plus, for a new player, that the 6 DAT-style
  formats are opt-in), and "Choose exercises", which opens the list (closed by default so Settings stays short;
  `settings?section=trainmix` opens it there). Groups: Progress's (each exercise under its main ability, names and
  order from `PX.ui.progress.ABILITY` / `NOT_GV`, now exported; Gv first, then "Also trained, not among the CHC Gv
  narrow abilities:"), then "DAT-style formats" with its one-setting line and the ADA line. Each group: "N of M on";
  All on and All off in groups of two or more (Visualization 6, Navigation 3, DAT-style 6; the others hold one
  exercise each, where the switch is the group). Each switch: the exercise name and the Library card's line
  (`PX.ui.exinfo.entry(id).blurb`). Under Orient "3D board" (says it is a bet trial, about 3 in 10 Orient items
  in Train and Path while it runs, and that off you leave that comparison and the switch is logged; the share comes
  from `config.bets.lookShare`), under Knots "Rope through a ring".
- Guard: the locked switches are disabled and say "Locked"; one line under the summary says why and points to Free
  play and Path; an All off that would leave fewer is aria-disabled; the change that locks them and any tap on a
  locked control show the same line as a toast. (A first version repeated the line in every locked group: three
  copies in a row when the last three sit in one-exercise groups; dropped after looking at the screenshots.)
- The exercise page: "In your Train mix" at the end of the Practise panel (library.js renderExercise), with the
  form switch on Orient's and Knots' pages, the guard line under the switch when it is locked ("To train Spin alone,
  use Free play or Path above"), and "Your Train mix in Settings". A change redraws the page (its tags follow) and
  puts the focus back on the switch. Library cards and the page's tags say "not in your Train mix" for an exercise
  the player switched off (a DAT-style format only while the focus is on).
- Small joins: play.js homePlan's cache key includes the setting (Today's plan follows at once); home.js's
  "nothing to plan" line names the mix; the DAT-style focus switches drawn elsewhere follow a change the mix made.

**Files**: new js/engine/trainmix.js, js/ui/trainmix.js, css/trainmix.css, tests/node/mix.test.mjs,
tests/node/fixtures/mix-picks.mjs, tests/node/fixtures/mix-baseline.json, tests/e2e/mix.py; changed
js/engine/schedule.js (auto, lruVariant), js/engine/modes.js (autoFilter + 5 call sites), js/engine/bets.js (look),
js/engine/plateau.js (playerVariants), js/ui/library.js (stateTags, Practise panel), js/ui/progress.js (export),
js/ui/play.js (plan cache key), js/ui/home.js (one line), index.html, tests/dev/harness.html (engine list, as
harness_rotate.py checks), tests/node/run.mjs (manifest, WEIGHTS).

## Tests

- **No setting deals as before**: fixtures/mix-baseline.json holds the first 200 Train picks ([exId, key, seed, kind,
  layer]) of four fixed simulated players (a new record; the DAT-style focus on; Train with Orient as focus and with
  Knots as focus, the bet trials left so the board runs), written with fixtures/mix-picks.mjs on 68f70ed (the RC2
  app) before any change. With the mix loaded they are identical with no setting, with null and with an empty mix;
  the baseline holds ring items, board items of the look layer and DAT-style formats.
- **Node** `tests/node/mix.test.mjs`: 100/0 (about 4 s; WEIGHTS 6): the gate over 14 days of Train, 20 days of
  Today's plans, the beginner order, Path without a pick, suggestions, the focus's own rule (patPick); explicit picks;
  the Daily, the Climb and the Spatial Check identical with 15 exercises and both forms off; ring and board never
  dealt in Train, a chosen Path, a forced earlier hook, a plateau change, lruVariant, autoFilter; Free play deals both;
  the guard with and without the focus, a test pause leaving one; the focus and group as one setting with its history;
  events, repair, reload, backup (carries it), community export (events yes, settings no), a broken import.
- Node files the change touches, on the final engine: 33 files, 3,916 checks; the one failure was dims-scoped's
  "dims.scoped runs last" while the forms hook sat at order 95 (moved to 89; dims-scoped 29/0, mix 100/0 after);
  motiongraphs 116/0, otherway 111/0; patviews 229/0 alone (693 s; one CPU-timing check, 61.7 ms against 60, had
  failed while the browser suite ran beside it). Then on the final engine (hook at 89): engine, engine-v11,
  engine-v12, engine-w2, bets, plateau, dims, dims-scoped, layers-orient, wave3, game, daily, mix: 2,396/0.
- **Browser** `tests/e2e/mix.py`: 88/0 at 390 × 844 (touch), 1366 × 768 and 360 × 640 (no sideways scroll, every
  control in the section and the page block at least 44 px): placement, groups and names from the code, counts,
  card lines, All on / All off with their events, the guard (Locked, the line, the toasts, an aria-disabled All off),
  Form on turning the focus on (Settings' focus switch follows; its history entry), the focus switched off and on
  below (the list follows; the mix event), a Train session dealing only what is on, the page switch (tag, event,
  focus kept), the page guard, the board and ring switches on their pages and in Settings, the Library card tag, no
  console errors. Screenshots looked at (tests/e2e/out/mix/).
- Reruns: check 111/0, play 328/0, flows 72/0, practise 57/0, overlap 58/0, variants 7/0, harness_rotate 91/0,
  shell 274/0, screens 388/0.
- Single file: `node tools/build-single.mjs --out` a scratch path inlines the new files (6,336 KiB). dist/Parallax.html
  is not rebuilt here (the release step).

## Proposed DECISIONS line

2026-12-16 — "Your Train mix" (MIX.md; the owner's request of 16 Dec): a player may switch training exercises, and
two forms Train deals by default (Orient's 3D board, a bet trial; Knots' ring), out of every automatic choice. One
gate (schedule.auto through E.trainmix.inMix); a form is kept out by lruVariant, modes' autoFilter with the record,
plateau's variants, the bets look hook and a pick hook at order 89 (dims.scoped stays last; no switchable form has
scoped cells). Explicit picks, Free play, the Daily, the Climb and the Spatial Check unaffected. At least three stay
on, counting the DAT-style focus; rest days and test pauses do not count (Train runs with what is left). The
DAT-style group and the focus are one setting (focus on with every format off = all on; a format on turns the focus
on and leaves the others off; the last off turns it off). Every change is a 'mix' event, so pooled exports can leave
out the periods without the board. Groups are Progress's main-ability groups; the list waits behind "Choose
exercises"; the section sits above DAT-style formats (Measurement week keeps its place after Training, as check.py
asserts). A record without the setting deals exactly as RC2 (mix-baseline.json: 4 × 200 Train picks from 68f70ed).

## Texts the lead adds

**CHANGELOG (1.3.0)**:
- **Your Train mix:** Settings lists every training exercise, grouped by the ability it trains, each with a switch
  and its one-line description; each group says how many are on and has All on and All off. Switched off, an
  exercise stays out of Train, Today's plan and the beginner order, and stays in the Library, Free play and Path;
  the Daily Challenge and the Climb stay the same for everyone. The same switch is on each exercise's page ("In your
  Train mix"). Orient's 3D board, a bet trial, and Knots' rope through a ring have switches of their own; switching
  the board off takes you out of that comparison, and the switch is logged so pooled exports can leave those weeks
  out. The DAT-style formats are one more group: turning one on turns the DAT-style focus on. At least three
  exercises stay on; Free play and Path train one alone. Nothing changes until you use it.

**Guide** (the Settings/Train part and "What's new in 1.3"; a figure: tests/e2e/out/mix/open_390.png or a
shots.py entry for `settings?section=trainmix`):
> Your Train mix (Settings). Train picks your exercises for you; this is where you choose which ones it may pick.
> The list groups the exercises as Progress groups abilities, with a switch and a one-line description for each,
> and each group has All on and All off. An exercise you switch off leaves Train, Today's plan and the order for new
> players, and stays in the Library, Free play and Path; the Daily Challenge and the weekly Climb stay the same for
> everyone. Two forms have their own switch: Orient's 3D board, one of the bet trials (switched off, you leave that
> comparison, and the switch is logged so the pooled data can leave those weeks out), and Knots' rope through a
> ring. The DAT-style formats are one more group, and the same setting as the DAT-style focus. At least three
> exercises stay on; to train one exercise alone, use Free play or Path on its page.

**CLAUDE.md map** (lead's file): js/engine `trainmix.js` (1.3: "Your Train mix": exercises and forms a player
switched off, joined in schedule.auto, lruVariant, modes' autoFilter with the record, plateau's variants and the bets
look hook; the guard; 'mix' events); js/ui `trainmix.js` (the Settings section and the exercise page's switch);
css `trainmix.css`.

## Not done here / open

- dist/Parallax.html, the guide, its PDF and figures, CHANGELOG, DECISIONS, STATE, VERIFY: the lead's.
- Keyboard: a locked switch is disabled, so Tab skips it (screen readers still read it in browse mode; the line under
  the summary says why). An aria-disabled switch that stays focusable would be the next step if wanted.
- The DAT-style focus hint in Settings ("Adds the DAT-style formats … to Train") reads as all six; with some formats
  switched off it adds the ones on. One clause there would say it, if the lead wants it.
- tests/node/run.mjs WEIGHTS gives patviews 26 s; it takes 500 to 700 s now (here and in the RC's full run), which
  unbalances the CI shards. Not changed here.
