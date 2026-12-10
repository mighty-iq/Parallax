# R3a: new exercises for closure speed, spatial scanning and visual imagery

Research note for Parallax v1.3 part 3 (docs/dev/v1.3/PART2.md, "R3", question a; backlog item O61 in docs/dev/PLAN-v1.3.md). Written 2026-12-10 between 19:30 and 20:40 UTC by research subagent R3. Only this note and docs/research/ACCESS.md were written; no app file was changed.

Status: complete. Several primary sources could not be opened (licensed test manuals, Carroll 1993, some paywalled papers, and pages whose permission prompt was not answered); each is listed under "Could not open" with the assumption used meanwhile.

## 0. Answers in brief

| Ability (CHC code) | Best trainable task for Parallax | Proposed exercise (working name) | Bet | Evidence grade | Cost |
|---|---|---|---|---|---|
| Closure speed (CS) | Name a familiar object from a brief, fragmented view; many exemplars and kinds of degradation | **Glimpse** | `variety` | **C** for gains that reach new exemplars of the trained kind; **D** for transfer beyond closure tasks | L (an object set must be drawn) |
| Spatial scanning (SS) | Find the route through a cluttered field: which letter the shortest route passes on a street map with roadblocks; which end a wire reaches | **Routes** | `strategy` | **D** | M |
| Visual imagery (IM) | Build a figure from moves you never see drawn, then inspect it (where the pen stops, which drawing, how often the line crosses itself) | **Pen in mind** | `load` | **D** (experimental) | M |

- **Build order (Inference):** Glimpse first: CS is the best-defined of the three factors, Parallax has nothing like it (Hidden trains CF, where the target is known in advance), and the evidence on varied-exemplar training is the best of the three. Routes second: cheap, exactly verifiable, phone-friendly, but SS is weakly defined and its tasks overlap planning (Gf) and perceptual speed. Pen in mind as an experimental exercise: IM is the least distinct factor (imagery quality correlates .72 with visualisation), imagery strength did not improve with training in the one study found, and people solve imagery tasks with non-pictorial strategies.
- **No transfer study** was found for any of the three abilities. Perceptual learning of degraded-object recognition is largely specific to the trained objects unless exemplars vary; maze and route-selection tasks load on fluid ability and perceptual speed; imagery training improved metacognition, not imagery strength.
- **Protected material:** the ETS kit's CS-1 to CS-3 and SS-1 to SS-3 tests are licensed research instruments; KABC-II has a closure subtest and a grid route-planning subtest; the Hooper test, Wechsler-family and Porteus mazes and a driving-fitness maze screen are clinical. Every proposal below draws its own items, takes its own name, and needs a line in the test-overlap notes (js/ui/overlap.js).
- **Reserved probe formats** (tests/node/formats.test.mjs) are not touched by any proposal; the closest is Pattern Memory's grid recall, which Pen in mind avoids (it never shows the figure before the question).

Grades use the scale of docs/research/v1.2/T1-transfer-portfolio.md §3: A meta-analytic or replicated evidence that the mechanism produces this transfer; B meta-analytic evidence for the mechanism in learning generally, or several controlled spatial studies; C one or a few controlled studies, near transfer only, or mixed results; D untested for spatial training.

## 1. Method and reading levels

- **Repository read:** CLAUDE.md (standing rules), docs/dev/v1.3/PART2.md, docs/dev/PLAN-v1.3.md, docs/dev/v1.2/deferred-sweep.md (O46, O47, O60, O61), docs/research/v1.0/A-evidence.md §6 and B-tasks.md §8, §11, §14 (where v1.0 left CS, SS and IM out "for low evidence per build cost"), docs/research/v1.2/T1-transfer-portfolio.md (§0–§3, §5), docs/dev/EXERCISE-GUIDE.md, js/ex/registry.js (ability codes and answer types), tests/node/formats.test.mjs (the reserved formats), and js/ex/orient/, js/ex/knots/ in ranges.
- **Web:** WebSearch for titles, WebFetch for pages and PDFs. The fetch tool returns a model-written extraction of the page, so numbers come from that extraction, not from my own reading of the PDF.
- **Reading levels** after each source: **[FT]** full text through the fetch tool; **[FT-ms]** an author copy or manuscript; **[FT-ocr]** a scanned report read through OCR; **[AB]** abstract or publisher summary only; **[SR]** secondary report, with the reporting source named; **[REC]** a catalogue, licence or product page; **[WP]** a non-academic web page read in full; **[unverified]** general knowledge not checked in this pass.
- **Labels:** **Found** = what a source reported; **Inference** = my reading of it; **Proposal** = a design proposal for Parallax.

## 2. Closure speed (CS)

### 2.1 Definition and measurement (Found)

