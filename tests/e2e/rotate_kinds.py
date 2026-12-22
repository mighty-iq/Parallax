"""E2E: Rotate's figure kinds (1.4 part C; docs/dev/v1.4/VARIETY.md).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/rotate_kinds.py [--kinds tubes,branched,balls] [--skip-harness]

1. The dev harness, each kind's two variants, at 1366 x 768 and 360 x 640 (DPR 2, touch), light (dark at 360 for the
   same-or-mirror form): the stage and every thumbnail show a figure; a right answer by keyboard and a wrong one by
   pointer (a tap on the phone) score as expected; show me runs to the end; no horizontal scroll; no console errors.
2. The app at 360 x 640: the Library's words for the kinds (variant names; the cubes level as a tube's length or a
   count of balls); the exercise page's Practise list offers the kind's own Watch, Try, Go under the kind's name; its
   Watch plays the kind's demo and its Try items are the kind's (keyboard answers right), up to Go.
3. Free play, fixed settings, the kind's pick form: a scored item by keyboard; its trial row's code decodes to the kind's
   variant (the per-trial log of the kind); the item fits the screen (no scroll; stage and options in view), at
   360 x 640 and, at the hardest settings with the first-time lines above the figures, at 1366 x 768.
4. Your Train mix: the kind's switch under Rotate in Settings, and on Rotate's page; off keeps the kind out of Train
   (a pinned session on a record that knows Rotate well: no item of the kind), on again lets it in (at least one).
5. Settings never dealt (def.excludes; DECISIONS 18 and 21 Dec) are not on offer: Free play's grid greys them out with
   "not offered" as the form and the other settings change, and starts on dealt ones; Spin has one form there, its page
   lists the other as its elite levels' own, and its How to play names two keys (390 x 844).
6. Same or mirror on an upright phone (DECISIONS 22 Dec): two rows where they draw the figures larger, side by side on short
   phones, in the tutorial, sideways and on wide screens; the item fits the screen; both labels in view and clear of the
   verdict; after an answer, right or wrong, neither figure lies under the reading strip, nor under See solution's caption;
   a window that grows during the item, its solution or its reveal changes nothing, and the next item takes the new room;
   a phone turned after the answer gets the layout of its new width.
Screenshots: tests/e2e/out/rotate_kinds/. Look at them. """
import argparse, json, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import OUT as OUT_ROOT, Checks, Console, file_url, launch, non_blank
from play import boot, go, wait_state, key_presses, wrong_click, past_cards, seen_all

OUT = OUT_ROOT / 'rotate_kinds'
OUT.mkdir(parents=True, exist_ok=True)
C = Checks('rotate_kinds')
READY = "() => window.__harness && __harness.state === 'respond'"
PARAMS = 'angle:2,axis:0,cubes:1'


def thumbs(page):
    return page.evaluate("""() => Array.from(document.querySelectorAll('.ex-thumb')).map((c) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let fig = 0, n = 0;
        for (let i = 3; i < d.length; i += 4) { n++; if (d[i] > 8) fig++; }
        return Math.round(1000 * fig / n) / 1000; })""")


