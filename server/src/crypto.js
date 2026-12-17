/* Parallax Online: hashing, HMAC and random values (WebCrypto only: the Worker and Node 22 share it).
   No secret is ever logged or returned. */

const enc = new TextEncoder();
const HEX = '0123456789abcdef';
// Crockford-style base 32 in lower case (no i, l, o, u): ids that read clearly in links.
const B32 = '0123456789abcdefghjkmnpqrstvwxyz';
export const ID_RE = /^[0-9a-hjkmnp-tv-z]{12}$/;
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

function webcrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle || typeof c.getRandomValues !== 'function') throw new Error('WebCrypto is not available');
  return c;
}

export function hex(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += HEX[b[i] >> 4] + HEX[b[i] & 15];
  return s;
}

export function base64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomBytes(n) {
  const a = new Uint8Array(n);
  webcrypto().getRandomValues(a);
  return a;
}

// 32 random bytes as base64url (43 characters): session tokens, login codes, OAuth states.
export function randomToken() { return base64url(randomBytes(32)); }

// 12 characters of base 32 (60 random bits): public ids of players, results, challenges and reports.
export function randomId() {
  const b = randomBytes(12);
  let s = '';
  for (let i = 0; i < 12; i++) s += B32[b[i] & 31];
  return s;
}

export async function sha256Hex(text) {
  const d = await webcrypto().subtle.digest('SHA-256', enc.encode(String(text)));
  return hex(d);
}

// HMAC-SHA256(key, message) as hex. The key is the secret's text (ID_HASH_KEY), used as bytes.
export async function hmacHex(key, message) {
  if (typeof key !== 'string' || key.length < 16) throw new Error('the HMAC key is missing or too short');
  const c = webcrypto();
  const k = await c.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await c.subtle.sign('HMAC', k, enc.encode(String(message)));
  return hex(s);
}

// Equal strings in time that does not depend on where they differ (lengths are not secret here).
export function safeEqual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// The stored form of a Discord account: never the raw id (ONLINE.md "Privacy").
export function uidOf(key, discordId) { return hmacHex(key, 'discord:' + String(discordId)); }
// A dev login (DEV_LOGIN=1 only) gets its own namespace, so it can never collide with a Discord account.
export function devUidOf(key, name) { return hmacHex(key, 'dev:' + String(name)); }
