"""E2E: the dev harness with Pattern Memory (PR-4).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_patterns.py   (two browser slots per machine)

1. the exposure: the filled squares show as a steady display for 3 s (timed by the view from the
   paint timestamp; checked on the view's own measurement), then the grid is empty and the answer
   clock starts; the marking time runs as a bar, hidden during the exposure
2. desktop 1366 × 768 and phone 412 × 880 (DPR 2, touch), light and dark, three grid sizes: a
   right answer by keyboard (arrow keys, Space, Enter) and a wrong one by pointer (taps on the
   phone, then Confirm) score as expected; squares are ≥ 44 px; reveal marks found, missed and
   extra squares; show me runs to the end; no horizontal scroll on the phone
3. show me at normal speed: 2–4 s, shorter with reduced motion; the worked example plays
4. the harness inlined into a sandboxed srcdoc iframe renders and plays by keyboard
5. strokes (round 3 of the first session's fresh-player run): a mouse drag paints the squares it crosses, a
   drag that starts on a marked square clears, one fast move fills the squares between, a corner graze paints
   nothing, a click still toggles one square, and the answer is the painted squares, scored by cells; on a
   touch phone (real touch events) a finger drag paints without scrolling the page, and the grid takes
   drags only while squares can be marked (touch-action)
6. no console errors anywhere
7. v1.3 part 2, the tutorial in the app (a practised Pattern Memory, Watch and Try at 390 x 844 on a touch phone): the
   worked example shows the pattern on the Look screen (the words "Look", no marking bar or Confirm), then the marking
   screen (its words, the bar with Confirm, the counter following the example's marks); in the tutorial's items the
   phase words sit in the plate's label (the heading line is visually hidden, still in the page for screen readers);
   Try's Confirm is on the screen within 90 px of a scored item's (the rest is the Watch, Try, Go header)
Screenshots: tests/e2e/out/patterns/<name>.png """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, child_frame, file_url, harness_single, launch, non_blank, srcdoc_host
from play import boot, go

C = Checks('harness_patterns')
EX = 'patterns'
DIR = OUT / EX
DIR.mkdir(parents=True, exist_ok=True)
READY = "() => window.__harness && __harness.state === 'respond'"
STATE = "(s) => window.__harness && __harness.state === s"
LEVELS = [('3x3', 'size:0,regularity:0'), ('4x5', 'size:3,regularity:1'), ('6x6', 'size:6,regularity:2')]


def shot(target, name):
    target.screenshot(path=str(DIR / name))


def grid_state(frame):
    return frame.evaluate("""() => ({ filled: document.querySelectorAll('.pm-cell.is-filled').length, marked: document.querySelectorAll('.pm-cell.is-marked').length,
        k: __harness.item ? __harness.item.k : null, cell: (() => { const r = document.querySelector('.pm-sq'); const b = r && r.getBoundingClientRect(); return b ? Math.round(Math.min(b.width, b.height)) : 0; })(),
        timer: (() => { const e = document.querySelector('.ex-patterns .pr-timer'); return e ? { hidden: e.hidden, cls: e.className, dur: e.firstChild.style.animationDuration } : null; })() })""")


def mark_by_keys(page, frame, ids):
    """Move the cursor (it starts at square 0) to each id and press Space."""
    cols = frame.evaluate('() => __harness.item.cols')
    r = c = 0
    for i in ids:
        tr, tc = divmod(i, cols)
        for _ in range(abs(tr - r)):
            page.keyboard.press('ArrowDown' if tr > r else 'ArrowUp')
        for _ in range(abs(tc - c)):
            page.keyboard.press('ArrowRight' if tc > c else 'ArrowLeft')
        r, c = tr, tc
        page.keyboard.press('Space')


def answer_keyboard(page, frame, tag):
    key = frame.evaluate('() => __harness.key')
    mark_by_keys(page, frame, key)
    g = grid_state(frame)
    C.ok(g['marked'] == len(key), f'{tag}: the arrow keys and Space mark squares ({g["marked"]} of {len(key)})')
    page.keyboard.press('Enter')
    frame.wait_for_function(STATE, arg='reveal', timeout=10000)
    r = frame.evaluate('() => __harness.last')
    C.ok(r['result']['correct'] is True and r['response'] == key, f'{tag}: a right answer by keyboard scores right ({r["result"]})')
    C.ok(r['rtMs'] >= 0, f'{tag}: the answer clock ran from the empty grid ({r["rtMs"]} ms)')


