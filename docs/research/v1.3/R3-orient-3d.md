# R3b: Orient as a 3D tabletop (perspective taking with 3D objects)

Research note for Parallax v1.3 part 3 (docs/dev/v1.3/PART2.md, "R3", question b; backlog item O60 in docs/dev/PLAN-v1.3.md; v1.0's "2D map, later 3D tabletop" in docs/research/v1.0/B-tasks.md §5, §14). Written 2026-12-10 between 20:10 and 20:40 UTC by research subagent R3. Only this note and docs/research/ACCESS.md were written; no app file was changed.

Reading levels and labels as in docs/research/v1.3/R3-new-exercises.md §1: [FT] full text through the fetch tool, [FT-ms] author copy, [AB] abstract, [SR] secondary report (source named), [REC] record page, [unverified] general knowledge; **Found**, **Inference**, **Proposal**.

## 0. Answer in brief

- **Recommendation (Proposal):** build a **`scene` variant of Orient** on Orient's one rating. Same question ("you stand at A, facing B: point to C") and the same arrow circle; the array becomes a square board of 3D landmark models seen from an oblique camera. A new dim, **camera elevation** (straight down, 60°, 45°, 32°), takes the player from the map they know to a tilted scene; a standing figure at A, facing B, marks the stand point on the first scene levels and then goes. Draw the board in **SVG from the validator's own projection** (painter's order), not in WebGL. Never ask for a picture, never render the view from A (View Match's reserved format), and give the board a look of its own (no round table, no flag, no geometric solids). Orient keeps its `strategy` bet; the variant adds one strategy card ("look down on it") and one comparison principle ("a tilted board squashes angles").
- **Evidence grade: D** for transfer added by the 3D form (untested). The mechanism it would add, variety of presentation, is grade B for transfer within spatial tasks (T1 §2.3, M2). Perspective taking itself is well measured and predicts navigation.
- **What research says (Found):** 2D map tasks and 3D picture tasks share one general perspective-taking factor but keep task-specific variance (r = .58–.69; a bifactor model fitted best; Brucato et al. 2022). An immersive walking version correlated .69 (.86 disattenuated) with the 2D test (He, Chrastil & Hegarty 2022). Depth cues alone did not change how a rotation task was encoded; immersion did (Kozhevnikov & Dhond 2012). On an oblique 3D park scene a human figure at the stand point helped, while on a flat map any directional marker helped equally (Gunalp et al. 2019; Gunalp, Chrastil & Hegarty 2021). Small displays push people toward exocentric strategies (Tan et al. 2006), a 3D map on a phone was slower than a 2D one and users drifted to 2D strategies (Oulasvirta et al. 2009), and slant is underestimated in pictures with a small field of view (Todd et al. 2010). No study that trains perspective taking directly was found.
- **Biggest risk:** View Match, the mid probe, is a tabletop scene judged from a marked spot. A 3D Orient narrows the format distance; the design keeps the response and look apart and logs exposure so pooled data can test it (§6).
- **Cost:** M in SVG (Orient's model, a projection, a painter, the validator's checks, tests); L if drawn in WebGL.

## 1. Method

- **Repository read:** js/ex/orient/gen.js (whole), learn.js (whole), layers.js (whole), view.js (header); js/ex/viewmatch/gen.js (header: task, cameras, validator, shortcut handling); js/ex/homing/view.js (header and landmark models); tests/node/formats.test.mjs (reserved formats); docs/research/v1.0/B-tasks.md §5; docs/research/v1.2/T1-transfer-portfolio.md §2–§5; docs/dev/EXERCISE-GUIDE.md.
- **Web:** WebSearch and WebFetch, as in R3a. Two pages could not be opened (§8).

## 2. What the research says

### 2.1 2D and 3D perspective-taking tasks (Found)

- **One ability, several tasks.** Four tasks in 110 students: the Spatial Orientation Test (SOT: a 2D array, point on an arrow circle), two picture-selection tasks with 3D objects and a figure (a doll viewing two discs, eight choices; a figurine "photographing" three objects, eight choices) and a landscape-memory task. The three non-memory tasks correlated .58–.69; a bifactor model, one general perspective-taking factor plus task-specific factors, fitted best; the SOT was informative over a wide range of ability; the memory-heavy landscape task measured something else (r = .28–.47 with the others, α = .47). The authors judged each of the three a valid measure on its own (Brucato, Frick, Pichelmann, Nazareth & Newcombe 2022 [FT-ms]).
- **Immersive versus 2D.** A walking VR task (view a map for 2 s, take the perspective, walk to the hidden target) correlated .69 with the computerised SOT (.86 disattenuated); VR angular error was higher (22.2° against 16.7°), distance error was a separate ability, and in both tasks error grew with the perspective shift and was lower on body axes (front, back, left, right) (He, Chrastil & Hegarty 2022 [FT]).
- **Depth cues versus immersion.** In mental rotation, a 2D display and an anaglyph 3D display gave the same pattern; only a head-mounted, tracked display changed it (slower rotation about the line of sight), which the authors read as egocentric encoding in immersion; depth cues alone were not enough (Kozhevnikov & Dhond 2012 [FT]; no perspective-taking task in that paper).
- **Perspective taking is its own transformation.** Imagining standing at one object, facing a second and pointing to a third draws on an ability separable from array rotation and from object manipulation, and it predicted navigation beyond mental rotation (Kozhevnikov & Hegarty 2001 [AB]; Kozhevnikov, Motes, Rasch & Blajenkova 2006 [AB]). Imagined viewer rotations are faster and more accurate than imagined array rotations (Wraga, Creem & Proffitt 2000 [AB]). Past about 90° of shift, errors suggest body-centred coding of the array (Kozhevnikov & Hegarty 2001 [AB]).
- **Two levels.** In a 3D scene with an avatar at a table, judging what the avatar can see (level 1) did not slow with the angle between viewer and avatar, while judging left and right from the avatar's view (level 2) did and was faster when the participant's own posture matched the avatar's (Kessler & Rutherford 2010 [FT]). In a 3D object-and-marker task ("would the green square be visible?" after an imagined move of the viewer or turn of the object), perspective-taking performance did not fall steadily with angle as rotation did: it changed direction around 60° over 30–120°, a profile the author calls a notch (Negen 2025 [FT]; the direction of the notch was not clear in the extract I read).
- **Development and questions.** Children choosing which of four photographs a toy photographer took (one, two or four objects; 0°, 90°, 180°) improved most between 7 and 8 years, and egocentric choices were common; questions about a particular item from another place ("what would be closest to you?") were easier than picture choices, unless the array had to be rotated (Frick, Möhring & Newcombe 2014 [FT], reviewing Huttenlocher & Presson).
- **Navigation.** In 94 young adults, a figurine-photo perspective task predicted two of three navigation paradigms (β = .22 and .30), and mental rotation predicted the two virtual ones (Lader, Nguyen & Newcombe 2025 [FT]). The computerised SOT correlated −.31 to −.36 with a test of left and right turns along a route on a map and with self-rated sense of direction (Friedman et al. 2019 [FT-ms]).

### 2.2 Cues, display and phones (Found)

- **A figure at the stand point.** On an immersive desktop park scene with 3D objects seen obliquely, a human avatar improved perspective taking over an arrow and over no cue, and a chair did as well as the avatar (Gunalp, Moossaian & Hegarty 2019 [AB]; viewing details from Gunalp et al. 2021). On a map-like display seen from above, an arrow and a human figure helped equally (both cut response time; in the second experiment both cut error), and the benefit did not vary with the perspective shift (Gunalp, Chrastil & Hegarty 2021 [FT]). The authors attribute the difference to realism, viewing angle and how easily a 3D figure is embodied.
- **Objects.** Directional or animate objects add variance unrelated to perspective taking, which is why the computerised SOT replaced them with non-directional objects (Friedman, Kohler, Gunalp, Boone & Hegarty 2019 [FT-ms]). Orient already follows this (js/ex/orient/gen.js, GLYPHS).
- **Display size.** At equal visual angle, a wall-sized display raised a spatial-orientation test score over a desktop monitor (about 26 % in a pilot; egocentric instructions gave 66.5 % against 47.2 % for exocentric ones, and unbiased users matched the egocentric group on the large display and the exocentric group on the small one), with no effect on mental rotation tests (Tan, Gergle, Scupelli & Pausch 2006 [FT]). Phones were not tested.
- **3D maps on phones.** Locating buildings with a 3D mobile map took longer than with a 2D map (142.7 s against 86.7 s per task, N = 16), with more workload and no gain in pointing accuracy; egocentric alignment was hard in 3D, and with practice users moved to 2D-like strategies (Oulasvirta, Estlander & Nurminen 2009 [FT]).
- **Slant in pictures.** Observers underestimate the slant of surfaces shown in perspective images with a small field of view, by a curved, compressive function (Todd, Christensen & Guckes 2010 [FT]). A tilted board on a phone will look flatter than it is.

### 2.3 Training (Found)

- No study that trains perspective taking itself with a transfer test was found [gap; searched: perspective-taking training, SOT practice, perspective-taking intervention 2021–2023]. v1.0 and v1.2 found none either (B-tasks §5; T1 §3.2).
- Mental-rotation practice with a taught strategy went with better perspective taking at follow-up (Meneghetti et al. 2017 [SR via T1 §2.3]).
- A 12-day virtual-town programme (N = 15) improved cognitive-map learning but not a perspective task or mental rotation (McLaren-Gradinaru et al. 2020 [FT]).
- A computerised SOT showed 2.93° less error than the paper version, and men 9.22° less than women (N = 165), with no interaction (Friedman et al. 2019 [FT-ms]).

### 2.4 What Parallax has now (repository)

- **Orient** (EX-08): a top-down 100 × 100 map of 5, 7 or 9 non-directional objects; "Imagine you are at A, facing B. Point to C"; an arrow circle whose top is B; dims `shift` (four 45° bins of the heading against map-up), `objects`, `tolerance` (40, 30, 20°); the egocentric answer (pointing as drawn with map-up ahead) is right only at chance rate in the first bin; the key is never within 20° of ahead or behind; bet `strategy`; compare principle `swap` (js/ex/orient/layers.js); format `orient:map-point-from-viewpoint`.
- **View Match** (probe PR-2): a round table with 3–5 simple solids (cube, pyramid, cylinder, cone, sphere) seen obliquely from the viewer's side; a flag on the rim marks a camera; four pictures; the key is the view from the flag. Its format `viewmatch:scene-from-marked-spot` ("perspective pictures of a scene from a marked spot") is reserved (tests/node/formats.test.mjs).
- **Other Way Round**'s where-am-I strand reserves "an arrow circle of directions → the position on a map".
- **Homing's kit** (js/ex/homing/view.js) has a 3D stage, an arrow-circle dial with fine buttons, and landmark models built from primitives (mountain, mast, windmill, spire, dome).

## 3. What a 3D tabletop would add (Inference)

1. **Variety of presentation.** The same transformation on a symbolic map and on a scene. Training on one look risks a map-specific routine (T1 F3); two looks of one task are the cheapest defence, and the variety mechanism is T1's best-evidenced (B). Brucato et al.'s bifactor result says the general factor is shared and the task-specific parts differ, which is the room a second look works in.
2. **A transformation the map lacks.** On a tilted board the angles drawn on the screen are not the angles on the ground: a player must undo the tilt (foreshortening) before or while taking the perspective, and some objects hide others. Reading directions on a slanted, foreshortened plane is what a landscape seen from a hill, a scale model or a sports field asks of a viewer.
3. **A concrete partner for the abstract map.** Map and scene items of one layout form a concrete-and-idealised pair; T1 §2.3 (M6) cites concreteness fading (Goldstone & Son 2005) as the best form of bridging. A comparison round can show the same layout at 90° and at 35°.
4. **What it will not add:** immersion. A phone shows a small, static, exocentric view; the studies that found 3D-specific effects used head-mounted or large displays (Kozhevnikov & Dhond 2012; Tan et al. 2006), and a 3D map on a phone was harder, not better (Oulasvirta et al. 2009).

## 4. Design proposal

### 4.1 Form

A **variant** of Orient, not a new exercise: `variants: ['map', 'scene']` with `map` first, so every stored item keeps its meaning; one rating, with a `V_OFFSET`-style difficulty offset for `scene` (hand-set, then refitted from pooled exports, as Knots does for its variants). New dims are appended (EXERCISE-GUIDE §3: dims and levels append-only), and `ignores(params)` names the scene-only dims for map items. Format `orient:scene-point-from-viewpoint`. The answer stays `angle`, the chance stays 2 × tolerance / 360.

### 4.2 The board and the camera

- **Board:** a square slab (not a round table) with a faint ground grid and a raised rim, so its tilt is visible (texture and outline counter the slant compression of Todd et al. 2010). Objects: Orient's twelve non-directional glyphs as low-poly models (tree, well, rock, lamp, tower, barrel, fountain, bush, silo, stump, bell, cairn), in Parallax's stimulus tokens, with heights from low (stump, rock) to tall (tower, silo) so occlusion happens. No flag, no cube-pyramid-cylinder-cone-sphere set (View Match's look).
- **Camera:** fixed per item and static (no orbiting: turning the board would let players align it to the heading and would add motion). Azimuth from the `shift` bin, measured as the heading A → B against the camera's forward direction across the board (the analogue of map-up); elevation from the `view` dim; a moderate field of view (30–40°); distance chosen so the board fills a square plate.
- **Stand-point figure:** a simple standing figure (or a chair facing B, which helped as much as an avatar in Gunalp et al. 2019) at A, facing B, on the first scene levels only.
- **Drawing:** SVG, painter's order, flat-shaded faces computed from the same projection the validator uses (deterministic polynomial trigonometry, as js/ex/orient/gen.js and js/ex/viewmatch/gen.js already do). This needs no WebGL context, cannot disagree with the validator, and costs little on phones (9 objects × about 30 faces). WebGL (the shared stage3d) stays an option for a later, richer look.

### 4.3 Dims (hand-set; refit from pooled exports)

| Dim | Levels | Step (logit) | Reason |
|---|---|---|---|
| `view` (scene only) | straight down with figure; 60° with figure; 45°; 32° | about 0.35 per level | Lower elevation compresses angles across the board (Todd et al. 2010) and hides more; the figure helps the first step on 3D scenes (Gunalp et al. 2019) and is removed as the scene gets harder. Coupled into one ladder because "no figure from straight down" adds nothing the map lacks |
| `shift` | as now: four 45° bins | 0.8 | Error grows with shift (He et al. 2022) |
| `objects` | as now: 5, 7, 9 | 0.3 | More search and more occluders |
| `tolerance` | as now: 40, 30, 20° | 0.8 | — |

Below 30° elevation the board's tilt becomes hard to read on a phone [Inference from Todd et al. 2010]; keep 32° as the floor until data say otherwise.

### 4.4 Generation and validation (Proposal)

- **Generation:** reuse Orient's `build` for the ground layout (the key, the heading, the uniform answer away from the axes, the sight-line and spacing rules), then choose the camera and check the picture. Retry with forked seeds; the fallback is Orient's fixed layout with a camera at the level's elevation.
- **Validator, in addition to Orient's checks (which stay the key's proof):**
  1. Re-project every object with the stored camera; A, B and C lie inside the plate with margins.
  2. Visibility: each of A, B and C at least 70 % visible and every object at least 24 px tall on a 320 px plate, by casting rays through a coarse grid of the picture against the objects' solids (View Match's ID-buffer method in its validator, js/ex/viewmatch/gen.js header).
  3. Name tags: the projected tag boxes of A, B and C (and of every object at levels that tag all) do not overlap and stay inside the plate.
  4. The *flat reading* (the angle between the screen projections of A → B and A → C) is recorded with the item; at elevations of 45° and lower, it must miss the key by more than the tolerance on a set share of items (§4.5).
  5. The figure, where shown, stands at A and faces B within 1°.

