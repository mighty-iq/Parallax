/* Parallax Online (1.4 part A): hashing and random values (server/src/crypto.js, WebCrypto only). Known test
   vectors (FIPS 180-2 for SHA-256, RFC 4231 test case 2 for HMAC-SHA256), the uid namespaces (a dev login can
   never collide with a Discord account), token and id shapes, and the CORS and origin rules (server/src/http.js). */
import { serverModule } from './online-lib.mjs';

export async function run(t) {
  const C = await serverModule('crypto.js');
  const H = await serverModule('http.js');

  t.section('SHA-256 and HMAC-SHA256');
  t.eq(await C.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'SHA-256("abc")');
  t.eq(await C.sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'SHA-256 of nothing');
  // RFC 4231 test case 2: key "Jefe", data "what do ya want for nothing?" (the key here must be ≥ 16 characters,
  // so the vector is checked through WebCrypto directly and the wrapper with a longer key)
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('Jefe'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  t.eq(C.hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode('what do ya want for nothing?'))),
    '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843', 'RFC 4231 test case 2');
  const key = 'a-test-key-of-thirty-two-chars!!';
  const k2 = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  t.eq(await C.hmacHex(key, 'm'), C.hex(await crypto.subtle.sign('HMAC', k2, new TextEncoder().encode('m'))), 'hmacHex is HMAC-SHA256 over the key text');
  await t.rejects(() => C.hmacHex('short', 'm'), 'too short', 'a missing or short key is refused');
  t.eq(await C.hmacB64(key, 'm'), C.base64url(new Uint8Array(await crypto.subtle.sign('HMAC', k2, new TextEncoder().encode('m')))), 'hmacB64: the same HMAC as base64url (43 characters)');
  t.eq(C.b64ToText(C.textToB64('/Parallax/index.html')), '/Parallax/index.html', 'a return path survives base64url both ways');
  t.throws(() => C.b64ToText('not base64!'), 'not base64url', 'anything else is refused');
  t.ok(C.HEX64_RE.test('a'.repeat(64)) && !C.HEX64_RE.test('A'.repeat(64)) && !C.HEX64_RE.test('a'.repeat(63)), 'a nonce and its hash: 64 lower-case hex');

  t.section('uids');
  const u1 = await C.uidOf(key, '123456789012345678'), u2 = await C.uidOf(key, '123456789012345678');
  t.ok(/^[0-9a-f]{64}$/.test(u1) && u1 === u2, 'a Discord id gives the same 64-hex uid every time');
  t.ok(u1 !== await C.uidOf('another-key-of-32-characters!!!!', '123456789012345678'), 'another key gives another uid (the id cannot be read back without the secret)');
  t.ok(!u1.includes('123456789012345678'), 'the raw id is not in the uid');
  t.ok(await C.devUidOf(key, '123456789012345678') !== u1, 'a dev login of the same text is another account');

  t.section('tokens and ids');
  const toks = new Set(Array.from({ length: 200 }, () => C.randomToken()));
  t.ok([...toks].every((x) => C.TOKEN_RE.test(x)), 'tokens are 43 base64url characters (32 random bytes)');
  t.eq(toks.size, 200, 'no repeats in 200 tokens');
  const ids = Array.from({ length: 2000 }, () => C.randomId());
  t.ok(ids.every((x) => C.ID_RE.test(x)), 'ids are 12 characters of lower-case base 32 (no i, l, o, u)');
  t.eq(new Set(ids).size, 2000, 'no repeats in 2,000 ids');
  const counts = {};
  for (const id of ids) for (const ch of id) counts[ch] = (counts[ch] || 0) + 1;
  const vals = Object.values(counts), mean = (2000 * 12) / 32;
  t.ok(Object.keys(counts).length === 32 && Math.min(...vals) > mean * 0.75 && Math.max(...vals) < mean * 1.25, 'every base-32 letter appears about equally often');
  t.ok(C.safeEqual('abc', 'abc') && !C.safeEqual('abc', 'abd') && !C.safeEqual('abc', 'ab'), 'safeEqual');

  t.section('CORS and origins');
  const prod = {}, dev = { DEV: '1' };
  t.ok(H.originAllowed('https://mighty-iq.github.io', prod), 'the app\'s origin always');
  for (const o of ['http://127.0.0.1:8000', 'http://localhost:5173', 'http://localhost']) {
    t.ok(!H.originAllowed(o, prod) && H.originAllowed(o, dev), o + ' only with DEV=1');
  }
  for (const o of ['https://mighty-iq.github.io.evil.example', 'http://mighty-iq.github.io', 'https://127.0.0.1:8000', 'null', '', 'http://127.0.0.1.evil.example']) {
    t.ok(!H.originAllowed(o, dev), 'refused even with DEV=1: ' + JSON.stringify(o));
  }
  const ch = H.corsHeaders('https://mighty-iq.github.io', prod);
  t.eq([ch['Access-Control-Allow-Origin'], ch.Vary], ['https://mighty-iq.github.io', 'Origin'], 'an allowed origin is echoed, with Vary: Origin');
  t.eq(H.corsHeaders('https://evil.example', prod), {}, 'others get no CORS headers');
  t.eq(H.corsHeaders('http://127.0.0.1:8000', { DEV: 'true' }), {}, 'DEV must be exactly 1');
}
