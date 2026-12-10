"""E2E: the dev harness with Steer (EX-21, experimental: Reckon's view over Steer's items, js/ex/reckon/view.js
make('steer'), with Homing's 3D kit).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_steer.py   (two browser slots per machine)

Steer's view is Reckon's, so this test opens an inlined harness page with Homing's, Reckon's and Steer's
gen/learn/view.js and their stylesheets (written to out/steer/).
1. desktop 1366 × 768, light and dark, by keyboard: the flag shows, then goes; the pad shows and Here waits for a
   walk; ← → turn and ↑ walks under the lag, which slows you to a stop after the key; Here (Enter) answers where you
   stopped, with the path; the flag comes back with the miss in words; show me draws the path, the flag and its
   limit from above; the 3D view is drawn; no horizontal scroll
2. phone 390 × 844 (DPR 2, touch only): on the pad up walks and right turns right, letting go slows you to a stop;
   Here, tapped, answers
3. the demo: every caption step lasts at least 3 s; the phase line says the demo plays, then asks for the answer;
   afterwards the steering is back at the start (flag hidden, map closed, Here waiting) and the item plays
4. a pause while the flag shows (the player's pause()) voids the item
5. fit: the view, the pad and Here inside 360 × 640, 390 × 844, 640 × 360 and 844 × 390 (no sideways scroll); Here ≥ 44 px
6. a sandboxed srcdoc page plays by keyboard; no console errors
Screenshots: tests/e2e/out/steer/steer_<case>.png """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, child_frame, inline_page, launch, non_blank, srcdoc_host
from harness_homing import DEMO_STEPS

C = Checks('harness_steer')
DIR = OUT / 'steer'
DIR.mkdir(parents=True, exist_ok=True)
READY = "() => window.__harness && __harness.state === 'respond'"
STATE = "(s) => window.__harness && __harness.state === s"
FILES = [f'js/ex/{x}/{f}' for x in ('homing', 'reckon', 'steer') for f in ('gen.js', 'learn.js', 'view.js')]
CSS = ['css/ex/homing.css', 'css/ex/reckon.css', 'css/ex/steer.css']
PHONE = {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True}
# the player's phone item screen: no header, goal or tip above the item, one ~60 px strip
FOLD = '.hx-bar, .hx-goal, .hx-tip { display: none !important; } .hx-main { padding-top: 60px !important; }'
REPORT = {'fit': {}}


def url(name, **cfg):
    cfg = dict(cfg, ex='steer', inlinedCss=True)
    doc = inline_page('tests/dev/harness.html', extra_scripts=FILES, cfg=cfg, extra_css=CSS)
    p = DIR / f'{name}.html'
    p.write_text(doc, encoding='utf-8')
    return p.as_uri()


def shot(target, name, full=False):
    target.screenshot(path=str(DIR / f'steer_{name}.png'), full_page=full)


def st(target):
    return target.evaluate("() => PX.ex.view('steer').state()")


def norm180(a):
    return (a + 540) % 360 - 180


class Touch:
    """Touch input through CDP (pointerType 'touch'), for touch-only play."""

    def __init__(self, ctx, page):
        self.page, self.cdp = page, ctx.new_cdp_session(page)

    def ev(self, kind, x=None, y=None):
        pts = [] if x is None else [{'x': x, 'y': y}]
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})

    def tap(self, sel):
        bx = self.page.locator(sel).bounding_box()
        x, y = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
        self.ev('touchStart', x, y)
        self.page.wait_for_timeout(60)
        self.ev('touchEnd')