def answer_pointer(page, frame, tag, tap=False):
    it = frame.evaluate('() => ({ key: __harness.key, n: __harness.item.rows * __harness.item.cols })')
    extra = next(i for i in range(it['n']) if i not in it['key'])
    cells = frame.locator('.pm-cell')
    act = (lambda loc: loc.tap()) if tap else (lambda loc: loc.click())
    for i in it['key'][1:] + [extra]:
        act(cells.nth(i))
    act(frame.locator('.pm-actions .px-btn'))
    frame.wait_for_function(STATE, arg='reveal', timeout=10000)
    r = frame.evaluate('() => __harness.last')
    C.ok(r['result']['correct'] is False and r['result']['detail']['misses'] == 1 and r['result']['detail']['falseAlarms'] == 1,
         f'{tag}: a wrong answer by pointer scores wrong ({r["result"]})')
    marks = frame.evaluate("() => ({ miss: document.querySelectorAll('.pm-cell.is-miss').length, extra: document.querySelectorAll('.pm-cell.is-extra').length, hit: document.querySelectorAll('.pm-cell.is-hit').length })")
    C.ok(marks['miss'] == 1 and marks['extra'] == 1 and marks['hit'] == len(it['key']) - 1, f'{tag}: reveal marks found, missed and extra squares ({marks})')


def show_me(frame, tag, page):
    before = frame.evaluate('() => __harness.played.finished')
    page.keyboard.press('s')
    frame.wait_for_function('(n) => __harness.played.finished > n && __harness.state === "reveal"', arg=before, timeout=90000)
    C.ok(True, f'{tag}: show me ran to the end ({frame.evaluate("() => __harness.played.ms")} ms)')


def exposure_check(b, cons):
    """The exposure, checked without screenshots during it (they would stall frames)."""
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = ctx.new_page()
    cons.append(Console(page))
    for seed in (2, 3):
        page.goto(file_url('tests/dev/harness.html', ex=EX, seed=seed, p='size:2,regularity:1', fast=1))
        page.wait_for_function(STATE, arg='ready', timeout=30000)
        page.wait_for_timeout(400)
        g = grid_state(page)
        C.ok(g['filled'] == g['k'] and g['timer']['hidden'], f'exposure {seed}: the {g["k"]} filled squares show, no bar yet ({g})')
        page.wait_for_function(READY, timeout=10000)
        g = grid_state(page)
        ex = page.evaluate("() => PX.ex.view('patterns').exposure()")
        C.ok(g['filled'] == 0 and g['timer'] and not g['timer']['hidden'] and 'is-running' in g['timer']['cls'], f'exposure {seed}: then the grid is empty and the marking bar runs ({g})')
        C.ok(ex and 2990 <= ex['swapMs'] <= 3060, f'exposure {seed}: the pattern shows for 3 s (swap at {ex})')
        # A frame gap over 100 ms during the exposure (a stall, a hidden tab) marks the trial as
        # stuttered (void). On a loaded build machine gaps happen; the flag must match the gap.
        C.ok(ex and ex['stutter'] == (ex['maxGapMs'] > 100), f'exposure {seed}: the stutter flag matches the largest frame gap ({ex})')
    ctx.close()


