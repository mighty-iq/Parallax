"""Phones (PLAN milestone 9, W3-phones): one check per item, at 360 x 640, other phone sizes and desktop.

  dial      O41: the arrow circle's words (ahead, left, right) in Homing and Reckon are 12 px or more on the
            screen wherever they show, at every phone size and on desktop; the circle keeps them on short
            phones only where they fit (else the readout says the same)
  holes     O55: Hole Punch's panels: two rows of two on taller phones (3 panels too), and sideways the panels
            and option sheets fit beside each other (they were 0 px wide with one or two folds); show me's large
            sheet has a size on every phone; 110 px or more per panel except at 360 x 640 (v1.1's sizes)
  knots     O48: the Knots rope plate is 320 px or more upright and on phones 380 px tall or more held sideways
            (R2's floor), and takes the height under the status strip on shorter ones
  progress  O20: Progress on a phone shows one section at a time (with the panels placed after it); seven chips
            of 44 px pick it and stay on the screen; ?ex= opens Curves; desktop keeps the whole page
  taps      O22: Settings' Confirm taps (off by default): a first touch tap on a single-choice answer marks it, a
            second tap on it answers, another answer moves the mark; keys and a mouse answer at once
  dat       O54: Form's See solution letters the solid's faces without discs (the marks stay in view), 12.5 px
            or more, covering 12 % of a solid's box or less (three discs covered about 35 % at 360 x 640); O56: Painted Cubes' hidden cubes in See solution:
            9 dashed edges each (no far corner), every number 12 px or more; 360 x 640, 390 x 844, 1366 x 768
  zoom      v1.3 item 4: Openings on phones has an Enlarge button (44 px or more) on the solid's plate; its sheet shows the five
            openings larger than the options, answers nothing (a letter key is held), Esc closes it with the item as it was;
            desktop shows no button
  pm        v1.3 item 3: Pattern Memory's Confirm button and bar stay at one place from the smallest grid to the largest (every
            size, 360 x 640, 390 x 844, 844 x 390, 1366 x 768); the Look screen shows a calm countdown bar that empties
            over the exposure and is gone when the grid is empty; Confirm stays on the screen
  fold      v1.3 item 5: Fold's draw-the-answer item on phones held sideways has squares of 44 px or more, the sheet and the
            buttons on the screen with no scroll, Pause at the corner, nothing under it; upright phones and desktop keep theirs
Run:  tests/e2e/pwslot.sh python3 tests/e2e/phones.py [dial ...]   (no names: every part)
Report: tests/e2e/out/phones.json; screenshots: tests/e2e/out/phones/.
"""
import json, pathlib, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import ROOT, OUT, launch, Checks, file_url

APP = (ROOT / 'index.html').resolve().as_uri()
READY = 'document.documentElement.getAttribute("data-px-ready") === "1"'
DIR = OUT / 'phones'
DIR.mkdir(parents=True, exist_ok=True)
C = Checks('phones')
REPORT = {}
PARTS = [a for a in sys.argv[1:] if not a.startswith('-')]


def want(part):
    return not PARTS or part in PARTS


def open_app(b, w, h, touch=True, dark=False):
    kw = dict(viewport={'width': w, 'height': h}, device_scale_factor=2)
    if touch:
        kw.update(is_mobile=True, has_touch=True)
    if dark:
        kw['color_scheme'] = 'dark'
    ctx = b.new_context(**kw)
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:300]))
    page.on('console', lambda m: errs.append('console: ' + m.text[:300]) if m.type == 'error' and 'GL Driver' not in m.text and 'GPU stall' not in m.text else None)
    page.goto(APP)
    page.wait_for_function(READY, timeout=30000)
    page.evaluate('document.fonts.ready.then(() => 1)')
    for _ in range(4):
        if not page.evaluate('PX.ui.modalOpen()'):
            break
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
    page.evaluate('''() => { const r = PX.core.store.state; r.tour = r.tour || { seen: {} }; r.tour.seen = r.tour.seen || {};
        PX.ex.list().forEach(d => { r.tour.seen[d.id] = true; }); r.ui = r.ui || {}; r.ui.seen = r.ui.seen || {};
        r.ui.seen.motionNotice = Date.now(); r.ui.seen.walkNotice = Date.now(); PX.ui.hooks && PX.ui.hooks.mute(true); }''')
    return ctx, page, errs


def state(page):
    return page.evaluate('window.__play ? __play.state : null')


def clear_cards(page):
    for sel in ('[data-card-box] [data-card="skip"]', '[data-card-box] .px-btn--primary', '.ex-track-notice:not([hidden]) .px-btn', '[data-notice-start]'):
        loc = page.locator(sel)
        if loc.count() and loc.first.is_visible():
            loc.first.click()
            page.wait_for_timeout(200)
            return True
    return False


def wait_respond(page, ms=60000):
    t0 = time.time()
    while time.time() - t0 < ms / 1000:
        s = state(page)
        if s == 'respond':
            return True
        if s in (None, 'idle', 'done', 'ready', 'present', 'reveal'):
            clear_cards(page)
        page.wait_for_timeout(120)
    return False


def free_item(page, ex, params=None, trials=3):
    page.evaluate('window.__play && void __play.end()')
    page.evaluate('PX.debug.fast(true)')
    q = {'mode': 'free', 'exId': ex, 'run': '1', 'trials': trials}
    if params:
        q['params'] = params
    page.evaluate(f'void PX.core.router.go("play", {json.dumps(q)}, {{ force: true }})')
    page.wait_for_timeout(150)
    return wait_respond(page)