def harness(b, kinds):
    for kind in kinds:
        for v in (kind, kind + '-pick'):
            for (w, h, dpr, tag) in [(1366, 768, 1, 'desk'), (360, 640, 2, 'phone')]:
                themes = ['light', 'dark'] if (tag == 'phone' and v == kind) else ['light']
                for theme in themes:
                    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=(tag == 'phone'), is_mobile=(tag == 'phone'))
                    page = ctx.new_page()
                    con = Console(page)
                    name = f'{v} {tag} {theme}'
                    page.goto(file_url('tests/dev/harness.html', ex="rotate", seed=34, p=PARAMS, v=v, theme=theme))
                    page.wait_for_function(READY, timeout=30000)
                    page.wait_for_timeout(300)
                    it = page.evaluate('() => ({ kind: __harness.item.kind, variant: __harness.item.variant, answer: __harness.item.answer, key: __harness.key })')
                    C.ok(it['kind'] == kind and it['variant'] == v, f'{name}: the harness shows a {kind} item ({it})')
                    ok, s = non_blank(page.locator('.ex-rotate-stage').screenshot(), min_distinct=5, max_top=0.985)
                    C.ok(ok, f'{name}: the stage shows a figure ({s})')
                    if it['answer'] == 'multi':
                        cov = thumbs(page)
                        C.ok(len(cov) == 4 and all(x >= 0.03 for x in cov), f'{name}: every option shows a figure (cover {cov})')
                    page.screenshot(path=str(OUT / f'harness_{v}_{tag}_{theme}.png'))
                    hs = page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                    C.ok(hs <= 1, f'{name}: no horizontal scroll ({hs} px)')
                    # right by keyboard
                    if it['answer'] == 'yesno':
                        page.keyboard.press('1' if it['key'] else '2')
                    else:
                        for k in it['key']:
                            page.keyboard.press(str(k + 1))
                        page.keyboard.press('Enter')
                    page.wait_for_function("() => __harness.state === 'reveal' || __harness.state === 'showme'", timeout=10000)
                    C.ok(page.evaluate('__harness.last && __harness.last.result && __harness.last.result.correct === true'), f'{name}: a right answer by keyboard scores right')
                    page.evaluate('__harness.showMe()')
                    page.wait_for_function('() => __harness.played && __harness.played.finished >= 1', timeout=30000)
                    page.wait_for_timeout(250)
                    page.screenshot(path=str(OUT / f'harness_{v}_{tag}_{theme}_showme.png'))
                    C.ok(True, f'{name}: show me runs to the end')
                    # wrong by pointer on a new item
                    page.evaluate('__harness.next()')
                    page.wait_for_function(READY, timeout=30000)
                    it2 = page.evaluate('() => ({ answer: __harness.item.answer, key: __harness.key })')
                    opts = page.locator('.px-choice')
                    tap = (lambda el: el.tap()) if tag == 'phone' else (lambda el: el.click())
                    if it2['answer'] == 'yesno':
                        tap(opts.nth(1 if it2['key'] else 0))
                    else:
                        wrong = [i for i in range(4) if i not in it2['key']]
                        tap(opts.nth(it2['key'][0])); tap(opts.nth(wrong[0]))
                        tap(page.locator('.hx-actions button').first)  # the harness's Confirm
                    page.wait_for_function("() => __harness.state === 'reveal' || __harness.state === 'showme'", timeout=10000)
                    C.ok(page.evaluate('__harness.last && __harness.last.result && __harness.last.result.correct === false'), f'{name}: a wrong answer by {"tap" if tag == "phone" else "pointer"} scores wrong')
                    errs = con.errors()
                    C.ok(not errs, f'{name}: no console errors {errs[:2]}')
                    ctx.close()


def variant_now(page):
    return page.evaluate('(() => { const it = window.__play && __play.item; return it ? (it.variant || (it.params && it.params.variant) || null) : null; })()')


def fits(page):
    return page.evaluate("""() => {
      const H = window.innerHeight, W = window.innerWidth, out = { scroll: document.documentElement.scrollHeight - H, off: [] };
      document.querySelectorAll('.ex-rotate-stage, .pl-grid .px-choice, [data-confirm]').forEach((el) => {
        if (!el.offsetParent && el.getClientRects().length === 0) return;
        const r = el.getBoundingClientRect();
        if (r.width && (r.top < -1 || r.bottom > H + 1 || r.left < -1 || r.right > W + 1)) out.off.push(el.className + ' ' + Math.round(r.top) + '..' + Math.round(r.bottom));
      });
      return out; }""")


def season(page):
    """Rotate known well: 90 rated answers on the record (the kinds' gate: 60 answers, sigma <= 0.45)."""
    page.evaluate("""(() => { const E = PX.engine, r = PX.core.store.state, d = PX.ex.get('rotate'), t0 = Date.now() - 86400000;
      for (let i = 0; i < 90; i++) E.est.rate(r, d, { angle: 3, axis: 1, cubes: 1, variant: 'samediff' }, i % 4 !== 0, t0 + i * 20000, { display: 'small' });
      PX.core.store.save(); })()""")


def train_variants(page, n, until=None, secs=240):
    """Plays Train sessions pinned on Rotate and returns the variants of their Rotate items: up to n items, or until one
    that until() accepts, within secs (Train's other exercises take their own time: a walk of Homing half a minute)."""
    page.evaluate('PX.ui.play.config.budgetMs = 600000')
    go(page, {'mode': 'train', 'exId': 'rotate', 'pin': 'rotate'})
    seen, other = [], []
    end = time.time() + secs
    while time.time() < end:
        st = page.evaluate('window.__play ? __play.state : null')
        if st in (None, 'done', 'summary') and page.evaluate("PX.core.router.current().name !== 'play' || !!document.querySelector('.pl-summary')"):
            go(page, {'mode': 'train', 'exId': 'rotate', 'pin': 'rotate'})  # the session ended: another one
            page.wait_for_timeout(300)
            continue
        if page.locator('[data-card-box]').count():
            page.locator('[data-card-box] .px-btn--primary').first.click()
            page.wait_for_timeout(80)
            continue
        if st == 'respond':
            if page.evaluate('__play.exId') == 'rotate':
                seen.append(variant_now(page))
            else:
                other.append(page.evaluate('__play.exId'))
            page.evaluate('__play.answer(Math.random() < 0.75).catch(() => 0)')
        elif st in ('reveal', 'showme'):
            page.evaluate('__play.next()')
        if len(seen) >= n or (until and seen and until(seen[-1])):
            break
        page.wait_for_timeout(60)
    return seen


