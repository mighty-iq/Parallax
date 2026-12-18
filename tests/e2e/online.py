"""E2E: Parallax Online in the app (v1.4; docs/dev/v1.4/ONLINE.md "App"; js/core/net.js, js/engine/online.js,
js/ui/online.js, js/ui/boards.js) against a local Worker (tests/e2e/online_worker.mjs: wrangler dev in local mode, the
Discord mock, a local D1). The app is served at http://127.0.0.1:<port>/Parallax/ (as GitHub Pages serves it) with the
test switch window.PX_ONLINE_TEST set before it loads; a wrapped fetch logs every request with the page's state.

Phone 360 x 640 (touch):
- signed out: no request at boot; the More sheet's Online entry; Settings' section (Sign in, the boards, the privacy
  notice, the invitations switch); the privacy notice opens before any sign-in; the boards read as a guest
- the Daily played signed out: its result queued with every item's raw response; the end screen's preview ("would be
  the first") with Sign in to post it and Don't ask again; no request while an item or a session runs
- Today: the Home card after a first session
- sign-in through the real redirects (start, the Discord mock, the callback, #/online?login=), the nickname sheet (local
  and server errors, then a nickname), the queued Daily posted, the board with the player's row
- the server's verify job on the local D1 re-scores the posted Daily and Climb as ok
- the Climb played signed in: posted at its end, its place on the printout
- Settings signed in: public profile (a snapshot), data sharing (a donation), export (the dialog), keyboard
- a second player (dev sign-in): shared ranks, the neighbourhood, a profile sheet, a report
- an online challenge: made from the Library's challenge sheet, played, posted, the other player's result beside it
- the admin's list (the flag set as a workflow run sets it) and a hide; sign out, sign in again (no nickname sheet);
  delete the account (everything gone on the server)
Desktop 1366 x 768: a fresh player: the Daily's preview on a board with entries, the Home card's Later, Don't ask
again (no panel and no request after it), screenshots.
Where online cannot run: a file, a sandboxed srcdoc frame and the single-file build show the website line and no Online
entry; without the switch nothing of Parallax Online exists (no record field, no setting, no entry, no section).
The review round of 18 Dec (docs/dev/reviews/RV-online-1.4.md, RV-code-1.4.md):
- a record that never went online holds no online block (the signed-out Daily's answers wait in memory)
- Post my results off: a Climb run and an online challenge post nothing; the result screens say the result stayed on
  this device; switched back on, nothing finished meanwhile goes out
- the background work during a session: GET /me held while a session starts, then released: no donation, no
  community export built, until the player is back on a menu
- a server-side sharing switch alone uploads nothing (no consent on this device); the visit of a sign-in sends nothing
  on its own; the next visit does
- a sign-in link made by someone else's sign-in, opened on a device that did not start one: refused without a request;
  opened on a device with its own sign-in pending: the Worker refuses the code (the nonce does not match)
- a snapshot whose counts the Worker holds back (clamped): one line in Settings under the Public profile switch
Screenshots: tests/e2e/out/online/. Run: tests/e2e/pwslot.sh python3 tests/e2e/online.py
"""
import functools, hashlib, http.server, json, os, pathlib, re, secrets, shutil, subprocess, sys, threading, time, urllib.parse, urllib.request, urllib.error
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT, ROOT, srcdoc_host

OUT = OUT_ROOT / 'online'
OUT.mkdir(parents=True, exist_ok=True)
C = Checks('online')
READY = 'document.documentElement.getAttribute("data-px-ready") === "1"'
# Every request the app makes, with what was on screen at that moment (rule 7: never during an item or a session).
FETCH_LOG = '''(() => {
  window.__onFetch = [];
  const f = window.fetch;
  window.fetch = function (url, init) {
    const b = document.body, P = window.PX && PX.ui && PX.ui.play;
    window.__onFetch.push({ url: String(url), method: (init && init.method) || 'GET', t: Date.now(),
      stim: !!(b && b.classList.contains('px-stim')), item: !!(b && b.classList.contains('px-item')),
      play: P && P.state ? P.state() : 'none', route: window.PX && PX.core && PX.core.router ? PX.core.router.current().name : '',
      auth: !!(init && init.headers && init.headers.Authorization) });
    return f.apply(this, arguments);
  };
})();'''


class Site:
    """The repository at http://127.0.0.1:<port>/Parallax/ (a folder in tests/e2e/out with a link to it)."""

    def __init__(self):
        self.dir = OUT / 'site'
        if self.dir.exists() or self.dir.is_symlink():
            shutil.rmtree(self.dir, ignore_errors=True)
        self.dir.mkdir(parents=True)
        (self.dir / 'Parallax').symlink_to(ROOT)

        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a):
                pass
        self.httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(self.dir)))
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.origin = f'http://127.0.0.1:{self.httpd.server_address[1]}'
        self.url = self.origin + '/Parallax/'

    def stop(self):
        self.httpd.shutdown()


# PX_ONLINE_SERVER_ROOT: the Worker, its migrations and the server tools from another copy of the repository (while the
# server files are being changed in this one); the app always comes from this repository.
SERVER_ROOT = pathlib.Path(os.environ['PX_ONLINE_SERVER_ROOT']).resolve() if os.environ.get('PX_ONLINE_SERVER_ROOT') else None
SRV_ARGS = ['--server-root', str(SERVER_ROOT)] if SERVER_ROOT else []


class Worker:
    def __init__(self, app):
        self.p = subprocess.Popen(['node', 'tests/e2e/online_worker.mjs', '--app', app, *SRV_ARGS], cwd=ROOT, stdout=subprocess.PIPE, stdin=subprocess.PIPE, text=True)
        line = self.p.stdout.readline()
        if not line:
            raise RuntimeError('the local Worker did not start')
        self.info = json.loads(line)
        self.base = self.info['base']

    def call(self, method, path, token=None, body=None):
        req = urllib.request.Request(self.base + '/v1' + path, method=method, data=json.dumps(body).encode() if body is not None else None)
        if body is not None:
            req.add_header('Content-Type', 'application/json')
        if token:
            req.add_header('Authorization', 'Bearer ' + token)
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status, json.loads(r.read() or b'null')
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read() or b'null')

    def node(self, *args):
        args = list(args)
        if SERVER_ROOT and args[0].startswith('tools/'):
            args[0] = str(SERVER_ROOT / args[0])
        if args[0] == 'tests/e2e/online_worker.mjs':
            args += SRV_ARGS
        r = subprocess.run(['node', *args], cwd=ROOT, capture_output=True, text=True, timeout=180)
        return r.returncode, r.stdout + r.stderr

    def stop(self):
        try:
            self.p.stdin.close()
            self.p.wait(timeout=30)
        except Exception:  # noqa: BLE001
            self.p.kill()


def boot(page, url, switch=None, log=True):
    if switch:
        page.add_init_script(f'window.PX_ONLINE_TEST = {{ base: {json.dumps(switch)} }};')
    if log:
        page.add_init_script(FETCH_LOG)
    page.goto(url)
    page.wait_for_function(READY, timeout=25000)
    page.evaluate('document.fonts.ready.then(() => 1)')
    for _ in range(5):  # the Chimera pop-up, then the first-run tour offer
        if not page.evaluate('PX.ui.modalOpen()'):
            break
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
    # every exercise's tutorial counts as seen, so the Daily and the Climb deal their items at once
    page.evaluate('(() => { const r = PX.core.store.state; PX.ex.list("train").forEach((d) => { r.tour.seen[d.id] = true; }); r.tour.done = true; PX.core.store.save(); })()')


def go(page, route, params=None):
    page.evaluate(f'void PX.core.router.go({json.dumps(route)}, {json.dumps(params or {})}, {{ force: true }})')
    page.wait_for_timeout(300)


def worker_calls(page, base):
    return [x for x in page.evaluate('window.__onFetch || []') if x['url'].startswith(base)]


