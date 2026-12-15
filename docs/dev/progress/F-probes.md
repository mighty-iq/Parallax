# F-probes: Level and Word Links after the item review (v1.3)

Builder F-probes (Opus). Brief: fix RV-items-1.3 H1 (Level's longest line) and H2 (Word Links' letter and length
cues), look at M5 (Word Links' small pools), bump both probes under the 1.2 probe-upgrade convention. Files:
js/ex/level/*, js/ex/wordlinks/*, css/ex/level.css, css/ex/wordlinks.css, tests/node/level.test.mjs,
tests/node/wordlinks.test.mjs, tests/node/probe-upgrade.mjs (new, shared by the two). Scratch scripts in /tmp/fprobes/.

## Log (UTC)
- 2026-12-11 00:36 started; reviewer's scripts copied to /tmp/fprobes (read only at /tmp/rvitems).
- 2026-12-11 01:26 Level version 2 built and tested (below); committed ceadb0b. Browser harness 83/0; screenshots looked at
  (flask and frame on desktop and phone, reveal tags).
- 2026-12-11 02:01 Word Links version 2 built and tested (below); committed 9e06f67. Browser harness 103/0; screenshots
  looked at (the new worked example, an abstract item with its reveal tags on a phone). Stopped there (usage limit).
- 2026-12-15 12:49 resumed: guide figures checked (below), this note completed, requests filed; both harnesses again
  (level 83/0, wordlinks 103/0); `node tests/node/run.mjs level wordlinks assess measure trend pooled record4` (below).

## Level (PR-5) version 2

### What was wrong (version 1, measured from the drawings, 9,600 items)
The review's "longest line" (47 % on water items) was one of many. My own battery of cheap rules found, pooled over both
tasks: "the most water" 49.0 % (85.8 % at the largest tilt), the key second against the container's lean 46.3 %
(59.2 % at the smallest tilt), turned furthest against the lean 41.8 %, least parallel to the container 38.3 %,
second least parallel 46.0 %, one of the closest pair 37.2 % (47.2 % at the 4° gap), "excluding the frame foil, the
middle one" 46.3 %. Causes: lines ran wall to wall in a tapered glass (length and water followed the angle to the
glass), and the foil families (frame, half, beyond, steep, side on the container's side; only "over" and one "near"
on the other) put the key at the edge of the set.

### What version 2 does
- **Water: a round flask, half full.** Every water line is a diameter of the round body through its centre: one
  length, half the flask below it, one midpoint. The base (half-width 0.2) and the neck (0.2) corners sit at 78.5°
  from the frame foil's direction; no line goes beyond XMAX = 76°.
- **Plumb:** the string is 0.95 (was 1.0) so a weight turned up to 76° from the frame's down direction stays inside.
- **Foils** (in the container's lean, key at 0, frame foil at T = |tilt|): frame (always), near (the gap band),
  over (< 0), between (0 … T), past (T … 2T); at least the gap from the key, the nearest within 15 % (or the frame
  foil itself when the tilt is that close), options ≥ max(3°, gap/3) apart, within 76° of the frame foil, within 80°
  of the true direction.
- **Balance.** The frame foil is always shown, so a rule that knows it reaches 1 in 3: every rule is held at that
  floor. The lean class A (foils leaning against the container: 0, 1, 2) is drawn uniformly; the order of the lines and
  their order by distance from the frame foil follow it. Per class 40 candidate sets (32 random, 4 beside the near foil,
  4 beside the frame foil) are typed by the key's credit under six spacing rules (nearest the mean, farthest from it,
  the most isolated, the odd one of the three non-frame lines, one of the closest pair of four, of three); one type
  per class is chosen among the triples whose credits add to ≤ 1 per rule (preferring triples that do the same for
  "excluding the frame foil, nearest / farthest from the mean of four"). An offline LP (scipy, /tmp/fprobes/lp.py)
  confirmed 1/3 is reachable for every rule at every tilt and gap except tilts 29–35° (and 36–37° partly) at the 16°
  gap, where "excluding the frame foil, nearest the mean of four" cannot be held with the rank rules.
- **Tilt bins** 16–18, 24–28, 38–42, 46–50 (were 16–20, 26–30, 36–40, 46–50): at the 16° gap a tilt of 19–20° leaves
  no set with no foil leaning against the container, and 29–37° is the zone above. Labels about 17°, 26°, 40°, 48°.
- Item model unchanged (base −2.2, steps 0.35 / 0.25 / 0.95; range −2.2 … 1.95). def.past { 1: −2.2 … 1.95 }.

### Numbers after (tests/node/level.test.mjs, 24,000 items from the drawings; bound 35 % + 2 SE at a level)
Worst rules: ends nearest a corner of the base or neck 33.9 % (worst level 35.3 %), turned furthest against the lean
33.6 % (34.8 %), least parallel to the container 33.6 % (34.8 %), page angle rank 2 33.4 % (34.5 %); longest, shortest,
most and least water, midpoints 25 % (ties); the task itself (the line nearest the true direction; plumb: the lowest
weight) 100 %, reported. 32,000-item run (/tmp/fprobes/lv_v2c.txt): every rule ≤ 34.5 % at every dimension level.

### Probe upgrade
version 2; def.past keeps version 1's range. tests/node/probe-upgrade.mjs plays a B1 relabelled as version 1 (rows
'level@1', pv 1) and a B2: version 2 counts as new (two easy items, the worked example, first items at 0.85), entries
keep their versions, rows by version {1: 8, 2: 8}, trend input [['level@1'], ['level@2']], version 1 centred on
def.past, the fit holds both as two probes; a practice mark made on version 1 stays, and the report apart reads
version 2's readings only. measure, trend, pooled, record4, practise, formats, engine, core tests pass unchanged.

## Word Links (PR-0, the control) version 2

### What was wrong (version 1; my battery, distinct seeds per level combination, 16,200 items)
The review's cues reproduce: per relation, letter pairs shared with C 70 % (young of), 58 % (place of work); the same first
letter as C 57 % (home of); C's last letter 71–73 % (home of); length nearest C 67–70 % (home of), 49 % (tool for). Causes:
derived names as C:key (duck:duckling, owl:owlet, eagle:eaglet, goose:gosling, pig:piglet, silk:silkworm, baker:bakery,
gardener:garden, ant:anthill, chef:kitchen), tiny pools of usable rare pairs drawn relation-first ("home of" had one,
eagle:eyrie, so it filled a sixth of its level: same first and last letter as C), and foils balanced on length rank and
likeness only (8 draws).

### What version 2 does
- **No letter-salient C:key** (salientPair): the key starts with C's first three letters, holds C or is held in it, shares
  letter pairs at Dice ≥ 0.4, or shares a letter pair, C's first letter or C's last letter that no other partner of C
  shares (whale:calf, eagle:eyrie, lion:den, snail:shell …). Such pairs may still be A:B.
- **C:key drawn uniformly over the tier's usable pairs** (not relation first).
- **"comes from" and "measure of" are no longer asked about** (their pairs stay as links): one usable pair left
  (wool:sheep), and four common ones (two "time") with the key the longest option on 54–59 % of items.
- **Foils balanced on 14 cues** (length, length near C and near B, letter pairs and letters shared with C and with A
  and B, start and end shared with C, C's and B's first and last letters, likeness): per item each cue draws a target
  place for the key (length: a rank 0–3; others top 1/4, bottom 1/4, neither 1/2), read through per-relation weights
  for the length cues and C's letters (TGT_W, calibrated: seven rounds of 120 items per combination, weight ×
  (goal/realized)^0.8); up to 40 foil sets drawn from the level's pools and the best kept; when the pair misses its
  primary targets, up to 6 pairs of the same relation tried (relation shares unchanged).
- **stemKey** = relation | C | key, so the Check's repeat guard (assess.freshItem) keeps a question from coming back
  inside a check and, at the same settings, across the player's last 60 rows.
- Worked example: seed 29, horse : foal :: cow : ? (calf; moo, chew, run). Same item model (range −2 … 2.3);
  def.past { 1: −2 … 2.3 }. Generation p95 4.2 ms (version 1 about 1 ms).

### Before and after (the review's cells; version 2 from 16,200 items, distinct seeds per level combination)
| Cue (where) | review, version 1 | version 2 |
|---|---|---|
| letter pairs shared with C, "young of" | 68.9 % | 20 % |
| letter pairs shared with C, "place of work" | 58.8 % | 32 % |
| letter pairs shared with C, "comes from" / "measure of" | 52.3 / 42.9 % | not asked |
| length nearest C, "home of" / "tool for" / "kind of" | 68.7 / 49.3 / 41 % | 24 / 28 / 29 % |
| length nearest B, "action of" / "tool for" | 45.0 / 41 % | 35 / 27 % |
| same first letter as C, "home of" / "young of" / "place of work" | 54.7 / 53.9 / 50.0 % | 21 / 27 / 27 % |
| same first letter as C, "comes from" | 47.9 % | not asked |
| C's last letter, "home of" (my battery) | 71–73 % | 35 % |
| level: length nearest C, functional tier | 40.9 % | 28.3 % |
| level: length nearest B, functional tier | 40.1 % | 29.2 % |
| level: same first letter as C, concrete tier | 38.5 % | 19.8 % |

### Numbers after (tests/node/wordlinks.test.mjs, 10,125 items; out of sample 10,800 and 16,200)
Every cue of the brief within 35 % (+ 2 SE) in every relation and at every dimension level, except one, pool-limited and
scoped: "the shortest" in "sound of" 40–43 % (cap 47 %; sounds are the shortest words in most of their sets: moo, baa,
caw). Worst others in the test run: C's last letter 38.2 % (home of, n ≈ 250, within 2 SE), the shortest 36.6 % (young
of), the longest 36.0 % (symbol of), length nearest B 35.6 % (action of). Per relation, final (16,200 items): letter
pairs shared with C ≤ 32 %, same first letter as C ≤ 27 %, C's last letter ≤ 35 %, length nearest C ≤ 29 %, nearest B
≤ 35 %.
Reported, not bounded (word class, not spelling or length): most vowels 57 % (symbol of: abstract nouns), most partners
in the table 55 % (kind of: category words), fewest partners 57 % (part of), fewest letters shared with C 49–54 % (part
of), and the word-role prior (how often a word was the key in a learned half) 81 % (version 1: 79 %).

### M5: pools and repeats
Distinct questions (C:key) per setting over 1,000 seeds: version 2 smallest 6 (concrete, both words less common, every
foil level; the spelling rule removes the derived and letter-sharing rare pairs), then 16–19, median 27, largest 46
(version 1: 17 smallest, median 32). Simulated players (3 per ability, the real engine and assess.freshItem; B1, B2, two
4-weekly checks, four blocks a week for 12 weeks): about 116 Word Links items each over 4–18 settings. A question met
before: 45 % of items at θ −1 … 1, 51 % at θ 2.5, 66 % at θ −2.5 (the easiest settings); most within 28 days; inside one
check 0–2 per 348 items (version 1: 42–66 %, inside one check 1–10). **Repeats are likely in both versions**: the
table (662 pairs; 135 usable as C:key in version 2, after 33 letter-salient pairs and the two dropped relations) is the
bound, not the foil choice. Against the pools: a player meets about 116 items in 12 weeks; the settings a player of
middle ability uses hold 16–46 questions each, the concrete both-less-common ones 6. Making repeats unlikely needs a
table several times larger (content work, a later version), or accepting that the control's familiarity includes some
memory of items (it then reads a little high, which makes the spatial gains judged against it conservative).

## Figures to reshoot (tools/shots.py, then tools/build-pdf.py)
- docs/shots/pr5-level.png ('level', 'pr5', seed 7, tilt:2,task:0,gap:1): now a round flask tilted 41°, half full, four
  water lines. guide.html (the PR-5 figure) alt text "Level: a tilted glass and four pictures of the water line" →
  "Level: a tilted round flask and four pictures of the water line".
- docs/shots/pr0-wordlinks.png ('wordlinks', 'pr0', seed 7, relation:1,words:0,foils:1): now "builder : build :: eagle : ?"
  (soar; chick, sow, bird). guide.html (the PR-0 figure) alt text "Word Links: needle is to sew as key is to what?" →
  "Word Links: builder is to build as eagle is to what?".

## Requests for the lead (filed in docs/dev/v1.3/requests.md)
- tests/node/run.mjs WEIGHTS: 'level.test.mjs': 14, 'wordlinks.test.mjs': 32 (were the 2 s default).
- The two figures above, their alt texts, and the PDF.
- guide.html, the 1.3 record note ("Since 1.3 the record is in format 5 …"): add "Level and Word Links ask new items in
  1.3: each new version is a probe of its own, as Cube Match's was in 1.2, so a record measured under 1.2 starts their
  familiarity curves again."
- guide.html, the rule-5 scoped exceptions paragraph: add "Word Links' 'sound of' items, where the shortest word is the
  answer about 4 times in 10 (sounds are short words: moo, baa, caw), capped at 47 %."
- The Level card or task text, if it names a glass: "a round flask, half full of water".
- DECISIONS and CHANGELOG lines below.

## Proposed DECISIONS lines
- (F-probes, RV-items-1.3 H1) Level version 2 for everyone: the water task draws a round flask, half full, and every
  option a diameter of its round body (one length and one amount of water), the plumb string 0.95 long; foils chosen so
  that no cheap rule finds the key more than 1 time in 3 (the floor set by the always-shown frame foil): the lean class
  (0, 1, 2 foils against the container) drawn uniformly, then one configuration type per class with the six spacing
  rules' credits adding to ≤ 1 across the three classes. Version 1's "longest line" 47 %, "most water" 49 %, second
  against the lean 46 %; version 2 every rule ≤ 34.5 % at every dimension level (32,000 items). Tilt bins 16–18,
  24–28, 38–42, 46–50: at the 16° gap 19–20° and 29–37° leave no balanced set. Same item model and range; def.past
  keeps version 1's range; versions never mix (DECISIONS 19 Nov).
- (F-probes, RV-items-1.3 H2) Word Links version 2 for everyone: no C:key pair whose spelling gives the key away
  (derived names, or a letter pair, first or last letter only the key shares with C); C:key drawn uniformly over the
  tier's usable pairs; foils balanced on 14 letter and length cues with per-relation calibrated targets; "comes from"
  and "measure of" no longer asked about (one usable pair; four common ones with long keys). Every cue the review named
  within chance + 10 per relation and per level except one scoped exception; def.past keeps version 1's range; versions
  never mix (DECISIONS 19 Nov).
- (F-probes) Scoped exception (rule 5): in "sound of" items "the shortest option" finds the key on 40–43 % (capped at 47 %
  in tests/node/wordlinks.test.mjs): sounds are the shortest words of most of their pools, and the calibrated targets
  already put the key shortest as seldom as the pools allow; every other relation and every level stay within 35 %.
- (F-probes, M5) Word Links' pools stay small (6 questions at the concrete, both-less-common settings; median 27): over 12
  weeks of checks about half of a player's Word Links items are a question met before (version 1 the same); the
  question-level stemKey keeps repeats out of a single check. A larger table is the remedy (not in 1.3); reported.
- (F-probes) Reported, not bounded: word-class cues of the table (vowels, partner counts, fewest letters shared with C
  in "part of") and the learned word-role prior (81 %): they need memory of the closed table or of its word classes,
  not a look at the item's spelling or length.

## CHANGELOG text (1.3.0)
- "Level (a Spatial Check task) is version 2: the water task shows a round flask, half full, and every picture's water
  line has the same length and leaves the same amount of water, so only its angle tells; the wrong lines are spread so
  that no rule of thumb about their order or spacing finds the right one more than one time in three. Earlier Level
  results stay as version 1 and are never mixed with version 2's."
- "Word Links (the Spatial Check's word control) is version 2: no question's answer can be found by its spelling (a
  word built from the third word, such as duckling for duck) or by its length, letters or first and last letters; two
  relations with too few usable pairs ('comes from', 'measure of') are no longer asked about. Earlier Word Links results
  stay as version 1 and are never mixed with version 2's."

## Last runs (2026-12-15)
- Browser: harness_level.py 83/0, harness_wordlinks.py 103/0.
- Node: `node tests/node/run.mjs level wordlinks assess measure trend pooled record4`: 937 checks, 0 failed (load 205, level 149, measure 163, pooled 29, record4 144, shortcut-levels 70 (matched by "level"; 528 s), trend 71, wordlinks 106; "assess" matches no file: assess.js is covered by measure and the upgrade checks).