NAMES = {'tubes': 'bent tubes', 'branched': 'branched blocks', 'balls': 'balls and sticks'}


def words(page, kinds):
    """2a. The Library's words (PX.ui.exinfo, which the exercise page, Free play's setup, the Log and the "handles" line
    use): each kind's two variant names, and the cubes level in the kind's own words (tubes have no cubes to count,
    balls and sticks count balls); the cube forms' words unchanged."""
    w = page.evaluate("""(() => { const X = PX.ui.exinfo, d = PX.ex.get('rotate'), dim = d.dims.filter((x) => x.key === 'cubes')[0];
      const at = (variant, cubes) => X.dimText(d, dim, dim.levels[cubes], { angle: 1, axis: 0, cubes, variant });
      const out = { names: {}, cube: [at('samediff', 1), at('pick', 3), X.paramsText(d, { angle: 1, axis: 0, cubes: 1, variant: 'samediff' })], kinds: {} };
      for (const k of ['tubes', 'branched', 'balls']) {
        out.names[k] = [X.variantName(d, k), X.variantName(d, k + '-pick')];
        out.kinds[k] = [0, 1, 2, 3].map((c) => at(k, c)).concat([at(k + '-pick', 3), X.paramsText(d, { angle: 1, axis: 0, cubes: 2, variant: k + '-pick' })]);
      }
      return out; })()""")
    C.ok(w['cube'][:2] == ['8 cubes', '12 cubes'] and w['cube'][2].endswith('8 cubes, same or mirror'), f'Library words: the cube forms keep "8 cubes" ({w["cube"]})')
    for k in kinds:
        C.ok(w['names'][k] == [NAMES[k], NAMES[k] + ', pick two'], f'Library words: {k} variants are named "{NAMES[k]}" and "{NAMES[k]}, pick two" ({w["names"][k]})')
        lv = w['kinds'][k]
        if k == 'tubes':
            ok = lv[:4] == ['a short tube', 'a medium tube', 'a long tube', 'a very long tube'] and 'cube' not in lv[5]
        elif k == 'balls':
            ok = lv[:4] == ['5 balls', '6 balls', '7 balls, sticks at wide angles', '8 balls, sticks at wide angles'] and lv[4] == lv[3] and 'cube' not in lv[5]
        else:
            ok = lv[:4] == ['6 cubes', '8 cubes', '10 cubes', '12 cubes']
        C.ok(ok and lv[5].endswith(NAMES[k] + ', pick two'), f'Library words: {k} levels in its own words ({lv})')