def desktop_and_phone(b, cons):
    for vp, tag, kw in [((1366, 768), '1366', {}), ((412, 880), '412', {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True})]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, **kw)
        page = ctx.new_page()
        cons.append(Console(page))
        phone = tag == '412'
        for lv, p in LEVELS:
            for theme in ('light', 'dark'):
                name = f'{EX}_{lv}_{tag}_{theme}'
                page.goto(file_url('tests/dev/harness.html', ex=EX, seed=9, p=p, fast=1, theme=theme))
                page.wait_for_function(STATE, arg='ready', timeout=30000)
                page.wait_for_timeout(300)
                shot(page, name + '_look.png')  # (a screenshot may stall a frame: not used for timing)
                ok, s = non_blank(page.locator('.pm-stage').screenshot(), min_distinct=5, max_top=0.97)
                C.ok(ok, f'{name}: the pattern shows ({s})')
                page.wait_for_function(READY, timeout=10000)
                g = grid_state(page)
                C.ok(g['cell'] >= 44, f'{name}: squares are at least 44 px ({g["cell"]} px)')
                shot(page, name + '.png')
                if phone:
                    sw = page.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
                    C.ok(sw[0] <= sw[1], f'{name}: no horizontal scroll ({sw})')
                if theme == 'light':
                    answer_keyboard(page, page, name)
                    g = grid_state(page)
                    C.ok(g['timer'] and 'is-stopped' in g['timer']['cls'], f'{name}: the bar stops at reveal ({g["timer"]})')
                    shot(page, name + '_reveal.png')
                    show_me(page, name, page)
                    page.keyboard.press('Space')
                    page.wait_for_function(READY, timeout=15000)
                    answer_pointer(page, page, name, tap=phone)
                    shot(page, name + '_wrong.png')
                errs = page.evaluate('() => __harness.errors')
                C.ok(not errs, f'{name}: no harness errors ({errs})')
        ctx.close()


def normal_speed(b, cons):
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = ctx.new_page()
    cons.append(Console(page))
    times = {}
    for rm in (0, 1):
        page.goto(file_url('tests/dev/harness.html', ex=EX, seed=5, p='size:3,regularity:1', rm=rm))
        page.wait_for_function(READY, timeout=60000)
        page.keyboard.press('Enter')  # nothing marked: wrong
        page.wait_for_function(STATE, arg='reveal', timeout=10000)
        before = page.evaluate('() => __harness.played.finished')
        page.keyboard.press('s')
        page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=90000)
        times['rm' if rm else 'normal'] = round(page.evaluate('() => __harness.played.plannedMs') / 1000, 2)
    C.ok(2.0 <= times['normal'] <= 4.0, f'show me takes 2–4 s ({times})')
    C.ok(times['rm'] < times['normal'], f'reduced motion makes show me shorter ({times})')
    page.goto(file_url('tests/dev/harness.html', ex=EX, seed=1, fast=1))
    page.wait_for_function(READY, timeout=60000)
    before = page.evaluate('() => __harness.played.finished')
    page.evaluate('() => { __harness.demo(); }')
    page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=90000)
    d = page.evaluate("() => ({ seed: __harness.item.seed, want: PX.ex.learn('patterns').demo[0].seed, caption: document.querySelector('.hx-caption').textContent, state: __harness.state })")
    C.ok(d['seed'] == d['want'] and d['caption'], f'the worked example plays the fixed seed with captions ({d})')
    g = grid_state(page)
    C.ok(g['filled'] == 0 and g['marked'] == 0, f'after the worked example the grid is empty again ({g})')
    shot(page, f'{EX}_demo_after.png')
    ctx.close()
    return times


CENTRES = """() => Array.from(document.querySelectorAll('.pm-cell .pm-sq')).map((r) => { const b = r.getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2, b.width]; })"""
MARKED = "() => PX.ex.view('patterns').marked()"


