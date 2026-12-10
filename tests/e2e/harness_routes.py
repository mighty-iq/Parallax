"""E2E: the dev harness with Routes (EX-23).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_routes.py   (two browser slots per machine)

1. desktop 1366 x 768 and phone 412 x 880 (DPR 2, touch), light and dark, three items (the first map, the hardest map,
   five wires with near misses): every block, barrier and letter is drawn (wires: every wire, number and end letter, the
   asked number ringed); a right answer by its letter key and a wrong one by pointer (tap on the phone) score as
   expected; the reveal draws the route (or the asked wire) and rings its letter, the verdict in words; show me runs to
   the end; the plate is square and inside its stage; no horizontal scroll
2. a tap on a letter on the plate answers through the grid; show me after a wrong letter lists the best route through it
   (or the wire that ends there); real speed: show me plans 5–14 s, reduced motion shorter; pause, step and replay; the
   Watch demo (a barrier drops, the route goes round) plays to the end and leaves the item as it was
3. Try 1's assist draws the route's first block; the rules card's four pictures draw
4. the harness inlined into a sandboxed srcdoc iframe renders and plays by keyboard
5. no console errors anywhere
Screenshots: tests/e2e/out/routes/routes_<case>_<viewport>_<theme>[_reveal|_wrong].png and the others named below. """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, child_frame, file_url, harness_single, launch, non_blank, srcdoc_host

C = Checks('harness_routes')
SHOTS = OUT / 'routes'
SHOTS.mkdir(parents=True, exist_ok=True)
READY = "() => window.__harness && __harness.state === 'respond'"
STATE = "(s) => window.__harness && __harness.state === s"
CASES = [('map1', 'field:2,traps:0', 15), ('map9', 'field:7,traps:2', 5), ('wires5', 'field:1,traps:2', 3)]
LETTERS = 'ABCDE'

DRAWN = """() => {
  const it = __harness.item, svg = document.querySelector('svg.ex-routes-plate'), r = svg.getBoundingClientRect(), st = document.querySelector('.ex-routes-stage').getBoundingClientRect();
  return {
    form: it.form, blocks: document.querySelectorAll('.ex-routes-block').length, bars: document.querySelectorAll('.ex-routes-bar').length,
    want: { blocks: it.form === 'route' ? it.n * it.n : 0, bars: it.form === 'route' ? it.closed.length : 0, marks: it.nOptions, wires: it.form === 'trace' ? it.n : 0 },
    marks: Array.from(document.querySelectorAll('.ex-routes-marks .ex-routes-letter')).map((e) => e.textContent).join(''),
    wires: document.querySelectorAll('.ex-routes-wire').length, asked: document.querySelectorAll('.ex-routes-num.is-asked').length,
    start: document.querySelectorAll('.ex-routes-start').length, flag: document.querySelectorAll('.ex-routes-flag').length,
    options: Array.from(document.querySelectorAll('.hx-grid .px-choice .ex-routes-chip')).map((e) => e.textContent).join(''),
    square: Math.abs(r.width - r.height) < 1.5, inside: r.left >= st.left - 0.5 && r.right <= st.right + 0.5 && r.top >= st.top - 0.5 && r.bottom <= st.bottom + 0.5,
    width: r.width,
  }; }"""


def new_page(ctx, cons):
    page = ctx.new_page()
    page.set_default_timeout(90000)
    page.set_default_navigation_timeout(90000)
    cons.append(Console(page))
    return page


def shot(target, name):
    target.screenshot(path=str(SHOTS / name), timeout=90000)


def drawn_ok(frame, tag):
    d = frame.evaluate(DRAWN)
    w = d['want']
    letters = LETTERS[:w['marks']]
    if d['form'] == 'route':
        C.ok(d['blocks'] == w['blocks'] and d['bars'] == w['bars'] and d['start'] == 1 and d['flag'] == 1, f'{tag}: every block and barrier, the dot and the flag are drawn ({d["blocks"]}/{w["blocks"]} blocks, {d["bars"]}/{w["bars"]} barriers)')
    else:
        C.ok(d['wires'] == w['wires'] and d['asked'] == 1, f'{tag}: every wire is drawn and the asked number is ringed ({d["wires"]}/{w["wires"]}, {d["asked"]} ringed)')
    C.ok(d['marks'] == letters and d['options'] == letters, f'{tag}: the letters on the plate and the options agree ({d["marks"]!r}, {d["options"]!r})')
    C.ok(d['square'] and d['inside'], f'{tag}: the plate is square and inside its stage ({d["width"]:.0f} px)')
    return d