def app(b, kinds):
    page = b.new_page(viewport={'width': 360, 'height': 640}, device_scale_factor=2, has_touch=True, is_mobile=True)
    con = Console(page)
    boot(page)
    words(page, kinds)
    for kind in kinds:
        tag = f'{kind} 360'
        # 2. the kind's own Watch, Try, Go from the exercise page
        page.evaluate('void PX.core.router.go("exercise/rotate", {}, { force: true })')
        page.wait_for_timeout(300)
        prac = page.locator(f'[data-practise="watch-{kind}"]')
        if not prac.count():
            page.locator('[data-ex-action="practise"]').first.click() if page.locator('[data-ex-action="practise"]').count() else None
            page.wait_for_timeout(300)
        C.ok(page.locator(f'[data-practise="watch-{kind}"]').count() > 0, f'{tag}: Rotate\'s Practise list offers the kind\'s own Watch, Try, Go')
        if page.locator(f'[data-practise="watch-{kind}"]').count():
            tt = page.locator(f'[data-practise="watch-{kind}"]').first.inner_text()
            C.ok(f'Watch, Try, Go: {NAMES[kind]}' in tt, f'{tag}: the Practise item names the kind ({tt.splitlines()[0] if tt else tt!r})')
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
        page.evaluate('PX.debug.fast(false)')
        go(page, {'mode': 'watch', 'exId': 'rotate', 'variant': kind})
        page.wait_for_function('window.__play && __play.item', timeout=30000)
        C.ok(variant_now(page) == kind, f'{tag}: the Watch plays the kind\'s demo ({variant_now(page)})')
        page.wait_for_timeout(600)
        page.screenshot(path=str(OUT / f'watch_{kind}_360.png'))
        tries, shot = [], False
        for _ in range(400):
            st = page.evaluate('window.__play ? __play.state : null')
            nxt = page.locator('[data-showme-next]:not([hidden])')
            if page.locator('[data-card-box]').count():
                page.locator('[data-card-box] .px-btn--primary').first.click()
            elif st == 'showme' and nxt.count():
                nxt.first.click()
            elif st == 'respond':
                v = variant_now(page)
                tries.append(v)
                if not shot:
                    page.screenshot(path=str(OUT / f'try_{kind}_360.png'))
                    shot = True
                for k in key_presses(page):
                    page.keyboard.press(k)
            elif st in ('reveal',):
                page.evaluate('__play.next()')
            if page.evaluate("!!document.querySelector('[data-card-box=\"wtg-go\"], [data-card-box=\"go\"]')") or len(tries) >= 6:
                break
            page.wait_for_timeout(150)
        C.ok(len(tries) >= 3 and all(t in (kind, kind + '-pick') for t in tries[:4]), f'{tag}: the Try items are the kind\'s ({tries})')
        page.evaluate('PX.debug.fast(true)')
        # 3. Free play, fixed settings, the pick form: a scored item, its row, the fit
        go(page, {'mode': 'free', 'exId': 'rotate', 'run': '1', 'trials': 3, 'params': {'angle': 4, 'axis': 3, 'cubes': 3, 'variant': kind + '-pick'}})
        past_cards(page, 30000)
        wait_state(page, 'respond', 30000)
        page.wait_for_timeout(300)
        f = fits(page)
        C.ok(f['scroll'] <= 1 and not f['off'], f'{tag}: the pick item at its hardest settings fits 360 x 640 ({f})')
        page.screenshot(path=str(OUT / f'free_{kind}-pick_360.png'))
        n0 = page.evaluate('PX.core.store.state.trials.length')
        for k in key_presses(page):
            page.keyboard.press(k)
        page.wait_for_function(f'PX.core.store.state.trials.length > {n0}', timeout=10000)
        row = page.evaluate("""(() => { const r = PX.core.store.state, t = r.trials[r.trials.length - 1], d = PX.ex.get('rotate');
          return { ex: r.idx.ex[t[1]], p: PX.ex.decodeParams(d, t[3]), outcome: t[5] }; })()""")
        C.ok(row['ex'] == 'rotate@2' and row['p']['variant'] == kind + '-pick' and row['outcome'] == 1, f'{tag}: the trial row logs the kind\'s variant ({row})')  # Rotate version 2 since 1.4
    # 4. Your Train mix: the kinds' switches; off keeps a kind out of Train, on lets it in
    season(page)
    page.evaluate('PX.ui.hooks.mute(false)')  # Settings' sections and the page's switch come through UI hooks
    page.evaluate('void PX.core.router.go("settings", { section: "trainmix" }, { force: true })')
    page.wait_for_timeout(500)
    for kind in kinds:
        sw = page.locator(f'[data-mix-form="rotate:{kind}"]')
        C.ok(sw.count() == 1 and sw.first.is_visible(), f'Settings: Your Train mix lists the {kind} switch under Rotate')
    page.screenshot(path=str(OUT / 'mix_settings_360.png'), full_page=True)
    first = kinds[0]
    box = page.locator(f'[data-mix-form="rotate:{first}"] input[type="checkbox"]')
    if box.is_checked():
        page.locator(f'[data-mix-form="rotate:{first}"] label').click()
    page.wait_for_timeout(200)
    forms = page.evaluate('(PX.core.store.state.settings.trainMix || {}).forms || []')
    C.ok(f'rotate:{first}' in forms, f'Settings: {first} switched off is stored ({forms})')
    # the exercise page's switch, off as Settings left it
    page.evaluate('void PX.core.router.go("exercise/rotate", {}, { force: true })')
    page.wait_for_timeout(500)
    ps = page.locator(f'.px-mix-page [data-mix-form="rotate:{first}"]')
    C.ok(ps.count() == 1 and not ps.locator('input[type="checkbox"]').is_checked(), f'Rotate\'s page: the {first} switch sits with "In your Train mix", off')
    page.evaluate('PX.ui.hooks.mute(true)')
    seen = train_variants(page, 40)
    C.ok(len(seen) >= 20 and not any(v in (first, first + '-pick') for v in seen), f'Train with {first} off: none of {len(seen)} Rotate items is one ({sorted(set(seen))})')
    page.evaluate(f'PX.engine.trainmix.setForm(PX.core.store.state, "rotate", "{first}", true, Date.now(), "test"); PX.core.store.save()')
    # a kind is one Rotate item in four and each of the three kinds a third of those: no such kind in 200 items would be about one run in half a million
    seen = train_variants(page, 200, until=lambda v: v in (first, first + '-pick'))
    C.ok(any(v in (first, first + '-pick') for v in seen), f'Train with {first} on: kind items come up ({sum(1 for v in seen if v in (first, first + "-pick"))} of {len(seen)} Rotate items)')
    errs = con.errors()
    C.ok(not errs, f'app: no console errors {errs[:3]}')
    page.close()


