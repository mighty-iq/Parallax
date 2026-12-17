/* Parallax Online: constants (docs/dev/v1.4/ONLINE.md). Pure: no I/O, no globals.
   Code under the MIT licence (LICENSE); built by the Chimera community. */

export const VERSION = '1.4.0';

// The app's public address (GitHub Pages). A Worker variable APP_URL may override it (local tests).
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
  state: 10 * MINUTE,       // an OAuth state, from the start to Discord's callback
  code: 2 * MINUTE,         // a one-time login code, from the callback to the app's exchange
  session: 180 * DAY,       // a session token, rolling: every signed-in day moves it on
  sessionRoll: DAY,         // the expiry moves at most once a day per session (one write)
  seenRoll: DAY,            // a player's last activity is written at most once a day
  challenge: 14 * DAY,      // an online challenge stays open this long
  inactive: 730 * DAY,      // accounts without signed-in activity for 24 months are deleted (verify job)
  improvedCache: 60 * MINUTE, // the most-improved board is computed at most once an hour
};

// Requests a player may make per UTC day (ONLINE.md "Limits per player and day").
export const LIMITS = { results: 30, snapshot: 1, challenges: 20, reports: 10, donate: 1 };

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

// Boards: the top and the player's neighbourhood (G1 "Leaderboards and social comparison").
export const BOARD = { top: 3, above: 2, below: 2, improvedTop: 10, improvedWindowDays: 28, improvedMinGapDays: 7 };

// Abilities a profile snapshot may show: the training abilities of the Progress screen. VB (the verbal
// control) and every Spatial Check number stay off profiles (CLAUDE.md rule 10).
export const ABILITIES = ['Vz', 'SR', 'CS', 'CF', 'MV', 'SS', 'PI', 'LE', 'IL', 'PN', 'IM', 'AT', 'WM', 'PT', 'NAV', 'MA'];