### 4.5 Shortcut solvers and error models

- **Egocentric pointing** (the screen's up taken as ahead): bounded exactly as Orient bounds the map's version, at chance rate in the first `shift` bin.
- **Flat reading:** reading the angle as drawn on the screen. Straight down it equals the key, as measuring on the map does now (Orient's analytic card); on a tilted board it is a real error that the variant trains people to undo. The node test reports, per level, how often flat reading lands within tolerance; at 45° and 32° the generator steers that share to at most about half (a running target, as View Match uses for its cheap picks).
- **Screen-depth front/back:** "C is behind me when it is farther from the camera than A is." The test reports it per level; the heading's independence from the camera keeps it near chance.
- **Show-me plays** are feedback, not questions (T1 §5.4).

### 4.6 Show me, Watch and Try

- **Show me** (from the grading model): (1) the camera rises to straight down over about 1.5 s, so the scene becomes the map; (2) the board turns about A until B is straight up, as in the map's show-me; (3) the angle is read and carried to the circle. It never moves the camera to A or renders A's view. Reduced motion: keyframes about 400 ms apart (EXERCISE-GUIDE §5).
- **Watch** for the variant (first scene item only): the same layout shown as the map, then tilted to 60° with the figure at A ("the same board, seen from the side"), then the question.
- **Try:** one item straight down with the figure, one at 60° with the figure, one at 45°.

### 4.7 Strategy cards, comparison and bridge

- **New card, "Look down on it"** (analytic): picture the camera rising until you look straight down; then turn the board as on a map. It matches what Oulasvirta et al.'s phone users drifted to. The existing "Step into the map" card becomes "step onto the board" for scene items.
- **New comparison principle, `tilt`:** "A tilted board squashes distances from near to far, so angles that open away from you look different from the true ones; the answer comes from the board, not the screen." Like `swap`, it must be proved on the model in a node test (tests/node/layers-orient.test.mjs) before it can be stated.
- **Bridge (draft):** reading a landscape from a viewpoint or a scale model of a building, and giving directions from someone else's place in a room. Whether practice here changes either has not been tested.

### 4.8 Phones and accessibility

- Portrait 360 × 640: question line, a square board of about 300 px, the arrow circle below; sideways (640 × 360 and up): board left, circle right. fit.py's five sizes apply (docs/dev/v1.3/PART2.md).
- The board is aria-hidden; the description names the objects and says the board is seen from the side at the level's angle; keyboard play is the circle's (← →, Shift for 1°, Enter).
- Objects are told apart by shape and name, never by colour alone; the figure and tags carry words ("you", "facing", "point to", as the map's badges do).

### 4.9 Tests and acceptance (Proposal)

Node: ≥ 10,000 seeds over every level combination of the variant; generate never throws; validate re-derives the key from ground positions and the visibility and tag checks from the projection; the shortcut and error-model rates above, per level; p95 CPU under 20 ms (the ray grid is the cost: a 64 × 64 grid of rays against nine objects is well within it, Inference). Formats test: the new token is not reserved. E2E: harness_orient for the variant on file:// and in srcdoc, both input methods, fit.py at the five sizes, screenshots in light and dark. A fresh-player run of the variant's first items (rule 16).

## 5. Alternatives considered and rejected

| Alternative | Why not |
|---|---|
| "Which picture shows the view from the figure?" | View Match's reserved format |
| Rendering A's own view (in the stimulus or in show-me) | A perspective picture from a marked spot: View Match's material, and it turns the task into perception |
| Visibility questions ("can the figure see the well?") | Level-1 perspective taking does not slow with angle, so it is not the transformation Orient trains (Kessler & Rutherford 2010) |
| Left/right/front/behind questions from the figure's place | Level 2 and valid, but a coarse version of pointing; usable as Try steps or a first band if fresh-player runs show the scene start is too hard |
| Letting the player orbit the board | Aligning the board to the heading removes the transformation; adds motion |
| Pointing up or down (imagined elevation) | No research found; a phone cannot take a 3D pointing answer cleanly |
| A phone-held "magic window" | Dropped for Reckon in v1.2 (docs/dev/DECISIONS.md, 18 Nov: O44) for the same reasons |
| A separate exercise | One task, one rating and one strategy bet: a variant keeps the record together |

## 6. Risks

1. **View Match contamination.** Both show objects on a surface and ask for an imagined viewpoint; only the response and look differ. Mitigations: no picture choice and no view from A anywhere; a board, models and camera unlike View Match's; the variant's format token logged per trial; pooled analyses compare View Match change by scene exposure. Stronger: let the bet-trial machinery assign the scene variant on or off per player period (an `assign` event), so its effect on View Match is randomised within players (T1 §5.3). Whether to do this is the lead's call.
2. **Phones.** Small, exocentric, static views are where 3D helped least (Tan et al. 2006; Oulasvirta et al. 2009); labels and occlusion crowd a 300 px board. The validator's size, visibility and tag checks are the guard; fit.py and screenshots the proof.
3. **Strategy flattening.** Players may convert every scene to a map in their heads. That is the "look down on it" card, a legitimate strategy; the variant still trains the conversion.
4. **Unknown difficulty.** The `view` steps and the variant offset are guesses; pooled exports refit them.
5. **Slant misperception.** Below 30° elevation the board's tilt may be misread; the floor stays at 32° and the board keeps its grid and rim.
6. **Sex and strategy differences** on the SOT (about 9°; Friedman et al. 2019) may differ for scenes with a figure (Brucato et al. note smaller differences on agent tasks); worth reporting, not designing around.

## 7. References

- Brucato, M., Frick, A., Pichelmann, S., Nazareth, A., & Newcombe, N. S. (2022). Measuring spatial perspective taking: Analysis of four measures using item response theory. *Topics in Cognitive Science*. https://doi.org/10.1111/tops.12597 (author copy https://par.nsf.gov/servlets/purl/10352197) [FT-ms]
- Friedman, A., Kohler, B., Gunalp, P., Boone, A. P., & Hegarty, M. (2019). A computerized spatial orientation test. *Behavior Research Methods*. https://doi.org/10.3758/s13428-019-01277-3 (author copy on the Hegarty lab site) [FT-ms]
- Frick, A., Möhring, W., & Newcombe, N. S. (2014). Picturing perspectives: Development of perspective-taking abilities in 4- to 8-year-olds. *Frontiers in Psychology* 5, 386. https://doi.org/10.3389/fpsyg.2014.00386 [FT; SR for Huttenlocher & Presson 1973, 1979]
- Gunalp, P., Moossaian, T., & Hegarty, M. (2019). Spatial perspective taking: Effects of social, directional, and interactive cues. *Memory & Cognition*. PubMed 30783909; https://read.qxmd.com/read/30783909 [AB]
- Gunalp, P., Chrastil, E. R., & Hegarty, M. (2021). Directionality eclipses agency: How both directional and social cues improve spatial perspective taking. *Psychonomic Bulletin & Review*. https://doi.org/10.3758/s13423-021-01896-y [FT; journal inferred from the DOI]
- He, C., Chrastil, E. R., & Hegarty, M. (2022). A new psychometric task measuring spatial perspective taking in ambulatory virtual reality. *Frontiers in Virtual Reality* 3, 971502. https://doi.org/10.3389/frvir.2022.971502 [FT]
- Kessler, K., & Rutherford, H. (2010). The two forms of visuo-spatial perspective taking are differently embodied and subserve different spatial prepositions. *Frontiers in Psychology* 1, 213. https://doi.org/10.3389/fpsyg.2010.00213 [FT]
- Kozhevnikov, M., & Hegarty, M. (2001). A dissociation between object manipulation spatial ability and spatial orientation ability. *Memory & Cognition* 29(5), 745–756. [AB]
- Kozhevnikov, M., Motes, M. A., Rasch, B., & Blajenkova, O. (2006). Perspective-taking vs. mental rotation transformations and how they predict spatial navigation performance. *Applied Cognitive Psychology* 20(3), 397–417. https://doi.org/10.1002/acp.1192 [AB]
- Kozhevnikov, M., & Dhond, R. P. (2012). Understanding immersivity: Image generation and transformation processes in 3D immersive environments. *Frontiers in Psychology* 3, 284. https://doi.org/10.3389/fpsyg.2012.00284 [FT]
- Lader, J. L., Nguyen, K. V., & Newcombe, N. S. (2025). Individual differences in navigation skill: Towards reliable and valid measures. *Cognitive Research: Principles and Implications* 10, 27. https://doi.org/10.1186/s41235-025-00642-5 [FT]
- McLaren-Gradinaru, M., Burles, F., Dhillon, I., et al. (2020). A novel training program to improve human spatial orientation: Preliminary findings. *Frontiers in Human Neuroscience* 14, 5. https://doi.org/10.3389/fnhum.2020.00005 [FT]
- Negen, J. (2025). Mental rotation, perspective taking, and performance profiling. https://doi.org/10.1007/s10339-025-01269-6 (PMC12339577) [FT; journal not shown on the page]
- Oulasvirta, A., Estlander, S., & Nurminen, A. (2009). Embodied interaction with a 3D versus 2D mobile map. *Personal and Ubiquitous Computing* 13, 303–320. https://doi.org/10.1007/s00779-008-0209-0 [FT]
- Tan, D. S., Gergle, D., Scupelli, P., & Pausch, R. (2006). Physically large displays improve performance on spatial tasks. *ACM Transactions on Computer-Human Interaction* 13(1), 71–99. https://microsoft.com/en-us/research/wp-content/uploads/2016/02/tochi2006-largedisplays.pdf [FT]
- Todd, J. T., Christensen, J. T., & Guckes, K. C. (2010). Are discrimination thresholds a valid measure of variance for judgments of slant from texture? *Journal of Vision* 10(2):20. https://doi.org/10.1167/10.2.20 [FT]
- Wraga, M., Creem, S. H., & Proffitt, D. R. (2000). Updating displays after imagined object and viewer rotations. *JEP: Learning, Memory, and Cognition* 26(1), 151–168. https://doi.org/10.1037/0278-7393.26.1.151 [AB]
- Taken from earlier Parallax notes (their reading levels apply): Meneghetti et al. 2017, Goldstone & Son 2005, the transfer failure modes and the bet grades (docs/research/v1.2/T1-transfer-portfolio.md); the SOT's history and the PTSOT packet's copyright (docs/research/v1.0/B-tasks.md §5).

## 8. Could not open

Each also appended to docs/research/ACCESS.md (v1.3 section).

- **A comparison of a 2D pen-and-paper orientation test with a 3D real-world pointing task** (PMC9886631): the permission prompt was not answered (do not retry). Needed: how a 2D test relates to real 3D pointing. Assumed: He et al. 2022's VR result.
- **A 2025 Journal of Environmental Psychology paper** (madoc.bib.uni-mannheim.de, file S0272494425000672): a bot-check page blocked it; its relevance is unknown.
- **Gunalp, Moossaian & Hegarty (2019)** full text: abstract only. Needed: the 3D scene's viewing angle, N and effect sizes. Assumed: the details reported in Gunalp et al. 2021.
- **Kozhevnikov et al. (2006)** and **Kozhevnikov & Hegarty (2001)** full texts: abstracts only. Needed: sample sizes and effect sizes.
- **Wraga, Creem & Proffitt (2000)** full text: abstract only. Needed: whether the arrays were tabletop or room-scale, and the effect of rotation angle.
- **A study that trains perspective taking with a transfer test**: none found; PubMed record 31144028 (a training study from the search) was behind a browser check.
