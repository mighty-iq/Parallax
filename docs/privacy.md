# Parallax Online: privacy notice

*Draft for Parallax 1.4, written from what the server stores (server/migrations/0001_init.sql). The lead edits the
wording before release; this is a plain-words notice, not legal advice.*

Parallax works offline, and everything you train stays on your device. Parallax Online is an extra you can switch on:
sign in with Discord to see how you rank on the Daily and the weekly Climb, show a profile, and challenge friends.
If you never sign in, Parallax sends nothing about you: it only reads the public boards, to show where a result would
rank and when you open them (Don't ask again on an invitation stops even that on result screens).

## What signing in shares

You sign in with Discord, asking only for Discord's `identify` permission. Discord then tells Parallax your Discord
account number. Parallax turns that number into a keyed code (an HMAC-SHA256 with a secret only the server holds) and
keeps the code, never the number. The code lets the server recognise you next time; without the secret it cannot be
turned back into your Discord account.

Parallax does not keep your Discord name, avatar or email (it never asks Discord for your email), and it keeps no
Discord token: the one Discord gives at sign-in is used once, to read your account number, and then dropped.

## What the server stores

| What | Why | How long |
| --- | --- | --- |
| A random player id, the keyed code above, the nickname you pick, your switches (public profile, post my results, share my training data), when your account was made and when you last used it signed in | To know it is you, and to show your nickname | Until you delete your account, or 24 months without signed-in use |
| A scrambled form (SHA-256) of each sign-in token, with its expiry | To keep you signed in (180 days, renewed while you use it) | Until it expires or you sign out |
| The Daily, Climb and challenge results you post: the score, your answer to each item, the app version and when you posted it | For the boards, and to re-score each result automatically with the app's own engine | Until you delete your account; challenges and their results about a month after they close |
| Stat snapshots: levels by ability with their ranges, achievements, Atlas tiles, weeks at your goal, Daily days, your best Climb (at most one a day) | To show your public profile and the most-improved board | Only while your profile is public: switching it off deletes them |
| Challenges you make (the challenge code's fields) and reports you send (what you reported and your reason) | To run challenges and moderation | A month after a challenge closes; reports until you delete your account |
| A data donation (the community export), if you switch on "Share my training data" | To refit the difficulty of exercises from many players' answers | The latest one only; switching it off deletes it |
| A count of your requests today | To keep the daily limits (30 results, 1 snapshot, 20 challenges, 10 reports) | Two days |

Never stored: your IP address, your browser or device, your language, your time zone, your Discord profile. Request
logging on the server is switched off. A data donation has its device details and nickname taken out before it is
kept. Spatial Check results never go online: not on boards, not on profiles.

## Who sees what

- **Boards** show your nickname, your score and your rank on the Daily and the weekly Climb, with the top three and the
  players just above and below you. Equal scores share a rank; speed is never ranked.
- **Your profile** shows only your nickname until you switch the public profile on; then it also shows your latest
  snapshot, your recent Daily results and your best Climb.
- **Challenges** show the nicknames and scores of everyone who played them.
- An **admin** sees reports and can hide a nickname or a result from everyone. Nobody becomes an admin through the app.
- What people see **signed out** on the boards and the community goal is a copy up to a minute old, so a change (a new
  result, a hide, a deleted account) can take a minute to show there. Nothing about the viewer is kept.

## Your choices

- **Post my results** off: your results leave every board at once, and nothing new is posted.
- **Public profile** off: your snapshots are deleted and your profile shows your nickname only.
- **Export my data**: one file with everything the server stores about you.
- **Delete my online account**: everything above is deleted at once and cannot be brought back. Results other players
  posted on a challenge you made stay theirs; the challenge itself goes.
- **Sign out** ends the session on that device.

Accounts not used signed in for 24 months are deleted automatically, with everything in them.

## Fair play

Every posted Daily, Climb and challenge result is re-scored automatically with the app's own engine. A result whose
score does not match its answers is flagged and leaves the boards; its owner sees that it was flagged. Players can
report a nickname or a result; an admin decides whether to hide it.

## Where it runs

Parallax Online runs on Cloudflare (Workers and the D1 database). Cloudflare handles the network traffic of the server
under its own privacy policy. Sign-in goes through Discord under Discord's own policy, and Discord's own minimum age
applies: you need to be old enough to have a Discord account.

## Contact

Questions and requests: the issues page of the Parallax repository on GitHub,
https://github.com/mighty-iq/Parallax/issues. Please do not post personal details there: an issue is public.

## Changes

If this notice changes, the app's next version says so in its "What's new" notes.

---
Parallax was built by the Chimera community on Discord: https://discord.gg/chmr. This text is under CC BY-SA 4.0.
