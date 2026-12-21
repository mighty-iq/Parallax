# RV-guide-1.4: review of the 1.4 texts (guide, CHANGELOG, README, announcement, privacy notice)

Reviewed 2026-12-21 about 22:00 UTC by an independent reviewer, on branch `build` at 8af914b; `def.excludes` read on
`rk-v2-wip` at 384b862. Texts: docs/guide/guide.html, CHANGELOG.md (1.4.0), README.md, docs/dev/DISCORD-v1.4.md,
docs/privacy.md. Line numbers are of those files at that commit. Result: 2 high, 8 medium, 13 low.

## High

**H1. guide.html l. 83, What's new: "Sign in with Discord (it asks for nothing but your account number, which Parallax
turns into a keyed code and never keeps)".**
The app asks for the `identify` scope (server/src/auth.js l. 82), which gives the account number together with the
username, display name and avatar (Discord's OAuth2 documentation, docs.discord.com/developers/topics/oauth2), and
Discord's consent screen says so. Parallax reads only the number (auth.js, `discordId`, last lines). A player would see
the guide contradicted at the consent screen. Corrected: "Sign in with Discord (Parallax reads only your account number,
turns it into a scrambled code and drops the number)".
Same point, milder, in docs/privacy.md l. 13: "Discord then tells Parallax your Discord account number" → "Discord's
answer also holds your username and picture; Parallax reads only the account number". The in-app copy
(js/ui/online.js, `PRIVACY`) needs the same words.

**H2. guide.html ll. 2145–2165, "Shortcuts kept near chance" and its continuation: Rotate's exceptions are missing.**
The pages say each solver stays within 10 points of chance level by level, list the scoped exceptions, and say "leading
and fluency items keep off the few cells where an exception is allowed" (l. 2151). Rotate version 2 has the largest
exceptions in the app and is not listed: same-or-mirror at 20° and 40° (caps up to the reading plus 5 points; readings up
to 73 % on cubes and 85 % on branched blocks against a chance of 50 %; tests/node/rotate.test.mjs about l. 331,
rotate-kinds.test.mjs ll. 465–472; DECISIONS 18 Dec), and the pick forms at 40° about the picture axis (at most 33 %
against 16.7 %; DECISIONS 21 Dec). The "keep off" clause is also untrue for them: Rotate has no entry in `SCOPED`
(js/engine/dims.js ll. 98–112, the same on rk-v2-wip).
Add to the list: "Rotate's same-or-mirror items at 20° and 40°, where a turned copy almost covers the reference (a
picture-matching shortcut is right up to 73 % of the time on cubes and 85 % on branched blocks, against a chance of
50 %), and its pick items at 40° about the line of sight (30 % against 17 %, capped at 33 %);"
and either add the cells to `SCOPED` (code, for the lead) or write "except Rotate's" in the "keep off" clause.

## Medium

**M1. A public profile also shows recent Daily results, and three texts leave that out.**
guide.html l. 91 and l. 1960, CHANGELOG.md l. 25. server/src/social.js `player()` returns the last 14 Daily results and
the best Climb for a public profile; docs/privacy.md says so. guide l. 1960 corrected: "it then adds your recent Daily
results, your best Climb and, sent once a day, your levels by ability with their ranges, achievements, Atlas tiles,
weeks at your goal and Daily days." CHANGELOG: add "your recent Daily results". The Settings hint in js/ui/online.js
(Public profile) omits them too.

**M2. CHANGELOG.md l. 28: "Playing and posting need a sign-in."** Playing does not: a signed-out visitor gets "Play
without posting" (js/ui/boards.js, `challengeScreen`). Corrected: "Anyone can play them; posting needs a sign-in."
guide.html l. 1961 "Anyone signed in can play it and post." → "Anyone can play it; signed in, you can post."

**M3. guide.html l. 1936: "Parallax invites you once on Today and on Daily and Climb results".** Only the Today card is
once. A signed-out player is invited on every Daily and Climb result until "Don't ask again" (js/ui/online.js
`fillResult`, `invite`). Corrected: "Parallax invites you once on Today, and on Daily and Climb results,"
→ "Parallax invites you once on Today and then on each Daily and Climb result,".