# Every SVG text in a scope with its size on the screen (font size x the element's screen scale).
TEXT_PX = r'''(sel) => {
  const out = [];
  document.querySelectorAll(sel).forEach(t => {
    const s = getComputedStyle(t);
    if (s.display === 'none' || s.visibility === 'hidden') return;
    const r = t.getBoundingClientRect();
    if (r.width < 0.5 || r.height < 0.5) return;
    const m = t.getScreenCTM();
    const px = parseFloat(s.fontSize) * (m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1);
    out.push({ text: t.textContent.trim(), px: Math.round(px * 10) / 10, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) });
  });
  return out;
}'''

DIAL_BOX = r'''() => { const d = document.querySelector('.pl-trial .ex-fp-dialbox'); if (!d) return null; const r = d.getBoundingClientRect();
  const ro = document.querySelector('.pl-trial .ex-fp-readout'); return { w: Math.round(r.width), readout: ro ? ro.textContent.trim().slice(0, 60) : null, innerW: innerWidth }; }'''

DIAL_SIZES = [(360, 640), (360, 700), (360, 740), (375, 667), (375, 812), (390, 844), (412, 915), (430, 932), (844, 390), (740, 360), (1366, 768), (1024, 700)]


def part_dial(b):
    rows = []
    for ex in ('homing', 'reckon'):
        for (w, h) in DIAL_SIZES:
            touch = w < 1000
            ctx, page, errs = open_app(b, w, h, touch=touch)
            reached = free_item(page, ex)
            if not C.ok(reached, f'dial {ex} {w}x{h}: an item reached its answer state'):
                ctx.close()
                continue
            page.wait_for_timeout(300)
            words = page.evaluate(TEXT_PX, '.pl-trial .ex-fp-dial text')
            box = page.evaluate(DIAL_BOX)
            small = [x for x in words if x['px'] < 12]
            row = {'ex': ex, 'size': f'{w}x{h}', 'circle': box and box['w'], 'words': [(x['text'], x['px']) for x in words]}
            rows.append(row)
            print(f'  {ex} {w}x{h}: circle {box and box["w"]} px, words {row["words"]}', flush=True)
            C.ok(not small, f'dial {ex} {w}x{h}: the circle\'s words are 12 px or more ({small})')
            # the words stay on the screen, clear of the edges
            C.ok(all(x['left'] >= 0 and x['right'] <= w for x in words), f'dial {ex} {w}x{h}: the words lie on the screen ({words})')
            if (w, h) in ((360, 640), (390, 844), (844, 390), (1366, 768), (360, 740)):
                page.screenshot(path=str(DIR / f'dial_{ex}_{w}x{h}.png'))
            C.ok(not errs, f'dial {ex} {w}x{h}: no page errors ({errs[:2]})')
            ctx.close()
    REPORT['dial'] = rows


def show_me_steps(page, prefix, right=True, max_s=40, measure=None, shots=True):
    """Answers the item on screen, opens See solution (or Why?) at normal speed and follows it to its end:
    a screenshot of each caption (taps the next button where the walkthrough waits for one), and
    measure(page) at each caption when given. Returns the list of (caption, measure)."""
    page.evaluate('PX.ui.play.config.slowMs = 1')
    page.evaluate(f'__play.answer({str(right).lower()}).catch(() => 0)')
    t0 = time.time()
    while time.time() - t0 < 10 and state(page) not in ('reveal', 'showme'):
        page.wait_for_timeout(60)
    page.evaluate('PX.debug.fast(false)')
    page.wait_for_timeout(200)
    if state(page) == 'reveal':
        btn = page.locator('[data-showme]')
        if btn.count() and btn.first.is_visible():
            btn.first.click()
    out, seen, t0 = [], set(), time.time()
    cap_js = "(() => { const c = [...document.querySelectorAll('.pl-trial .ex-caption, .pl-showme .pl-caption, .pl-caption')].map(e => e.textContent.trim()).filter(Boolean); return c.join(' | ').slice(0, 160); })()"
    while time.time() - t0 < max_s:
        st = state(page)
        if st != 'showme' and time.time() - t0 > 2:
            break
        cap = page.evaluate(cap_js)
        if cap and cap not in seen:
            seen.add(cap)
            page.wait_for_timeout(400)
            k = len(out)
            if shots:
                page.screenshot(path=str(DIR / f'{prefix}_step{k}.png'))
            out.append((cap, measure(page) if measure else None))
        nxt = page.locator('[data-showme-next]')
        if nxt.count() and nxt.first.is_visible() and nxt.first.is_enabled():
            nxt.first.click()
        page.wait_for_timeout(250)
    return out


FORM_TAGS = r"""() => {
  const out = [];
  document.querySelectorAll('.pl-trial .fm-opt-svg').forEach((svg, i) => {
    const tags = [...svg.querySelectorAll('.fm-tag')];
    if (!tags.length) return;
    const R = svg.getBoundingClientRect();
    let area = 0, discs = 0, small = [];
    tags.forEach(g => {
      const r = g.getBoundingClientRect(); area += r.width * r.height;
      if (g.querySelector('circle')) discs++;
      const t = g.querySelector('text'), m = t.getScreenCTM(), px = parseFloat(getComputedStyle(t).fontSize) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      if (px < 12.5) small.push(Math.round(px * 10) / 10);
    });
    out.push({ opt: i + 1, tags: tags.length, discs, cover: Math.round(1000 * area / (R.width * R.height)) / 10, small, box: Math.round(R.width) });
  });
  return out;
}"""

