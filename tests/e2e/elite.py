"""E2E: elite levels (1.4; docs/dev/v1.4/ELITE.md; js/ui/elite.js, css/elite.css and the level displays).

At 390 x 844 (touch) and 1366 x 768:
- the exercise page: "Elite levels" in the Your level panel, right under the level and on the first screen, on
  Rotate's and Spin's pages (none on Fold's), off by default; its line names the ladder in plain words and the gate,
  Spin's names Speed mode first; switched on it is stored and logged (via page) and the focus stays on it; with no
  elite answers yet the level does not move and the line says when it will (fix round 2); with them, levels past 100
  read "100 + n" on the page, the Library card and Progress, the settings name the elite step, the bar's scale ends at
  the hardest elite level; switched off, every display is back at 100 and a best past 100 reads "elite".
- the plateau's ceiling card on Today offers the elite levels (switch off) and opens the exercise page.
At 390 x 844 (touch): the offer on the session summary: none below level 95; at the top once (Rotate: Switch on, Not
  now, Don't ask again; Spin: Start Speed first), in plain words, saying where the switch is; an answer moves the focus to
  its status line and shows a button to the page; the same summary drawn again keeps its panel (RV-code-1.4 L3, L4);
  Not now holds it back, Don't ask again for good, Switch on (via offer).
Elite items in Train at 360 x 640 and 390 x 844 (touch) and 1366 x 768: the Elite tag (a word, not colour alone) on
  elite items only; Rotate's 16-cube five-option picks and Spin's 11-cell five-option picks with the stem and every
  control on the screen (phones: no page scroll; option tiles at least 44 px); the five-option pick by keyboard (the
  digits, Enter; Confirm held until a pick, "Pick 1 to 3"); the summary prints levels past 100 as "100 + n".
Rotate's elite settings said in words as each first comes up (a fresh player, 21 Dec: the tilted turn had the Elite tag
  alone): at 360 x 640, 390 x 844 and 1366 x 768 the first item of each of its six tasks (tilted axis, 14 or 16 cubes, equal
  end arms, for same or mirror and for the pick form) carries its line in view and still fits; the next one has none.
No console errors. Screenshots: tests/e2e/out/elite/ (looked at). Run: tests/e2e/pwslot.sh python3 tests/e2e/elite.py
[page] [offer] [items] [kinds] [fixes] [watch] [places] (default: all)
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT
from play import boot, go, state, wait_state, card

OUT = OUT_ROOT / 'elite'
OUT.mkdir(parents=True, exist_ok=True)

# A rating whose shown level is `level` on the elite scale; the switch as given; the tutorial marked seen.
SEED_JS = '''([id, level, on, sd, answers]) => {
  const E = PX.engine, def = PX.ex.get(id), r = PX.core.store.state, t = Date.now();
  let lo = -10, hi = 15;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (E.est.level(def, { mu: m, sd, n: 100 }, { settings: false, elite: true }).exact < level) lo = m; else hi = m; }
  r.ex[id] = { mu: (lo + hi) / 2, sd, n: 400, nRight: 320, last: t, seen: {}, best: {}, hist: [] };
  r.elite = r.elite || {};
  r.elite[id] = { on: on ? 1 : 0, t, n: on ? (answers === null ? E.config.elite.minAnswers : answers) : 0 }; // n: rated elite answers
  r.tour = r.tour || { seen: {} }; r.tour.seen = r.tour.seen || {}; r.tour.seen[id] = true;
  r.settings.measureOffers = false;
  PX.core.store.save();
  return E.est.shown(r, def);
}'''
STATE_JS = '''(id) => { const r = PX.core.store.state; return { st: PX.engine.elite.state(r, id),
  ev: PX.engine.events.list(r, { kind: 'elite', exId: id }).map((e) => e.data) }; }'''
FIT_JS = r'''() => {
  const H = innerHeight, W = innerWidth, de = document.documentElement;
  const shown = (el) => { if (!el || el.closest('[hidden]')) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0.5 && r.height > 0.5; };
  const box = (el) => { const r = el.getBoundingClientRect(); return { c: String(el.className).split(' ')[0], top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }; };
  const trial = document.querySelector('.pl-trial');
  if (!trial) return { error: 'no item' };
  const stim = [...trial.querySelectorAll('.ex-stage')].filter(shown).map(box);
  const ctl = [...trial.querySelectorAll('.pl-grid .px-choice, .pl-confirm .px-btn')].filter(shown).map(box);
  const out = (b) => b.top < -0.5 || b.bottom > H + 0.5 || b.left < -0.5 || b.right > W + 0.5;
  const tag = trial.querySelector('.ex-elite-tag');
  return { bad: stim.concat(ctl).filter(out).map((b) => b.c + ' ' + Math.round(b.top) + '..' + Math.round(b.bottom)),
    scrolls: Math.max(de.scrollHeight, document.body.scrollHeight) > H + 1, sideways: Math.max(de.scrollWidth, document.body.scrollWidth) > W + 1,
    stim: stim.length, ctl: ctl.length, small: ctl.filter((b) => b.w < 43.5 || b.h < 43.5).map((b) => b.c + ' ' + Math.round(b.w) + 'x' + Math.round(b.h)),
    minTile: Math.round(Math.min(...ctl.filter((b) => b.c === 'px-choice').map((b) => Math.min(b.w, b.h)))),
    tag: tag && shown(tag) ? tag.textContent.trim() : null, tagIn: tag && shown(tag) && stim.length ? (() => { const t = tag.getBoundingClientRect(), s = stim[0];
      return t.top >= s.top - 1 && t.bottom <= s.bottom + 1 && t.left >= s.left - 1 && t.right <= s.right + 1; })() : null,
    item: __play.item ? { elite: __play.item.elite || 0, n: __play.item.nOptions, cells: (__play.item.shapes ? __play.item.shapes[0].length : __play.item.shape ? __play.item.shape.cells.length : 0), variant: __play.item.variant } : null };
}'''


def to_route(page, route):
    page.evaluate(f'void PX.core.router.go({json.dumps(route)}, {{}}, {{ force: true }})')
    page.wait_for_timeout(250)


def seed(page, ex, level, on, sd=0.3, answers=None):
    return page.evaluate(SEED_JS, [ex, level, on, sd, answers])


def body_text(page):
    return page.evaluate('document.body.innerText')


def long_sessions(page):
    page.evaluate('PX.core.store.state.settings.sessionMin = 10; PX.ui.play.config.budgetMs = null;')


def step(page, right=0.8):
    """One move of a session: a card's primary button, an answer, or the next item. False at the summary."""
    if page.locator('.pl-summary').count():
        return False
    if card(page):
        page.locator('[data-card-box] .px-btn--primary').first.click()
    else:
        st = state(page)
        if st == 'respond':
            page.evaluate(f'__play.answer(Math.random() < {right}).catch(() => 0)')
        elif st in ('reveal', 'showme'):
            page.evaluate('__play.next()')
    page.wait_for_timeout(60)
    return True


def find_item(page, pred_js, limit=160):
    for _ in range(limit):
        if state(page) == 'respond' and not card(page) and page.evaluate(pred_js):
            return True
        if not step(page):
            return False
    return False