def online_state(page):
    return page.evaluate('PX.core.store.state.online ? JSON.parse(JSON.stringify(PX.core.store.state.online)) : null')


# The record as it is saved: no online block and no onlineAsk until they are needed (RV-code-1.4 L2).
SAVED_KEYS = 'Object.keys(JSON.parse(JSON.stringify(PX.core.store.state)))'
NOT_HERE = 'This sign-in was not started on this device. Tap Sign in to start one.'


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def mint_login(wk, site):
    """Someone's own sign-in through the Worker and the Discord mock, stopped at the last redirect (as RV-online-1.4 H1
    describes it): (login code, the nonce it was started with)."""
    nonce = secrets.token_hex(32)
    nh = hashlib.sha256(nonce.encode()).hexdigest()
    opener = urllib.request.build_opener(NoRedirect)

    def location(url):
        try:
            opener.open(url, timeout=20)
        except urllib.error.HTTPError as e:
            if e.code in (301, 302, 303, 307, 308):
                return e.headers['Location']
            raise
        raise RuntimeError('no redirect from ' + url)
    q = urllib.parse.urlencode({'ret': urllib.parse.urlparse(site.url).path + 'index.html', 'nh': nh})
    back = location(location(location(wk.base + '/v1/auth/discord/start?' + q)))
    m = re.search(r'login=([A-Za-z0-9_-]+)', back)
    return (m.group(1) if m else None), nonce


def posts(page, base, since=0):
    """The result posts (Daily, Climb, challenge) the page made, after the first `since` requests."""
    return [x for x in worker_calls(page, base)[since:] if x['method'] == 'POST' and re.search(r'/v1/(results|challenges/[0-9a-z]+/results)$', x['url'])]


def shot(page, name, sel=None, full=False):
    try:
        if sel:
            el = page.locator(sel).first
            el.evaluate('e => e.scrollIntoView({ block: "center" })')  # clear of the phone's tab bar
            page.wait_for_timeout(250)
            el.screenshot(path=str(OUT / f'{name}.png'))
        else:
            page.screenshot(path=str(OUT / f'{name}.png'), full_page=full)
    except Exception as e:  # noqa: BLE001
        print('  (screenshot failed:', name, e, ')')