- **History.** Thurstone's factorial study of perception (1944) found several closure factors; the one later called speed of closure was first marked by the Street Gestalt Completion test (1931) and Mutilated Words; later studies defined it with Close Ups, Figure Completion, Hidden Print and Mutilated Words. Its core seems to be recognising a stimulus from incomplete information [SR via Lohman 1977, FT-ocr].
- **Reference tests.** The 1976 ETS kit marks CS with CS-1 Gestalt Completion, CS-2 Concealed Words and CS-3 Snowy Pictures [REC, ETS kit page]. The manual with formats, time limits and reliabilities is not openly available (Could not open).
- **CHC definition.** Quickly identifying a familiar, meaningful object from incomplete or obscured input without knowing in advance what it is; also called Gestalt perception. Flexibility of closure (CF) differs in that the figure is known in advance [SR: McGrew's 2014 codebook of the Schneider & McGrew 2012 definitions].
- **Factor status.** In a confirmatory analysis of 17 reference tests (N = 213), a five-factor model with CS as its own factor (beside VZ, SR, MV and a combined perceptual-speed/CF factor) fitted acceptably (RMSEA .063, CFI .915), and a second-order Gv factor fitted too (Burton & Fogarty 2003 [FT-ms]). Messick & French (1975) found content-specific closure factors (figural, symbolic, semantic) and a second-order figural closure factor that joined speed and flexibility [SR via Lohman 1977].
- **Reliability is modest.** Street Gestalt α = .38 in a combined sample of 364 (partly because early items were too easy; Lohman 1977); Gestalt Completion ω = .64 (20 items in two 2-minute halves; Walker, Palermo & Gignac 2024 [FT]); a 10-item Degraded Pictures task .73 (Kozhevnikov, Kosslyn & Shephard 2005 [FT]).
- **"Closure" is not one ability.** Mooney faces and Gestalt Completion share a latent correlation of .44 (N = 263; Walker et al. 2024); a computerised Gollin test did not correlate with the Mooney Face Test (Foreman 1991 [SR via the Wikipedia article on the Gollin test]).
- **Cross-links.** A Degraded Pictures task adapted from Snowy Pictures is a performance measure of *object* imagery: "object visualisers" were more accurate on it than verbalisers and marginally more than "spatial visualisers" (Kozhevnikov et al. 2005 [FT]). In airport X-ray inspection, a broad Gv composite correlated about .40 with detection in students and professionals (N = 240; Hättenschwiler et al. 2019 [FT]); that composite was not CS alone.

### 2.2 Formats (Found)

- Free naming of fragmented, silhouetted or noise-covered pictures under a time limit (Gestalt Completion, Snowy Pictures); degraded words (Concealed Words, Mutilated Words); two-tone Mooney faces ("which of three pictures holds a face?"); progressively completed line drawings (Gollin: five levels; a computerised version with about 420 levels, Foreman & Hemmings 1987) [SR via Lohman 1977; Walker et al. 2024; the Wikipedia Gollin article].
- Camouflage breaking: decide whether an unspecified target is hidden in a textured scene, then locate it (Chen & Hegdé 2012 [AB]; Branch et al. 2021 [FT]).
- A recent benchmark rebuilt the ETS factors with generated variants by varying "noise severity" for CS-1 to CS-3; humans averaged 78.8 % over its subtests against 55.9 % for the best model (Yuan et al., VISFACTOR, 2025–2026 [FT, partial]).
- **Inference:** free naming does not suit a phone app. The closest workable form is a picture shown first (briefly), then name options. Picture options would turn the task into matching fragments to a clean drawing (CF-like), so options should be words.

### 2.3 Training and transfer (Found)

- **Practice helps the practised items.** In Gollin's studies repetition improved recognition, training improved it more, training at an intermediate level of completeness transferred better to the most fragmented level than training with complete pictures, and gains were largest for the trained objects [SR via the Wikipedia Gollin article; Gollin 1960 not opened].
- **The perceptual closure effect.** A moderately fragmented study picture primes later identification more than a very fragmented or an intact one (an inverted U; Snodgrass & Feenan 1990 [SR via Snodgrass & Kinjo 1998, AB]); the same holds for words, and the priming is perceptual and item-specific (Snodgrass & Kinjo 1998 [AB]; Snodgrass 1993, AFOSR report [FT]).
- **Object-specific perceptual learning.** Naming masked pictures of objects: thresholds fell by more than 20 % over 5 days; the learning did not carry to new objects but did carry across image size (Furmanski & Engel 2000 [AB]). Identifying faces and textures in noise: gains lasted about a year and were largely stimulus-specific (Hussain, Sekuler & Bennett 2011 [AB]).
- **Variety broadens it.** Training with four exemplars per object (low-contrast, masked, adaptive exposure; N = 44, three days) transferred to new exemplars and partly to new objects: an object-specificity index of .13 against .66–.75 in earlier single-exemplar studies. The absolute gains were small, about 8 ms (Baeck, Maes, Van Meel & Op de Beeck 2016 [FT]).
- **Camouflage.** People learn to break camouflage by learning the background's statistics; detection improved on new instances and on new targets in the trained backgrounds (Chen & Hegdé 2012 [AB]). Observers trained to asymptote detected targets at d′ ≈ 2.4 in free viewing and 2.2 at 50 ms exposure (Branch et al. 2021 [FT]; six observers).
- **Transfer to other abilities:** none found [gap; searched: closure or fragmented-picture training with transfer tests; Gestalt completion practice; Mooney learning].
- **Inference.** CS practice will raise performance on the trained task and, if exemplars and degradations vary, on new exemplars of the trained kinds of object. Whether it reaches closure tests with other materials, object imagery or anything further is untested. Two design rules follow from the evidence: (1) vary exemplars, poses and kinds of degradation, never one picture per object (Baeck 2016); (2) keep most training items at intermediate fragmentation rather than at threshold (Gollin; the closure effect).

### 2.4 Tests, apps and protected material

| Material | Owner or status | What it is | Rule for Parallax |
|---|---|---|---|
| ETS kit CS-1 Gestalt Completion, CS-2 Concealed Words, CS-3 Snowy Pictures | ETS; research instruments licensed per copy, with test-security undertakings [REC] | Fragmented pictures, partly erased words, pictures in visual noise | Never copy items or use the names |
| Street Gestalt Completion (1931) | Research test [SR via Lohman 1977] | Silhouette fragments of objects | Same |
| KABC-II Gestalt Closure | Pearson [SR: a table in a PMC article, see References] | The child "fills the gaps" in partially completed drawings | No inkblot-style partial drawings; no copying |
| Hooper Visual Organization Test | Western Psychological Services, 1957–1983; the Buros listing says out of print [REC] | Drawings of objects cut into pieces [unverified detail] | No cut-up-object format |
| CogniFit "Visual Organization Test" | Commercial; "based on Hooper's classic task" [WP] | Pieces of a letter in a circle; click the letter | An existing app doing closure-type assembly |
| Gollin Incomplete Figures | Research and clinical use (dementia, agnosia) [SR via Wikipedia] | Five levels of line-drawing completeness | No copying of its objects or levels |
| Mooney Face Test | Research test [SR via Walker et al. 2024] | Two-tone faces | Faces are out of scope |
| Snodgrass & Vanderwart pictures and fragmented sets | Research picture norms [SR via Snodgrass 1993] | 260 line drawings, fragmented at graded levels | Do not reuse |
| Clinical visual-perception batteries (TVPS, DTVP, MVPT; earlier Woodcock-Johnson editions) | Commercial [unverified] | "Visual closure" subtests | Name in the overlap note only, as a family |

**Inference:** degraded-object naming is an old, unowned paradigm; item sets, drawings and test names are owned. A Parallax version must draw its own objects. Because closure subtests sit in clinical batteries, the overlap note should say that practising closure may lift scores on them, as js/ui/overlap.js already does for other formats.

### 2.5 Proposal: "Glimpse" (working name)

**Task.** A familiar everyday object, drawn by Parallax as a line icon, appears with most of its outline missing (later also among clutter strokes, or partly covered), for a limited time. Then four names appear; the player taps the object's name. Abilities `['CS']`; cell `intrinsic-static` (Uttal's closure tasks); answer `choice`, chance .25; bet `variety`; format `glimpse:fragments-to-name`.

