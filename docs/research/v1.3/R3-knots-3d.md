# R3c: Knots in 3D (the mirror variant, a "pull tight" demo) and R2's later ideas

Research note for Parallax v1.3 part 3 (docs/dev/v1.3/PART2.md, "R3", question c; backlog items O46 and O47 in docs/dev/PLAN-v1.3.md; the original design note is docs/research/v1.1/R2-knots.md, "R2" below). Written 2026-12-10 between 20:12 and 20:40 UTC by research subagent R3. Only this note and docs/research/ACCESS.md were written; no app file was changed.

Reading levels and labels as in docs/research/v1.3/R3-new-exercises.md §1: [FT] full text through the fetch tool, [FT-ms] author copy, [AB] abstract, [SR] secondary report (source named), [REC] record page, [unverified] general knowledge; **Found**, **Inference**, **Proposal**. Most of the questions here are engineering questions; where research bears on them, it is cited; where none was found, the note says so.

## 0. Answer in brief

| # | Idea | Verdict (Proposal) | Cost | Why |
|---|---|---|---|---|
| 1 | **Rope through a ring** (a sub-variant of link: "pull the ends: does the rope come free of the ring?") | **Build** | S–M | Reuses the link variant's ring, its proofs (split certificate; linking number or Jones polynomial) and the open rope's outside arc; an everyday picture (a rope through a handle or a keyring); its own shortcut bound (the parity of rope-over-ring crossings) as in R2 §3.3 |
| 2 | **Three rings** ("which ring, cut, lets the other two fall apart?") | **Build after 1** | M | Exactly one answer for a chain of three (the middle ring); the same proofs per pair; a causal "what holds it together" question like untie. The Borromean rings fit only a yes/no "linked?" item, where they are a fine top-level trap |
| 3 | **A depth-sorted SVG "tube" renderer** | **Build first if any 3D idea is built** | M | One renderer for 4, 5 and 6: the projected 3D centreline drawn as thick strokes in depth order with casings and shading, so the picture comes from the validator's own geometry and needs no WebGL |
| 4 | **"Pull tight" Watch demo in 3D** | **Build, as precomputed and verified keyframes** | M | Shows what "pull both ends" and "cannot pass through itself" mean; animation helps most for manipulative knowledge (d = 1.06) and modestly for problem solving (d = 0.24) (Höffler & Leutner 2007); numerical tightening can change a knot's type (Klotz & Anderson 2024), so frames are computed offline and checked |
| 5 | **Mirror variant** ("which two are the same knot as the reference, not its mirror?") | **Experimental, after 3** | L | Topological sameness under deformation plus chirality; overlaps Rotate; experts solve handedness by analytic rules, not rotation (Stieff 2007, via Vlacholia et al. 2017); needs 2 + 2 options (one same among three mirrors is the odd one out), isotopy-checked deformations and a projection validator |
| 6 | **Tube look for Pull** | **Free play only, logged, not rated at first** | S after 3 | No study shows that 3D renders help topological judgements; realistic displays are often preferred and no better (Hegarty, Smallman & Stull 2012; Smallman & Cook 2011); the KRT's photographs make the tube look closer to that test |
| 7 | **Colour gradient along the rope** | **Teaching aid only (show me, Try's assist), never on rated items** | S | A colour that changes along the rope lets a reader match strand pieces across a crossing by colour instead of following them (Roelfsema & Houtkamp 2011), which removes the tracing that the spacing dim measures; colour may never be the only cue (rule 8) |
| 8 | **Tuck** ("which way through the loop ties a knot?") | **Not now** | L | Four overlapping routes on a 320 px plate are hard to read (R2 §3.5); "the step after" sits close to the KRT's step-before items; no headroom data yet |
| 9 | **Hang** (picture-hanging puzzles) | **Not now; a separate exercise idea** | L | Exact and cheap to verify (free-group words, Demaine et al. 2014), but it is rope-round-pegs algebra, not knots; no study of human solvers was found |

- **Already solved since R2:** the vendored three.js subset exports `TubeGeometry` and `CatmullRomCurve3` (tools/vendor-three.mjs CORE, since 13 Nov), and Knots' gen.js exposes the Jones polynomial, the mirror operation on it (`pmirror`), writhe, linking number and the simplifier through `def.lib`. A chirality check is a few lines.
- **No new research on knot cognition** since R2: the KRT's first author lists no knot work beyond the 2025 paper (CV, 2025), and no study of people judging links, rings or 3D knot renders was found [gap].

## 1. Method

- **Repository read:** js/ex/knots/gen.js (header, the variant table, the definition, `LIB`, the Jones and mirror functions, the link rungs and `ringLoop`), learn.js (whole), layers.js (whole), view.js (header); docs/research/v1.1/R2-knots.md (§0, §1, §3, §4.5–§4.8, §5, §7, flags and ACCESS); tools/vendor-three.mjs and vendor/three.min.js (exports); docs/dev/v1.2/deferred-sweep.md (O46, O47).
- **Web:** WebSearch and WebFetch for animation, realism, chirality reasoning, knot tightening, colour and curve following, picture hanging, and any knot-cognition work after 2025.

## 2. What research bears on the ideas (Found)

### 2.1 Medium: diagrams, renders and realism

- **Topological judgements and medium:** no study compares 2D diagrams with 3D renders for "does a knot remain?" or "are they linked?" [gap; R2 §1.6 item 3 found the same]. For knot *strength* judgements, photographs, simulation renders, scrubbable 360° videos and photographs with diagrams all left people at or below chance (Croom & Firestone 2024 [SR via R2 §1.4]).
- **Realism is preferred more than it helps.** Students and meteorologists often chose more realistic, more detailed weather maps, which made them slower and less accurate (Hegarty, Smallman & Stull 2012 [AB]). Increasing the realism of 3D terrain displays often impaired route planning while users expected it to help; low-spatial users needed explicit feedback to revise that belief (Smallman & Cook 2011 [AB]; authors not shown on the page, attribution unverified).
- **Handedness of 3D curves is easy to miss:** journal covers have shown DNA with the wrong handedness (examples, no counts; Jaskolski 2014 [FT]).

### 2.2 Animation and demonstrations

- Across 26 studies (76 comparisons), animations beat static pictures by d = 0.37; for procedural-motor knowledge d = 1.06 (5 comparisons), declarative 0.44, problem solving 0.24; representational animations 0.40, decorative ones −0.05 (Höffler & Leutner 2007 [FT]).
- For knot tying, animations beat equivalent static pictures, showing hands hurt reasoning about the process, and spatial ability helped learning from animations (Ayres et al. 2009; de Koning et al. 2019 [both AB, via R2 §1.3]).
- **Inference:** a "pull tight" demo is a representational animation of a process the player must otherwise imagine; the expected help is closer to the problem-solving estimate than to the procedural-motor one, because Knots asks for reasoning about topology, not for tying.

### 2.3 Chirality: imagery or rules

- In organic chemistry, students in their sixth week of a course judged stereochemistry (same molecule or mirror image) by mental rotation more often than expert chemists, who used analytic rules consistently; students switched to rules after direct instruction (Stieff 2007 [SR via Vlacholia et al. 2017, FT]). Success on items that need analytic rules rose with expertise and stayed low even in third-year students (Vlacholia et al. 2017 [FT]).
- **Inference:** for a knot mirror item, the analytic route is to read the handedness (sign) of crossings; it is demanding on a tube picture (R2 §7.4 treats signed counting as an analytic strategy, not a cheap heuristic). The variant therefore has a natural strategy pair (turn it in your mind; read the crossings), as Rotate has.

### 2.4 Tightening ropes numerically

- Constrained gradient descent computes near-tight knots under a thickness constraint (Ashton, Cantarella, Piatek & Rawdon 2011 [AB]).
- With that software (Ridgerunner, open source; its licence was not checked), tightening 2,176 twelve-crossing knots changed the topology of one (12a637), which had to be redrawn and re-annealed; the authors checked an invariant before and after every run and note that a change could still slip past one invariant (Klotz & Anderson 2024 [FT]).
- **Inference:** any relaxation Parallax shows must be checked for strand passage, and the check must be stronger than one invariant: R2 §4.6's discrete isotopy rule (every step moves each point by less than half the minimum distance between non-adjacent segments, and that distance never drops below a floor) proves that no passage happened, and a Jones check at keyframes confirms it.

### 2.5 Colour along a curve

- Grouping by connectedness spreads along a curve at a limited rate (serial); a string with a unique colour can be picked out in parallel; with several strings of the same colour grouping turns serial; elements of gradually changing colour can still be grouped, but transitively, that is serially (Roelfsema & Houtkamp 2011 [FT], a review).
- **Inference:** a gradient along the rope makes the two pieces of a strand at a crossing the same colour and the other strand's pieces a different colour wherever the rope is long, so a reader can match pieces across crossings by colour. That turns part of the tracing into colour matching; Knots' spacing dim (tracing slows near other strands) would lose its meaning on such items.

### 2.6 Picture hanging

- A hanging on n nails is a word in the free group on n generators; removing nail i deletes that generator, and the picture falls when the rest reduces to the identity. Every monotone fall rule can be built; "fall when any one nail is removed" needs length about n² (at most 2n²); deciding whether k removals fell a given hanging is NP-complete. The authors performed the puzzles as magic tricks with rope round volunteers' arms (Demaine, Demaine, Minsky, Mitchell, Rivest & Pătraşcu 2014 [FT]).
- No study of how people solve these puzzles was found [gap].

### 2.7 Knot cognition since R2

- The KRT's first author lists no knot work besides the 2025 paper and a 2024 poster on it; a 2023 paper on fibre arts and spatial skills is related (Bennett-Pierre CV [REC]). No new training study on knots was found [gap].

## 3. The ideas one by one (Proposal)

### 3.1 Rope through a ring (sub-variant of link)

- **Item:** the link variant's ring (`ringLoop`: a rounded rectangle, js/ex/knots/gen.js) and an open rope whose ends run off the plate with pull arrows, as in pull items. Question: "Pull both ends: does the rope come free of the ring?" yesno, chance .5.
- **Topology:** close the rope through the outer face (R2 §3.1: the closure is unique on the sphere and never interacts with the ring, which lies inside the plate); the rope comes free exactly when this two-component link is split. Proofs as for link (R2 §4.7): "free" by moves that leave no crossing between rope and ring (moves never use the outside arc, as pull items already guarantee); "caught" by a linking number ≠ 0 or a Jones polynomial unlike the unlink's, with the rope unknotted on its own (or its knottedness ignored: a knotted rope can still come free; the split certificate does not care).
- **Shortcuts:** the parity of rope-over-ring crossings is a sound rule for odd counts (R2 §3.3): keep the odd share of "caught" items at 20 % or less; match crossing counts between classes; never layer the free items (one strand wholly on top is a sound "free" rule).
- **Difficulty:** reuse `LINK_RUNGS`; a `V_OFFSET` for the sub-variant (hand-set between pull and link, then refitted).
- **Watch:** one Try item, and a caption that the ring is fixed in place.

### 3.2 Three rings

- **Item:** three closed rings; question: "Which ring, cut, lets the other two fall apart?" choice of three (chance 1/3); the rings carry letters, not colours alone.
- **Exactly one answer:** a chain A–B–C (A linked to B, B linked to C, A and C unlinked) has exactly one such ring, the middle one. The validator removes each ring in turn and proves the remaining pair split (a certificate) or linked (linking number ≠ 0 or the Jones polynomial); exactly one removal must give a split pair.
- **Shortcuts to bound:** the ring drawn in the middle; the ring with the most crossings; the ring that crosses both others; the largest ring. The generator draws the middle ring off centre on half the items and lets the outer rings cross each other without linking (crossings whose pair is split), so "crosses both others" is not diagnostic.
- **The Borromean rings** (no two linked, all three held) break uniqueness for this question. As a yes/no "can any ring be pulled free without cutting?" item at the top levels they are a strong trap for the "check each pair" habit; the three-component Jones polynomial separates them from the unlink [Inference from R2 §4.3; to be checked in the node test].
- **Legibility:** three rings with up to 12 crossings on a 320 px plate (R2 §5.2); the tag rules of untie items for the letters.

### 3.3 A depth-sorted SVG tube renderer (shared by 3.4–3.6)

- **What:** draw a 3D centreline, projected with the item's camera, as thick strokes in back-to-front order, each segment with a casing in the plate's colour (the 3D form of Knots' casing) and a shading gradient across the stroke from the segment's normal. Over and under are shown by occlusion, a geometric cue (rule 8).
- **Why SVG:** the picture is computed from the same projection the validator checks, the item never needs the shared WebGL context, thumbnails cost nothing, and phones are fast. `TubeGeometry` stays available for a later WebGL look.
- **Legibility rules (R2 §5.2, now for projections):** stroke at least 5 px; at every projected crossing an angle of at least 35° and a depth gap of at least three tube radii; no third strand within two stroke widths of a crossing.

### 3.4 The "pull tight" Watch demo

- **What it shows:** (a) a loose unknotted rope pulled by its ends straightens; (b) a loose trefoil pulled tightens into a small knot; (c) the minimal pair, one crossing switched, side by side in 3D. It plays once in Watch and on the rules card's "see it" button, never during an item (rule 7).
- **How (Proposal):** a node tool (tools/, alongside the other build tools) relaxes fixed starting curves with ends pulled apart: a bead chain with a length constraint, repulsion between non-adjacent beads, and a step cap that keeps the discrete isotopy rule (§2.4) at every step; the Jones polynomial of the projection is checked at every keyframe; a run that fails is discarded. About 20 keyframes of 60 control points per clip are stored as data (a few tens of kilobytes) and interpolated at play time; reduced motion shows the keyframes about 400 ms apart.
- **Why offline:** the relaxation is too slow and too engine-sensitive to run on a phone with its proof, and a demo need not differ by seed. It is a demo, not an item, so "every item is generated" (rule 3) still holds.

### 3.5 The mirror variant (experimental)

- **Format:** a reference knot and four tube pictures: two are the reference turned and gently deformed, two are its mirror image turned and deformed; pick the two that are the same knot (`multi`, two keyed, chance 1/6), as Rotate's pick variant does. One same among three mirrors would make the key the odd one out by handedness (a stem-blind shortcut).
- **Generation (Proposal):** take a closed knot diagram from Knots' own generator, or a small catalogue of chiral types (3_1, 5_1, 5_2, 6_1, 6_2) built from parametric curves; keep it only if V(t) ≠ V(1/t) (`lib.jones`, `lib.pmirror`). Lift the diagram to 3D (the over strand raised at each crossing, smoothly), then for each option apply a random rotation and a smooth deformation (low-frequency displacement), checked step by step with the discrete isotopy rule; a mirror option is the reflection of a correctly turned copy, so its silhouette is the reflected silhouette of a valid same-knot picture (Rotate's construction, EXERCISE-GUIDE §4).
- **Validator:** re-project every option with its camera, rebuild the diagram from the projected crossings (depth decides over and under), require the legibility rules of §3.3, compute V for each option, and check: the two keyed options have V equal to the reference's; the two mirrors have V(1/t); the isotopy certificates of the keyed options replay.
- **Shortcuts to bound:** writhe sign and majority crossing handedness of the drawn projection (an analytic strategy that needs each crossing's sign read off a tube picture; reported per level, and balanced by deformations that add curls of both signs, R2 §3.4); silhouette features (equal by construction); crossing count; stem-blind odd one out and most-alike pair (the 2 + 2 roles balance them).
- **Difficulty:** knot type (3_1 → 5_x → 6_x), deformation (rigid turn → mild → strong with added curls), turn angle.
- **Strategy cards:** *turn it* (imagery), *read the crossings* (follow the tube and note at each crossing whether the strand on top goes left-over-right or right-over-left), *when to switch*. Stieff's experts point to the second card for strong players.
- **Risk:** it may be a harder Rotate (R2 §3.4); its own rating offset, experimental status and the Lab's learning curve decide whether it stays.

### 3.6 Tube look for Pull

- **What:** the pull item's own spline lifted to 3D (over strands raised at their crossings) and drawn by the renderer of §3.3 from straight above, so the projected shape equals the 2D diagram and only the over/under cue changes (occlusion and shading instead of a gap).
- **Placement:** an option in Free play and in Settings ("rope look: diagram / tube"), logged with every session's settings (the record keeps them as JSON) or as a new trial field (the existing `display` column is the screen-size class, not a look), and kept out of the rating until pooled data estimate its offset. Evidence for or against it is absent for topology (§2.1), and realism tends to be preferred more than it helps.
- **Test overlap:** a tube look moves Pull towards the KRT's photographed pulling items, which R2 §1.7 already counts as near transfer.

### 3.7 Colour gradient

- **What:** a sequential, colour-vision-safe ramp along the rope's length.
- **Placement:** in show me (the moving strand) and as the assist of Try 1, never on rated items (§2.5). Every rated item stays solvable from the geometric cue alone (rule 8).

### 3.8 Tuck (not now)

- The question asks which of four routes through a loop ties a knot; each route can be classified exactly (R2 §3.1–§3.2 methods). Four overlapping routes on one plate read badly at 320 px (R2 §3.5); four thumbnails would each hold one route but shrink the rope; "which step comes next" sits close to the KRT's step-before items. Revisit if the top rungs of pull and untie show players at ceiling.

### 3.9 Hang (not now)

- A separate exercise: a rope wound round two to four nails; "remove nail C: does the picture fall?" (yes/no) or "which nail, removed, drops it?" Verification is free reduction of the word with one generator deleted (exact, microseconds). The cheap tell to bound: a nonzero exponent sum of a remaining nail proves the picture stays (sound), and "all sums zero, so it falls" is wrong on commutator hangings, so pools must mix both. The drawing must make every pass round a nail readable as clockwise or counter-clockwise. With no evidence on human solvers and a construct nearer algebra than knots, it waits for a research round of its own.

## 4. Build order and acceptance (Proposal)

1. Rope through a ring (§3.1): node test at 10,000 seeds or more; the parity bound; harness_knots for the sub-variant; fit.py.
2. Three rings (§3.2): the same, with the per-ring proofs replayed in the test.
3. The SVG tube renderer (§3.3) with its projection checks as pure functions in gen.js's `lib`.
4. The pull-tight clips (§3.4): the node tool, its isotopy and Jones checks as a test, the clips as data.
5. The tube look in Free play (§3.6), logged.
6. The mirror variant (§3.5), experimental, last.
Every step keeps Knots' version rules (a bump when items change for a seed) and adds its format token (for example `knots:rope-through-ring`, `knots:which-ring-holds`, `knots:same-or-mirror`) to `def.format`.

## 5. Risks

1. **Over/under in 3D is ambiguous** where tubes nearly touch; the projection rules of §3.3 are the guard, and phone screenshots the proof.
2. **Strand passage in relaxations** (Klotz & Anderson 2024): offline clips with isotopy steps and keyframe checks only.
3. **Mirror = harder Rotate:** keep it experimental; compare its learning curve with Rotate's in pooled data.
4. **Colour as a crutch:** never on rated items.
5. **Plate crowding** with three rings: cap crossings by the legibility checks, not by fiat.
6. **No evidence** that any of this transfers; the bridge text stays as it is (no tying, sailing or surgery claims).

## 6. References

- Ashton, T., Cantarella, J., Piatek, M., & Rawdon, E. (2011). Knot tightening by constrained gradient descent. *Experimental Mathematics* 20, 57–90. arXiv:1002.1723. https://www.arxiv.org/abs/1002.1723 [AB]
- Bennett-Pierre, G., curriculum vitae (2025). https://ceee.colorado.edu/sites/default/files/people/cv/2025.9.29_Bennett-Pierre_CV_website.pdf [REC; read only for knot-related works]
- Demaine, E. D., Demaine, M. L., Minsky, Y. N., Mitchell, J. S. B., Rivest, R. L., & Pătraşcu, M. (2014). Picture-hanging puzzles. *Theory of Computing Systems* 54(4), 531–550 (preliminary version at FUN 2012). https://people.csail.mit.edu/rivest/pubs/DDMMx14.pdf [FT]
- Hegarty, M., Smallman, H. S., & Stull, A. T. (2012). Choosing and using geospatial displays: Effects of design on performance and metacognition. *JEP: Applied* 18(1), 1–17. https://doi.org/10.1037/a0026625 [AB]
- Höffler, T. N., & Leutner, D. (2007). Instructional animation versus static pictures: A meta-analysis. *Learning and Instruction* 17, 722–738. https://doi.org/10.1016/j.learninstruc.2007.09.013 [FT]
- Jaskolski, M. (2014). Doing the right things. *Acta Crystallographica D* 70(1), 1. https://doi.org/10.1107/S1399004713024905 [FT]
- Klotz, A. R., & Anderson, C. J. (2024). Ropelength and writhe quantization of 12-crossing knots. *Experimental Mathematics*. https://doi.org/10.1080/10586458.2024.2334378 (author copy https://par.nsf.gov/servlets/purl/10515163) [FT]
- Roelfsema, P. R., & Houtkamp, R. (2011). Incremental grouping of image elements in vision. *Attention, Perception, & Psychophysics* 73(8), 2542–2572. https://pmc.ncbi.nlm.nih.gov/articles/PMC3222807 [FT]
- Smallman, H. S., & Cook, M. B. (2011). Naïve realism: Folk fallacies in the design and use of visual displays. *Topics in Cognitive Science* 3(3), 579–608. https://api.philpapers.org/rec/SMANRF [AB; authors not shown on the page]
- Vlacholia, M., Vosniadou, S., Roussos, P., Salta, K., Kazi, S., Sigalas, M., & Tzougraki, C. (2017). Changes in visual/spatial and analytic strategy use in organic chemistry with the development of expertise. *Chemistry Education Research and Practice*. https://pubs.rsc.org/en/content/articlehtml/2017/rp/c7rp00036g [FT; SR for Stieff 2007, Stieff & Raje 2008/2010, Hegarty et al. 2013]
- Taken from docs/research/v1.1/R2-knots.md (its reading levels apply): Ayres et al. 2009, de Koning et al. 2019, Croom & Firestone 2024, Bennett-Pierre et al. 2025 (the KRT), the legibility spec (§5.2), the verification pipeline (§4.7), the discrete isotopy rule (§4.6), chirality (§4.5).

## 7. Could not open

Each also appended to docs/research/ACCESS.md (v1.3 section).

- **Stieff (2007)**, Learning and Instruction, "Mental rotation and diagrammatic reasoning in science": not opened; known through Vlacholia et al. 2017. Needed: how students and experts judged mirror images, and what the analytic heuristics were.
- **Pieranski (1998)**, the SONO tightening algorithm: not opened (as in R2). Needed: whether it guarantees no strand passage. Assumed: no; the isotopy rule and keyframe checks are used instead.
- **Ridgerunner's licence**: not checked. Needed only if code were borrowed; the proposal reimplements.
- **Smallman & Cook (2011)** and **Hegarty, Smallman & Stull (2012)** full texts: abstracts only. Needed: effect sizes for realism.
- **A study of people judging links, rings or 3D knot renders**: none found [gap].
