/* Parallax Online: constants (docs/dev/v1.4/ONLINE.md). Pure: no I/O, no globals.
   Code under the MIT licence (LICENSE); built by the Chimera community. */

export const VERSION = '1.4.0';

// The app's public address (GitHub Pages). Sign-ins return only to paths under APP_URL's path on APP_ORIGIN
// (RV-online-1.4 L1); a Worker variable APP_URL replaces it only when DEV=1 (local tests).
export const APP_ORIGIN = 'https://mighty-iq.github.io';
export const APP_URL = 'https://mighty-iq.github.io/Parallax/';

// Discord's public endpoints (OAuth2, scope identify). A Worker variable DISCORD_API_BASE and
// DISCORD_AUTHORIZE_URL replace them only when DEV=1 (the local mock in tests/online/).
export const DISCORD = {
  authorize: 'https://discord.com/oauth2/authorize',
  api: 'https://discord.com/api/v10',
};

export const MINUTE = 60 * 1000;
export const DAY = 24 * 60 * MINUTE;

export const TTL = {
  state: 10 * MINUTE,       // an OAuth state, from the start to Discord's callback (signed, never stored)
  code: 2 * MINUTE,         // a one-time login code, from the callback to the app's exchange
  session: 180 * DAY,       // a session token, rolling: every signed-in day moves it on
  sessionRoll: DAY,         // the expiry moves at most once a day per session (one write)
  seenRoll: DAY,            // a player's last activity is written at most once a day
  challenge: 14 * DAY,      // an online challenge stays open this long
  inactive: 730 * DAY,      // accounts without signed-in activity for 24 months are deleted (verify job)
  board: 60 * 1000,         // a board's public part (total, histogram, top 3) is kept in D1 this long (dropped on change)
  improvedStale: 12 * 60 * MINUTE, // most improved: the verify job computes it each run; the Worker only when that copy is older
};

// Requests a player may make per UTC day (ONLINE.md "Limits per player and day"; RV-online-1.4 M1: PATCH /me too,
// and a nickname change at most once a day after the first pick).
export const LIMITS = { results: 30, snapshot: 1, challenges: 20, reports: 10, donate: 1, patch: 40, rename: 1 };

// Request bodies (bytes).
export const BODY = { max: 64 * 1024, donate: 1024 * 1024 };

// The Daily and the Climb as the app deals them (js/engine/daily.js, climb.js, game.js config).
export const GAME = {
  dailyItems: 8,            // config.daily.items
  dailyMax: 36,             // config.daily2.max (1 + 2 + … + 8)
  climbRungs: 20,           // config.game.climb.rungs
  climbSpare: 1,            // config.game.climb.spare (the second miss ends a run)
  climbAttempts: ['A', 'B', 'C'],
  challengeMin: 4,          // share.js challenge codes: 4 to 20 items
  challengeMax: 20,
  metresPerRung: 1,         // the community goal counts a cleared rung as one metre climbed
};

// Boards: the top and the player's neighbourhood (G1 "Leaderboards and social comparison"). Most improved (ONLINE.md
// "Changes" 18 Dec; RV-online-1.4 M4): verified Daily results only, the mean points per Daily of the last two weeks
// against the two weeks before, with at least improvedMinPlays checked Dailies in each half.
export const BOARD = { top: 3, above: 2, below: 2, improvedTop: 10, improvedWeeks: 4, improvedMinPlays: 3 };
export const IMPROVED_RULE = 'daily-points-2w';

// Abilities a profile snapshot may show: the training abilities of the Progress screen. VB (the verbal
// control) and every Spatial Check number stay off profiles (CLAUDE.md rule 10).
export const ABILITIES = ['Vz', 'SR', 'CS', 'CF', 'MV', 'SS', 'PI', 'LE', 'IL', 'PN', 'IM', 'AT', 'WM', 'PT', 'NAV', 'MA'];

// What a profile snapshot can hold at most when the Worker's BOUNDS variable is missing (tools/deploy-server.mjs writes
// BOUNDS from the app's engine: each ability's top level, elite levels included, the Atlas's cells, the achievement ids).
// dailyFrom: Daily #1 (js/engine/daily.js config.daily.epoch); goalFrom: the Monday of its week, the first week a weekly
// goal can count.
export const BOUNDS_FALLBACK = { level: 200, atlas: 100000, dailyFrom: '2026-11-01', goalFrom: '2026-10-26' };

// The message whose HMAC with ID_HASH_KEY is kept in D1 (meta 'key-check') as the key's fingerprint (RV-online-1.4 H2):
// a Worker whose key no longer matches it fails /v1/health and refuses sign-ins.
export const KEY_CHECK = 'parallax:key-check';
