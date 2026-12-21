> The contract between the parts of Parallax: runtime constraints, file layout, APIs and conventions. Every exercise, engine module and screen follows it. Paths are relative to the repository root.

# Parallax: architecture and contracts (for everyone who writes code)

Parallax is a static, offline web app that trains visuospatial ability. This file is the contract between the parts. If something here is unclear or wrong, report it instead of inventing a different convention.

## 1. Runtime constraints (non-negotiable)
- Must run from disk (`file://`), on GitHub Pages, as a single inlined HTML, and inside a sandboxed iframe (`srcdoc`, `sandbox="allow-scripts"`: opaque origin; `localStorage`, `history.replaceState` and downloads may throw or be blocked). Desktop and phones (Chrome, Firefox, Safari).
- Classic scripts only, on the `window.PX` namespace. No ES modules, no `import`, no `fetch` of local files, no Web Workers from files, no external network at runtime.
- `vendor/three.min.js` defines `window.THREE` (IIFE bundle of three.js, MIT).
- One WebGL context for the whole app (`PX.core.stage3d`). Option thumbnails are rendered through it and copied to 2D canvases. Never create a second WebGLRenderer.
- No routing through `history`; the route lives in memory (`PX.core.router`) and the URL hash is only a mirror inside try/catch.
- In a sandboxed srcdoc a relative `href="#x"` navigates the frame away, a link without a target replaces the app, and `target=_blank`, `window.open` and the async clipboard API are blocked (`execCommand('copy')` works). So: in-app navigation never uses `href`, only `data-go` handled by one click listener; external links (Discord) use `target="_blank" rel="noopener"` and are always shown as visible text with a Copy button next to them.
- Every storage access goes through `PX.core.store` (try/catch, memory fallback, visible warning).

## 2. Files
```
parallax/
  index.html                  links css, then scripts in the order of §3
  css/base.css                design tokens (light + dark), type, layout, components
  css/app.css                 the shell, Today, Settings, About, the welcome, the one-tap card, invites
  css/screens.css             Library, Progress, Log, Lab and other screens
  css/play.css                the player, summaries, Watch, Try, Go, the phone-fit variables (§6)
  css/section.css             Section practice (v1.1)
  css/playtest.css            playtest mode (v1.2)
  css/ex.css, css/ex/<id>.css exercise styles, each under .ex-<id>
  fonts/                      IBM Plex Sans 400/600, IBM Plex Mono 400/500 (woff2, OFL.txt)
  vendor/three.min.js         + vendor/LICENSE-three.txt
  js/core/                    px.js util.js rng.js bus.js timing.js clock.js keys.js store.js router.js svg.js ui.js stage3d.js
  js/engine/                  model.js estimator.js select.js staircase.js bandit.js schedule.js modes.js assess.js achievements.js streak.js daily.js stats.js merge.js section.js rebase.js pace.js (no XP)
  js/ex/registry.js           PX.ex.define / PX.ex.view / PX.ex.list
  js/ex/<id>/gen.js           pure: generator, validator, scorer, difficulty dims
  js/ex/<id>/view.js          DOM / 3D: drawing, input, reveal, show-me, demo
  js/ex/<id>/learn.js         tutorial steps, strategy cards, captions (data only)
  js/ui/                      welcome.js home.js settings.js overlap.js about.js library.js progress.js log.js lab.js share.js tour.js play.js section.js check.js playtest.js, then app.js
  tools/                      vendor-three.mjs build-single.mjs build-pdf.py shots.py sync-index.py privacy_check.py githooks/
  tests/node/                 run.mjs (vm loader) + *.test.mjs + sim.mjs
  tests/e2e/                  *.py (Playwright)
  tests/dev/harness.html      loads one exercise without the app shell, for development and tests
  docs/guide/                 guide.html + guide.css -> docs/Parallax-Guide.pdf
  README.md CHANGELOG.md LICENSE (MIT, code) LICENSE-GUIDE.md (CC BY-SA 4.0: the guide and the prose texts) CLAUDE.md
```

