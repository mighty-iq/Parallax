# RV-items-1.3: independent item-validity review (v1.3 parts 2 and 3)

Reviewer: an agent that did not build Parallax. Tree: `build` at the time of review, working copy as it stood (Orient's files carried uncommitted edits; I used
them as they were). Written 2026-12-11 UTC. Pen in mind was left out on the lead's word.

Method. Items came from each exercise's own `def.generate(PX.rng(seed), params)` in the node test context (the loading the tests use: `createContext` of
tests/node/run.mjs), over every level combination or an even spread of them, with hashed seeds. Keys were re-checked with code I wrote that never calls the
exercise's validator, solver or `lib` checks (details per exercise below; where I had to read the exercise's drawing data, I say so). Cheap cues are my own and
are run per level; a cue picks the option with the highest score and shares ties (expected hit rate), so numbers are fair against chance. "Bound" is chance +
10 points. Scripts are in `/tmp/rvitems/` (not committed): `level.mjs level2.mjs wl.mjs routes.mjs routes2.mjs steer.mjs orient.mjs knr.mjs kn.mjs knc.mjs
knr3.mjs knm.mjs knm2.mjs openings.mjs pv.mjs gl.mjs glnb.mjs`.

## Findings

Counts: 5 high, 5 medium, 4 low. No wrong key and no second right answer was found on any item my checks covered (table at the end).

### High

H1. **Level (water task): "the longest line" finds the key.** Every option line runs from wall to wall through the same anchor, so its length follows its
angle, and the true (page-horizontal) line is the longest on most items; it is never the shortest (0.0 % over 48,000 water items, so "not the shortest" alone
leaves 33 %). Hit rate of "pick the longest line" on the water task (3,000 items per cell, chance 25 %, bound 35 %):

| tilt bin | gap 16° | gap 10° | gap 6° | gap 4° |
|---|---|---|---|---|
| 16–20° | 10.7 | 40.4 | 28.2 | 28.8 |
| 26–30° | 39.0 | 37.6 | 28.2 | 27.9 |
| 36–40° | 66.5 | 45.4 | 40.5 | 37.7 |
| 46–50° | 100.0 | 97.3 | 75.6 | 65.2 |

Pooled over the water task 47.3 % (32,000 items); "the line least parallel to the glass's base" 47.5 %, the same fact seen from the other side. tests/node/level.test.mjs
bounds only angle-order cues and "parallel to the base"; DECISIONS holds no line for it. Suggested fix: draw every option as a segment of one fixed length centred
on the anchor (as the plumb task's strings already are), or pick foils so that the key's chord rank is uniform, and add chord length to the test's SHORTCUTS.
(Plumb: "the string whose tip hangs lowest" is 100 %, but that is the task itself, since all strings have one length; not a finding.)

H2. **Word Links: letter and length cues beat the bound inside relations and level cells.** The level's stated checks (association, longest, shortest, bigram
"alike", worst level) hold; these cues are not tested. Hit rates (27,000 items, 1,000 per combination, chance 25 %, bound 35 %):
- "the option sharing the most letter pairs with C": 68.9 % on "young of" items (3,242), 58.8 % "place of work" (3,563), 52.3 % "comes from" (1,921), 42.9 % "measure of" (1,482);
- "the option whose length is nearest C's": 68.7 % "home of" (3,346), 49.3 % "tool for" (5,287), 41 % "kind of"; "nearest B's": 45.0 % "action of", 41 % "tool for";
- "the option starting with C's first letter": 54.7 % "home of", 53.9 % "young of", 50.0 % "place of work", 47.9 % "comes from";
- by level (18,000 items each): length nearest C 40.9 % and nearest B 40.1 % at the middle (functional) relation tier; same first letter as C 38.5 % at the concrete tier;
  per cell (relation tier × words × foils, 2,000 items): same first letter as C 53.8 % (concrete, both words less common, closest foils), length nearest C 49.8 % (functional, both less common, loosest foils).
Why: the table pairs young animals and homes with names built on the parent's name (duck:duckling, eagle:eaglet, owl:owlet), and foil words are drawn from other relations
without matching length or spelling to the key. Suggested fix: extend the foil draw that already balances "longest" and "alike by bigrams" to bigrams and length against C and B and the
first letter, per relation; add these cues to wordlinks.test.mjs per relation, not only per pool.