def strokes(b, cons):
    # the mouse, on a desktop
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = ctx.new_page()
    cons.append(Console(page))
    page.goto(file_url('tests/dev/harness.html', ex=EX, seed=4, p='size:6,regularity:1', fast=1))
    page.wait_for_function(READY, timeout=60000)
    cols = page.evaluate('() => __harness.item.cols')
    c = page.evaluate(CENTRES)
    m = page.mouse
    m.move(c[0][0], c[0][1]); m.down(); m.move(c[3][0], c[3][1], steps=8); m.up()
    C.ok(page.evaluate(MARKED) == [0, 1, 2, 3], f'strokes: a drag along the first row paints the four squares it crosses ({page.evaluate(MARKED)})')
    C.ok(page.evaluate("document.querySelector('.pm-count').textContent") == 'Marked: 4', 'strokes: the counter follows the stroke')
    m.move(c[1][0], c[1][1]); m.down(); m.move(c[3][0], c[3][1], steps=6); m.up()
    C.ok(page.evaluate(MARKED) == [0], f'strokes: a drag that starts on a marked square clears the squares it crosses ({page.evaluate(MARKED)})')
    a, z = cols, cols + 4  # the second row, one move event from its first to its fifth square
    m.move(c[a][0], c[a][1]); m.down(); m.move(c[z][0], c[z][1], steps=1); m.up()
    C.ok(page.evaluate(MARKED) == [0] + list(range(a, z + 1)), f'strokes: one fast move fills the squares between ({page.evaluate(MARKED)})')
    # a graze along the line between the third and fourth rows, starting on a marked square of the third row's end
    r3 = 2 * cols
    page.evaluate('(ids) => ids.forEach((i) => document.querySelectorAll(".pm-cell")[i].dispatchEvent(new MouseEvent("click", { bubbles: true })))', [r3])
    before = page.evaluate(MARKED)
    gap_y = (c[r3][1] + c[r3 + cols][1]) / 2
    m.move(c[r3 + 2][0], gap_y); m.down(); m.move(c[r3 + 4][0], gap_y, steps=6); m.up()
    C.ok(page.evaluate(MARKED) == before, f'strokes: a stroke in the gap between rows paints nothing ({page.evaluate(MARKED)})')
    page.locator('.pm-cell').nth(r3 + 5).click()
    page.wait_for_timeout(50)
    after_click = page.evaluate(MARKED)
    C.ok(after_click == sorted(before + [r3 + 5]), f'strokes: a click toggles one square, once ({after_click})')
    page.locator('.pm-cell').nth(r3 + 5).click()
    page.wait_for_timeout(50)
    C.ok(page.evaluate(MARKED) == before, 'strokes: a second click unmarks it')
    want = page.evaluate(MARKED)
    page.locator('.pm-actions .px-btn').click()
    page.wait_for_function(STATE, arg='reveal', timeout=10000)
    r = page.evaluate('() => __harness.last')
    key = page.evaluate('() => __harness.key')
    hits = len(set(want) & set(key))
    C.ok(r['response'] == want and r['result']['detail']['hits'] == hits and r['result']['detail']['falseAlarms'] == len(want) - hits,
         f'strokes: the answer is the painted squares, scored by cells ({r["response"]}; {r["result"]["detail"]})')
    C.ok(page.evaluate("getComputedStyle(document.querySelector('.pm-svg')).touchAction") != 'none', 'strokes: after the answer the grid no longer holds drags')
    ctx.close()
    # a finger, on a touch phone (Chromium touch events through CDP: real pointer events, touch-action applies)
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    cons.append(Console(page))
    page.goto(file_url('tests/dev/harness.html', ex=EX, seed=4, p='size:6,regularity:1', fast=1))
    page.wait_for_function(STATE, arg='ready', timeout=60000)
    page.wait_for_timeout(200)
    ta0 = page.evaluate("getComputedStyle(document.querySelector('.pm-svg')).touchAction")
    page.wait_for_function(READY, timeout=10000)
    ta1 = page.evaluate("getComputedStyle(document.querySelector('.pm-svg')).touchAction")
    C.ok(ta0 != 'none' and ta1 == 'none', f'strokes: the grid takes drags only while squares can be marked ({ta0} → {ta1})')
    cols = page.evaluate('() => __harness.item.cols')
    page.evaluate('() => window.scrollTo(0, 0)')
    c = page.evaluate(CENTRES)
    y0 = page.evaluate('() => scrollY')
    cdp = ctx.new_cdp_session(page)
    def touch(kind, pt):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if pt is None else [{'x': pt[0], 'y': pt[1]}]})
    # down the first column: squares 0, cols, 2·cols, 3·cols
    path = [c[0]] + [[c[0][0], c[0][1] + (c[3 * cols][1] - c[0][1]) * k / 10] for k in range(1, 11)]
    touch('touchStart', path[0])
    for pt in path[1:]:
        touch('touchMove', pt)
        page.wait_for_timeout(16)
    touch('touchEnd', None)
    page.wait_for_timeout(100)
    got = page.evaluate(MARKED)
    C.ok(got == [0, cols, 2 * cols, 3 * cols], f'strokes: a finger drag down the first column paints its four squares ({got})')
    C.ok(page.evaluate('() => scrollY') == y0, f'strokes: and the page does not scroll ({y0} → {page.evaluate("() => scrollY")})')
    page.locator('.pm-cell').nth(1).tap()
    page.wait_for_timeout(80)
    C.ok(page.evaluate(MARKED) == [0, 1, cols, 2 * cols, 3 * cols], f'strokes: a tap still marks one square ({page.evaluate(MARKED)})')
    ctx.close()


