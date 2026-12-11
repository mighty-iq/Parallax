"""E2E: the dev harness with Pen in mind (EX-24, experimental).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_penmind.py   (two browser slots per machine)

1. desktop 1366 x 768 and phone 412 x 880 (DPR 2, touch), light and dark, a drawing item (four moves, and eight with
   a flip), a crossings item and an end-point item: the dots and the start ring are drawn; a drawing item shows four
   drawings (each its own line, the start ringed) and no dots once asked; a crossings item shows the dots and the
   numbers 0-3; an end-point item has no grid, the ring on the start and a This dot button; a right answer by keyboard
   (a number key; for the end point the arrow keys and Enter) and a wrong one by pointer (a tap on the phone; the end
   point: two taps on a dot) score as expected; the reveal draws the line (crossings ringed, the stop squared, a wrong
   dot crossed); show me runs to the end; no horizontal scroll
2. real speed: while the moves play the card shows one move at a time, nothing can be answered, a drawing item's grid
   is not laid out and a count item's numbers are veiled, and no line is drawn; the view's own timing (exposure()) is
   within 60 ms of its plan without a stutter; show me after a wrong drawing dashes where it differs; reduced motion
   makes show me shorter; pause, step and replay work; the Watch demo plays to the end and leaves the question up
3. Try 1's assist draws the first move as it shows and its caption names it; the rules card's three pictures draw
3b. a fresh player's findings: the dots stay still when the question comes; a drawing item's legend (ring: start,
   square: stop) shows with the drawings and not while the moves play; a tap or click 2 px past a card's frame answers
   that card (the cards' boxes meet); show me after a wrong answer opens on the answer
4. the harness inlined into a sandboxed srcdoc iframe renders and plays by keyboard
5. no console errors anywhere
Screenshots: tests/e2e/out/penmind/penmind_<case>_<viewport>_<theme>[_look|_reveal|_wrong].png """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, child_frame, file_url, harness_single, launch, non_blank, srcdoc_host

C = Checks('harness_penmind')
SHOTS = OUT / 'penmind'
SHOTS.mkdir(parents=True, exist_ok=True)
READY = "() => window.__harness && __harness.state === 'respond'"
STATE = "(s) => window.__harness && __harness.state === s"
CASES = [('shape', 'moves:0,pace:0,lattice:0', 'shape', 5), ('shapelong', 'moves:4,pace:2,lattice:2', 'shape', 3),
         ('cross', 'moves:2,pace:1,lattice:1', 'cross', 5), ('where', 'moves:1,pace:1,lattice:2', 'where', 9)]