**Object set (the main cost).** About 30–40 categories at first, chosen for wide familiarity and distinct silhouettes (cup, key, umbrella, bottle, chair, house, tree, fish, bird, bell, anchor, scissors, glasses, kettle, lamp, hammer, boat, clock, leaf, star, heart, moon, lightbulb, car, bicycle, airplane, shoe, hat, book, guitar, …). Each category is a small parametric generator in its own pure file, not a fixed drawing: proportions, part shapes and pose vary by seed, so the player never sees the same picture twice (Baeck 2016). Each generator lists its telling parts (the cup's handle, the umbrella's hook) and a shape class (tall, wide, round, long) used to pick options. Drawings are the project's own (CC BY-SA 4.0 with the guide's figures; code MIT).

**Generation (Proposal).**
1. Draw the category (balanced; the player's session guard keeps a category from returning within about eight items), its exemplar parameters and pose (scale, small offset, rotation per the `turn` dim; mirror allowed where the object has no handedness).
2. Render the outline as polylines on a 320 px plate; keep a fraction of its length as fragments of seeded lengths, placed so that every telling part keeps at least a set share of its length up to the middle levels (none at the top levels).
3. At the clutter levels, add strokes cut from other categories' outlines (so clutter has the same curvature and length statistics as the object's own fragments) and keep them a minimum distance from the object's fragments.
4. Pick three distractor names: at the easy `options` level from other shape classes, later from the same shape class (mug, vase, bucket).
5. Retry with forked seeds up to 50 times; then a fixed-seed fallback (EXERCISE-GUIDE §4).

**Validator (independent; Proposal).** (1) Re-render the key exemplar from the stored parameters and check that every fragment sample lies on its outline within half a stroke width; (2) the kept fraction and fragment lengths match the level, and every fragment is at least about 6 px long on a 320 px plate; (3) an **ideal-observer check**: for each distractor's category, search a fixed bank of its exemplars (its generator at fixed seeds, on a grid of poses and scales, aligned on the fragments' bounding box) for the best directed chamfer fit of the fragments; the best distractor fit must be worse than the key's by a set margin. This proves that the visible information separates the options for an ideal observer; it cannot prove that people recognise the object, which pooled data must show (Risks). A distance-transform lookup per bank shape keeps the check within the 20 ms budget [Inference: about 200 fragment samples × a bank of 1,000–2,000 shapes].

**Difficulty dims (hand-set; refit from pooled exports).**

| Dim | Levels | Reason |
|---|---|---|
| `kept` | 70, 55, 42, 32, 24 % of the outline | Completeness is the classic difficulty axis (Gollin; Snodgrass) |
| `glimpse` | until answered; 3 s; 1.5 s; 0.8 s; 0.5 s, then a mask | "Speed" of closure; exposure never under 0.5 s, so frame drops on phones cannot decide an item (rule 7) |
| `clutter` | none; light; heavy | Camouflage: the fragments must be grouped against look-alike strokes |
| `turn` | upright; up to ±30°; up to ±90° | Turned objects are named more slowly [unverified; to be measured] |
| `options` | other shape classes; same shape class | Similar distractors need more of the object |

A Quick-style deadline (js/engine/pace.js) is an alternative to the `glimpse` dim once data exist.

**Shortcut solvers (node test, ≤ chance + 10 = 35 % over ≥ 2,000 items per level).**
- Stem-blind: the option name seen most in the last items; word length; the alphabetically first or last option; a category's base rate.
- Stem-based cheap features: a nearest-centroid classifier over the four options using the bounding-box aspect, ink length, fragment count, centroid offset, hull-area ratio and an orientation histogram, trained on a separate pool.
- The generator equalises the aspect of the options' typical shapes at the `options` level that needs it; where an object's overall shape is itself the telling cue (a long, thin object), the test reports the cell, and a scoped exception needs a DECISIONS line (rule 5).

**Two-minute start (Proposal).** Rules card: "A familiar object, mostly missing. Name it." Watch: an intact cup → most of its outline fades away ("the same cup, most of it missing") → the four names, "cup" ringed. Try 1: 70 % kept, untimed, one telling part marked (assist). Try 2: 55 %, untimed. Try 3: 55 %, a 3-second glimpse. Strategy cards: *whole first* (look at the whole plate and let the shape come; imagine the missing lines), *one telling part* (find a handle, a spout or a wheel, then check the rest), and *when to switch*. Show me: the missing outline draws itself back in, then the telling parts are ringed.

**Bet: `variety`.** Recognition learning stays with the trained pictures unless exemplars vary (Furmanski & Engel 2000; Hussain et al. 2011); with varied exemplars it reaches new exemplars and partly new objects (Baeck 2016). Glimpse bets that never-repeating exemplars, poses and degradations make the closure process, not the pictures, what is learned. Grade **C** for reaching new exemplars of trained kinds; **D** for anything further.

