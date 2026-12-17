# R-items: research for Parallax 1.4 items (elite bands, variety in Rotate and Form)

Research note R-items for the 1.4 plan (docs/dev/PLAN-v1.4.md, candidate themes 1–3). Compiled 2026-12-17 (UTC), about 21:59–22:30. It builds on docs/research/v1.0/B-tasks.md (§0, §2, §3, §6, §14c), v1.0/A-evidence.md §5, v1.0/C-progression.md §1 and §3, v1.1/R3-dat-pat.md §3.6 and §8.6, v1.2/D1-pat-formats.md §2.6, v1.2/T1-transfer-portfolio.md and v1.2/G1-game-layer.md. It repeats what those notes hold only where a new source changes or sharpens it, and then names the note.

Conventions. Reading level after each source: **[FT]** full text read; **[PT]** part of the full text (the part is named); **[AB]** abstract or publisher summary only; **[SR]** secondary report (the reporting source is named); **[CO]** company, product, course or forum page (claims, not studies). **(DJ)** = design judgement, not a finding. **[gap]** = searched for, not found. **[unverified]** = a citation detail not checked against the source. Numbers are paraphrased from the sources; re-check them before they enter app or guide text.

## What the app does now (read in the code, 2026-12-17)

- **Rotate** (js/ex/rotate/gen.js, version 1). A figure is 4 straight arms joined by 90° bends on the cube lattice, spanning three dimensions, chiral, without rotational symmetry; every arm keeps ≥ 50 % of its length in every picture and bends are never seen edge-on. Mirror options are camera-frame mirror images of turned copies. Dims: angle 20–180° in 20° steps (+0.30 logit per level), axis vertical → horizontal → picture → oblique (+0.40), cubes 6, 8, 10, 12 (+0.20). Variants: samediff (chance .5) and pick (2 turned copies + 2 turned mirrors among 4; chance 1/6). Range about 4.2 logits.
- **Spin** (js/ex/spin/gen.js, version 1). Random polyominoes of 5–9 cells with no symmetry; dims angle 10–170° (+0.33) and cells 5–9 (+0.35); the same two variants; cue control so that copies and mirrors lean alike and fill alike boxes. Deadlines live in **Speed mode** (js/engine/modes.js: its own timed rating; deadline floor 300 ms in js/engine/model.js).
- **Form** (js/ex/form/gen.js, version 4). One pattern, four pictured solids. Dims: solid (boxes and prisms → wedges and pyramids → frusta and five-sided → L-, T- and U-prisms), marks (starter band → plain → shaded → shaded faces apart in the pattern with the net-adjacency lure → half marks), pictures (upright → on a side → upside down), foils (clear → close). Range −3.7 … 2.3 logits.
- **Reserved formats** (tests/node/formats.test.mjs): the Other Way Round probe (PR-6) owns `otherway:turn-axis-arrow` (a figure with an axis, a curved arrow and an angle → the turned figure) and `otherway:cube-to-net` (a coloured cube → the net that folds into it); Cube Match (PR-1) owns cubes with oriented symbols. Two of the proposed 1.4 questions touch these operations (§8).

## 0. Summary (direct answers)

**Q1. Object-specific or process-based?** Both routes exist, and the stimulus set decides which one practice takes. With a few figures shown again and again, gains stay with the practised objects and even the practised views (Heil et al. 1998: no transfer to new objects, nor to old objects in new views; Tarr & Pinker 1989; Kail & Park 1990: 3,360 letter trials and no transfer to letter-like characters). With a large set the angle effect survives practice and rotation itself gets faster (Provost et al. 2013). With novel figures most of the gain is general (Jost & Jansen 2021: practised figures only about 59 ms faster than new ones, against a 243 ms gain overall; Wright et al. 2008). Rotate and Spin build a new figure for every item, so they already sit on the process route; elite bands must keep that. Whether practising several stimulus classes broadens transfer has not been tested for mental rotation [gap]; cube-figure training carried weakly to ball-and-stick molecules (Moen et al. 2020). The classes change the task: thin wires are strongly view-dependent, hands and bodies call on motor and body imagery, everyday objects bring canonical uprights, molecules invite analytic rules.

**Q2. Hard items at the top end.** In multiple-choice rotation tests most of the difficulty comes from seeing and comparing the figures, not from the angle: occlusion and configuration explained 53 % of item difficulty in the Mental Rotations Test and the angle explained almost nothing (Caissie et al. 2009); mirror foils were harder than structural ones. The turn itself becomes hard when its axis is oblique to both the object and the surroundings: accuracy fell from 95 % to 36 % (Pani et al. 1995). Cube count carried the largest weight in Rajeb et al. 2025, but coded on two levels (above or below 8.6 cubes) in children, and that paper contradicts itself on two other signs. More alternatives lower accuracy (Jost & Jansen 2023). The salience of depth cues changes who succeeds (Arendasy, Sommer & Gittler 2010). So axis, turn structure, arms and mirror foils keep an item about rotation; occlusion, weak depth cues and tiny differences make it about seeing.

**Q3. Rotation by example.** The layout (an object before and after a turn; turn a second object the same way; pick among five) measures rotation plus inferring the turn: r = .61 with a Shepard–Metzler test, KR-20 .78–.80 (Bodner & Guay 1997). The 23 orthogonal turns fall into four types: one 90° turn, one 180° turn, 90° then 90° about another axis, 90° then 180° (Yue 2004); two-axis and oblique turns are the hard end (Pani et al. 1995); bare isometric drawings mislead many readers (Bartlett & Camba 2022). Training evidence is course-level only (Sorby's courses, B-tasks §6) [gap for the format alone]. It can be built from the format with our own figures and words, but it trains the operation that the Other Way Round probe's turn strand measures (§8).

**Q4. Pattern folding beyond the test format.** Folding difficulty follows the number of folds that carry the decisive faces (Shepard & Feng 1972; for 3, 4 and 5 relevant folds 3.2, 4.8 and 7.2 s: Dahm & Draxler 2023) and the changes of folding direction; marks on more faces and views from the back are harder (Pawlak-Jakubowska & Terczyńska 2023, whose unfolding items averaged 51 % against 59 % for folding items). Folding is a piecewise, non-rigid transformation: folding, not rotation, predicted performance on a bending task (Atit et al. 2013, replicated in Bennett-Pierre et al. 2025). So longer fold chains, more faces and non-convex solids stay inside the ability, while finer size judgements move it towards perception. The reverse question (solid → pattern) collides with the Other Way Round probe's netback strand (§8).

**Q5. Opting into a harder band.** Choosing one's own challenge sustains effort (Kidd 1985: children who chose kept trying as long as those given an easy setting, far longer than those given a hard one), choice raises motivation a little (Patall et al. 2008, in G1) and players prefer having it (Smeddinck et al. 2016); but adjustable difficulty did not improve learning in a large online test and the extra dialog cost engagement (Papoušek & Pelánek 2017, in C). Very hard settings cut enjoyment (Harter 1978, via Kidd 1985), and rewards pull choices to the easy end (Newby & Alter 1989). Games handle the top with optional, labelled harder tiers (Duolingo's Legendary lessons; chess sites' Hard and Extra Hard puzzle settings relative to one's rating). Training only on the hardest settings may make learning narrower (Ahissar & Hochstein 1997; contested by Jeter et al. 2009). So: offer elite once, as a reversible switch; keep the success target inside elite; mix elite with top-band items; pay no points; label elite items.

**Q6. Ceilings; speed or complexity?** Same–different rotation tasks sit near ceiling on accuracy and are scored by time, which keeps falling with practice (Kozaki 2022: accuracy held at ≥ 90 % for 20 days while slopes and intercepts still fell). Speeded tests of simple figures define speeded rotation (SR), unspeeded complex tests define visualization (Vz), and complexity raises the general-factor loading (Lohman 1979). So the next lever is speed for Spin (Speed mode has no ceiling today) and complexity for Rotate and Form.

**Recommendations in brief (§9).** Rotate elite: double-oblique turns, then 14 and 16 cubes, then equal end arms, then "pick the copies" among five (1–3 copies). Spin elite: the offer points to Speed mode first; then 10–11 cells and pick among five. Form elite: longer fold chains, then more-faced and non-convex solids, then pictures from below. Rotate's new kinds, in build order: bent tubes (the same skeleton with no cubes to count), branched compact blocks, ball-and-stick figures; plus "turn it the same way" with Yue's four turn types. Keep out: more occlusion, weaker depth cues, memory delays, finer size foils, symbol cubes, axis-and-arrow drawings, hands, bodies and everyday objects. Build Form's reverse question and the rotation-by-example question only with a strand-level exposure mark for Other Way Round, or defer them. Offer elite once a player's range settles at the top, on the summary between blocks, as a switch beside Your Train mix.

