"""E2E: Hard mode, Play elite now and what they change on screen (1.4.2; docs/dev/v1.4/HARD.md; js/ui/hard.js, elite.js).

At 390 x 844 and 360 x 640 (touch) and 1366 x 768:
- Today: no switch before a first finished session; then the Hard mode switch at the top of the session card, on the first
  screen, off by default, at least 44 px, one short line under it; switched on it is stored and logged (via today), the
  page and the switch stay where they are, the focus stays on it, and Settings shows Hard; switched off it goes back to
  what it replaced (Relaxed stays Relaxed, also after a reload). A newcomer who chose Hard in Settings keeps the switch.
- Settings: "How hard" with Relaxed, Normal and Hard, by touch and by keyboard; Today follows; the Lab's table names the
  three with the engine's numbers.
- a Hard session opens with its line (one warm-up, no easy item after it), its strip says "Hard mode" during the items
  (Play elite now: "Elite session"), and the results say what the aim was; a Normal
  session far above its aim names Hard mode with a button that switches it on; one near its aim does not.
- the Log and the share card name the style; the Library's "New in 1.4" row leads to How hard in Settings.
- Rotate's page: Play elite now under the switch from level 60, a line instead below it, what to expect below the gate, and
  the gate of the style; the button opens a session of Rotate alone whose first items after the warm-up are elite, tagged;
  the offer's answer shows the same button; Today says why Rotate is in the plan.
No console errors, no sideways scroll. Screenshots: tests/e2e/out/hard/ (looked at).
Run: tests/e2e/pwslot.sh python3 tests/e2e/hard.py [today] [settings] [session] [elite] (default: all)
"""
import re
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT
from play import boot, go, state, wait_state, card
from elite import seed, to_route, long_sessions, step, find_item, end_session, FIT_JS

OUT = OUT_ROOT / 'hard'
OUT.mkdir(parents=True, exist_ok=True)
SIZES = ((390, 844, True), (360, 640, True), (1366, 768, False))

# A player with every training exercise settled (levels 40 to 70), its tutorials seen; no measurement offers.
PLAYER = '''() => { const E = PX.engine, r = PX.core.store.state, t = Date.now() - 2 * 86400000, U = PX.rng(11);
  PX.ex.list('train').forEach((d) => { const g = E.model.range(d), mu = g.min + (0.4 + 0.3 * U.next()) * (g.max - g.min) + 1.2;
    r.ex[d.id] = { mu, sd: 0.35, n: 200, nRight: 160, last: t - U.int(1, 9) * 86400000, seen: {}, best: {}, hist: [] };
    if (d.perDisplay) r.ex[d.id].small = { mu, sd: 0.35, n: 120, nRight: 90, last: t, hist: [] };
    r.tour = r.tour || { seen: {} }; r.tour.seen = r.tour.seen || {}; r.tour.seen[d.id] = true; });
  r.sessions.push({ id: 'past', start: t, end: t + 6e5, mode: 'train', trials: 40, right: 31, practiceMs: 6e5, exs: ['nets', 'views', 'span'], summary: null });
  r.settings.measureOffers = false; r.settings.sessionMin = 20; PX.core.store.save(); }'''
STYLE = '''() => { const r = PX.core.store.state; return { style: r.train.style, ev: PX.engine.events.list(r, { kind: 'style' }).map((e) => e.data) }; }'''
FOCUS = '''(sel) => !!document.activeElement && !!document.activeElement.closest(sel)'''
STRIP = '''() => { const el = document.querySelector('.pl-hud-meta'), r = el.getBoundingClientRect(); return { text: el.textContent, shown: r.width > 20 && r.height > 8 && getComputedStyle(el).visibility !== 'hidden' }; }'''
SIDE = '''() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth + 1'''


def mk(b, w, h, touch):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    page.evaluate('() => { PX.ui.play.config.budgetMs = null; }')
    page.evaluate(PLAYER)
    return ctx, page, con


def aside(page):
    return page.locator('.px-slot--session .px-panel-head').inner_text().replace('\n', ' ')