**Bridge (wording draft, honest).** Reading a sign through rain, spotting an animal in brush, making out a worn label, and the image inspection of X-ray screeners use quick closure. Whether practice here changes any of them has not been tested.

**Risks.**
1. The object set is content work, and recognisability is not guaranteed by the ideal observer: log the category with every trial (pooled exports can then refit category offsets and retire categories people fail at any completeness).
2. A small set is learned: the factor assumes the player does not know what is coming. Keep growing the set and never show the set as a list.
3. Names make it partly verbal; the app is English-only. Word Links (the verbal control) asks analogies, not names, so the overlap is small [Inference].
4. Timed exposure needs the painted-frame clock and a mask (rule 7); one exposure is a single onset, not a flash series (rule 8).
5. Test hygiene: the format is close to clinical closure subtests (§2.4).

## 3. Spatial scanning (SS)

### 3.1 Definition and measurement (Found)

- **Reference tests.** The ETS kit marks SS with SS-1 Maze Tracing Speed, SS-2 Choosing a Path and SS-3 Map Planning [REC]. Map Planning asks which numbered building the shortest route between two points passes on a street map with roadblocks [SR via the VISFACTOR benchmark, Yuan et al.].
- **CHC definition.** Rapidly and accurately surveying a wide or complicated field to find a target configuration or a route to an end point. McGrew's codebook adds that it is unclear whether this ability relates to large-scale, real-world navigation [SR: McGrew 2014 codebook].
- **What the tasks load on.** In an adult lifespan study of maze solving (three age groups; the sample size was not in the extract I read), time to *trace* a maze was predicted by perceptual speed, and the extra time to *solve* it (route selection) by fluid ability; the solve-minus-trace measure had α = .55 (Salthouse & Siedlecki 2007 [FT]). A route-planning "zoo trip" task also loaded on fluid ability.
- **Curve following**, the "find the path" half of the definition, is a serial operation: time grows with the length of curve followed, relative to the pattern's size, and slows when other curves run close (Jolicoeur and colleagues; Jeurissen et al. 2016 [both via docs/research/v1.1/R2-knots.md §1.1]). Grouping by connectedness spreads at a limited rate along the curve, while a unique colour lets one string be found in parallel (Roelfsema & Houtkamp 2011 [FT], a review).
- **Strategies.** In maze solving, eye and mouse records show two modes that rarely overlap, exploration and guidance, traded off against error tolerance and time (Zhao & Marquez 2013 [AB]).

### 3.2 Training and transfer (Found)

- Perceptual learning in visual search is often specific to the trained features and locations; when it transfers depends on the features' reliability (Yashar & Denison 2017 [FT], with its review).
- No training study of mazes, route planning or curve tracing with a transfer test was found [gap; searched: maze training transfer, route-planning training, curve-tracing practice]. A navigation training programme in a virtual town (cognitive maps, 12 days, N = 15) improved its own task but not perspective taking or mental rotation (McLaren-Gradinaru et al. 2020 [FT]); it is a neighbour of SS, not an SS study.
- **Inference.** SS tasks are a mix of scanning (perceptual speed), curve following (serial attention) and planning (fluid ability). That makes them a reasonable place for strategy teaching (search from both ends, rule out walled-off regions), and a weak place to expect capacity gains.

### 3.3 Tests, apps and protected material

| Material | Owner or status | What it is | Rule for Parallax |
|---|---|---|---|
| ETS kit SS-1 to SS-3 | ETS, licensed research instruments [REC] | Timed mazes; choosing a path; map planning with roadblocks | Never copy items or names |
| KABC-II Rover | Pearson [SR: PMC table] | A toy dog is moved to a bone on a checkerboard grid with rocks and weeds (route with obstacles) | No grid-with-obstacles "move the animal" format; no move-count answers |
| Wechsler-family Mazes (WISC-III, WPPSI) and the Porteus Maze Test | Pearson; clinical [unverified: general knowledge] | Pencil mazes | No pencil-maze format |
| Snellgrove Maze Task, and a touchscreen task based on it | Driving-fitness screening for older adults (2005); a commercial lab implementation [WP, Millisecond] | One large maze, timed | A maze exercise would practise a screening format |
| BrainHQ "Hawk Eye" (and an exercise named "Double Decision") | Commercial [WP; the second name from a search result only] | Brief peripheral search for an odd bird among similar ones | Avoid names and the format |
| Trail-making tasks | Clinical [unverified] | Connect numbered circles in order | Avoid |

### 3.4 Proposal: "Routes" (working name)

**Task.** Two variants on one rating (abilities `['SS']`; cell `intrinsic-static`, where Uttal places mazes; bet `strategy`):
- **route** (main): a street grid seen from above, some street segments closed by barriers, a start dot and a goal flag, and four lettered markers on the streets. "The shortest route from the dot to the flag passes which letter?" Tap the letter (or A–D). Chance .25. Format `routes:shortest-route-marker`.
- **trace** (first band and variety): three to eight wires run from numbered terminals on the left to lettered terminals on the right, crossing each other. "Where does wire 3 end?" Tap the end. Chance 1/n. Format `routes:wire-end`. It shares no over/under question with Knots.

No maze format, no animal moved to food, no move counting (§3.3).