def to_respond(page, ms=30000):
    for _ in range(ms // 100):
        st = page.evaluate('__play.state')
        if st == 'respond':
            return True
        if st == 'paused':
            page.evaluate('__play.resume()')
        if st in ('reveal', 'showme'):
            page.evaluate('PX.debug.fast(false); __play.next()')
        card = page.locator('[data-card-box] .px-btn--primary')
        if card.count() and card.first.is_visible():
            card.first.click()
        nb = page.locator('.ex-track-notice:not([hidden]) .px-btn')
        if nb.count() and nb.first.is_visible():
            nb.first.click()
        page.wait_for_timeout(100)
    return False


def play_items(page, answers, done_js, limit=40):
    """Answers items in order (True right, False wrong) until done_js is true; a voided item comes back."""
    i = 0
    for _ in range(limit):
        if page.evaluate(done_js) or i >= len(answers):
            break
        if not to_respond(page):
            break
        page.evaluate('PX.debug.fast(true)')
        page.evaluate(f'PX.debug.answer({"true" if answers[i] else "false"})')
        page.wait_for_function('__play.state === "reveal" || __play.state === "showme" || __play.state === "done" || __play.state === "idle"', timeout=15000)
        if page.evaluate('__play.last ? __play.last.outcome : null') != 'stutter':
            i += 1
        page.evaluate('PX.debug.fast(false); __play.state === "reveal" || __play.state === "showme" ? __play.next() : 0')
    return i


def play_daily(page, answers):
    go(page, 'play', {'mode': 'daily'})
    n = play_items(page, answers, '!!document.querySelector(".pl-daily")')
    page.wait_for_selector('.pl-daily', timeout=20000)
    return n


def play_climb(page, answers):
    go(page, 'climb')
    page.wait_for_selector('[data-climb-start]', timeout=10000)
    page.locator('[data-climb-start]').first.click()
    n = play_items(page, answers, '!!document.querySelector("[data-climb-end]")')
    for _ in range(50):
        if page.locator('[data-climb-end]').count():
            break
        if page.evaluate('__play.state') in ('reveal', 'showme'):
            page.evaluate('__play.next()')
        nxt = page.locator('button:has-text("See the result")')
        if nxt.count() and nxt.first.is_visible():
            nxt.first.click()
        page.wait_for_timeout(200)
    page.wait_for_selector('[data-climb-end]', timeout=20000)
    return n


def errors(con):
    """Console errors, less the browser's own line for an API answer of 4xx the test asked for (a reserved nickname, a
    refused sign-in) and for the sign-out call the test aborts."""
    return [e for e in con.errors() if not re.search(r'Failed to load resource: (the server responded with a status of 4\d\d|net::ERR_FAILED)', e)]


def no_busy_requests(page, base, where):
    bad = [x for x in worker_calls(page, base) if x['stim'] or x['item'] or x['play'] not in ('idle', 'none')]
    C.ok(not bad, f'{where}: no request while an item or a session runs ({bad[:2]})')


SMALL_JS = '''(sel) => Array.from(document.querySelectorAll(sel)).filter(el => !el.closest('[hidden]')).map(el => [el, el.getBoundingClientRect()])
  .filter(x => x[1].width > 0 && x[1].height > 0 && (x[1].height < 43.5 || x[1].width < 43.5)).map(x => (x[0].textContent || '').trim().slice(0, 24) + ' ' + Math.round(x[1].width) + 'x' + Math.round(x[1].height))'''


def phone(p, site, wk):
    ctx = p.chromium if False else None  # (keeps the linter quiet)
    b = launch(p)
    context = b.new_context(viewport={'width': 360, 'height': 640}, has_touch=True, is_mobile=True, device_scale_factor=2)
    page = context.new_page()
    con = Console(page)
    boot(page, site.url + 'index.html', wk.base)
    page.wait_for_timeout(2500)
    C.ok(page.evaluate('PX.core.net.where().on === true && PX.ui.online.on'), 'phone: online runs on the local test origin with the switch')
    C.ok(worker_calls(page, wk.base) == [], f'phone: signed out, nothing is sent at boot ({worker_calls(page, wk.base)[:2]})')
    keys = page.evaluate(SAVED_KEYS)
    C.ok(online_state(page) is None and 'online' not in keys and 'onlineAsk' not in keys and page.evaluate('!("onlineOffers" in PX.core.store.state.settings)'),
         'phone: signed out, the record holds no online block, no onlineAsk and no setting (exactly 1.3’s)')

    # the More sheet's entry and Settings' section, signed out
    page.locator('[data-more="tabbar"]').click()
    page.wait_for_selector('.px-more-list')
    C.ok(page.locator('[data-more-go="online"]').count() == 1, 'phone: the More sheet lists Online')
    shot(page, 'phone-more')
    page.keyboard.press('Escape')
    go(page, 'settings')
    sec = '[data-section="online"]'
    page.wait_for_selector(sec)
    txt = page.locator(sec).inner_text()
    C.ok(page.locator(sec + ' [data-online="signin"]').count() == 1 and 'nothing about you is sent while you are signed out' in txt, 'phone: Settings: Sign in with Discord and what signing out means')
    C.ok(page.locator(sec + ' [data-setting="onlineOffers"]').count() == 1, 'phone: Settings: the invitations switch')
    order = page.evaluate('Array.from(document.querySelectorAll(".px-settings > [data-section]")).map(e => e.getAttribute("data-section"))')
    C.ok('privacy' in order and 'data' in order and order.index('privacy') < order.index('online') < order.index('data'), f'phone: the section sits after Sharing and privacy, before Your data ({order})')
    small = page.evaluate(SMALL_JS, sec + ' button, ' + sec + ' .px-switch')
    C.ok(not small, f'phone: every control in the section is at least 44 px ({small[:3]})')
    shot(page, 'phone-settings-signedout', sec)
    page.locator(sec + ' [data-online="privacy"]').click()
    page.wait_for_selector('.on-privacy')
    page.wait_for_timeout(400)  # the dialog's fade
    ptxt = page.locator('.on-privacy').inner_text()
    C.ok(page.evaluate('document.querySelector(".on-privacy .px-modal-body").scrollTop') == 0, 'phone: the notice opens at its top')
    C.ok('IP address' in ptxt and 'Cloudflare' in ptxt and 'not legal advice' in ptxt, 'phone: the privacy notice opens before any sign-in')
    shot(page, 'phone-privacy')
    page.keyboard.press('Escape')
    C.ok(worker_calls(page, wk.base) == [], 'phone: Settings and the notice send nothing')

    # the boards as a guest
    go(page, 'online')
    page.wait_for_selector('.on-total', timeout=15000)
    C.ok('Nobody has posted' in page.locator('.on-board').inner_text(), 'phone: the boards read as a guest (an empty Daily board)')
    C.ok(page.locator('.on-acct [data-online="signin"]').count() == 1, 'phone: the boards offer Sign in')
    shot(page, 'phone-boards-guest')

    # the Daily, signed out
    answers = [True, True, False, True, True, False, True, True]
    n = play_daily(page, answers)
    page.wait_for_selector('[data-online="result"] .on-invite', timeout=15000)
    st = page.evaluate('PX.ui.online._.scratch() ? JSON.parse(JSON.stringify(PX.ui.online._.scratch())) : null')
    q = st['queue'][0] if st and st['queue'] else None
    day = page.evaluate('PX.engine.daily.day(Date.now())')
    C.ok(n == 8 and q and q['kind'] == 'daily' and q['key'] == day and len(q['detail']['items']) == 8 and all(x['r'] is not None for x in q['detail']['items']),
         f'phone: the Daily is queued with every item\'s response, in memory ({n} answered)')
    C.ok(online_state(page) is None and 'online' not in page.evaluate(SAVED_KEYS), 'phone: and the record still holds no online block')
    line = page.locator('[data-online="result"] .on-result-line').inner_text()
    pts = page.evaluate('PX.core.store.state.daily[PX.engine.daily.day(Date.now())].points')
    C.ok(f'your {pts} points' in line and 'would be the first' in line, f'phone: the preview line ({line!r})')
    C.ok(page.locator('[data-online="result"] [data-online="signin"]').count() == 1 and page.locator('[data-online="result"] [data-online="nomore"]').count() == 1,
         'phone: Sign in to post it, and Don\'t ask again')
    C.ok(page.locator('[data-invite]').count() == 0, 'phone: no Chimera invite on the Daily\'s end (the online invite is the one)')
    no_busy_requests(page, wk.base, 'phone: the Daily')
    shot(page, 'phone-daily-end', '[data-online="result"]')

    # Today: the Home card, after a first session
    go(page, 'home')
    page.wait_for_selector('[data-online="home"]', timeout=5000)
    C.ok(page.locator('[data-online="home"] [data-online="later"]').count() == 1 and page.locator('[data-online="home"] [data-online="nomore"]').count() == 1,
         'phone: the Home card: Sign in, Later, Don\'t ask again')
    shot(page, 'phone-home-card', '[data-online="home"]')

    # sign in through the real redirects, from the Home card
    starts = []
    page.on('request', lambda r: starts.append(r.url) if '/v1/auth/discord/start' in r.url else None)
    page.locator('[data-online="home"] [data-online="signin"]').click()
    page.wait_for_url(re.compile(r'#/online\?'), timeout=20000)
    page.wait_for_function(READY, timeout=25000)
    page.wait_for_selector('.on-nick', timeout=15000)
    sq = urllib.parse.parse_qs(urllib.parse.urlparse(starts[0]).query) if starts else {}
    C.ok(len(starts) == 1 and re.fullmatch(r'[0-9a-f]{64}', (sq.get('nh') or [''])[0]) and (sq.get('ret') or [''])[0] == '/Parallax/index.html' and 'nonce' not in sq,
         f'phone: the sign-in starts with the nonce’s SHA-256 and this page’s path, never the nonce ({starts[:1]})')
    nick = page.locator('#on-nick')
    nick.fill('ab')
    page.locator('.on-nick .px-btn--primary').click()
    page.wait_for_timeout(200)
    C.ok('3 to 20' in page.locator('#on-nick-msg').inner_text(), 'phone: the nickname sheet checks the length here')
    nick.fill('Admin1')
    nick.press('Enter')
    page.wait_for_function('document.querySelector("#on-nick-msg") && /reserved/i.test(document.querySelector("#on-nick-msg").textContent)', timeout=10000)
    C.ok(True, 'phone: a reserved nickname: the server\'s words')
    shot(page, 'phone-nickname', '.on-nick')
    nick.fill('Mira_T')
    nick.press('Enter')
    page.wait_for_selector('.on-nick', state='detached', timeout=10000)
    page.wait_for_selector('.on-row.is-me', timeout=15000)
    st = online_state(page)
    C.ok(st['token'] and st['player']['nickname'] == 'Mira_T' and st['queue'] == [] and st['sent'].get('daily:' + day, {}).get('status') == 'posted',
         'phone: signed in, nickname saved, the queued Daily posted')
    C.ok(st['pending'] is None and st['consent'] is None and page.evaluate('PX.ui.online._.signInVisit()') and page.evaluate('PX.core.store.state.onlineAsk.home') == 'signin',
         'phone: the sign-in’s nonce is used up; no sharing consent yet; this visit is the sign-in’s; the Home card’s answer kept')
    calls = worker_calls(page, wk.base)
    ex = [x for x in calls if x['url'].endswith('/v1/auth/exchange')]
    C.ok(len(ex) == 1 and not any(x['url'].endswith(('/me/snapshot', '/me/donate')) for x in calls), 'phone: one exchange; nothing shared on its own')
    C.ok('You are 1st of 1 today.' in page.locator('.on-board').inner_text(), 'phone: the board shows the player\'s place')
    C.ok('login=' not in page.url, f'phone: the login code left the address ({page.url[-40:]})')
    status, board = wk.call('GET', '/boards/daily/' + day, st['token'])  # signed in: never the edge's 60-second copy
    C.ok(status == 200 and board['total'] == 1 and board['top'][0]['nickname'] == 'Mira_T' and board['top'][0]['score'] == pts, 'phone: the server has the result')
    shot(page, 'phone-boards-signedin')
    return b, context, page, con, day


BUILD_DAILY = """(answers) => { const E = PX.engine, key = E.daily.day(Date.now()), its = E.daily.items(key); let right = 0, pts = 0;
  const items = its.map((it, i) => { const def = PX.ex.get(it.exId), item = def.generate(PX.rng(it.seed), it.params), r = PX.ui.play.responseFor(def, item, !!answers[i]);
    if (def.score(item, r).correct) { right += 1; pts += it.points; } return { s: it.seed, r: r === undefined ? null : r }; });
  return { kind: 'daily', key: key, score: pts, detail: { ep: E.daily.epoch(key).n, items: items, right: right }, appVersion: PX.version }; }"""
BUILD_CHALLENGE = """([spec, answers]) => { const def = PX.ex.get(spec.exId), seeds = PX.engine.online.challengeSeeds(spec.seed, spec.n); let score = 0;
  const items = seeds.map((s, i) => { const item = def.generate(PX.rng(s), spec.params), r = PX.ui.play.responseFor(def, item, !!answers[i]);
    if (def.score(item, r).correct) score += 1; return { s: s, r: r === undefined ? null : r }; });
  return { score: score, detail: { items: items }, appVersion: PX.version }; }"""


def dev_player(wk, name, nick):
    st, r = wk.call('POST', '/auth/dev', body={'name': name})
    tok = r['token']
    wk.call('PATCH', '/me', tok, {'nickname': nick})
    return tok, r['player']['id']


def signed_in_more(page, wk, day):
    st = online_state(page)
    token, me = st['token'], st['player']['id']

    # the verify job on the local D1 (as the workflow runs it) re-scores the Daily the app posted
    rc, out = wk.node('tools/online-verify.mjs', '--local', wk.info['state'], '--config', wk.info['config'])
    s1, ex = wk.call('GET', '/me/export', token)
    daily = [r for r in ex.get('results', []) if r['kind'] == 'daily']
    C.ok(rc == 0 and daily and daily[0]['status'] == 'ok', f'phone: the verify job marks the posted Daily ok ({[r.get("status") for r in daily]}; {out.strip().splitlines()[-1:] if out else ""})')

    # the Climb, signed in: posted when the run ends
    n = play_climb(page, [True, True, False, True, False])
    page.wait_for_selector('[data-online="result"]', timeout=15000)
    page.wait_for_function('/You (are|share) 1st of 1 this week/.test(document.querySelector("[data-online=result] .on-result-line").textContent)', timeout=15000)
    order = page.evaluate('Array.from(document.querySelectorAll(".gm-climb-screen > *")).map(e => e.getAttribute("data-online") || e.getAttribute("data-climb-end") || e.className.split(" ")[0])')
    C.ok(n == 5 and order.index('result') == order.index('done') + 1, f'phone: the Climb is posted at its end; its place under the printout ({order[:6]})')
    no_busy_requests(page, wk.base, 'phone: the Climb')
    shot(page, 'phone-climb-end', '[data-online="result"]')
    wk.node('tools/online-verify.mjs', '--local', wk.info['state'], '--config', wk.info['config'])
    s1, ex = wk.call('GET', '/me/export', token)
    climb = [r for r in ex.get('results', []) if r['kind'] == 'climb']
    C.ok(climb and climb[0]['status'] == 'ok' and climb[0]['score'] == 3 and climb[0]['misses'] == 2, f'phone: the verify job replays the Climb: ok, height 3, 2 misses ({[(r["status"], r["score"]) for r in climb]})')

    # Settings, signed in: the switches, export, keyboard
    go(page, 'settings')
    sec = '[data-section="online"]'
    page.wait_for_selector(sec + ' [data-online="who"]')
    C.ok('Signed in as Mira_T' in page.locator(sec).inner_text(), 'phone: Settings: signed in as the nickname')
    page.locator(sec + ' [data-setting="online-publicProfile"] .px-switch').click()
    page.wait_for_function('PX.ui.online.player().publicProfile === true', timeout=10000)
    page.wait_for_function('!!PX.core.store.state.online.snap', timeout=10000)
    s2, prof = wk.call('GET', '/players/' + me)
    C.ok(prof.get('public') and prof.get('snapshot') and isinstance(prof['snapshot']['data'].get('climbBest'), int), f'phone: public profile on: a snapshot goes up ({str(prof)[:160]})')
    C.ok(online_state(page)['clamp'] is None and page.locator(sec + ' [data-online="clamped"]').count() == 0, 'phone: the Worker held nothing back (clamped: []): no line')
    page.locator(sec + ' [data-setting="online-donate"] .px-switch').click()
    page.wait_for_function('!!PX.core.store.state.online.gift', timeout=20000)
    s3, ex = wk.call('GET', '/me/export', token)
    don = ex.get('donations') or []
    C.ok(len(don) == 1 and isinstance(don[0].get('data'), dict) and don[0]['data'].get('format') == 'parallax-pooled' and 'device' not in don[0]['data'] and 'nickname' not in don[0]['data'],
         'phone: data sharing on: the community export goes once, without device facts or a nickname')
    cs = online_state(page)['consent']
    C.ok(cs and cs['pid'] == me and cs['publicProfile'] is True and cs['donate'] is True, f'phone: both switches turned on here: this device’s consent, for this player ({cs})')
    small = page.evaluate(SMALL_JS, sec + ' button, ' + sec + ' .px-switch')
    C.ok(not small, f'phone: every control signed in is at least 44 px ({small[:3]})')
    shot(page, 'phone-settings-signedin', sec)
    inp = page.locator(sec + ' [data-setting="online-publicProfile"] input')
    inp.focus()
    page.keyboard.press('Space')
    page.wait_for_function('PX.ui.online.player().publicProfile === false', timeout=10000)
    s4, prof = wk.call('GET', '/players/' + me)
    C.ok(prof.get('public') is False and 'snapshot' not in prof and online_state(page)['consent']['publicProfile'] is False,
         'phone: the keyboard switches the profile back to private; its stats leave the server; the consent with it')
    C.ok(page.evaluate('document.activeElement && !!document.activeElement.closest("[data-setting=\\"online-publicProfile\\"]")'), 'phone: focus stays on the switch after the section redraws')
    page.locator(sec + ' [data-online="export"]').click()
    page.wait_for_selector('.px-export textarea', timeout=10000)
    C.ok('Mira_T' in page.locator('.px-export textarea').input_value() and page.locator('.px-export [data-invite]').count() == 0, 'phone: Export my data: the file, with no Chimera invite in it')
    page.keyboard.press('Escape')

    # a second player with the same answers, and six with every item right: shared ranks and the neighbourhood
    answers = [True, True, False, True, True, False, True, True]
    bram, bram_id = dev_player(wk, 'bram', 'Bram_B')
    st5, r5 = wk.call('POST', '/results', bram, page.evaluate(BUILD_DAILY, answers))
    others = []
    for k in range(6):
        tok, _ = dev_player(wk, f'ace{k}', f'Ace_{k}')
        wk.call('POST', '/results', tok, page.evaluate(BUILD_DAILY, [True] * 8))
        others.append(tok)
    C.ok(st5 == 201, f'phone: the second player\'s Daily is posted ({st5} {str(r5)[:80]})')
    go(page, 'online', {'tab': 'daily'})
    page.wait_for_selector('.on-row.is-me', timeout=15000)
    txt = page.locator('.on-board').inner_text()
    C.ok('You share 7th of 8 today.' in txt, f'phone: equal scores share a rank ({txt[txt.find("You"):txt.find("You") + 40]!r})')
    rows = page.evaluate('Array.from(document.querySelectorAll(".on-list > li")).map(li => li.className.includes("on-gap") ? "gap" : li.getAttribute("data-rank"))')
    C.ok(rows[:3] == ['1', '1', '1'] and 'gap' in rows and rows.count('7') == 2, f'phone: the top three, a gap, then the neighbourhood ({rows})')
    widths = page.evaluate('Array.from(document.querySelectorAll(".on-row .on-nick-btn")).map(b => Math.round(b.getBoundingClientRect().width))')
    C.ok(widths and min(widths) >= 48, f'phone: nicknames keep their width beside the scores ({widths})')
    shot(page, 'phone-board-shared', '.on-board')
    # a profile (a private one), by the keyboard, and a report
    btn = page.locator('.on-row:not(.is-me) .on-nick-btn', has_text='Bram_B')
    btn.focus()
    page.keyboard.press('Enter')
    page.wait_for_selector('.on-profile-sheet', timeout=10000)
    page.wait_for_function('/keeps their profile private/.test(document.querySelector(".on-profile").textContent)', timeout=10000)
    C.ok(True, 'phone: Enter on a nickname opens the profile; a private one shows the nickname only')
    shot(page, 'phone-profile')
    page.locator('.on-profile-sheet button', has_text='Report nickname').click()
    page.wait_for_selector('.on-report textarea')
    page.locator('.on-report textarea').fill('A test report from the browser test.')
    page.locator('.on-report .px-btn--primary').click()
    page.wait_for_selector('.on-report', state='detached', timeout=10000)
    C.ok(True, 'phone: a report is sent from the profile sheet')
    return {'token': token, 'me': me, 'bram': bram, 'bram_id': bram_id, 'others': others}


def challenge(page, wk, P):
    go(page, 'exercise/fold')
    page.wait_for_selector('[data-practise="challenge"]', timeout=10000)
    page.locator('[data-practise="challenge"]').click()
    page.wait_for_selector('[data-online="make-link"]', timeout=10000)
    page.locator('[data-online="make-link"]').click()
    page.wait_for_selector('.on-chlink-done textarea', timeout=10000)
    link = page.locator('.on-chlink-done textarea').input_value()
    m = re.search(r'#/c/([0-9a-z]+)', link)
    C.ok(m and 'https://discord.gg/chmr' in link, f'phone: the challenge sheet makes an online link; its text ends with the Chimera line ({link[:90]!r})')
    shot(page, 'phone-challenge-sheet', '.on-chlink')
    cid = m.group(1) if m else ''
    page.locator('.on-chlink-done button', has_text='Open it and play').click()
    page.wait_for_selector('[data-online="play"]', timeout=10000)
    shot(page, 'phone-challenge-page')
    page.locator('[data-online="play"]').click()
    n = play_items(page, [True, False, True, True, True, False, True, True], '!!document.querySelector("[data-online=challenge-result]")')
    page.wait_for_selector('[data-online="challenge-result"] .on-list', timeout=20000)
    C.ok(n == 8 and 'Posted: 6 of 8' in page.locator('[data-online="challenge-result"]').inner_text(), f'phone: the challenge is played and posted from its summary ({n} answered)')
    shot(page, 'phone-challenge-result', '[data-online="challenge-result"]')
    s, ch = wk.call('GET', '/challenges/' + cid)
    st, r = wk.call('POST', f'/challenges/{cid}/results', P['bram'], page.evaluate(BUILD_CHALLENGE, [ch['spec'], [True] * 8]))
    go(page, 'c/' + cid)
    page.wait_for_function('document.querySelectorAll(".on-challenge .on-list > li").length === 2', timeout=15000)
    txt = page.locator('.on-challenge').inner_text()
    C.ok(st == 201 and 'Bram_B' in txt and 'Your result: 6 of 8.' in txt, 'phone: the other player\'s result shows beside it')
    wk.node('tools/online-verify.mjs', '--local', wk.info['state'], '--config', wk.info['config'])
    s, ex = wk.call('GET', '/me/export', P['token'])
    chr_ = [r for r in ex.get('results', []) if r['kind'] == 'challenge']
    C.ok(chr_ and chr_[0]['status'] == 'ok', f'phone: the verify job re-scores the challenge result ok ({[r["status"] for r in chr_]})')
    P['spec'] = ch['spec']


def posting_off(page, wk, P):
    """Post my results off (RV-online-1.4 M5): nothing is posted, challenge results included; the result screens say
    the result stayed on this device; switched back on, nothing finished meanwhile goes out."""
    go(page, 'settings')
    sec = '[data-section="online"]'
    page.wait_for_selector(sec + ' [data-setting="online-postResults"]')
    hint = page.locator(sec + ' [data-setting="online-postResults"]').inner_text()
    post_off = page.evaluate('PX.ui.online.POST_OFF')
    C.ok(post_off in hint and 'challenge' in hint, f'phone: the Settings line on Post my results says what the notice says ({hint[:120]!r})')
    page.locator(sec + ' [data-setting="online-postResults"] .px-switch').click()
    page.wait_for_function('PX.ui.online.player().postResults === false', timeout=10000)
    n0 = len(worker_calls(page, wk.base))
    play_climb(page, [True, False, False])
    page.wait_for_selector('[data-online="result"] .on-result-line', timeout=15000)
    page.wait_for_function('!/Looking at the board|^Posting…/.test(document.querySelector("[data-online=result] .on-result-line").textContent)', timeout=15000)
    line = page.locator('[data-online="result"] .on-result-line').inner_text()
    wkk = page.evaluate('PX.engine.climb.week(Date.now())')
    st = online_state(page)
    C.ok('stayed on this device' in line and st['sent'].get('climb:' + wkk + ':B', {}).get('status') == 'kept' and not st['queue'],
         f'phone: posting off: the Climb run stays on this device, never queued ({line!r})')
    shot(page, 'phone-climb-kept', '[data-online="result"]')
    # an online challenge made by the other player, played here with posting off
    s, made = wk.call('POST', '/challenges', P['bram'], {'spec': P['spec']})
    cid = made.get('id') if isinstance(made, dict) else None
    go(page, 'c/' + str(cid))
    page.wait_for_selector('[data-online="play"]', timeout=10000)
    C.ok(page.locator('[data-online="posting-off"]').count() == 1, 'phone: the challenge page says the result will stay on this device')
    page.locator('[data-online="play"]').click()
    play_items(page, [True, True, False, True, True, True, False, True], '!!document.querySelector("[data-online=challenge-result]")')
    page.wait_for_selector('[data-online="challenge-result"]', timeout=20000)
    page.wait_for_function('/Everyone so far/.test(document.querySelector("[data-online=challenge-result]").textContent)', timeout=15000)
    txt = page.locator('[data-online="challenge-result"]').inner_text()
    C.ok('stayed on this device' in txt and 'Posted' not in txt, f'phone: the challenge’s result screen says why it stayed on this device ({txt[:100]!r})')
    shot(page, 'phone-challenge-kept', '[data-online="challenge-result"]')
    C.ok(not posts(page, wk.base, n0), f'phone: posting off: no result posted, challenge results included ({posts(page, wk.base, n0)[:2]})')
    s, c = wk.call('GET', '/challenges/' + str(cid), P['token'])
    C.ok(s == 200 and not c.get('me') and not c.get('results'), 'phone: the challenge has no result from this player')
    # switched back on: nothing finished meanwhile goes out
    go(page, 'settings')
    page.wait_for_selector(sec + ' [data-setting="online-postResults"]')
    page.locator(sec + ' [data-setting="online-postResults"] .px-switch').click()
    page.wait_for_function('PX.ui.online.player().postResults === true', timeout=10000)
    page.wait_for_timeout(1500)
    C.ok(not posts(page, wk.base, n0), 'phone: switched back on, the results finished while it was off stay on this device')


def idle_hold(page, wk, P):
    """Rule 7 (RV-online-1.4 L7, RV-code-1.4 M1): the background work gives up when a session starts while it waits."""
    page.evaluate('(() => { const o = PX.core.store.state.online; o.gift = null; PX.core.store.save(); PX.core.store.flush({ evenIfHeld: true }); })()')
    held = []
    page.route(wk.base + '/v1/me', lambda route: held.append(route))
    page.reload()
    page.wait_for_function(READY, timeout=25000)
    page.evaluate('(() => { const S = PX.core.store; window.__pooled = 0; const f = S.pooled; S.pooled = function () { window.__pooled += 1; return f.apply(this, arguments); }; })()')
    for _ in range(60):
        if held:
            break
        page.wait_for_timeout(100)
    C.ok(len(held) == 1, 'phone: a later visit: the background work starts (GET /me, held here)')
    go(page, 'play', {'mode': 'free', 'exId': 'fold', 'trials': 3})
    to_respond(page)
    for r in held:
        r.continue_()
    page.wait_for_timeout(2500)
    calls = worker_calls(page, wk.base)
    C.ok(not any(x['url'].endswith(('/me/donate', '/me/snapshot')) for x in calls) and page.evaluate('window.__pooled') == 0,
         f'phone: GET /me answered during a session: no donation sent, no community export built ({[x["url"][-12:] for x in calls]})')
    page.unroute(wk.base + '/v1/me')
    go(page, 'home')
    page.wait_for_function('!!PX.core.store.state.online.gift', timeout=20000)
    don = [x for x in worker_calls(page, wk.base) if x['url'].endswith('/me/donate')]
    C.ok(len(don) == 1 and don[0]['route'] == 'home' and page.evaluate('window.__pooled') == 1, 'phone: back on a menu, the donation goes (built once, then)')
    no_busy_requests(page, wk.base, 'phone: the held background work')


def admin_and_account(page, wk, P, site):
    rc, out = wk.node('tests/e2e/online_worker.mjs', '--admin', 'Mira_T', '--dir', wk.info['dir'])
    page.evaluate('PX.ui.online.refresh(true)')
    page.wait_for_function('PX.ui.online.player().admin === true', timeout=10000)
    go(page, 'online', {'tab': 'daily'})
    page.wait_for_selector('[data-online="admin"]', timeout=10000)
    page.locator('[data-online="admin"] button', has_text='Load open reports').click()
    page.wait_for_selector('.on-admin-row', timeout=10000)
    C.ok('Bram_B' in page.locator('[data-online="admin"]').inner_text(), 'phone: the admin sees the report')
    shot(page, 'phone-admin', '[data-online="admin"]')
    page.locator('.on-admin-row button', has_text='Hide').first.click()
    page.wait_for_function('!document.querySelector(".on-admin-row") || /No open reports/.test(document.querySelector(".on-admin-list").textContent)', timeout=10000)
    s, b = wk.call('GET', '/boards/daily/' + page.evaluate('PX.engine.daily.day(Date.now())'), P['token'])
    C.ok(s == 200 and all(e['nickname'] != 'Bram_B' for e in b['top'] + b.get('near', [])) and b['total'] == 7, f'phone: hidden: the nickname leaves the board ({b.get("total")})')

    # a sharing switch on for the account but never turned on on this device sends nothing (H1, defence in depth)
    sec = '[data-section="online"]'
    reset = '(() => { const o = PX.core.store.state.online; %s o.gift = null; PX.core.store.save(); PX.core.store.flush({ evenIfHeld: true }); })()'
    page.evaluate(reset % 'o.consent = null;')
    page.reload()
    page.wait_for_function(READY, timeout=25000)
    page.wait_for_timeout(3500)
    C.ok(not any(x['url'].endswith('/me/donate') for x in worker_calls(page, wk.base)) and online_state(page)['gift'] is None,
         'phone: data sharing on for the account, not on this device: nothing is sent')
    go(page, 'settings')
    tg = page.locator(sec + ' [data-setting="online-donate"]')
    tg.wait_for(timeout=10000)
    C.ok(tg.get_attribute('data-elsewhere') == '1' and not tg.locator('input').is_checked() and 'another device' in tg.inner_text(),
         'phone: Settings shows it off on this device, on for the account elsewhere')
    shot(page, 'phone-settings-elsewhere', sec + ' [data-setting="online-donate"]')
    tg.locator('.px-switch').click()
    page.wait_for_function('!!PX.core.store.state.online.gift', timeout=20000)
    C.ok(online_state(page)['consent']['donate'] is True, 'phone: switched on here: the consent, and the donation goes')

    # sign out, then in again: the same player, no nickname sheet; nothing goes on its own in the sign-in's visit
    page.evaluate(reset % '')
    go(page, 'settings')
    page.locator(sec + ' [data-online="signout"]').click()
    page.wait_for_selector(sec + ' [data-online="signin"]', timeout=10000)
    s, x = wk.call('GET', '/me', P['token'])
    C.ok(s == 401 and online_state(page)['token'] is None and online_state(page)['bye'] is None, 'phone: Sign out ends the session on the server too')
    page.locator(sec + ' [data-online="signin"]').click()
    page.wait_for_url(re.compile(r'#/settings'), timeout=20000)
    page.wait_for_function(READY, timeout=25000)
    page.wait_for_selector(sec + ' [data-online="who"]', timeout=15000)
    C.ok(page.locator('.on-nick').count() == 0 and online_state(page)['player']['id'] == P['me'], 'phone: signed in again: the same player, back on Settings, no nickname sheet')
    page.wait_for_timeout(3500)
    C.ok(not any(x['url'].endswith('/me/donate') for x in worker_calls(page, wk.base)) and online_state(page)['gift'] is None,
         'phone: the visit of the sign-in sends no donation on its own')
    page.reload()
    page.wait_for_function(READY, timeout=25000)
    page.wait_for_function('!!PX.core.store.state.online.gift', timeout=20000)
    C.ok(True, 'phone: the next visit does (the consent given on this device, for this player)')

    # a sign-out whose call does not get through: the token waits in the sign-out slot, tried once more later
    tok = online_state(page)['token']
    page.route(wk.base + '/v1/auth/logout', lambda r: r.abort())
    go(page, 'settings')
    page.locator(sec + ' [data-online="signout"]').click()
    page.wait_for_selector(sec + ' [data-online="signin"]', timeout=10000)
    s, x = wk.call('GET', '/me', tok)
    C.ok(s == 200 and online_state(page)['token'] is None and online_state(page)['bye'] == tok, 'phone: the sign-out call failed: signed out here, the token kept only in the sign-out slot')
    page.unroute(wk.base + '/v1/auth/logout')
    go(page, 'library')
    page.wait_for_function('PX.core.store.state.online.bye === null', timeout=15000)
    s, x = wk.call('GET', '/me', tok)
    C.ok(s == 401, 'phone: tried once more on the next menu: the session ends on the server')
    go(page, 'settings')
    page.locator(sec + ' [data-online="signin"]').click()
    page.wait_for_url(re.compile(r'#/settings'), timeout=20000)
    page.wait_for_function(READY, timeout=25000)
    page.wait_for_selector(sec + ' [data-online="who"]', timeout=15000)

    # delete the account: confirm, then nothing is left
    tok = online_state(page)['token']
    page.locator(sec + ' [data-online="delete"]').click()
    page.wait_for_selector('.px-modal .px-btn--danger', timeout=5000)
    page.wait_for_timeout(400)  # the dialog's fade
    shot(page, 'phone-delete-confirm')
    page.locator('.px-modal .px-btn--danger').click()
    page.wait_for_selector(sec + ' [data-online="signin"]', timeout=10000)
    s1, _ = wk.call('GET', '/me', tok)
    s2, b = wk.call('GET', '/boards/daily/' + page.evaluate('PX.engine.daily.day(Date.now())'), P['others'][0])
    C.ok(s1 == 401 and all(e['nickname'] != 'Mira_T' for e in b['top'] + b.get('near', [])) and b['total'] == 6, f'phone: deleted: signed out, gone from the board ({b.get("total")})')



def desktop(p, site, wk, P):
    b = launch(p)
    context = b.new_context(viewport={'width': 1366, 'height': 768})
    page = context.new_page()
    con = Console(page)
    heads = []
    page.on('response', lambda r: heads.append((r.url.split('/v1')[-1], r.status, r.headers.get('x-parallax-cache'), round(time.time(), 1))) if '/v1/' in r.url else None)
    boot(page, site.url + 'index.html', wk.base)
    # signed-out reads come from the Worker's 60-second edge copy (server/src/cache.js): wait until it holds the board as
    # a signed-in read sees it, so the preview below is checked against the real board
    dday, t0, seen = page.evaluate('PX.engine.daily.day(Date.now())'), time.time(), []
    while time.time() - t0 < 80:
        a, b2 = wk.call('GET', '/boards/daily/' + dday, P['others'][0])[1].get('total'), wk.call('GET', '/boards/daily/' + dday)[1].get('total')
        seen.append((round(time.time() - t0), a, b2))
        if a == b2:
            break
        time.sleep(5)
    C.ok(seen[-1][1] == seen[-1][2], f'desktop: the edge copy of the board catches up within 80 s ({seen[:2]} … {seen[-1:]})')
    print(f'  desktop: the signed-out (edge) copy of the board matched a signed-in read after {seen[-1][0]} s ({seen})')
    C.ok(page.locator('.px-nav [data-nav="online"]').count() == 1, 'desktop: the header lists Online')
    shot(page, 'desktop-header', '.px-header')
    n = play_daily(page, [True, False, True, False, True, False, True, False])
    page.wait_for_selector('[data-online="result"] .on-invite', timeout=15000)
    line = page.locator('[data-online="result"] .on-result-line').inner_text()
    C.ok(re.search(r'\d+ played today; your \d+ points \(\d of 8 right\) would (be|share) \d+(st|nd|rd|th)\.', line), f'desktop: the preview on a board with entries ({line!r}; {heads})')
    C.ok(page.locator('[data-online="result"] .on-mini li').count() >= 1, 'desktop: the top of the board under it')
    shot(page, 'desktop-daily-end', '[data-online="result"]')
    # the Home card: Later ends it
    go(page, 'home')
    page.wait_for_selector('[data-online="home"]', timeout=5000)
    shot(page, 'desktop-today', None, full=True)
    page.locator('[data-online="home"] [data-online="later"]').click()
    page.wait_for_timeout(200)
    go(page, 'library')
    go(page, 'home')
    C.ok(page.locator('[data-online="home"]').count() == 0 and page.evaluate('PX.core.store.state.onlineAsk.home') == 'later' and online_state(page) is None,
         'desktop: Later ends the Home card (once); kept in onlineAsk, still no online block')
    C.ok(page.evaluate('JSON.parse(PX.core.store.exportJSON()).onlineAsk.home') == 'later', 'desktop: a backup keeps the answer')
    # the Climb's preview, then Don't ask again
    play_climb(page, [True, False, False])
    page.wait_for_selector('[data-online="result"] .on-result-line', timeout=15000)
    page.wait_for_function('!/Looking at the board/.test(document.querySelector("[data-online=result] .on-result-line").textContent)', timeout=15000)
    cl = page.locator('[data-online="result"] .on-result-line').inner_text()
    inv = page.locator('[data-invite]').count()
    on_inv = page.locator('[data-online="result"] [data-online-invite]').count()
    C.ok(('would' in cl) and (on_inv == 0 if inv else on_inv == 1), f'desktop: the Climb’s preview; one invite per screen (Chimera {inv}, online {on_inv}; {cl!r})')
    shot(page, 'desktop-climb-end', '[data-online="result"]')
    if on_inv:
        page.locator('[data-online="result"] [data-online="nomore"]').click()
    else:
        page.evaluate('PX.ui.online.setAsk({ off: true })')
    page.wait_for_timeout(300)
    C.ok(page.evaluate('PX.core.store.state.onlineAsk.off') is True and page.locator('[data-online="result"] [data-online-invite]').count() == 0, 'desktop: Don’t ask again turns the invitations off')
    before = len(worker_calls(page, wk.base))
    play_climb(page, [False, False])
    page.wait_for_timeout(1500)
    C.ok(page.locator('[data-online="result"]').count() == 0 and len(worker_calls(page, wk.base)) == before, 'desktop: after it, a result screen shows no panel and sends nothing')
    go(page, 'home')
    C.ok(page.locator('[data-online]').count() == 0, 'desktop: and Today shows no card')
    go(page, 'settings')
    page.wait_for_selector('[data-section="online"]')
    C.ok(page.locator('[data-section="online"] [data-setting="onlineOffers"] input').is_checked() is False, 'desktop: Settings shows the invitations off, to switch back on')
    shot(page, 'desktop-settings', '[data-section="online"]')
    page.locator('[data-section="online"] [data-setting="onlineOffers"] .px-switch').click()
    page.wait_for_timeout(300)
    C.ok(page.evaluate('JSON.stringify(PX.core.store.state.onlineAsk)').find('"off"') < 0 and page.evaluate('PX.ui.online.offers()') is True,
         'desktop: switched back on: Don’t ask again leaves the record (the Home card’s Later stays)')
    page.locator('[data-section="online"] [data-setting="onlineOffers"] .px-switch').click()
    page.wait_for_timeout(300)
    go(page, 'online', {'tab': 'goal'})
    page.wait_for_selector('.on-goal', timeout=15000)
    shot(page, 'desktop-goal', None)
    go(page, 'online', {'tab': 'improved'})
    page.wait_for_function('/re-scored \\(at least \\d+ in each half\\)/.test(document.querySelector(".on-board").textContent)', timeout=15000)
    C.ok('Daily points' in page.locator('.on-board').inner_text(), 'desktop: Most improved says what it measures: checked Daily points (RV-online-1.4 M4)')
    shot(page, 'desktop-improved', '.on-board')
    go(page, 'online', {'tab': 'daily'})
    page.wait_for_selector('.on-total', timeout=15000)
    shot(page, 'desktop-boards', None, full=True)
    no_busy_requests(page, wk.base, 'desktop')
    C.ok(not errors(con), f'desktop: no console errors ({errors(con)[:3]})')
    b.close()


def forged_link(p, site, wk):
    """RV-online-1.4 H1: a login code from someone else's sign-in, sent as a link."""
    b = launch(p)
    context = b.new_context(viewport={'width': 390, 'height': 844})
    page = context.new_page()
    con = Console(page)
    code, _ = mint_login(wk, site)
    C.ok(bool(code), 'a sign-in run outside the app, stopped at its last redirect, gives a login code')
    msg_js = 'document.querySelector(".on-signin-msg") && document.querySelector(".on-signin-msg").textContent.length > 0'
    boot(page, site.url + 'index.html#/online?login=' + str(code), wk.base)
    page.wait_for_function(msg_js, timeout=15000)
    msg = page.locator('.on-signin-msg').inner_text().strip()
    calls = worker_calls(page, wk.base)
    C.ok(msg == NOT_HERE and not page.evaluate('PX.ui.online.signedIn()') and not any(x['url'].endswith('/auth/exchange') for x in calls),
         f'a device that started no sign-in refuses the link, without a request ({msg!r})')
    C.ok('login=' not in page.url and page.locator('.on-signin-msg').inner_text().strip() == NOT_HERE,
         f'the refused code left the address at once, the refusal line stays ({page.url[-40:]})')  # RV-online re-check N3
    C.ok(online_state(page) is None and 'online' not in page.evaluate(SAVED_KEYS), 'and its record still holds no online block')
    shot(page, 'forged-link-refused')
    # a device with a sign-in of its own pending: the Worker refuses a code that another nonce started
    page.evaluate('(() => { const s = PX.core.store.state; s.online = PX.engine.online.blank(); s.online.pending = { nonce: PX.core.net.nonce(), t: Date.now() }; '
                  'PX.core.store.save(); PX.core.store.flush({ evenIfHeld: true }); })()')
    page.close()
    code2, _ = mint_login(wk, site)
    page2 = context.new_page()
    con2 = Console(page2)
    boot(page2, site.url + 'index.html#/online?login=' + str(code2), wk.base)
    page2.wait_for_function('(' + msg_js + ') || PX.ui.online.signedIn()', timeout=15000)  # a Worker without the binding signs in
    msg2 = page2.locator('.on-signin-msg').inner_text().strip()
    calls = worker_calls(page2, wk.base)
    C.ok(any(x['url'].endswith('/auth/exchange') for x in calls) and not page2.evaluate('PX.ui.online.signedIn()') and online_state(page2)['pending'] is None,
         f'a device with its own sign-in pending: the Worker refuses a code that another nonce started; the nonce is used up ({msg2!r})')
    # the code itself was good: with its own nonce it signs in (as its maker would, outside the app)
    code3, nonce3 = mint_login(wk, site)
    s, r = wk.call('POST', '/auth/exchange', body={'code': code3, 'nonce': nonce3})
    C.ok(s == 200 and isinstance(r, dict) and r.get('token'), f'the same kind of code with its own nonce signs in, so the refusals above are the binding ({s})')
    if s == 200 and isinstance(r, dict) and r.get('token'):
        wk.call('POST', '/auth/logout', r['token'], {})
    C.ok(not errors(con) and not errors(con2), f'forged links: no console errors ({(errors(con) + errors(con2))[:3]})')
    b.close()


def clamped_snapshot(p, site, wk):
    """POST /me/snapshot holds back counts past what the app can make by now, never refusing them (RV-online-1.4
    re-check N2): Settings says so in one line under the Public profile switch."""
    tok, pid = dev_player(wk, 'clampy', 'Clam_P')
    b = launch(p)
    context = b.new_context(viewport={'width': 390, 'height': 844})
    page = context.new_page()
    con = Console(page)
    boot(page, site.url + 'index.html', wk.base)
    # this device signed in as that player (the session a sign-in leaves), with a record that counts far more Dailies
    # than the Daily has had days (as an edited record would)
    page.evaluate('''([tok, pid]) => { const s = PX.core.store.state, d0 = Date.UTC(2024, 0, 1);
      s.online = PX.engine.online.fix({ at: Date.now(), token: tok, player: { id: pid, nickname: 'Clam_P', publicProfile: false, postResults: true, donate: false, admin: false } });
      for (let i = 0; i < 400; i++) s.daily[new Date(d0 + i * 86400000).toISOString().slice(0, 10)] = { right: 3, n: 8 };
      PX.core.store.save(); }''', [tok, pid])
    go(page, 'settings')
    sec = '[data-section="online"]'
    page.wait_for_selector(sec + ' [data-setting="online-publicProfile"]', timeout=10000)
    page.locator(sec + ' [data-setting="online-publicProfile"] .px-switch').click()
    page.wait_for_selector(sec + ' [data-online="clamped"]', timeout=15000)
    line = page.locator(sec + ' [data-online="clamped"]').inner_text()
    s1, prof = wk.call('GET', '/players/' + pid)
    shown = ((prof.get('snapshot') or {}).get('data') or {}).get('dailyDays')
    C.ok(isinstance(shown, int) and 0 < shown < 400 and f'shows {shown} Daily days for now (your record: 400)' in line and 'the most Parallax can count by now' in line,
         f'a clamped snapshot: the profile shows {shown}, Settings says so in one line ({line!r})')
    shot(page, 'clamped-settings', sec)
    page.locator(sec + ' [data-setting="online-publicProfile"] .px-switch').click()
    page.wait_for_function('PX.ui.online.player().publicProfile === false', timeout=10000)
    page.wait_for_timeout(300)
    C.ok(page.locator(sec + ' [data-online="clamped"]').count() == 0 and online_state(page)['clamp'] is None, 'public profile off: the line goes with the stats')
    C.ok(not errors(con), f'clamped: no console errors ({errors(con)[:3]})')
    b.close()


def elsewhere(p, site, wk):
    """Where online cannot run: the website line; without the switch: nothing at all."""
    b = launch(p)
    single = OUT / 'single.html'
    r = subprocess.run(['node', 'tools/build-single.mjs', '--out', str(single)], cwd=ROOT, capture_output=True, text=True, timeout=300)
    C.ok(r.returncode == 0 and single.exists(), f'the single-file build is made for the test ({r.stderr[-200:]})')
    cases = [('file', (ROOT / 'index.html').as_uri()), ('single', site.url + 'tests/e2e/out/online/single.html')]
    for why, url in cases:
        page = b.new_page(viewport={'width': 390, 'height': 844})
        con = Console(page)
        boot(page, url, wk.base)
        w = page.evaluate('PX.core.net.where()')
        go(page, 'settings')
        page.wait_for_selector('[data-section="online"] [data-online="website"]', timeout=10000)
        txt = page.locator('[data-section="online"]').inner_text()
        C.ok(w['why'] == why and not w['on'] and 'https://mighty-iq.github.io/Parallax/' in txt and page.locator('[data-section="online"] [data-online="signin"]').count() == 0,
             f'{why}: the website line instead of the online parts ({w["why"]})')
        C.ok(page.evaluate('PX.core.store.state.online === undefined && !("onlineOffers" in PX.core.store.state.settings)') and 'online' not in page.evaluate(SAVED_KEYS),
             f'{why}: no online block in the record, no setting')
        # a record holding a token (online switched off later) never carries it into a backup (RV-code-1.4 L1)
        page.evaluate('(() => { const s = PX.core.store.state; s.online = PX.engine.online.fix({ token: "T".repeat(43), player: { id: "p1" } }); })()')
        C.ok('TTTTTTTTTT' not in page.evaluate('PX.core.store.exportJSON({ device: true })'), f'{why}: a token in the record never goes into a backup')
        page.evaluate('(() => { PX.core.store.state.online = undefined; })()')
        C.ok(page.locator('.px-nav [data-nav="online"]').count() == 0 and page.locator('[data-online="home"], [data-online="today"]').count() == 0, f'{why}: no Online entry, no card')
        C.ok(not worker_calls(page, wk.base), f'{why}: nothing is sent')
        if why == 'file':
            shot(page, 'file-settings', '[data-section="online"]')
        C.ok(not errors(con), f'{why}: no console errors ({errors(con)[:3]})')
        page.close()
    # a sandboxed srcdoc preview (an opaque origin, no storage)
    host = srcdoc_host('online-srcdoc', single.read_text(encoding='utf-8'))
    page = b.new_page(viewport={'width': 390, 'height': 844})
    page.add_init_script(f'window.PX_ONLINE_TEST = {{ base: {json.dumps(wk.base)} }};')
    page.goto(host.as_uri())
    fr = None
    for _ in range(100):
        fr = page.frames[1] if len(page.frames) > 1 else None
        if fr and fr.evaluate('document.documentElement.getAttribute("data-px-ready") === "1"'):
            break
        page.wait_for_timeout(200)
    for _ in range(5):
        if not fr.evaluate('PX.ui.modalOpen()'):
            break
        fr.evaluate('document.activeElement && document.activeElement.blur(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))')
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
    w = fr.evaluate('PX.core.net.where()')
    fr.evaluate('void PX.core.router.go("settings")')
    page.wait_for_timeout(400)
    C.ok(w['why'] == 'framed' and fr.locator('[data-section="online"] [data-online="website"]').count() == 1, f'srcdoc: the website line ({w["why"]})')
    page.close()
    # the app without the switch, on the same local origin: Parallax Online does not exist
    page = b.new_page(viewport={'width': 390, 'height': 844})
    boot(page, site.url + 'index.html', None)
    w = page.evaluate('PX.core.net.where()')
    go(page, 'settings')
    C.ok(w['why'] == 'no-address' and not page.evaluate('PX.ui.online.on || PX.ui.online.line'), f'no address: online off ({w["why"]})')
    C.ok(page.locator('[data-section="online"]').count() == 0 and page.locator('.px-nav [data-nav="online"]').count() == 0, 'no address: no section, no entry')
    C.ok(page.evaluate('PX.core.store.state.online === undefined && !("onlineOffers" in PX.core.store.state.settings) && PX.core.router.NAMES.indexOf("online") < 0')
         and not ({'online', 'onlineAsk'} & set(page.evaluate(SAVED_KEYS))),
         'no address: no online block, no setting, no route (the record is 1.3’s)')
    C.ok(page.evaluate('PX.engine.modes.hooks("answer").every((h) => h.id !== "online.capture")'), 'no address: no answer hook')
    page.close()
    b.close()


def main():
    site = Site()
    wk = Worker(site.url)
    try:
        with sync_playwright() as p:
            b, context, page, con, day = phone(p, site, wk)
            P = signed_in_more(page, wk, day)
            challenge(page, wk, P)
            posting_off(page, wk, P)
            idle_hold(page, wk, P)
            admin_and_account(page, wk, P, site)
            no_busy_requests(page, wk.base, 'phone: the whole run')
            C.ok(not errors(con), f'phone: no console errors ({errors(con)[:3]})')
            b.close()
            desktop(p, site, wk, P)
            forged_link(p, site, wk)
            clamped_snapshot(p, site, wk)
            elsewhere(p, site, wk)
    finally:
        wk.stop()
        site.stop()
    return C.summary()


if __name__ == '__main__':
    sys.exit(main())