def run_today(b, C, w, h, touch):
    tag = f'today {w}x{h}'
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    boot(page)
    to_route(page, 'home')
    C.ok(page.locator('.px-slot--session').count() == 1 and page.locator('.px-hard-today').count() == 0, f'{tag}: a newcomer sees the plan without the switch')
    page.evaluate("PX.ui.hard.set('stretch', 'settings')")
    to_route(page, 'home')
    page.locator('.px-hard-today .px-switch').click()
    page.wait_for_timeout(250)
    C.ok(page.evaluate(STYLE)['style'] == 'balanced' and page.locator('.px-hard-today').count() == 1 and page.evaluate(FOCUS, '.px-hard-today'),
         f'{tag}: a newcomer who chose Hard in Settings switches it off here, and the switch stays under the finger')
    ctx.close()
    ctx, page, con = mk(b, w, h, touch)
    to_route(page, 'home')
    row = page.locator('.px-slot--session .px-hard-today')
    box = row.locator('.px-switch').bounding_box()
    hint = row.locator('.px-field-hint')
    first = page.evaluate('''() => { const c = document.querySelector('.px-slot--session .px-panel-body'), r = c.querySelector('.px-hard-today'), l = c.querySelector('.px-protocol'); return !!(r.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING); }''')
    C.ok(row.count() == 1 and first and not row.locator('input').is_checked(), f'{tag}: the Hard mode switch above the plan, off')
    C.ok(box['height'] >= 43.5 and box['y'] + box['height'] <= h, f'{tag}: at least 44 px tall, on the first screen (top {box["y"]:.0f})')
    C.ok(hint.inner_text() == 'Harder questions, fewer easy ones.' and hint.bounding_box()['height'] < 30, f'{tag}: one short line under it')
    C.ok('Hard' not in aside(page) and 'Balanced' not in aside(page), f'{tag}: a Normal plan names no style ({aside(page)})')
    page.screenshot(path=str(OUT / f'today_off_{w}.png'))
    WHERE = "() => [Math.round(scrollY), Math.round(document.querySelector('.px-hard-today .px-switch').getBoundingClientRect().top)]"
    page.evaluate('window.scrollTo(0, 90)')
    page.wait_for_timeout(150)
    at = page.evaluate(WHERE)
    row.locator('.px-switch').click()
    page.wait_for_timeout(300)
    s = page.evaluate(STYLE)
    C.ok(at[0] > 0 and page.evaluate(WHERE) == at, f'{tag}: the page and the switch stay where they were ({at} -> {page.evaluate(WHERE)})')
    page.evaluate('window.scrollTo(0, 0)')
    C.ok(s == {'style': 'stretch', 'ev': [{'to': 'stretch', 'from': 'balanced', 'via': 'today'}]}, f'{tag}: switched on: stored and logged ({s})')
    C.ok(aside(page).endswith('Train') and page.evaluate(FOCUS, '.px-hard-today') and page.locator('.px-hard-today input').is_checked(), f'{tag}: the switch says Hard mode, the focus stays on it ({aside(page)})')
    page.screenshot(path=str(OUT / f'today_on_{w}.png'))
    to_route(page, 'settings')
    C.ok(page.locator('[data-setting="style"] input[value="stretch"]').is_checked(), f'{tag}: Settings shows Hard')
    # off again: back to what it replaced
    page.evaluate("PX.ui.hard.set('comfortable', 'settings')")
    to_route(page, 'home')
    C.ok(aside(page).endswith('Relaxed') and not page.locator('.px-hard-today input').is_checked(), f'{tag}: a Relaxed plan says so ({aside(page)})')
    page.locator('.px-hard-today .px-switch').click()
    page.wait_for_timeout(250)
    page.reload()
    page.wait_for_function('window.PX && PX.ui && PX.ui.app && PX.ui.app.ready', timeout=20000)
    page.evaluate('() => { if (PX.ui.welcome.cardShown()) PX.ui.welcome.closeCard("test"); }')
    to_route(page, 'home')
    C.ok(page.locator('.px-hard-today input').is_checked(), f'{tag}: a reload keeps Hard mode on')
    page.locator('.px-hard-today .px-switch').click()
    page.wait_for_timeout(250)
    C.ok(page.evaluate(STYLE)['style'] == 'comfortable', f'{tag}: off again after the reload: Relaxed, as before')
    # why an exercise with elite levels on is in the plan
    ex = page.evaluate('''() => { const t = document.querySelector('.px-slot--session .px-protocol').innerText, id = ['rotate', 'spin'].find((x) => !t.includes(PX.ex.get(x).short));
      const r = PX.core.store.state; PX.engine.elite.set(r, id, true, Date.now(), 'page'); PX.core.store.save(); return PX.ex.get(id).short; }''')
    to_route(page, 'home')
    txt = page.locator('.px-slot--session .px-protocol').inner_text()
    C.ok(ex in txt and 'Elite levels on: it comes up often' in txt, f'{tag}: {ex} switched to elite is now in the plan, which says why ({txt[:160]!r})')
    C.ok(not page.evaluate(SIDE), f'{tag}: no sideways scroll')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


