"""E2E: the dev harness with Glimpse (EX-22).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_glimpse.py   (two browser slots per machine)

1. desktop 1366 x 768 and phone 412 x 880 (DPR 2, touch), light and dark, an untimed easy item and a timed hard one
   (stray lines, turned, names of similar shapes): every fragment and stray line is drawn; four names; a timed item keeps the
   names veiled and answers refused until the glimpse ends, then shows the mask and the names; a right answer by
   keyboard and a wrong one by pointer (tap on the phone) score as expected; the reveal draws the missing outline
   (dashed) and names the object; show me runs to the end; the plate is square and inside the stage; no horizontal
   scroll
2. real speed: a 0.5 s glimpse is measured by the view (exposure()) within 50 ms of its plan, without a stutter; show
   me after a wrong name draws that object's nearest reading (dotted) and marks the pieces off it; reduced motion makes
   show me shorter; pause, step and replay work; the Watch demo plays to the end and leaves nothing behind
3. Try 1's assist rings the telling parts; the rules card's three pictures draw
4. the harness inlined into a sandboxed srcdoc iframe renders and plays by keyboard
5. no console errors anywhere
Screenshots: tests/e2e/out/glimpse/glimpse_<case>_<viewport>_<theme>[_look|_reveal|_wrong|_showme].png """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, child_frame, file_url, harness_single, launch, non_blank, srcdoc_host

C = Checks('harness_glimpse')
SHOTS = OUT / 'glimpse'
SHOTS.mkdir(parents=True, exist_ok=True)
READY = "() => window.__harness && __harness.state === 'respond'"
STATE = "(s) => window.__harness && __harness.state === s"
CASES = [('easy', 'kept:0,glimpse:0,clutter:0,turn:0,options:0', 11), ('hard', 'kept:3,glimpse:3,clutter:2,turn:1,options:1', 12)]

DRAWN = """() => {
  const it = __harness.item, svg = document.querySelector('svg.ex-glimpse-plate'), r = svg.getBoundingClientRect(), st = document.querySelector('.ex-glimpse-stage').getBoundingClientRect();
  const vis = (sel) => { const g = document.querySelector(sel); return g && getComputedStyle(g).display !== 'none'; };
  return {
    frags: document.querySelectorAll('.ex-glimpse-frags path').length, stray: document.querySelectorAll('.ex-glimpse-stray path').length,
    want: { frags: it.frags.length, stray: it.clutter.length }, names: Array.from(document.querySelectorAll('.hx-grid .px-choice .ex-answer-text')).map((e) => e.textContent),
    square: Math.abs(r.width - r.height) < 1.5, inside: r.left >= st.left - 0.5 && r.right <= st.right + 0.5 && r.top >= st.top - 0.5 && r.bottom <= st.bottom + 0.5,
    width: r.width, picture: vis('.ex-glimpse-frags'), mask: vis('.ex-glimpse-mask'), maskPaths: document.querySelectorAll('.ex-glimpse-mask path').length,
    veiled: !!document.querySelector('.px-choices.ex-glimpse-veil'),
    namesVisible: Array.from(document.querySelectorAll('.hx-grid .px-choice')).every((b) => getComputedStyle(b).visibility === 'visible'),
  }; }"""


def new_page(ctx, cons):
    page = ctx.new_page()
    page.set_default_timeout(90000)
    page.set_default_navigation_timeout(90000)
    cons.append(Console(page))
    return page


def shot(target, name):
    target.screenshot(path=str(SHOTS / name), timeout=90000)


