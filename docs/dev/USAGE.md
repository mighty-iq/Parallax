# Subagents: jobs, models, effort, tokens, results

One line per finished subagent, from 1.4.2 on (the owner's rule of 22 December 2026: these numbers are lost when a chat is
summarised, and the table of models and effort is adjusted from them). "Missed by the other" counts the problems that the
second reviewer of the same version did not find. Tokens as the tool reports them at the end; the lead (Opus) built 1.4.2 alone.

| Date (UTC) | Version | Job | Model, effort | Tokens | Problems (serious) | Missed by the other | Notes |
|---|---|---|---|---|---|---|---|
| 2026-12-26 | 1.4.2 | Review of texts and claims (guide, README, changelog, post, app texts) at 1a6200f | Fable, max | 501k | 18 (5) | one reviewer | T3 changed the design: Hard mode did little near level 100 |
| 2026-12-26 | 1.4.2 | Engine review A at 7c3585a (independent of B) | Opus, max | 638k | 15 (2) | 10 | fixes tried on a private copy; a fuzz of 6,990 sessions without an invalid item |
| 2026-12-26 | 1.4.2 | Engine review B at 7c3585a (independent of A) | Fable, max | not reported (ended by a restart after 2 h) | 8 (1) | 3 | shared with A: the inflated bests (both call it serious), Speed in Hard, elite items with a figure kind off, the DAT-style slot, slopes unlike the model's; its own: the head start, Form's floor, the stored stages; it proved settled players unchanged in 240 cases |
| 2026-12-26 | 1.4.2 | Play-through at 1a6200f (phones, desktop, keyboard, update from 1.4.1) | Fable, max | not reported (ended by a restart after 1 h 50) | 12 (2) | one reviewer | both serious ones were known by then from the texts review; seven small ones made fix round 2 |
| 2026-12-26 | 1.4.2 | Check of the fixes at 2d869bb | Fable, max | 323k | 3 (1) | one reviewer | the serious one came from a fix (bests held back for settled players); cut off once, resumed |
| 2026-12-26 | 1.4.2 | Fresh player at 2d869bb, first session and Hard mode switch only | Haiku, its default | 294k | 1 (0) | one player | cut off by a restart before the elite part; found grade 3 under level 54 |
| 2026-12-26 | 1.4.2 | Fresh player at 2f91156, elite levels, then a first session and Hard mode | Haiku, its default | 243k | 3 (0) | one player | all three fixed: a baseline before Play elite now, two lines that contradicted what was seen |