def keys_play(b, cons):
    """Desktop, light and dark: the flag, keyboard steering, Here, the reveal and show me."""
    for theme in ('light', 'dark'):
        ctx = b.new_context(viewport={'width': 1366, 'height': 768})
        page = ctx.new_page()
        cons.append(Console(page))
        page.goto(url('keys_' + theme, seed=3, p='ground:0,tolerance:0', fast=True, theme=theme))
        page.wait_for_function(READY, timeout=90000)
        page.evaluate('PX.debug.fast(false)')
        page.evaluate("() => { __harness.next({ ground: 0, tolerance: 0 }, 21); return 0; }")  # not awaited: the flag shows now
        page.wait_for_timeout(300)
        flag = st(page)['flag']
        shot(page, 'look_' + theme)
        page.wait_for_function(READY, timeout=10000)
        tg = page.evaluate('() => __harness.item.target')
        C.ok(flag and not st(page)['flag'] and page.locator('.ex-steer-pad').is_visible() and page.locator('.ex-reckon-here').is_disabled()
             and not page.locator('.ex-fp-turnrow').is_visible() and not page.locator('.ex-reckon-walk').is_visible(),
             f'{theme}: the flag shows, then goes; the pad takes the turn row\'s place and Here waits for a walk ({tg})')
        ok, s = non_blank(page.locator('.ex-fp-stage').screenshot(), min_distinct=6, max_top=0.92)
        C.ok(ok, f'{theme}: the 3D view shows the plain and its dots ({s})')
        k = 'ArrowRight' if tg['b'] > 0 else 'ArrowLeft'
        h0 = st(page)['steer']['h']
        page.keyboard.down(k)
        page.wait_for_timeout(int(1000 * abs(tg['b']) / 60) + 150)
        page.keyboard.up(k)
        page.wait_for_timeout(700)
        page.keyboard.down('ArrowUp')
        page.wait_for_timeout(int(1000 * tg['d'] / 1.8) + 200)
        page.keyboard.up('ArrowUp')
        page.wait_for_timeout(1200)
        s1 = st(page)['steer']
        C.ok(s1['walked'] > 0.5 * tg['d'] and abs(norm180(s1['h'] - h0)) > 0.3 * abs(tg['b']) and s1['v'] < 0.05,
             f'{theme}: ← → turn and ↑ walks under the lag, which slows you to a stop after the key ({s1})')
        page.keyboard.press('Enter')
        page.wait_for_function(STATE, arg='reveal', timeout=10000)
        page.wait_for_timeout(800)
        r = page.evaluate('() => ({ resp: __harness.last.response, d: __harness.last.result.detail, notes: document.querySelector(".ex-fp-notes") && document.querySelector(".ex-fp-notes").textContent, sw: [document.documentElement.scrollWidth, innerWidth] })')
        C.ok(isinstance(r['resp'], dict) and len(r['resp'].get('path') or []) >= 3 and 'radial' in r['d'] and 'lateral' in r['d'] and 'The flag was' in (r['notes'] or '') and st(page)['flag'],
             f'{theme}: Here answers where you stopped (with your path); the flag comes back with the miss in words ({r["d"]})')
        C.ok(r['sw'][0] <= r['sw'][1], f'{theme}: no horizontal scroll ({r["sw"]})')
        shot(page, 'reveal_' + theme)
        page.evaluate('PX.debug.fast(true)')
        page.evaluate('() => { __harness.showMe(); return 0; }')
        page.wait_for_function('() => __harness.played.finished >= 1', timeout=20000)
        C.ok(page.locator('svg.ex-steer-map polyline.ex-steer-path').count() == 1 and page.locator('svg.ex-steer-map .ex-steer-lim').count() == 1,
             f'{theme}: show me draws your path, the flag and its limit from above')
        shot(page, 'map_' + theme)
        ctx.close()


def touch_play(b, cons):
    """Phone, touch only: the pad and Here."""
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, **PHONE)
    page = ctx.new_page()
    cons.append(Console(page))
    tt = Touch(ctx, page)
    page.goto(url('touch', seed=3, p='ground:0,tolerance:1', fast=True))
    page.wait_for_function(READY, timeout=90000)
    page.evaluate("() => __harness.next({ ground: 1, tolerance: 1 }, 22)")
    page.wait_for_function(READY, timeout=10000)
    page.locator('.ex-steer-pad').scroll_into_view_if_needed()
    bx = page.locator('.ex-steer-pad').bounding_box()
    cx, cy = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
    tt.ev('touchStart', cx, cy)
    for i in range(1, 11):
        page.wait_for_timeout(16)
        tt.ev('touchMove', cx + 4 * i, cy - 7 * i)
    page.wait_for_timeout(1500)
    s2 = st(page)['steer']
    tt.ev('touchEnd')
    page.wait_for_timeout(2000)  # the 0.3 s lag: from 1.5 m/s to under 0.01 m/s in about 1.7 s
    s3 = st(page)['steer']
    C.ok(s2['walked'] > 0.5 and s2['v'] > 0.3 and s2['w'] > 0 and s3['v'] < 0.05,
         f'the pad: up walks, right turns right, letting go slows you to a stop ({s2["v"]:.2f} m/s, {s2["w"]:.1f}°/s; then {s3["v"]:.3f})')
    shot(page, 'phone')
    tt.tap('.ex-reckon-here')
    page.wait_for_function(STATE, arg='reveal', timeout=10000)
    C.ok(isinstance(page.evaluate('__harness.last.response'), dict), 'Here, tapped, answers the item')
    page.wait_for_timeout(700)
    shot(page, 'phone_reveal')
    ctx.close()