DRAWN = """() => {
  const it = __harness.item, v = it.params.variant, vis = (el) => !!el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
  const stage = document.querySelector('.ex-penmind-stage'), grid = document.querySelector('.hx-grid .px-choices');
  const r = stage.getBoundingClientRect();
  return {
    v, dots: document.querySelectorAll('.ex-penmind-svg .ex-penmind-dot').length, want: it.L * it.L,
    start: document.querySelectorAll('.ex-penmind-svg .ex-penmind-start').length, boardShown: vis(stage), square: Math.abs(r.width - r.height) < 1.5 || !vis(stage),
    options: Array.from(document.querySelectorAll('.hx-grid .px-choice')).map((c) => ({ line: c.querySelectorAll('.ex-penmind-path').length, start: c.querySelectorAll('.ex-penmind-start').length, text: c.textContent.trim(), shown: vis(c) })),
    gridShown: vis(grid), here: vis(document.querySelector('.ex-penmind-here')), ask: document.querySelector('.ex-penmind-ask').textContent,
    lines: document.querySelectorAll('.ex-penmind-svg .ex-penmind-path').length, cursor: document.querySelector('.ex-penmind-stem').getAttribute('data-cursor'),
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
    C.ok(d['dots'] == d['want'] and d['start'] == 1, f'{tag}: every dot and the start ring are drawn ({d["dots"]}/{d["want"]}, {d["start"]})')
    C.ok(d['lines'] == 0, f'{tag}: no line is drawn while the question is up ({d["lines"]})')
    if d['v'] == 'shape':
        C.ok(not d['boardShown'] and d['gridShown'] and len(d['options']) == 4 and all(o['line'] == 1 and o['start'] == 1 and o['shown'] for o in d['options']),
             f'{tag}: four drawings, each with its line and the start ringed, in place of the dots ({d["options"]})')
    elif d['v'] == 'cross':
        C.ok(d['boardShown'] and d['square'] and [o['text'][-1:] for o in d['options']] == ['0', '1', '2', '3'] and all(o['shown'] for o in d['options']), f'{tag}: the dots and the numbers 0-3 ({[o["text"] for o in d["options"]]})')
    else:
        C.ok(d['boardShown'] and d['square'] and not d['options'] and d['here'] and d['cursor'] == ','.join(str(x) for x in frame.evaluate('() => __harness.item.start')), f'{tag}: the dots, no grid, the ring on the start and This dot ({d["cursor"]}, {d["here"]})')
    C.ok(len(d['ask']) > 10, f'{tag}: the question is asked ({d["ask"]!r})')
    return d


def pixels_ok(frame, tag, v):
    sel = '.hx-grid .px-choice' if v == 'shape' else 'svg.ex-penmind-svg'
    ok, s = non_blank(frame.locator(sel).first.screenshot(timeout=90000), min_distinct=3, max_top=0.995)
    C.ok(ok, f'{tag}: painted ({s})')


def keys_to(page, frame, target):
    cur = [int(x) for x in frame.evaluate("() => document.querySelector('.ex-penmind-stem').getAttribute('data-cursor')").split(',')]
    for _ in range(abs(target[0] - cur[0])):
        page.keyboard.press('ArrowRight' if target[0] > cur[0] else 'ArrowLeft')
    for _ in range(abs(target[1] - cur[1])):
        page.keyboard.press('ArrowDown' if target[1] > cur[1] else 'ArrowUp')


def answer_keyboard(page, frame, tag):
    it = frame.evaluate('() => __harness.item')
    if it['params']['variant'] == 'where':
        keys_to(page, frame, [it['key']['x'], it['key']['y']])
        page.keyboard.press('Enter')
    else:
        page.keyboard.press(str(it['key'] + 1))
    frame.wait_for_function(STATE, arg='reveal')
    r = frame.evaluate("""() => ({ last: __harness.last, lines: document.querySelectorAll('.ex-penmind-svg .ex-penmind-path').length,
        meets: document.querySelectorAll('.ex-penmind-svg .ex-penmind-meet').length, ends: document.querySelectorAll('.ex-penmind-svg .ex-penmind-end').length,
        verdict: document.querySelector('.ex-penmind-verdict').hidden ? '' : document.querySelector('.ex-penmind-verdict').textContent })""")
    want = 'keys' if it['params']['variant'] == 'where' else 'key'
    C.ok(r['last']['result']['correct'] is True and (r['last']['source'] == want or r['last']['source'] == 'view'), f'{tag}: a right answer by keyboard scores right ({r["last"]["result"]}, {r["last"]["source"]})')
    v = it['params']['variant']
    if v == 'cross':
        C.ok(r['lines'] == 1 and r['meets'] == it['key'] and r['verdict'].startswith('✓'), f'{tag}: the reveal draws the line and rings each crossing ({r["meets"]} of {it["key"]}; {r["verdict"]!r})')
    elif v == 'where':
        C.ok(r['lines'] == 1 and r['ends'] == 1 and r['verdict'].startswith('✓'), f'{tag}: the reveal draws the line and squares the stop ({r["verdict"]!r})')
    else:
        C.ok(r['verdict'].startswith('✓ Drawing'), f'{tag}: the verdict names the drawing ({r["verdict"]!r})')


def answer_pointer(page, frame, tag, tap=False):
    it = frame.evaluate('() => __harness.item')
    v = it['params']['variant']
    if v == 'where':
        k, L = it['key'], it['L']
        tx, ty = (k['x'] + 2) % L, k['y']
        if [tx, ty] == it['start']:
            tx = (tx + 1) % L
        box = frame.locator('svg.ex-penmind-svg').bounding_box()
        s = box['width'] / (100 * (L - 1) + 100)
        x, y = box['x'] + (50 + 100 * tx) * s, box['y'] + (50 + 100 * ty) * s
        for _ in range(2):
            if tap:
                page.touchscreen.tap(x, y)
            else:
                page.mouse.click(x, y)
            page.wait_for_timeout(120)
    else:
        cell = frame.locator('.hx-grid .px-choice').nth((it['key'] + 1) % 4)
        (cell.tap if tap else cell.click)()
    frame.wait_for_function(STATE, arg='reveal')
    r = frame.evaluate("() => ({ last: __harness.last, x: document.querySelectorAll('.ex-penmind-svg .ex-penmind-x').length })")
    C.ok(r['last']['result']['correct'] is False, f'{tag}: a wrong answer by {"tap" if tap else "pointer"} scores wrong ({r["last"]["result"]}, {r["last"]["source"]})')
    if v == 'where':
        C.ok(r['x'] == 1, f'{tag}: the wrong dot is crossed ({r["x"]})')
    else:
        marks = frame.evaluate("() => Array.from(document.querySelectorAll('.hx-grid .px-choice')).map((b) => b.className)")
        C.ok(any('is-wrong' in m for m in marks) and any('is-missed' in m for m in marks), f'{tag}: the grid marks the wrong pick and the missed answer')


def show_me(frame, tag, page=None, click=None):
    before = frame.evaluate('() => __harness.played.finished')
    if click is not None:
        click.click()
    elif page is not None:
        page.keyboard.press('s')
    else:
        frame.evaluate('() => { __harness.showMe(); }')
    frame.wait_for_function('(n) => __harness.played.finished > n && __harness.state === "reveal"', arg=before)
    left = frame.evaluate("() => ({ pens: document.querySelectorAll('.ex-penmind-over').length, tracing: document.querySelectorAll('.is-tracing').length, phase: document.querySelector('.ex-penmind-stem').getAttribute('data-phase') })")
    C.ok(left['pens'] == 0 and left['tracing'] == 0 and left['phase'] == 'reveal', f'{tag}: show me ran to the end and left the reveal ({frame.evaluate("() => __harness.played.ms")} ms; {left})')


def desktop_and_phone(b, cons):
    for vp, tag, kw in [((1366, 768), '1366', {}), ((412, 880), '412', {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True})]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, **kw)
        page = new_page(ctx, cons)
        phone = tag == '412'
        for case, params, v, seed in CASES:
            for theme in ('light', 'dark'):
                name = f'penmind_{case}_{tag}_{theme}'
                page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=seed, p=params, v=v, fast=1, theme=theme))
                page.wait_for_function(READY)
                drawn_ok(page, name)
                pixels_ok(page, name, v)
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


LOOK = """() => { const it = __harness.item, g = document.querySelector('.hx-grid .px-choices');
  return { state: __harness.state, phase: document.querySelector('.ex-penmind-stem').getAttribute('data-phase'), arrow: document.querySelector('.ex-penmind-arrow').textContent,
    count: document.querySelector('.ex-penmind-count').textContent, lines: document.querySelectorAll('.ex-penmind-svg .ex-penmind-path').length,
    nogrid: !!g && getComputedStyle(g).display === 'none', veiled: !!g && Array.from(g.querySelectorAll('.px-choice')).every((c) => getComputedStyle(c).visibility === 'hidden'),
    moves: it.moves.map((m) => PX.ex.get('penmind').lib.arrowOf(m) + PX.ex.get('penmind').lib.lenOf(m)) }; }"""


def real_speed(b, cons):
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = new_page(ctx, cons)
    out = {}
    # a drawing item at 0.8 s a move: one move at a time, nothing to answer, no grid laid out, no line
    page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=21, p='moves:0,pace:3,lattice:0', v='shape'))
    page.wait_for_function("() => window.__harness && document.querySelector('.ex-penmind-arrow') && document.querySelector('.ex-penmind-arrow').textContent !== ''")
    look = page.evaluate(LOOK)
    C.ok(look['state'] != 'respond' and look['phase'] == 'look' and look['nogrid'] and look['lines'] == 0 and (look['arrow'] + look['count']) in look['moves'],
         f'while the moves play: one move on the card, nothing to answer, the drawings not laid out, no line ({look})')
    shot(page, 'penmind_look_1366_light.png')
    seen = set()
    while page.evaluate('() => __harness.state') != 'respond':
        a = page.evaluate("() => document.querySelector('.ex-penmind-arrow').textContent + document.querySelector('.ex-penmind-count').textContent")
        if a:
            seen.add(a)
        page.wait_for_timeout(60)
    C.ok(len(seen) >= 3, f'the card shows the moves one at a time ({sorted(seen)})')
    ex = page.evaluate('() => PX.ex.view("penmind").exposure()')
    C.ok(ex is not None and abs(ex['paintMs'] - ex['plannedMs']) <= 60 and not ex['stutter'], f'the moves and the hold last their plan (± 60 ms) without a stutter ({ex})')
    out['exposure'] = ex
    # a count item: the numbers veiled while the moves play
    page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=5, p='moves:0,pace:3,lattice:0', v='cross'))
    page.wait_for_function("() => window.__harness && document.querySelector('.ex-penmind-arrow') && document.querySelector('.ex-penmind-arrow').textContent !== ''")
    look = page.evaluate(LOOK)
    C.ok(look['state'] != 'respond' and look['veiled'] and not look['nogrid'] and look['lines'] == 0, f'a count item\'s numbers are veiled while the moves play ({look})')
    page.wait_for_function(READY)
    # show me after a wrong drawing: the key redrawn in its cell, the wrong pick's other lines dashed; reduced motion shorter
    for rm in (0, 1):
        page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=8, p='moves:0,pace:2,lattice:0', v='shape', fast=1, rm=rm))
        page.wait_for_function(READY)
        page.evaluate("() => { __harness.config.fast = false; }")
        key = page.evaluate('() => __harness.key')
        page.locator('.hx-grid .px-choice').nth((key + 1) % 4).click()
        page.wait_for_function(STATE, arg='reveal')
        before = page.evaluate('() => __harness.played.finished')
        page.evaluate('() => { __harness.showMe(); }')
        page.wait_for_function("() => document.querySelectorAll('.ex-penmind-diff').length > 0", timeout=90000)
        d = page.evaluate("() => ({ diff: document.querySelectorAll('.ex-penmind-diff').length, pen: document.querySelectorAll('.ex-penmind-over .ex-penmind-pen').length, focus: document.querySelectorAll('.px-choice.ex-focus').length, caption: document.querySelector('.ex-caption').textContent })")
        C.ok(d['diff'] >= 1 and d['pen'] == 1 and d['focus'] == 1 and 'dashed' in d['caption'], f'show me{" (reduced motion)" if rm else ""}: the key drawn by the pen, the wrong drawing dashed where it differs ({d})')
        shot(page, f'penmind_showme_1366_light{"_rm" if rm else ""}.png')
        page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=90000)
        out['rm' if rm else 'normal'] = round(page.evaluate('() => __harness.played.plannedMs') / 1000, 2)
    C.ok(5 <= out['normal'] <= 16, f'show me plans 5–16 s ({out["normal"]})')
    C.ok(out['rm'] < out['normal'], f'reduced motion makes show me shorter ({out["rm"]} < {out["normal"]})')
    # pause, step and replay in show me (a count item, on the dots)
    page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=6, p='moves:0,pace:0,lattice:0', v='cross', fast=1))
    page.wait_for_function(READY)
    page.evaluate('() => { __harness.config.fast = false; }')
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
    page.wait_for_function(STATE, arg='reveal', timeout=90000)
    C.ok(True, 'pause, step and replay, then show me ends')
    # the Watch demo (fast): it plays to the end and leaves the question up
    for v, seed in (('shape', 5), ('cross', 3)):
        page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=seed, p='moves:0,pace:0,lattice:0', v=v, fast=1))
        page.wait_for_function(READY)
        before = page.evaluate('() => __harness.played.finished')
        page.evaluate('() => { __harness.demo(); }')
        page.wait_for_function('(n) => __harness.played.finished > n && __harness.state !== "showme"', arg=before, timeout=90000)
        left = page.evaluate("() => ({ caption: document.querySelector('.hx-caption').textContent, phase: document.querySelector('.ex-penmind-stem').getAttribute('data-phase'), focus: document.querySelectorAll('.px-choice.ex-focus').length, lines: document.querySelectorAll('.ex-penmind-svg .ex-penmind-path').length, ask: document.querySelector('.ex-penmind-ask').textContent })")
        C.ok(len(left['caption']) > 10 and left['phase'] == 'ask' and left['focus'] == 0 and left['lines'] == 0 and len(left['ask']) > 10, f'the {v} Watch plays to the end and leaves its question up ({left})')
    ctx.close()
    return out


def assist_and_rules(b, cons):
    ctx = b.new_context(viewport={'width': 412, 'height': 880}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = new_page(ctx, cons)
    page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=1, p='moves:0,pace:0,lattice:0', v='where', assist=1))
    page.wait_for_function("() => window.__harness && document.querySelectorAll('.ex-penmind-svg .ex-penmind-path.is-assist').length > 0", timeout=60000)
    a = page.evaluate("() => ({ assist: document.querySelectorAll('.ex-penmind-path.is-assist').length, caption: document.querySelector('.ex-caption').textContent, state: __harness.state })")
    first = page.evaluate("() => { const m = __harness.item.moves[0], L = PX.ex.get('penmind').lib; return L.arrowOf(m) + ' ' + L.lenOf(m) + ' (' + L.wordOf(m) + ')'; }")
    C.ok(a['assist'] == 1 and 'drawn for you' in a['caption'] and first in a['caption'] and a['state'] != 'respond', f'Try 1 (assist): the first move is drawn as it shows, and the caption names it ({first}; {a})')
    shot(page, 'penmind_assist_412_light.png')
    page.wait_for_function(READY)
    figs = page.evaluate("""() => { const v = PX.ex.view('penmind'), out = []; const host = document.createElement('div'); host.style.cssText = 'display:flex;gap:8px;background:#fff;padding:8px'; host.id = 'rulefigs'; document.body.prepend(host);
        for (const f of ['start', 'move', 'line']) { const el = document.createElement('div'); el.className = 'pl-rule-fig'; el.style.cssText = 'width:96px;height:96px;border:1px solid #ccc'; host.appendChild(el); v.drawRule(el, f, {}); out.push(el.querySelectorAll('circle, polyline, text').length); }
        return out; }""")
    C.ok(figs[0] >= 17 and figs[1] > figs[0] and figs[2] > figs[0], f'the rules card draws its three pictures ({figs})')
    page.locator('#rulefigs').screenshot(path=str(SHOTS / 'penmind_rules.png'))
    ctx.close()


STAGE_TOP = "() => document.querySelector('.ex-penmind-stage').getBoundingClientRect().top"
SHOWME_FIRST = """() => ({ state: __harness.state, phase: document.querySelector('.ex-penmind-stem').getAttribute('data-phase'),
  lines: document.querySelectorAll('.ex-penmind-svg .ex-penmind-path').length, meets: document.querySelectorAll('.ex-penmind-svg .ex-penmind-meet').length,
  ends: document.querySelectorAll('.ex-penmind-svg .ex-penmind-end').length, x: document.querySelectorAll('.ex-penmind-svg .ex-penmind-x').length,
  pens: document.querySelectorAll('.ex-penmind-over .ex-penmind-pen').length,
  caption: Array.from(document.querySelectorAll('.hx-caption, .ex-penmind-stem .ex-caption')).map((e) => e.textContent).join(' ').trim() })"""


def fresh_findings(b, cons):
    """A fresh player's run on a phone (10-11 Dec): the dots stay still when the question comes; a drawing item names its
    marks (ring: start, square: stop); a tap just past a card's edge counts for that card; show me after a wrong
    answer opens on the answer."""
    for vp, tag, kw in [((412, 880), '412', {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True}), ((1366, 768), '1366', {})]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, **kw)
        page = new_page(ctx, cons)
        # 1. the dots stay still from the moves to the question (counts, the end point)
        for v, params, seed in (('where', 'moves:0,pace:3,lattice:0', 7), ('cross', 'moves:0,pace:3,lattice:0', 6)):
            page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=seed, p=params, v=v))
            page.wait_for_function("() => window.__harness && document.querySelector('.ex-penmind-arrow') && document.querySelector('.ex-penmind-arrow').textContent !== ''")
            look = page.evaluate(STAGE_TOP)
            page.wait_for_function(READY)
            ask = page.evaluate(STAGE_TOP)
            C.ok(abs(ask - look) <= 1, f'{tag} {v}: the dots stay still when the question comes ({look:.1f} -> {ask:.1f} px)')
        # 2. a drawing item's legend: hidden while the moves play, with the drawings after
        page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=5, p='moves:0,pace:3,lattice:0', v='shape'))
        page.wait_for_function("() => window.__harness && document.querySelector('.ex-penmind-arrow') && document.querySelector('.ex-penmind-arrow').textContent !== ''")
        hidden = page.evaluate("() => getComputedStyle(document.querySelector('.ex-penmind-key')).display === 'none'")
        page.wait_for_function(READY)
        key = page.evaluate("""() => { const k = document.querySelector('.ex-penmind-key'), r = k.getBoundingClientRect(), g = document.querySelector('.hx-grid .px-choices').getBoundingClientRect();
            return { shown: getComputedStyle(k).display !== 'none', text: k.textContent, glyphs: k.querySelectorAll('.ex-penmind-glyph .ex-penmind-start, .ex-penmind-glyph .ex-penmind-end').length, above: r.bottom <= g.top + 1 }; }""")
        C.ok(hidden and key['shown'] and key['glyphs'] == 2 and 'start' in key['text'] and 'stop' in key['text'] and 'ring marks where the pen started' in key['text'] and key['above'],
             f'{tag}: a drawing item names its marks above the drawings, ring start and square stop, and not while the moves play ({key})')
        shot(page, f'penmind_key_{tag}_light.png')
        # 3. a tap (or click) just past a card's frame counts for that card: 2 px below the first card's frame, 2 px above
        #    the third's (the cards' boxes meet; each frame is drawn inside its box)
        for idx, dy in ((0, 2), (2, -2)):
            page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=5, p='moves:0,pace:0,lattice:0', v='shape', fast=1))
            page.wait_for_function(READY)
            fr = page.evaluate('(i) => { const c = document.querySelectorAll(".hx-grid .px-choice")[i], r = c.getBoundingClientRect(), b = parseFloat(getComputedStyle(c).borderTopWidth); return { x: r.left + r.width / 2, top: r.top + b, bottom: r.bottom - b, border: b }; }', idx)
            C.ok(fr['border'] >= 3, f'{tag}: a card\'s box reaches {fr["border"]} px past its frame')
            x, y = fr['x'], (fr['bottom'] + dy) if dy > 0 else (fr['top'] + dy)
            hit = page.evaluate('([x, y]) => { const e = document.elementFromPoint(x, y), c = e && e.closest ? e.closest(".px-choice") : null; return c ? +c.getAttribute("data-index") : -1; }', [x, y])
            if tag == '412':
                page.touchscreen.tap(x, y)
            else:
                page.mouse.click(x, y)
            page.wait_for_function(STATE, arg='reveal')
            got = page.evaluate('() => __harness.last.response')
            C.ok(hit == idx and got == idx, f'{tag}: a {"tap" if tag == "412" else "click"} {abs(dy)} px {"below" if dy > 0 else "above"} the frame of card {idx + 1} answers it ({hit}, {got})')
            if idx == 0:
                shot(page, f'penmind_edge_{tag}_light.png')
        # 4. show me after a wrong answer opens on the answer (no waiting for the replay)
        for v, params, seed in (('cross', 'moves:0,pace:0,lattice:0', 6), ('where', 'moves:0,pace:0,lattice:0', 7), ('shape', 'moves:0,pace:0,lattice:0', 5)):
            page.goto(file_url('tests/dev/harness.html', ex='penmind', seed=seed, p=params, v=v, fast=1))
            page.wait_for_function(READY)
            page.evaluate('() => { __harness.config.fast = false; }')
            page.evaluate('() => __harness.answer(false)')
            page.wait_for_function(STATE, arg='reveal')
            it = page.evaluate('() => ({ key: __harness.item.key, resp: __harness.last.response })')
            page.evaluate('() => { __harness.showMe(); }')
            page.wait_for_function(STATE, arg='showme')
            page.wait_for_timeout(150)  # inside the first step (1.8-2.4 s)
            f = page.evaluate(SHOWME_FIRST)
            if v == 'cross':
                ok = f['lines'] == 1 and f['meets'] == it['key'] and 'You said' in f['caption']
            elif v == 'where':
                ok = f['lines'] == 1 and f['ends'] == 1 and f['x'] == 1 and '✗' in f['caption']
            else:
                ok = f['pens'] == 1 and 'from the ring to the square' in f['caption']
            C.ok(ok, f'{tag} {v}: show me after a wrong answer opens on the answer ({f})')
            if v == 'shape':
                shot(page, f'penmind_showme_first_{tag}_light.png')
            page.keyboard.press('Escape')
        errs = page.evaluate('() => __harness.errors')
        C.ok(not errs, f'{tag} fresh findings: no harness errors ({errs})')
        ctx.close()


def sandboxed(b, cons):
    for case, params, v, seed in CASES[:1] + CASES[2:]:
        doc = harness_single('penmind', {'seed': seed, 'p': params, 'v': v, 'fast': True})
        host = srcdoc_host(f'harness_penmind_{case}', doc)
        ctx = b.new_context(viewport={'width': 1366, 'height': 768})
        page = new_page(ctx, cons)
        page.goto(host.as_uri())
        fr = child_frame(page)
        fr.wait_for_function(READY)
        env = fr.evaluate('() => ({ origin: String(self.origin), href: location.href })')
        C.ok(env['origin'] == 'null' and env['href'] == 'about:srcdoc', f'srcdoc {case}: runs in a sandboxed srcdoc frame ({env})')
        drawn_ok(fr, f'srcdoc {case}')
        fr.locator('.hx-goal').click()
        answer_keyboard(page, fr, f'srcdoc {case}')
        show_me(fr, f'srcdoc {case}', page=page)
        shot(page, f'penmind_{case}_srcdoc.png')
        errs = fr.evaluate('() => __harness.errors')
        C.ok(not errs, f'srcdoc {case}: no harness errors ({errs})')
        ctx.close()


def main():
    cons = []
    with sync_playwright() as p:
        b = launch(p)
        desktop_and_phone(b, cons)
        times = real_speed(b, cons)
        assist_and_rules(b, cons)
        fresh_findings(b, cons)
        sandboxed(b, cons)
        b.close()
    errors = [e for c in cons for e in c.errors()]
    C.ok(not errors, f'no console errors ({errors[:5]})')
    warnings = [w for c in cons for w in c.warnings()]
    return C.summary({'realSpeed': times, 'warnings': warnings[:10], 'screenshots': sorted(p.name for p in SHOTS.glob('penmind_*.png'))})


if __name__ == '__main__':
    sys.exit(main())