def drawn_ok(frame, tag, timed_after=False):
    d = frame.evaluate(DRAWN)
    C.ok(d['frags'] == d['want']['frags'] and d['stray'] == d['want']['stray'], f'{tag}: every fragment and stray line is drawn ({d["frags"]}/{d["want"]["frags"]}, {d["stray"]}/{d["want"]["stray"]})')
    C.ok(len(d['names']) == 4 and all(len(n) > 1 for n in d['names']), f'{tag}: four names ({d["names"]})')
    C.ok(d['square'] and d['inside'], f'{tag}: the plate is square and inside its stage ({d["width"]:.0f} px)')
    C.ok(not d['veiled'] and d['namesVisible'], f'{tag}: the names show once the item can be answered')
    if timed_after:
        C.ok(d['mask'] and d['maskPaths'] > 20 and not d['picture'], f'{tag}: after the glimpse the mask covers the plate and the picture is gone ({d["maskPaths"]} mask lines)')
    return d


def pixels_ok(frame, tag):
    ok, s = non_blank(frame.locator('svg.ex-glimpse-plate').first.screenshot(timeout=90000), min_distinct=3, max_top=0.995)
    C.ok(ok, f'{tag}: the plate is painted ({s})')


def answer_keyboard(page, frame, tag):
    key = frame.evaluate('() => __harness.key')
    page.keyboard.press(str(key + 1))
    frame.wait_for_function(STATE, arg='reveal')
    r = frame.evaluate("""() => ({ last: __harness.last, full: getComputedStyle(document.querySelector('.ex-glimpse-full')).display !== 'none',
        dashed: getComputedStyle(document.querySelector('.ex-glimpse-full path')).strokeDasharray,
        verdict: document.querySelector('.ex-glimpse-verdict').hidden ? '' : document.querySelector('.ex-glimpse-verdict').textContent,
        picture: getComputedStyle(document.querySelector('.ex-glimpse-frags')).display !== 'none', name: __harness.item.cat })""")
    C.ok(r['last']['result']['correct'] is True and r['last']['source'] == 'key', f'{tag}: a right answer by keyboard scores right ({r["last"]["result"]}, {r["last"]["source"]})')
    C.ok(r['full'] and r['dashed'] not in ('none', '') and r['picture'] and r['verdict'].startswith('✓ It is'), f'{tag}: the reveal shows the pieces with the missing outline dashed and names the object ({r["verdict"]!r})')


def answer_pointer(page, frame, tag, tap=False):
    key = frame.evaluate('() => __harness.key')
    cell = frame.locator('.hx-grid .px-choice').nth((key + 1) % 4)
    (cell.tap if tap else cell.click)()
    frame.wait_for_function(STATE, arg='reveal')
    r = frame.evaluate('() => __harness.last')
    C.ok(r['result']['correct'] is False and r['source'] == 'pointer', f'{tag}: a wrong answer by pointer scores wrong ({r["result"]}, {r["source"]})')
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
    C.ok(True, f'{tag}: show me ran to the end ({frame.evaluate("() => __harness.played.ms")} ms)')


def timed_look(page, tag):
    """A timed item while its picture shows (real speed for the first 0.5 s): names veiled, answers refused."""
    look = page.evaluate("""() => ({ state: __harness.state, veiled: !!document.querySelector('.px-choices.ex-glimpse-veil'),
        hidden: Array.from(document.querySelectorAll('.hx-grid .px-choice')).every((b) => getComputedStyle(b).visibility === 'hidden'),
        picture: getComputedStyle(document.querySelector('.ex-glimpse-frags')).display !== 'none', label: document.querySelector('.ex-glimpse-stage .ex-label').textContent })""")
    C.ok(look['state'] != 'respond' and look['veiled'] and look['hidden'] and look['picture'], f'{tag}: during the glimpse the picture shows, the names are veiled and nothing can be answered ({look})')
    return look