**M4. guide.html l. 1572: "Holding success near a target keeps items at your edge at every level, (Wilson et al.,
2019)."** Wilson et al. derived, in theory and for two-choice learning machines, that about 85 % right learns fastest
(the guide's own l. 1367 says so; docs/research/v1.4/R-items.md l. 198). It showed nothing about items at the edge "at
every level". Corrected: "In theory, for two-choice tasks, learning is fastest when success stays near a target
(Wilson et al., 2019)."

**M5. guide.html l. 174, on the "Also in 1.3" page: "an Enlarge button shows one option large beside the reference
wherever every option is a picture…".** That button is new in 1.4 (CHANGELOG 1.4.0). 1.3 had it on Openings only.
Restore "Openings has an Enlarge button" there, and name the new button on the 1.4 page.

**M6. guide.html ll. 79–115: What's new never says that Spin's "pick two" is gone.** The lead says 1.4 "changes what
Rotate and Spin deal", and no panel says what changed in Spin (nor that Rotate has lost "pick two" on some turns, nor
that a Rotate code made before 1.4 is refused). Add to the "Rotate, version 2" panel: "Spin no longer deals pick two,
nor does Rotate on some turns. Older Rotate codes are refused."

**M7. CHANGELOG.md, two elite lines that are wrong or contradict each other.**
l. 41 "switched on from the exercise page beside Your Train mix": the switch moved under Your level (l. 77 says so;
DECISIONS 18 Dec, fix round 2). Corrected: "switched on under Your level on the exercise page".
l. 79 "Elite Spin deals five-option picks only (levels 1 and 2 are same or mirror; …)": reads as a contradiction.
Corrected: "Elite Spin's only picks are among five: levels 1 and 2 are same or mirror, and the top is still 129."

**M8. docs/privacy.md ll. 3–4 still carries the drafting note** ("Draft for Parallax 1.4… The lead edits the wording
before release"). The guide points players to this file as the full notice. Delete the paragraph.

## Low

- **L1.** guide.html ll. 2408, 2425 and README.md l. 97: "four" shards; CI runs six (.github/workflows/tests.yml).
- **L2.** README.md l. 61: "the opt-in online ones below": that section is above. → "above".
- **L3.** DISCORD-v1.4.md l. 8: "up to three right answers among five" also covers Form, which has four options. →
  "and in Rotate and Spin up to three right answers among five".
- **L4.** DISCORD-v1.4.md l. 18: "on tasks you never train" (a check task can be practised since 1.3) → "on tasks kept
  out of training". The post has no Discord invite link (rule 1 asks share texts for it; 1.3's had none either, and it
  is posted inside the server).
- **L5.** CHANGELOG.md l. 63: "two new fields": there are three (`onlineAsk`, js/ui/online.js ll. 62–63).
- **L6.** guide.html l. 1574 and CHANGELOG.md l. 45, "Never elite": Threshold and Free play's fixed settings never deal
  elite either (js/engine/elite.js, `ordinary`). Add "Threshold".
- **L7.** guide.html l. 557: "Each figure is cubes in four straight arms": untrue for the kinds and for elite 16 cubes
  (five arms allowed). → "Each cube figure has four straight arms (elite can add a fifth)."
- **L8.** guide.html l. 464: Rotate's formats → "same or mirror; pick the two that match; cubes, tubes, branched blocks
  or balls".
- **L9.** guide.html l. 553: the picture's alt text says "towards option 3"; caption and picture show option 4.
- **L10.** guide.html ll. 621–632: the figure-kinds page (p. 18) comes after the Spin and Fold page, away from Rotate
  (p. 16). Move it directly after page 16. The contents line for 1.4 (l. 43) could add "new Rotate figures".
- **L11.** guide.html l. 1988: "The full notice … is also shown in the app": the app shows a shorter version. → "a
  shorter version is shown in the app".
- **L12.** docs/privacy.md l. 8 and guide l. 1963, "only reads the public boards": signed out, the app also reads a
  profile or a challenge page you open. → "only reads public pages (boards, profiles, challenges)".
- **L13.** Online figures (p. 61): heading and first lines of both pictures touch the frame's left edge. A few pixels of
  padding in tools/shots.py would fix it.

## Plain words (guide's 1.4 pages, CHANGELOG, announcement)