def end_session(page, answers=12, right=0.95):
    """Answers some items, ends the session, waits for its summary."""
    n = 0
    for _ in range(400):
        if n >= answers or page.locator('.pl-summary').count():
            break
        if state(page) == 'respond' and not card(page):
            n += 1
        step(page, right)
    if not page.locator('.pl-summary').count():
        page.evaluate('__play.end()')
    page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    page.wait_for_timeout(200)


# ---------- the exercise page and the level displays ----------

def run_page(b, C, w, hgt, touch):
    tag = f'page {w}x{hgt}'
    ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    seed(page, 'rotate', 97, False)
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="level"] [data-elite="page"]', timeout=8000)
    blk = page.locator('[data-section="level"] [data-elite="page"]')
    place = page.evaluate('''(() => { const n = document.querySelector('[data-section="level"] .px-lvl-num'), e = document.querySelector('[data-section="level"] [data-elite="page"]');
      const sw = e && e.querySelector('.px-switch'), r = sw ? sw.getBoundingClientRect() : null;
      return { after: !!n && !!e && !!(n.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING), top: r ? Math.round(r.top + scrollY) : null, inPractise: !!document.querySelector('[data-section="practise"] [data-elite="page"]') }; })()''')
    hint = blk.locator('.px-field-hint').inner_text()
    C.ok(place['after'] and not place['inPractise'] and place['top'] is not None and place['top'] + 44 <= hgt and not blk.locator('input').is_checked() and 'Elite levels' in blk.inner_text(),
         f'{tag}: Rotate\'s page: "Elite levels" right under the level, on the first screen (top {place["top"]} of {hgt}), off')
    C.ok('turns about axes tilted two ways' in hint and 'five options with one to three turned copies' in hint and 'end arms of the same length' in hint
         and 'equal end arms' not in hint and 'copies among five' not in hint and 'about level 95' in hint and 'every second session' in hint, f'{tag}: its line names the ladder in plain words, the gate and how often it then comes ({hint[:90]}…)')
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    C.ok('97' in lvl and '100 +' not in lvl, f'{tag}: level 97 reads as before ({lvl!r})')
    blk.screenshot(path=str(OUT / f'page_off_{w}.png'))
    blk.locator('.px-switch').click()
    page.wait_for_timeout(300)
    s = page.evaluate(STATE_JS, 'rotate')
    C.ok(s['st']['on'] and s['ev'][-1] == {'on': 1, 'via': 'page'}, f'{tag}: switched on: stored and logged ({s["ev"][-1:]})')
    C.ok(page.evaluate('!!document.activeElement && !!document.activeElement.closest("[data-elite=page]")'), f'{tag}: the focus stays on the switch after the page redraws')
    page.wait_for_timeout(150)
    C.ok('on for Rotate' in page.locator('[data-elite="page"] .px-elite-status').inner_text(), f'{tag}: the status line says so after the redraw')
    hint = page.locator('[data-elite="page"] .px-field-hint').inner_text()
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    C.ok('97' in lvl and '100 +' not in lvl, f'{tag}: switched on with no elite answers, the level does not move ({lvl!r})')
    C.ok('from about level 95: your level is there' in hint and page.locator('[data-elite="page"] [data-elite-go="now"]').count() == 1 and len(hint) < 180, f'{tag}: at the gate the line says so, and Play elite now is under it (fresh-player run f3; 1.4.2: {len(hint)} characters)')
    cnt = page.locator('[data-elite="page"] [data-elite-count]')
    C.ok(cnt.count() == 1 and cnt.inner_text() == 'Elite answers: 0 of the 10 that let your level go past 100.', f'{tag}: under the switch, the count of elite answers ({cnt.inner_text() if cnt.count() else None!r})')
    # a rating past the top, switched on, no elite answers yet: still 100, the settings of the top of 1–100
    seed(page, 'rotate', 115, True, 0.3, 0)
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="level"] .px-lvl-num', timeout=8000)
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    lt = page.locator('[data-section="level"]').inner_text()
    C.ok('100 +' not in lvl and '100' in lvl and 'elite settings' not in lt and 'Elite answers: 0 of the 10' in lt, f'{tag}: a rating past the top with no elite answers reads 100, the count under the switch ({lvl!r})')
    page.locator('[data-section="level"]').screenshot(path=str(OUT / f'page_level_noanswers_{w}.png'))
    # fix round 3: a range without width reads "about 100", wherever levels are shown
    seed(page, 'rotate', 160, False, 0.02)
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="level"] .px-lvl-num', timeout=8000)
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    C.ok('about 100' in lvl and '100–100' not in lvl, f'{tag}: at the very top the page reads "about 100", no range without width ({lvl!r})')
    flat = []
    for route in ('library', 'home', 'progress'):
        to_route(page, route)
        page.wait_for_timeout(300)
        if '100–100' in body_text(page):
            flat.append(route)
    C.ok(not flat, f'{tag}: no "100–100" on the Library, Today or Progress ({flat})')
    # past 100, with elite answers in
    seed(page, 'rotate', 115, True)
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="level"] .px-lvl-num', timeout=8000)
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    lt = page.locator('[data-section="level"]').inner_text()
    top = page.evaluate('PX.engine.elite.topLevel(PX.ex.get("rotate"))')
    bar_top = page.evaluate('(() => { const b = document.querySelector("[data-section=level] .px-bar--elite"); return b ? +b.getAttribute("data-elite-top") : null; })()')
    C.ok('100 + 15' in lvl and bar_top == top and page.locator('[data-elite="page"] [data-elite-count]').count() == 0, f'{tag}: level 115 reads "100 + 15" on the page ({lvl!r}), the bar runs to {bar_top} ({top}); the count is gone once the level moved')
    C.ok('elite settings 1 to 2 of 5, the newest: 14 cubes' in lt and 'angle' not in lt.split('Handles')[1].split('.')[0], f'{tag}: the settings name the elite step, no angle ({lt.split("Handles")[1][:80]!r})')
    page.locator('[data-section="level"]').screenshot(path=str(OUT / f'page_level_{w}.png'))
    to_route(page, 'library')
    page.wait_for_selector('.px-excard[data-ex="rotate"] .px-lvl-num', timeout=8000)
    card_txt = page.locator('.px-excard[data-ex="rotate"] .px-lvl-num').inner_text()
    C.ok('100 + 15' in card_txt, f'{tag}: the Library card too ({card_txt!r})')
    to_route(page, 'progress')
    page.wait_for_timeout(300)
    C.ok('100 + 15' in body_text(page), f'{tag}: Progress prints "100 + 15"')
    page.screenshot(path=str(OUT / f'progress_{w}.png'))
    # switched off: back at 100 everywhere
    page.evaluate('(() => { const r = PX.core.store.state; r.ex.rotate.best = { block: { level: 112, acc: 0.8, n: 10, at: Date.now() } }; PX.core.store.save(); })()')
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="level"] [data-elite="page"]', timeout=8000)
    page.locator('[data-section="level"] [data-elite="page"] .px-switch').click()
    page.wait_for_timeout(300)
    lvl = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    s = page.evaluate(STATE_JS, 'rotate')
    C.ok(not s['st']['on'] and s['ev'][-1] == {'on': 0, 'via': 'page'} and '100 +' not in lvl and '100' in lvl, f'{tag}: switched off: logged, the page reads 100 ({lvl!r})')
    best = page.locator('[data-section="level"]').inner_text()
    C.ok('elite level 100 + 12' in best, f'{tag}: a best block past 100 says it was elite (RV-code-1.4 L6)')
    to_route(page, 'library')
    page.wait_for_selector('.px-excard[data-ex="rotate"] .px-lvl-num', timeout=8000)
    C.ok('100 +' not in page.locator('.px-excard[data-ex="rotate"] .px-lvl-num').inner_text(), f'{tag}: and the Library card')
    # Spin names Speed mode first; Fold has no switch
    to_route(page, 'exercise/spin')
    page.wait_for_selector('[data-section="level"] [data-elite="page"]', timeout=8000)
    sh = page.locator('[data-section="level"] [data-elite="page"] .px-field-hint').inner_text()
    C.ok(sh.startswith('Speed mode is the first way past the top') and 'shapes of 10 squares' in sh, f'{tag}: Spin\'s line names Speed mode first ({sh[:70]}…)')
    page.locator('[data-section="level"]').screenshot(path=str(OUT / f'page_spin_{w}.png'))
    to_route(page, 'exercise/fold')
    page.wait_for_selector('[data-section="practise"]', timeout=8000)
    C.ok(page.locator('[data-elite="page"]').count() == 0, f'{tag}: no switch on Fold\'s page')
    # the plateau's ceiling card on Today
    page.evaluate('''(() => { const r = PX.core.store.state, t = Date.now(); r.plateau = r.plateau || {}; r.plateau.list = r.plateau.list || [];
      r.plateau.list.push({ id: 'rotate:' + t, exId: 'rotate', disp: null, at: t, session: 'x', kind: 'ceiling', n: [0, 640], sessions: 16, days: 16,
        beta: 0, se: 0.07, rt: null, level: { lv: 97, lo: 93, hi: 100 }, row: 0, reason: null, change: null, detail: { elite: 1 }, eligible: [],
        drawn: 0, seed: 1, trial: null, verdict: null, shown: { summary: 0, today: 0 }, fit: { a: 0, aSe: 0, gamma: 0, phi: 0 } });
      PX.core.store.save(); })()''')
    page.evaluate("PX.ui.hooks.mute((id) => id === 'plateau.today')")
    to_route(page, 'home')
    page.wait_for_selector('.px-slot--plateau', timeout=8000)
    slot = page.locator('.px-slot--plateau')
    C.ok('top of the ladder' in slot.inner_text() and slot.locator('[data-plateau-go="elite"]').count() == 1, f'{tag}: Today\'s ceiling card offers the elite levels')
    slot.screenshot(path=str(OUT / f'today_ceiling_{w}.png'))
    slot.locator('[data-plateau-go="elite"]').click()
    page.wait_for_selector('[data-section="level"] [data-elite="page"]', timeout=8000)
    C.ok(page.evaluate('location.hash').endswith('exercise/rotate') or page.locator('[data-elite-ex="rotate"]').count() == 1, f'{tag}: its button opens Rotate\'s page')
    page.evaluate("PX.ui.hooks.mute(true)")
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