## 1. Method and reading levels

37 web searches and about 50 page reads on 2026-12-17 (UTC). Primary sources were preferred: PMC, publisher pages, author and university repositories, conference archives. Bot checks or blocks stopped several pages (HAL, the Mannheim repository, Bohrium, Scilit, one journal site); those sources are listed in §12 and appended to docs/research/ACCESS.md. Rajeb et al. (2025) and Jost & Jansen (2023) were read in the parts the reader extracted; their tables did not extract. Company and forum pages are reported as claims. The question about practice with several stimulus classes has no direct study behind it (§2.2).

## 2. Q1: object-specific or process-based practice; stimulus classes

### 2.1 Two routes to faster rotation

- **Heil, Rösler, Link & Bajric 1998** [AB] (fourth author [unverified]). 37 participants judged the parity of 3D block figures from different views in 3 test sessions; the practice group had 4 extra sessions with a subset of the figures and views. Gains were specific to the practised material: no transfer to old objects in new views, none to new objects. The authors favour an instance account: objects stored as several views.
- **Tarr & Pinker 1989** [AB]. With practice, orientation effects flattened at the practised orientations; at new orientations time rose again with the distance from the nearest practised one. Model: stored views plus rotation to the nearest stored view.
- **Kail & Park 1990** [AB]. 11- and 20-year-olds did 3,360 trials of letter-versus-mirror judgements: processing times fell along power and hyperbolic curves, and the skill did not carry over to rotating letter-like characters or to a memory-search task.
- **Provost, Johnson, Karayanidis, Brown & Heathcote 2013** [AB]. After heavy practice with a small set, the angle effect in response times and the rotation-related EEG negativity nearly vanished (retrieval). After the same practice with a large set both remained while performance improved (faster rotation), and an early visual potential grew, which the authors tie to better extraction of 3D structure from 2D pictures.
- **Jost & Jansen 2021** [FT]. 121 adults, one 30-minute training session (turning a wheel, pressing buttons, or watching), cube figures: every group gained about 243 ms; practised figures were about 59 ms faster than new ones afterwards; an untrained depth axis improved too, mostly at small angles. The authors see both instance and process learning, the process part much larger.
- **Moen et al. 2020** [PT: methods and results]. 36 chemistry students, 6 sessions of cube-figure training against an active control: accuracy on cube figures rose more in the trained group; accuracy on ball-and-stick molecules rose only in the trained group, but the group × session interaction missed significance (p = .061): small, near transfer. Larger saccades after training suggested more complete encoding.
- **Kozaki 2022** [FT]. 34 adults repeated 60 same–mirror trials on 20 days: slopes, intercepts and overall times all fell (day effect on slope F = 174.7), accuracy stayed high (trials were repeated below 90 %), and the sex gap persisted.
- Earlier notes: Wright et al. 2008 (process-based gains that reached paper folding, mostly in intercepts; B-tasks §2); Sims & Mayer 2002 (Tetris players' advantage held only for Tetris-like shapes); Meneghetti et al. 2016.
- **Inference.** What decides the route is how often the same figure and view come back. Rotate and Spin draw a new figure for every item, so practice stays on the rotation route (Provost's large set). Elite bands must not introduce a small fixed set of "elite figures", and tutorial figures, which repeat, should stay few (DJ).

### 2.2 Does practising several stimulus classes broaden transfer?

- No mental-rotation study comparing practice on one class with practice on several was found [gap].
- Indirect evidence: heavy practice on one familiar class (letters) did not reach a neighbouring class (Kail & Park 1990); Tetris skill stayed with Tetris-like shapes (Sims & Mayer 2002); cube figures carried weakly to molecules (Moen et al. 2020). Variability slows early learning and improves generalisation, and novices are hurt by variation in what decides the answer but helped by variation in incidentals (Raviv et al. 2022, in T1 M2).
- **Inference.** A new figure kind is an incidental-variety bet: the kind changes, the rule (same object or mirror) stays. Teach a kind only after the base form is learnt (Raviv), log the kind with every trial, and let the pooled export test whether kind variety predicts gains on Cube Match and Other Way Round (T1 §5.3 design) (DJ).

### 2.3 Stimulus classes and what each changes

| Class | Where it is used | What it changes about the task | Sources (level) |
|---|---|---|---|
| Cube figures (Shepard–Metzler) | Shepard & Metzler 1971; the MRT; Ganis & Kievit 2015; Rotate | Arms and bends to track; a global-shape strategy (are the end arms parallel?) works; counting cubes is possible and error-prone; structural foils can be rejected without rotating | B-tasks §2; Hegarty 2018 (in B) |
| Bent wires ("paperclips") | object recognition: Bülthoff & Edelman 1992; Rock, Wheeler & Tudor 1989 | Few surfaces and weak depth cues; recognition is strongly view-dependent and best between learned views; imagining other views of such objects is poor | Bülthoff & Edelman [AB]; Rock et al. [not read, §12] |
| 2D polygons and letters | Cooper 1975; Spin; Kail & Park 1990 | Picture-plane turns only (SR); familiar letters invite retrieval, random polygons stay new | B-tasks §2; Kail & Park [AB] |
| Ball-and-stick (molecules) | chemistry; Moen et al. 2020 | Non-lattice angles and branching; coloured atoms invite analytic rules for mirror judgements | Moen [PT]; Stieff 2007 via v1.3/R3-knots-3d.md §2.3 [SR] |
| Hands and feet | Parsons 1987; ter Horst, van Lier & Steenbergen 2010 | Motor imagery: times follow how awkward the posture is (turns away from the body's midline slower: 1,117 vs 1,006 ms); with one axis people solved hands visually, with two or three axes the motor pattern appeared (848, 1,123, 1,214 ms; errors 3.3, 4.6, 7.3 %) | ter Horst [FT]; Parsons via ter Horst [SR] |
| Bodies; cube figures given a head | Amorim, Isableu & Jarraya 2006; Kaltner, Riecke & Jansen 2014 | "Body analogy": a head and posture on a cube figure made matching easier and less piecemeal, but only when the pose could be imitated; motor experts were faster only with bodies | Amorim [AB]; Kaltner [PT] |
| Everyday objects | Tarr & Pinker 1989; Jost & Jansen 2023 review | Canonical uprights and stored views; recognition can replace rotation; turns about the vertical easier than about the horizontal for realistic objects | [AB]; [PT] |
| Compact polycubes, Tetris-like pieces | Sims & Mayer 2002 | Expert skill stayed with the shape family | B-tasks §2 |

### 2.4 Strategies that new kinds should leave or remove

- Global shape (end arms parallel or perpendicular) predicts accuracy; counting cubes predicts errors (r = −.48); about half of the MRT's foils are structural and can be rejected without rotating (Hegarty 2018, in B-tasks §2 and T1 F5).
- Holistic rotation suits rotation tasks; complexity starts to matter when distractors are very similar to the base figure; folding forces piecemeal work (Lovett & Forbus 2013 [FT]).
- The PSVT:R's strict time limit was meant to curb analytic, part-by-part processing (Bodner & Guay 1997 [FT]).
- **Inference.** Each new kind should disable one shortcut while leaving a sound strategy open (DJ): bent tubes remove cube counting; branched blocks remove the end-arms check; ball-and-stick figures remove the lattice regularity.

## 3. Q2: what makes 3D rotation items hard at the top end

### 3.1 Item-feature studies

- **Caissie, Vigneau & Bors 2009** [FT]. The MRT (24 items, 4 options, 2 correct); 624 students, most analyses on the 218 who reached the end. Proportion correct: occluded items .36 and .49 (whole sample, subsample) against .54 and .68 non-occluded; mirror items .48 and .59 against .54 and .67 for structural foils. Configuration: "homogeneous" figures (both end segments three blocks long) were harder than "heterogeneous" ones (end segments of two and three blocks). Occlusion and configuration together: R² = .57 (adjusted .53), each β = −.43, no interaction. Angle: correlations with accuracy of .01, −.13 and −.07 for the three axes (none significant). The authors conclude that figure perception, identification and comparison, rather than rotation itself, account for much of the MRT's item difficulty, and that the angle may act on speed more than on accuracy.
- **Rajeb, Krist, Shi, Oyeniran, Wind & Lakin 2025** [PT: text, not the tables]. 15 MRT-style items adapted from Vandenberg & Kuse (pick the figure that differs; one item dropped), grades 3–8, α = .79. LLTM weights: cubes (coded above or below 8.6) η = 3.65, rotation complexity 1.50, colour (significant), occlusion −0.62, configuration −1.07, image structure (mirror or structural) −0.59. The LLTM fit worse than the Rasch model (difficulties correlate .90). The text gives contradictory signs for configuration and image structure, does not show how angle and axis were coded, and reports sex-related DIF for cube count and colour. Read the weights as directions found in children, not as values for adults at 12–16 cubes.
- **Pani, Williams & Shippey 1995** [FT]. Observers reported the axis of rotating squares and Platonic solids. With the axis aligned to the surroundings they did well whatever the object's orientation; oblique axes were much harder, and the object's orientation to the axis mattered a great deal. Accuracy ranged from 95 % (aligned axis, object a generalized cone about it) to 36 % (fully oblique axis, least favourable object orientation), mean times from 8.9 to 43.5 s; elongating objects along the axis helped. Their discussion cites work showing that imagining double-oblique rotations is hard too.
- **Asakura & Inui 2011** [FT]. Where a turn could be read about several axes, people took the environmental vertical when it was available and the object's own axis otherwise.
- **Jost & Jansen 2023** [PT: text and experiment]. 838 participants: 8 alternatives instead of 2 lowered accuracy (χ² = 223.8), and so did larger angles (χ² = 127.6). Their review: same–different tasks are mostly answered ≥ 85 % correct; single comparisons in the 2-of-4 format range from .51 to .95; relaxing time limits shrinks the sex gap to about d = 0.5 but does not remove it; for realistic objects turns about the vertical are easier than about the horizontal.
- **Arendasy, Sommer & Gittler 2010** [AB]. Automatically generated items, think-aloud protocols: a main error is losing track of the object or its representation during the turn; grading the salience of depth cues changed group differences. **Arendasy & Sommer 2010** [AB]: of four generated item features, those acting at the perceptual stage inflated the sex gap and those acting at encoding and transformation shrank it.
- **Hertzog & Rypma 1991** [FT], reporting **Bethell-Fox & Shepard 1988** and **Folk & Luce 1987** [SR]: rotation time was linear in angle; practice with the same figures removed the complexity effect on rotation time; slopes depend on figure complexity.
- **Gittler's 3DW** via **Marek 2011** [PT, a diploma thesis built on the 3DW]: a reference cube with three patterned faces; answer cubes A–F, G "none is right", H "I don't know"; each answer shows at most one new pattern; 17 Rasch-homogeneous items (α .90 in the manual) chosen by the number of 90° steps needed (1 or 3); multi-step items took longer; solvers either rotate or compare how the visible patterns sit relative to each other.
- **Bodner & Guay 1997** [FT]: PSVT:R items turn objects about their natural axes; some hide characteristic parts; some turn about two axes.

### 3.2 Feature by feature

| Feature | Evidence | Size where reported | Keeps the item about rotation? (DJ, from the evidence) |
|---|---|---|---|
| Axis oblique to object and surroundings; turns about two axes | Pani 1995; Asakura & Inui 2011; MRT version C (B-tasks §2); Yue 2004 types III–IV | 95 % → 36 % (perceived rotation) | Yes: the turn itself is harder to imagine |
| Angle | Ganis & Kievit 2015 (B-tasks §2); Jost & Jansen 2023; Caissie 2009 | errors 5 → 19 % from 0° to 150° (same–different); none in the MRT | Yes, mostly through time |
| Cubes and arms | Rajeb 2025; Folk & Luce 1987; Bethell-Fox & Shepard 1988 | η = 3.65 (two levels, children) | Mostly: more to encode and carry; the effect fades only when figures repeat |
| Equal end arms ("homogeneous") | Caissie 2009 | β = −.43 | Partly: removes a landmark for matching |
| Occlusion | Caissie 2009; Rajeb 2025; Bodner & Guay 1997 | .49 vs .68 correct | Weakly: it tests finding hidden parts |
| Mirror vs structural foils | Caissie 2009; Hegarty 2018; Rajeb 2025 | .59 vs .67 | Mirrors need rotation; structural foils can be rejected without it; near-twin foils add fine comparison |
| More options; an unknown number of right ones | Jost & Jansen 2023; the 3DW's "none" option | 2 vs 8 alternatives: lower accuracy | Yes, at the cost of more comparisons |
| Time limits, deadlines | Voyer 2011 (B-tasks §2); Bodner & Guay 1997; Lohman 1979 | — | Adds speed variance (SR) |
| Depth cues, projection | Arendasy et al. 2010; Bartlett & Camba 2022 | 29 of 72 PSVT:R shapes read as flat by most students | No: it tests seeing the figure |
| Exposure limits (figure removed before answering) | no rotation-specific study found [gap] | — | No: it adds visual memory (DJ) |

### 3.3 Inference for an elite band

- Levers that keep the item about rotation: the axis (double-oblique), compound turns, more arms and cubes in new figures, mirror foils, an answer with an unknown number of copies.
- Levers to keep out: occlusion beyond today's rule, weaker depth cues, bare isometric or orthographic drawings, exposure limits, tiny differences between options. These make items harder by making them harder to see or remember.

## 4. Q3: rotation by example ("turn it the same way")

### 4.1 The format and what it measures

- **Bodner & Guay 1997** [FT]. The solver studies how an object in the top row is turned, imagines the object in the middle row turned the same way, and picks the result among five drawings. 30 items (a 20-item short form), 10 minutes strictly kept to limit analytic processing. The turns follow natural axes of the objects; some items hide characteristic parts; some turn about two axes. Reliability: KR-20 .78–.80, split-half .78–.85 (over 4,800 students); means 11.7–14.2 of 20. Correlations: .61 with a Shepard–Metzler test, .25 with a paper form board. Men scored higher in every sample.
- **Yue 2004** [FT]. Under orthogonal turns an object has 24 orientations: the start, 6 reached by one 90° turn (type I), 3 by one 180° turn (type II), 8 by 90° about one axis then 90° about another (type III), 6 by 90° then 180° about another (type IV). The PSVT:R has 6, 8, 8 and 8 items of types I–IV; 7 of the 23 reachable views never appear and some appear up to three times. In Yue's earlier study of 64 students only types I vs II and I vs IV differed significantly in scores. Yue recommends covering all 24 views, balancing the types, using the simplest turn sequence for each view, adding inclined and curved surfaces, avoiding fully symmetric objects (they give ambiguous answers), and drawing items from a computerised bank. Sorby's workbook (2003) has 135 orthogonal rotation problems: 45 of type I, 27 of type II, 62 of type III and 1 of type IV.
- **Bartlett & Camba 2022** [FT]. 111 engineering students sorted 72 of the PSVT:R's shapes: 57 were judged "not a solid" by at least 5 % of them and 29 by at least half. Cause: isometric drawings make edges that are apart in 3D coincide in 2D (non-generic views), so prisms read as flat sheets. Remedy: rendered, perspective pictures. **Bartlett & Camba 2023** [AB]: in 588 sorters and 807 test takers, angular disparity did not track item difficulty, and some items were harder than their turn predicts.
- **Connolly & Branoff 1999** [AB], reporting **Branoff 1998** [SR]: coordinate axes drawn on PSVT:R items gave a small, non-significant score gain and longer response times; the sex difference disappeared in that study.
- **Maeda & Yoon 2011** (in B-tasks §6) [AB]: the Revised PSVT:R (α .84) was relatively easy for first-year engineering students.
- **TeachEngineering, "New Perspectives: Two-Axis Rotations"** [CO]: a school activity with snap cubes whose objectives include transferring one block's rotation to a second block and using the right-hand rule.
- **What it measures (inference).** Three steps: find the correspondence between the object and its turned copy and infer the turn (an analogy-like step, A : A′ :: B : ?); apply that turn to a different object (rotation in the object's own frame); compare with the options. It is close to rotation (r = .61) with an added inference step, and the two-step turns of types III and IV demand holding a composite turn. In CHC terms it stays Vz (DJ).

### 4.2 Difficulty drivers

| Driver | Evidence | Note |
|---|---|---|
| Number of axes (one, two; oblique) | Yue 2004 types; Pani 1995; Bodner & Guay 1997 | A two-step turn equals one turn about an oblique axis; showing it as an example hides that axis |
| Angle (90° vs 180°) | Yue 2004 (type I vs II differed) | 180° turns can be read about several axes when the object is near-symmetric |
| Object symmetry | Yue 2004; B-tasks §6 pitfalls | Any proper symmetry of the example object makes the example turn ambiguous; of the target object, two options can coincide |
| How readable the pictures are | Bartlett & Camba 2022, 2023 | Shading and perspective, not bare isometric lines |
| Hidden parts | Bodner & Guay 1997 | A feature that decides the answer must stay visible (rule 4) |
| Example object vs target object | format logic (DJ) | They must differ in shape, or the item is solved by matching pictures |

### 4.3 Training evidence

- Sorby's courses raised PSVT:R scores from 51.7 % to 82.0 % against self-selected comparison groups (B-tasks §6; A-evidence §2.1).
- No training study of rotation-by-example items on their own was found [gap].

### 4.4 Building it from the format alone

The licensing posture of B-tasks §0 holds: the paradigm can be reimplemented; the PSVT:R's items, drawings, instructions, layout and name must not be copied (Purdue Research Foundation; the revised test is available on request only). A Parallax version uses its own figures (Rotate's lattice figures or Form's solids), its own rendering (perspective, shading) and its own words, and never names the test in the app (DJ). Details in §9.4.

## 5. Q4: pattern folding beyond the test format

### 5.1 Difficulty features

- **Shepard & Feng 1972**, via **Lovett & Forbus 2013** [FT; SR for Shepard & Feng]: a cube net with two marked edges, one square shaded as the base; do the marked edges meet? Ten problem classes; response time follows the total number of squares that have to be carried through the folds, not the number of folding steps.
- **Dahm & Draxler 2023** [FT]. 99 adults, 428 stimuli, two sessions: 6-square grids folded into cubes, "will the two marked lines meet?". Mean times for 3, 4 and 5 relevant folds: 3.2, 4.8 and 7.2 s. Changes of folding direction raised errors and times. The error gap between meeting and non-meeting items grew with folds (1.4, 9.1 and 22.9 % at 3, 4 and 5). The second session was faster and more accurate.
- **Pawlak-Jakubowska & Terczyńska 2023** [PT: method and results]. A 16-item test (3 options, 20 minutes): 8 unfolding items (a cube with lines drawn on it → which net) and 8 folding items (a net with lines → which cube). Mean correct about 55 %: unfolding items 50.6 %, folding items 59.4 % (different items, so not a controlled comparison). Items with the back face as the front view were harder; lines on all faces were harder than lines on three. Test–retest r = .93 (n = 52).
- The DAT-style sources (R3-dat-pat §3.6; D1-pat-formats §2.6): solids other than cubes, proportions, shaded-face adjacency, options drawn upside down or from unusual sides; prep material adds partial shading.

### 5.2 Folding and rotation are related but not the same

- **Harris, Hirsh-Pasek & Newcombe 2013** [AB]: mental folding and mental rotation are alike in many respects; they differ in rigid versus non-rigid transformation, and the sex difference is robust for rotation, not for folding.
- **Bennett-Pierre, Shipley, Newcombe & Gunderson 2025** [PT: introduction, study 2, discussion]: paper folding is a brittle, piecewise-rigid non-rigid transformation. They replicated Atit, Shipley & Tikoff 2013 [SR]: paper folding predicted performance on a bending task (β = .42), mental rotation did not (β = .08). In their study 2 (n = 147) a knot task correlated .54 with rotation and .59 with folding.
- **Lovett & Forbus 2013** [FT]: folding carries more three-dimensional information through each step than rotation, and each fold's axis depends on the result of the fold before, which forces piecemeal work.
- **Inference.** Harder folding items that add carried faces, folds and direction changes stay inside the folding ability. Items that make the answer pictures harder to turn add rotation (Form's view dim already does this, on purpose). Items that hinge on fine proportions add size perception.

### 5.3 Surfaces, nets and generators

- **O'Rourke 2019** [PT]: whether every convex polyhedron can be cut along its edges and unfolded without overlap (Dürer's problem) is still open; some non-convex polyhedra have no edge unfolding at all. Form's generator already unfolds along random spanning trees with a polygon-overlap test (R3-dat-pat §8.6); non-convex solids need that test and a fallback, never an assumption that a net exists (DJ).

### 5.4 The reverse direction (solid → pattern)

- Harder than folding in the one test that has both directions (Pawlak-Jakubowska & Terczyńska 2023; items not matched).
- The same ability: the operation is folding run backwards, checked by folding each candidate pattern.
- Not a DAT format, so it sits outside Form's test range (the lead's theme 3).
- It is the operation of Other Way Round's netback strand (§8).

### 5.5 What harder folding items can add without changing the ability

| Addition | Evidence | Stays folding? (DJ) |
|---|---|---|
| More relevant folds between the faces that decide the answer (3–5) | Shepard & Feng 1972; Dahm & Draxler 2023 | Yes: the core load |
| Changes of folding direction along that chain | Dahm & Draxler 2023 | Yes |
| Solids with more faces (hexagonal, octagonal prisms) | prep descriptions (R3 §3.6); [gap] for research | Yes, with more faces to track; phone limit about 10 faces (R3 §8.6) |
| Non-convex solids (stepped, notched prisms) | O'Rourke 2019 (generation); [gap] for difficulty | Yes; nets need the overlap test |
| Marks on faces seen only from below or from the back | Pawlak-Jakubowska & Terczyńska 2023 | Yes, with more rotation of the picture |
| More marks, oriented marks | Pawlak-Jakubowska & Terczyńska 2023; Form's half marks | Yes; oriented marks add chirality checks |
| Finer size differences between options | the 1.3 phone finding (PLAN-v1.4 table: a third off is already hard at 390 px) | No: size perception, device-dependent |
| Cubes with oriented symbols or die faces | Cube Match (reserved format) | Not allowed: it would train a probe |

## 6. Q5: optional harder bands

### 6.1 Choice, autonomy and chosen difficulty

- **Patall, Cooper & Robinson 2008** (in G1 §1.4): choice raised intrinsic motivation (d ≈ 0.30–0.36), effort and performance, most with 2–4 successive choices.
- **Kidd 1985** [FT, a master's thesis]: 81 four-year-olds threw bean bags at a target. Mean attempts: 21.7 when the child chose the distance, 18.1 at an assigned easy distance, 11.8 at an assigned hard one (almost no hits there). Chosen challenge kept them going as long as an easy setting.
- **Harter 1978**, via Kidd 1985 [SR]: sixth graders solving anagrams of 3–6 letters enjoyed them more as difficulty rose, then much less for the hardest, even when they solved them.
- **Lomas, Koedinger et al. 2017** [SR: the university's news summary]: in large online game experiments, motivation followed an inverted U over difficulty; letting players choose did not raise it at moderate difficulty; narrow wins motivated most; moderate novelty was best.
- **Smeddinck, Mandryk et al. 2016** [FT]: a difficulty menu, choices embedded in the game, and automatic adjustment gave the same enjoyment and motivation; autonomy was higher with choices embedded in the game than with automatic adjustment (3.07 against 2.68 in study 1, the menu at 2.9); most players said they preferred to choose.
- **Papoušek & Pelánek 2017** (in C §1): letting learners adjust difficulty after each set of ten gave no overall benefit, and the rating dialog alone reduced engagement.
- **Newby & Alter 1989** [AB]: 24 adults over 18 Mastermind sessions chose the easiest problems while rewards were available, moved to harder ones with exposure, and returned to their pre-reward choices when rewards stopped.
- **Fong, Zaleski & Leach 2014** [AB]: 28 studies: the balance of challenge and skill relates moderately to flow and less to intrinsic motivation; links are weaker in education and work settings.
- Math Garden (in C §1): children choose an easy, medium or hard level; the hardest expects about .60 success.

### 6.2 Learning on items that are too hard

- **Ahissar & Hochstein 1997** [AB]: in perceptual learning, easy training generalised across orientation and position, hard training stayed specific; learning appeared first on easy trials and then enabled learning on hard ones.
- **Jeter, Dosher, Petrov & Lu 2009** [FT]: transfer depended on the precision the transfer task demands, not on the training task's difficulty: about 79–85 % of learning transferred to low-precision tasks and 35–62 % to high-precision ones (14 and 16 observers).
- **Wilson et al. 2019** (in C §1): learning per trial is fastest near a constant error rate of about 15 % in two-choice tasks.
- **Inference.** Low-level vision is far from 3D rotation, so these are hints, not rules. Both readings point the same way: hold success near the target inside elite rather than handing out a block of items at 30 % success; mix elite items with top-band items (easy-to-hard); and never make elite difficulty a matter of fine precision (DJ).

### 6.3 How other trainers and games treat the top

- **Chess.com puzzles** [CO, an announcement page, date not shown]: a Glicko-style rating for players and puzzles; settings Standard (the default), Hard and Extra Hard, relative to the player's rating (offsets not published); a harder setting gains more rating per solve; Standard aims at a higher success rate, which the page says is better for learning.
- **Lichess puzzles** [CO, forum posts]: difficulty settings are relative to one's puzzle rating; posters report "easier" at about 300 points below it.
- **Duolingo** [CO, company blog]: Legendary is an optional, harder lesson after a unit's node is done, without hints, for a larger reward, after which the node turns gold (post of 16 Dec 2025). A small label telling learners that an exercise is hard made them study more and return more often (post of 24 Sep 2021; a company claim without figures).
- G1 §3: Elevate's score falls when one plays less (a penalty for absence); BrainHQ's stars rank against other users; Lichess ratings have no cap; Sea Hero Quest's locked sequence lost most players early.
- **Inference.** The common pattern is an adaptive default with an optional, labelled harder tier above it. Parallax's own rules add what the others lack: no absence penalty, no points for the tier, levels with ranges, and no "mastered".

## 7. Q6: ceilings, and speed or complexity as the next lever

- **Ceilings in the literature.** Same–different rotation tasks are mostly answered ≥ 85 % correct (Jost & Jansen 2023 review) and are scored by response time; Kozaki (2022) held accuracy at ≥ 90 % for 20 days while slopes and intercepts kept falling; errors in Ganis & Kievit's norms ran 5–19 % (B-tasks §2). The Revised PSVT:R was relatively easy for first-year engineering students (Maeda & Yoon 2011). The MRT is not at ceiling in general samples (about 8.9 of 23 points in 110 adults: Brucato et al. 2022 [AB, a measure used there]; .36–.68 per item class in Caissie et al. 2009), because occlusion and configuration make it hard.
- **Ceiling in Parallax.** A player's Progress screen read speeded rotation (SR) at 98 of 100 (PLAN-v1.4 theme 1): the untimed ladders of Rotate and Spin top out.
- **Speed or complexity.** Across the factor literature the speeded end defines spatial relations (SR) and the power end visualization (Vz); a test's speededness correlated about .75 with its position on that axis, and Vz tests carry higher general-factor loadings (rank correlation −.72 between the two) (Lohman 1979 [PT]). Making items more complex shifts them towards power and the general factor; adding time pressure mainly adds speed variance (Lohman 1979, the reader's paraphrase). A recent SR test scores plain cube rotation by response time and treats symbols on the faces as a step towards visualization (R-Cube-SR test [PT]).
- **Speed gains can stay narrow.** Thousands of letter trials sped rotation without carrying to letter-like characters (Kail & Park 1990); speed gains outrunning accuracy gains is failure mode F6 in T1.
- **Inference.** For Spin (SR), speed is the natural next lever, and Speed mode already provides it without a ceiling (deadline down to 300 ms, its own timed rating). For Rotate and Form (Vz), complexity is: axis, arms, fold chains; not deadlines (DJ).

## 8. Collisions with the measurement ladder (found in this pass)

Two of the candidate 1.4 questions train operations that the near probe Other Way Round (js/ex/otherway/gen.js) asks "the other way round", and one candidate kind would train Cube Match.

- **The turn strand.** It shows a figure with an axis, a curved arrow and an angle and asks for the turned picture (`otherway:turn-axis-arrow`). "Turn it the same way" gives the turn by an example and asks for the turned picture of another figure. The format id would differ; the operation (produce the result of a given turn) is the same. For a player who practises it, the turn strand stops being untrained material, which moves that rung nearer (T1 §5.1, §5.4).
- **The netback strand.** It asks which net folds into a coloured cube (`otherway:cube-to-net`). Form's reverse question asks which pattern folds into a pictured solid: other solids and marks, the same reverse operation.
- **Cube Match.** Any Rotate kind with patterned, lettered or coloured faces would train its format.

Options (DJ):
- **A.** Build them with a strand-level exposure mark: the first answered rotation-by-example item marks the turn strand, the first reverse Form item marks the netback strand, for good (as rec.practised does for whole tasks in js/engine/assess.js, one level finer). The Check still gives the strand's items, reports them apart, and leaves the marked strand out of that player's trend, meter and combined result. Cost M (assess.js, the Check summary, the pooled export, tests).
- **B.** Keep both out of Train and offer them only in Free play, with the same mark. Less reach for the same cost.
- **C.** Defer both.

Recommendation: A if either question is built in 1.4, otherwise C. Whatever is chosen: no axes, arrows or angle labels in rotation-by-example items; no cubes with lettered or coloured faces in reverse Form items; the marks travel in the pooled export so analyses can split players (T1 §5.3).

## 9. Recommendations

### 9.0 Rules for every elite band

1. A new figure, pattern or solid for every item; no fixed set of elite figures (Provost et al. 2013; Heil et al. 1998; Kail & Park 1990).
2. Difficulty comes from the transformation (axis, turn structure, arms, folds), not from seeing or remembering (Caissie et al. 2009; Arendasy et al. 2010; Bartlett & Camba 2022; Jeter et al. 2009).
3. The success target holds inside elite: the engine deals elite settings when the rating calls for them, as it deals ordinary ones (Wilson et al. 2019; the chess site's reason for its Standard default; Harter 1978 via Kidd; Kidd 1985).
4. Elite items mix with top-band ordinary items, about one in three ordinary (DJ; Ahissar & Hochstein 1997; interleaving, C §0).
5. Each elite level adds one setting (Raviv et al. 2022; C §0).
6. Validators (rule 4) and shortcut solvers (rule 5) cover every new level before it ships. Elite never appears in the Daily, the Climb, the Spatial Check or Section practice (theme 1).
7. Steps are hand-set and refitted from pooled exports (C §3); every trial logs its elite settings (§9.7).

### 9.1 Rotate elite

| Order | Setting | Generator and validator | Step (DJ) | Sources |
|---|---|---|---|---|
| R+1 | **Double-oblique turns**: the turn's axis at least 30° from the scene's vertical, the line of sight and the horizontal, and from every arm direction of the reference pose | the turn is unique (no symmetry), so its axis is known; reject axes near those directions | +0.4 | Pani et al. 1995; Asakura & Inui 2011 |
| R+2 | **14, then 16 cubes**; at 16 a fifth arm may join (four bends) | today's arm rules hold (no arm longer than half the steps; every arm ≥ 50 % visible; bends ≥ 40° from parallel); legibility at 360 × 640 (tests/e2e/fit.py), else an Enlarge sheet as in Openings | +0.25 per level | Rajeb et al. 2025; Folk & Luce 1987 and Bethell-Fox & Shepard 1988 via Hertzog & Rypma 1991 |
| R+3 | **Equal end arms** | both end arms the same length | +0.3 | Caissie et al. 2009 |
| R+4 | **Pick the copies among five**: 1–3 turned copies, the rest mirrors; right only if exactly the copies are picked (chance 1/25 when 1–3 are picked) | today's angle-spread rule widened to five options; the number of copies random and never cued by angle; def.chance knows the variant | +0.5 | Jost & Jansen 2023; the 3DW's "none is right" option (Marek 2011) |
| later, only if players still top out | **One near-twin structural foil** among the five (one arm a cube longer, another a cube shorter, same cube count) | the difference visible in every picture; an arm-length and cube-count shortcut solver | +0.3 | Lovett & Forbus 2013; Hegarty 2018 |

- R+4 also moves elite items away from the Vandenberg–Kuse answer format (2 of 4), which B-tasks §0 asked to keep out of training so that the MRT stays usable as an outside check. Today's pick variant shares that format; worth a DECISIONS line (DJ).
- Keep out of Rotate elite: occlusion beyond today's rule; weaker depth cues, orthographic or bare isometric drawings; the reference removed before the answer (memory); deadlines (Speed mode's job); patterned, lettered or coloured faces (Cube Match); axes, arrows and angle labels (Other Way Round).

### 9.2 Spin elite

| Order | Setting | Note | Step (DJ) | Sources |
|---|---|---|---|---|
| S+0 | The elite offer on Spin names **Speed mode** first: speeded rotation keeps growing there (deadline down to 300 ms, its own timed rating) | no build: offer text and a link | — | Lohman 1979; R-Cube-SR test |
| S+1 | **10, then 11 cells**, continuing the concave-corner table (about 4–7 corners) | today's no-symmetry, lean and box rules; legibility at 360 px | +0.35 per level | Spin's own steps |
| S+2 | **Pick the copies among five** (as R+4) | | +0.5 | Jost & Jansen 2023 |

Keep out: shapes whose handedness rests on a single cell (a search for a detail, not a turn); smaller drawings; anything that flashes (rule 8). Keep a new shape for every item (Kail & Park 1990).

### 9.3 Form elite

| Order | Setting | Generator and validator | Step (DJ) | Sources |
|---|---|---|---|---|
| F+1 | **Fold chains**: the faces that decide the answer lie 3, then 4, then 5 hinges apart in the pattern, with at least one change of folding direction on the way | extends today's "shaded faces apart" level; the validator already folds the net | +0.5 per level | Shepard & Feng 1972; Dahm & Draxler 2023 |
| F+2 | **More faces, non-convex**: hexagonal and octagonal prisms, stepped (staircase) prisms, notched boxes; then **compound solids** (a prism capped by a pyramid, a box with a wedge roof) | random spanning-tree nets with the overlap test and a fallback; at most 10 faces on phones, edges ≥ 30 px (R3-dat-pat §8.6) | +0.5 per level | O'Rourke 2019; R3-dat-pat §3.6 |
| F+3 | **Pictures from below**: the camera under the solid, so the deciding marks sit on the base or the lower faces | the visibility rule (≥ 15 % of a deciding face in the ID buffer) | +0.4 | Pawlak-Jakubowska & Terczyńska 2023 |

- Keep out: size foils finer than today's band (size perception at phone width; Jeter et al. 2009); cubes with oriented marks or die faces; patterns of more than 10 faces on phones.
- Hexagonal prisms could also join the "frusta and five-sided" level, and stepped prisms the L-, T- and U-prism level, as incidental variety, once the shortcut solvers and pooled data show they are no harder than their level (DJ; C §3 on radicals and incidentals). Compound solids stay elite.

### 9.4 Rotate's new figure kinds and "turn it the same way"

Kinds, in build order. Each is a form with its own Watch and Try, dealt as a share of Rotate's Train items once taught (about one in four, DJ) and switchable in Your Train mix, as theme 2 proposes.

| Kind | What it is | What it removes or adds | Validator | Cost | Sources |
|---|---|---|---|---|---|
| K1 **Bent tubes** | Rotate's lattice skeleton drawn as a thick, shaded tube with rounded bends, no cube seams | removes cube counting; keeps the end-arms global shape | Rotate's validator unchanged (same cells, new rendering); the arm-visibility rule applied to the tube | S | Hegarty 2018; Bülthoff & Edelman 1992 (thin wires are view-dependent, so thick tubes with shading and perspective); Arendasy et al. 2010 |
| K2 **Branched blocks** | polycubes with a trunk and side branches (T and Y junctions), 6–10 cubes, chiral, no symmetry | removes the end-arms check and the chain layout | a branch-visibility rule in place of the arm rule; symmetry and chirality checks as now | M | Sims & Mayer 2002; Caissie et al. 2009 |
| K3 **Ball-and-stick** | 5–8 equal balls joined by sticks; bends at 90° first, then 120° (flat) and about 109.5° (tetrahedral); branching makes the figure chiral | removes the lattice's regularity; brings the chemistry class | no lattice: a canonical key from sorted ball-to-ball distances plus handedness (signed volumes); one ball colour and size, so no colour-order rule | M–L | Moen et al. 2020; Stieff 2007 via R3c |

Keep out of Rotate's kinds: hands, feet, bodies and everyday objects. They call on motor and body imagery or on recognition of canonical views (Parsons via ter Horst et al. 2010; Amorim et al. 2006; Kaltner et al. 2014; Tarr & Pinker 1989), and body features make cube figures easier, not harder. A possible use: a body-analogy tip in the tutorial, "picture the figure as a person and give one end a head" (DJ; Amorim et al. 2006 [AB]).

**Turn it the same way** (item model; DJ throughout, sources per line):
- Layout: an example figure and the same figure turned (top row), a different figure (middle), four options (five at elite). Rotate's perspective and shading (Bartlett & Camba 2022).
- Turns: the 23 orthogonal turns by Yue's types I (90° about one axis), II (180°), III (90° then 90° about another axis), IV (90° then 180°); elite adds non-orthogonal oblique turns (Pani et al. 1995).
- Levels: type I → II → III → IV (Yue 2004), figures of 6 → 10 cubes; elite: oblique turns and five options.
- Foils: the inverse turn; the same angle about another axis; for two-step turns the steps in the other order (they do not commute); the mirror image of the right answer. Each foil differs from the key where the picture shows it (rule 4).
- Validator: neither figure has a proper rotational symmetry (else the example turn or the key is ambiguous: Yue 2004); the example turn is the only rotation mapping the example onto its turned copy; exactly one option equals the target turned; options pairwise distinct as pictures; deciding features visible in the ID buffer; the target a different shape from the example.
- Shortcut solvers: "the option whose outline changed like the example's" (a 2D picture analogy without 3D), "the option whose outline box changed like the example's", "most like the others".
- Never: axes, arrows or angle labels (Other Way Round's reserved format; drawn axes added little in Connolly & Branoff 1999); the PSVT:R's objects, drawings, instructions or name.
- Measurement: §8, option A or C.
- As a form of Rotate it carries Rotate's bet; its analogy step is close to the relational-comparison layer (T1 §4.1), which the lead may want to note.

### 9.5 Form's new solids and the reverse question

- New solids and pictures from below: §9.3 (F+2, F+3).
- **Reverse question** ("which pattern folds into this solid?"), item model (DJ):
  - Layout: one pictured solid, plain or marked; four patterns.
  - Key: a valid, overlap-free net of the solid with the marks on the right faces.
  - Foils: the marks moved to a congruent face (adjacency broken); the mirror-marked pattern where chirality is proved; a pattern of a near solid (a face of the wrong shape or proportion); a pattern with one face hinged at the wrong edge, so that two faces collide when folded.
  - Validator: fold every option (Form's fold()), match it to the solid under its rotation group (Form's matchings()); exactly one option folds into the pictured solid with every visible mark equal; each foil fails where the picture shows it.
  - Shortcut solvers: the count of marked faces; net-shape familiarity (the key's spanning tree and the foils' trees drawn from one distribution); odd one out.
  - Outside Form's test range (not a DAT format); never cubes with lettered or coloured faces (netback's format); measurement as in §8.

### 9.6 Offering elite levels

- **Who.** Any player may switch elite on from the exercise page (choice: Patall et al. 2008; Smeddinck et al. 2016). Because the success target holds, elite settings appear only when the rating reaches them, so an early switch does no harm; one line can say so (DJ).
- **When the app offers it.** Once per exercise, on the summary between blocks, the first time the shown level is ≥ 95 with the lower end of its range ≥ 90 (DJ thresholds); never inside a block and never as a dialog that interrupts (Papoušek & Pelánek 2017). "Not now" asks again no sooner than four weeks later; "Don't ask again" is honoured, as with the 1.3 check offers (DJ).
- **How.** A switch beside Your Train mix on the exercise page; one tap; switching off returns to levels ≤ 100 at once with nothing lost (one rating).
- **What the player sees.** A small "Elite" tag on elite items (the hard-item label: a Duolingo claim); levels past 100 shown as "100 + n" with a range; the Library caption naming the elite settings handled ("handles double-oblique turns and 14 cubes"); the Atlas can collect elite settings (G1 §2.4); feedback graded by how hard the item was (Kao et al. 2024, in G1 §1.3).
- **No points or badges for choosing elite** (Newby & Alter 1989; Lehtivuori 2023 in G1 §1.3); nothing says "mastered" (rule 11).
- **Plateaus.** A stall at the top of the ladder is a ceiling, not a plateau: when js/engine/plateau.js would fire for a player at ≥ 95 with elite off, the stated change is the elite offer (DJ).
- **Ability rows.** A Progress row whose exercises all sit at the top could read "100 (top of the ladder)" with a link to the switch (DJ).
- **Chimera.** The first elite offer is a natural high point for the invite (rule 1), at most one per screen.
- **Spin.** The offer names Speed mode first (§9.2).

### 9.7 What to log for the refits and the bets

Per trial: the elite flag and elite settings; Rotate's kind (cubes, tubes, branched, ball-and-stick); the rotation-by-example turn type (I–IV, oblique); Form's fold-chain length and direction changes; the picture view (from below). In the pooled export: the strand marks of §8 and the kind shares, so the variety bet can be tested (T1 §5.3).

## 10. Open questions and risks

1. Rajeb et al.'s weights come from children with two-level codes; the cost of 14 and 16 cubes for adults is unknown. Refit from pooled data.
2. Pani et al.'s 36 % suggests double-oblique turns may cost more than +0.4. Start there; the engine's targeting holds under misspecified difficulty (CLAUDE.md lessons), and pooled data correct it.
3. Legibility of 16-cube figures, 11-cell polyominoes and 10-face patterns on 360 px phones: run fit.py before the levels ship.
4. The variety bet behind the new kinds has no rotation study behind it [gap]; it rests on variability research and on the pooled data.
5. The collisions in §8 need the lead's decision before either question is built.
6. Pick among five doubles the comparisons per item; items take longer, which matters for session length, not for validity.
7. Spin's untimed elite is thin by design; Speed mode carries speeded rotation further.

## 11. References

Read in this pass (reading level after each):
- Amorim, M.-A., Isableu, B., & Jarraya, M. (2006). Embodied spatial transformations: "Body analogy" for the mental rotation of objects. *Journal of Experimental Psychology: General, 135*(3), 327–347. https://doi.org/10.1037/0096-3445.135.3.327 [AB; co-authors from the search listing, unverified]
- Arendasy, M. E., & Sommer, M. (2010). [Item features and the gender difference in 3D mental rotation, studied with automatic item generation]. *Intelligence, 38*(6), 574–581. [AB; exact title unverified]
- Arendasy, M., Sommer, M., & Gittler, G. (2010). Combining automatic item generation and experimental designs to investigate the contribution of cognitive components to the gender difference in mental rotation. *Intelligence, 38*(5), 506–512. https://doi.org/10.1016/j.intell.2010.06.006 [AB]
- Asakura, N., & Inui, T. (2011). Disambiguation of mental rotation by spatial frames of reference. *i-Perception, 2*(5), 477–485. https://doi.org/10.1068/i0425 [FT]
- Bartlett, K. A., & Camba, J. D. (2022). Isometric projection as a threat to validity in the PSVT:R. ASEE Annual Conference (paper 36447). https://peer.asee.org/isometric-projection-as-a-threat-to-validity-in-the-psvt-r.pdf [FT]
- Bartlett, K. A., & Camba, J. D. (2023). Is this a real 3D shape? An investigation of construct validity and item difficulty in the PSVT:R. *Visual Cognition, 31*(3), 235–255. https://scholars.uky.edu/en/publications/is-this-a-real-3d-shape-an-investigation-of-construct-validity-an/ [AB]
- Bennett-Pierre, G., Shipley, T. F., Newcombe, N. S., & Gunderson, E. A. (2025). Developing a novel measure of non-rigid, ductile spatial skill. *Cognitive Research: Principles and Implications, 10*, 13. https://doi.org/10.1186/s41235-025-00621-w [PT: first half]
- Bodner, G. M., & Guay, R. B. (1997). The Purdue Visualization of Rotations Test. *The Chemical Educator, 2*(4). https://doi.org/10.1007/s00897970138a ; PDF: https://chemed.chem.purdue.edu/chemed/bodnergroup/PDF_2008/65%20Rot.pdf [FT]
- Brucato, M., Frick, A., Pichelmann, S., Nazareth, A., & Newcombe, N. S. (2022). Measuring spatial perspective taking: Analysis of four measures using item response theory. *Topics in Cognitive Science.* https://doi.org/10.1111/tops.12597 [AB, the MRT descriptives only]
- Bülthoff, H. H., & Edelman, S. (1992). Psychophysical support for a two-dimensional view interpolation theory of object recognition. *PNAS, 89*(1), 60–64. https://doi.org/10.1073/pnas.89.1.60 [AB]
- Caissie, A. F., Vigneau, F., & Bors, D. A. (2009). What does the Mental Rotation Test measure? An analysis of item difficulty and item characteristics. *The Open Psychology Journal, 2*, 94–102 [end page unverified]. https://doi.org/10.2174/1874350100902010094 [FT]
- Chess.com (n.d.). New puzzles ratings, difficulty settings, and more consistent experience. https://www.chess.com/news/view/announcing-new-puzzles-rating-system [CO]
- Connolly, P. E., & Branoff, T. (1999). The addition of coordinate axes to the Purdue Spatial Visualization Test: Visualization of Rotations: A study at two universities. ASEE Annual Conference. https://doi.org/10.18260/1-2--7541 [AB]
- Dahm, S. F., & Draxler, C. (2023). Mental paper folding revisited: The involvement of visual action imagery. *Psych, 5*(1), 14–25. https://doi.org/10.3390/psych5010002 [FT]
- Duolingo Team (2025, 16 Dec). 7 ways you can switch up your practice in the app right now. https://blog.duolingo.com/ways-to-practice-in-duolingo [CO]
- Fehringer, B. C. O. F. [author and year inferred from the page, unverified]. R-Cube-SR Test: A new test for spatial relations distinguishable from visualization. *European Journal of Psychological Assessment.* https://econtent.hogrefe.com/doi/full/10.1027/1015-5759/a000682 [PT]
- Fong, C. J., Zaleski, D. J., & Leach, J. K. (2014, online). The challenge–skill balance and antecedents of flow: A meta-analytic investigation. *The Journal of Positive Psychology.* https://www.instituteofcoaching.org/resources/challenge%E2%80%93skill-balance-and-antecedents-flow-meta-analytic-investigation [AB; volume and pages unverified]
- Harris, J., Hirsh-Pasek, K., & Newcombe, N. S. (2013). Understanding spatial transformations: Similarities and differences between mental rotation and mental folding. *Cognitive Processing, 14*, 105–115. https://doi.org/10.1007/s10339-013-0544-6 [AB]
- Heil, M., Rösler, F., Link, M., & Bajric, J. (1998). What is improved if a mental rotation task is repeated: The efficiency of memory access, or the speed of a transformation routine? *Psychological Research, 61*, 99–106. https://doi.org/10.1007/s004260050016 [AB; fourth author unverified]
- Hertzog, C., & Rypma, B. (1991). Age differences in components of mental-rotation task performance. *Bulletin of the Psychonomic Society, 29*(3), 209–212. https://link.springer.com/content/pdf/10.3758%2FBF03342680.pdf [FT; read for its report of Bethell-Fox & Shepard 1988 and Folk & Luce 1987]
- Jeter, P. E., Dosher, B. A., Petrov, A., & Lu, Z.-L. (2009). Task precision at transfer determines specificity of perceptual learning. *Journal of Vision, 9*(3):1. https://doi.org/10.1167/9.3.1 [FT]
- Jost, L., & Jansen, P. (2021). Manual training of mental rotation performance: Visual representation of rotating figures is the main driver for improvements. *Quarterly Journal of Experimental Psychology.* https://doi.org/10.1177/17470218211039494 [FT]
- Jost, L., & Jansen, P. (2023). The influence of the design of mental rotation trials on performance and possible differences between sexes: A theoretical review and experimental investigation. *Quarterly Journal of Experimental Psychology.* https://doi.org/10.1177/17470218231200127 [PT: about 95 %]
- Kail, R., & Park, Y.-S. (1990). Impact of practice on speed of mental rotation. *Journal of Experimental Child Psychology* [journal from the DOI prefix; volume unverified], 227–244. https://doi.org/10.1016/0022-0965(90)90056-E [AB]
- Kaltner, S., Riecke, B. E., & Jansen, P. (2014). Embodied mental rotation: A special link between egocentric transformation and the bodily self. *Frontiers in Psychology, 5*, 505. https://doi.org/10.3389/fpsyg.2014.00505 [PT: about 90 %]
- Kidd, K. D. (1985). *Control of level of challenge and its effect on task persistence: A study of Csikszentmihalyi's concept of flow* (master's thesis). Virginia Polytechnic Institute and State University. https://vtechworks.lib.vt.edu/handle/10919/53078 [FT; read also for its report of Harter 1978]
- Kozaki, T. (2022). Training effect on sex-based differences in components of the Shepard and Metzler mental rotation task. *Journal of Physiological Anthropology, 41*, 39. https://doi.org/10.1186/s40101-022-00314-z [FT]
- Lichess forum (n.d.). Is the selectable Lichess puzzle difficulty relative to your rating? https://lichess.org/forum/general-chess-discussion/is-the-selectable-lichess-puzzle-difficulty-normal-difficult-etc-relative-to-your-rating [CO]
- Lohman, D. F. (1979). *Spatial ability: A review and reanalysis of the correlational literature* (Technical Report No. 8). Aptitude Research Project, Stanford University. https://apps.dtic.mil/sti/tr/pdf/ADA075972.pdf [PT: first fifth]
- Lomas, J. D., Koedinger, K., Patel, N., Shodhan, S., Poonwala, N., & Forlizzi, J. (2017). Is difficulty overrated? The effects of choice, novelty and suspense on intrinsic motivation in educational games. *CHI '17.* https://doi.org/10.1145/3025453.3025638 [SR: https://hcii.cmu.edu/news/chi-preview-researchers-hcii-believe-difficulty-can-be-overrated-games]
- Lovett, A., & Forbus, K. (2013). Modeling spatial ability in mental rotation and paper-folding. *Proceedings of CogSci 2013.* https://www.qrg.northwestern.edu/papers/Files/QRG_Dist_Files/QRG_2013/CogSci13_ModelingSpatialAbility_Final.pdf [FT; read also for its report of Shepard & Feng 1972]
- Marek, I. (2011). *Raumvorstellung und visuell-räumliches Arbeitsgedächtnis: Eine vergleichende Analyse von originalen und abgeänderten 3DW-Aufgaben* (Diplomarbeit). Universität Wien. https://core.ac.uk/download/11596676.pdf [PT; read for its report of Gittler's 3DW]
- Moen, K. C., Beck, M. R., Saltzmann, S. M., Cowan, T. M., Burleigh, L. M., Butler, L. G., Ramanujam, J., Cohen, A. S., & Greening, S. G. (2020). Strengthening spatial reasoning: Elucidating the attentional and neural mechanisms associated with mental rotation skill development. *Cognitive Research: Principles and Implications, 5*, 20. https://doi.org/10.1186/s41235-020-00211-y [PT: methods and results]
- Newby, T. J., & Alter, P. A. (1989). Task motivation: Learner selection of intrinsic versus extrinsic orientations. *Educational Technology Research and Development, 37*, 77–89. https://doi.org/10.1007/BF02298292 [AB]
- O'Rourke, J. (2019). Unfolding polyhedra. arXiv:1908.07152. https://ar5iv.arxiv.org/html/1908.07152 [PT]
- Pani, J. R., Williams, C. T., & Shippey, G. T. (1995). Determinants of the perception of rotational motion: Orientation of the motion to the object and to the environment. *Journal of Experimental Psychology: Human Perception and Performance, 21*(6), 1441–1456. https://core.ac.uk/download/284245063.pdf [FT]
- Pawlak-Jakubowska, A., & Terczyńska, E. (2023). Evaluation of STEM students' spatial abilities based on a novel net cube imagination test. *Scientific Reports, 13*, 17296. https://doi.org/10.1038/s41598-023-44371-5 [PT: about 98 %]
- Provost, A., Johnson, B., Karayanidis, F., Brown, S. D., & Heathcote, A. (2013). Two routes to expertise in mental rotation. *Cognitive Science, 37*(7), 1321–1342. https://researchers.mq.edu.au/en/publications/two-routes-to-expertise-in-mental-rotation/ [AB]
- Rajeb, M., Krist, A. T., Shi, Q., Oyeniran, D. O., Wind, S. A., & Lakin, J. M. (2025). Mental rotation performance: Contribution of item features to difficulties and functional adaptation. *Journal of Intelligence, 13*(1), 2. https://doi.org/10.3390/jintelligence13010002 [PT: text without tables 2, 4 and 7]
- Salvador, R. (2021, 24 Sep). How lesson transparency helps learners reach their goals. Duolingo blog. https://blog.duolingo.com/duolingo-difficult-exercises [CO]
- Smeddinck, J. D., Mandryk, R. L., Birk, M. V., Gerling, K. M., Barsilowski, D., & Malaka, R. (2016). How to present game difficulty choices? Exploring the impact on player experience. *CHI '16.* https://www.cs.mcgill.ca/~jeromew/data/COMP766/CHI2016/p5595-smeddinck.pdf [FT]
- Tarr, M. J., & Pinker, S. (1989). Mental rotation and orientation-dependence in shape recognition. *Cognitive Psychology, 21*, 233–282. https://stevenpinker.com/publications/mental-rotation-and-orientation-dependence-shape-recognition1 [AB]
- TeachEngineering (2011). New perspectives: Two-axis rotations (University of Colorado Boulder). https://www.teachengineering.org/activities/cub_spatviz_lesson01_activity4 [CO]
- ter Horst, A. C., van Lier, R., & Steenbergen, B. (2010). Mental rotation task of hands: Differential influence of number of rotational axes. *Experimental Brain Research, 203*(2), 347–354. https://doi.org/10.1007/s00221-010-2235-1 [FT]
- Yue, J. (2004). Spatial visualization by orthogonal rotations. ASEE Annual Conference, session 3138. https://peer.asee.org/14032.pdf [FT]

Also cited, read through another source in this pass ([SR], with the reporting source): Ahissar & Hochstein 1997, *Nature 387*, 401–406, https://doi.org/10.1038/387401a0 [AB]; Atit, Shipley & Tikoff 2013, *Cognitive Processing 14*(2), 163–173 (via Bennett-Pierre et al. 2025); Bethell-Fox & Shepard 1988 and Folk & Luce 1987 (via Hertzog & Rypma 1991); Branoff 1998 (via Connolly & Branoff 1999); Gittler 1990, the 3DW (via Marek 2011); Harter 1978, *Child Development* (via Kidd 1985); Parsons 1987 (via ter Horst et al. 2010); Shepard & Feng 1972 (via Lovett & Forbus 2013).

Taken from earlier Parallax notes (their reading levels apply): Ganis & Kievit 2015, Hegarty 2018, Sims & Mayer 2002, Voyer 2011, Wright et al. 2008, Meneghetti et al. 2016, Sorby 2005 and 2009, Maeda & Yoon 2011 (docs/research/v1.0/B-tasks.md); Uttal et al. 2013 (A-evidence.md); Wilson et al. 2019, Papoušek & Pelánek 2017, Pelánek et al. 2017, Math Garden (C-progression.md); Raviv et al. 2022 (v1.2/T1-transfer-portfolio.md); Patall et al. 2008, Kao et al. 2024, Lehtivuori 2023 (v1.2/G1-game-layer.md); Stieff 2007 (v1.3/R3-knots-3d.md).

## 12. Could not open

| Source | What was needed | Assumption used meanwhile |
|---|---|---|
| Rock, Wheeler & Tudor (1989), *Cognitive Psychology*, "Can we imagine how objects look from other viewpoints?" | How well people imagine wire objects from new viewpoints; error rates | Wire-like figures are strongly view-dependent (Bülthoff & Edelman 1992 abstract); thick shaded tubes, not wires |
| Moreau (2013), *QJEP*, 2D versus 3D mental rotation training | Whether 3D practice carries to 2D and back | Not used |
| Leone, Taine & Droulez (1993), long-term practice with 3D objects | Slope and intercept changes; transfer to new objects | Provost et al. 2013 and Jost & Jansen 2021 |
| Amorim, Isableu & Jarraya (2006), full text | Effect sizes of the body analogy | Abstract only: a head makes matching easier |
| Arendasy & Sommer (2010); Arendasy, Sommer & Gittler (2010), full texts | The four generated item features and their effects on difficulty | Abstracts only |
| Gittler (1990), 3DW manual | Item features and Rasch difficulties | Marek 2011 |
| Rajeb et al. (2025), tables 2, 4 and 7 | Feature coding, item p-values, the LLTM table (signs) | Weights read as directions only |
| Branoff (2000), *Engineering Design Graphics Journal*, PSVT:R with coordinate axes | Score effects by item type | Connolly & Branoff 1999 abstract |
| Bartlett & Camba (2023), *Visual Cognition*, full text | Item-level predictors of PSVT:R difficulty | Abstract only |
| Atit, Shipley & Tikoff (2013); Harris, Hirsh-Pasek & Newcombe (2013), full texts | Correlations between rigid and non-rigid transformation tasks | Bennett-Pierre et al. 2025; abstracts |
| Lomas et al. (2017), CHI, full text | Sample size, game, effect sizes | The university's news summary |
| Harter (1978), *Child Development* | Choices with and without grades | Kidd 1985's summary |
| Fong, Zaleski & Leach (2014), full text | Effect sizes | Abstract |
| R-Cube-SR test (Mannheim repository copy) | Author, year, item difficulty data | The publisher's page, read in part |
| Shepard & Feng (1972); Bethell-Fox & Shepard (1988); Kail & Park (1990); Heil et al. (1998); Provost et al. (2013), full texts | Response-time and error figures | Abstracts and secondary reports |
| Lohman (1986), speed–accuracy trade-off and mental rotation | Accuracy against exposure time for simple and complex items | Not found; Lohman 1979 used |