def sandboxed(b, cons):
    doc = harness_single(EX, {'seed': 21, 'p': 'size:1,regularity:0', 'fast': True})
    host = srcdoc_host(f'harness_{EX}', doc)
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = ctx.new_page()
    cons.append(Console(page))
    page.goto(host.as_uri())
    fr = child_frame(page)
    fr.wait_for_function(READY, timeout=60000)
    env = fr.evaluate('() => ({ origin: String(self.origin), href: location.href })')
    C.ok(env['origin'] == 'null' and env['href'] == 'about:srcdoc', f'srcdoc: runs in a sandboxed srcdoc frame ({env})')
    fr.locator('.hx-goal').click()
    answer_keyboard(page, fr, 'srcdoc')
    shot(page, f'{EX}_srcdoc.png')
    C.ok(not fr.evaluate('() => __harness.errors'), 'srcdoc: no harness errors')
    ctx.close()


TUT_JS = """() => { const q = (s) => document.querySelector(s), r = (e) => e ? e.getBoundingClientRect() : null;
  const stem = q('.ex-patterns-stem'), ph = q('.pm-phase'), lab = q('.pm-label'), bar = q('.pm-actions'), c = q('.pm-actions .px-btn');
  return { state: window.__play ? __play.state : null, tut: !!(stem && stem.classList.contains('is-tut')), phase: ph ? ph.textContent : null,
    phaseShown: !!(ph && r(ph).height > 2), label: lab ? lab.textContent : null, labelPhase: !!(lab && lab.classList.contains('is-phase')),
    bar: !!(bar && !bar.hidden && r(bar).height > 0), filled: document.querySelectorAll('.pm-cell.is-filled').length,
    marked: document.querySelectorAll('.pm-cell.is-marked').length, counter: (q('.pm-count') || {}).textContent || null,
    confirmTop: c && c.offsetParent ? Math.round(r(c).top + scrollY) : null, confirmBottom: c && c.offsetParent ? Math.round(r(c).bottom) : null, H: innerHeight }; }"""


def until(page, js, ms=20000):
    """Waits for js (a function of the page) to be true; False on time-out."""
    try:
        page.wait_for_function(js, timeout=ms)
        return True
    except Exception:
        return False