**Generation and validator (route; Proposal).** Draw a grid, place barriers to produce a requested detour (the shortest route's length minus the street distance), then place the markers: the key on the shortest route, never at its ends; each distractor off every shortest route. The validator re-derives the street graph from the barrier list and runs breadth-first search from the start and from the goal: a marker is on *every* shortest route when the numbers of shortest routes through it from both ends multiply to the total, and on *none* when its two distances add up to more than the shortest length. The key must be on every shortest route and every distractor on none (on a grid every other route is at least two blocks longer, by parity). Markers are at least 44 px apart; barriers are bars at least 6 px thick.

**Generation and validator (trace).** Smooth splines with a random end permutation; crossings at 35° or more (R2 §5.2's legibility rule for ropes), no three wires within one crossing's radius, a minimum gap between wires that do not cross (the `spacing` dim), and the wires gathered into a loose bundle near the ends at the higher levels, so that a wire's last few millimetres do not point to its start. The validator follows each spline and confirms that the smooth continuation at every crossing is the true one.

**Difficulty dims (hand-set).** route: one ladder `field` coupling grid size (5–9 blocks) and detour (0, 2, 4, 6+ blocks), because not every pair exists; `traps` (0–2 distractors whose best route is only two blocks longer). trace: `wires` 3–8 and `spacing` open, close, tight. A Quick-style deadline later, since "quickly" is part of the factor.

**Shortcut solvers (≤ chance + 10).** route: the marker nearest the straight line from start to goal; the marker inside the start–goal rectangle; nearest the start; nearest the goal; the side with fewer barriers; stem-blind: the marker nearest the map's centre. trace: straight across (same rank); the end the wire's first segment points to; rank order preserved; the end whose final segment slope matches the start's. The generator redraws a configuration when a cheap rule finds the key, with a probability set from a running target, as View Match does (js/ex/viewmatch/gen.js header).

**Two-minute start.** Watch: the shortest route lights up from dot to flag; a barrier drops onto it; the route reroutes past letter B. Try 1: a five-block grid with one barrier, the route's first block drawn (assist); Try 2: two barriers; Try 3: a trace item with three wires. Strategy cards: *from both ends* (grow the route from the dot and from the flag until they meet), *rule out* (cross off regions the barriers wall off, then count blocks), *when to switch*.

**Bet: `strategy`.** The tasks admit named methods (search from both ends, prune enclosed regions, follow a wire slowly at crossings), and route selection loads on fluid ability (Salthouse & Siedlecki 2007), where a portable method is the most plausible carrier. Grade **D**: no SS training study exists; the strategy bet's B− comes from rotation and chemistry (T1 §2.3).

**Bridge (draft).** Route finding on a transit or street map, reading an evacuation plan, tracing a cable behind a desk. Whether practice changes navigation outdoors has not been tested, and it is not known whether this ability relates to large-scale navigation (McGrew's caveat).

**Risks.** Planning rather than scanning may dominate the route variant (Gf); the trace variant may become a perceptual-speed task. Clinical overlap (§3.3) needs an overlap note. Cost is low: grids, breadth-first search and splines, all in SVG; phone fit at 360 px is easy (a 7 × 7 grid gives about 45 px blocks).

## 4. Visual imagery (IM)

### 4.1 Definition and measurement (Found)

- **Carroll's view.** He defined the hypothetical factor as forming internal mental representations of visual patterns and called for research to clarify its status [SR via Burton & Fogarty 2003; Carroll 1993 not opened]. A course slide set lists IM as not clearly defined by existing research [WP, untitled slides]; McGrew's codebook gives the definition "forming very vivid images" with no example tests [SR].
- **Factor work.** In 213 adults, nine imagery tasks and four questionnaires gave three factors, imagery quality, imagery self-report and imagery speed. Imagery quality correlated .52 to .72 with the spatial primaries (.72 with VZ), and the authors left open whether it is a separate factor or part of VZ; self-reports of vividness for familiar scenes (VVIQ) related weakly or not at all to the spatial factors (Burton & Fogarty 2003 [FT-ms]). Their quality tasks include building a line pattern from spoken directions and judging where it ends, adding or removing dots on a base figure and choosing the result, mental superimposition and a sequence of mental transformations.
- **Imagery processes predict spatial tests; vividness does not.** In 79 adults, rotation accuracy, integrating pieces into a shape and adding or removing dots predicted several spatial tests, image-generation efficiency predicted spatial performance when the material was given verbally, image scanning predicted nothing, and vividness ratings correlated with no process measure (Poltrock & Brown 1982 [FT-ocr]). Accuracy on an image-scanning task (does the arrow point at one of the remembered dots?) correlated .39 with paper folding, .34 with form board and .47 with the visuospatial items of the Advanced Progressive Matrices, but not with object-imagery or vividness questionnaires (N = 48; Borst & Kosslyn 2010 [FT]).
- **Object versus spatial imagery.** Visualisers split into object visualisers (vivid, detailed images; good at degraded pictures and texture-grain judgements) and spatial visualisers (good at transformations) (Kozhevnikov et al. 2005 [FT]). Parallax's exercises are almost all spatial-imagery tasks.
- **Imagery tasks can be done without imagery.** People with aphantasia were as accurate or more accurate on mental comparisons (.960 against .930; N = 143) and reported propositional strategies far more often (49 % against 8 %) (Suggate, Milton & Tree 2026 [FT]); in the studies they review, aphantasic participants were slower but more accurate on mental rotation and used propositional strategies (Kay et al. 2024 [SR via Suggate 2026]), and showed similar visual working-memory accuracy with a different strategy (Keogh et al. 2021 [SR]).

### 4.2 Training and transfer (Found)

- **Imagery strength did not improve.** Five days of imagining gratings (about an hour a day, N = 9, no control group) left imagery strength measured by binocular rivalry unchanged, while metacognition (how well vividness ratings predicted the rivalry bias) improved and held at follow-up (Rademaker & Pearson 2012 [FT]). An earlier study of repeated imagining of a bisection stimulus or a low-contrast grating improved later *perception* (Tartaglia et al. 2009 [SR via Rademaker & Pearson]).
- **Imagery as a reading strategy:** eight 30-minute lessons on mentally simulating texts raised a standardised reading test in grade 3 (ηp² = .18) but not in grade 4, and did not change the lab measures of mental simulation (143 children; classes assigned, not randomised; de Koning, Bos, Wassenburg & van der Schoot 2017 [FT]).
- **Visuospatial working memory and maths.** In the largest randomised comparison of spatial training types (17,648 children), visuospatial working-memory and reasoning training improved maths learning more than rotation training (Judd & Klingberg 2021 [SR via T1 §2.2]).
- **An app with claims:** an imagery ("prefrontal synthesis") app for autistic children reported larger parent-rated language gains over three years in users who completed at least 1,000 exercises than in other users matched by propensity score (887 per group); the study was observational, developer-led and parent-reported, as its authors note (Vyshedskiy et al. 2020 [FT]).
- **Inference.** No study shows that practising imagery tasks improves imagery itself or transfers. What practice could plausibly build is the ability to generate and hold a figure from non-pictorial input and inspect it, which Parallax trains nowhere: every current exercise shows the figure it asks about. That component overlaps visuospatial working memory (Span) and visualisation, so IM's gains, if any, would show as near transfer to visuospatial memory and visualisation tasks.

### 4.3 Tests, apps and protected material

- Self-report questionnaires (VVIQ, OSIQ, QMI) are measures, not training tasks; Parallax should not copy their items [Found: names via Burton & Fogarty 2003; licences not checked].
- Imagery paradigms (image generation in grids, image scanning, mental synthesis, line patterns from directions) are research methods without known owners [Inference]. The ETS kit has no imagery factor [REC].
- Apps: one imagery-synthesis app for children (above); no imagery trainer with a transfer study was found [gap; the app-store survey was not done].

### 4.4 Proposal: "Pen in mind" (working name; experimental)

**Task.** A dot lattice (5 × 5 to 7 × 7) with a start dot. Moves appear one at a time as arrows with a count ("→ 2", "↓ 1", …), each for a set time, and vanish; the pen and its line are never drawn. Then one question (variants on one rating; abilities `['IM']`; cell `intrinsic-dynamic`; bet `load`; `experimental: true`):
- **where**: tap the dot where the pen stopped (answer `point`; chance 1 / dots). Starter band only, since a running tally solves it.
- **shape**: which of four drawings did the pen make? (`choice`, .25)
- **cross**: how many times did the line cross or touch itself: 0, 1, 2 or 3? (`choice`, .25)
- **draw** (a production variant, kept out of the level scale like Views' produce variant): draw the figure on the lattice.

Formats `pen:moves-to-endpoint`, `pen:moves-to-figure`, `pen:moves-to-crossings`, `pen:moves-to-drawing`. This is the line-pattern task of Burton & Fogarty's imagery-quality factor and of the Brooks matrix tradition [Brooks 1967 not opened], built as a game.

**Generation and validator (Proposal).** A random walk of axis-aligned moves of length 1–3 that stays on the lattice. For **shape**, build the four options from one skeleton with two binary choice points (one move mirrored or not; one move one longer or not), so the four figures are the four combinations. In choice space each option is one change from two others and two changes from the third, so no option is the hub (the stem-blind trap of one-change foils, which would make the key "most like the others"). In drawn segments the two choice points change different amounts, but symmetrically for every option; the node test measures what interactions are left. The key is one combination at random. The validator replays the moves on the lattice, recomputes the end point, the segment set and the crossing count, checks that the four options are distinct as segment sets, that their pairwise differences have the balanced structure, and that the key is the replayed figure; it never trusts the generator's bookkeeping.

**Difficulty dims (hand-set).** `moves` 3–9; `pace` 2.0, 1.5, 1.1, 0.8 s per move; `lattice` 5, 6, 7; for **cross**, how often the path returns near itself.

**Shortcut solvers (≤ chance + 10).** where: the dot nearest the start, the corner nearest the largest move. shape: stem-blind odd-one-out and most-alike by segment-set distance (balanced by construction), segment count, bounding box (the two choice points are chosen so the bounding box does not single out the key). cross: number of moves, number of reversals, net displacement. A running coordinate tally is a strategy, not a shortcut: it solves **where** and helps **cross**, and the strategy cards teach it.

**Two-minute start.** Rules card: "Moves appear one at a time. The pen is invisible: picture its line." Watch: three moves with the pen drawing visibly; the same three moves hidden; the line revealed. Try 1: three moves, **where**, the first move drawn (assist); Try 2: four moves, **where**; Try 3: four moves, **shape**. Strategy cards: *draw it in your mind*, *keep a tally* (count across and down), *when to switch* (tally for where the pen stops, picture for crossings and shapes).

**Bet: `load`.** The dims add moves and shorten their time, so the item works at the edge of what the player can generate and hold (T1 M1; near transfer only). `produce` fits the draw variant as a layer. Grade **D**.

**Bridge (draft).** Following spoken directions, building something from step-by-step instructions, sketching from a description. Untested.

**Risks.** (1) The construct: imagery quality is hard to separate from VZ and from visuospatial working memory; label the exercise experimental and read its learning curve in the Lab. (2) Propositional strategies (tallies) can replace imagery; that is acceptable under the `strategy` cards but must not let a tally decide **shape** items (the balanced options do that). (3) Pattern Memory's reserved format is grid patterns shown briefly and recalled: Pen in mind never shows the figure before the question, but its options are lattice drawings; the formats test should name the boundary, and pooled data can check whether Pen in mind moves Pattern Memory. (4) Timed moves need the painted-frame clock; nothing is saved while moves play (rule 7).

## 5. Fit with the measurement ladder (Inference)

- None of the three proposals uses a reserved format (tests/node/formats.test.mjs, the frozen list). Glimpse and Routes are far from every probe; Pen in mind is nearest to Pattern Memory (above).
- No probe measures CS, SS or IM. The Lab's learning curves on new exercises (T1 §5.2, preparation for future learning) apply at once: each new exercise is a task nobody has practised, and its first 60 rated trials give a learning slope that pooled data can relate to earlier exposure by bet. A CS or SS probe would need its own research round.
- Progress gains three ability rows (CS, SS, IM); the registry already knows the codes (js/ex/registry.js, ABILITIES).

## 6. Open risks

1. **Transfer is untested for all three**; the bets are bets, and the bridge texts must say so (rule 2).
2. **Glimpse's object set** is content work and its recognisability rests on people, not the validator; plan the category log and offsets from the first build.
3. **Routes** may train planning more than scanning; that is fine for a strategy bet but the ability label (SS) should be worded with McGrew's caveat.
4. **Pen in mind** may duplicate Span and VZ; experimental status and the Lab's learning curve decide whether it stays.
5. **Clinical overlap** for Glimpse (closure subtests) and Routes (mazes, Rover): overlap notes, no item or name copied.
6. **Primary sources not opened:** the ETS manual, Carroll 1993, Gollin 1960, Brooks 1967 and several abstracts-only papers (Could not open). The definitions and the history rest on secondary reports.

## 7. References

Reading level after each entry.

- Baeck, A., Maes, K., Van Meel, C., & Op de Beeck, H. P. (2016). The transfer of object learning after training with multiple exemplars. *Frontiers in Psychology* 7, 1386. https://doi.org/10.3389/fpsyg.2016.01386 [FT]
- Borst, G., & Kosslyn, S. M. (2010). Individual differences in spatial mental imagery. *Quarterly Journal of Experimental Psychology* 63(10), 2031–2050. https://doi.org/10.1080/17470211003802459 [FT]
- Branch, F., Lewis, A. J., Santana, I. N., et al. (2021). Expert camouflage-breakers can accurately localize search targets. *Cognitive Research: Principles and Implications* 6, 27. https://doi.org/10.1186/s41235-021-00290-5 [FT]
- Burton, L. J., & Fogarty, G. J. (2003). The factor structure of visual imagery and spatial abilities. *Intelligence* 31(3), 289–318. Author copy: https://research.usq.edu.au/download/fe5a3d14e14959861bf43408038ac28ab4c4195ca5a9a4c93f1241763f4712db/159587/Fogarty_Burton-Fogarty_The_factor_structure_of_visual_imagery.pdf [FT-ms]
- Chen, X., & Hegdé, J. (2012). Learning to break camouflage by learning the background. *Psychological Science* 23(11). https://doi.org/10.1177/0956797612445315 [AB]
- CogniFit, "Visual Organization Test" page. https://www.cognifit.com/battery-of-tests/visual-organization-test [WP]
- de Koning, B. B., Bos, L. T., Wassenburg, S. I., & van der Schoot, M. (2017; online 2016). Effects of a reading strategy training aimed at improving mental simulation in primary school children. *Educational Psychology Review* 29(4), 869–889. https://doi.org/10.1007/s10648-016-9380-4 [FT]
- ETS, Kit of Factor-Referenced Cognitive Tests (1976), ordering and licensing page. https://www-stg-pr.pt.ets.org/content/dam/static-resources/Media/Research/pdf/FRCT-KIT-76.pdf [REC]
- Furmanski, C. S., & Engel, S. A. (2000). Perceptual learning in object recognition: Object specificity and size invariance. *Vision Research* 40(5), 473–484. https://experts.umn.edu/en/publications/perceptual-learning-in-object-recognition-object-specificity-and-/ [AB; the page did not list the authors, so the attribution is unverified]
- Gollin figure test, Wikipedia (with its references to Gollin 1960, Foreman & Hemmings 1987, Foreman 1991). https://en.wikipedia.org/wiki/Gollin_figure_test [WP; SR for the studies]
- Hättenschwiler, N., Merks, S., Sterchi, Y., & Schwaninger, A. (2019). Traditional visual search vs. X-ray image inspection in students and professionals. *Frontiers in Psychology*. https://doi.org/10.3389/fpsyg.2019.00525 [FT]
- Hooper Visual Organization Test, Buros listing. https://marketplace.unl.edu/buros/test-reviews/alphabetical-list/hooper-visual-organization-test-the.html [REC]
- Hussain, Z., Sekuler, A. B., & Bennett, P. J. (2011). Superior identification of familiar visual patterns a year after learning. *Psychological Science* 22(6). https://doi.org/10.1177/0956797611409591 [AB]
- KABC-II subtest descriptions (Block Counting, Rover, Triangles, Gestalt Closure), a table in a PMC article whose full reference was not shown (2009, 9(3), 186–192). https://pmc.ncbi.nlm.nih.gov/articles/PMC2887024/table/T1 [SR]
- Kozhevnikov, M., Kosslyn, S. M., & Shephard, J. (2005). Spatial versus object visualizers: A new characterization of visual cognitive style. *Memory & Cognition* 33(4), 710–726. https://link.springer.com/content/pdf/10.3758/BF03195337.pdf [FT]
- Lohman, D. F. (1977). *The relationship between hypnotizability and speed of closure* (Technical Report 6, Aptitude Research Project, Stanford University). https://apps.dtic.mil/sti/pdfs/ADA050775.pdf [FT-ocr; SR for Thurstone 1944, Messick & French 1975, Hoffman et al. 1968]
- McGrew, K. S. (2014). *CHC theory codebook 1: Cognitive definitions* (Institute for Applied Psychometrics; slides). https://www.slideshare.net/iapsych/chc-theory-codebook-1-cognitive-definitions [SR of Schneider & McGrew 2012]
- McLaren-Gradinaru, M., Burles, F., Dhillon, I., et al. (2020). A novel training program to improve human spatial orientation: Preliminary findings. *Frontiers in Human Neuroscience* 14, 5. https://doi.org/10.3389/fnhum.2020.00005 [FT]
- Millisecond, "Maze Task" (based on the Snellgrove Maze Task). https://www.millisecond.com/library/mazetask [WP]
- Poltrock, S. E., & Brown, P. (1982). *Individual differences in mental imagery processes* (AFOSR-TR-82-0149, University of Denver). https://apps.dtic.mil/sti/pdfs/ADA112304.pdf [FT-ocr]
- Rademaker, R. L., & Pearson, J. (2012). Training visual imagery: Improvements of metacognition, but not imagery strength. *Frontiers in Psychology* 3, 224. https://pmc.ncbi.nlm.nih.gov/articles/PMC3392841 [FT]
- Roelfsema, P. R., & Houtkamp, R. (2011). Incremental grouping of image elements in vision. *Attention, Perception, & Psychophysics* 73(8), 2542–2572. https://pmc.ncbi.nlm.nih.gov/articles/PMC3222807 [FT; journal inferred from the DOI]
- Salthouse, T. A., & Siedlecki, K. L. (2007). Efficiency of route selection as a function of adult age. *Brain and Cognition* 63(3), 279–286 (online 2006). https://pmc.ncbi.nlm.nih.gov/articles/PMC3838961 [FT]
- Snodgrass, J. G. (1993). *Facilitation and interference in identification of pictures and words* (annual report, AFOSR grant F49620-92-J-0119). https://apps.dtic.mil/sti/pdfs/ADA261484.pdf [FT]
- Snodgrass, J. G., & Kinjo, H. (1998). On the generality of the perceptual closure effect. *JEP: Learning, Memory, and Cognition* 24(3), 645–658. https://acnpsearch.tweb-dev.unibo.it/singlejournalindex/54303905 [AB; SR for Snodgrass & Feenan 1990]
- Suggate, S. P., Milton, F., & Tree, J. (2026). Multimodal mental comparisons in those with and without aphantasia. *Neuropsychologia* 222, 109373. https://doi.org/10.1016/j.neuropsychologia.2026.109373 [FT; SR for Kay et al. 2024, Keogh et al. 2021, Pounder et al. 2022, Liu & Bartolomeo 2023]
- Suggate, S. P. (2024). Beyond self-report: Measuring visual, auditory, and tactile mental imagery using a mental comparison task. *Behavior Research Methods*. https://doi.org/10.3758/s13428-024-02496-z [FT; a knowledge-based task, not usable for Parallax]
- Untitled course slides on CHC definitions (California State University, Sacramento). https://www.csus.edu/indiv/c/christoc/242A/CHC%20DEFINITIONS.pdf [WP]
- Vyshedskiy, A., Khokhlovich, E., Dunn, R., et al. (2020). Novel prefrontal synthesis intervention improves language in children with autism. *Healthcare* 8, 566. https://doi.org/10.3390/healthcare8040566 [FT]
- Walker, D. L., Palermo, R., & Gignac, G. E. (2024). General figure and face-specific closure ability: Predictors of trait-autism? *Current Psychology* 43, 1179–1189. https://doi.org/10.1007/s12144-023-04351-4 [FT]
- Wimmer, M. C., Maras, K. L., Robinson, E. J., Doherty, M. J., & Pugeault, N. (2015). How visuo-spatial mental imagery develops: Image generation and maintenance. *PLoS ONE*. https://doi.org/10.1371/journal.pone.0142566 [FT]
- Yashar, A., & Denison, R. N. (2017). Feature reliability determines specificity and transfer of perceptual learning in orientation search. *PLoS Computational Biology* 13(12), e1005882. https://doi.org/10.1371/journal.pcbi.1005882 [FT]
- Yuan, Y., Liu, X., Huang, J.-t., et al. (2025–2026). Human cognitive benchmarks reveal foundational visual gaps in MLLMs (VISFACTOR). arXiv:2502.16435. https://arxiv.org/pdf/2502.16435 [FT, first 100,000 characters]
- Zhao, M., & Marquez, A. G. (2013). Understanding humans' strategies in maze solving. arXiv:1307.5713. https://arxiv.org/abs/1307.5713v1 [AB]
- BrainHQ, "Hawk Eye" page. https://www.brainhq.com/why-brainhq/about-the-brainhq-exercises/brainspeed/hawk-eye/ [WP]
- Taken from earlier Parallax notes (their reading levels apply): Judd & Klingberg 2021 (T1 §2.2); Jolicoeur et al. 1986, Jolicoeur & Ingleton 1991, Jeurissen et al. 2016 (docs/research/v1.1/R2-knots.md §1.1); Uttal et al. 2013's typology (docs/research/v1.0/A-evidence.md §6.3).

## 8. Could not open

Each also appended to docs/research/ACCESS.md (v1.3 section).

- **ETS (1976) Manual for Kit of Factor-Referenced Cognitive Tests**: licensed, not openly available. Needed: the formats, item counts, time limits and reliabilities of CS-1 to CS-3 and SS-1 to SS-3. Assumed: the test names on the ETS page and the descriptions in Lohman 1977, Burton & Fogarty 2003 and VISFACTOR.
- **Carroll (1993), Human Cognitive Abilities, chapter 8**: not opened. Needed: the datasets defining CS, SS and IM and Carroll's comments on each. Assumed: Burton & Fogarty's report of his IM definition and McGrew's codebook.
- **Gollin (1960)**, Perceptual and Motor Skills 11(3), 289–298, https://doi.org/10.2466/pms.1960.11.3.289: not opened. Needed: the training and transfer results. Assumed: the Wikipedia summary.
- **Snodgrass & Feenan (1990)**, JEP: General: not opened. Needed: the size of the closure effect and the fragmentation levels. Assumed: the inverted U as reported by Snodgrass & Kinjo 1998.
- **Chen & Hegdé (2012)** full text, https://doi.org/10.1177/0956797612445315: abstract only. Needed: training amount and transfer numbers.
- **Furmanski & Engel (2000)** and **Hussain et al. (2011)** full texts: abstracts only. Needed: effect sizes and the specificity tests.
- **Brooks (1967)** spatial matrix task and **Finke, Pinker & Farah (1989)** mental synthesis: not opened. Assumed: Burton & Fogarty's task descriptions.
- **Kay et al. (2024)** on aphantasia and mental rotation: known only through Suggate et al. 2026.
- **The KABC-II Wikipedia article**: the permission prompt was not answered (do not retry). The subtest descriptions come from a PMC table instead.
- **Schneider & McGrew (2012, 2018) chapters**: not opened; definitions through McGrew's 2014 codebook.