# ---------- the offer on the summary ----------

def run_offer(b, C):
    tag = 'offer 390'
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    long_sessions(page)
    page.evaluate("PX.ui.hooks.mute((id) => id === 'elite.offer' || id === 'elite.count')")
    seed(page, 'rotate', 85, False)
    go(page, {'mode': 'train', 'exId': 'rotate'})
    end_session(page)
    C.ok(page.locator('[data-elite-offer]').count() == 0, f'{tag}: no offer below the top (level 85)')
    seed(page, 'rotate', 108, False, 0.25)  # a rating above the top: the shown level 100, its range 96–100
    # every answer right from here: with one in twenty wrong, the range's low end fell under the offer's 90 by the third
    # session in 4 of 400 simulated runs, and the last offer never came
    go(page, {'mode': 'train', 'exId': 'rotate'})
    end_session(page, right=1)
    off = page.locator('[data-elite-offer="rotate"]')
    C.ok(off.count() == 1 and 'Rotate: the top of the ladder' in off.inner_text(), f'{tag}: at the top, the summary offers Rotate\'s elite levels')
    btns = [x for x in off.locator('button:visible').all_inner_texts()]
    C.ok(btns == ['Switch on elite levels', 'Not now', 'Don’t ask again'], f'{tag}: Switch on, Not now, Don\'t ask again ({btns})')
    ot = off.inner_text()
    C.ok('five options with one to three turned copies' in ot and 'end arms of the same length' in ot and 'equal end arms' not in ot and 'copies among five' not in ot
         and 'Rotate’s page in the Library, under Your level' in ot, f'{tag}: the offer in plain words, saying where the switch is')
    s = page.evaluate(STATE_JS, 'rotate')
    C.ok(s['st']['offered'] is not None and s['ev'][-1].get('offer') == 'shown', f'{tag}: the showing is stored and logged')
    off.screenshot(path=str(OUT / 'offer_rotate_390.png'))
    page.screenshot(path=str(OUT / 'offer_summary_390.png'), full_page=True)
    off.locator('[data-elite-answer="later"]').click()
    page.wait_for_timeout(200)
    s = page.evaluate(STATE_JS, 'rotate')
    days = page.evaluate('(s) => (s.later - Date.now()) / 86400000', s['st'])
    C.ok(s['ev'][-1] == {'offer': 'later'} and 27.9 < days < 28.1 and not s['st']['on'] and off.locator('button:disabled').count() == 3,
         f'{tag}: Not now: asked again in four weeks ({days:.2f} days), the buttons done')
    foc = page.evaluate('(() => { const a = document.activeElement; return a ? String(a.className) : ""; })()')
    C.ok('px-elite-status' in foc and off.locator('[data-elite-go="page"]').is_visible(), f'{tag}: the focus moves to the status line (RV-code-1.4 L4), a button opens Rotate\'s page ({foc!r})')
    # RV-code-1.4 L3: the same summary drawn again keeps its panel (answered); another summary finds the offer seen
    l3 = page.evaluate('''(() => { const r = PX.core.store.state, X = PX.ui.elite._;
      r.elite.rotate.later = Date.now() - 1000; delete r.elite.rotate.never;
      const res = { summary: { per: [{ exId: 'rotate', level: { after: 100, lo: 96, hi: 100 } }] } }, ctx = { res, rec: r, mode: 'train', now: Date.now() };
      const a = X.offerPanel(ctx), offered = r.elite.rotate.later, b = X.offerPanel(ctx), c = X.offerPanel({ res: { summary: res.summary }, rec: r, mode: 'train', now: Date.now() });
      const out = { a: !!a, b: !!b && b.el.getAttribute('data-elite-offer') === 'rotate', same: r.elite.rotate.later === offered, c: !!c };
      r.elite.rotate.later = Date.now() + 28 * 86400000; PX.core.store.save(); return out; })()''')
    C.ok(l3 == {'a': True, 'b': True, 'same': True, 'c': False}, f'{tag}: the same summary drawn again keeps the offer; another one does not ask (RV-code-1.4 L3) {l3}')
    go(page, {'mode': 'train', 'exId': 'rotate'})
    end_session(page, right=1)
    C.ok(page.locator('[data-elite-offer]').count() == 0, f'{tag}: the next summary does not ask again')
    # four weeks later (the Not now moved back): Switch on
    page.evaluate('(() => { const r = PX.core.store.state; r.elite.rotate.later = Date.now() - 1000; PX.core.store.save(); })()')
    go(page, {'mode': 'train', 'exId': 'rotate'})
    end_session(page, right=1)
    page.locator('[data-elite-offer="rotate"] [data-elite-answer="on"]').click()
    page.wait_for_timeout(200)
    s = page.evaluate(STATE_JS, 'rotate')
    C.ok(s['st']['on'] and s['ev'][-1] == {'on': 1, 'via': 'offer'}, f'{tag}: Switch on: stored and logged (via offer)')
    # the same player's next session deals elite items, and the answer is logged as one
    go(page, {'mode': 'train', 'exId': 'rotate'})
    found = find_item(page, '__play.exId === "rotate" && __play.item.elite >= 1')
    C.ok(found, f'{tag}: after switching on, the next Train session deals elite items')
    if found:
        C.ok((page.evaluate(FIT_JS)['tag'] or '').lower() == 'elite', f'{tag}: tagged Elite')
        page.evaluate('__play.answer(true)')
        wait_state(page, 'reveal')
        row = page.evaluate('''(() => { const r = PX.core.store.state, t = r.trials[r.trials.length - 1], d = PX.ex.get('rotate');
          return { code: t[3], count: PX.ex.count(d), params: PX.engine.elite.decode(d, t[3]), item: __play.item.params }; })()''')
        C.ok(row['code'] >= row['count'] and row['params'] == row['item'], f'{tag}: the answer is logged with an elite code that reads back ({row["params"]})')
    end_session(page, answers=4)
    # fix round 3: the summary says how many elite items came and how many of the 10 answers are in
    line = page.locator('.pl-summary [data-elite-count="rotate"]')
    n_now = page.evaluate('PX.engine.elite.state(PX.core.store.state, "rotate").n')
    C.ok(line.count() == 1 and 'elite item' in line.inner_text() and f'elite answers so far: {n_now} of the 10 that let your level go past 100' in line.inner_text(),
         f'{tag}: the summary counts the elite items and the answers in ({line.inner_text() if line.count() else None!r}; n = {n_now})')
    page.locator('.pl-summary .px-elite-summary').screenshot(path=str(OUT / 'summary_count_390.png')) if line.count() else None
    # the trial CSV and the Log name the elite settings
    csv_text = page.evaluate('PX.core.store.exportCSV()')
    C.ok(';elite=' in csv_text and 'axis=double-oblique' in csv_text, f'{tag}: the trial CSV names elite rows\' settings')
    to_route(page, 'log')
    page.wait_for_selector('details.px-sess', timeout=8000)
    # (this test's sessions follow each other within seconds, so the Log's time windows may file a row under the session
    # before: every session is opened)
    page.evaluate('document.querySelectorAll("details.px-sess").forEach((d) => { d.open = true; })')
    page.wait_for_timeout(400)
    cells = page.locator('details.px-sess[open] .px-log-set').all_inner_texts()
    el_cells = [c for c in cells if c.startswith('Elite ')]
    C.ok(el_cells and 'double-oblique' in el_cells[0], f'{tag}: the Log names an elite row\'s settings ({el_cells[:1]})')
    cell = page.locator('details.px-sess[open] .px-log-set', has_text='Elite ').first
    if cell.count():
        cell.scroll_into_view_if_needed()
        page.screenshot(path=str(OUT / 'log_elite_390.png'))
    # Spin: Speed first; Don't ask again
    seed(page, 'spin', 108, False, 0.25)
    go(page, {'mode': 'train', 'exId': 'spin'})
    end_session(page, right=1)
    sp = page.locator('[data-elite-offer="spin"]')
    sb = sp.locator('button').all_inner_texts() if sp.count() else []
    C.ok(sp.count() == 1 and sb[:2] == ['Start Speed', 'Switch on elite levels'] and 'Speed mode is the first way past the top' in sp.inner_text(),
         f'{tag}: Spin\'s offer names Speed mode first ({sb})')
    sp.screenshot(path=str(OUT / 'offer_spin_390.png'))
    sp.locator('[data-elite-answer="never"]').click()
    page.wait_for_timeout(200)
    s = page.evaluate(STATE_JS, 'spin')
    C.ok(s['st']['never'] and s['ev'][-1] == {'offer': 'never'}, f'{tag}: Don\'t ask again: stored and logged')
    page.evaluate('(() => { const r = PX.core.store.state; r.elite.spin.later = Date.now() - 1000; PX.core.store.save(); })()')
    go(page, {'mode': 'train', 'exId': 'spin'})
    end_session(page, right=1)
    C.ok(page.locator('[data-elite-offer]').count() == 0, f'{tag}: never again, even after four weeks')
    page.evaluate("PX.ui.hooks.mute(true)")
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


