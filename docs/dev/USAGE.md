# Subagents: jobs, models, effort, tokens, results

One line per finished subagent, from 1.4.2 on (the owner's rule of 22 December 2026: these numbers are lost when a chat is
summarised, and the table of models and effort is adjusted from them). "Missed by the other" counts the problems that the
second reviewer of the same version did not find. Tokens as the tool reports them at the end; the lead (Opus) built 1.4.2 alone.

| Date (UTC) | Version | Job | Model, effort | Tokens | Problems (serious) | Missed by the other | Notes |
|---|---|---|---|---|---|---|---|
| 2026-12-26 | 1.4.2 | Review of texts and claims (guide, README, changelog, post, app texts) at 1a6200f | Fable, max | 501k | 18 (5) | one reviewer | T3 changed the design: Hard mode did little near level 100 |
| 2026-12-26 | 1.4.2 | Engine review A at 7c3585a (independent of B) | Opus, max | 638k | 15 (2) | (when B is in) | fixes tried on a private copy; a fuzz of 6,990 sessions without an invalid item |