def desk_fit(b, kinds):
    """3b. The pick form at its hardest settings on a 1366 x 768 desktop, the first time (the new-kind line and the
    form's tip above the figures): the stage, the options and Confirm in view without scrolling; the cube form too."""
    page = b.new_page(viewport={'width': 1366, 'height': 768})
    con = Console(page)
    boot(page)
    seen_all(page)  # Rotate's own tutorial is not what this measures
    for kind in kinds + ['cube']:
        v = 'pick' if kind == 'cube' else kind + '-pick'
        go(page, {'mode': 'free', 'exId': 'rotate', 'run': '1', 'trials': 2, 'params': {'angle': 8, 'axis': 3, 'cubes': 3, 'variant': v}})
        past_cards(page, 30000)
        wait_state(page, 'respond', 30000)
        page.wait_for_timeout(300)
        C.ok(variant_now(page) == v, f'{kind} 1366: Free play shows the form\'s pick item ({variant_now(page)})')
        f = fits(page)
        C.ok(f['scroll'] <= 1 and not f['off'], f'{kind} 1366: the pick item at its hardest settings fits 1366 x 768 ({f})')
        page.screenshot(path=str(OUT / f'free_{v}_1366.png'))
    errs = con.errors()
    C.ok(not errs, f'desktop: no console errors {errs[:3]}')
    page.close()


def grid(b):
    """5. What an exercise never deals is not on offer (Free play's settings, Spin's page and How to play)."""
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    seen_all(page)

    def fixed(ex):
        go(page, {'mode': 'free', 'exId': ex, 'setup': '1'})
        page.wait_for_selector('[data-free="exercise"]', timeout=8000)
        page.locator('input[type=radio][value="fixed"]').first.check(force=True)
        page.wait_for_selector('[data-free="angle"]', timeout=5000)

    def off(key):  # the options of a setting that cannot be chosen now, as they read
        return page.evaluate(f'''[...document.querySelectorAll('[data-free="{key}"] option')].filter((o) => o.disabled).map((o) => o.textContent)''')

    def now():
        return page.evaluate('''Object.fromEntries([...document.querySelectorAll('[data-free]')].filter((s) => s.tagName === 'SELECT').map((s) => [s.getAttribute('data-free'), s.selectedOptions[0].textContent]))''')
    fixed('rotate')
    C.ok(off('axis') == [] and off('angle') == [] and off('variant') == [], f'grid: Rotate, same or mirror: every setting on offer ({now()})')
    page.select_option('[data-free="axis"]', '1')
    page.select_option('[data-free="variant"]', 'pick')
    s1 = now()
    C.ok(len(off('axis')) == 1 and 'horizontal' in off('axis')[0] and off('axis')[0].endswith('not offered') and 'horizontal' not in s1['axis'] and 'pick two' in s1['variant'],
         f'grid: pick two: the horizontal axis reads "not offered" and the axis chosen before moves to one that is ({s1}; off {off("axis")})')
    page.select_option('[data-free="axis"]', '0')
    C.ok([o.split('°')[0][-3:].strip() for o in off('angle')] == ['160', '180'], f'grid: pick two about the vertical axis: 160° and 180° are not offered ({off("angle")})')
    page.select_option('[data-free="axis"]', '3')
    C.ok(off('angle') == [], 'grid: about an oblique axis every turn is on offer again')
    page.screenshot(path=str(OUT / 'grid_rotate_390.png'), full_page=True)
    page.select_option('[data-free="variant"]', 'branched')
    page.select_option('[data-free="axis"]', '1')
    a = off('angle')
    C.ok(len(a) == 1 and '20°' in a[0], f'grid: branched blocks about the horizontal axis: only 20° is not offered ({a})')
    page.select_option('[data-free="variant"]', 'pick')
    page.locator('[data-free-start]').click()
    page.wait_for_function('window.__play && __play.item', timeout=20000)
    dealt = page.evaluate('(() => { const p = __play.item.params; return { variant: p.variant, excluded: PX.ex.excluded("rotate", p) }; })()')
    C.ok(dealt == {'variant': 'pick', 'excluded': False}, f'grid: the item that starts is a dealt pick item ({dealt})')
    # Spin: one form in Free play; its page and its How to play
    fixed('spin')
    C.ok(page.locator('[data-free="variant"]').count() == 0 and off('angle') == [] and off('cells') == [], 'grid: Spin has one form, so there is no form to choose, and every setting is on offer')
    page.locator('[data-free-start]').click()
    page.wait_for_function('window.__play && __play.exId === "spin" && __play.item', timeout=20000)
    C.ok(page.evaluate('__play.item.variant') == 'samediff', 'grid: Spin starts on same or mirror')
    page.evaluate('void PX.core.router.go("exercise/spin", {}, { force: true })')
    page.wait_for_selector('.px-formats', timeout=8000)
    fm = page.locator('.px-formats li').all_inner_texts()
    C.ok(len(fm) == 2 and fm[0].startswith('Same or mirror') and fm[1].startswith('Pick every copy (elite levels only)') and 'five options' in fm[1],
         f'Spin\'s page: same or mirror, and the elite levels\' own form in plain words ({fm})')
    page.locator('[data-section="settings"]').screenshot(path=str(OUT / 'page_spin_forms_390.png'))
    how = page.locator('[data-section="howto"]').inner_text()
    C.ok('pick two' not in how.lower() and 'Options' not in how and 'Tap Same or Mirror' in how, 'Spin\'s page: How to play speaks of same or mirror alone')
    page.locator('[data-ex-action="howto"]').first.click()
    page.wait_for_selector('.pl-howto', timeout=5000)
    keys = page.locator('.pl-howto-keys').text_content()
    C.ok(keys.startswith('Keys: 1–2 pick'), f'Spin\'s How to play names two answer keys ({keys})')
    page.keyboard.press('Escape')
    C.ok(not con.errors(), f'grid: no console errors {con.errors()[:3]}')
    ctx.close()