# ---------- elite items in Train ----------

def check_item(page, C, tag, phone, name):
    f = page.evaluate(FIT_JS)
    it = f.get('item') or {}
    C.ok(not f['bad'], f'{tag}: {name}: the stem and every control on the screen {f["bad"][:3]}')
    if phone:
        C.ok(not f['scrolls'] and not f['sideways'], f'{tag}: {name}: the page does not scroll')
    C.ok(not f['small'] and f['minTile'] >= 44, f'{tag}: {name}: tiles at least 44 px (smallest {f["minTile"]} px) {f["small"][:2]}')
    C.ok(f['tag'] is not None and f['tag'].lower() == 'elite' and f['tagIn'], f'{tag}: {name}: the Elite tag, a word inside the stage ({f["tag"]!r})')
    page.screenshot(path=str(OUT / f'{name.replace(" ", "_")}_{tag.split()[-1]}.png'))
    return it


TAGS_JS = '''(fig) => [...document.querySelectorAll('.pl-grid .px-choice')].map((c) => { const t = c.querySelector('.ex-tag:not([hidden])'), f = c.querySelector(fig);
  if (!t || !f) return null; const a = t.getBoundingClientRect(), s = f.getBoundingClientRect(), r = c.getBoundingClientRect();
  return { gap: Math.round(a.top - s.bottom), inside: a.bottom <= r.bottom + 0.5 && a.top >= r.top, fig: Math.round(s.width) }; })'''


