# PLAN v1.4: backlog (items deferred from v1.3)

Started 2026-12-15 at the v1.3 release candidate. Add each item the moment it is deferred, with its reason and source.
The items of PLAN-v1.3.md that 1.3 did not build are carried over below (the rest shipped in 1.3: see CHANGELOG 1.3.0).

**After the 1.4.0 release (22 Dec 2026)** this file is the backlog for the next version: the table's rows without "done", and
items 5 and 7 to 16 below. Items 1, 2, 3 and 6 shipped in 1.4.0 (6 opens in 1.4.2; 1.4.1 is Parallax as an app).

| Item | Source | Why deferred | Size |
|---|---|---|---|
| Word Links: a larger word table, so a player's checks over 12 weeks stop meeting the same questions about half the time (pools of 6 to 27 questions per setting) | F-probes M5; DECISIONS 15 Dec | repeats can only lift the control, the safe direction; the stemKey keeps a question from repeating inside one check | M |
| Word Links: the learned word-role prior (81 %) and word-class cues (vowels, partner counts, letters shared with C in "part of"), reported, not bounded | F-probes; DECISIONS 15 Dec | they need memory of the closed table, not a look at the item | M |
| Word Links "sound of": the shortest option is the key 40–43 % (scoped, capped at 47 %) | F-probes; DECISIONS 15 Dec | sounds are the short words of their pools | S |
| Form: on the starter band, items whose solid has no clear low view use the high view for all four pictures (about 5 in 100 there, mostly upright wedges); a wider choice of yaw for those solids could keep every band item low | P2-D, 15 Dec | one height per item already makes the sizes comparable | S |
| Routes: the Watch and Try show maps first while the starter band deals wires | fresh-player run g7, 10 Dec | minor; both kinds are taught | S |
| Steer: the bearing is shown and the distance is fixed per item (a scoped cue, kept) | RV-items-1.3; DECISIONS 11 Dec | the distance is the skill Steer trains | S |
| Bets: the look layer starts mid-period for players already in a 1.2 crossover period; the first period's arm has no 'assign' event (RV-code-1.3 L3) | RV-code-1.3; DECISIONS 11 Dec | exports can rebuild the arm from the trials | S |
| dims.idleForAuto caches before modes.js loads if anything asks that early (RV-code-1.3 L4) | RV-code-1.3 | nothing asks that early today | S |
| Reckon's route log: two different answers in the same second with the same numbers collapse into one on a two-tab merge (RV-code-1.3 L5) | RV-code-1.3 | negligible | S |
| Openings' curved features (quarter-circle notches) and the remaining top-level foils (interaction outlines, "face, not outline", "too large", the strict superset, the 15 % proportion level, the congruent-silhouette report) | PLAN-v1.3 (O50; note D1 §6.6) | curves need a new solver | L |
| Hole Punch: seven settings keep scoped exceptions with per-cell bounds (1.2 had sixteen) | PLAN-v1.3; Hole Punch version 4 | the remaining cells need another generator change | M |
| Missing View's starter band: the scoped "middle" cells (the chooser retune was measured in 1.3 and not kept) | PLAN-v1.3; P2-D, 10 Dec | the retune's generation cost on phones | M |
| Fold's draw-the-answer squares under 44 px on sideways phones shorter than about 377 px | PLAN-v1.3; DECISIONS 4 Dec | from 377 px tall they reach 44 px | S |
| Progress, game layer: the history chart's labels (.gm-hist-t) at 9.4 px on a 360 px phone when the data puts one there (screens.py fails on it now and then) | PLAN-v1.3 | an SVG label scaled with its chart | S |
| Central Point on sideways phones: the labels shown after an answer at about 9 to 12 px | PLAN-v1.3 (P2-C, 10 Dec) | fit.py measures before the answer only | S |
| Check-task practice: a more compact Watch, Try and Go header, so Pattern Memory's Try puts Confirm where scored items do | PLAN-v1.3 (P2-C, 10 Dec) | js/ui/play.js | S |
| Every Try: after a practice answer the walkthrough bar has no direct Next (Done, then Next practice item) | PLAN-v1.3 (P2-R, 10 Dec) | needs a look at the Try's promise flow | S |
| Dev harness: the Demo calls next() without ctx.demo, so views that skip their stimulus in a Watch play it once at speed first | PLAN-v1.3 (P3-I, 10 Dec) | tests/dev/harness.js | S |
| Game option C pieces: the cooperative tile on the Climb card, a ghost comparison on the summary only | PLAN-v1.3 (note G1 §4) | only if the community asks | M |
| Try after a wrong answer: the solution plays at once and its bar (Replay, Close, Auto-play, Next step) stands where the result buttons were; the last Next step runs on into the next practice item with no clear stop, and a worked example between Try items says "practice item 2 of 4" though it does not count | fresh-player runs g10 (Form) and g11 (Knots), 15 Dec | js/ui/play.js; pairs with the Try's direct Next above | S |
| Watch: Close in the walkthrough bar goes on to "Your turn" instead of leaving (Skip leaves) | fresh-player run g11 (Orient), 15 Dec | js/ui/play.js | S |
| Orient's 3D board: the "point to" tag hides while the camera rises; in some solutions the names and the you, facing and point-to tags crowd | fresh-player run g11, 15 Dec | P3-O's fix round thinned them; a few items remain | S |
| Form's show me: the last caption ("the face marked x cannot look like that") is hard to tie to a face of the pattern | fresh-player run g10, 15 Dec | done in 1.4.0: the demo's caption says what each cross means | S |
| Form on phones: proportion-only choices (a wrong size about a third off in one direction) are hard to judge at 390 px even in isometric pictures; an Enlarge sheet as in Openings, or larger option drawings | fresh-player run g12, 15 Dec (2/4 practice, 4/5 scored) | done in 1.4.0: Enlarge | S |
| A form's own tutorial (Knots' ring, Orient's board): its Go screen names the exercise, not the form, and Free play from it opens on the first form | fresh-player run g12, 15 Dec | js/ui/play.js watch end | S |
| Knots' ring: a stated rule for "caught" beyond "winds round the ring in a way nothing undoes" (practice 2/3 after its tutorial), if one can be taught without a wrong rule for knotted cases; the Watch's lettered-items caption shows while the buttons are still Knot / No knot | fresh-player run g12, 15 Dec | needs P3-K's check that a counting rule holds for every generated ring item | S |
| Your Train mix: a locked switch (the last three) is disabled, so Tab skips it; an aria-disabled switch that stays focusable would let keyboard users hear why | MIX builder, 16 Dec | the line under the summary says why for everyone | S |

