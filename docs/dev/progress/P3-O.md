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
### 1. The definition and the model (ec6e835)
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

### 2. The view (ec6e835, 110b352)
- The board is lib.drawList(item, scene, camera): the slab's top and visible sides, 18 grid lines, the landmarks'
  faces in the painter's order. Name tags where the validator placed them; on other cameras (show me, the Watch) by
  the same rule for that picture (lib.placeTags), else above the landmark. The question's and the circle's pictures
  are the landmarks' models (35° above). A tag may also sit at a landmark's corner (110b352: fewer tags over other
  landmarks).
- Reveal: the parts' outlines (A in the signal colour, B dashed, C green) and their role words beside the tags
  ("you", "facing", "point to"), the sight lines and the answer's ray on the board's top. Two new hints: the arrow
  matches the flat reading (the tilt squashed it) or the picture's top taken as ahead.
- Show me: stand (the item's camera); look down on it (the camera rises to straight down, 1.7 s; skipped straight
  down); turn (the straight-down camera moves above A and turns until B is straight up); read the angle on the board;
  carry it to the circle. Never A's own view: the browser test samples the camera all through (never below the item's
  elevation, always far above the board). About 8.6 s at 60°.
- The Watch for a scene item (learn.demo, seed 21, the map demo's layout): the board from straight above, tilted to
  60° ("the same board seen from its near edge"), the figure and the question there, then the solution from 60°.
- Layout: the stage keeps the plate's shape (--plate-ar on the stem); on upright phones the board is as wide as the
  height left allows; held sideways (110b352) it takes at most half the width and the circle is smaller, so 640 × 360
  fits. Tags are 15 plate units (about 15 px on a phone).

### 3. Texts (ec6e835, 13d8fa8, 944a360)
- learn.js: goals per variant; the board's parts (Board, Figure) and three tips (straight down, 60°, no figure); the
  shift tips name both looks (a map item carries no variant); the analytic card opens with "look down on it" for a
  board and the switch card ends with "do not measure the angle on the screen" (the note's new card folded into the
  three cards every exercise has); the bridge adds landscapes and scale models with its limit; the board's demo
  (seed 21) and its own Try (forVariant 'scene', the lead's play.js 270f0eb): straight down and 60° with the figure,
  then 45°, each with its view's tip.
- Library (13d8fa8): variant names "map from above" and "3D board"; the view in words ("board seen from 32° above").
- Dev harness (172918f): Demo plays the item's own variant's Watch, as the player does.

### 4. The bet trial (6eba52c, a87e350; the lead's call, 10 Dec)
- js/engine/bets.js: a layer 'look' (another look at the same task). A host names, in its layer content, a variant
  kept out of its trainVariants (Orient's layers.js: { look: { variant: 'scene' } }), so the registry needs no new
  key. Its arm is a coin of its own per player and period (UNITS.look = []), with an assign event per period like
  every layer. While on, 30 % of the host's target items (config bets.lookShare) come in that variant: in Train in
  place of the run's own variant, in Path inside the stage's band where the variant has items there. Never in the
  Daily, the Climb, the Check, Free play's own picks, Speed, Threshold or check-task practice (inModes). Out of the
  bet trials it runs every time, as every layer does. dose() counts the items from their rows' settings (the rows'
  layer column stays '' until model.js's and store.js's LAYERS know 'look': requests.md, 22:24 UTC).
- The bets screen (exercise page's bet line, the Lab panel's arms and dose) names "3D board items"; the Lab's
  research export says in one line that board items come in some periods only and that their settings name them.
- Measured (4 records with the arm on, 40-minute Train sessions pinned to Orient): 53 board items of 177 Orient
  targets (0.30); Path: 16 of 80 items on two records.

## Tests
- node orient + layers-orient: 337/0 (orient 112 checks: 10,008 map and 10,080 scene items). daily 114/0 (with the
  lead's 270f0eb). bets: 438 pass and one fails until the guide's add-on line names the board (requests.md 22:24).
  engine-w2, hooks, layers-produce, layers-orient pass; game.test.mjs fails one Atlas check on Routes (not Orient).
- The engine and UI node files (34 files, 3,917 checks) before the layer: all pass but the two Daily digests the lead
  has since fixed.
- Browser: harness_orient.py 406/0 (162 map checks as before, 244 for the board: every view, desktop 1366 × 768 and
  phone 412 × 880, light and dark; keys, pointer, tap; reveal; show me's camera path; the board's Watch; srcdoc).
  fit.py for Orient at 360 × 640 (30/30 items), 390 × 844, 640 × 360 (after the sideways fix), 844 × 390 and
  1366 × 768: all fit; screenshots looked at for every size (tests/e2e/out/fit_p3o*/).

## Proposed DECISIONS lines
- 2026-12-10 (P3-O): Orient's scene variant (R3-orient-3d §4) is a variant of the one task: map first (map items stay
  1.2.0's bit for bit, version 1), the view dim appended and ignored on maps, one rating and range: +0.2 for the board
  and +0.35 a view level, capped at the map's hardest item (15 of 144 board combinations sit on the cap). Reason: a
  wider range would move every stored level and Path stage and the Daily's aims; the steps are guesses that pooled
  exports refit anyway.
- 2026-12-10 (P3-O): The board is drawn in SVG from the validator's own projection (no WebGL), with Orient's twelve
  landmarks as low-poly models (no plain solids, no round table, no flag: not View Match's look) and the figure on the
  first two views beside A's landmark, on the side away from C. Reason: the drawing cannot disagree with the
  validator, and a phone pays nothing for a second WebGL scene.
- 2026-12-10 (P3-O): The note's size floor (24 px) and flat-reading target (within tolerance on at most about half
  the items at 45° and 32°) are relaxed to what the geometry allows: every landmark at least 15 units tall on the
  320-unit plate (low landmarks at the far edge seen from 32° are about 15), and the flat-reading steer only at 32°
  with 20° (46 % within); at 45° the squash moves the angle by a median 9.5° (at most 25.5°), so the screen's angle
  stays within the tolerance on 96–100 % of items there. Reason: measured on 10,080 items; a stronger perspective
  changes the misses by a degree or two and shrinks the far landmarks.
- 2026-12-10 (P3-O): On a tilted board the screen's egocentric answer (C as the picture shows it, its top as ahead)
  was a real shortcut (64 % against 22 % chance at 32° facing up the board): it is now kept within the tolerance only
  with the probability chance, as drawShift does for the map's own egocentric answer. Reason: CLAUDE.md rule 5.
- 2026-12-10 (P3-O, the lead's call): the board enters Train and Path only as a bet trial (the look layer, 30 % of
  Orient's target items while the arm is on), never in the Daily, the Climb, the Check or Free play's own picks.
  Reason: the board narrows the format distance to View Match, so its effect must be randomised within players.

## Guide text the change needs (not edited here)
- Orient's page: a second look, the 3D board: the same question on a board of landmarks seen from its near edge, from
  straight above to 32° above; a small figure stands where you stand on the first two views; show me looks down on
  the board, then turns it as on the map; the screen squashes angles on a tilted board, so judge them on the board.
  It comes in Free play (pick "3D board") and, for players in the bet trials, as about 3 in 10 of Orient's items in
  Train and Path in some periods and not others. It shares Orient's level.
- The bets section: the add-on line (requests.md 22:24 UTC) and one sentence on the look layer (what it tests:
  whether a second look adds to perspective taking and whether it touches View Match).
- CHANGELOG: Orient gains a 3D board (a variant of the same task) and a bet trial that brings it into Train and Path.

## Commits (IDs after the lead's rewrite of 22:10 UTC)
4475460 requests (the Daily digest, the automatic mix, the player's variant reads, per-variant Try); ec6e835 the scene
variant (gen, learn, view, css, node test); cf30f37 progress; 13d8fa8 Library words; 172918f dev harness (Demo plays the
item's own variant's Watch); 110b352 tags at corners, moving cameras, the sideways layout, browser tests; 944a360 the
board's own Try; 6eba52c the look layer (bets.js, Orient's layers.js, bets.test.mjs); a87e350 its words on the bets
screen and in the Lab; 0149960 requests (guide line, row code, Atlas); dcf84fd fit.py plays Orient at 640 × 360 in a
default run; da79ace progress; aa35fc8 requests (E.dims and the view dim).

## Last checks (22:29 UTC)
- fit.py --ex orient at the five sizes after the last layout change: 19/19 (360 × 640: 30 items, map and board, and the
  Watch, Try, Go checks); screenshots in tests/e2e/out/fit_p3o4/ looked at.
- shortcut-levels for Orient (PX_SHORTCUT_IDS=orient): passes; it judges the automatic (map) combinations; the board's
  cells are bounded in orient.test.mjs per view × shift × tolerance.
- Orient's Library page in the app (desktop and phone): the board's parts, the formats "Map from above" and "3D board"
  with their goals, the cards' new steps, the bridge; no console errors.

## Left / open
- The lead: the guide's add-on line (bets.test.mjs's check), the rows' layer code (optional), the E.dims patch for the
  view dim on map items (recommended: requests.md, 22:28 UTC; verified on a scratch copy).
- Not built: the comparison principle `tilt` (note §4.7). The comparison rounds draw solved maps (layers-view.js), so
  a board principle would need a board drawing there and its own shortcut check; left for a later round.
- A fresh-player run of the board's first items (rule 16) is the lead's round after part 3.

## Fix round after the fresh-player run (lead's message of 10 Dec; written 2026-12-11 00:34 UTC)
Run g7 on the phone (390 x 844). Five findings; what was done:
1. **The figure seemed to face away from B.** Its placement was right (the drawn tip's screen heading was within 0.2 degrees
   of A to B on 600 items), but the wide arrowhead under the body stuck out behind it from straight above and read as
   pointing back. Now an arrow, a shaft and a head, lies wholly ahead of the body on the ground (gen.js ARROW), and no
   landmark but A's may stand on it ('a landmark stands on the figure's arrow'). Checks: orient.test.mjs projects the
   drawn arrow with its own camera (the head's tip from the middle of the shaft's back edge, within 2 degrees of A to B,
   every vertex ahead of A; largest error under 0.01 degrees); harness_orient.py reads the arrow's faces from the page
   (within 3 degrees, on views 0 and 1). Scene items change for a given seed (redeals); map items do not.
2. **The board moved after the answer.** The player's marksIntoView scrolls the page (55 px at 390 x 844 for map and
   board alike); the plate keeps its size (358 x 358 before and after). Sent to the lead (requests.md, 23:57 UTC).
3. **Role words collided** (struck through by a line, clipped at the edge, over names, over the angle). Causes: the map's
   words and names were placed for the drawing's sizes (2.9 and 3.6 map units) while the screen shows 13 px (7.7 units
   on the 168 px map of a phone's Try), and S.text centres text on y (the boxes assumed a baseline). Now, on the map and
   the board, each word sits on a box of its own in a layer above everything, chosen with the angle's size and A's, B's
   and C's names (placeWords: candidates round the object, three rounds, then a small slide), clear of names, tags,
   symbols, pointers, lines and each other, never over its own symbol, nearest its own object (a leader line when set
   apart); another object's name under a word is hidden while it shows; the map's names are placed again at the size
   the screen shows; a step's picture is worked out afresh (the spot held before counts only while the board's camera
   moves). Checks: harness_orient.py words_ok at every reveal and show-me end (map and board, desktop, phone, and a map
   forced to 168 px: a touch under 3 px allowed there only); 96 small-map and 144 normal cases measured clean.
4. **The map Try's tip spoke of a board.** The shift tips now come in a map and a board wording (learn.js).
5. **The new-kind line went under Pause.** The same scroll as 2 (requests.md).
Also found while looking: at 360 x 640 the Try drew the map 69 to 87 px wide (the goal and tip take their share; the
same on the part-1 build). The view now puts the map beside the circle when that draws it at least 1.3 times larger
(.is-tight; 172 px there; 390 x 844 and the sideways layouts unchanged). And the standalone Watch, Try, Go always
teaches the map (it passes no variant): requests.md, optional.
Commits: 682bd4a (arrow), 73423e7 (tips), d6965d8, dd4b97c, 5ea9f96 (words, names, angle, Try layout), 592da90 and
c472150 (requests). Last checks: orient + layers-orient 349/0 (node); harness_orient.py 647/0; fit.py --ex orient at
360 x 640, 390 x 844, 640 x 360, 844 x 390 and 1366 x 768 19/19 (screenshots tests/e2e/out/p3o_fix5/ looked at); the
player itself at 390 x 844 and 360 x 640 (Watch, Try, Free play reveals) looked at.