H3. **Routes (maps): "the marker whose street touches a barrier" finds the key.** Markers are drawn near the straight line and inside the dot–flag rectangle, and
the BAL_TABLE ranks seven features, but not the distance to the nearest closed street. The key always sits where a barrier forces the route, the distractors often do not.
Rule: pick a marker whose street midpoint lies within one block (Manhattan, midpoint to midpoint ≤ 1) of a closed street's midpoint. Hit rate (1,200 items per cell, chance 25 %, bound 35 %):
42.9 % over all maps; by field level 45.5 % (6 × 6, detour 2), 45.8 % (7 × 7, detour 2), 46.2 % (7 × 7, detour 4), 46.4 % (8 × 8), 45.8 % (9 × 9); near-miss levels 0, 1, 2 within a point of those
(e.g. 47.6 % at 7 × 7 detour 4, one near miss). The nearest barrier by plain Euclid distance gives 39–41 % at the three largest maps. The first map (no detour; the funnel): "the marker nearer the start or the flag
than the other markers" 40.9 % (41.5 / 39.9 / 41.5 % at near misses 0 / 1 / 2). Their feature `clear` counts closed streets within 1.5 blocks, which saturates; a radius of one block
does not. Suggested fix: add "distance to the nearest closed street" and "a closed street within one block" to FEATURES / BAL_RULES and retune BAL_TABLE, or place distractors beside barriers at the key's rate.
(Wires: slot, same-rank, nearest-rank, last control point, mean, extreme cues all within 1.5 points of chance on 3 and 5 wires.)

H4. **Openings: "the opening that the most other openings fit inside" finds the key.** With foils that add a cut to the key or move one, the key is the container of
the others. Rule re-implemented from the test's own definition of "fits inside" (same box after a turn or flip, strict subset, my own rasters at a quarter step), but read the other way round: pick the
option that contains the most others. 4,020 items, chance 20 %, bound 30 %: 36.1 % pooled; by features level 22.2 % (starter), 44.8 % (2 in all), 44.2 % (1 + 1 + 1), 37.5 % (2 + 1 + 1), 32.5 % (2 + 2 + 1), 26.2 % (2 + 2 + 2) (756 items each above the band);
by foils level 32.2 % (features), 37.4 % (proportion), 39.5 % (near fits); by turn level 32.7 / 38.0 / 38.3 %. The reported solver "fits inside another opening" (the inverse) measured 15.3 % pooled here (26.0 % starter, 10.3–16.7 % above it);
the starter band's "fits inside the most others" is 29.4 %, at the bound. DECISIONS (10 Dec, lead) leave the too-large foil off and mention only the inverse rule. Suggested fix: add "contains the most others" to
the test (bounded); make some foils supersets of the key and others subsets at random so that the key's place in the containment order is uniform (turning SUPERSET on without the scope would raise "fits inside another" instead).

H5 (rank high only if the lead counts the bearing as given; see the note). **Steer: walk the seen bearing and stop at the typical distance.** The flag is on screen for a second, so its direction is known; a
player with no sense of distance who stops at one fixed distance along that direction hits (3,000 items per row, ground level 0; chance 2·asin(τ)/360 as the code states, bound +10):

| tolerance τ | chance / bound | exact bearing, best fixed distance | bearing off by 3° (sd) | by 6° | by 10° |
|---|---|---|---|---|---|
| 0.25 | 8.0 / 18.0 % | 38.4 % (4 m) | 37.7 | 34.5 | 28.2 |
| 0.20 | 6.4 / 16.4 | 30.6 (4.25 m) | 29.8 | 25.6 | 19.5 |
| 0.15 | 4.8 / 14.8 | 22.7 (6.25 m) | 21.1 | 16.9 | 11.5 |
| 0.10 | 3.2 / 13.2 | 16.0 (2.25 m) | 12.8 | 8.7 | 5.6 |

The ground levels 1 and 2 give the same (38–39 % at 0.25). The test (steer.test.mjs) and DECISIONS cover a stop that ignores the bearing (best fixed point 15.8 / 10.6 / 5.8 / 2.7 % here, as logged); the window of distances that a fixed stop catches is
ln((1+τ)/(1−τ)) / ln 4 of the log-uniform 2–8 m range (36.8 / 29.2 / 21.8 / 14.5 %), which does not shrink with a better prior. Consequence for the rating: the floor of a player who sees the direction and has no sense of distance is five times the stated chance at the easiest tolerance.
Suggested fix: widen the flag's distance range (a ratio of 16 to 20 puts τ = 0.25 near the bound), or tighten τ to 0.12 / 0.09 / 0.07 / 0.05, or draw the distance from a narrower-at-the-top spread; state the floor in `chance`.