def keyboard_pick(page, C, tag):
    words = page.evaluate('''(() => { const g = document.querySelector('.pl-trial .pl-goal:not([hidden])'), k = document.querySelector('.pl-trial .pl-newkind:not([hidden])');
      return [g ? g.textContent : '', k ? k.textContent : ''].join(' | '); })()''')
    C.ok('of the five options' in words and 'pick every turned copy' in words and 'two turned copies' not in words,
         f'{tag}: the first five-option item says how it works ({words[:120]!r})')
    it = page.evaluate('({ key: __play.key, pick: __play.item.nPick, n: __play.item.nOptions })')
    conf = page.locator('.pl-confirm .px-btn:not([data-enlarge])').first
    words = page.locator('.pl-confirm-text').inner_text()
    C.ok(it['pick'] == [1, 3] and it['n'] == 5 and conf.is_disabled() and 'Pick 1 to 3' in words, f'{tag}: five options, Confirm held until a pick ("{words}")')
    for i in it['key']:
        page.keyboard.press(str(i + 1))
        page.wait_for_timeout(60)
    C.ok(not conf.is_disabled(), f'{tag}: {len(it["key"])} picks: Confirm ready')
    page.keyboard.press('Enter')
    wait_state(page, 'reveal')
    last = page.evaluate('({ ok: __play.last.result.correct, src: __play.last.source })')
    C.ok(last == {'ok': True, 'src': 'key'}, f'{tag}: picked by keyboard and confirmed with Enter: right ({last})')


def run_items(b, C, w, hgt, touch):
    tag = f'items {w}x{hgt}'
    phone = touch
    ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    long_sessions(page)
    # Rotate at the top of the ladder: five-option picks of 16 cubes
    seed(page, 'rotate', 139, True, 0.25)
    # Free play's adaptive items (one exercise, every variant; the elite hook deals there too, ratings untouched)
    go(page, {'mode': 'free', 'exId': 'rotate', 'run': '1', 'trials': 40})
    found = find_item(page, '__play.exId === "rotate" && __play.item.elite === 5')
    C.ok(found, f'{tag}: Rotate at level 139 deals elite five-option items')
    if found:
        it = check_item(page, C, tag, phone, 'rotate five')
        C.ok(it.get('cells') == 16 and it.get('n') == 5, f'{tag}: rotate five: 16 cubes, five options ({it})')
        keyboard_pick(page, C, tag + ' rotate')
        # fresh-player run f3: on a phone the copy of Pause that floats once the title row is scrolled away covered the tag
        page.evaluate('window.scrollTo(0, 200)')
        page.wait_for_timeout(250)
        tp = page.evaluate('''(() => { const t = document.querySelector('.pl-trial .ex-elite-tag:not([hidden])'), p = document.querySelector('.pl-float-pause'); if (!t || !p) return null;
          const a = t.getBoundingClientRect(), b = p.getBoundingClientRect(), on = getComputedStyle(p).display !== 'none';
          return { on, tag: [a.left, a.top, a.right, a.bottom].map(Math.round), pause: [b.left, b.top, b.right, b.bottom].map(Math.round),
            clear: !on || a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom }; })()''')
        C.ok(tp is not None and tp['clear'], f'{tag}: the Elite tag stays clear of the floating Pause ({tp})')
        page.evaluate('__play.next()')
    plain = find_item(page, '__play.exId === "rotate" && !__play.item.elite', 80)
    if plain:
        C.ok(page.evaluate(FIT_JS)['tag'] is None, f'{tag}: an ordinary item at the top has no Elite tag')
    # a samediff item past the ordinary top (14 or 16 cubes)
    page.evaluate('__play.end()')
    page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    seed(page, 'rotate', 118, True, 0.25)
    go(page, {'mode': 'train', 'exId': 'rotate'})
    if find_item(page, '__play.exId === "rotate" && __play.item.elite >= 2 && __play.item.variant === "samediff"'):
        it = check_item(page, C, tag, phone, 'rotate samediff')
        C.ok(it.get('cells') in (14, 16), f'{tag}: rotate samediff: {it.get("cells")} cubes')
    else:
        C.ok(False, f'{tag}: Rotate at level 118 deals a samediff elite item of 14 or 16 cubes')
    end_session(page, answers=10)
    txt = page.locator('.pl-summary').inner_text()
    C.ok('100 + ' in txt, f'{tag}: the Train summary prints the level past 100 ("100 + …")')
    # Spin at its top: five-option picks of 11 cells
    seed(page, 'spin', 128, True, 0.25)
    go(page, {'mode': 'free', 'exId': 'spin', 'run': '1', 'trials': 40})
    found = find_item(page, '__play.exId === "spin" && __play.item.elite === 3')
    C.ok(found, f'{tag}: Spin at level 128 deals elite five-option items')
    if found:
        it = check_item(page, C, tag, phone, 'spin five')
        C.ok(it.get('cells') == 11 and it.get('n') == 5, f'{tag}: spin five: 11 cells, five options ({it})')
        keyboard_pick(page, C, tag + ' spin')
        # the verdict tag of every option under its figure, tall shapes too (from play.py's fresh-player round: Spin's pick
        # items are its elite five options alone since 1.4)
        page.wait_for_timeout(300)
        ov = page.evaluate(TAGS_JS, '.ex-spin-svg--opt')
        C.ok(len(ov) == 5 and all(x and x['gap'] >= 0 and x['inside'] for x in ov), f'{tag}: spin five: each tag sits under its figure, inside its option ({ov})')
    page.evaluate('__play.end()')
    # the Log's words for the five-option question ("pick two" stood beside "among five" until 21 Dec)
    page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    to_route(page, 'log')
    page.wait_for_selector('details.px-sess', timeout=8000)
    page.evaluate('document.querySelectorAll("details.px-sess").forEach((d) => { d.open = true; })')
    page.wait_for_timeout(400)
    five = [c for c in page.locator('details.px-sess[open] .px-log-set').all_inner_texts() if c.startswith('Elite ') and 'five' in c]
    C.ok(len(five) >= 1 and not any('pick two' in c for c in five), f'{tag}: the Log names the five-option question, not "pick two" ({five[:2]})')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


# ---------- what is new about an elite item, once in words (Rotate's item.task; js/ex/rotate/learn.js goals) ----------

ROTATE_TASKS = [('elite-axis', 99), ('elite-axis-pick', 99), ('elite-cubes', 112), ('elite-cubes-pick', 112), ('elite-ends', 124), ('elite-ends-pick', 124)]
UNSEE_JS = "(() => { const s = PX.core.store.state.ui.seen || {}; Object.keys(s).filter((k) => k.startsWith('kind:rotate:')).forEach((k) => { delete s[k]; }); })()"
LINE_JS = '''(task) => { const g = PX.ex.learn('rotate').goals[task], say = 'New kind of item: ' + g.charAt(0).toLowerCase() + g.slice(1);
  const l = document.querySelector('.pl-trial .pl-newkind'), goal = document.querySelector('.pl-player .pl-goal'), p = document.querySelector('.pl-player');
  const inView = (e) => { if (!e || e.hidden) return false; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && r.height > 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
  return { line: inView(l) && l.textContent === say, marked: p.hasAttribute('data-newkind-goal') && inView(goal) && goal.textContent === g, any: inView(l) || p.hasAttribute('data-newkind-goal'), text: l ? l.textContent : null }; }'''

# the Elite tag on a same-or-mirror item, now and once the title row has scrolled away (its copy of Pause floats at the corner)
TAG_JS = '''() => { const q = (s) => { const e = document.querySelector(s); if (!e || e.closest('[hidden]') || !e.getClientRects().length || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const t = q('.ex-elite-tag'), away = (b) => !b || !t || t[2] <= b[0] || b[2] <= t[0] || t[3] <= b[1] || b[3] <= t[1];
  const ref = q('.ex-rotate-stage .ex-label'), cmp = q('.ex-rotate-label--cmp'), pause = q('.pl-float-pause');
  return { tag: t, ref, cmp, pause, clear: away(ref) && away(cmp) && away(pause) }; }'''