GEO_JS = """() => {
  const q = (s) => { const e = [...document.querySelectorAll(s)].find((x) => !x.closest('[hidden]') && x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(10 * v) / 10); };
  const t = document.querySelector('.ex-rotate-stem'), cap = document.querySelector('.pl-trial .ex-caption');
  return { state: __play.state, rows: t.classList.contains('is-rows'), pinned: t.classList.contains('is-pinned'), stage: q('.ex-rotate-stage'), ref: q('.ex-rotate-stage .ex-label'), cmp: q('.ex-rotate-label--cmp'),
    chip: q('.ex-rotate-verdict'), grid: q('.pl-grid'), strip: q('.pl-feedback'), cap: cap && cap.textContent && getComputedStyle(cap).position === 'fixed' ? q('.pl-trial .ex-caption') : null,
    head: q('.pl-wtg'), goal: q('.pl-goal'), H: innerHeight, over: document.scrollingElement.scrollHeight - innerHeight }; }"""


def layout(b, kinds):
    """6. The two figures of a same-or-mirror item on phones: which layout, what stays in view, and that it holds still."""
    def meet(page):  # every form met before: its first-meeting line is another section's business
        page.evaluate("(vs) => { const s = PX.core.store.state.ui.seen = PX.core.store.state.ui.seen || {}; vs.forEach((v) => { s['kind:rotate:' + v] = 1; }); }", ['samediff', 'tubes', 'branched', 'balls'])

    def apart(x, y):
        return not x or not y or x[2] <= y[0] or y[2] <= x[0] or x[3] <= y[1] or y[3] <= x[1]

    def clear(g):  # both figures' part of the stage in view, above whatever is pinned at the bottom
        low = min([g['H']] + [z[1] for z in (g['cap'], None if g['state'] == 'showme' else g['strip']) if z])
        return g['stage'][1] >= -0.5 and g['stage'][3] <= low + 0.5

    def halves(page, g):  # a figure in each half of the stage, below its label
        l, t, r, bt = g['stage']
        if g['rows']:
            m = (t + bt) / 2
            boxes = [(l + 4, t + 30, r - 4, m - 4), (l + 4, m + 30, r - 4, bt - 4)]
        else:
            m = (l + r) / 2
            boxes = [(l + 4, t + 30, m - 4, bt - 4), (m + 4, t + 30, r - 4, bt - 4)]
        return [non_blank(page.screenshot(clip={'x': x0, 'y': y0, 'width': x1 - x0, 'height': y1 - y0}), min_distinct=3, max_top=0.99) for (x0, y0, x1, y1) in boxes]  # the ground, an edge and a face at least (a block may hide two of its three tones)

    def both(page, g, msg):
        hv = halves(page, g)
        if not C.ok(all(ok for ok, _ in hv), f'{msg} ({[s for _, s in hv]})'):
            page.screenshot(path=str(OUT / 'layout_failed.png'))

    def ctx_page(w, h, touch=True):
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=touch, is_mobile=touch)
        page = ctx.new_page()
        con = Console(page)
        boot(page)
        seen_all(page)
        meet(page)
        return ctx, page, con

    def start(page, v, trials=4):
        go(page, {'mode': 'free', 'exId': 'rotate', 'run': '1', 'trials': trials, 'params': {'angle': 6, 'axis': 3, 'cubes': 3, 'variant': v}})
        past_cards(page, 30000)
        wait_state(page, 'respond', 30000)
        page.wait_for_timeout(250)

    def close_solution(page):
        page.evaluate("[...document.querySelectorAll('.pl-showme-buttons button')].filter((x) => /Close/.test(x.textContent)).forEach((x) => x.click())")
        page.wait_for_function("__play.state === 'reveal'", timeout=10000)
        page.wait_for_timeout(350)

    all4 = ['samediff'] + kinds
    for (w, h, rows, forms) in [(360, 640, True, all4), (390, 664, True, all4), (384, 676, True, ['samediff']), (384, 700, True, ['samediff']), (412, 780, True, ['samediff']),
                                (390, 844, True, ['samediff']), (375, 553, False, all4), (320, 568, False, ['samediff'])]:
        ctx, page, con = ctx_page(w, h)
        for v in forms:
            tag = f'layout {w}x{h} {v}'
            page.evaluate('PX.debug.fast(true)')
            start(page, v)
            g = page.evaluate(GEO_JS)
            C.ok(g['rows'] == rows and g['pinned'], f'{tag}: {"one figure above the other" if rows else "side by side"} ({g["stage"]})')
            f = fits(page)
            C.ok(f['scroll'] <= 1 and not f['off'], f'{tag}: the item fits the screen ({f})')
            mid = (g['stage'][1] + g['stage'][3]) / 2 if rows else (g['stage'][0] + g['stage'][2]) / 2
            C.ok((abs(g['cmp'][0] - g['ref'][0]) < 1 and mid < g['cmp'][1] < mid + 20) if rows else (abs(g['cmp'][1] - g['ref'][1]) < 1 and mid < g['cmp'][0] < mid + 20), f'{tag}: the other figure\'s label heads its own half ({g["ref"]}, {g["cmp"]})')
            both(page, g, f'{tag}: a figure in each half of the stage')
            page.screenshot(path=str(OUT / f'layout_{v}_{w}x{h}.png'))
            # the browser's bars go while the item waits: nothing moves
            page.set_viewport_size({'width': w, 'height': h + 90})
            page.wait_for_timeout(250)
            g2 = page.evaluate(GEO_JS)
            C.ok(g2['stage'] == g['stage'] and g2['rows'] == rows, f'{tag}: the window grows during the item: the figures stay as they were ({g2["stage"]})')
            page.set_viewport_size({'width': w, 'height': h})
            page.wait_for_timeout(200)
            # a wrong answer: its solution, played at its own pace, then the reveal
            page.evaluate('PX.debug.fast(false)')
            page.evaluate('__play.answer(false)')
            page.wait_for_function("__play.state === 'reveal' || __play.state === 'showme'", timeout=10000)
            page.wait_for_timeout(300)
            if page.evaluate('__play.state') == 'reveal':  # it opens by itself only the first times
                page.keyboard.press('s')
            page.wait_for_function("__play.state === 'showme'", timeout=10000)
            page.wait_for_timeout(1200)
            g3 = page.evaluate(GEO_JS)
            C.ok(g3['cap'] and clear(g3) and g3['rows'] == rows, f'{tag}: See solution: both figures above the caption ({g3["stage"]}, caption {g3["cap"]})')
            C.ok(g3['chip'] and apart(g3['chip'], g3['cmp']) and apart(g3['chip'], g3['ref']), f'{tag}: the verdict is clear of both labels ({g3["chip"]}, {g3["cmp"]})')
            page.screenshot(path=str(OUT / f'layout_{v}_{w}x{h}_solution.png'))
            page.set_viewport_size({'width': w, 'height': h + 90})
            page.wait_for_timeout(250)
            g4 = page.evaluate(GEO_JS)
            C.ok(abs((g4['stage'][3] - g4['stage'][1]) - (g['stage'][3] - g['stage'][1])) < 0.5 and g4['rows'] == rows, f'{tag}: the window grows during the solution: the same stage ({g4["stage"]})')
            page.set_viewport_size({'width': w, 'height': h})
            page.evaluate('PX.debug.fast(true)')
            close_solution(page)
            g5 = page.evaluate(GEO_JS)
            C.ok(clear(g5) and g5['strip'], f'{tag}: a wrong answer\'s strip leaves both figures in view ({g5["stage"]}, strip from {g5["strip"] and g5["strip"][1]})')
            page.evaluate('__play.next()')
            wait_state(page, 'respond')
            page.evaluate('__play.answer(true)')
            page.wait_for_function("__play.state === 'reveal'", timeout=10000)
            page.wait_for_timeout(350)
            g6 = page.evaluate(GEO_JS)
            C.ok(clear(g6) and apart(g6['chip'], g6['cmp']), f'{tag}: so does a right answer\'s ({g6["stage"]}, strip from {g6["strip"] and g6["strip"][1]})')
            page.screenshot(path=str(OUT / f'layout_{v}_{w}x{h}_right.png'))
        if (w, h) == (390, 664):  # turned while the answer shows: another width settles the layout again, both ways
            page.set_viewport_size({'width': h, 'height': w})
            page.wait_for_timeout(500)
            t1 = page.evaluate(GEO_JS)
            C.ok(not t1['rows'] and not t1['pinned'], f'layout {h}x{w}: turned after the answer: side by side, sized for the turned screen ({t1["stage"]})')
            both(page, t1, f'layout {h}x{w}: turned after the answer: a figure in each half')
            page.screenshot(path=str(OUT / f'layout_turned_{h}x{w}.png'))
            page.set_viewport_size({'width': w, 'height': h})
            page.wait_for_timeout(500)
            t2 = page.evaluate(GEO_JS)
            C.ok(t2['rows'] and abs(t2['stage'][3] - t2['stage'][1] - (h - 208)) <= 2.5, f'layout {w}x{h}: and turned back: two rows again ({t2["stage"]})')
            both(page, t2, f'layout {w}x{h}: turned back: a figure in each half')
        # the next item takes the room the window has then: short phones go from side by side to two rows
        page.set_viewport_size({'width': w, 'height': h + 130})
        page.evaluate('__play.next()')
        wait_state(page, 'respond')
        page.wait_for_timeout(250)
        g7 = page.evaluate(GEO_JS)
        want = min(h + 130 - 208, 1.9 * (w - 32))  # the room css/ex.css gives, up to view.js's ROWS_MAX
        C.ok(g7['rows'] and abs(g7['stage'][3] - g7['stage'][1] - want) <= 2.5, f'layout {w}x{h}: with 130 px more, the next item has two larger rows ({g7["stage"]}, {want:.0f} px)')
        C.ok(not con.errors(), f'layout {w}x{h}: no console errors {con.errors()[:3]}')
        ctx.close()
    # sideways, and on wide screens, nothing changes
    for (w, h, touch) in [(844, 390, True), (768, 1024, True), (1366, 768, False)]:
        ctx, page, con = ctx_page(w, h, touch)
        page.evaluate('PX.debug.fast(true)')
        start(page, 'samediff', 2)
        g = page.evaluate(GEO_JS)
        C.ok(not g['rows'] and not g['pinned'], f'layout {w}x{h}: side by side, sized as before ({g["stage"]})')
        ctx.close()
    # the tutorial: side by side from Watch to Try, its goal in view with the demo; the first scored item then has two rows
    ctx, page, con = ctx_page(390, 664)
    page.evaluate("PX.core.store.state.tour.seen['rotate'] = false; PX.debug.fast(false)")
    go(page, {'mode': 'watch', 'exId': 'rotate'})
    for _ in range(80):
        if page.locator('[data-card-box] .px-btn--primary').count():
            page.locator('[data-card-box] .px-btn--primary').first.click()
        if page.evaluate("__play.state === 'showme' && !!(document.querySelector('.pl-trial .ex-caption') || {}).textContent"):
            break
        page.wait_for_timeout(100)
    page.wait_for_timeout(600)
    g = page.evaluate(GEO_JS)
    C.ok(not g['rows'] and g['goal'] and g['goal'][1] >= 0 and g['cap'] and g['stage'][3] <= g['cap'][1] and g['grid'][3] <= g['cap'][1] + 2, f'layout: the tutorial\'s demo at 390 x 664: side by side, goal, figures and answers on one screen above the caption ({g})')
    page.screenshot(path=str(OUT / 'layout_watch_390x664.png'))
    C.ok(not con.errors(), f'layout: the tutorial: no console errors {con.errors()[:3]}')
    ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--kinds', default='tubes,branched,balls')
    ap.add_argument('--skip-harness', action='store_true')
    ap.add_argument('--layout', action='store_true', help='section 6 alone (a development run)')
    a = ap.parse_args()
    kinds = [k for k in a.kinds.split(',') if k]
    with sync_playwright() as p:
        b = launch(p)
        if not a.layout:
            if not a.skip_harness:
                harness(b, kinds)
            app(b, kinds)
            desk_fit(b, kinds)
            grid(b)
        layout(b, kinds)
        b.close()
    sys.exit(C.summary())


if __name__ == '__main__':
    main()
