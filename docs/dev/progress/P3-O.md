# P3-O: v1.3 part 3, Orient's `scene` variant (a 3D tabletop)

Started 2026-12-10 21:23 UTC. Scope: docs/dev/v1.3/PART3.md, section P3-O; design: docs/research/v1.3/R3-orient-3d.md §4
(with §2.4, §5, §6). Files: js/ex/orient/*, css/ex/orient.css, tests/node/orient.test.mjs, tests/e2e/harness_orient.py;
small edits in js/ui/library.js (variant names, the view's words) and tests/e2e/fit.py. Requests: docs/dev/v1.3/requests.md.

## Plan (in order)
1. The definition and the model in gen.js: variants, the `view` dim, difficulty, the landmarks, camera, painter, rays,
   tags, the flat reading; generation, validation, shortcut solvers; node tests at 10,000 items a variant.
2. The view: the board from the projection, model icons, reveal, show me (rise, turn, read, circle), the Watch.
3. learn.js: goals, parts, tips, the demo, the cards' and bridge's words; the Library's words.
4. Browser: harness_orient.py for the scene, fit.py at 360 × 640, 390 × 844, 640 × 360, 844 × 390, 1366 × 768.
5. This file's final notes, DECISIONS lines, the guide's text.

## What changed
### 1. The definition and the model (d7a713a)
- `variants: ['map', 'scene']`, map first; `trainVariants: ['map']` for now (the lead's call, requests.md 21:47 UTC:
  the Daily and the Climb draw a variant among trainVariants). Format per look: `orient:map-point-from-viewpoint` and
  `orient:scene-point-from-viewpoint` (not reserved), so pooled exports can count scene exposure from each row's
  params code. `dims` + `view` (appended): straight down with a figure, 60° with a figure, 45°, 32°; `ignores`
  names it for map items. Version stays 1: no stored item changes meaning.
- Map items are 1.2.0's bit for bit: a map item never carries params.view, params.variant or a scene (validate says
  so); checked against HEAD's gen.js on 10,800 seeds × the 36 map combinations × three param forms (no view; view 0;
  view 3), and every map difficulty and the range (−2.25 … 2.3500000000000005) are identical.
- Difficulty: one rating. Scene = the map's + 0.2 + 0.35 a view level, capped at the map's hardest item (B_MAX), so
  the range, stored levels (rebase.js finds nothing to convert), Path's stages and the Daily's aims stay as they were.
  15 of 144 scene combinations sit on the cap. Hand-set; refit from pooled exports.
- The scene: world x east, z south (the board's near edge is its south edge), y up, map units. The camera looks up
  the board (bearing 0) from 250 units, so the shift is the heading against the camera's forward direction exactly
  as against the map's up. Each view's camera is fitted into a plate 320 units wide and as high as it needs (320,
  278, 238, 194 for 90°, 60°, 45°, 32°).
- Landmarks: Orient's twelve glyph ids as low-poly models of convex parts (a bottom polygon and its scaled, shifted
  copy, so every side is planar), shaded in three tones from a fixed light, with flat decals (water, rings): low
  (stump, well, rock, bush, fountain, barrel), middle (cairn, bell), tall (lamp, silo, tree, tower). No plain
  cube, pyramid, cylinder, cone or sphere, no round table, no flag (View Match's look).
- The figure (views 0 and 1): a standing figure at A facing B, with a dark arrowhead on the ground under it (what
  shows from straight above) and a cap's peak; A's landmark then stands beside it on the side away from C, its foot
  FOOT_R + 4.2 from A, so the figure's feet are where the key is measured from.
- Checks, cheap first: every foot on the board and apart (the figure beside its own landmark allowed); every
  landmark inside the plate and at least 15 units tall on it (the note's 24 cannot hold for low landmarks at the far
  edge seen from 32°: the smallest there is about 15); name tags for A, B and C (15-unit text) above, below, right
  or left of the landmark's picture, inside the plate and apart; rays through a 2.5-unit grid of the picture against
  the solids: A, B, C and the figure at least 70 % visible; the painter's order (landmarks far from the camera's
  ground point first; inside a landmark, separating planes) agrees with the rays wherever two pictures overlap.
- Error models (note §4.5): the flat reading (the angle on the screen at A from the line to B to the line to C)
  equals the key straight down and misses it by a median 9.5° at 45° (at most 25.5°) and 17.3° at 32° (at most
  41.5°): the squash, not the perspective (a camera at 140 or 180 units changes it by a degree or two and shrinks
  the far landmarks). So it lands within the tolerance on every item at 40° and 30° up to 45°, on 96 % at 45° with
  20°, and at 32° on 100 %, 89 % and 46 % at 40°, 30° and 20°. The note's "at most about half" is reachable only
  at 32° with 20°, where an item asks for a miss with probability 0.25 (FLAT_ASK); elsewhere a miss is too rare to
  ask for without fallbacks. The screen's egocentric answer (C as the picture shows it from A, its top as ahead)
  was a real shortcut on a tilted board: at 32° facing up the board it was right on 64 % of items at 40° (chance
  22 %), because the squash pulls a direction towards the side and undoes part of the shift. Now, as drawShift does
  for the map, a tilted item lets it land within the tolerance only with the probability chance: within chance + 10
  in every view × shift × tolerance cell (pooled 2 %).
- Generation: the map's layout stream (so 90 % of straight-down scene items have the map item's layout of the same
  seed), the glyphs dealt again up to four times when landmarks hide each other, 50 layouts, then a fallback (the
  map's fixed layout with its glyphs rotated until the picture passes; valid at all 144 combinations). CPU p95
  0.5–0.9 ms per scene item.
- validate (scene): the map's checks, then the camera and plate of the view, every landmark's place, the figure at A
  facing B within 1°, the tags, the flat reading and the visibility, all recomputed from the positions and the
  projection.

### 2. The view (d7a713a)
- The board is lib.drawList(item, scene, camera): the slab's top and visible sides, 18 grid lines, the landmarks'
  faces in the painter's order. Name tags where the validator placed them; on other cameras (show me, the Watch)
  above each landmark. The question's and the circle's pictures are the landmarks' models (35° above).
- Reveal: the parts' outlines (A in the signal colour, B dashed, C green) and their role words beside the tags
  ("you", "facing", "point to"), the sight lines and the answer's ray on the board's top. Two new hints: the arrow
  matches the flat reading (the tilt squashed it) or the picture's top taken as ahead.
- Show me: stand (the item's camera); look down on it (the camera rises to straight down, 1.7 s; skipped straight
  down); turn (the straight-down camera moves above A and turns until B is straight up); read the angle on the board;
  carry it to the circle. Never A's own view. About 8.6 s at 60°.
- The Watch for a scene item (learn.demo, seed 21, the map demo's layout): the board from straight above, tilted to
  60° ("the same board seen from its near edge"), the figure and the question there, then the solution from 60°.

## Tests
- node tests/node/run.mjs orient: 335/0 (orient 110 checks: 10,008 map and 10,080 scene items; layers-orient 28).
- The engine and UI node files (balance … wave3, 34 files): 3,917 checks, 2 failing in daily.test.mjs, the two
  1.2.0-digest checks on Orient's dealt params (48 Daily, 46 Climb items), as asked of the lead; with the asked
  normalization on a scratch copy daily.test.mjs passes 114/0.

## Left / open
- The lead: the Daily digest normalization; whether the scene joins Train and Path (and how the Daily keeps its
  frozen variants); the player's variant reads (kindKey, tipFor); per-variant Try (all in requests.md, 21:47 UTC).