def find_first(page, pred_js, limit=500):
    """find_item for a first meeting: looking at an item and answering it are one call, so no item goes by unlooked at."""
    for _ in range(limit):
        if page.locator('.pl-summary').count():
            return False
        r = page.evaluate(f'''(() => {{ if (document.querySelector('[data-card-box]')) return 'card'; const s = __play.state;
          if (s === 'respond') {{ if ({pred_js}) return 'found'; __play.answer(Math.random() < 0.8).catch(() => 0); return 'answered'; }}
          if (s === 'reveal' || s === 'showme') __play.next(); return s; }})()''')
        if r == 'found':
            return True
        if r == 'card' and page.locator('[data-card-box] .px-btn--primary').count():
            page.locator('[data-card-box] .px-btn--primary').first.click()
        page.wait_for_timeout(60)
    return False


def run_kinds(b, C, w, hgt, touch):
    tag = f'kinds {w}x{hgt}'
    ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    long_sessions(page)
    for task, level in ROTATE_TASKS:
        seed(page, 'rotate', level, True, 0.25)
        page.evaluate(UNSEE_JS)
        go(page, {'mode': 'free', 'exId': 'rotate', 'run': '1', 'trials': 80})
        pred = f'__play.exId === "rotate" && !!__play.item && __play.item.task === "{task}"'
        if not find_first(page, pred):
            C.ok(False, f'{tag}: {task}: an item to check at level {level}')
            page.evaluate('__play.end()')
            continue
        page.wait_for_timeout(250)
        x = page.evaluate(LINE_JS, task)
        C.ok(x['line'] if touch else x['marked'], f'{tag}: {task}: its first item says what is new, in view ({x})')
        check_item(page, C, tag, touch, f'kind {task}')
        if not task.endswith('-pick'):  # beside the labels in both layouts of the two figures (DECISIONS 22 Dec)
            tg = page.evaluate(TAG_JS)
            C.ok(tg['tag'] and tg['ref'] and tg['cmp'] and tg['clear'], f'{tag}: {task}: the Elite tag is clear of both labels ({tg})')
        page.evaluate('__play.answer(true)')
        page.wait_for_function('__play.state === "reveal" || __play.state === "showme"', timeout=8000)
        if not task.endswith('-pick'):
            page.wait_for_timeout(250)
            tg = page.evaluate(TAG_JS)
            C.ok(tg['tag'] and tg['clear'], f'{tag}: {task}: and after the answer, clear of the floating Pause too ({tg})')
        page.evaluate('__play.next()')
        if find_first(page, pred):
            C.ok(not page.evaluate(LINE_JS, task)['any'], f'{tag}: {task}: the next such item has no line')
        page.evaluate('__play.end()')
        page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


# ---------- the player's fix round 2 (js/ui/play.js, css/play.css): picks, Enlarge, the strip's room, Watch ----------

SIG_JS = "(() => { const s = JSON.stringify(__play.item || null); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; })()"
SHEET_JS = r"""() => { const d = document.querySelector('.px-modal.pl-enlarge'); if (!d) return null;
  const pics = [...d.querySelectorAll('.pl-enl-box > *')].map((x) => { const r = x.getBoundingClientRect(); let ink = null;
    if (x.tagName.toLowerCase() === 'canvas') { const g = x.getContext('2d'), w = x.width, h = x.height, a = g.getImageData(0, 0, w, h).data, c = [a[0], a[1], a[2]]; ink = 0;
      for (let i = 0; i < a.length; i += 16) if (Math.abs(a[i] - c[0]) + Math.abs(a[i + 1] - c[1]) + Math.abs(a[i + 2] - c[2]) > 40) ink++; }
    else ink = x.querySelectorAll('path, polygon, polyline').length;
    return { tag: x.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height), ink }; });
  const r = d.getBoundingClientRect();
  return { pics, cap: (d.querySelector('.pl-enl-fig.is-option figcaption') || {}).textContent || '', inView: r.top >= -0.5 && r.bottom <= innerHeight + 0.5,
    btns: [...d.querySelectorAll('.pl-enl-nav .px-btn')].map((b) => Math.round(b.getBoundingClientRect().height)) }; }"""
TALL_JS = r"""() => { const n = document.querySelector('.pl-feedback .pl-notes') || document.querySelector('.pl-feedback');
  const x = document.createElement('div'); x.className = 'px-test-tall'; x.style.height = '180px'; n.appendChild(x); __play.keepMarks(); }"""
COVER_JS = r"""() => { const f = document.querySelector('.pl-feedback').getBoundingClientRect().top;
  return [...document.querySelectorAll('.pl-grid .px-choice')].map((b) => Math.round(b.getBoundingClientRect().bottom - f)); }"""
PRESSED_JS = '[...document.querySelectorAll(".pl-grid .px-choice")].map((b) => b.getAttribute("aria-pressed") === "true")'
TURN_JS = r"""() => ({ st: __play.state, cards: document.querySelectorAll('[data-card-box]').length,
  next: document.querySelector('[data-showme-next]') && !document.querySelector('[data-showme-next]').hidden ? document.querySelector('[data-showme-next]').firstChild.textContent.trim() : null })"""
TURNTXT_JS = r"""() => ({ line: (document.querySelector('.pl-wtg-text') || {}).textContent || '', strip: (document.querySelector('.pl-verdict') || {}).textContent || '',
  again: !!document.querySelector('[data-turn-again]'), skip: !!document.querySelector('[data-turn-skip]') })"""