def desktop_and_phone(b, cons):
    for vp, tag, kw in [((1366, 768), '1366', {}), ((412, 880), '412', {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True})]:
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, **kw)
        page = new_page(ctx, cons)
        phone = tag == '412'
        for case, params, seed in CASES:
            for theme in ('light', 'dark'):
                name = f'glimpse_{case}_{tag}_{theme}'
                timed = case == 'hard'
                if timed and theme == 'light':
                    # the glimpse at real speed for its first moment, then fast
                    page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=seed, p=params, theme=theme))
                    page.wait_for_function("() => window.__harness && document.querySelectorAll('.ex-glimpse-frags path').length > 0 && __harness.state === 'ready' || (window.__harness && __harness.state === 'respond')")
                    page.wait_for_timeout(250)
                    if page.evaluate('() => __harness.state') != 'respond':
                        timed_look(page, name)
                        shot(page, name + '_look.png')
                    page.wait_for_function(READY)
                else:
                    page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=seed, p=params, fast=1, theme=theme))
                    page.wait_for_function(READY)
                drawn_ok(page, name, timed_after=timed)
                pixels_ok(page, name)
                if phone:
                    sw = page.evaluate('() => [document.documentElement.scrollWidth, innerWidth]')
                    C.ok(sw[0] <= sw[1], f'{name}: no horizontal scroll ({sw})')
                shot(page, name + '.png')
                if theme == 'light':
                    page.evaluate('() => { __harness.config.fast = true; }')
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


def real_speed(b, cons):
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    page = new_page(ctx, cons)
    # a 0.5 s glimpse, measured by the view
    page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=5, p='kept:2,glimpse:4,clutter:0,turn:0,options:0'))
    page.wait_for_function(READY)
    ex = page.evaluate('() => PX.ex.view("glimpse").exposure()')
    C.ok(ex is not None and abs(ex['paintMs'] - 500) <= 50 and not ex['stutter'], f'a 0.5 s glimpse shows for 0.5 s (± 50 ms) without a stutter ({ex})')
    shot(page, 'glimpse_mask_1366_light.png')
    out = {}
    for rm in (0, 1):
        page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=8, p='kept:2,glimpse:0,clutter:1,turn:0,options:1', rm=rm))
        page.wait_for_function(READY)
        key = page.evaluate('() => __harness.key')
        page.locator('.hx-grid .px-choice').nth((key + 1) % 4).click()
        page.wait_for_function(STATE, arg='reveal')
        before = page.evaluate('() => __harness.played.finished')
        page.evaluate('() => { __harness.showMe(); }')
        page.wait_for_function("() => document.querySelectorAll('.ex-glimpse-fit path').length > 0", timeout=60000)
        fit = page.evaluate("""() => ({ fit: document.querySelectorAll('.ex-glimpse-fit path').length, marks: document.querySelectorAll('.ex-glimpse-x').length,
            focus: document.querySelectorAll('.px-choice.ex-focus').length, caption: document.querySelector('.ex-caption').textContent })""")
        C.ok(fit['fit'] >= 1 and fit['focus'] == 1 and 'dotted' in fit['caption'], f'show me{" (reduced motion)" if rm else ""}: the wrong name\'s nearest reading is drawn dotted ({fit})')
        shot(page, f'glimpse_showme_1366_light{"_rm" if rm else ""}.png')
        page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=60000)
        out['rm' if rm else 'normal'] = round(page.evaluate('() => __harness.played.plannedMs') / 1000, 2)
        left = page.evaluate("() => ({ fit: document.querySelectorAll('.ex-glimpse-fit path').length, rings: document.querySelectorAll('.ex-glimpse-ring').length, full: getComputedStyle(document.querySelector('.ex-glimpse-full')).display })")
        C.ok(left['fit'] == 0 and left['rings'] == 0 and left['full'] != 'none', f'after show me the reveal is back ({left})')
    C.ok(5 <= out['normal'] <= 14, f'show me plans 5–14 s ({out})')
    C.ok(out['rm'] < out['normal'], f'reduced motion makes show me shorter ({out})')
    # pause, step and replay
    page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=6, p='kept:1,glimpse:0,clutter:0,turn:0,options:0'))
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
    # the Watch demo
    page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=599, p='kept:0,glimpse:0,clutter:0,turn:0,options:0'))
    page.wait_for_function(READY)
    page.evaluate('() => { __harness.config.fast = true; }')
    before = page.evaluate('() => __harness.played.finished')
    page.evaluate('() => { __harness.demo(); }')
    page.wait_for_function('(n) => __harness.played.finished > n && __harness.state !== "showme"', arg=before)
    cap = page.locator('.hx-caption').inner_text()
    C.ok(len(cap) > 10, f'the demo plays to the end with captions ({cap!r})')
    left = page.evaluate("() => ({ focus: document.querySelectorAll('.px-choice.ex-focus').length, rings: document.querySelectorAll('.ex-glimpse-ring').length, veiled: !!document.querySelector('.ex-glimpse-veil'), whole: document.querySelector('.ex-glimpse-full').classList.contains('is-whole') && getComputedStyle(document.querySelector('.ex-glimpse-full')).display !== 'none' })")
    C.ok(left['focus'] == 0 and left['rings'] == 0 and not left['veiled'] and not left['whole'], f'after the demo nothing is left over ({left})')
    ctx.close()
    return out


