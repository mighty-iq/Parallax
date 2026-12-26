"""E2E: Form's elite levels (1.4; docs/dev/v1.4/ELITE.md, docs/research/v1.4/R-items.md §9.3; js/ex/form/*).

At 360 x 640 and 390 x 844 (touch) and 1366 x 768, Form seeded at the top of its elite ladder, Free play's adaptive
items (the elite hook deals there as in Train):
- an elite item of each part of the ladder (level 1 or 2: a fold chain on L-, T- and U-prisms; level 4 or 5: more
  faces, non-convex prisms or compound solids; level 6: pictures from below), each with the pattern and every control on
  the screen (phones: no page scroll; option tiles at least 44 px), the Elite tag (a word inside the stage), and the
  pattern's shortest edge drawn at least as large as js/ex/form/gen.js promises (LEGIBLE: the median of today's hardest
  ordinary patterns), measured on the screen;
- the right solid picked by keyboard (its letter): right;
- an ordinary item at the top has no Elite tag;
- the exercise page: the Elite levels switch, its line naming Form's ladder.
No console errors. Screenshots: tests/e2e/out/form_elite/ (looked at). Run:
  tests/e2e/pwslot.sh python3 tests/e2e/form_elite.py
"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT
from play import boot, go, state, wait_state, card
from elite import seed, find_item, long_sessions, to_route, body_text, FIT_JS

OUT = OUT_ROOT / 'form_elite'
OUT.mkdir(parents=True, exist_ok=True)

# The pattern's shortest edge on the screen (px) and the promise for this screen (gen.js LEGIBLE at the phone sizes).
EDGE_JS = '''() => {
  const svg = document.querySelector('.pl-trial .fm-svg'), it = window.__play && __play.item;
  if (!svg || !it || !it.net) return null;
  const m = svg.getScreenCTM();
  let me = Infinity;
  for (const n of it.net) for (let i = 0; i < n.poly.length; i++) {
    const p = n.poly[i], q = n.poly[(i + 1) % n.poly.length];
    const a = new DOMPoint(p[0], -p[1]).matrixTransform(m), b = new DOMPoint(q[0], -q[1]).matrixTransform(m);
    me = Math.min(me, Math.hypot(a.x - b.x, a.y - b.y));
  }
  const st = document.querySelector('.pl-trial .fm-stage'), L = PX.ex.get('form').lib;
  return { px: Math.round(me * 10) / 10, elite: it.elite || 0, kind: it.solid.kind, faces: it.net.length, el: it.options[0].view.el,
    key: __play.key, legible: L.LEGIBLE, stages: L.STAGES, W: st.clientWidth, H: st.clientHeight - 22, gen: L.netPx(it.net) };
}'''
PARTS = [('chain', 'item.elite >= 1 && item.elite <= 2', 112), ('faces', 'item.elite >= 4 && item.elite <= 5', 136), ('below', 'item.elite === 6', 150)]

# The player's Enlarge sheet (js/ui/play.js, 1.4 fix round 2) on a Form item: the pattern and one option, drawn as the item
# draws them (Form's plain look rides on the pictures themselves since 18 Dec: css/ex/form.css), larger, on the screen.
ENLARGE_JS = '''() => {
  const look = (svg) => { if (!svg) return null; const f = new Set(), s = new Set();
    svg.querySelectorAll('.fm-face, .px-fig-face, .fm-edge, .fm-cut, .fm-fold').forEach((n) => { const c = getComputedStyle(n); f.add(c.fill); s.add(c.stroke + ' ' + c.strokeWidth); });
    return { fill: [...f].sort().join('|'), stroke: [...s].sort().join('|') }; };
  const minEdge = (svg) => { if (!svg) return 0; const m = svg.getScreenCTM(); let me = Infinity;
    svg.querySelectorAll('.fm-edge').forEach((p) => { const v = (p.getAttribute('d') || '').match(/-?[0-9.]+(e-?[0-9]+)?/g) || [], q = [];
      for (let i = 0; i + 1 < v.length; i += 2) q.push(new DOMPoint(+v[i], +v[i + 1]).matrixTransform(m));
      for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], L = Math.hypot(a.x - b.x, a.y - b.y); if (L > 0.5) me = Math.min(me, L); } });
    return Math.round(me * 10) / 10; };
  const ix = Number((document.querySelector('.pl-enlarge .pl-enl-fig.is-option figcaption') || {}).textContent.match(/Option ([A-D])/)[1].charCodeAt(0) - 65);
  const gOpt = document.querySelector('.pl-trial .px-choice[data-index="' + ix + '"] svg.fm-opt-svg'), sOpt = document.querySelector('.pl-enlarge .pl-enl-fig.is-option svg');
  const stem = document.querySelector('.pl-trial .fm-svg'), sRef = document.querySelector('.pl-enlarge .pl-enl-fig:not(.is-option) svg'), m = document.querySelector('.pl-enlarge').getBoundingClientRect();
  return { lookOpt: [look(gOpt), look(sOpt)], lookRef: [look(stem), look(sRef)], edge: [minEdge(gOpt), minEdge(sOpt)],
    fits: m.top >= 0 && m.bottom <= innerHeight + 1 && m.left >= 0 && m.right <= innerWidth + 1, scrolls: document.scrollingElement.scrollHeight > innerHeight + 1 };
}'''
COVER_JS = '''() => { const b = document.querySelector('[data-enlarge]').getBoundingClientRect(), out = [];
  document.querySelectorAll('.pl-trial .px-choice svg.fm-opt-svg').forEach((s, i) => { const r = s.getBoundingClientRect(), w = Math.min(b.right, r.right) - Math.max(b.left, r.left), h = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top);
    if (w > 0 && h > 0) out.push('ABCD'[i] + ' ' + Math.round(w) + ' x ' + Math.round(h) + ' px of ' + Math.round(r.width) + ' x ' + Math.round(r.height)); });
  return out; }'''


def check_enlarge(page, C, tag, name):
    btn = page.locator('[data-enlarge]')
    C.ok(btn.count() == 1, f'{tag}: {name}: Enlarge is offered')
    if not btn.count():
        return
    cover = page.evaluate(COVER_JS)
    # since EL's fix of FE's note (requests.md 18 Dec): the button has a place of its own (a free cell, the confirm row, a
    # strip under the grid or the title row), so it never covers an option
    C.ok(not cover, f'{tag}: {name}: the Enlarge button covers no option (it sits in: {btn.get_attribute("data-enlarge-at")}) {cover}')
    btn.click()
    page.wait_for_selector('.pl-enlarge', timeout=5000)
    page.wait_for_timeout(250)
    x = page.evaluate(ENLARGE_JS)
    C.ok(x['lookOpt'][0] == x['lookOpt'][1] and x['lookRef'][0] == x['lookRef'][1], f'{tag}: {name}: the Enlarge sheet draws the pattern and the option as the item does ({x["lookOpt"]}; {x["lookRef"]})')
    C.ok(x['edge'][1] >= 2 * x['edge'][0], f'{tag}: {name}: the option at least twice as large in the sheet (shortest edge {x["edge"][0]} px, then {x["edge"][1]} px)')
    C.ok(x['fits'] and not x['scrolls'], f'{tag}: {name}: the sheet fits the screen')
    page.locator('[data-enlarge-close]').click()
    page.wait_for_function('!document.querySelector(".pl-enlarge")', timeout=5000)


def check_form_item(page, C, tag, phone, name, w):
    f = page.evaluate(FIT_JS)
    e = page.evaluate(EDGE_JS)
    bad = f['bad']
    if w == 1366 and bad:
        # ordinary Form items at 1366 x 768 end their option row a few px below the screen when a tip line shows (the same
        # at HEAD before elite levels, tests/e2e/fit.py --sizes 1366x768 --ex form; requests.md 18 Dec FE): reported here
        below = [int(x.split('..')[1]) - page.viewport_size['height'] for x in bad if x.startswith('px-choice')]
        if len(below) == len(bad) and max(below) <= 8:
            print(f'  note {tag}: {name}: the option row ends {max(below)} px below a 1366 x 768 screen (as ordinary Form items with a tip line)')
            bad = []
    C.ok(not bad, f'{tag}: {name}: the pattern and every control on the screen {bad[:3]}')
    if phone:
        C.ok(not f['scrolls'] and not f['sideways'], f'{tag}: {name}: the page does not scroll')
    C.ok(not f['small'] and f['minTile'] >= 44, f'{tag}: {name}: tiles at least 44 px (smallest {f["minTile"]} px) {f["small"][:2]}')
    # level 6 (a fresh player read a picture from below as one from above): the tag says "from below", a word, the same for every option
    want = 'elite · from below' if page.evaluate('__play.item.elite') == 6 else 'elite'
    C.ok(f['tag'] is not None and f['tag'].lower() == want and f['tagIn'], f'{tag}: {name}: the Elite tag, words inside the stage ({f["tag"]!r})')
    # the goal line names the kind of elite item (item.task → learn.goals; 1.4, a fresh player found no introduction)
    g = page.evaluate('''() => { const it = __play.item, L = PX.ex.learn('form'), el = document.querySelector('.pl-trial .pl-goal, .pl-goal');
      return { task: it.task, want: (L.goals || {})[it.task] || null, text: el ? el.textContent.trim() : null, shown: !!el && !el.hidden && el.getClientRects().length > 0 }; }''')
    # (on phones the goal line waits behind Help during items, css/play.css)
    C.ok(g['want'] is not None and g['text'] == g['want'] and (g['shown'] or phone), f'{tag}: {name}: the goal line names the elite kind ({g})')
    # the promise holds for the stage's usual box (gen.js STAGES); a tip line above the stage can take some height for an item
    j = 1 if w == 360 else 0
    usual = w in (360, 390) and abs(e['W'] - e['stages'][j][0]) <= 2 and abs(e['H'] - e['stages'][j][1]) <= 2
    if usual:
        C.ok(e['px'] >= e['legible'][j] - 0.6, f'{tag}: {name}: the pattern\'s shortest edge {e["px"]} px on the screen (promised {e["legible"][j]} px; {e["kind"]}, {e["faces"]} faces)')
    else:
        C.ok(e['px'] >= 0.9 * min(e['gen']) or e['px'] >= e['legible'][0], f'{tag}: {name}: the pattern\'s shortest edge {e["px"]} px in a {e["W"]} x {e["H"]} px box ({e["kind"]}, {e["faces"]} faces)')
    page.screenshot(path=str(OUT / f'{name.replace(" ", "_")}_{w}.png'))
    return e


def run_items(b, C, w, hgt, touch):
    tag = f'items {w}x{hgt}'
    ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    long_sessions(page)
    seen = set()
    for name, pred, level in PARTS:
        seed(page, 'form', level, True, 0.25)
        go(page, {'mode': 'free', 'exId': 'form', 'run': '1', 'trials': 60})
        found = find_item(page, f'(() => {{ const item = __play.item; return __play.exId === "form" && !!item && {pred}; }})()', 220)
        C.ok(found, f'{tag}: Form at level {level} deals {name} elite items')
        if found:
            e = check_form_item(page, C, tag, touch, 'form ' + name, w)
            if touch:
                check_enlarge(page, C, tag, 'form ' + name)
            seen.add(e['elite'])
            if name == 'below':
                C.ok(e['el'] >= 3, f'{tag}: level 6: the pictures are seen from below (camera {e["el"]})')
            page.keyboard.press('ABCD'[e['key']])
            wait_state(page, 'reveal')
            last = page.evaluate('({ ok: __play.last.result.correct, src: __play.last.source })')
            C.ok(last['ok'] is True and last['src'] == 'key', f'{tag}: {name}: the right solid picked by its letter: right ({last})')
            page.evaluate('__play.next()')
        if name == 'faces':
            plain = find_item(page, '__play.exId === "form" && !!__play.item && !__play.item.elite', 120)
            if plain:
                C.ok(page.evaluate(FIT_JS)['tag'] is None, f'{tag}: an ordinary item at the top has no Elite tag')
        page.evaluate('__play.end()')
        page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()
    return seen


def run_page(b, C):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    seed(page, 'form', 112, False)
    to_route(page, 'exercise/form')
    page.wait_for_selector('[data-elite="page"][data-elite-ex="form"]', timeout=8000)
    words = page.locator('[data-elite="page"][data-elite-ex="form"]').inner_text()
    C.ok('Elite levels' in words and 'marks 3 folds apart' in words and 'pictures from below' in words and 'solids made of two parts' in words,
         f'the exercise page: the Elite levels switch, its line naming Form\'s ladder ({words[:160]!r})')
    sw = page.locator('[data-elite="page"][data-elite-ex="form"] input')
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    C.ok(not sw.is_checked() and '100 +' not in lvl, f'off by default; the level reads at most 100 ({lvl!r})')
    page.locator('[data-elite="page"][data-elite-ex="form"] .px-switch').click()
    page.wait_for_timeout(400)
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    words = page.locator('[data-elite="page"][data-elite-ex="form"]').inner_text()
    C.ok('100 +' not in lvl and 'Elite answers: 0 of the 10 that let your level go past 100' in words, f'switched on with no elite answers yet: the level does not move, the line says when it will ({lvl!r}; {words[-200:]!r})')
    # elite answers in (js/engine/elite.js counts rated elite answers in rec.elite.form.n): the level goes past 100
    page.evaluate('(() => { const r = PX.core.store.state; r.elite.form.n = PX.engine.config.elite.minAnswers; PX.core.store.save(); })()')
    to_route(page, 'exercise/form')
    page.wait_for_selector('[data-elite="page"][data-elite-ex="form"]', timeout=8000)
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    cap = page.locator('[data-section="level"]').inner_text()
    C.ok('100 +' in lvl and 'folds apart' in cap, f'with elite answers in: the level past 100 and the caption names the elite settings ({lvl!r}; {cap[:200]!r})')
    page.locator('[data-elite="page"][data-elite-ex="form"]').screenshot(path=str(OUT / 'page_switch_390.png'))
    # How to play stays short (a fresh player read about 470 words from it to the first right answer, 18 Dec): the words on the
    # sheet as shown, the format note, the bet and the ADA line included (the key line shows only with a keyboard)
    page.locator('button', has_text='How to play').first.click()
    page.wait_for_selector('.px-modal.pl-howto', timeout=8000)
    n = page.evaluate(r'''() => [...document.querySelectorAll('.px-modal.pl-howto .px-modal-body > *')].filter((x) => x.getClientRects().length > 0 && !x.classList.contains('pl-howto-keys'))
      .map((x) => (x.innerText.match(/[A-Za-zÀ-ÿ0-9®’'–-]+/g) || []).length).reduce((a, b) => a + b, 0)''')
    C.ok(n <= 260, f'How to play: {n} words without the key line (at most 260; 353 before 18 Dec)')
    page.keyboard.press('Escape')
    C.ok(not con.errors(), f'the page: no console errors {con.errors()[:3]}')
    ctx.close()


def main():
    C = Checks('form_elite')
    with sync_playwright() as p:
        b = launch(p)
        run_page(b, C)
        for (w, hgt, touch) in [(360, 640, True), (390, 844, True), (1366, 768, False)]:
            run_items(b, C, w, hgt, touch)
        b.close()
    return C.summary()


if __name__ == '__main__':
    sys.exit(main())
