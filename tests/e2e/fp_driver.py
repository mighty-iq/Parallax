"""Fresh-player driver: lets an agent play Parallax only through screenshots and taps, like a new player.

Start a server (one per player; every server has its own empty browser profile, so the player is a newcomer):

    python3 tests/e2e/fp_driver.py serve --root DIR --port 8801 --out OUTDIR [--size phone|desktop|WxH] [--theme light|dark]

DIR is a folder that holds the app's index.html (for example a `git archive` of a commit). The page is served at
http://127.0.0.1:PORT/ and the commands listen on 127.0.0.1:PORT+1. Send one command at a time from another shell:

    python3 tests/e2e/fp_driver.py --port 8801 shot welcome        # prints the path of OUTDIR/001_welcome.png
    python3 tests/e2e/fp_driver.py --port 8801 text                # the words on screen, one line per block
    python3 tests/e2e/fp_driver.py --port 8801 tap 195 600
    python3 tests/e2e/fp_driver.py --port 8801 quit

Each command prints a short result and exits 0, or prints the error and exits 1. OUTDIR gets the screenshots,
commands.log (elapsed seconds since the first command + the command: a lead counts actions and time from it),
errors.log (console errors and page errors) and seed.log (the seed commands, kept apart from commands.log).
Run the seed commands first, then give the player the port: they play real items through the app's own engine and
player, then return to Home and reload, so the record, Library and Log look like a returner's. Nothing is drawn on
the page: the player sees exactly what the app shows.
"""
import random
import argparse, contextlib, http.server, json, os, queue, shutil, socket, socketserver, sys, tempfile, threading, time

HELP = '''commands (sent to a running server with --port N):
  shot [label]               wait ~400 ms for the page to settle, save a numbered PNG of the viewport, print its path
  text                       the visible text on screen, one line per block (viewport only; no aria-live or hidden text)
  click X Y                  mouse click at CSS pixels of the viewport
  tap X Y                    touch tap (a mouse click on desktop sizes)
  type TEXT                  type text into the focused element
  key NAME                   press a key (Playwright names: Enter, Escape, ArrowLeft, Control+a, a)
  drag X1 Y1 X2 Y2 MS        press, move in small steps over MS milliseconds, release
  hold KEY MS                hold a key down for MS milliseconds
  wait MS                    wait
  scroll DY                  scroll the page by DY CSS pixels (wheel at the middle of the viewport)
  size phone|desktop|WxH     change the window (phone = 390x844 touch, dpr 2; desktop = 1366x768); the profile stays
  reload                     reload the page
  back                       browser back
  quit                       stop the server
  seed EXERCISE ANSWERS [RIGHT]   (before the player starts; logged in seed.log) plays Train sessions (Train deals the other exercises too) until EXERCISE
                             has ANSWERS rated answers, through the app's own player (a fraction RIGHT of them right, default 0.75), skipping the exercise's
                             tutorial, then returns to Home and reloads. The Library then shows the exercise with a
                             rating, an answer count and a path stage; Progress and the Log hold the answers.
  seed-elite EXERCISE        (before the player starts; EXERCISE has elite levels: rotate, spin, form) plays 40 real
                             rated answers of EXERCISE, then sets its rating to the top of the ladder (level about 100, range
                             low end above 90, switch off, no offer shown yet; the offer is muted while seeding) and
                             plays a few more answers. The exercise page then has the "Elite levels" switch, and the
                             offer card is on the summary of the player's next Train session of EXERCISE.
'''

NOISE = ('GPU stall due to ReadPixels', 'Automatic fallback to software WebGL', 'GL Driver Message', 'WebGL: INVALID_OPERATION')
SIZES = {'phone': (390, 844), 'desktop': (1366, 768)}