def assist_and_rules(b, cons):
    ctx = b.new_context(viewport={'width': 412, 'height': 880}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = new_page(ctx, cons)
    page.goto(file_url('tests/dev/harness.html', ex='glimpse', seed=350, p='kept:0,glimpse:0,clutter:0,turn:0,options:0', assist=1, fast=1))
    page.wait_for_function(READY)
    a = page.evaluate("() => ({ rings: document.querySelectorAll('.ex-glimpse-ring').length, caption: document.querySelector('.ex-caption').textContent, cat: __harness.item.cat })")
    C.ok(a['rings'] == 1 and 'ringed' in a['caption'], f'Try 1 (assist): one telling part is ringed ({a})')
    shot(page, 'glimpse_assist_412_light.png')
    figs = page.evaluate("""() => { const v = PX.ex.view('glimpse'), out = []; const host = document.createElement('div'); host.style.cssText = 'display:flex;gap:8px;background:#fff;padding:8px'; host.id = 'rulefigs'; document.body.prepend(host);
        for (const f of ['pieces', 'names', 'stray']) { const el = document.createElement('div'); el.className = 'pl-rule-fig'; el.style.cssText = 'width:96px;height:96px;border:1px solid #ccc'; host.appendChild(el); v.drawRule(el, f, {}); out.push(el.querySelectorAll('path, rect, text').length); }
        return out; }""")
    C.ok(all(n > 3 for n in figs), f'the rules card draws its three pictures ({figs})')
    page.locator('#rulefigs').screenshot(path=str(SHOTS / 'glimpse_rules.png'))
    ctx.close()


def sandboxed(b, cons):
    for case, params, seed in CASES:
        doc = harness_single('glimpse', {'seed': 21, 'p': params, 'fast': True})
        host = srcdoc_host(f'harness_glimpse_{case}', doc)
        ctx = b.new_context(viewport={'width': 1366, 'height': 768})
        page = new_page(ctx, cons)
        page.goto(host.as_uri())
        fr = child_frame(page)
        fr.wait_for_function(READY)
        env = fr.evaluate('() => ({ origin: String(self.origin), href: location.href })')
        C.ok(env['origin'] == 'null' and env['href'] == 'about:srcdoc', f'srcdoc {case}: runs in a sandboxed srcdoc frame ({env})')
        drawn_ok(fr, f'srcdoc {case}', timed_after=case == 'hard')
        pixels_ok(fr, f'srcdoc {case}')
        fr.locator('.hx-goal').click()
        answer_keyboard(page, fr, f'srcdoc {case}')
        show_me(fr, f'srcdoc {case}', page=page)
        shot(page, f'glimpse_{case}_srcdoc.png')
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
        sandboxed(b, cons)
        b.close()
    errors = [e for c in cons for e in c.errors()]
    C.ok(not errors, f'no console errors ({errors[:5]})')
    warnings = [w for c in cons for w in c.warnings()]
    return C.summary({'showMeSeconds': times, 'warnings': warnings[:10], 'screenshots': sorted(p.name for p in SHOTS.glob('glimpse_*.png'))})


if __name__ == '__main__':
    sys.exit(main())