def run_settings(b, C, w, h, touch):
    tag = f'settings {w}x{h}'
    ctx, page, con = mk(b, w, h, touch)
    to_route(page, 'settings')
    row = page.locator('[data-section="training"] [data-setting="style"]')
    row.scroll_into_view_if_needed()
    labels = row.locator('.px-seg-item').all_inner_texts()
    C.ok(row.locator('legend').inner_text() == 'How hard' and labels == ['Relaxed', 'Normal', 'Hard'] and row.locator('input[value="balanced"]').is_checked(), f'{tag}: How hard: {labels}, Normal chosen')
    C.ok(all(x.bounding_box()['height'] >= 43.5 for x in row.locator('.px-seg-item').all()), f'{tag}: each at least 44 px tall')
    hint = row.locator('.px-field-hint').inner_text()
    C.ok(all(x in hint for x in ('about 4 in 5', 'about 9 in 10', 'about 2 in 3', 'the Climb', 'Spatial Check')), f'{tag}: the line says what each aims for and what stays the same')
    page.screenshot(path=str(OUT / f'settings_{w}.png'))
    row.locator('.px-seg-item').nth(2).click()
    page.wait_for_timeout(150)
    C.ok(page.evaluate(STYLE) == {'style': 'stretch', 'ev': [{'to': 'stretch', 'from': 'balanced', 'via': 'settings'}]}, f'{tag}: Hard by a tap: stored and logged')
    page.keyboard.press('ArrowLeft')
    page.wait_for_timeout(150)
    C.ok(page.evaluate(STYLE)['style'] == 'balanced', f'{tag}: the arrow keys change it too')
    to_route(page, 'lab')
    page.locator('details[data-part="items"] summary').click()
    page.wait_for_timeout(150)
    part = page.locator('details[data-part="items"]')
    rows = part.locator('tbody tr').evaluate_all('(a) => a.map((r) => [...r.children].map((c) => c.textContent.trim()))')
    C.ok(rows == [['Relaxed', '0.85', '89 %', '93 %', '85 %'], ['Normal (default)', '0.70', '78 %', '85 %', '70 %'], ['Hard', '0.55', '66 %', '78 %', '55 %']], f'{tag}: the Lab\'s table ({rows})')
    C.ok('How hard in Settings' in part.inner_text() and 'Hard mode switch on Today' in part.inner_text(), f'{tag}: and where to change it')
    to_route(page, 'library')
    new = page.locator('[data-new="hard"], .px-lib-new a, .px-lib-new button').filter(has_text='Hard mode')
    C.ok(new.count() == 1, f'{tag}: "New in 1.4" names Hard mode')
    page.screenshot(path=str(OUT / f'library_{w}.png'))
    if new.count():
        new.click()
        page.wait_for_timeout(400)
        bx = page.locator('[data-setting="style"]').bounding_box()
        C.ok(bx is not None and bx['y'] >= 0 and bx['y'] + bx['height'] <= h and page.evaluate(FOCUS, '[data-setting="style"]'), f'{tag}: and opens Settings at How hard, on the screen and focused')
    C.ok(not page.evaluate(SIDE), f'{tag}: no sideways scroll')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


