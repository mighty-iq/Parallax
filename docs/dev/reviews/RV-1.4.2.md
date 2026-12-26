# RV-1.4.2: the reviews of Hard mode, the faster climb and elite that shows up (26 December 2026)

Five reviewers and a fresh player, none of whom built the version; each reviewer proved findings by running the code or the app and kept its scripts and notes
outside the repository. What a reviewer calls serious reaches a player as a wrong key, a dead end, lost progress, or a level, best or
result that is clearly wrong. DECISIONS.md, 26 December 00:40, 01:55, 02:40 and 03:14 UTC, has the reasons; USAGE.md the tokens.

## The engine, twice, on one frozen commit (7c3585a), apart: A on Opus, B on Fable
| Finding | A | B | What was done |
|---|---|---|---|
| A lucky block during the big steps set personal bests, grades and Reach far above the player, for good (best more than 20 levels too high after 12 sessions at level 45: 4 % in 1.4.1, 24 %) | A1, serious | B1, serious | In an exercise's first 50 answers, while the rating is wider than σ = 0.5, a block counts with the mean level of its own items if that is lower (`config.best`): 9 % after 24 sessions against 5 % in 1.4.1 and 23 % without the rule; test in hard.test |
| Hard mode lowered Speed's level by 11 to 14 for the same skill | S1, serious | B7 | Speed and Train's timed items keep Normal's target in every style; test |
| Play elite now dealt no elite items once a figure kind was switched off in Your Train mix | E4 | B4 | The forms hook looks through the elite pool; test |
| The elite slot could take the DAT-style focus's only format | E5 | B3 | That slot is protected; test |
| A level reads some levels higher or lower by style where a player's curve is flatter or steeper than the model's | B1 | B8 | Worded: "measured the same way in every style"; refit from pooled exports (backlog 20) |
| Pin, DAT-style focus and elite on two exercises filled every session | E2 | | With one slot free, never two sessions running; test |
| Form's page promised sessions that never come without the DAT-style focus | E3 | | The page and the offer say when it comes |
| Rotate's figure kinds and the plateau card still read Normal's gate in Hard | E1, P1 | | Both read the style's gate; tests |
| "Aim higher" made Normal's stretch items harder than in 1.4.1 | P2 | | Stretch items keep the style's gap; test |
| A switch to Hard during a plateau change could read as the change's effect | V1 | | Such a change ends "unclear", without a comparison; test |
| The second session of an exercise called ordinary drops clear | C1 | | The noise word uses the wider of the two ranges at the start |
| Relaxed players on target were told that the session was too easy | H1 | | Offered in Normal only, 0.15 above its target |
| Play elite now started another exercise in a Lab phase that leaves this one out; a joined session kept the first part's style | L1, M1 | | A reason in place of the button; the longer part's style |
| A new exercise starts too high for a player strong on the others and weak on it (two or three items far too hard) | | B2 | Accepted: the start saves strong players about ten light items an exercise |
| Play elite now from level 60 is too early in Form | | B5 | From where the easiest elite item is 0.30 above guessing: 60 in Rotate and Spin, 70 in Form |
| Stages of mixing earned in Hard stayed after the way back to Normal | | B6 | Hard reads at least stage 3 and raises the stored one by one; tests |

B also proved that settled players in Normal and Relaxed are dealt exactly what 1.4.1 dealt (240 cases, 29,439 items; only Threshold's
"track" in Relaxed differs, on purpose). A ran 6,990 random sessions without an invalid item.

## Texts and claims (1a6200f, Fable): 18 findings, 5 serious
The ones that changed the version: near level 100 Hard mode hardly changed anything (85 to 84 % right at level 97), so timed items
join there and a session names its own aim (T3); a Relaxed player on target was told that sessions are too easy (T1); the offer
and the post promised elite items in every second session where only the exercise comes (T4, T14); "after about four answers" was
a first touch (T2). The others were wording, numbers, pictures and lists. All fixed.

## Play-through (1a6200f, Fable): 12 findings, 2 serious
Phones at 360 and 390 px, a landscape phone, a desktop, keyboard only, the screen reader's view, both themes, backups, and the
update from 1.4.1 through the service worker (no level changed). Serious: "your level now goes past 100" at level 63 (P1), and Hard
mode near the top (P2, as T3). The ten small ones are fixed (fix rounds 1 and 2).

## Check of the fixes (2d869bb, Fable): 1 serious, 2 low
K1, serious: "bests wait while the rating is wider than 0.5" also held for settled players, above all in Relaxed (82 % of the blocks
that reached the mark counted low, by 20.6 levels on average). Fixed in fix round 3: the rule ends with an exercise's first 50
answers; the fixture of 1.4.1's deals has four more cases, which fail without the limit. K2 and K3, low: in the backlog (item 20).
Found right: settled players in Normal in 40 more cases and 60 sessions; the timed items near the top; Speed and Threshold; Play
elite now; the elite slot in 11 settings.

## Fresh players (2d869bb and 2f91156, Haiku, screenshots only)
A newcomer's first session, the way to Hard mode, and elite levels as a strong returner. They found: grade 3 under level 54 (fix
round 3), a baseline card between Play elite now and the first item, "misses are part of the plan" after 6 of 6 right on new
exercises, "before training changes it" on a baseline offered after training. All fixed; three older points are in the backlog.