VISIBLE_TEXT_JS = r'''() => {
  const W = innerWidth, H = innerHeight, out = [], seen = new Map();
  const hiddenClass = (cs) => {
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return true;
    if (parseFloat(cs.opacity) === 0) return true;
    if (cs.clip && cs.clip !== 'auto' && /rect\(\s*0(px)?,?\s*0(px)?,?\s*0(px)?,?\s*0(px)?\s*\)/.test(cs.clip)) return true;
    if (cs.clipPath && /inset\(\s*(50|100)%/.test(cs.clipPath)) return true;
    return false;
  };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.closest('script,style,noscript,template,[hidden],[aria-live],[role=status],[role=alert],[role=log]')) continue;
    let bad = false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (hiddenClass(cs)) { bad = true; break; }
      const r = e.getBoundingClientRect();
      if (cs.overflow !== 'visible' && r.width <= 1.5 && r.height <= 1.5) { bad = true; break; }  // visually hidden text
    }
    if (bad) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H);
    if (!rects.length) continue;
    const r = rects[0];
    const px = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), py = Math.min(H - 1, Math.max(0, r.top + r.height / 2));
    const top = document.elementFromPoint(px, py);
    if (!top || !(top === el || el.contains(top) || top.contains(el))) continue;  // covered by something else
    let blk = el;
    while (blk.parentElement && blk !== document.body && /^(inline|contents)/.test(getComputedStyle(blk).display)) blk = blk.parentElement;
    if (!seen.has(blk)) { seen.set(blk, { top: r.top, left: r.left, parts: [] }); out.push(seen.get(blk)); }
    seen.get(blk).parts.push(t);
  }
  out.sort((a, b) => Math.round(a.top / 4) - Math.round(b.top / 4) || a.left - b.left);
  return out.map((o) => o.parts.join(' ')).join('\n');
}'''

# --------------------------------------------------------------------------- seeding (inside the page)

SEED_RESET_JS = '''() => { PX.ui.hooks && PX.ui.hooks.mute(true); PX.debug.fast(true);
  const s = PX.core.store.state.settings; window.__fpSaved = { sessionMin: s.sessionMin, budget: PX.ui.play.config.budgetMs, offers: s.measureOffers };
  s.sessionMin = 10; PX.ui.play.config.budgetMs = null; s.measureOffers = false;
  const r = PX.core.store.state; r.tour = r.tour || { seen: {} }; r.tour.seen = r.tour.seen || {}; return true; }'''
SEED_SEEN_JS = '''(id) => { const r = PX.core.store.state; PX.ex.list('train').forEach((d) => { r.tour.seen[d.id] = true; }); r.tour.seen[id] = true; PX.core.store.save(); return true; }'''
SEED_DONE_JS = '''() => { const s = PX.core.store.state.settings, o = window.__fpSaved || {};
  s.sessionMin = o.sessionMin; s.measureOffers = o.offers; PX.ui.play.config.budgetMs = o.budget; PX.debug.fast(false);
  PX.core.store.save(); return true; }'''
SEED_TOP_JS = '''([id, level, sd]) => {
  const E = PX.engine, def = PX.ex.get(id), r = PX.core.store.state, t = Date.now();
  let lo = -10, hi = 15;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (E.est.level(def, { mu: m, sd, n: 100 }, { settings: false, elite: true }).exact < level) lo = m; else hi = m; }
  const old = r.ex[id] || {};
  r.ex[id] = Object.assign({ seen: {}, best: {}, hist: [] }, old, { mu: (lo + hi) / 2, sd, n: Math.max(old.n || 0, 400), nRight: Math.max(old.nRight || 0, 320), last: t });
  r.elite = r.elite || {}; r.elite[id] = { on: 0, t };
  PX.core.store.save();
  return E.est.shown(r, def);
}'''