def tutorial(b, cons):
    """7. The tutorial in the app (v1.3 part 2): the worked example's Look and marking screens, the phase words in the
    plate's label in the tutorial's items, Try's Confirm near a scored item's."""
    tag = 'tutorial'
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    cons.append(Console(page))
    boot(page, knobs=False)
    page.evaluate("PX.engine.assess.practise(PX.core.store.state, 'patterns', Date.now()); PX.core.store.save()")
    # a scored practice item first: where its Confirm sits
    go(page, {'mode': 'probe', 'exId': 'patterns'})
    page.wait_for_selector('[data-card-box="wtg-offer"]', timeout=8000)
    page.locator('[data-card-box] [data-card="skip"]').first.click()
    ok = until(page, '() => __play.state === "respond"')
    scored = page.evaluate(TUT_JS)
    C.ok(ok and not scored['tut'] and scored['phaseShown'] and scored['label'] == 'Pattern' and scored['bar'] and scored['confirmTop'],
         f"{tag}: a scored item keeps its heading line and the plate's label ({scored})")
    page.evaluate('__play.end()')
    page.wait_for_timeout(400)
    # Watch: the worked example, step by step
    go(page, {'mode': 'watch', 'exId': 'patterns'})
    for _ in range(40):
        rc = page.locator('[data-card-box="wtg-rules"] [data-card="watch"]')
        if rc.count() and rc.first.is_visible():
            rc.first.click()
            break
        page.wait_for_timeout(100)
    ok = until(page, '() => __play.state === "showme" && document.querySelectorAll(".pm-cell.is-filled").length > 0')
    look = page.evaluate(TUT_JS)
    shot(page, f'{EX}_tut_watch_look.png')
    C.ok(ok and look['tut'] and look['label'] == 'Look' and look['labelPhase'] and not look['phaseShown'] and look['phase'] == 'Look' and not look['bar'],
         f"{tag}: while the example's pattern shows: the Look screen, its word in the plate's label, no marking bar or Confirm ({look})")
    page.evaluate('PX.ui.play.current().showmeCmd("step")')
    ok = until(page, '() => document.querySelectorAll(".pm-cell.is-filled").length === 0')
    page.wait_for_timeout(200)
    mark = page.evaluate(TUT_JS)
    shot(page, f'{EX}_tut_watch_empty.png')
    C.ok(ok and mark['label'] == 'Mark the squares that were filled' and mark['labelPhase'] and mark['bar'] and mark['marked'] == 0 and mark['counter'] == 'Marked: 0',
         f'{tag}: once it is gone: the marking screen, the bar with Confirm, nothing marked yet ({mark})')
    page.evaluate('PX.ui.play.current().showmeCmd("step")')
    page.wait_for_timeout(200)
    page.evaluate('PX.ui.play.current().showmeCmd("step")')
    ok = until(page, '() => document.querySelectorAll(".pm-cell.is-marked").length > 0')
    page.wait_for_timeout(300)
    marking = page.evaluate(TUT_JS)
    n = marking['marked']
    C.ok(ok and n > 0 and marking['counter'] == f'Marked: {n}' and marking['bar'] and marking['label'] == 'Mark the squares that were filled',
         f"{tag}: the counter follows the example's marks ({marking})")
    # the example ends: the item is the player's to answer, on the marking screen
    for _ in range(12):
        if page.evaluate('__play.state') == 'respond':
            break
        page.evaluate('PX.ui.play.current().showmeCmd("step")')
        page.wait_for_timeout(250)
    ok = until(page, '() => __play.state === "respond"')
    turn = page.evaluate(TUT_JS)
    C.ok(ok and turn['bar'] and turn['label'] == 'Mark the squares that were filled' and turn['confirmBottom'] is not None and turn['confirmBottom'] <= turn['H'],
         f'{tag}: after the example: the marking screen with Confirm on the screen ({turn})')
    # Try 1: the pattern on the Look screen, then marking; Confirm near a scored item's
    page.evaluate('__play.answer(true).catch(() => 0)')
    until(page, '() => __play.state === "reveal"')
    page.evaluate('__play.next()')
    seen_look, tri = None, None
    for _ in range(300):
        sc = page.locator('[data-card-box="wtg-strategy"] [data-card="try"]')
        if sc.count() and sc.first.is_visible():
            sc.first.click()
        m = page.evaluate(TUT_JS)
        if m['filled'] > 0 and m['tut'] and seen_look is None:
            seen_look = m
            shot(page, f'{EX}_tut_try_look.png')
        if m['state'] == 'respond' and m['tut'] and m['bar']:
            tri = m
            break
        page.wait_for_timeout(50)
    shot(page, f'{EX}_tut_try_mark.png')
    C.ok(seen_look is not None and seen_look['label'] == 'Look' and not seen_look['bar'] and not seen_look['phaseShown'],
         f"{tag}: Try's pattern shows on the Look screen, its word in the plate's label ({seen_look})")
    C.ok(tri is not None and tri['label'] == 'Mark the squares that were filled' and not tri['phaseShown'] and tri['confirmBottom'] <= tri['H']
         and abs(tri['confirmTop'] - scored['confirmTop']) <= 90,
         f"{tag}: Try's marking screen: Confirm on the screen, within 90 px of a scored item's ({tri and tri['confirmTop']} against {scored['confirmTop']})")
    page.evaluate('__play.end && __play.end()')
    ctx.close()


def main():
    cons = []
    with sync_playwright() as p:
        b = launch(p)
        exposure_check(b, cons)
        desktop_and_phone(b, cons)
        times = normal_speed(b, cons)
        strokes(b, cons)
        sandboxed(b, cons)
        tutorial(b, cons)
        b.close()
    errors = [e for c in cons for e in c.errors()]
    C.ok(not errors, f'no console errors ({errors[:5]})')
    return C.summary({'showMeSeconds': times, 'screenshots': sorted(p.name for p in DIR.glob('*.png'))})


if __name__ == '__main__':
    sys.exit(main())