### Medium

M1. **Orient scene: the screen's own angle is the answer on three of four view levels (scoped, numbers match the scope).** "Read the angle at A between the picture's lines to B and to C" (the flat reading) is within tolerance on 100 % of items at views "straight down"
and "60° up", 98.5 % at "45° up" (95.4 % at tolerance 20°), and 77.5 % at "32° up" (99.7 / 88.3 / 44.4 % at tolerances 40 / 30 / 20°); 14,400 to 21,600 items per view, chance 16.7 %. The angle measured between the name tags' centres is within tolerance on 63.5 / 56.8 / 74.0 / 60.6 % at the four views (chance 16.7 %).
DECISIONS (10 Dec, P3-O) log 96–100 % at 45° and 46 % at 32° with 20°, so this is the scoped relaxation; my numbers agree. Worth saying plainly because the look layer's bet ("the board narrows the format distance") needs views where the picture is not a map: only 32° at tolerance 20° does that. Suggested: draw
the 32° view for the two tighter tolerances only, or raise the squash at 45°.

M2. **Knots mirror: the sign of the drawn writhe finds the pair on every item.** With lib.mirrorDiagram's crossings (my own count of signed crossings is the same quantity): picking the two pictures whose writhe sign matches the reference's gives the key 100.0 % on 600 of 600 items (every rope and spacing level); "the pair most alike in writhe and crossing count" 50.0 %; crossing count alone 16.7 % (chance 16.7 %).
Logged as an analytic strategy that is reported, not bounded (DECISIONS 10 Dec, P3-K); the rate is 100 %, not a partial share, so the item reduces to one signed count on one picture. Bending the knot until the projection's writhe changes sign on some pictures (turns above the 35° limit) would restore the choice; at least the guide should say the method works every time.