class Driver:
    def __init__(self, a):
        from playwright.sync_api import sync_playwright
        self.a = a
        self.out = os.path.abspath(a.out)
        os.makedirs(self.out, exist_ok=True)
        self.profile = tempfile.mkdtemp(prefix='fp-profile-')
        self.t0 = None
        self.n = 0
        self.size = a.size
        self.pw = sync_playwright().start()
        self.ctx = None
        self.page = None
        self.open_context()
        self.page.goto(f'http://127.0.0.1:{a.port}/index.html')
        self.wait_ready()

    # ---- browser
    def dims(self, size):
        if size in SIZES:
            return SIZES[size], size == 'phone'
        w, h = size.lower().split('x')
        return (int(w), int(h)), int(w) < 700

    def open_context(self):
        (w, h), mobile = self.dims(self.size)
        self.ctx = self.pw.chromium.launch_persistent_context(
            self.profile, headless=True, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
            viewport={'width': w, 'height': h}, device_scale_factor=2 if mobile else 1,
            has_touch=mobile, is_mobile=mobile, color_scheme=self.a.theme, timezone_id='UTC', locale='en-US')
        self.touch = mobile
        self.page = self.ctx.pages[0] if self.ctx.pages else self.ctx.new_page()
        self.page.on('console', lambda m: self.err(m.type, m.text) if m.type == 'error' else None)
        self.page.on('pageerror', lambda e: self.err('pageerror', str(e)))
        self.page.on('crash', lambda: self.err('pageerror', 'page crashed'))

    def err(self, kind, text):
        if any(n in text for n in NOISE):
            return
        with open(os.path.join(self.out, 'errors.log'), 'a') as f:
            f.write(f'{time.strftime("%H:%M:%S", time.gmtime())}Z {kind}: {text[:600]}\n')

    def wait_ready(self):
        self.page.wait_for_function('document.documentElement.getAttribute("data-px-ready") === "1"', timeout=30000)
        self.page.evaluate('document.fonts.ready.then(() => 1)')

    def log(self, line, name='commands.log'):
        now = time.time()
        if name == 'commands.log':
            if self.t0 is None:
                self.t0 = now
            self.n += 1
            line = f'{now - self.t0:8.1f}s {line}'
        else:
            line = f'{time.strftime("%H:%M:%S", time.gmtime())}Z {line}'
        with open(os.path.join(self.out, name), 'a') as f:
            f.write(line + '\n')

    def settle(self, ms=400):
        self.page.wait_for_timeout(ms)

    # ---- commands
    def run(self, argv):
        cmd, args = argv[0], argv[1:]
        if cmd in ('seed', 'seed-elite'):
            self.log(' '.join(argv), 'seed.log')
        else:
            self.log(' '.join(argv))
        fn = getattr(self, 'c_' + cmd.replace('-', '_'), None)
        if not fn:
            raise ValueError(f'unknown command {cmd!r} (try --help)')
        return fn(*args)

    def c_shot(self, label=''):
        self.settle()
        label = ''.join(ch if ch.isalnum() or ch in '-_' else '_' for ch in label)[:40]
        n = len([f for f in os.listdir(self.out) if f.endswith('.png')]) + 1
        path = os.path.join(self.out, f'{n:03d}{"_" + label if label else ""}.png')
        self.page.screenshot(path=path)
        return path

    def c_text(self):
        return self.page.evaluate(VISIBLE_TEXT_JS) or '(nothing visible)'

    def c_click(self, x, y):
        self.page.mouse.click(float(x), float(y))
        return 'ok'

    def c_tap(self, x, y):
        if self.touch:
            self.page.touchscreen.tap(float(x), float(y))
        else:
            self.page.mouse.click(float(x), float(y))
        return 'ok'

    def c_type(self, *words):
        self.page.keyboard.type(' '.join(words))
        return 'ok'

    def c_key(self, name):
        self.page.keyboard.press(name)
        return 'ok'

    def c_drag(self, x1, y1, x2, y2, ms):
        x1, y1, x2, y2, ms = float(x1), float(y1), float(x2), float(y2), float(ms)
        m = self.page.mouse
        m.move(x1, y1)
        m.down()
        steps = max(2, int(ms / 16))
        for i in range(1, steps + 1):
            m.move(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps)
            self.page.wait_for_timeout(ms / steps)
        m.up()
        return 'ok'

    def c_hold(self, key, ms):
        self.page.keyboard.down(key)
        self.page.wait_for_timeout(float(ms))
        self.page.keyboard.up(key)
        return 'ok'

    def c_wait(self, ms):
        self.page.wait_for_timeout(float(ms))
        return 'ok'

    def c_scroll(self, dy):
        vp = self.page.viewport_size
        self.page.mouse.move(vp['width'] / 2, vp['height'] / 2)
        self.page.mouse.wheel(0, float(dy))
        self.settle(150)
        return 'ok'

    def c_size(self, size):
        self.dims(size)
        self.ctx.close()
        self.size = size
        self.open_context()
        self.page.goto(f'http://127.0.0.1:{self.a.port}/index.html')
        self.wait_ready()
        return f'size {size}'

    def c_reload(self):
        self.page.reload()
        self.wait_ready()
        return 'ok'

    def c_back(self):
        self.page.go_back()
        self.settle(300)
        return 'ok'

    def c_quit(self):
        return 'bye'

    # ---- seeding
    def _play(self, ex_id, answers, right):
        pg = self.page
        pg.evaluate(f'void PX.core.router.go("play", {json.dumps({"mode": "train", "exId": ex_id})}, {{ force: true }})')
        pg.wait_for_timeout(200)
        tl = lambda: pg.evaluate('(id) => { const e = PX.core.store.state.ex[id]; return e ? e.n : 0; }', ex_id)
        start, done, guard = tl(), 0, 0
        while done < answers and guard < answers * 60 + 600:
            done = tl() - start
            guard += 1
            if pg.locator('.pl-summary').count():
                break
            if pg.locator('[data-card-box]').count():
                pg.locator('[data-card-box] .px-btn--primary').first.click()
                pg.wait_for_timeout(60)
                continue
            st = pg.evaluate('__play.state')
            if st == 'respond':
                nb = pg.locator('.ex-track-notice:not([hidden]) .px-btn')
                if nb.count() and nb.first.is_visible():
                    nb.first.click()
                else:
                    # answer after a human-like pause: instant answers gave the record response times no person has,
                    # and the timed items that open with Speed then started at the 0.3 s floor (fresh-player run f2)
                    pg.wait_for_timeout(int(900 + random.random() * 1700))
                    pg.evaluate(f'__play.answer(Math.random() < {right}).catch(() => 0)')
            elif st in ('reveal', 'showme'):
                pg.evaluate('__play.next()')
            elif st in ('present', 'ready'):
                try:
                    pg.wait_for_function('__play.state !== "present" && __play.state !== "ready"', timeout=20000)
                except Exception:
                    pass
                continue
            pg.wait_for_timeout(50)
        return tl() - start

    def _end_session(self):
        pg = self.page
        if not pg.locator('.pl-summary').count():
            pg.evaluate('__play.end()')
        pg.wait_for_function('!!document.querySelector(".pl-summary")', timeout=20000)
        pg.wait_for_timeout(200)

    def _home(self):
        self.page.evaluate('PX.core.store.save()')
        self.page.goto(f'http://127.0.0.1:{self.a.port}/index.html')
        self.wait_ready()

    def c_seed(self, ex_id, answers, right='0.75'):
        pg = self.page
        if not pg.evaluate('!!PX.ex.get(%s)' % json.dumps(ex_id)):
            raise ValueError(f'no exercise {ex_id!r}')
        self.dismiss_welcome()
        pg.evaluate(SEED_RESET_JS)
        pg.evaluate(SEED_SEEN_JS, ex_id)
        done = 0
        for _ in range(30):  # Train deals other exercises too; sessions go on until this one has its answers
            done += self._play(ex_id, int(answers) - done, float(right))
            self._end_session()
            if done >= int(answers):
                break
        pg.evaluate(SEED_DONE_JS)
        shown = pg.evaluate('(id) => { const r = PX.core.store.state, e = r.ex[id] || {}; return { n: e.n, level: PX.engine.est.shown(r, PX.ex.get(id)) }; }', ex_id)
        self._home()
        return f'seeded {ex_id}: {done} answers played; {json.dumps(shown)}'

    def c_seed_elite(self, ex_id):
        pg = self.page
        if not pg.evaluate('!!(PX.engine.elite && PX.engine.elite.available(%s))' % json.dumps(ex_id)):
            raise ValueError(f'{ex_id!r} has no elite levels')
        self.dismiss_welcome()
        pg.evaluate(SEED_RESET_JS)
        pg.evaluate(SEED_SEEN_JS, ex_id)
        done = 0
        for _ in range(30):
            done += self._play(ex_id, 40 - done, 0.8)
            self._end_session()
            if done >= 40:
                break
        shown = pg.evaluate(SEED_TOP_JS, [ex_id, 108, 0.25])
        self._play(ex_id, 6, 0.95)
        self._end_session()
        pg.evaluate(SEED_DONE_JS)
        self._home()
        return f'seeded {ex_id} at the top: {done} real answers, then rating set; shown {json.dumps(shown)}; the elite switch is on its page and the offer waits for the next summary'

    def dismiss_welcome(self):
        pg = self.page
        for _ in range(4):
            if not pg.evaluate('PX.ui.modalOpen()'):
                break
            pg.keyboard.press('Escape')
            pg.wait_for_timeout(150)


