"""E2E (v1.3, P3-K; docs/research/v1.3/R3-knots-3d.md §3.6): Knots' tube look, a Free play look only.
Run:  tests/e2e/pwslot.sh python3 tests/e2e/knots_look.py   (two browser slots per machine)

In the app (index.html, file://) at 390 × 844 (phone, touch) and 1366 × 768:
1. Free play's setup shows "Rope look" for Knots only (not for Rotate);
2. Tube: the session's items are drawn as tubes (no diagram gaps), each answer's row carries the layer 'look', and
   Knots' rating does not move (Free play is never rated, js/engine/modes.js);
3. Diagram (the default): the items keep their gaps and the rows no layer.
Screenshots: tests/e2e/out/knots/knots_look_*.png """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, launch

C = Checks('knots_look')
DIR = OUT / 'knots'
DIR.mkdir(parents=True, exist_ok=True)
INDEX = (OUT.parent.parent.parent / 'index.html')
READY = 'document.documentElement.getAttribute("data-px-ready") === "1"'
DRAWN = """() => ({ tubes: document.querySelectorAll('.ex-knots-stage .ex-knots-layer .ex-knots-tube').length,
    gaps: document.querySelectorAll('.ex-knots-stage .ex-knots-layer .ex-knots-casing').length })"""
ROWS = """(n) => { const r = PX.core.store.state, E = PX.engine; return (r.trials || []).slice(-n).map((row) => E.log.read(r, row)).map((x) => x && [x.ex, x.mode, x.layer]); }"""
RATING = """() => { const g = PX.engine.est.get(PX.core.store.state, PX.ex.get('knots'), {}); return JSON.stringify([g.mu, g.sd, g.n, g.nRight]); }"""


def boot(page):
    page.goto(INDEX.as_uri())
    page.wait_for_function(READY, timeout=20000)
    for _ in range(4):  # the Chimera pop-up, then the first-run tour offer
        if not page.evaluate('PX.ui.modalOpen()'):
            break
        page.keyboard.press('Escape')
        page.wait_for_timeout(120)
    page.evaluate('PX.ui.hooks && PX.ui.hooks.mute(true)')
    page.evaluate('PX.debug.fast(true)')
    # Watch, Try, Go of every exercise as seen (this test is about the look, not the tutorial)
    page.evaluate("PX.ex.list('train').forEach(d => { PX.core.store.state.tour.seen[d.id] = true; })")


def setup(page, ex):
    page.evaluate(f'void PX.core.router.go("play", {{ mode: "free", exId: "{ex}" }}, {{ force: true }})')
    page.wait_for_selector('[data-free-start]', timeout=10000)


def play_items(page, n, tag):
    for i in range(n):
        page.wait_for_function('() => window.__play && __play.state === "respond"', timeout=20000)
        if i == 0:
            page.screenshot(path=str(DIR / f'knots_look_{tag}.png'))
            d = page.evaluate(DRAWN)
        page.evaluate('__play.answer(true)')
        page.wait_for_function('() => __play.state !== "respond"', timeout=10000)
        page.wait_for_timeout(150)
        if page.evaluate('__play.state') in ('reveal', 'feedback', 'showme'):
            page.keyboard.press('Space')
    return d


def run(b, vp, kw, tag):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, **kw)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    setup(page, 'rotate')
    C.ok(page.locator('[data-setting="free-look"]').count() == 0, f'{tag}: Free play offers no rope look for Rotate')
    setup(page, 'knots')
    look = page.locator('[data-setting="free-look"]')
    C.ok(look.count() == 1 and 'Rope look' in look.inner_text(), f'{tag}: Free play offers "Rope look" for Knots')
    before = page.evaluate(RATING)
    # Tube
    look.locator('label.px-seg-item', has_text='Tube').click()
    page.wait_for_timeout(100)
    page.locator('[data-setting="free-items"] label.px-seg-item').first.click()
    page.locator('[data-free-start]').click()
    d = play_items(page, 3, f'tube_{tag}')
    C.ok(d['tubes'] >= 2 and d['gaps'] == 0, f'{tag}: the tube look draws tubes and no diagram gaps ({d})')
    rows = page.evaluate(ROWS, 3)
    C.ok(len(rows) == 3 and all(r and r[0] == 'knots' and r[1] == 'free' and r[2] == 'look' for r in rows), f'{tag}: each answer\'s row carries the layer "look" ({rows})')
    C.ok(page.evaluate(RATING) == before, f'{tag}: Knots\' rating does not move in Free play ({before})')
    # Diagram (the default)
    setup(page, 'knots')
    page.locator('[data-setting="free-look"] label.px-seg-item', has_text='Diagram').click()
    page.locator('[data-free-start]').click()
    d2 = play_items(page, 2, f'diagram_{tag}')
    C.ok(d2['tubes'] == 0 and d2['gaps'] >= 1, f'{tag}: the diagram look keeps its gaps ({d2})')
    rows2 = page.evaluate(ROWS, 2)
    C.ok(all(r and r[2] == '' for r in rows2), f'{tag}: diagram rows carry no layer ({rows2})')
    C.ok(not con.errors(), f'{tag}: no console errors ({con.errors()[:3]})')
    ctx.close()


def main():
    with sync_playwright() as p:
        b = launch(p)
        run(b, (390, 844), {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True}, '390')
        run(b, (1366, 768), {}, '1366')
        b.close()
    return C.summary({})


if __name__ == '__main__':
    sys.exit(main())