def demo_pause(b, cons):
    """The Watch demo, then a pause while the flag shows."""
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = ctx.new_page()
    cons.append(Console(page))
    page.goto(url('demo', seed=47, p='ground:0,tolerance:0', fast=True))
    page.wait_for_function(READY, timeout=90000)
    page.evaluate(DEMO_STEPS, 'steer')
    before = page.evaluate('() => __harness.played.finished')
    page.evaluate('() => { __harness.demo(); }')
    page.wait_for_timeout(150)
    during = st(page)
    page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=90000)
    page.wait_for_timeout(200)
    r = page.evaluate("() => ({ steps: window.__steps, during: window.__phaseDuring, after: document.querySelector('.ex-fp-phase').textContent })")
    short = [x for x in (r['steps'] or []) if x[1] and x[0] < 3000]
    C.ok(r['steps'] and len(r['steps']) >= 7 and not short, f'the Watch: every caption step lasts at least 3 s ({len(r["steps"] or [])} steps; shorter: {short[:3]})')
    C.ok(r['during'] and r['during'].startswith('Watch the demo') and r['after'].startswith('Steer to where the flag stood'),
         f'the phase line says the demo plays, then asks for the answer ({r["during"]!r} → {r["after"]!r})')
    d = page.evaluate("""() => { const s = PX.ex.view('steer').state(), it = __harness.item;
        return { flag: s.flag, map: s.map, steer: s.steer, h0: it.startHeading, here: document.querySelector('.ex-reckon-here').disabled, sub: document.querySelector('.ex-fp-sub').textContent,
          maps: document.querySelectorAll('svg.ex-steer-map').length }; }""")
    C.ok(during['steer'] is not None and not d['flag'] and not d['map'] and d['steer'] and d['steer']['walked'] == 0 and d['steer']['x'] == 0 and d['steer']['y'] == 0
         and abs(norm180(d['steer']['h'] - d['h0'])) < 1e-6 and d['here'] and d['sub'] == '' and d['maps'] == 0,
         f'the demo plays to the end and leaves the item at its start, ready to steer ({d})')
    page.keyboard.down('ArrowUp')
    page.wait_for_timeout(900)
    page.keyboard.up('ArrowUp')
    page.wait_for_timeout(900)
    page.keyboard.press('Enter')
    page.wait_for_function(STATE, arg='reveal', timeout=10000)
    C.ok(isinstance(page.evaluate('__harness.last.response'), dict), 'after the demo the item plays by keyboard')
    shot(page, 'after_demo')
    # a pause while the flag shows (the player's pause sheet calls view.pause()): the item is void
    page.evaluate('PX.debug.fast(false)')
    page.evaluate("() => { __harness.next({ ground: 0, tolerance: 0 }, 31); return 0; }")
    page.wait_for_timeout(250)
    page.evaluate("() => PX.ex.view('steer').pause()")
    page.wait_for_timeout(300)
    page.evaluate("() => PX.ex.view('steer').resume()")
    page.wait_for_function(READY, timeout=10000)
    v = st(page)['voided']
    page.keyboard.down('ArrowUp')
    page.wait_for_timeout(700)
    page.keyboard.up('ArrowUp')
    page.wait_for_timeout(900)
    page.keyboard.press('Enter')
    page.wait_for_function(STATE, arg='reveal', timeout=10000)
    C.ok(v == 'paused' and page.evaluate('() => __harness.last.void') is True, f'a pause while the flag shows voids the item ({v})')
    ctx.close()