# --------------------------------------------------------------------------- server half

def serve(a):
    root = os.path.abspath(a.root)
    if not os.path.exists(os.path.join(root, 'index.html')):
        sys.exit(f'no index.html in {root}')

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *x, **k):
            super().__init__(*x, directory=root, **k)

        def log_message(self, *x):
            pass

    class TS(socketserver.ThreadingMixIn, http.server.HTTPServer):
        daemon_threads = True
        allow_reuse_address = True

    web = TS(('127.0.0.1', a.port), H)
    threading.Thread(target=web.serve_forever, daemon=True).start()

    q = queue.Queue()
    ctl = socket.socket()
    ctl.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    ctl.bind(('127.0.0.1', a.port + 1))
    ctl.listen(4)

    def accept():
        while True:
            c, _ = ctl.accept()
            try:
                data = b''
                while not data.endswith(b'\n'):
                    chunk = c.recv(65536)
                    if not chunk:
                        break
                    data += chunk
                reply = queue.Queue()
                q.put((json.loads(data.decode()), reply))
                c.sendall((json.dumps(reply.get()) + '\n').encode())
            except Exception as e:
                with contextlib.suppress(Exception):
                    c.sendall((json.dumps({'ok': False, 'out': str(e)}) + '\n').encode())
            finally:
                c.close()
    threading.Thread(target=accept, daemon=True).start()

    d = Driver(a)
    print(f'ready: http://127.0.0.1:{a.port}/ commands on {a.port + 1}, out {d.out}', flush=True)
    quitting = False
    while not quitting:
        argv, reply = q.get()
        try:
            res = d.run(argv)
            reply.put({'ok': True, 'out': res})
            quitting = argv[0] == 'quit'
        except Exception as e:
            reply.put({'ok': False, 'out': f'{type(e).__name__}: {str(e)[:500]}'})
    with contextlib.suppress(Exception):
        d.ctx.close()
        d.pw.stop()
    shutil.rmtree(d.profile, ignore_errors=True)
    web.shutdown()