## 3. Namespace and load order
- `js/core/px.js` creates `window.PX = { version, core:{}, engine:{}, ex:{}, ui:{}, debug:{} }`.
- Every file is `(function (PX) { 'use strict'; /* … */ })(window.PX);` and attaches its API to PX. No other globals.
- **Pure files** (no DOM, no THREE, no timers): core/util, core/rng, engine/*, ex/registry, ex/*/gen.js, ex/*/learn.js. They must load in Node through `tests/node/run.mjs` (a `vm` context whose `window` is a plain object).
- Script order: vendor/three → core (px, util, rng, bus, timing, clock, keys, store, router, svg, ui, stage3d) → engine/* → ex/registry → every ex/*/gen.js → every ex/*/learn.js → every ex/*/view.js → ui/* (hooks first: PX.ui.hooks; then welcome: PX.ui.chimera; playtest.js just before app.js) → ui/app.js last (boots on DOMContentLoaded). An exercise that `requires` another (Reckon → Homing) loads after it.

## 4. Core APIs
- `PX.util`: clamp, lerp, round(n, dp), mean, sd, median, quantile, logit, sigmoid, deg/rad, deepCopy, fmtTime, fmtDate, uid(), and `fmtSecs(ms)`, the one answer-time format of every screen ('0.8 s', '12.4 s', '135 s'; v1.2, O5).
- `PX.rng(seed)` → `{ next(), int(a,b) /*inclusive*/, float(a,b), pick(arr), shuffle(arr) /*copy*/, chance(p), normal(), fork(label) }`. Seeds are uint32; `PX.rng.hash(...parts)` makes a seed from strings and numbers (cyrb53 or xmur3 → sfc32). Same seed → same sequence on every platform. Never use Math.random in pure files.
- `PX.bus`: `on(evt, fn) → off`, `emit(evt, data)`.
- `PX.core.timing`: `nextPaint() → Promise<DOMHighResTimeStamp>` (resolves in the rAF after the DOM change is committed, i.e. double rAF); `loop(fn(dtMs, now)) → stop` (pauses when the tab is hidden; dt is clamped to 100 ms); `monitor() → { stop() → {frames, medianMs, p95Ms, dropped, maxGapMs, stutter:boolean} }`. A frame is "dropped" when it is longer than 1.5 × the median frame time (do not use a fixed 16.7 ms: a quarter of smooth 60 Hz frames measure 16.8 ms). stutter = maxGap > 150 ms, or dropped > 15 % of frames, or a WebGL context loss during the phase (relaxed on 30 Oct: motion is time-based, so dropped frames never misplace objects, and the stricter rule voided most trials on slow devices). Exercises with fast motion add their own rule (Track: void when speed × maxGap exceeds 1.5 sphere diameters).
- `PX.core.keys`: layered handlers. `push({ '1': fn, Enter: fn, Escape: fn, … }) → pop`. Only the top layer receives keys. Inputs and textareas are ignored except Escape.
- `PX.core.store`: see §8.
- `PX.core.router`: `go(route, params)`, `current()`, `on(fn)`. Routes: home, play, library, exercise/<id>, section, progress, log, lab, settings, about. One delegated click listener handles `[data-go]` elements. Every change emits `route { cur, prev }` on PX.bus.
- `PX.core.clock` (1.1): the one active-time clock; pauses for the pause sheet, any sheet or dialog, a hidden tab and 60 s without input.
- `PX.core.svg`: `el(tag, attrs, children?)`, `svg(w, h, attrs)` (viewBox-based, scales to its box), `path(points, closed)`, `text(...)`.
- `PX.ui`: `h(tag, attrs, ...children)` hyperscript; `modal({title, body, actions, onClose, dismissable}) → close` (focus trap, Esc, returns focus; emits modal:open and modal:close, and the player pauses a running item under a modal); `toast(msg)`; `confirm(msg) → Promise<boolean>`; `button(label, opts)`; `bar(value, max, opts)` progress bar; `ring(value, max)`; `choiceGrid(n, layout) → {cells, select(i), mark(i, state), onPick(fn)}`; `copyBox(text)` (export fallback); `copyText(text)` (async clipboard, then `execCommand('copy')`).
- `PX.ui.chimera` (js/ui/welcome.js): `URL`, `LINE` (the line every share text ends with, full https address), `joinLink`, `linkCopy`, `invite(kind, { host })` (one line in the fixed wording, the link in a new tab and Copy link; kinds tutorial, best, achievement, path, check, grade, plateau, export, backup, milestone; null over a stimulus or when `host` already holds one; v1.2, CONTRACT-v1.2 H).
- `PX.core.stage3d`: `available()`; `renderer()` (lazy, the only WebGLRenderer; DPR capped at 2); `attach(container) → view {scene, camera, resize(), render(), detach()}`; `snapshot(scene, camera, w, h) → HTMLCanvasElement` (copies the rendered image to a 2D canvas synchronously); `loop` from timing; shared materials and builders: `cubeGroup(cells, opts)` (unit cubes with outline edges, Shepard–Metzler look), `sphere(radius, color)`, `wireBox(size)`; theme colours from CSS tokens. If WebGL is unavailable, `available()` is false and 3D exercises are shown as unavailable with a reason, never as a crash.
  - Spike facts (spike/RESULTS.md): three r186 needs WebGL 2. A page gets 16 WebGL contexts and the 17th silently kills the oldest, so there is exactly one renderer. `snapshot` renders offscreen and copies to a 2D canvas (7–21 ms each in software rendering): render option thumbnails during the ready phase, never during a stimulus phase. Cap DPR at 2 and turn antialiasing off when DPR ≥ 2 or the screen is phone-sized. Handle `webglcontextlost` / `restored`: the current trial is voided (stutter) and the scene is rebuilt. Quality steps down automatically (DPR 1, no antialiasing) after two stuttered trials, and the Settings screen shows it. A live WebGL canvas prints blank, so screenshots for the guide are PNG files.
  - Pointer picking of small objects (Track spheres are 26–31 px on phones): choose the nearest object within 36 px of the tap, not only exact hits.

## 5. Exercise definition (`js/ex/<id>/gen.js`, pure)
```js
PX.ex.define({
  id: 'rotate', version: 1, code: 'EX-02', name: 'Mental Rotation', short: 'Rotate',
  abilities: ['Vz', 'SR'],          // ability codes (§11), first = primary
  cell: 'intrinsic-dynamic',        // Uttal/Newcombe-Shipley cell, or null when the task is outside the 2×2 (Track, Span); a checklist label only
  role: 'train',                    // 'train' or 'probe' (probes appear only in the Spatial Check)
  answer: 'choice',                 // choice | multi | yesno | angle | targets | sequence
  nOptions: 4,                      // choice and multi
  nCorrect: 1,                      // multi: how many options must be picked (Rotate/Spin "pick the two that match" = 2; right only if exactly those)
  perDisplay: false,                // true for Track and Homing: ratings kept per screen class ('small' < 600 CSS px short side, else 'large')
  extraParams: [],                  // params keys that are not dims (Track: 'speedValue' for staircases); allowed, ignored by paramsCode
  practice: undefined,              // 'attention' for Track: the UI labels it attention practice, not visuospatial training
  lib: {},                          // optional pure helpers shared with the view and tests (geometry, simulation, glyphs)
  dims: [                           // difficulty dimensions; each level index adds `step` logits
    { key: 'angle', label: 'Angle', levels: [30, 60, 90, 120, 150, 180], step: 0.25 },
    { key: 'axis',  label: 'Axis',  levels: ['picture', 'depth', 'oblique'], step: 0.45 },
  ],
  base: -2.0,                       // difficulty (logits) with every dim at level 0
  difficulty(params) { },           // optional override; default base + Σ step·index
  variants: ['pick1', 'samediff'],  // optional formats that vary the task without changing difficulty much
  excludes(params) { return false; },// 1.4, optional: true = a setting never dealt
  chance(params) { return 0.25; },  // guessing probability for the estimator
  timeLimit(params) { return null; },// ms or null (untimed); Speed mode imposes its own deadlines
  generate(rng, params) { },        // → item (JSON-serialisable, fully determined by seed + params)
  validate(item) { },               // → true or a string reason; independent solver check
  score(item, response) { },        // → { correct: boolean, value?: number, detail?: any }
});
```
- `params` is `{ <dimKey>: levelIndex, variant?: string }`. Items carry `{ ex, seed, params, key, … }`, where `key` is the correct response in the same shape `score` expects.
- `generate` never throws for any valid params. It retries internally with `rng.fork('retry'+i)` until the item is valid (at most 50 tries), then falls back to a construction known to be valid and marks the item `fallback: true` (the engine voids such trials). When the full `validate` is expensive, `generate` may use its own equivalent checks instead of calling it, provided the node tests run the full `validate` on every one of the ≥ 10 000 seeds.
- Items may carry extra values the log needs (Track: `item.speedValue`, the exact continuous speed); Threshold runs record them per trial, since paramsCode keeps only the nearest level.
- While writing a gen.js, write it outside the repository and move it into place once it loads (the runner now tolerates other exercises' broken files, but the app does not). Run your own tests with a filter: `node tests/node/run.mjs <id>`.
- `validate` re-derives the answer independently of the generator's bookkeeping (brute force where possible): exactly one correct option; options pairwise different in a way a person can see; the distinguishing feature visible from the shown viewpoint; mirror distractors not equal to any rotation of the original.
- Responses by answer type: choice → option index; multi → sorted array of indices; yesno → true/false; angle → degrees (0–360, clockwise from the reference); targets → sorted array of object ids; sequence → array of cell ids; position (1.1) → `{ x, z }` in metres on the item's ground plane (Reckon's walk back); point (1.2) → `{ x, y }` in the item's own lattice units (Central Point). `position` and `point` need `chance(params)`; `score` judges the distance.
- **Fields added in 1.1:** `pat: true` (a DAT-style format: trained only under the player's DAT-style focus, grouped in the Library, part of Section practice), `experimental: true` (labelled experimental), `requires: ['homing']` (on the definition and the view: that exercise's files load first; Reckon reuses Homing's route model and 3D kit), `practice: 'attention' | 'perception'` (Track; Angles' perceptual-judgement label).
- **Fields added in 1.2** (docs/dev/CONTRACT-v1.2.md A; `PX.ex.check` validates them): `starter: { dim, levels: n }` (the first n levels of that dim are the starter band; the Library and the player say "level 1 · starter items"); a dim's `at: [b0, b1, …]` (per-level difficulty contributions instead of `step × index`, so a band added in front keeps every old difficulty: `at: [Δ, 0, step, 2·step, …]`, `version` + 1, and js/engine/rebase.js converts stored levels once); `trainVariants` (the variants automatic choices use); `pace: { variants, startMs, minMs, maxMs, target, step }` (a deadline per exercise on a weighted staircase, js/engine/pace.js); `roundScore(item, result, info) → 0–100` (a per-item round score, never a lifetime total); `bet` (the transfer bet: attention, load, variety, strategy, compare, bridge, produce, calibrate or format). **Added in 1.4:** `excludes(params) → true` names settings no item choice, Free play grid, Daily, Climb or challenge code offers (`generate` still serves them). The registry adds `PX.ex.excluded(def, params)`, `nearestDealt(def, params)` (same variant first, then the fewest level steps), `dealtVariants(def)` and `enumerate(def, { dealt: true })`; plain `enumerate` and the item pool keep every cell.

## 6. Exercise view (`js/ex/<id>/view.js`, DOM)
```js
PX.ex.view('rotate', {
  layout: 'stem+options',          // the player draws a choice grid and calls drawOption; or 'custom'
  mount(ctx) { },                  // ctx: { host, stage3d, svg, ui, theme, settings, fast }
  present(item, ctx) { },          // draw the question; return Promise<paintTimestamp> (use timing.nextPaint)
  drawOption(el, item, i, ctx) { },// stem+options only: draw option i inside el
  collect(item, ctx, respond) { }, // custom layout only: wire input; call respond(response) exactly once
  reveal(item, response, result, ctx) { },  // mark right/wrong in place; Promise, ≤ 700 ms
  showMe(item, response, ctx) { }, // animated worked solution from the same model as the key; skippable; Promise
  demo(item, ctx, caption) { },    // tutorial: play the solution with caption(text) calls; Promise
  unmount(ctx) { },
});
```
- More view conventions (details in docs/dev/EXERCISE-GUIDE.md): `ctx.play(steps, opts)` runs show-me and demo (step = `{ ms, caption, enter, update(k), exit }`, with Pause/Step/Replay/Close, fast and reduced motion; the harness's play() is the reference that ui/play.js copies); `drawOption` runs in the ready phase (grid laid out but hidden) before `present`, so snapshots go there; optional view fields `needs` (e.g. ['webgl']), `css` (true loads css/ex/<id>.css), `optionLabel(item, i)`, `gridCols`; `stage3d.snapshot(…, { transparent })`. A `stage3d:lost` bus event voids the current trial.
- index.html: `python3 tools/sync-index.py` activates PENDING lines whose files exist (`--only REGEX` to limit, `--check` to verify).
- Variants may answer differently (Spin and Rotate: 'samediff' is yesno, 'pick' is multi): the definition declares its main `answer` plus `answers: { <variant>: <type> }`, every item carries `item.answer`, `chance(params)` depends on `params.variant`, and the player, engine and scorer always use `item.answer || def.answer`. Since 1.4 Spin's 'pick' is dealt on its elite levels only (`excludes`).
- The number of options can vary per item: the player sizes the choice grid from `item.options.length` (`nOptions` is the maximum; Fold has 4 or 5, Nets 4 or 2). Yes/no questions may be 2-option choices with `item.format` naming the labels.
- The player (ui/play.js) owns phases (ready → present → respond → reveal → next), the answer clock (starts at the timestamp `present` resolves with), keyboard (1–9 pick, Enter confirm, Space next, Esc pause, S show me, ? help), pause, the frame monitor for dynamic exercises, the emergency skip, and logging.
- Views must be keyboard-playable: for custom layouts, register keys through `ctx.keys` (provided by the player) and show the key hints while `ctx.settings.keyHints` is true: the Settings switch, and a keyboard (`PX.core.keys.present()`: a mouse-like pointer, or a key pressed on the page; `:root[data-keys]` tells the style sheets, and css/base.css hides `.px-kbd`, `.px-choice-key` digits and `.px-keyhint` without it).
- Animations honour `ctx.fast` (tests) and the reduced-motion setting (shorter, never skipped when the motion *is* the stimulus).
- No work during stimulus phases beyond drawing the stimulus: no saves, no DOM observers, no layout thrash.
- **Context added in 1.1 and 1.2:** `ctx.practice` (a Try item: not logged), `ctx.demo` (a Watch demo), `ctx.assist` (1.2: the Try item's first step done by the app, from `learn.practice[i].assist`, else null), `ctx.addMotion(ms)` and `ctx.gentleMotion` (1.2: views with `motion: true` report the motion they show; the player counts it for the comfort cards, and the gentle profile is on when the setting `gentleMotion` is 'on', or 'auto' with reduced motion). Optional view functions in 1.2: `drawRule(el, fig, ctx)` (a small picture on the rules card) and `atDeadline(item, ctx) → response | null` (the Quick deadline takes a placed marker).
- **Phones (1.1):** while an item is up (`body.px-item`) a phone shows the item alone on one screen that does not scroll. Every exercise sizes its figure and options from `--pl-avail` (the height left for the item), `--pl-w` (its width) and, held sideways, `--pl-col` (one of two columns), in css/ex/<id>.css under `.pl-trial.ex-<id>` (css/play.css explains the arithmetic). tests/e2e/fit.py checks every scored item at 360 × 640 and 844 × 390.

## 7. Engine (pure; parameters in PLAN.md §Progression)
- `PX.engine.model.p(theta, b, chance, lapse=0.03, a=1)` = chance + (1 − chance − lapse) · σ(a(θ − b)).
- `PX.engine.est`: per-exercise ability as a Gaussian `{mu, sd, n, last}` (per screen class when `perDisplay`); `update(st, b, chance, correct)` by moment matching on a grid (−8..+8 logits); `drift(st, trials, days)` widens sd (learning and forgetting); `level(exDef, st)` → `{ level 1–100, lo, hi, settings }`, where level is the difficulty answered right at the fixed reference g + (1 − g) × 0.75 (independent of the style), mapped onto the exercise's difficulty range, and settings describes the real dimension levels at that difficulty. The UI shows level changes at block ends, not per trial.
- `PX.engine.select.params(exDef, st, targetP, policy, recent)` → params whose predicted success is near targetP, choosing among near-equal candidates by the policy's variability (low: change one dimension from the last item; high: least-recently-used levels and variants).
- `PX.engine.staircase`: Kaernbach weighted up-down on one continuous parameter, the transformed 1-up/1-down (Track Standard), and a discrete version (Span length).
- Speed mode keeps a separate timed rating per exercise; Free play never updates ratings.
- `PX.engine.fields()` returns the defaults of every engine-owned record field (path stages, timed ratings, thresholds, style, weekly goal, interleaving stage, pins, baseline expectations, lab arm, strategy check-ins); app.js registers them with `store.field()` so the schema guard keeps them.
- `PX.engine.bandit`: learning progress per exercise (recent improvement of mu), for choosing exercises.
- `PX.engine.schedule / modes`: build a session plan from the learner record and the mode; `modes.suggest(rec, now)` (1.2) gives one mode suggestion from the log or null (Today shows it; a dismissed one is hidden until `rec.ui.hiddenTips[key]`). `assess`: the Spatial Check. `achievements`, `streak`, `daily`: the game layer. `stats`: summaries for the Progress and Log screens. `section` (1.1): Section practice. `rebase` (1.2): converts stored levels when an exercise's range changes (`rec.scales`). `pace` (1.2): the per-exercise deadline staircase of `def.pace`. `est.starter(def, st)` (1.2): progress to level 2 on the starter band.
- Trials marked `stutter` or `skipped` never update the estimator, staircases or achievements based on correctness. Engine details: docs/dev/ENGINE.md.

## 8. Learner record (store)
- One key `parallax.v1` in localStorage (the key never changes; the record's `v` is the format: 1 in 1.0.x, 2 in 1.1.x, 3 from 1.2.0). Shape (1.0; the 1.1 additions are listed after the decisions below):
```js
{ v: 1, rev: 0, created, updated,
  settings: { sessionMin: 20, weeklyGoal: 3, theme: 'auto', reducedMotion: 'auto', sound: false, keyHints: true, textScale: 1, lastBackup: 0 },   // lastBackup: ms timestamp, 0 = never
  ex: { <id>: { mu, sd, n, nRight, last, seen: {<paramsKey>: count}, best: {...}, hist: [[day, mu, sd]] } },
  mot: { core: [{date, threshold}], … },          // Lab staircase results
  sessions: [{ id, start, end, mode, trials, right, xp, exs: [ids], summary }],
  trials: [[tSec, exIndex, modeIndex, paramsCode, seed, outcome, rtMs, value, pPredMilli?, stage?]],   // outcome 1 right, 0 wrong, 2 stutter/void, 3 skipped; the last two optional: predicted P × 1000 and interleaving stage
  achievements: { <id>: dateISO }, streak: { … }, daily: { <YYYY-MM-DD>: result },   // no xp field, no stereo setting
  assess: [{ date, form, results: { <probeId>: { right, n, theta, se } } }],
  tour: { done: false, seen: { <exId>: true } }, ui: { lastRoute } }
