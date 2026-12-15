"""E2E: an exercise form with a tutorial of its own (Orient's 3D board; v1.3, fresh-player runs g9 and g11:
the board's Watch, Try, Go was first out of reach, then found only under Practise).

- The exercise page's Practise list offers "Watch, Try, Go: 3D board" (data-practise="watch-scene").
- The How to play sheet opened from the exercise page shows a button for that form beside the exercise's own
  Watch, Try, Go; tapping it plays the board's demo (the item's variant is 'scene').
- Free play's How to play with the board picked (Fixed settings, Variant: 3D board) has one tutorial button,
  the board's; Escape closes it; no console errors.
Phone (390 x 844). Screenshots: tests/e2e/out/variants/. Run: tests/e2e/pwslot.sh python3 tests/e2e/variants.py
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT
from play import boot, go

OUT = OUT_ROOT / 'variants'
OUT.mkdir(parents=True, exist_ok=True)
VARIANT_JS = '(() => { const it = window.__play && __play.item; return it ? (it.variant || (it.params && it.params.variant) || null) : null; })()'


def to_route(page, route):
    page.evaluate(f'void PX.core.router.go({json.dumps(route)}, {{}}, {{ force: true }})')
    page.wait_for_timeout(250)


def labels(page):
    btns = page.locator('.pl-howto .px-modal-actions button')
    return [btns.nth(i).inner_text().strip() for i in range(btns.count())]


def main():
    C = Checks('variants')
    with sync_playwright() as p:
        b = launch(p)
        page = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        con = Console(page)
        boot(page)
        tag = 'orient 390'
        # 1. the exercise page's Practise sheet
        to_route(page, 'exercise/orient')
        page.wait_for_selector('[data-practise="watch-scene"]', timeout=8000)
        C.ok('3D board' in page.locator('[data-practise="watch-scene"]').inner_text(), f'{tag}: the page\'s Practise list offers the board\'s own Watch, Try, Go')
        # 2. How to play from the exercise page: the board's button beside Orient's own
        to_route(page, 'exercise/orient')
        page.locator('[data-ex-action="howto"]').first.click()
        page.wait_for_selector('.pl-howto', timeout=5000)
        ls = labels(page)
        C.ok('Watch, Try, Go: 3D board' in ls and 'Watch, Try, Go' in ls and len(ls) == 3, f'{tag}: How to play offers both tutorials ({ls})')
        page.screenshot(path=str(OUT / 'howto_orient_390.png'))
        page.locator('.pl-howto .px-modal-actions button', has_text='Watch, Try, Go: 3D board').click()
        page.wait_for_function('window.__play && __play.item', timeout=20000)
        C.ok(page.evaluate(VARIANT_JS) == 'scene', f'{tag}: the board\'s button plays the board\'s demo ({page.evaluate(VARIANT_JS)})')
        page.screenshot(path=str(OUT / 'watch_board_390.png'))
        # 3. Free play with the board picked: one tutorial button, the board's
        go(page, {'mode': 'free', 'exId': 'orient'})
        page.wait_for_selector('[data-free="exercise"]', timeout=8000)
        page.locator('input[type=radio][value="fixed"]').first.check(force=True)
        page.wait_for_selector('[data-free="variant"]', timeout=5000)
        page.select_option('[data-free="variant"]', 'scene')
        page.locator('.pl-summary-actions button', has_text='How to play').first.click()
        page.wait_for_selector('.pl-howto', timeout=5000)
        ls = labels(page)
        C.ok(ls == ['Close', 'Watch, Try, Go: 3D board'], f'{tag}: Free play\'s How to play for the board offers the board\'s tutorial alone ({ls})')
        page.keyboard.press('Escape')
        page.wait_for_timeout(200)
        C.ok(not page.evaluate('PX.ui.modalOpen()'), f'{tag}: Escape closes the sheet')
        # Knots has no form with a tutorial of its own yet unless its learn.practice names one
        to_route(page, 'exercise/knots')
        page.locator('[data-ex-action="howto"]').first.click()
        page.wait_for_selector('.pl-howto', timeout=5000)
        own = page.evaluate("(PX.ex.learn('knots').practice || []).filter((x) => x && x.forVariant).map((x) => x.forVariant).filter((v, i, a) => a.indexOf(v) === i)")
        ls = labels(page)
        C.ok(len(ls) == 2 + len(own), f'knots 390: one button per form with its own tutorial ({own}; {ls})')
        page.keyboard.press('Escape')
        C.ok(not con.errors(), f'no console errors ({con.errors()[:2]})')
        b.close()
    return C.summary()


if __name__ == '__main__':
    sys.exit(main())