def pixels_ok(frame, tag):
    ok, s = non_blank(frame.locator('svg.ex-routes-plate').first.screenshot(timeout=90000), min_distinct=3, max_top=0.995)
    C.ok(ok, f'{tag}: the plate is painted ({s})')


def answer_keyboard(page, frame, tag):
    key = frame.evaluate('() => __harness.key')
    page.keyboard.press(LETTERS[key].lower())
    frame.wait_for_function(STATE, arg='reveal')
    r = frame.evaluate("""() => ({ last: __harness.last, path: document.querySelectorAll('.ex-routes-path, .ex-routes-hiwire').length,
        ring: document.querySelectorAll('.ex-routes-ring.is-key').length,
        verdict: document.querySelector('.ex-routes-verdict').hidden ? '' : document.querySelector('.ex-routes-verdict').textContent })""")
    C.ok(r['last']['result']['correct'] is True and r['last']['source'] == 'key', f'{tag}: a right answer by its letter key scores right ({r["last"]["result"]}, {r["last"]["source"]})')
    C.ok(r['path'] >= 1 and r['ring'] == 1 and r['verdict'].startswith('✓'), f'{tag}: the reveal draws the solution and rings its letter ({r["verdict"]!r})')


def answer_pointer(page, frame, tag, tap=False):
    key, n = frame.evaluate('() => [__harness.key, __harness.item.nOptions]')
    cell = frame.locator('.hx-grid .px-choice').nth((key + 1) % n)
    (cell.tap if tap else cell.click)()
    frame.wait_for_function(STATE, arg='reveal')
    r = frame.evaluate('() => __harness.last')
    C.ok(r['result']['correct'] is False and r['source'] == 'pointer', f'{tag}: a wrong answer by pointer scores wrong ({r["result"]}, {r["source"]})')
    marks = frame.evaluate("() => Array.from(document.querySelectorAll('.hx-grid .px-choice')).map((b) => b.className)")
    C.ok(any('is-wrong' in m for m in marks) and any('is-missed' in m for m in marks), f'{tag}: the grid marks the wrong pick and the missed answer')
    caps = frame.evaluate("() => { const it = __harness.item; return PX.ex.view('routes').steps(it, __harness.last.response).map((s) => s.caption); }")
    want = 'more' if frame.evaluate('() => __harness.item.form') == 'route' else 'is where wire'
    C.ok(any(want in c for c in caps), f'{tag}: show me after a wrong letter explains it ({caps[-1]!r})')


def show_me(frame, tag, page=None, click=None):
    before = frame.evaluate('() => __harness.played.finished')
    if click is not None:
        click.click()
    elif page is not None:
        page.keyboard.press('s')
    else:
        frame.evaluate('() => { __harness.showMe(); }')
    frame.wait_for_function('(n) => __harness.played.finished > n && __harness.state === "reveal"', arg=before)
    left = frame.evaluate("() => ({ ring: document.querySelectorAll('.ex-routes-ring.is-key').length, other: document.querySelectorAll('.is-other').length, corr: document.querySelectorAll('.ex-routes-corrline').length, verdict: !document.querySelector('.ex-routes-verdict').hidden })")
    C.ok(left['ring'] == 1 and left['other'] == 0 and left['corr'] == 0 and left['verdict'], f'{tag}: show me ran to the end and the reveal is back ({left})')


def desktop_and_phone(b, cons):
    for vp, tag, kw in [((1366, 768), '1366', {}), ((412, 880), '412', {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True})]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, **kw)
        page = new_page(ctx, cons)
        phone = tag == '412'
        for case, params, seed in CASES:
            for theme in ('light', 'dark'):
                name = f'routes_{case}_{tag}_{theme}'
                page.goto(file_url('tests/dev/harness.html', ex='routes', seed=seed, p=params, fast=1, theme=theme))
                page.wait_for_function(READY)
                drawn_ok(page, name)
                pixels_ok(page, name)
                if phone:
                    sw = page.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
                    C.ok(sw[0] <= sw[1], f'{name}: no horizontal scroll ({sw})')
                shot(page, name + '.png')
                if theme == 'light':
                    answer_keyboard(page, page, name)
                    shot(page, name + '_reveal.png')
                    show_me(page, name, page=page)
                    page.keyboard.press('Space')  # next
                    page.wait_for_function(READY)
                    answer_pointer(page, page, name, tap=phone)
                    shot(page, name + '_wrong.png')
                    show_me(page, name + ' (Show me button)', click=page.locator('.hx-feedback-actions .px-btn').first)
                else:
                    page.evaluate('() => __harness.answer(false)')
                    page.wait_for_function(STATE, arg='reveal')
                    shot(page, name + '_reveal.png')
                errs = page.evaluate('() => __harness.errors')
                C.ok(not errs, f'{name}: no harness errors ({errs})')
        ctx.close()