M3. **Glimpse: my re-implementation of the ideal observer finds a fitting distractor reading on 1.6 % of items, the generator says 0.** The observer is mine (the item's own bank exemplars through `lib.bankU` and `lib.normalized`; my own distance grid, fit and coverage tests with the stated numbers: at most 20 % of 64 sampled fragment points over 6 units off, covering at least 0.6 × the kept share,
every major part at least 0.5 ×, no unseen run over 120 units + the mean gap; my gap constant is approximate). It agrees on the object's own readings (key fits 91.2 %; the notes say 87–92 %). On 900 items spread over every combination, 14 had a distractor fit (1.6 %; 0.7 % at "different shapes", 2.4 % at "similar shapes", 3.3 % at 24 % kept, 1.0 % at upright, 2.3 % turned up to 30°).
Examples at `{kept:2,glimpse:4,clutter:1,turn:1,options:1}` (car with truck among the names); `{kept:4,glimpse:0,clutter:0,turn:2,options:0}` (bed); `{kept:4,glimpse:0,clutter:1,turn:1,options:0}` (bucket). Under looser thresholds (30 % out, 0.5 × coverage) 15.8 % of items have a fitting distractor (28.9 % at 24 % kept). It could be my grid; I cannot tell without the generator's exact constants. A human who reads "car" for a truck at 42 % kept is a plausible second answer.
Suggested: have the generator log its margin (the nearest distractor's out-share and coverage), and drop items whose margin is thin at the two top kept levels.

M4. **Glimpse: my own classifier sits on both scoped caps.** A Gaussian naive-Bayes over 15 features of the drawn ink that I wrote (aspect, ink length, fragment counts and lengths, turning, an eight-direction histogram, centroid offset), trained on 480 items per object and tested on held-out items (19,170 items): 62.3 % pooled; "different shapes" 67.2 % (74.2 % without stray lines, cap 75 %; 74.0 % at 42 % kept); "similar shapes" 57.4 % (64.8 % without stray lines, cap 65 %). More training or better features will pass the caps; these are the levels the lead accepted as reported. Not a new finding, a margin warning: the caps are not conservative.

M5. **Word Links, Missing View starter-style small pools: repeats within a check.** Distinct items (stem + key) per level combination over 1,000 seeds: 135 / 153 / 153 / 175 / 246 for the five smallest (relation tier 0 or 1, both words less common, foils 0–2), 4,942 over the whole table; across all 27,000 items a word-role prior (how often a word was the key in a training half) hits 79.5 % on the other half,
which a pool this closed makes learnable with repeated checks. Twenty items at one 135-item combination repeat a stem more than once with probability about 75 %.

### Low

L1. Knots, three rings: "the ring with the most over/under changes" 36.3 % (6,300 items, chance 33.3 %), 37 % at five rope levels, up to 41.7 % in single cells (300 items; bound 43.3 %). Their reported worst cue is 35.6 %: mine counts the same quantity per ring (changes of over/under round the ring) with ties shared; it sits two points higher and closer to the bound than the notes say.
L2. Knots, ring (yes/no): single thresholds on my twelve features (crossings, over counts, alternations, runs), fitted on half and tested on the other half: pooled at most 54.2 % (longest run of one kind on the rope), single cells at most 61.3 % with 150 test items (noise); within the bound.
L3. Orient map items: at the shift bin 135–180°, "the egocentric answer turned half way round" is within tolerance on 67.8 % (3,600 items). This is the 1.2 task (a half turn of the map), not a shortcut; listed because the scene variant inherits it.
L4. Level: "pick the line whose midpoint is lowest" is 57.8 % pooled, 100 % on plumb items; the plumb string is the task itself, but on water items the same cue is 15.6 % so only the plumb task is affected. Word Links: 932 foils are the other direction of the same relation to C ("snowman" for C = ice, "book" for C = paper), by design a wrong answer; none is a right answer.

## What was verified without a finding (independent code)

| Exercise | Items | Check | Result |
|---|---|---|---|
| Level | 64,000 (every combination, 2,000 each) | angle of every drawn line measured by me from its end points | exactly one line within 2.5° of the true direction, always the key |
| Word Links | 27,000 | my own parse of the source TABLE text; key pair in the relation; no foil valid for C in the item's relation (any alternative, either symmetric direction); 60 items read by eye | 0 failures; no second defensible answer seen (mild: "calendar : date" for "measure of") |
| Routes, maps | 21,600 | my own breadth-first search from the stored closed streets: shortest length, key on every shortest route (closing it lengthens the route), no other marker on any shortest route | 0 failures; wires: key is the asked wire's end, ends distinct (crossing geometry not rederived) |
| Steer | 15,000 | key = flag position from the stored bearing and distance; a stop at the key scores right, a point just outside the tolerance disk scores wrong | 0 failures |
| Orient (map and scene) | 72,000 | key recomputed from the stored positions (bearing of C from A minus bearing of B from A) | 0 wrong; validate passes on all |
| Knots, ring and rings | 4,500 each | my own B-spline sampler, crossing finder and Kauffman bracket/Jones polynomial (own code; the ring's rope closed beyond the plate); crossing counts compared with `item.n` | counts agree on all 9,000; ring: 0 items "free" with a Jones unlike the unlink's, 0 "caught" items with the unlink's (so every caught item is proved by my invariant); rings: on all 4,500 exactly one pair is Jones-unlinked and it is the other two rings' pair, the key |
| Openings | 4,020 | silhouette of the solid along the key's axis by my own ray test through the three profile polygons (eighths of a step), against every option under all eight turns and flips | key is the best match on all; lowest key IoU 0.972, highest foil 0.965, smallest margin 0.024 |
| Missing View, solids (levels "steps and notches" and "a hole through") | 5,400 | my own voxel solid (half-unit lattice) from the stored profiles, its edges and the stated visibility rule (unobstructed toward the viewer on at least one side), all three views | both given drawings and the key's drawing reproduced exactly on every item; no foil equals the key's drawing; closest foil differs by at least 2 half-unit segments (5th percentile 4, median 8); no duplicate options |
| Glimpse | 900 | my own ideal observer (see M3) | key fits 91.2 %; see M3 for distractors |

## Could not check
- Missing View solids at the "slopes" and "round holes" levels (oblique faces and 32-gon walls: my voxel renderer is exact only on the half-unit lattice); and whether a different solid of the class has the same two given drawings but another missing view (I assumed, as the class card says, that two profiles fix the solid).
- Knots mirror chirality (needs the 3D knot; I only tested what the pictures give away, M2) and the free/caught proofs beyond the one-sided Jones check above (a "free" item is consistent with, not proved by, an unlink-like Jones polynomial).
- Orient scene's picture geometry (I trusted the stored tags and the validator's flat reading, and did not re-project the board); Routes wires' crossing angles; whether people recognise Glimpse's objects at the stated kept shares.
- Seed counts: Level 64,000, Word Links 27,000, Routes 28,800, Orient 72,000, Knots 9,000 + 600 (mirror), Openings 4,020, solids 5,400, Glimpse 900 (observer) and 38,340 (classifier); the Openings and Glimpse observer runs are under 10,000 because of the two cores.