def client(a, argv):
    try:
        s = socket.create_connection(('127.0.0.1', a.port + 1), timeout=600)
    except OSError as e:
        print(f'no server on port {a.port}: {e}')
        return 1
    s.sendall((json.dumps(argv) + '\n').encode())
    data = b''
    while not data.endswith(b'\n'):
        chunk = s.recv(65536)
        if not chunk:
            break
        data += chunk
    r = json.loads(data.decode())
    print(r['out'])
    return 0 if r['ok'] else 1


def main():
    p = argparse.ArgumentParser(add_help=False)
    p.add_argument('--help', '-h', action='store_true')
    p.add_argument('--port', type=int)
    p.add_argument('--root')
    p.add_argument('--out')
    p.add_argument('--size', default='phone')
    p.add_argument('--theme', default='light', choices=['light', 'dark'])
    p.add_argument('rest', nargs='*')
    a = p.parse_intermixed_args()
    if a.help or not a.rest:
        print(__doc__ + '\n' + HELP)
        return 0
    if a.rest[0] == 'serve':
        if not (a.root and a.out and a.port):
            print('serve needs --root, --port and --out')
            return 1
        serve(a)
        return 0
    if not a.port:
        print('--port N is needed')
        return 1
    return client(a, a.rest)


if __name__ == '__main__':
    sys.exit(main())