def fit(b, cons):
    """The view, the pad and Here fit phones upright and sideways."""
    for (w, h) in ((360, 640), (390, 844), (640, 360), (844, 390)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, **PHONE)
        page = ctx.new_page()
        cons.append(Console(page))
        page.goto(url(f'fit_{w}', seed=5, p='ground:2,tolerance:3', fast=True))
        page.wait_for_function(READY, timeout=90000)
        page.add_style_tag(content=FOLD)
        page.evaluate('() => window.scrollTo(0, 0)')
        page.wait_for_timeout(200)
        d = page.evaluate("""() => { const r = (s) => { const e = document.querySelector(s); if (!e || e.hidden || !e.offsetParent) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, w: b.width, h: b.height }; };
            const de = document.documentElement;
            return { vh: innerHeight, vw: innerWidth, stage: r('.ex-fp-stage'), pad: r('.ex-steer-pad'), here: r('.ex-reckon-here'), scroll: [de.scrollHeight, de.scrollWidth] }; }""")
        REPORT['fit'][f'{w}x{h}'] = d
        inside = lambda x: x and x['top'] >= -0.5 and x['bottom'] <= d['vh'] + 0.5 and x['left'] >= -0.5 and x['right'] <= d['vw'] + 0.5
        # (the harness page goes on below the item with its own controls, so the page's height is not checked here:
        # tests/e2e/fit.py checks the app's own page)
        C.ok(inside(d['stage']) and inside(d['pad']) and inside(d['here']) and d['scroll'][1] <= d['vw'],
             f'{w}x{h}: the view, the pad and Here fit one screen with no sideways scroll (pad {d["pad"] and round(d["pad"]["w"])} px ending {d["pad"] and round(d["pad"]["bottom"])}, Here ending {d["here"] and round(d["here"]["bottom"])} of {d["vh"]})')
        C.ok(d['here'] and d['here']['h'] >= 44 and d['pad'] and d['pad']['w'] >= 88, f'{w}x{h}: Here ≥ 44 px tall, the pad ≥ 88 px wide')
        shot(page, f'fit_{w}x{h}')
        ctx.close()


def srcdoc(b, cons):
    doc = inline_page('tests/dev/harness.html', extra_scripts=FILES, cfg={'ex': 'steer', 'seed': 91, 'p': 'ground:0,tolerance:0', 'fast': True, 'inlinedCss': True}, extra_css=CSS)
    host = srcdoc_host('harness_steer', doc)
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = ctx.new_page()
    cons.append(Console(page))
    page.goto(host.as_uri())
    fr = child_frame(page)
    fr.wait_for_function(READY, timeout=90000)
    env = fr.evaluate('() => ({ origin: String(self.origin), href: location.href })')
    C.ok(env['origin'] == 'null' and env['href'] == 'about:srcdoc', f'srcdoc: runs in a sandboxed srcdoc frame ({env})')
    fr.locator('.hx-goal').click()
    page.keyboard.down('ArrowUp')
    page.wait_for_timeout(900)
    page.keyboard.up('ArrowUp')
    page.wait_for_timeout(900)
    page.keyboard.press('Enter')
    fr.wait_for_function(STATE, arg='reveal', timeout=10000)
    C.ok(isinstance(fr.evaluate('() => __harness.last.response'), dict), 'srcdoc: plays by keyboard')
    shot(page, 'srcdoc')
    errs = fr.evaluate('() => __harness.errors')
    C.ok(not errs, f'srcdoc: no harness errors ({errs})')
    ctx.close()


def main():
    cons = []
    only = set(sys.argv[1:])
    with sync_playwright() as p:
        b = launch(p)
        for name, fn in (('keys', keys_play), ('touch', touch_play), ('demo', demo_pause), ('fit', fit), ('srcdoc', srcdoc)):
            if not only or name in only:
                fn(b, cons)
        b.close()
    errors = [e for c in cons for e in c.errors()]
    C.ok(not errors, f'no console errors ({errors[:5]})')
    return C.summary(dict(REPORT, screenshots=sorted(p.name for p in DIR.glob('steer_*.png'))))


if __name__ == '__main__':
    sys.exit(main())