def run_fixes(b, C, w, hgt):
    tag = f'fixes {w}x{hgt}'
    ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    long_sessions(page)
    # (6) a pick past the most an item takes is refused, and says so; Enter too early says so
    seed(page, 'rotate', 60, False)
    go(page, {'mode': 'free', 'exId': 'rotate', 'run': '1', 'trials': 20, 'params': {'angle': 3, 'axis': 0, 'cubes': 1, 'variant': 'pick'}})
    if find_item(page, '__play.exId === "rotate" && __play.item.answer === "multi" && __play.item.nOptions === 4', 40):
        pressed = lambda: page.evaluate(PRESSED_JS)
        line = lambda: page.locator('.pl-confirm-text').inner_text()
        page.keyboard.press('1')
        page.keyboard.press('Enter')
        page.wait_for_timeout(80)
        C.ok(state(page) == 'respond' and 'Pick 2 first' in line(), f'{tag}: Enter with one pick of two says so ({line()!r})')
        page.keyboard.press('2')
        page.keyboard.press('3')
        page.wait_for_timeout(80)
        C.ok(pressed() == [True, True, False, False] and '2 picked already' in line(), f'{tag}: a third pick by key is refused and the line says why ({pressed()}, {line()!r})')
        page.locator('.pl-grid .px-choice').nth(3).tap()
        page.wait_for_timeout(80)
        C.ok(pressed() == [True, True, False, False], f'{tag}: a third pick by touch too ({pressed()})')
        page.keyboard.press('2')
        page.wait_for_timeout(80)
        C.ok(pressed() == [True, False, False, False] and line() == 'Pick 2, then confirm.', f'{tag}: taking one back restores the line ({line()!r})')
        page.keyboard.press('4')
        C.ok(not page.locator('.pl-confirm .px-btn').first.is_disabled(), f'{tag}: two picks: Confirm ready')
    else:
        C.ok(False, f'{tag}: a four-option pick item in Free play')
    page.evaluate('__play.end()')
    page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    # (4) Enlarge on elite five-option items: Spin, then Rotate (its reference comes from the live 3D view)
    for ex, lv, pred in (('spin', 128, '__play.item.elite === 3'), ('rotate', 139, '__play.item.elite === 5')):
        seed(page, ex, lv, True, 0.25)
        go(page, {'mode': 'free', 'exId': ex, 'run': '1', 'trials': 40})
        if not find_item(page, f'__play.exId === "{ex}" && {pred}'):
            C.ok(False, f'{tag}: {ex}: an elite five-option item')
            page.evaluate('__play.end()')
            continue
        btn = page.locator('[data-enlarge]')
        bb = btn.bounding_box() if btn.count() else None
        f = page.evaluate(FIT_JS)
        pl = page.evaluate(PLACE_JS)
        C.ok(bb is not None and bb['height'] >= 43.5 and bb['y'] >= 0 and bb['y'] + bb['height'] <= hgt and not f['scrolls'] and pl['at'] == 'cell' and pl['over'] == 0,
             f'{tag}: {ex}: Enlarge in the free cell of the last row, over no option, on the screen, {round(bb["height"]) if bb else None} px tall; the page does not scroll')
        page.screenshot(path=str(OUT / f'enlarge_item_{ex}_{w}.png'))
        page.keyboard.press('1')
        btn.tap()
        page.wait_for_timeout(300)
        sh = page.evaluate(SHEET_JS)
        ok_pics = bool(sh) and len(sh['pics']) == 2 and all(x['ink'] and x['w'] >= 180 for x in sh['pics'])
        C.ok(ok_pics and sh['inView'] and min(sh['btns']) >= 43.5 and state(page) == 'paused' and sh['cap'].startswith('Option 1 of 5 · picked'),
             f'{tag}: {ex}: the sheet shows the reference and option 1 large, on the screen, and the item waits, paused ({sh and sh["pics"]}, {sh and sh["cap"]!r})')
        page.screenshot(path=str(OUT / f'enlarge_sheet_{ex}_{w}.png'))
        if ex == 'rotate':  # fresh-player run f3: the option looked jagged, a 113 px snapshot stretched to 305
            src = page.evaluate("(document.querySelector('.pl-enlarge .pl-enl-fig.is-option') || { getAttribute: () => null }).getAttribute('data-from')")
            C.ok(src == 'view', f'{tag}: {ex}: the sheet draws the option again at its size, not from its small tile ({src})')
        page.keyboard.press('ArrowRight')
        c2 = page.evaluate(SHEET_JS)['cap']
        page.keyboard.press('5')
        c5 = page.evaluate(SHEET_JS)['cap']
        page.keyboard.press('ArrowRight')
        c1 = page.evaluate(SHEET_JS)['cap']
        C.ok(c2.startswith('Option 2 of 5') and c5.startswith('Option 5 of 5') and c1.startswith('Option 1 of 5'), f'{tag}: {ex}: the arrows and the digits show another option ({c2!r}, {c5!r}, {c1!r})')
        page.keyboard.press('Escape')
        page.wait_for_timeout(250)
        sel = page.evaluate(PRESSED_JS)
        C.ok(state(page) == 'respond' and page.locator('.px-modal').count() == 0 and sel == [True, False, False, False, False], f'{tag}: {ex}: closed, the item goes on with its pick ({sel})')
        page.keyboard.press('z')
        page.wait_for_timeout(250)
        C.ok(page.locator('.px-modal.pl-enlarge').count() == 1, f'{tag}: {ex}: Z opens it too')
        page.locator('[data-enlarge-close]').tap()
        page.wait_for_timeout(250)
        # (5) after an answer the strip, however tall, leaves every option above it (the page scrolls them up)
        page.evaluate('__play.answer(false)')
        wait_state(page, 'reveal')
        page.evaluate(TALL_JS)
        page.wait_for_timeout(300)
        cov = page.evaluate(COVER_JS)
        C.ok(max(cov) <= 1, f'{tag}: {ex}: after an answer a strip grown by a note leaves every option above it (bottoms against its top: {cov})')
        page.screenshot(path=str(OUT / f'reveal_tall_{ex}_{w}.png'))
        C.ok(page.locator('[data-enlarge]').count() == 0 or not page.locator('[data-enlarge]').is_visible(), f'{tag}: {ex}: no Enlarge after the answer')
        page.evaluate('__play.end()')
        page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    # no Enlarge where the options are words (same or mirror), nor in Speed
    seed(page, 'spin', 60, False)
    go(page, {'mode': 'free', 'exId': 'spin', 'run': '1', 'trials': 20, 'params': {'angle': 3, 'cells': 1, 'variant': 'samediff'}})
    if find_item(page, '__play.exId === "spin" && __play.item.variant === "samediff"', 40):
        page.keyboard.press('z')
        C.ok(page.locator('[data-enlarge]').count() == 0 and page.locator('.px-modal').count() == 0, f'{tag}: no Enlarge on Same or Mirror, and Z does nothing')
    page.evaluate('__play.end()')
    page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
    seed(page, 'rotate', 60, False)
    go(page, {'mode': 'speed', 'exId': 'rotate', 'variant': 'pick'})
    timed = find_item(page, '__play.exId === "rotate" && !!__play.item && __play.item.variant === "pick"', 60)
    C.ok(timed and page.locator('[data-enlarge]').count() == 0, f'{tag}: no Enlarge in Speed (its deadline)')
    page.evaluate('__play.end()')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