def plate_taps_and_speed(b, cons):
    ctx = b.new_context(viewport={'width': 412, 'height': 880}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = new_page(ctx, cons)
    for params, seed in (('field:4,traps:1', 9), ('field:0,traps:0', 2)):
        page.goto(file_url('tests/dev/harness.html', ex='routes', seed=seed, p=params, fast=1))
        page.wait_for_function(READY)
        key = page.evaluate('() => __harness.key')
        page.locator(f'.ex-routes-marks [data-opt="{key}"] .ex-routes-disc').tap()
        page.wait_for_function(STATE, arg='reveal')
        r = page.evaluate('() => __harness.last')
        C.ok(r['result']['correct'] is True and r['response'] == key, f'a tap on letter {LETTERS[key]} on the plate ({params}) answers through the grid ({r["result"]}, {r["response"]})')
    ctx.close()
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = new_page(ctx, cons)
    out = {}
    for rm in (0, 1):
        page.goto(file_url('tests/dev/harness.html', ex='routes', seed=8, p='field:5,traps:1', rm=rm))
        page.wait_for_function(READY)
        key = page.evaluate('() => __harness.key')
        page.locator('.hx-grid .px-choice').nth((key + 1) % 4).click()
        page.wait_for_function(STATE, arg='reveal')
        before = page.evaluate('() => __harness.played.finished')
        page.evaluate('() => { __harness.showMe(); }')
        page.wait_for_function("() => document.querySelectorAll('.ex-routes-corrline').length > 0", timeout=60000)
        shot(page, f'routes_showme_corridor_1366{"_rm" if rm else ""}.png')
        page.wait_for_function("() => document.querySelectorAll('.ex-routes-path.is-other').length > 0", timeout=60000)
        shot(page, f'routes_showme_other_1366{"_rm" if rm else ""}.png')
        page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=60000)
        out['rm' if rm else 'normal'] = round(page.evaluate('() => __harness.played.plannedMs') / 1000, 2)
    C.ok(5 <= out['normal'] <= 14, f'show me plans 5–14 s ({out})')
    C.ok(out['rm'] < out['normal'], f'reduced motion makes show me shorter ({out})')
    # wires: show me traces the asked wire, ringing its crossings
    page.goto(file_url('tests/dev/harness.html', ex='routes', seed=3, p='field:1,traps:2'))
    page.wait_for_function(READY)
    page.evaluate('() => __harness.answer(true)')
    page.wait_for_function(STATE, arg='reveal')
    before = page.evaluate('() => __harness.played.finished')
    page.evaluate('() => { __harness.showMe(); }')
    page.wait_for_function("() => document.querySelectorAll('.ex-routes-ring.is-cross').length > 0", timeout=60000)
    shot(page, 'routes_showme_wires_1366.png')
    page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=60000)
    C.ok(True, 'show me on wires traces the asked wire and rings its crossings')
    # pause, step and replay
    page.goto(file_url('tests/dev/harness.html', ex='routes', seed=6, p='field:3,traps:0'))
    page.wait_for_function(READY)
    page.evaluate('() => __harness.answer(true)')
    page.wait_for_function(STATE, arg='reveal')
    page.keyboard.press('s')
    page.wait_for_function(STATE, arg='showme')
    page.keyboard.press('Space')
    page.wait_for_timeout(400)
    paused = page.locator('.hx-player-buttons .px-btn').first.inner_text()
    C.ok('Resume' in paused, f'Space pauses show me ({paused!r})')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('r')
    page.wait_for_function(STATE, arg='reveal', timeout=60000)
    C.ok(True, 'pause, step and replay, then show me ends')
    # the Watch demo: a barrier drops onto the route, the route goes round past the key
    page.goto(file_url('tests/dev/harness.html', ex='routes', seed=15, p='field:2,traps:0'))
    page.wait_for_function(READY)
    before = page.evaluate('() => __harness.played.finished')
    page.evaluate('() => { __harness.demo(); }')
    page.wait_for_function("() => document.querySelectorAll('.ex-routes-bar.is-new').length === 1", timeout=60000)
    shot(page, 'routes_demo_drop_1366.png')
    page.wait_for_function('(n) => __harness.played.finished > n && __harness.state !== "showme"', arg=before, timeout=90000)
    cap = page.locator('.hx-caption').inner_text()
    C.ok(len(cap) > 10, f'the demo plays to the end with captions ({cap!r})')
    left = page.evaluate("() => ({ bars: document.querySelectorAll('.ex-routes-bar').length, want: __harness.item.closed.length, fresh: document.querySelectorAll('.ex-routes-bar.is-new').length, rings: document.querySelectorAll('.ex-routes-ring').length, paths: document.querySelectorAll('.ex-routes-path').length, focus: document.querySelectorAll('.px-choice.ex-focus').length })")
    C.ok(left['bars'] == left['want'] and left['fresh'] == 0 and left['rings'] == 0 and left['paths'] == 0 and left['focus'] == 0, f'after the demo the item is as it was ({left})')
    ctx.close()
    return out