## Candidate themes for the 1.4 plan (lead, 2026-12-17; research and the owner's decision board settle them)
1. **Elite levels**: an opt-in switch on each exercise's Library page (beside Your Train mix) that extends the ladder past level 100 with harder settings; the app offers it once a player's range reaches the top. Levels 1–100 keep their meaning (no re-basing); the Daily, the Climb and the Spatial Check never deal elite items. First candidates: Rotate and Spin (a player's Progress screenshot of 1 Dec read speeded rotation at 98 of 100), Form, then the exercises where simulated strong players reach the top. Rotate's candidate elite settings come from the item features that set rotation difficulty (cube count, angle, configuration, occlusion, foil type: Rajeb et al. 2025 in docs/research/v1.0/C-progression.md): 14–16 cubes, partly hidden figures, near-twin structural foils beside the mirrors, compound turns.
2. **Variety in Rotate**: new figure kinds as forms with their own Watch and Try (bent tubes, ball-and-stick figures, compact blocks) and a "turn it the same way" question (an example turn applied to a new figure; a research format only, never a test's items); dealt as a share of Train items and switchable in Your Train mix; a candidate variety arm for the pooled exports. Rotation practice already carried over to new figures in Wright et al. 2008 (docs/research/v1.0/B-tasks.md §2), so the case is coverage of other object classes, fewer figure-specific tricks, and fun.
3. **Variety in Form**: new solids (hexagonal and stepped prisms, compound solids), the reverse question (which pattern makes this solid: beyond the DAT format, so outside the test range), marks on faces seen only from below; finer size choices in elite.
4. **Polish**: the small items in the table above.
5. **Proof**: an easy way for players to share the community export, so the hand-set difficulty steps can be refitted and the bets tested; where players post it is the owner's call (it speaks for Chimera).
6. **An optional online layer** (the owner asked about it on 2026-12-17): profiles (a nickname; each player picks what is public), boards for the Daily and the weekly Climb (identical seeded items, so a server can re-score every answer from the seed; speed cannot be verified), challenges between players on the same items, and a cooperative community goal. Shaped by the 1.2 game-layer research (docs/research/v1.2/G1-game-layer.md, "Leaderboards and social comparison"): a player's own neighbourhood on a board plus the top few, a "most improved" board, no ranking of Spatial Check results (rule 10). Candidate stack: Cloudflare Workers with a D1 database (free plan; no pausing when quiet), login with Discord, deployed from GitHub Actions with a key the owner stores as a repository secret. It changes two rules (data stays on the device; no leaderboards), so it is the owner's call; online stays opt-in and the offline app works as before. Needs a privacy notice, account deletion, nickname moderation, and a neutral public address.
7. **Deferred from 1.4 (DECISIONS 17 Dec):** "turn it the same way" and Form's reverse question, which train what the
   near probe Other Way Round tests; if built later, with strand-level exposure marks (R-items §8, option A). Also to
   review: Rotate's pick variant shares the Vandenberg–Kuse answer format (2 of 4) that B-tasks §0 kept out of training.
8. **Found while building 1.4 (to fix or check before the release):** Spin's pick item at 360 × 640 (angle 8, 9 cells)
   puts Confirm 4 px off screen (seen before the elite work); ordinary Rotate pick items show a picture-distance cue at
   25.8–27.3 % against a bound of 26.7 % (a later Rotate version); Form's elite patterns have edges of about 13 px at
   360 × 640 (22 px at 390 × 844): consider an Enlarge sheet as in Openings; the owner's phone check: 16-cube figures,
   five-option tiles of 105–115 px, Form's elite pictures from below (a compound solid hides its roof).
9. **From part C (DECISIONS 18 Dec):** look at the "nearer than its own mirror" 2D reading from 60° up in a later Rotate
   version; generate the next item during feedback if ball-and-stick figures cause a delay on phones.
10. **Rotate version 2 (the next version, with a new Daily epoch; DECISIONS 18 Dec):** pick items with copies set far
    apart in orientation (or five options) so the most alike pair is no clue; same-or-mirror items with the kinds'
    role-blind picture rule at 20–40°; the ordinary oblique 160–180° pick cells' picture-distance cue (26–27 %); challenge
    codes say "made with Rotate 1" in plain words.
11. **Engine check (found while seeding fresh players, 18 Dec):** a seeded player who answers 85 % right at random,
    whatever the difficulty, ended at Rotate level 1 after 90 answers, while 95 % right reached level 91 after 70 and
    100 % level 90 after 40. Errors on items far below the rating cost much more than the model's 3 % lapse allows.
    Simulate players with 5–10 % lapses on easy items (warm-ups, easier and recheck items) and decide whether those
    items should update the rating less.
12. **From RV-code-1.4 (what is left; L1–L4 and L6 were fixed in 1.4):** dispose the kinds' tube and ball materials when
    the view unmounts (L5); a release-notes line that a 1.4 backup opened in 1.3 shows the new Rotate forms as "older
    version" rows in its Log (L7).
13. **Spin 2 (after 1.4; DECISIONS 18 Dec):** a pick format whose pair cues stay within bound (EL's notes in
    requests.md); Spin's ordinary four-option pick overflows 12 px at 360 × 640 while the first "New kind of item" line
    shows (Free play only in 1.4).
14. **Rotate's scoped cells and the measurement items (from RV-guide-1.4 H2):** simulate leading and fluency items that
    keep off Rotate's same-or-mirror cells at 20° and 40° (js/engine/dims.js `SCOPED`) before adding them: for a beginner
    these are most of the angle items in range.
15. **From def.excludes (RK, 21 Dec, requests.md):** a player on Spin's elite levels who trains only in Path can still be told at
    a plateau to try "pick every copy", which Path never deals (plateau.js knows the mode); a comparison round after an
    elite five-option Spin item shows an ordinary pick item as its second solved example; at 1280 × 720 the pick form's
    first meeting needs a scroll of about 40 px to show Confirm whole.
16. **From fresh-player run F3 (21 Dec; the rest of its findings are fixed in 1.4):** a newcomer told to try Form by name
    finds nothing on Today and scrolls to the Library's last group (Jump to finds it at once); the tutorial's stepper shows
    bare "2" and "3" on phones, and "Parts" doesn't say what it opens; the first summary's range (1 to 80) and the word
    "bet" in the question after it; a 20-minute session shows no count, and ending it is inside Pause; the Help sheet
    covers the figures its tip is about.
17. **The deadline bar on a slow frame (clock.py B11, 22 Dec):** the bar's countdown starts at the first paint after the answer
    clock, so when that paint comes late, "Time is up" stops it a little short of empty (seen once at 11 % on a busy machine).
    On a time-out, set the fill to empty instead of pausing it (js/ui/play.js, respond).
18. **Too light for strong players (players' feedback, 25 Dec; built in 1.4.2: docs/dev/v1.4/HARD.md).** A strong player finds most sessions
    light, and elite items that were switched on did not come up. Checked in the code and with simulated players on the real
    exercises (fixed ability, 3 % slips, 20-minute Train sessions, 50 to 100 players per line):
    - **No screen changes the difficulty style.** The engine has Comfortable, Balanced and Stretch (success above chance 0.85,
      0.70, 0.55) since 1.0, the Lab and the guide say that the player's style sets the target, and the plan's note asked for
      it "once in settings" (docs/research/v1.0/C-progression.md, §9b), but `rec.train.style` has no writer. A gap, not a choice.
    - **Elite items are rare in ordinary sessions.** They need Rotate among the session's three exercises (about 4 sessions in
      30 for a settled player: its reviews are 30 days apart and its learning progress is near zero) and a level of 95. With
      Rotate alone switched on at the top, the first one came in session 6 (median; a quarter waited 10 or more); at level 80,
      62 % of players met none in 30 sessions. Train with Rotate as its focus gave about 14 in one session at the top.
    - **Every exercise starts at the bottom.** Players with a true level near 90 were right 91 to 93 % of the time in sessions
      1 to 10, and about 71 % of their items were light (true success above chance over 0.85). A fast start (the rating stays
      wide until an exercise's first miss; a new exercise starts a little below the player's average level on the others) gave
      35 %, and with Stretch 10 %; players near level 20 saw no difference (3 % of items too hard, 2 % before).
    - **Slips hold a level back:** with 8 % slips a strong player still sat about 8 levels low after 40 sessions (item 11).
    - Proposal: a Hard setting (the Stretch target, fewer easy items) in Settings and on Today, off by default; the fast start
      for everyone; an exercise with its elite switch on comes up often and has a button that plays it now, and in Hard its
      elite items come from about level 80, where Stretch aims past 100 already.
19. **Harder settings for more exercises (from 1.4.2's reviews, 26 Dec).** Only Rotate, Spin and Form go on past level 100. For a
    player near the top of the other exercises Hard mode can add only time (Speed's deadline on up to four in ten items). Elite
    ladders for Fold, Nets, Slice, Views, Orient, Knots, Hidden and Span would give them harder items; each needs R-items'
    rules (difficulty from the transformation, validators, shortcut solvers, 10,000 seeds a level). Large.
20. **Smaller points of 1.4.2's reviews left as they are (26 Dec):** a player strong on the others and weak on a new exercise meets
    two or three items far too hard at its start; where a player's curve is flatter than the model's, a level reads some levels
    higher in Hard (refit the steps from pooled exports); with two elite switches a session that holds both by itself is
    followed by one that holds neither; with a pin and the DAT-style focus, three elite exercises come in about every sixth
    session each, not every third; a style changed inside the window before a plateau change (not during its trial) can still
    colour the verdict (a guess, not run). Fresh players: the question about the
    way of solving does not say why it asks; Spin's solution for a mirror item says that the reference turns "like the right
    shape", which a mirror image cannot do; the lesson's steps still read "1 Watch" at the first "Your turn".