def run_watch(b, C):
    """Watch, Try, Go: after the demo, Your turn is a new item of the demo's settings (never the solved one); Watch again
    brings the demo's item back and plays it, then the same new item; its answer leads on to Try."""
    tag = 'watch 390'
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    page.evaluate('PX.debug.fast(false)')

    def to_turn():
        for _ in range(300):
            m = page.evaluate(TURN_JS)
            if m['next'] == 'Your turn':
                return page.evaluate(SIG_JS)
            if m['cards'] and page.locator('[data-card-box] .px-btn--primary').count():
                page.locator('[data-card-box] .px-btn--primary').first.tap()
            elif m['st'] == 'showme' and m['next']:
                page.locator('[data-showme-next]').tap()
            page.wait_for_timeout(200)
        return None

    for ex in ('spin', 'rotate'):
        go(page, {'mode': 'watch', 'exId': ex})
        demo = to_turn()
        page.locator('[data-showme-next]').tap()
        page.wait_for_function('__play.state === "respond" && !!document.querySelector(".pl-verdict[data-kind=turn]")', timeout=15000)
        page.wait_for_timeout(300)
        t = page.evaluate(TURNTXT_JS)
        fresh = page.evaluate(SIG_JS)
        C.ok(demo is not None and fresh != demo and t['line'].startswith('Your turn: a new item') and 'A new item of the same kind' in t['strip'] and t['again'] and t['skip'],
             f'{tag}: {ex}: after the demo, Your turn is a new item of the same kind ({t["line"][:60]!r})')
        page.screenshot(path=str(OUT / f'watch_turn_{ex}.png'))
        page.locator('[data-turn-again]').tap()
        page.wait_for_timeout(400)
        C.ok(page.evaluate(SIG_JS) == demo, f'{tag}: {ex}: Watch again brings the demo\'s item back')
        again = to_turn()
        page.locator('[data-showme-next]').tap()
        page.wait_for_function('__play.state === "respond" && !!document.querySelector(".pl-verdict[data-kind=turn]")', timeout=15000)
        C.ok(again == demo and page.evaluate(SIG_JS) == fresh, f'{tag}: {ex}: then the same new item')
        page.evaluate('__play.answer(true)')
        wait_state(page, 'reveal')
        nxt = page.locator('[data-next]').inner_text()
        C.ok('Try it' in nxt, f'{tag}: {ex}: its answer leads on to Try ({nxt!r})')
        page.evaluate('__play.next()')
        page.wait_for_timeout(400)
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


# Enlarge's place (the lead's note after FE's check: over the last tile it covered part of option D): a place of its own
# on Rotate, Spin and Form at both phone sizes and sideways, never over an option, on the screen, the page unscrolled
PLACE_JS = r"""() => { const b = document.querySelector('[data-enlarge]'); if (!b) return null; const r = b.getBoundingClientRect();
  const over = [...document.querySelectorAll('.pl-grid .px-choice')].filter((t) => { const q = t.getBoundingClientRect();
    return Math.min(r.right, q.right) - Math.max(r.left, q.left) > 0.5 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 0.5; }).length;
  const se = document.scrollingElement;
  return { at: b.getAttribute('data-enlarge-at'), w: Math.round(r.width), h: Math.round(r.height), over, scrolls: se.scrollHeight > innerHeight + 1,
    inView: r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5 }; }"""
SEEN_KINDS_JS = r"""(ex) => { const r = PX.core.store.state, d = PX.ex.get(ex), t = Date.now(); r.ui = r.ui || {}; r.ui.seen = r.ui.seen || {};
  (Array.isArray(d.variants) && d.variants.length ? d.variants : ['']).forEach((v) => { r.ui.seen['kind:' + ex + ':' + v] = t; r.ui.seen['kind:' + ex + ':' + v + ':5'] = t;
    ['elite-chain', 'elite-faces', 'elite-compound', 'elite-below'].concat(PX.ex.get('rotate').lib.ELITE_TASKS).forEach((k) => { r.ui.seen['kind:' + ex + ':' + v + ':' + k] = t; }); });
  PX.core.store.save(); }"""
# how far the page would scroll past the screen with the button's place, against without it (strip and cell boxes
# hidden, a confirm-row or title-row button taken out for the measure)
ADDS_JS = r"""() => { const se = document.scrollingElement, H = innerHeight, b = document.querySelector('[data-enlarge]'); if (!b) return 0;
  const over = () => Math.max(0, se.scrollHeight - H), with1 = over(), box = b.closest('.pl-enlarge-cell, .pl-enlarge-strip') || b, d = box.style.display;
  box.style.display = 'none'; const without = over(); box.style.display = d; return with1 - without; }"""
PLACE_CASES = [
    ('rotate five', 'rotate', 139, True, None, '__play.item.elite === 5', 'cell'),
    ('rotate four', 'rotate', 60, False, {'angle': 8, 'axis': 3, 'cubes': 3, 'variant': 'pick'}, '__play.item.answer === "multi" && __play.item.nOptions === 4', 'confirm'),
    ('spin five', 'spin', 128, True, None, '__play.item.elite === 3', 'cell'),
    ('form', 'form', 125, True, None, '__play.item.elite >= 1', ('strip', 'hud')),
]


def run_places(b, C):
    for (w, hgt) in [(360, 640), (390, 844), (640, 360)]:
        tag = f'enlarge place {w}x{hgt}'
        ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = ctx.new_page()
        con = Console(page)
        boot(page)
        long_sessions(page)
        for name, ex, lv, on, params, pred, want in PLACE_CASES:
            seed(page, ex, lv, on, 0.25)
            page.evaluate(SEEN_KINDS_JS, ex)  # the steady screen, without the first meeting's new-kind line
            route = {'mode': 'free', 'exId': ex, 'run': '1', 'trials': 40}
            if params:
                route['params'] = params
            go(page, route)
            if not find_item(page, f'__play.exId === "{ex}" && !!__play.item && {pred}'):
                C.ok(False, f'{tag}: {name}: an item to check')
                page.evaluate('__play.end()')
                continue
            page.wait_for_timeout(250)
            x = page.evaluate(PLACE_JS)
            ok_at = bool(x) and (x['at'] in want if isinstance(want, tuple) else x['at'] == want)
            adds = page.evaluate(ADDS_JS)
            C.ok(adds <= 0, f'{tag}: {name}: Enlarge adds no height that makes the page scroll ({adds} px)')
            C.ok(ok_at and x['over'] == 0 and x['inView'] and x['h'] >= 43.5 and x['w'] >= 43.5 and not x['scrolls'],
                 f'{tag}: {name}: Enlarge in a place of its own ({x and x["at"]}), over no option, on the screen, at least 44 px, the page unscrolled ({x})')
            page.screenshot(path=str(OUT / f'place_{name.replace(" ", "_")}_{w}x{hgt}.png'))
            page.locator('[data-enlarge]').click()
            page.wait_for_timeout(250)
            C.ok(page.locator('.px-modal.pl-enlarge').count() == 1 and state(page) == 'paused', f'{tag}: {name}: its button opens the sheet')
            page.keyboard.press('Escape')
            page.wait_for_timeout(200)
            page.evaluate('__play.end()')
            page.wait_for_function('!!document.querySelector(".pl-summary")', timeout=15000)
        C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
        ctx.close()


def main(parts):
    C = Checks('elite')
    want = lambda k: not parts or k in parts
    with sync_playwright() as p:
        b = launch(p)
        if want('page'):
            for (w, hgt, touch) in [(390, 844, True), (1366, 768, False)]:
                run_page(b, C, w, hgt, touch)
        if want('offer'):
            run_offer(b, C)
        if want('items'):
            for (w, hgt, touch) in [(360, 640, True), (390, 844, True), (1366, 768, False)]:
                run_items(b, C, w, hgt, touch)
        if want('kinds'):
            for (w, hgt, touch) in [(360, 640, True), (390, 844, True), (1366, 768, False)]:
                run_kinds(b, C, w, hgt, touch)
        if want('fixes'):
            for (w, hgt) in [(360, 640), (390, 844)]:
                run_fixes(b, C, w, hgt)
        if want('watch'):
            run_watch(b, C)
        if want('places'):
            run_places(b, C)
        b.close()
    return C.summary()


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))  # parts: page, offer, items, fixes, watch, places (default: all)
