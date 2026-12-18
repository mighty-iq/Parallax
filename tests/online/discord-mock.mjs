/* A tiny local stand-in for Discord's OAuth2 endpoints (tests/online/run.mjs). The Worker reaches it only when it runs
   with DEV=1 (DISCORD_AUTHORIZE_URL and DISCORD_API_BASE). Every account here is made up by the test.
     GET  /authorize?client_id&redirect_uri&state&scope=identify → 302 to redirect_uri?code&state (the user "agrees")
     POST /api/oauth2/token (form: client_id, client_secret, grant_type, code, redirect_uri) → { access_token, … }
     GET  /api/users/@me (Authorization: Bearer <access_token>) → { id, username, global_name, avatar, … }
     POST /api/oauth2/token/revoke (form: token, token_type_hint, client_id, client_secret) → 200; the token stops working */
import http from 'node:http';
import crypto from 'node:crypto';

export function startDiscordMock({ clientId, clientSecret }) {
  const codes = new Map(), tokens = new Map(), calls = [], revoked = [];
  let user = { id: '400000000000000001', username: 'mock_user_one', global_name: 'Mock User One' };
  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(body === null ? '' : JSON.stringify(body));
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    calls.push(req.method + ' ' + url.pathname);
    if (req.method === 'GET' && url.pathname === '/authorize') {
      const q = url.searchParams;
      if (q.get('client_id') !== clientId || q.get('scope') !== 'identify' || q.get('response_type') !== 'code') return send(res, 400, { error: 'invalid_request' });
      const back = new URL(q.get('redirect_uri'));
      if (url.searchParams.get('deny') === '1') { back.searchParams.set('error', 'access_denied'); }
      else {
        const code = 'mockcode' + crypto.randomBytes(12).toString('hex');
        codes.set(code, { user: { ...user }, redirect: q.get('redirect_uri') });
        back.searchParams.set('code', code);
      }
      back.searchParams.set('state', q.get('state'));
      res.writeHead(302, { Location: back.toString() });
      return res.end();
    }
    if (req.method === 'POST' && url.pathname === '/api/oauth2/token') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const f = new URLSearchParams(body), c = codes.get(f.get('code'));
        if (f.get('client_id') !== clientId || f.get('client_secret') !== clientSecret || f.get('grant_type') !== 'authorization_code' || !c || c.redirect !== f.get('redirect_uri')) {
          return send(res, 400, { error: 'invalid_grant' });
        }
        codes.delete(f.get('code'));
        const tok = 'mocktoken' + crypto.randomBytes(16).toString('hex');
        tokens.set(tok, c.user);
        send(res, 200, { access_token: tok, token_type: 'Bearer', expires_in: 604800, refresh_token: 'mockrefresh', scope: 'identify' });
      });
      return undefined;
    }
    if (req.method === 'POST' && url.pathname === '/api/oauth2/token/revoke') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const f = new URLSearchParams(body);
        if (f.get('client_id') !== clientId || f.get('client_secret') !== clientSecret) return send(res, 401, { error: 'invalid_client' });
        const had = tokens.delete(f.get('token'));
        if (had) revoked.push(f.get('token'));
        send(res, 200, null);
      });
      return undefined;
    }
    if (req.method === 'GET' && url.pathname === '/api/users/@me') {
      const u = tokens.get(String(req.headers.authorization || '').replace(/^Bearer /, ''));
      if (!u) return send(res, 401, { message: '401: Unauthorized', code: 0 });
      return send(res, 200, { ...u, avatar: 'mockavatarhash', discriminator: '0', locale: 'en-US', mfa_enabled: false });
    }
    return send(res, 404, { message: 'Not found' });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        port, base: 'http://127.0.0.1:' + port, calls, revoked, live: () => tokens.size,
        setUser(u) { user = { ...u }; },
        close: () => new Promise((r) => { server.closeAllConnections(); server.close(() => r()); }),
      });
    });
  });
}
