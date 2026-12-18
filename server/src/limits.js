/* Parallax Online: requests per player and UTC day (ONLINE.md: 30 result posts, 1 snapshot, 20 challenges,
   10 reports; one data donation; since the review round 40 settings changes and one nickname change after the first
   pick, me.js). A request over the limit still counts, so retrying does not help. */
import { LIMITS } from './config.js';
import { fail } from './http.js';
import { utcDay } from './validate.js';
import * as D from './db.js';

export function over(what, n) {
  if (!Object.prototype.hasOwnProperty.call(LIMITS, what)) throw new Error('unknown limit ' + what);
  return n > LIMITS[what];
}

export function limitMessage(what) {
  const words = { results: 'results posted', snapshot: 'profile updates', challenges: 'challenges made', reports: 'reports', donate: 'data donations',
    patch: 'settings changes', rename: 'nickname changes' };
  return 'That is the most ' + (words[what] || what) + ' for today (' + LIMITS[what] + '). Try again after midnight UTC.';
}

export async function spend(env, player, what, now = Date.now()) {
  const n = await D.bump(env.DB, player.id, utcDay(now), what);
  if (over(what, n)) fail(429, 'limit', limitMessage(what), { limit: LIMITS[what] });
  return n;
}