```
- `PX.core.store`: `load()` (schema guard: unknown or broken fields are repaired from defaults, never crash), `save()` (debounced, but never during stimulus phases: the player calls `store.hold()` / `store.release()`), `exportJSON()`, `importJSON(text)` (validates, keeps the previous record for one-step undo), `exportCSV()` (trials), `reset()`. Two tabs: a `storage` event with a higher `rev` reloads; a save never overwrites a newer `rev` without merging.
- If storage throws, the app runs from memory and shows a one-line warning ("Progress can't be saved in this view; download the file or open it from disk").
- Trials are capped (keep the latest 20 000; older ones fold into daily summaries).
- **Decided while building the core (30 Oct):**
  - Trial rows index into `idx: { ex: [], mode: [] }` (append-only name lists); ex entries are `"<id>@<version>"`, where `version` is an integer in the exercise definition (default 1). Dims and levels are append-only; a breaking change to dims bumps `version`, so old paramsCodes stay decodable against the old version. Folded trials live in `trialDays: { 'YYYY-MM-DD': { n, right, wrong, stutter, skipped, rtSum, rtN, ex } }`. `tSec` is Unix seconds.
  - Two tabs: a tab that finds a newer `rev` reloads it and emits `store:reload { reason, discarded }`. The engine registers `store.merge(theirs, mine)`: union of trials (a trial matches only an identical whole row, because two tabs can share a second, a seed and an exercise), sessions (by id), achievements, daily and assess results; for each exercise rating keep the side with more trials; settings from the newer side.
  - `PX.bus` is also `PX.core.bus`. `keys.push(map, { through: true })` makes a pass-through layer (the choice grid owns 1–9 while the player keeps Enter, Space, Esc).
  - New fields and settings are registered with `store.field()` / `store.setting()`; `store.exDefaults` gives mu 0, sd 2 until the engine sets its prior.
- **1.1.0 (13 Nov), record format v2:**
  - `v: 2`. A v1 record upgrades silently on load (new fields take their defaults). A 1.0 tab that meets a v2 record runs from memory instead of overwriting it, so 1.1 data is never stripped.
  - Trial rows gain three optional columns: `[..., pPredMilli?, stage?, display?, input?, value2?]`, display class 0 unknown, 1 small, 2 large (as `est.displayClass`), input 0 unknown, 1 mouse, 2 touch, 3 pen, 4 key, and `value2`, a second number an exercise reports (a finite number, else left out; Reckon's return items log `value` = the signed angle error in degrees and `value2` = the distance ratio). An exercise gives it as `value2` in its `score()` result (or a custom view in its respond meta); the player passes it through; `store.addTrial({ value2 })` takes it too. Rows of 1.0 stay valid. The CSV export is one 18-column format for every export (`store.csv`, registered by js/ui/log.js), with `value2` empty when absent.
  - Sessions keep `display`, `viewport` ('390x844'), `input`, `ended` and `budgetMs`; `practiceMs` (top level) is active time from `PX.core.clock` (pause, sheets, modals, a hidden tab and 60 s without input stop it).
  - Check records may carry `display`, `viewport`, `input` (js/ui/check.js) and `overlapAnswer` ('no' | 'little' | 'lot', from the one-tap question on later checks), copied from `plan.check.extra` by `assess.finish`.
  - Fields registered by v1.1 modules: `hygiene` ({ tests, focus }, js/ui/overlap.js), `section` ({ runs, next, live }, js/engine/section.js), `reckon` ({ v, hist }, js/ex/reckon/view.js); settings `patFocus` (bool, "DAT-style focus") and `testPause` ({ ids, until, what } or null, the json setting type).
- **1.2.0, record format v3** (docs/dev/CONTRACT-v1.2.md B and I):
  - `v: 3`; `scales: { <exId>: [min, max] }`, the range each exercise's stored levels were written on, so js/engine/rebase.js converts levels once when a band is added (upgrade hooks run on load, import and another tab's record). A 1.1 tab that meets a v3 record runs from memory.
  - Settings `nickname` (≤ 24 characters, the only name a card or an export carries), `exportDevice` (device details in exports, off by default), `gentleMotion` ('auto' | 'on' | 'off'), `playtest` ('auto' | 'on' | 'off', js/ui/playtest.js). `ui.welcomed` (when the full welcome was first closed), `ui.hiddenTips` (mode suggestions hidden until a time).
  - Exports: `store.exportJSON(opts)` is the backup (fields marked private are left out unless `opts.device` or `exportDevice`); `store.pooled(opts)` is the community export (times in UTC, no local day keys, no settings or `ui`, the nickname only with `opts.nickname`, device facts only with device details on). A field registered outside store.js appears in it only through `store.exportRule(key, { pooled: fn | false, private })`. Rules in 1.2: `playtest` private and never pooled; `hygiene` pooled as kinds, what it paused and `inDays` (days from the note to the test), never a calendar day.

- **1.2.0 wave 2, record format v4** (docs/dev/CONTRACT-v1.2.md M–T; ENGINE.md §23):
  - `v: 4`; the containers `plateau`, `bets`, `measure` and `game` (js/engine/record.js; game reserved for milestone 5 and left out of the pooled export) and `events` (js/engine/events.js: typed rows, no free text). The upgrade from formats 1–3 stamps `measure.form0` and the probe versions of earlier checks; nothing else converts. A tab of format 3 that meets a v4 record runs from memory.
  - Trial rows: `[…, value2, kind, layer, amode, orient, dl, bOff?]`: from 1.2's second wave every row writes the five codes (and value2 as null when absent); `bOff` (milli-logits) only when not 0. The trial CSV has 26 columns: the 18 of 1.1, then kind, layer, answer_mode, orientation, deadline, b_offset, bet and format.
  - Sessions may carry `kind` (a token) and `ext` (one small object per owner). The pooled export is `formatVersion` 2, with header keys from `store.header(key, fn)` (trialColumns, codes; betsInfo and formats from W2-bets; probe rungs from W2-measure).
  - Screens and the player take additions through `PX.ui.hooks` (js/ui/hooks.js, the first file of js/ui): async points session:start and item:before in the player, sync points for notes, summary panels, Today's slots and lines, exercise lines, and the Settings, Lab, Progress and About screens (`PX.ui.hooks.screen`).
- **1.3.0, record format v5** (docs/dev/v1.3/PART1.md, item 2; DECISIONS 1 Dec):
  - `v: 5`; `practised: { <probe id>: { at (ms), v (the task's version then) } }` (js/engine/assess.js): the check tasks a player chose to practise after the warning. Marks are permanent: a two-tab merge keeps every mark with the earlier time, backups keep them and the pooled export carries them. A 1.2 tab that meets a format-5 record runs from memory, so a stale copy cannot drop a mark.

## 9. Screens (ui/*)
- **Screen contract (from the shell, 30 Oct):** each screen file does `PX.ui.screens = PX.ui.screens || {}; PX.ui.screens.<name> = { title, render(host, route, ctx) → cleanup }`. app.js loads last and shows a placeholder for screens nobody has registered. Shared pieces live in `PX.ui.kit` (icons, spec labels, panels, segmented controls, switches, copy field, "Last backup" line); kit is defined in app.js, so use it inside render only.
- Hooks the shell already calls: `PX.ui.tour.start()` (first-run offer; flag `store.state.ui.tourOffered`); `PX.ui.home.plan(rec, now)` and `PX.ui.home.levels(rec)` (v1.1: never sample data; a null plan shows "No session can be planned right now" with the Library, null levels fall back to the record's own); `PX.engine.achievements.get(id) → {name, desc}`; `PX.engine.daily.number(now)`.
- Theme: app.js emits `'theme' { dark }` on PX.bus when it changes; stimulus colours are the `--stim-*` CSS tokens (stage3d reads them).
- index.html: exercise gen/learn/view files sit in commented PENDING blocks; enable each when its node tests pass (tests/e2e/shell.py lists pending files that exist).
- Playwright tip: `page.evaluate` on an expression that returns a function calls it; prefix with `void`.
- welcome (1.2: the full pop-up on a record's first launch, built by the Chimera community, Discord link, Copy, start; later launches show a one-tap card in the page's flow under the header that closes when a session starts), tour (first run: one exercise's Watch, Try, Go, Spin; its end screen offers Baseline 1 with its time and Later, opens Train with that exercise either way, and carries the tutorial invite), home (today; one mode suggestion from the log), play (trial player + session summary; invite slots), library (all exercises with levels, learn, practise, and each mode's "right when" line), progress (profile, levels with bands, Spatial Check and transfer, personal bests, achievements), log (sessions, trials, export), lab (protocols, self-experiment, research CSV, community export, how the engine works), settings (also privacy and playtest), about.
- Share texts end with `PX.ui.chimera.LINE`; `PX.ui.share.text()` adds it to any text that lacks the full address, and puts in the nickname ("Played by …") when there is one.
- Playtest mode (1.2, js/ui/playtest.js; CONTRACT-v1.2 G): the player emits `play:screen`, `play:trial`, `play:summary` (with an empty `.pl-playtest-slot` for the three taps), `play:wtg`, `play:session` and `play:error` on PX.bus; the module listens, adds window errors and its own frame samples outside stimuli, and shows a note button outside items. `BUILD` at the top of the file decides its default.
- Phones first: everything works at 360 × 640; no horizontal scroll; touch targets ≥ 44 px.

## 10. Visual design
- "Lab instrument": calm paper-white (light) or graphite (dark) ground, a faint measurement grid, hairline rules, IBM Plex Sans for text and IBM Plex Mono for numbers and labels (tabular figures), one signal accent, specimen-style labels (`EX-02 · Mental rotation · SR`).
- Stimuli follow research conventions: light grey cubes with dark outlines, neutral spheres, high contrast. Colour is never the only cue (shape, outline, label too). Tokens are CSS variables in css/base.css; 3D colours read from them.

## 11. Codes
- CHC Gv narrow abilities: Vz visualization, SR speeded rotation, CS closure speed, CF flexibility of closure, MV visual memory, SS spatial scanning, PI serial perceptual integration, LE length estimation, IL perceptual illusions, PN perceptual alternations, IM imagery. LE is used for Angles (EX-16, the nearest narrow ability for judging angles by eye; labelled perceptual-judgement practice).
- Exercise codes: EX-01…EX-20 (EX-14…EX-19 are the DAT-style formats in PAT order; no code uses the mark, R3 §6; EX-20 is Central Point, 1.2); probes PR-0…PR-5.
- Other codes used here (not Gv narrow abilities, labelled as such in the UI): AT attentional tracking (Track), WM working memory (Span), PT perspective taking / spatial orientation (Orient, PR-2), NAV navigation and path integration (Homing, Reckon), MA mental animation (PR-3), VB verbal reasoning (the control probe PR-0).
- Uttal cells: intrinsic-static, intrinsic-dynamic, extrinsic-static, extrinsic-dynamic, or null. Used as a coverage checklist, never as a score (Mix et al. 2018 found the 2×2 does not hold as a factor structure).

## 12. Tests
- `node tests/node/run.mjs` runs every `*.test.mjs`: engine unit checks and, for every exercise, at least 10 000 seeds across all dimension levels and variants: `generate` never throws, `validate` passes, `score(item, item.key).correct === true`, every wrong option scores false, generation is deterministic (same seed → same item), and the generation time stays under 20 ms per item at the hardest level.
- Timing checks measure CPU time (`process.cpuUsage()`; `threadCpuUsage` moves only in scheduler ticks, so per-item figures from it are coarse), best of a few rounds, because wall time is 3–5× higher while agents share the machine. `PX_TEST_ITEMS=<n>` shortens the big seed loops for quick local runs; the full count runs at integration.
- `tests/dev/harness.html?ex=<id>&seed=<n>&p=<dim:level,…>` mounts one exercise view without the app shell and exposes `window.__harness = { item, key, answer(correct), next(params) }` for Playwright.
- Playwright (Python, headless Chromium with the launch arguments from spike/RESULTS.md): e2e flows, every exercise played by keyboard and by pointer, file://, sandboxed srcdoc, storage blocked, phone viewport, the single-file build.
- `PX.debug` (always present, harmless): `current()` → `{exId, item, key}`, `answer(correct)` submits through the same path as a click, `fast(true)` shortens animations.
- UI pieces with no DOM work at load run in Node too: `t.env({ files })` loads them with the store, and tests/node/chimera-dom.mjs adds a small fake DOM for the ones that build elements (chimera.test.mjs: invites, the one-tap card, every share text; playtest.test.mjs; overlap.test.mjs).
- While several builders work at once, docs/dev/CONTRACT-v1.<n>.md says who owns which file and function, and docs/dev/v1.<n>/requests.md carries requests between them.