def assist_and_rules(b, cons):
    ctx = b.new_context(viewport={'width': 412, 'height': 880}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = new_page(ctx, cons)
    page.goto(file_url('tests/dev/harness.html', ex='routes', seed=31, p='field:2,traps:0', assist=1, fast=1))
    page.wait_for_function(READY)
    a = page.evaluate("() => ({ assist: document.querySelectorAll('.ex-routes-path.is-assist').length, caption: document.querySelector('.ex-caption').textContent })")
    C.ok(a['assist'] == 1 and 'first block' in a['caption'], f'Try 1 (assist): the route\'s first block is drawn ({a})')
    shot(page, 'routes_assist_412_light.png')
    figs = page.evaluate("""() => { const v = PX.ex.view('routes'), out = []; const host = document.createElement('div'); host.style.cssText = 'display:flex;gap:8px;background:#fff;padding:8px'; host.id = 'rulefigs'; document.body.prepend(host);
        for (const f of ['map', 'route', 'letters', 'wires']) { const el = document.createElement('div'); el.className = 'pl-rule-fig'; el.style.cssText = 'width:96px;height:96px;border:1px solid #ccc'; host.appendChild(el); v.drawRule(el, f, {}); out.push(el.querySelectorAll('path, rect, circle, text').length); }
        return out; }""")
    C.ok(all(n > 5 for n in figs), f'the rules card draws its four pictures ({figs})')
    page.locator('#rulefigs').screenshot(path=str(SHOTS / 'routes_rules.png'))
    still = page.evaluate('() => document.querySelectorAll(".ex-routes-stem svg.ex-routes-plate .ex-routes-letter").length')
    C.ok(still == 4, f'drawing the rules card leaves the item on the plate alone ({still} letters)')
    ctx.close()


def sandboxed(b, cons):
    for case, params, seed in CASES[:2] + CASES[2:]:
        doc = harness_single('routes', {'seed': seed, 'p': params, 'fast': True})
        host = srcdoc_host(f'harness_routes_{case}', doc)
        ctx = b.new_context(viewport={'width': 1366, 'height': 768})
        page = new_page(ctx, cons)
        page.goto(host.as_uri())
        fr = child_frame(page)
        fr.wait_for_function(READY)
        env = fr.evaluate('() => ({ origin: String(self.origin), href: location.href })')
        C.ok(env['origin'] == 'null' and env['href'] == 'about:srcdoc', f'srcdoc {case}: runs in a sandboxed srcdoc frame ({env})')
        drawn_ok(fr, f'srcdoc {case}')
        pixels_ok(fr, f'srcdoc {case}')
        fr.locator('.hx-goal').click()
        answer_keyboard(page, fr, f'srcdoc {case}')
        show_me(fr, f'srcdoc {case}', page=page)
        shot(page, f'routes_{case}_srcdoc.png')
        errs = fr.evaluate('() => __harness.errors')
        C.ok(not errs, f'srcdoc {case}: no harness errors ({errs})')
        ctx.close()


def main():
    cons = []
    with sync_playwright() as p:
        b = launch(p)
        desktop_and_phone(b, cons)
        times = plate_taps_and_speed(b, cons)
        assist_and_rules(b, cons)
        sandboxed(b, cons)
        b.close()
    errors = [e for c in cons for e in c.errors()]
    C.ok(not errors, f'no console errors ({errors[:5]})')
    warnings = [w for c in cons for w in c.warnings()]
    return C.summary({'showMeSeconds': times, 'warnings': warnings[:10], 'screenshots': sorted(p.name for p in SHOTS.glob('routes_*.png'))})


if __name__ == '__main__':
    sys.exit(main())
