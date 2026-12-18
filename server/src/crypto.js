/* Parallax Online: hashing, HMAC and random values (WebCrypto only: the Worker and Node 22 share it).
   No secret is ever logged or returned. */

const enc = new TextEncoder();
const HEX = '0123456789abcdef';
// Crockford-style base 32 in lower case (no i, l, o, u): ids that read clearly in links.
const B32 = '0123456789abcdefghjkmnpqrstvwxyz';
export const ID_RE = /^[0-9a-hjkmnp-tv-z]{12}$/;
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
// The app's sign-in nonce (32 random bytes as 64 lower-case hex) and its SHA-256 (64 lower-case hex): RV-online-1.4 H1.
export const HEX64_RE = /^[0-9a-f]{64}$/;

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

// HMAC-SHA256(key, message). The key is the secret's text (ID_HASH_KEY), used as bytes.
async function hmacBytes(key, message) {
  if (typeof key !== 'string' || key.length < 16) throw new Error('the HMAC key is missing or too short');
  const c = webcrypto();
  const k = await c.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await c.subtle.sign('HMAC', k, enc.encode(String(message))));
}
export async function hmacHex(key, message) { return hex(await hmacBytes(key, message)); }
export async function hmacB64(key, message) { return base64url(await hmacBytes(key, message)); }

// Text as base64url and back (the return path inside a signed OAuth state).
export function textToB64(text) { return base64url(enc.encode(String(text))); }
export function b64ToText(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url');
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: true }).decode(b);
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