| Where | Hard to follow | Rewrite (same length or shorter) |
|---|---|---|
| guide ll. 103, 1585 | double-oblique turns | doubly tilted turns |
| guide l. 625 | bent along the cube figure's skeleton | bent into a cube figure's shape |
| guide l. 627 | the larger ones meet at the tetrahedral angle (reads as "larger balls") | with 7 or 8, sticks meet at about 109° |
| guide l. 1565 | the engine can no longer hold the success target | items can no longer get hard enough |
| guide l. 1571 | no re-basing, nothing added to the Daily or the Climb | no level moves; Daily and Climb as before |
| guide l. 1571 | (both summary and exercise page count them) | (the app shows the count) |
| guide l. 1583 | the setting it adds (step up, in logits) | what it adds (and how much harder) |
| guide l. 1587 | non-convex prisms | notched prisms |
| guide l. 1591 | passes its own validator and the shortcut solvers on 10,000 items | is machine-checked on 10,000 items for one answer and no easy trick |
| guide l. 1591 | Occlusion, bare drawings | Hidden parts, bare drawings |
| guide l. 1988 | a Worker and its D1 database | a small server and database |
| CHANGELOG l. 42 | no re-basing | no level moves |
| CHANGELOG ll. 59–62 | trial rows of elite items use settings codes past the ordinary ones … Each exercise's rows past 100 are their own series only in this way: elite needs no version change. | The Log and the CSV name each elite item's settings; the community export says how to decode them. Old rows, levels and the Atlas are unchanged. |
| CHANGELOG ll. 75–76 | at the lowest foil level the odd-sized solid no longer always carries the right solid's marking, so marking alone no longer finds the key | on the easiest items, the wrong-sized solid no longer always copies the right one's marks, so marks alone don't give it away |
| CHANGELOG l. 77 | Elite after the first fresh players | More on elite |
| CHANGELOG ll. 83–84 | a logged exception | a known limit |
| CHANGELOG l. 86 | whose two cues read above the shortcut bound | where two easy tricks worked too often |
| Post l. 14 | keeps a keyed code | keeps a scrambled ID |
| Post l. 18 | solver-checked | machine-checked |

## Checked and found right

- **Elite** (js/engine/elite.js ll. 63–66; rotate/spin/form gen.js ladders): join at level 95; offer at 95 with low end
  90; Not now 28 days; ordinary share 0.3 of target items; ten rated elite answers before "100 + n"; every step's logits
  and settings in the guide's table; top levels 140, 129, 148 (engine run recorded in STATE and DECISIONS); Reach 0 to
  1,800 with a best past 100 counted as 100; ability rows in Progress stay 1 to 100 (they use the ordinary overview).
- **Rotate and Spin:** kinds, cube and ball counts, 60 rated answers and settled level, one in four (guide and README say
  "target items"; easier and stretch items are included, as the CHANGELOG says); the never-dealt cells match
  `excluded()` and Spin's `excludes` on rk-v2-wip; the kinds never enter the Daily, Climb, Path or Check.
- **Online** (server/src, js/ui/online.js): Daily 36 points and first attempt; Climb height then misses; top three and
  two either side; shared ranks; most improved (two weeks against two, three each); goal 10 % up, floors 300 and 50;
  challenges 4 to 20 items for 14 days, removed about a month later; 180-day sessions; 24 months; limits 30, 1, 20, 10;
  donation weekly, 512 KB from the app; token revoked; request logging off; hourly verify job; signed out with "Don't
  ask again" makes no result-screen request.
- **References added in 1.4** (Bai 2021, Caissie 2009, Landers 2017, Pani 1995, Patall 2008, Provost 2013; Sailer &
  Homner and Wilson cited anew): the pages for Pani, Provost, Patall, Bai and the Augsburg copy of Sailer & Homner were
  read and agree with their sentences; Landers' journal and difficult-goal finding agree (its abstract says goal
  commitment "behaved" as with goals, which the guide's wording stretches a little). Caissie's DOI resolves; the page
  read does not define the end-arm comparison, which rests on the project's full-text note. Only Wilson's use is wrong
  (M4).
- **Wording rules:** no promised outcome; IQ and test scores only in negations; the ADA line stands beside the DAT on the
  1.4 pages that name it and in the announcement; no commercial trainer; nothing new about the Chimera community.
- **Privacy of the texts:** nothing about the owner, no private link, no community member's name (the board pictures use
  invented nicknames).
- **Layout:** the 1.4 pages rendered in print media: nothing cut off or overlapping, pictures readable, page references
  (3 → 59, 60, 46, 18) right. Announcement length 1,944 characters.

## Left for the release step (not findings)

The guide's cover, running head and contents still say 1.3.0; the Daily's epoch 4 has `from: null`, so "the Daily
starts a new edition" is true only once that date is set; the CHANGELOG date.

## Not checked

The PDF (not built); the rest of the 80 sheets for layout; the live server (not deployed); shortcut readings and elite
top levels were taken from tests and decision lines, not rerun; DOI links of Landers, Sailer & Homner and Wilson not
opened; Bai 2021's journal details; docs/privacy.md's sentences on Discord's authorised-apps list and on D1's cached
copies against a real service.