def run_session(b, C, w, h, touch):
    tag = f'session {w}x{h}'
    # a newcomer's first right answers move the level fast; the first best and grade count the items and say so
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    boot(page)
    page.evaluate('''() => { const r = PX.core.store.state; r.settings.measureOffers = false; r.tour = r.tour || { seen: {} }; r.tour.seen = r.tour.seen || {}; r.tour.seen.spin = true; PX.core.store.save(); }''')
    page.evaluate("PX.ui.hooks.mute((id) => id === 'game.summary')")
    go(page, {'mode': 'train', 'exId': 'spin', 'count': 1})
    wait_state(page, 'respond')
    end_session(page, answers=12, right=1)
    r = page.evaluate('''() => { const b = PX.core.store.state.ex.spin.best.block, lv = document.querySelector('.pl-res-lv b'), g = document.querySelector('.gm-grade .gm-line');
      return { best: b.level, items: b.items, level: lv && +lv.textContent.replace(/[^0-9]/g, ''), by: g && g.dataset.by, text: g && g.textContent, list: (document.querySelector('.pl-summary') || document.body).innerText.includes('with items at level ' + b.level + ' on average') }; }''')
    C.ok(r['items'] == 1 and r['best'] < r['level'] and r['by'] == 'items' and f"at level {r['best']} on average" in r['text'] and 'still settling' in r['text'] and r['list'],
         f'{tag}: a first session: level {r["level"]}, and the grade says that it counts the items ({r})')
    page.screenshot(path=str(OUT / f'first_grade_{w}.png'), full_page=True)
    # the same newcomer in Hard mode, still climbing: the results do not call misses part of the plan
    page.evaluate("PX.ui.hard.set('stretch', 'settings')")
    page.evaluate("PX.core.store.state.tour.seen.nets = true")
    go(page, {'mode': 'train', 'exId': 'nets', 'count': 1})
    wait_state(page, 'respond')
    end_session(page, answers=5, right=1)
    txt = page.locator('.pl-summary .px-hard-line').inner_text()
    C.ok('A new exercise starts easy and gets harder fast, until your second miss.' in txt and 'part of the plan' not in txt, f'{tag}: five right on a new exercise in Hard mode: the results say that it still gets harder ({txt!r})')
    ctx.close()
    ctx, page, con = mk(b, w, h, touch)
    page.evaluate("PX.ui.hard.set('stretch', 'settings')")
    go(page, {'mode': 'train', 'exId': 'nets', 'count': 1})
    wait_state(page, 'respond')
    line = page.evaluate('(document.querySelector(".pl-session-line") || {}).textContent')
    aim = re.search(r'Hard mode aims for (about \d+ % right)\.', line or '')
    C.ok(bool(aim) and 'deadline' not in line, f'{tag}: the session\'s line says what Hard aims for on its exercises ({line!r})')
    strip = page.evaluate(STRIP)
    C.ok(strip['shown'] and strip['text'].startswith('Hard mode · ') and 'min left' in strip['text'], f'{tag}: the strip above the item says Hard mode and the time left ({strip})')
    end_session(page, answers=24, right=0.66)
    kinds = page.evaluate('''() => { const r = PX.core.store.state, k = PX.engine.log.COL.kind; return r.trials.map((x) => PX.engine.log.KINDS[x[k]]); }''')
    C.ok(kinds[0] == 'warmup' and kinds.count('warmup') == 1 and 'easy' not in kinds, f'{tag}: one warm-up, no easy item ({ {k: kinds.count(k) for k in set(kinds)} })')
    s = page.evaluate('() => { const L = PX.core.store.state.sessions; return L[L.length - 1].style; }')
    hl = page.locator('.pl-summary .px-hard-line')
    C.ok(s == 'stretch' and hl.count() == 1 and aim is not None and f'Hard mode aims for {aim.group(1)}, so misses are part of the plan.' in hl.inner_text(), f'{tag}: the results say the same; the session keeps the style')
    page.screenshot(path=str(OUT / f'summary_hard_{w}.png'))
    page.locator('.pl-summary [data-share]').click()
    page.wait_for_timeout(500)
    share = page.evaluate('() => [...document.querySelectorAll("textarea")].map((t) => t.value).join(" | ")')
    C.ok('Train session · Hard mode' in share, f'{tag}: the shared text says Hard mode ({share[:80]!r})')
    drawn = page.evaluate('''async () => { const P = CanvasRenderingContext2D.prototype, f = P.fillText, out = [];
      P.fillText = function (t) { out.push(String(t)); return f.apply(this, arguments); };
      try { await PX.ui.share.card({ kind: 'session', size: 'square', title: 'Train session · Hard mode · Elite', lines: [] }); } finally { P.fillText = f; }
      return out; }''')
    C.ok(any('Hard\u00a0mode' in x for x in drawn) and not any(x.endswith('Hard') for x in drawn), f'{tag}: a square card does not break "Hard mode" ({[x for x in drawn if "Hard" in x or "session" in x]})')
    page.keyboard.press('Escape')
    to_route(page, 'log')
    page.wait_for_selector('details.px-sess', timeout=8000)
    tags = page.locator('details.px-sess').first.locator('.px-tag').all_inner_texts()
    C.ok('Hard' in tags, f'{tag}: the Log tags the session ({tags})')
    # Normal, everything right: the results name Hard mode, once per result, with a button
    page.evaluate("PX.ui.hard.set('balanced', 'settings')")
    go(page, {'mode': 'train', 'exId': 'nets', 'count': 1})
    end_session(page, answers=46, right=1)
    offer = page.locator('.pl-summary .px-hard-line[data-hard="offer"]')
    C.ok(offer.count() == 1 and 'far more often than a session aims for (about 4 in 5)' in offer.inner_text(), f'{tag}: 46 right answers in Normal: the results name Hard mode ({offer.inner_text()[:90] if offer.count() else None!r})')
    if offer.count():
        offer.scroll_into_view_if_needed()
        page.screenshot(path=str(OUT / f'summary_offer_{w}.png'))
        bx = offer.locator('[data-hard-on]').bounding_box()
        offer.locator('[data-hard-on]').click()
        page.wait_for_timeout(150)
        st = page.evaluate(STYLE)
        C.ok(bx['height'] >= 43.5 and st['style'] == 'stretch' and st['ev'][-1]['via'] == 'summary' and 'from your next session' in offer.inner_text(), f'{tag}: its button switches it on ({st["ev"][-1]})')
    # Relaxed aims that high on purpose: no such line (the texts review of 1.4.2, T1)
    page.evaluate("PX.ui.hard.set('comfortable', 'settings')")
    go(page, {'mode': 'train', 'exId': 'nets', 'count': 1})
    end_session(page, answers=46, right=1)
    C.ok(page.locator('.pl-summary .px-hard-line').count() == 0, f'{tag}: everything right in Relaxed: no such line')
    # Hard near the top of an exercise with Speed open: timed items, and the first line says so
    page.evaluate("PX.ui.hard.set('stretch', 'settings')")
    seed(page, 'nets', 97, False, 0.3, 0)
    go(page, {'mode': 'train', 'exId': 'nets', 'count': 1})
    wait_state(page, 'respond')
    line = page.evaluate('(document.querySelector(".pl-session-line") || {}).textContent')
    C.ok(bool(line) and 'Near the top of Nets, some items come with a deadline.' in line, f'{tag}: near the top the line names the deadlines ({line!r})')
    page.screenshot(path=str(OUT / f'session_top_{w}.png'))
    end_session(page, answers=24, right=0.7)
    ks = page.evaluate('() => { const r = PX.core.store.state, k = PX.engine.log.COL.kind; return r.trials.slice(-24).map((x) => PX.engine.log.KINDS[x[k]]); }')
    C.ok(ks.count('fluency') >= 4, f'{tag}: and {ks.count("fluency")} of 24 items carry one')
    # Normal, near its aim: no such line
    page.evaluate("PX.ui.hard.set('balanced', 'settings')")
    go(page, {'mode': 'train', 'exId': 'nets', 'count': 1})
    n = [0]
    for _ in range(600):
        if page.locator('.pl-summary').count() or n[0] >= 44:
            break
        if state(page) == 'respond' and not card(page):
            page.evaluate(f'__play.answer({"true" if n[0] % 5 else "false"}).catch(() => 0)')
            n[0] += 1
            page.wait_for_timeout(50)
        else:
            step(page)
    if not page.locator('.pl-summary').count():
        page.evaluate('__play.end()')
    page.wait_for_function('() => !!document.querySelector(".pl-summary")', timeout=15000)
    C.ok(page.locator('.pl-summary .px-hard-line').count() == 0, f'{tag}: four in five right in Normal: no such line')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