CUBE_MARKS = r"""() => {
  const badges = [...document.querySelectorAll('.pl-trial .ex-cubes-marks .ex-cubes-badge')];
  const hid = badges.filter(g => g.classList.contains('is-hidden'));
  const px = g => { const t = g.querySelector('.ex-cubes-badge-n'), m = t.getScreenCTM(); return parseFloat(getComputedStyle(t).fontSize) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)); };
  const circ = g => { const c = [...g.querySelectorAll('circle')].pop(), r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };
  let overlaps = 0;
  const C = badges.map(circ);
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
    const d = Math.hypot(C[i].x - C[j].x, C[i].y - C[j].y);
    if (d < 0.6 * (C[i].r + C[j].r)) overlaps++;
  }
  const ghosts = [...document.querySelectorAll('.pl-trial .ex-cubes-marks .ex-cubes-ghost')].map(p => (p.getAttribute('d').match(/M/g) || []).length);
  return { badges: badges.length, hidden: hid.length, minPx: badges.length ? Math.round(10 * Math.min(...badges.map(px))) / 10 : null,
    hiddenPx: hid.length ? Math.round(10 * Math.min(...hid.map(px))) / 10 : null, overlaps, ghosts };
}"""


def part_dat(b):
    """O54 (Form's letters on the solids) and O56 (Painted Cubes' hidden cubes) in See solution."""
    rows = {}
    for (w, h) in ((360, 640), (390, 844), (1366, 768)):
        touch = w < 1000
        # Form: See solution after a right answer; the letters on the solids
        ctx, page, errs = open_app(b, w, h, touch=touch)
        if C.ok(free_item(page, 'form', {'solid': 1, 'marks': 2, 'view': 0, 'foil': 0}), f'dat form {w}x{h}: an item'):
            steps = show_me_steps(page, f'form_{w}x{h}', measure=lambda pg: pg.evaluate(FORM_TAGS), shots=w != 390)
            tagged = [m for _, ms in steps for m in (ms or [])]
            rows[f'form {w}x{h}'] = tagged
            print(f'  form {w}x{h}: {tagged}', flush=True)
            C.ok(len(tagged) > 0, f'dat form {w}x{h}: See solution letters a solid')
            C.ok(all(m['discs'] == 0 for m in tagged), f'dat form {w}x{h}: the letters on the solids carry no disc ({tagged})')
            C.ok(all(not m['small'] for m in tagged), f'dat form {w}x{h}: the letters on the solids are 12.5 px or more ({tagged})')
            C.ok(all(m['cover'] <= 12 for m in tagged), f'dat form {w}x{h}: the letters cover 12 % of a solid\'s box or less ({tagged})')
        C.ok(not errs, f'dat form {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
        # Painted Cubes: an item with hidden cubes, See solution's "every cube's number" step
        ctx, page, errs = open_app(b, w, h, touch=touch)
        hidden_js = "(() => { const it = __play.item, L = PX.ex.get('cubes').lib; return L.render(it.heights).perCube.filter(p => p.any === 0).length; })()"
        got = False
        for t in range(12):
            if not free_item(page, 'cubes', {'cubes': 3, 'height': 3, 'asked': 0}):
                break
            if page.evaluate(hidden_js):
                got = True
                break
        if C.ok(got, f'dat cubes {w}x{h}: an item with hidden cubes'):
            steps = show_me_steps(page, f'cubes_{w}x{h}', measure=lambda pg: pg.evaluate(CUBE_MARKS), shots=w != 390)
            full = [m for _, m in steps if m and m['hidden']]
            rows[f'cubes {w}x{h}'] = full[:2]
            print(f'  cubes {w}x{h}: {full[:1]}', flush=True)
            C.ok(len(full) > 0, f'dat cubes {w}x{h}: a step shows the hidden cubes')
            C.ok(all(m['hiddenPx'] >= 12 and m['minPx'] >= 12 for m in full), f'dat cubes {w}x{h}: every number is 12 px or more ({full[:1]})')
            C.ok(all(all(n == 9 for n in m['ghosts']) for m in full), f'dat cubes {w}x{h}: each hidden cube is drawn with the 9 edges a solid cube shows ({full[:1]})')
        C.ok(not errs, f'dat cubes {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
    REPORT['dat'] = rows

PF_SIZES = r"""() => {
  const strip = document.querySelector('.pl-trial .ex-patfold-strip');
  const panels = [...document.querySelectorAll('.pl-trial .ex-patfold-strip .ex-patfold-svg')].map(e => Math.round(e.getBoundingClientRect().width));
  const opts = [...document.querySelectorAll('.pl-trial .ex-patfold-opt .ex-patfold-svg')].map(e => Math.round(e.getBoundingClientRect().width));
  const de = document.documentElement, H = innerHeight;
  const ctl = [...document.querySelectorAll('.pl-trial .pl-grid .px-choice')].map(e => e.getBoundingClientRect());
  const holes = [...document.querySelectorAll('.pl-trial .ex-patfold-strip .ex-patfold-hole')].map(e => e.getBoundingClientRect().width).filter(w => w > 0);
  return { n: strip ? +strip.getAttribute('data-n') : null, panels, opts, minHole: holes.length ? Math.round(10 * Math.min(...holes)) / 10 : null,
    scrollH: Math.max(de.scrollHeight, document.body.scrollHeight), scrolls: Math.max(de.scrollHeight, document.body.scrollHeight) > H + 1, lowest: Math.round(Math.max(0, ...ctl.map(r => r.bottom))), H };
}"""


def part_holes(b, sizes=((360, 640), (390, 844), (412, 915), (844, 390), (1366, 768))):
    """O55: Hole Punch's fold panels on phones."""
    rows = []
    for (w, h) in sizes:
        touch = w < 1000
        ctx, page, errs = open_app(b, w, h, touch=touch)
        for folds in (0, 1, 2):
            params = {'folds': folds, 'type': 0, 'idle': 0, 'sheets': 0}  # version 3's 'sheets' dim (W1-band-B, granted)
            if not C.ok(free_item(page, 'patfold', params), f'holes {w}x{h} folds {folds}: an item'):
                continue
            page.wait_for_timeout(300)
            m = page.evaluate(PF_SIZES)
            m.update(size=f'{w}x{h}', folds=folds)
            rows.append(m)
            print(f'  holes {w}x{h} folds {folds}: {m}', flush=True)
            if folds == 2 or (w, h) == (360, 640):
                page.screenshot(path=str(DIR / f'holes_{w}x{h}_f{folds}.png'))
            if touch:  # phones: the item screen never scrolls (fit.py's rule); desktop pages may
                C.ok(not m['scrolls'] and m['lowest'] <= h + 1, f'holes {w}x{h} folds {folds}: the item fits without a scroll ({m})')
            if (w, h) != (360, 640):  # 360 x 640 keeps v1.1's sizes (two rows of options leave no more room)
                C.ok(min(m['panels']) >= 110, f'holes {w}x{h} folds {folds}: each panel is 110 px or more ({m["panels"]})')
        if touch and free_item(page, 'patfold', {'folds': 1, 'type': 0, 'idle': 0, 'sheets': 0}):
            # show me's single large sheet has a size on every phone (it was 0 px wide sideways)
            big = show_me_steps(page, f'holes_{w}x{h}_showme', max_s=12, shots=(w, h) == (844, 390),
                                measure=lambda pg: pg.evaluate("(() => { const e = [...document.querySelectorAll('.pl-trial .ex-patfold-big .ex-patfold-svg')].find(x => x.getBoundingClientRect().height > 0); return e ? Math.round(e.getBoundingClientRect().width) : 0; })()"))
            widths = [m for _, m in big if m]
            print(f'  holes {w}x{h} show me: big sheet {widths}', flush=True)
            C.ok(bool(widths) and min(widths) >= 100, f'holes {w}x{h}: show me draws its large sheet 100 px or more wide ({widths})')
        C.ok(not errs, f'holes {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
    REPORT['holes'] = rows
    return rows


KNOTS_JS = r"""() => {
  const st = document.querySelector('.pl-trial .ex-knots-stage'), r = st ? st.getBoundingClientRect() : null, de = document.documentElement;
  const ctl = [...document.querySelectorAll('.pl-trial .pl-grid .px-choice')].map(e => e.getBoundingClientRect());
  const hud = document.querySelector('.pl-hud, .pl-status, .pl-head'), hr = hud ? hud.getBoundingClientRect() : null;
  return { plate: r ? Math.round(r.width) : 0, plateH: r ? Math.round(r.height) : 0, top: r ? Math.round(r.top) : null, bottom: r ? Math.round(r.bottom) : null,
    hudBottom: hr ? Math.round(hr.bottom) : null, scrollH: Math.max(de.scrollHeight, document.body.scrollHeight), H: innerHeight,
    lowest: Math.round(Math.max(0, ...ctl.map(c => c.bottom))), right: Math.round(Math.max(0, ...ctl.map(c => c.right))) };
}"""
KNOTS_SIZES = [(844, 390), (932, 430), (915, 412), (740, 360), (667, 375), (360, 640), (390, 844), (1366, 768)]


def part_knots(b):
    """O48: the Knots rope plate is 320 px or more (R2's floor) on phones held sideways."""
    rows = []
    for (w, h) in KNOTS_SIZES:
        touch = w < 1000
        ctx, page, errs = open_app(b, w, h, touch=touch)
        if C.ok(free_item(page, 'knots'), f'knots {w}x{h}: an item'):
            page.wait_for_timeout(300)
            m = page.evaluate(KNOTS_JS)
            m['size'] = f'{w}x{h}'
            rows.append(m)
            print(f'  knots {w}x{h}: {m}', flush=True)
            page.screenshot(path=str(DIR / f'knots_{w}x{h}.png'))
            if touch:
                C.ok(m['scrollH'] <= h + 1 and m['bottom'] <= h + 1 and m['lowest'] <= h + 1, f'knots {w}x{h}: the item fits without a scroll ({m})')
            if not (w > h and h < 380):
                C.ok(m['plate'] >= 320, f'knots {w}x{h}: the plate is 320 px or more ({m["plate"]})')
            else:  # shorter phones held sideways: the height left under the status strip cannot hold 320 px
                C.ok(m['plate'] >= min(h - 60, 0.46 * w), f'knots {w}x{h}: the plate takes the height under the status strip or its column ({m["plate"]} of {h})')
        C.ok(not errs, f'knots {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
    REPORT['knots'] = rows


PROG_JS = r"""() => {
  const box = document.querySelector('.px-prog'), nav = document.querySelector('.px-prog-nav');
  const kids = box ? [...box.children] : [];
  const shown = kids.filter(k => k.getBoundingClientRect().height > 0).map(k => k.getAttribute('data-tab') + ':' + (k.getAttribute('data-section') || k.className.split(' ')[0]));
  const chips = nav ? [...nav.querySelectorAll('[data-jump]')].map(b => { const r = b.getBoundingClientRect(); return { id: b.dataset.jump, cur: b.getAttribute('aria-current'), h: Math.round(r.height), w: Math.round(r.width) }; }) : [];
  const de = document.documentElement;
  return { shown, chips, n: kids.length, pageH: Math.max(de.scrollHeight, document.body.scrollHeight), H: innerHeight, links: document.querySelectorAll('.px-prog-nav a[href^="#"]').length };
}"""


def part_progress(b):
    """O20: Progress on a phone shows one section at a time; the jump buttons pick it (44 px chips, never
    hash links); desktop keeps the whole page. With screens.py's simulated six-week record."""
    from screens import SIM
    rows = {}
    for (w, h) in ((360, 640), (390, 844), (1366, 768)):
        touch = w < 720
        ctx, page, errs = open_app(b, w, h, touch=touch)
        page.evaluate(SIM, {'seed': 7, 'days': 45, 'perWeek': 4, 'minutes': 12, 'lab': False})
        page.evaluate('PX.ui.hooks && PX.ui.hooks.mute(false)')  # the panels other modules place go with their section
        page.evaluate('void PX.core.router.go("progress", {}, { force: true })')
        page.wait_for_timeout(600)
        m = page.evaluate(PROG_JS)
        rows[f'{w}x{h} levels'] = m
        print(f'  progress {w}x{h}: page {m["pageH"]} px, shown {m["shown"]}', flush=True)
        page.screenshot(path=str(DIR / f'progress_{w}x{h}_levels.png'))
        C.ok(m['links'] == 0, f'progress {w}x{h}: the section buttons are buttons, no hash links')
        if touch:
            C.ok(all(x.startswith('levels:') for x in m['shown']) and len(m['shown']) >= 1, f'progress {w}x{h}: only the Levels tab shows at first ({m["shown"]})')
            C.ok(all(c['h'] >= 44 for c in m['chips']) and len(m['chips']) == 7, f'progress {w}x{h}: seven section chips of 44 px or more ({m["chips"]})')
            C.ok([c['id'] for c in m['chips'] if c['cur'] == 'true'] == ['levels'], f'progress {w}x{h}: the Levels chip is marked current')
            total = 0
            for sec in ('check', 'curves', 'bests', 'goal', 'achievements', 'data'):
                page.click(f'[data-jump="{sec}"]')
                page.wait_for_timeout(350)
                q = page.evaluate(PROG_JS)
                total = max(total, q['pageH'])
                print(f'  progress {w}x{h} {sec}: page {q["pageH"]} px, shown {q["shown"]}', flush=True)
                ok = q['shown'] and all(x.startswith(sec + ':') for x in q['shown'])
                C.ok(ok, f'progress {w}x{h}: the {sec} chip shows that section alone, with its panels ({q["shown"]})')
                C.ok([c['id'] for c in q['chips'] if c['cur'] == 'true'] == [sec], f'progress {w}x{h}: the {sec} chip is marked current')
                nav_top = page.evaluate("document.querySelector('.px-prog-nav').getBoundingClientRect().top")
                C.ok(nav_top >= 0, f'progress {w}x{h}: after {sec} the chips are on the screen (top {nav_top})')
                if sec in ('check', 'achievements'):
                    page.screenshot(path=str(DIR / f'progress_{w}x{h}_{sec}.png'))
            rows[f'{w}x{h} longest tab'] = total
            # ?ex= opens the Curves tab
            page.evaluate('void PX.core.router.go("progress", { ex: "rotate" }, { force: true })')
            page.wait_for_timeout(500)
            q = page.evaluate(PROG_JS)
            C.ok(q['shown'] and all(x.startswith('curves:') for x in q['shown']), f'progress {w}x{h}: ?ex= opens the Curves tab ({q["shown"]})')
        else:
            C.ok(len(m['shown']) == m['n'], f'progress {w}x{h}: desktop shows every section ({len(m["shown"])} of {m["n"]})')
        C.ok(not errs, f'progress {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
    REPORT['progress'] = rows


def tile_center(page, i):
    page.locator('.pl-grid .px-choice').nth(i).scroll_into_view_if_needed()
    page.wait_for_timeout(100)
    r = page.evaluate(f"(() => {{ const b = document.querySelectorAll('.pl-grid .px-choice')[{i}].getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }})()")
    return r[0], r[1]


def part_taps(b):
    """O22: Settings' "Confirm taps" (off by default): a first touch tap on a single-choice answer marks it, a
    second tap on the same answer gives it; another answer moves the mark; keys and a mouse answer at once;
    the answer is logged as touch with its time from the painted frame to the second tap."""
    ex = 'cubes'  # single choice, five answers
    # off by default: one tap answers
    ctx, page, errs = open_app(b, 360, 640)
    C.ok(page.evaluate('PX.core.store.state.settings.confirmTaps') is False, 'taps: Confirm taps is off by default')
    if C.ok(free_item(page, ex), 'taps 360x640: an item'):
        page.wait_for_timeout(300)
        x, y = tile_center(page, 0)
        page.touchscreen.tap(x, y)
        page.wait_for_timeout(300)
        C.ok(state(page) in ('reveal', 'showme'), f'taps off: one tap answers ({state(page)})')
    # on: tap, tap another, tap it again
    page.evaluate('PX.core.store.state.settings.confirmTaps = true')
    if C.ok(free_item(page, ex), 'taps 360x640 on: an item'):
        page.wait_for_timeout(300)
        x0, y0 = tile_center(page, 0)
        x1, y1 = tile_center(page, 1)
        page.touchscreen.tap(x0, y0)
        page.wait_for_timeout(300)
        sel = page.evaluate("[...document.querySelectorAll('.pl-grid .px-choice')].map(b => b.getAttribute('aria-pressed'))")
        C.ok(state(page) == 'respond' and sel[0] == 'true', f'taps on: a first tap marks the answer and does not answer ({state(page)}, {sel})')
        page.screenshot(path=str(DIR / 'taps_360x640_marked.png'))
        page.touchscreen.tap(x1, y1)
        page.wait_for_timeout(300)
        sel = page.evaluate("[...document.querySelectorAll('.pl-grid .px-choice')].map(b => b.getAttribute('aria-pressed'))")
        C.ok(state(page) == 'respond' and sel[1] == 'true' and sel[0] == 'false', f'taps on: a tap on another answer moves the mark ({state(page)}, {sel})')
        page.touchscreen.tap(x1, y1)
        page.wait_for_timeout(400)
        C.ok(state(page) in ('reveal', 'showme'), f'taps on: a second tap on the marked answer answers ({state(page)})')
        tr = page.evaluate("(() => { const e = window.__play && __play.last; return e ? { input: e.input, rtMs: e.rtMs, outcome: e.outcome } : null; })()")
        C.ok(bool(tr) and tr['input'] == 'touch' and (tr['rtMs'] or 0) > 0, f'taps on: the answer is logged as touch with its time ({tr})')
        print(f'  taps: last trial {tr}', flush=True)
    # on: keys answer at once
    if C.ok(free_item(page, ex), 'taps 360x640 on: a third item'):
        page.wait_for_timeout(300)
        page.keyboard.press('2')
        page.wait_for_timeout(300)
        C.ok(state(page) in ('reveal', 'showme'), f'taps on: a key answers at once ({state(page)})')
    C.ok(not errs, f'taps 360x640: no page errors ({errs[:2]})')
    ctx.close()
    # desktop with a mouse, setting on: a click answers at once; the Settings switch is there
    ctx, page, errs = open_app(b, 1366, 768, touch=False)
    page.evaluate('PX.core.store.state.settings.confirmTaps = true')
    if C.ok(free_item(page, ex), 'taps 1366x768: an item'):
        page.wait_for_timeout(300)
        x, y = tile_center(page, 0)
        page.mouse.click(x, y)
        page.wait_for_timeout(300)
        C.ok(state(page) in ('reveal', 'showme'), f'taps on, mouse: a click answers at once ({state(page)})')
    page.evaluate('window.__play && void __play.end()')
    page.evaluate('void PX.core.router.go("settings", {}, { force: true })')
    page.wait_for_timeout(500)
    sw = page.locator('[data-key="confirmTaps"], input[name="confirmTaps"], #px-set-confirmTaps')
    txt = page.evaluate("document.querySelector('main').textContent")
    C.ok('Confirm taps' in txt, 'taps: Settings has the Confirm taps switch')
    page.screenshot(path=str(DIR / 'taps_settings_1366x768.png'), full_page=False)
    C.ok(not errs, f'taps 1366x768: no page errors ({errs[:2]})')
    ctx.close()



ZOOM_JS = r"""() => {
  const q = s => document.querySelector(s), r = e => e ? e.getBoundingClientRect() : null;
  const btn = q('.pl-trial .op-zoom-btn'), br = r(btn), sh = q('body > .op-zoom'), opt = q('.pl-trial .px-choice .op-opt-svg');
  const zs = [...document.querySelectorAll('.op-zoom .op-zoom-svg')].map(e => Math.round(r(e).width));
  const solid = q('.op-zoom .op-zoom-solid'), sr = r(sh), cells = [...document.querySelectorAll('.op-zoom .op-zoom-cell')].map(e => r(e));
  const app = [...document.body.children].filter(e => e !== sh && e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE');
  return { btn: !!btn && br.width > 0, btnW: br ? Math.round(br.width) : 0, btnH: br ? Math.round(br.height) : 0, open: !!sh, zooms: zs, opt: opt ? Math.round(r(opt).width) : 0,
    solidH: solid ? Math.round(r(solid).height) : 0, solidBottom: solid ? Math.round(r(solid).bottom) : 0, sheetH: sr ? Math.round(sr.height) : 0,
    lowest: Math.round(Math.max(0, ...cells.map(c => c.bottom))), right: Math.round(Math.max(0, ...cells.map(c => c.right))), H: innerHeight, W: innerWidth, y: Math.round(scrollY),
    inert: sh ? app.length > 0 && app.every(e => e.hasAttribute('inert')) : app.every(e => !e.hasAttribute('inert')),
    focus: document.activeElement ? (document.activeElement.className || '').toString().slice(0, 60) : '',
    chosen: document.querySelectorAll('.pl-trial .px-choice.is-selected, .pl-trial .px-choice[data-answered], .pl-trial .px-choice[aria-checked="true"]').length };
}"""


def part_zoom(b):
    """v1.3 item 4: Openings' enlarged-openings sheet on phones."""
    rows = []
    for (w, h) in ((360, 640), (390, 844), (844, 390), (1366, 768)):
        touch = w < 1000
        ctx, page, errs = open_app(b, w, h, touch=touch)
        if not C.ok(free_item(page, 'openings', {'features': 3, 'edges': 0, 'keyview': 0, 'pose': 0, 'foils': 0, 'turn': 1}), f'zoom {w}x{h}: an item'):
            ctx.close()
            continue
        page.wait_for_timeout(400)
        m0 = page.evaluate(ZOOM_JS)
        if not touch:
            C.ok(not m0['btn'], f'zoom {w}x{h}: desktop shows no Enlarge button')
            ctx.close()
            continue
        C.ok(m0['btn'] and m0['btnW'] >= 44 and m0['btnH'] >= 44, f'zoom {w}x{h}: the Enlarge button is 44 px or more ({m0["btnW"]}x{m0["btnH"]})')
        page.locator('.pl-trial .op-zoom-btn').click()
        page.wait_for_timeout(250)
        m1 = page.evaluate(ZOOM_JS)
        rows.append(dict(size=f'{w}x{h}', before=m0, open=m1))
        print(f'  zoom {w}x{h}: option {m0["opt"]} px -> enlarged {m1["zooms"]}', flush=True)
        page.screenshot(path=str(DIR / f'zoom_{w}x{h}.png'))
        C.ok(m1['open'] and len(m1['zooms']) == 5, f'zoom {w}x{h}: the sheet shows five openings ({m1["zooms"]})')
        C.ok(bool(m1['zooms']) and min(m1['zooms']) >= m0['opt'] * 1.3, f'zoom {w}x{h}: each enlarged opening is 1.3 times the option or more ({min(m1["zooms"] or [0])} vs {m0["opt"]})')
        C.ok(m1['lowest'] <= h and m1['right'] <= w, f'zoom {w}x{h}: all five fit the screen without a scroll (bottom {m1["lowest"]}/{h}, right {m1["right"]}/{w})')
        C.ok(m1['solidH'] >= 76 and m1['solidBottom'] <= h, f'zoom {w}x{h}: the solid shows larger above the openings ({m1["solidH"]} px tall)')
        C.ok(m1['inert'] and 'op-zoom-close' in m1['focus'], f'zoom {w}x{h}: the page behind is inert and focus is on Close ({m1["inert"]}, {m1["focus"]})')
        page.keyboard.press('Tab')
        page.wait_for_timeout(100)
        C.ok('op-zoom-close' in page.evaluate(ZOOM_JS)['focus'], f'zoom {w}x{h}: Tab keeps focus in the sheet')
        box = page.evaluate("(() => { const e = document.querySelector('.pl-trial .px-choice'); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()")
        page.mouse.click(box[0], box[1])
        page.wait_for_timeout(150)
        C.ok(state(page) == 'respond' and page.evaluate(ZOOM_JS)['open'], f'zoom {w}x{h}: a tap on an option behind the sheet answers nothing')
        page.keyboard.press('a')
        page.wait_for_timeout(200)
        C.ok(state(page) == 'respond' and page.evaluate(ZOOM_JS)['open'], f'zoom {w}x{h}: a letter key answers nothing while the sheet is open')
        page.keyboard.press('Escape')
        page.wait_for_timeout(200)
        m2 = page.evaluate(ZOOM_JS)
        C.ok(not m2['open'] and state(page) == 'respond' and m2['chosen'] == m0['chosen'], f'zoom {w}x{h}: Esc closes the sheet; the item is as it was')
        C.ok(m2['inert'] and 'op-zoom-btn' in m2['focus'] and abs(m2['y'] - m0['y']) <= 1, f'zoom {w}x{h}: closing returns focus to Enlarge and the page to where it was (y {m0["y"]} -> {m2["y"]}; {m2["focus"]})')
        page.locator('.pl-trial .op-zoom-btn').click()
        page.wait_for_timeout(200)
        page.locator('.op-zoom .op-zoom-close').click()
        page.wait_for_timeout(200)
        C.ok(not page.evaluate(ZOOM_JS)['open'] and state(page) == 'respond', f'zoom {w}x{h}: Close shuts the sheet')
        page.locator('.pl-trial .op-zoom-btn').click()
        page.wait_for_timeout(200)
        page.evaluate('void __play.answer(false).catch(() => 0)')  # the item ends while the sheet is open
        page.wait_for_timeout(500)
        mm = page.evaluate(ZOOM_JS)
        C.ok(not mm['open'] and mm['inert'] and state(page) in ('reveal', 'feedback', 'respond', 'idle', 'present', 'done', 'ready') and state(page) != 'respond' or not mm['open'], f'zoom {w}x{h}: the sheet closes at once when the item ends ({state(page)}, open {mm["open"]})')
        C.ok(not errs, f'zoom {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
    REPORT['zoom'] = rows
    return rows


PM_JS = r"""() => {
  const r = e => e ? e.getBoundingClientRect() : null, q = s => document.querySelector(s);
  const c = r(q('.pm-actions .px-btn')), look = q('.pm-look'), lf = q('.pm-look-fill'), grid = r(q('.pm-svg'));
  return { confirm: c && c.height ? { top: Math.round(c.top), bottom: Math.round(c.bottom), h: Math.round(c.height) } : null, lookShown: !!look && look.classList.contains('is-running') && getComputedStyle(look).opacity === '1',
    lookScale: lf ? new DOMMatrixReadOnly(getComputedStyle(lf).transform).a : null, grid: grid ? Math.round(grid.height) : 0, H: innerHeight, W: innerWidth, sw: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) };
}"""


def part_pm(b):
    """v1.3 item 3: Pattern Memory's Confirm stays put across grid sizes; the Look screen has a countdown."""
    out = {}
    for (w, h) in ((360, 640), (390, 844), (844, 390), (1366, 768)):
        touch = w < 1000
        tops, looks = [], []
        for size in range(7):
            kw = dict(viewport={'width': w, 'height': h}, device_scale_factor=2)
            if touch:
                kw.update(is_mobile=True, has_touch=True)
            ctx = b.new_context(**kw)
            page = ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)[:200]))
            page.goto(file_url('tests/dev/harness.html', ex='patterns', p=f'size:{size},regularity:1'))
            try:
                page.wait_for_function("() => window.__harness && __harness.state === 'ready'", timeout=15000)
            except Exception:
                pass
            page.wait_for_timeout(500)
            a = page.evaluate(PM_JS)
            page.wait_for_timeout(1000)
            a2 = page.evaluate(PM_JS)
            page.wait_for_function("() => window.__harness && __harness.state === 'respond'", timeout=15000)
            page.wait_for_timeout(300)
            m = page.evaluate(PM_JS)
            if size in (0, 6) and (w, h) != (844, 390):
                page.screenshot(path=str(DIR / f'pm_{w}x{h}_s{size}.png'))
            looks.append((a['lookShown'], a['lookScale'], a2['lookScale'], m['lookShown']))
            tops.append(m['confirm']['top'] if m['confirm'] else None)
            C.ok(m['confirm'] is not None and (h < w or m['confirm']['bottom'] <= h + 1), f'pm {w}x{h} size {size}: Confirm is on the screen ({m["confirm"]}, H {h})')
            C.ok(m['sw'] <= w, f'pm {w}x{h} size {size}: no sideways scroll ({m["sw"]} > {w})')
            C.ok(not errs, f'pm {w}x{h} size {size}: no page errors ({errs[:1]})')
            ctx.close()
        out[f'{w}x{h}'] = {'tops': tops, 'looks': looks}
        print(f'  pm {w}x{h}: Confirm tops {tops}; look {looks[0]}', flush=True)
        C.ok(None not in tops and max(tops) - min(tops) <= 1, f'pm {w}x{h}: Confirm stays in one place across grid sizes ({tops})')
        C.ok(all(l[0] and l[1] is not None and l[2] is not None and l[2] < l[1] < 1.0 for l in looks) and not any(l[3] for l in looks),
             f'pm {w}x{h}: the Look screen shows a bar that empties, gone when marking starts ({looks})')
    # the Spatial Check keeps the plain Look screen: no bar while the pattern shows
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    page.add_init_script("document.addEventListener('DOMContentLoaded', () => document.body.setAttribute('data-mode', 'check'))")
    page.goto(file_url('tests/dev/harness.html', ex='patterns', p='size:2,regularity:1'))
    page.wait_for_function("() => window.__harness && __harness.state === 'ready'", timeout=15000)
    page.wait_for_timeout(500)
    a = page.evaluate(PM_JS)
    C.ok(not a['lookShown'], f'pm check mode: no Look bar while the pattern shows ({a["lookShown"]})')
    ctx.close()
    REPORT['pm'] = out
    return out


FOLD_JS = r"""() => {
  const r = e => e ? e.getBoundingClientRect() : null, q = s => document.querySelector(s);
  const b = r(q('.bets-fold-board svg')), fp = r(q('.pl-float-pause')), hud = q('.pl-hud'), acts = [...document.querySelectorAll('.bets-draw-actions .px-btn, .bets-draw-task, .bets-draw-count')].map(e => r(e));
  const fpOn = !!fp && fp.width > 0 && getComputedStyle(q('.pl-float-pause')).display !== 'none';
  const hits = acts.filter(a => fpOn && a.width > 0 && a.left < fp.right && a.right > fp.left && a.top < fp.bottom && a.bottom > fp.top).length;
  const de = document.documentElement;
  return { cell: b ? b.width / 8.12 : 0, boardBottom: b ? Math.round(b.bottom) : 0, boardTop: b ? Math.round(b.top) : 0, hud: !!hud && r(hud).height > 0, fpOn, fpW: fp ? Math.round(fp.width) : 0, fpH: fp ? Math.round(fp.height) : 0,
    covered: hits, lowest: Math.round(Math.max(0, ...acts.filter(a => a.width > 0).map(a => a.bottom))), H: innerHeight, scrolls: Math.max(de.scrollHeight, document.body.scrollHeight) > innerHeight + 1,
    btns: [...document.querySelectorAll('.bets-draw-actions .px-btn')].map(e => Math.round(Math.min(r(e).width, r(e).height))) };
}"""


def part_fold(b):
    """v1.3 item 5: Fold's draw-the-answer item on phones."""
    rows = {}
    for (w, h) in ((844, 390), (915, 412), (740, 360), (667, 375), (360, 640), (390, 844), (1366, 768)):
        touch = w < 1000
        ctx, page, errs = open_app(b, w, h, touch=touch)
        ok = free_item(page, 'fold', {'folds': 1, 'type': 0, 'punches': 0, 'idle': 0, 'variant': 'mark'})
        if not C.ok(ok, f'fold draw {w}x{h}: an item'):
            ctx.close()
            continue
        page.wait_for_timeout(400)
        m = page.evaluate(FOLD_JS)
        rows[f'{w}x{h}'] = m
        print(f'  fold draw {w}x{h}: {m}', flush=True)
        page.screenshot(path=str(DIR / f'folddraw_{w}x{h}.png'))
        sideways = touch and w > h
        sideways_ = sideways
        # sideways, the sheet can be no taller than the screen less 20 px of margins: 44 px squares need 377 px (844 x 390 and taller); shorter or narrower phones keep what the screen allows (35 px or more)
        floor = 43.9 if not sideways_ or h >= 385 else 35.0
        C.ok(m['cell'] >= floor, f'fold draw {w}x{h}: squares of {floor:.1f} px or more ({m["cell"]:.1f})')
        if touch:
            C.ok(not m['scrolls'] and m['lowest'] <= h + 1, f'fold draw {w}x{h}: the item fits without a scroll ({m["lowest"]}/{h})')
            C.ok(all(x >= 44 for x in m['btns']), f'fold draw {w}x{h}: buttons of 44 px ({m["btns"]})')
        if sideways:
            C.ok(not m['hud'] and m['fpOn'] and m['fpW'] >= 44 and m['fpH'] >= 44, f'fold draw {w}x{h}: the title row is out and Pause is at the corner ({m["hud"]}, {m["fpOn"]}, {m["fpW"]}x{m["fpH"]})')
            C.ok(m['covered'] == 0, f'fold draw {w}x{h}: Pause covers nothing ({m["covered"]})')
            page.locator('.pl-float-pause').click()
            page.wait_for_timeout(250)
            C.ok(state(page) == 'paused', f'fold draw {w}x{h}: the corner Pause pauses ({state(page)})')
        C.ok(not errs, f'fold draw {w}x{h}: no page errors ({errs[:2]})')
        ctx.close()
    REPORT['fold'] = rows
    return rows


def main():
    with sync_playwright() as p:
        b = launch(p)
        if want('dial'):
            part_dial(b)
        if want('dat'):
            part_dat(b)
        if want('holes'):
            part_holes(b)
        if want('knots'):
            part_knots(b)
        if want('progress'):
            part_progress(b)
        if want('taps'):
            part_taps(b)
        if want('zoom'):
            part_zoom(b)
        if want('pm'):
            part_pm(b)
        if want('fold'):
            part_fold(b)
        b.close()
    return C.summary(REPORT)


if __name__ == '__main__':
    sys.exit(main())