def run_elite(b, C, w, h, touch):
    tag = f'elite {w}x{h}'
    ctx, page, con = mk(b, w, h, touch)

    def rotate(level, on=True):
        seed(page, 'rotate', level, on, 0.3, 0)
        to_route(page, 'exercise/rotate')
        page.wait_for_selector('[data-section="level"] [data-elite="page"]', timeout=8000)
        return page.locator('[data-elite="page"]')
    blk = rotate(98, False)
    C.ok(blk.locator('[data-elite-now]').count() == 0, f'{tag}: no button while the switch is off')
    blk = rotate(50)
    C.ok(blk.locator('[data-elite-now="below"]').count() == 1 and blk.locator('[data-elite-go="now"]').count() == 0 and 'from about level 60; yours is 50' in blk.inner_text(), f'{tag}: level 50: a line instead of the button')
    blk = rotate(72)
    nowt = blk.locator('[data-elite-now="try"]')
    C.ok(nowt.count() == 1 and 'above your level (72)' in nowt.inner_text() and 'expect many misses' in nowt.inner_text(), f'{tag}: level 72: the button, and what to expect')
    C.ok('about level 95' in blk.locator('.px-field-hint').inner_text(), f'{tag}: the gate in Normal')
    btn = blk.locator('[data-elite-go="now"]')
    btn.scroll_into_view_if_needed()
    C.ok(btn.bounding_box()['height'] >= 43.5, f'{tag}: the button at least 44 px tall')
    page.screenshot(path=str(OUT / f'rotate_{w}.png'))
    page.evaluate("PX.ui.hard.set('stretch', 'settings')")
    to_route(page, 'exercise/rotate')
    C.ok('about level 80 in Hard mode' in page.locator('[data-elite="page"] .px-field-hint').inner_text(), f'{tag}: the gate in Hard')
    page.evaluate("PX.ui.hard.set('balanced', 'settings')")
    blk = rotate(98)
    C.ok(blk.locator('[data-elite-now="at"]').count() == 1 and 'expect many misses' not in blk.inner_text(), f'{tag}: level 98: the button alone')
    blk.locator('[data-elite-go="now"]').click()
    wait_state(page, 'respond')
    line = page.evaluate('(document.querySelector(".pl-session-line") || {}).textContent')
    C.ok(bool(line) and line.startswith('This session: Rotate, elite items right after the warm-up, about 10 min'), f'{tag}: it opens Rotate alone ({line!r})')
    strip = page.evaluate(STRIP)
    C.ok(strip['shown'] and strip['text'].startswith('Elite session · '), f'{tag}: the strip above the item says so too ({strip})')
    seen = []
    for _ in range(200):
        if len(seen) >= 8 or page.locator('.pl-summary').count():
            break
        if state(page) == 'respond' and not card(page):
            it = page.evaluate('({ ex: __play.exId, e: __play.item.elite || 0, seed: __play.item.seed })')
            if seen and seen[-1]['seed'] == it['seed']:  # a busy machine: the answer to this one is still on its way
                page.wait_for_timeout(60)
                continue
            seen.append(it)
            if seen[-1]['e'] and not any(x.get('shot') for x in seen):
                f = page.evaluate(FIT_JS)
                seen[-1]['shot'] = True
                C.ok(not f['bad'] and (f['tag'] or '').lower() == 'elite', f'{tag}: the first elite item fits and is tagged {f["bad"][:2]}')
                page.screenshot(path=str(OUT / f'now_item_{w}.png'))
        step(page, 0.8)
    C.ok(len(seen) == 8 and all(x['ex'] == 'rotate' for x in seen) and sum(1 for x in seen if x['e']) >= 3, f'{tag}: eight items of Rotate, {sum(1 for x in seen if x["e"])} of them elite')
    end_session(page, answers=3)
    last = page.evaluate('() => { const r = PX.core.store.state, s = r.sessions[r.sessions.length - 1]; return { elite: s.elite, exs: s.exs, n: r.elite.rotate.n, trials: s.trials }; }')
    C.ok(last['elite'] is True and last['exs'] == ['rotate'] and last['n'] >= 3, f'{tag}: the session is marked, its elite answers count ({last})')
    # a baseline that is due (an ordinary session offers it first) does not come between the button and the items
    page.evaluate('''() => { const r = PX.core.store.state; r.settings.measureOffers = true; PX.ui.hooks.mute((id) => id === 'measure.session'); }''')
    go(page, {'mode': 'train', 'exId': 'rotate'})
    page.wait_for_timeout(700)
    asks = page.locator('.pl-card, .pl-panel').filter(has_text='Baseline 1').count()
    page.evaluate('() => { try { __play.end(); } catch (e) { /* a card is open */ } }')
    to_route(page, 'home')
    go(page, {'mode': 'train', 'exId': 'rotate', 'elite': 1, 'count': 1, 'minutes': 10})
    page.wait_for_timeout(700)
    first = page.evaluate('() => ({ st: window.__play && __play.state, card: [...document.querySelectorAll(".pl-card, .pl-panel")].some((x) => /Baseline 1/.test(x.textContent)) })')
    C.ok(asks >= 1 and first['card'] is False, f'{tag}: a due baseline opens an ordinary session ({asks}), never Play elite now ({first})')
    page.evaluate('() => { try { __play.end(); } catch (e) { /* none */ } }')
    page.evaluate("() => { PX.core.store.state.settings.measureOffers = false; PX.ui.hooks.mute(true); }")
    # one or two switches: every second session; with a third the three take turns
    says = page.evaluate('''() => { const r = PX.core.store.state, E = PX.engine, at = () => { PX.ui.app.rerender(); return document.querySelector('[data-elite="page"] .px-field-hint').textContent; };
      const was = r.settings.patFocus, set = (id, v) => E.elite.set(r, id, v, Date.now(), 'page'); PX.core.router.go('exercise/rotate');
      set('rotate', true); set('spin', true); const two = at();
      r.settings.patFocus = true; set('form', true); const three = at();
      set('spin', false); set('form', false); r.settings.patFocus = was; return [two, three]; }''')
    C.ok('about every second session' in says[0] and 'about every third session' in says[1], f'{tag}: how often it comes, by how many switches are on ({[x[:60] for x in says]})')
    # the offer's answer: the same button
    page.evaluate("PX.ui.hooks.mute((id) => id === 'elite.offer')")
    seed(page, 'rotate', 108, False, 0.25)
    page.evaluate('() => { const r = PX.core.store.state; delete r.elite.rotate.later; delete r.elite.rotate.offered; PX.core.store.save(); }')
    go(page, {'mode': 'train', 'exId': 'rotate'})
    end_session(page, right=1)
    off = page.locator('[data-elite-offer="rotate"]')
    C.ok(off.count() == 1 and not off.locator('[data-elite-go="now"]').is_visible(), f'{tag}: the offer at the top, its button hidden until the answer')
    if off.count():
        off.locator('[data-elite-answer="on"]').click()
        page.wait_for_timeout(200)
        C.ok(off.locator('[data-elite-go="now"]').is_visible() and 'every second session' in off.inner_text(), f'{tag}: switched on: Play elite now')
        off.screenshot(path=str(OUT / f'offer_{w}.png'))
        off.locator('[data-elite-go="now"]').click()
        wait_state(page, 'respond')
        C.ok(page.evaluate('() => __play.exId') == 'rotate', f'{tag}: and it opens Rotate')
        page.evaluate('() => __play.end()')
    page.evaluate('PX.ui.hooks.mute(true)')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:3]}')
    ctx.close()


PARTS = {'today': run_today, 'settings': run_settings, 'session': run_session, 'elite': run_elite}


def main():
    want = [a for a in sys.argv[1:] if a in PARTS] or list(PARTS)
    C = Checks('hard')
    with sync_playwright() as p:
        b = launch(p)
        for name in want:
            for w, h, touch in SIZES:
                try:
                    PARTS[name](b, C, w, h, touch)
                except Exception as e:  # a broken part is one failure; the others still run
                    C.ok(False, f'{name} {w}x{h}: stopped: {type(e).__name__}: {str(e)[:300]}')
        b.close()
    sys.exit(C.summary())


if __name__ == '__main__':
    main()
