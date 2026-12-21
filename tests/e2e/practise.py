"""E2E: the Spatial Check tasks, practisable after a warning (v1.3 part 1, item 2; DECISIONS 1 Dec; PLAN-v1.3;
docs/dev/v1.3/PART1.md, B1), and the level bar's caption with the Path line (item 1).

- The Library: a section "Spatial Check tasks" lists the tasks of config measure.practise in its order, each card
  check-only with no level; Jump to has their group; Word Links and Balance have no card. Its header line counts the
  practised check tasks once there are any.
- A training exercise's card and page: the level bar says "Your level" and "likely range"; on the page one line under
  the Path row gives N in 10 from the gate Path applies to this player (PX.engine.path.gateOf: gateT before the stage
  has answers, the player's own moving gate after).
- A check task's page (Cube Match): check-only; Practise shows the warning before anything starts (what the Check
  measures, that the Check stops counting it, that the other tasks keep counting, that it cannot be undone);
  "Keep it check-only" and Escape store nothing (no mark, no rating, no rows, the page stays); "Practise anyway"
  stores the mark and opens its practice (mode probe): the Watch, Try, Go offer, then items with feedback (the
  verdict, the right answer marked, See solution), rated on the task's own rating and logged under mode probe; the
  summary's Spatial Check panel; the page then says practised and shows its level, and Practise starts at once.
- Other Way Round practised: a wrong answer plays its view's own show-me as the solution (v1.3 part 2: four steps,
  the stem's deciding parts, the pick, the key, the answer; tests/e2e/harness_otherway.py checks the marks), and See
  solution comes after a right one.
- Guards: a task without the mark gives no practice and no tutorial; Word Links never.
- A following check: two baselines and training (made by the engine in the page, before the mark), then a short check
  played on the check screen: Cube Match's items are still given and saved; the trend input leaves it out; the report
  and Progress give it apart; the composite never holds it.
- Phones (390 x 844): the section, a check task's page and the warning: no horizontal scroll, 44 px targets.
Screenshots: tests/e2e/out/practise/. Run: tests/e2e/pwslot.sh python3 tests/e2e/practise.py
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT
from play import boot, go, card, click_card, drive, wait_state, TARGETS_JS

OUT = OUT_ROOT / 'practise'
OUT.mkdir(parents=True, exist_ok=True)
DAY = 86400 * 1000

REC_JS = '''() => { const r = PX.core.store.state; return { practised: JSON.parse(JSON.stringify(r.practised || {})), trials: r.trials.length,
  ex: r.ex.cubematch ? r.ex.cubematch.n : 0, modes: r.idx.mode.slice() }; }'''
ROWS_JS = '''(mode) => { const r = PX.core.store.state, mi = r.idx.mode.indexOf(mode); if (mi < 0) return [];
  return r.trials.filter((t) => t[2] === mi).map((t) => r.idx.ex[t[1]]); }'''
# Two baselines and a counted training session, all before now, made by the engine (no UI): the answers alternate
BASELINES_JS = '''() => {
  const E = PX.engine, A = E.assess, rec = PX.core.store.state, now = Date.now(), DAY = 86400000;
  function run(kind, at) {
    const plan = E.modes.start(rec, 'check', { now: at, kind });
    let t = at, i = 0;
    for (;;) {
      const st = E.modes.next(plan, rec, t);
      if (!st || st.done) break;
      A.freshItem(rec, PX.ex.get(st.exId), st, {}, {});
      t += 8000;
      E.modes.answer(plan, rec, st, { correct: (i++ % 3) !== 0, rt: 4000 }, t);
    }
    return E.modes.finish(plan, rec, t);
  }
  run('B1', now - 4 * DAY);
  run('B2', now - 3.4 * DAY);
  const t0 = now - 2 * DAY;
  rec.sessions.push({ id: 'e2e-train', start: t0, end: t0 + 25 * 60000, mode: 'train', trials: 80, right: 60, practiceMs: 25 * 60000, exs: ['rotate'] });
  PX.core.store.save();
  return rec.assess.map((a) => a.kind);
}'''


def shot(page, name, full=False):
    page.screenshot(path=str(OUT / name), full_page=full)


def to_route(page, route):
    page.evaluate(f'void PX.core.router.go({json.dumps(route)}, {{}}, {{ force: true }})')
    page.wait_for_timeout(200)


def basics(page, C, tag, w):
    sw = page.evaluate('document.documentElement.scrollWidth')
    small = page.evaluate(TARGETS_JS)
    C.ok(sw <= w, f'{tag}: no horizontal scroll ({sw} > {w})')
    C.ok(not small, f'{tag}: targets of 44 px or more {small[:4]}')


def warning(page, ex):
    page.locator('[data-ex-action="practise"]').first.click()
    page.wait_for_selector(f'[data-probe-warning="{ex}"]', timeout=5000)
    return page.locator(f'[data-probe-warning="{ex}"]').inner_text()


def answer_and_read(page, right):
    """Answers the item on screen; → the verdict's kind and text, the marked options, the See solution button's state."""
    wait_state(page, 'respond')
    page.evaluate(f'__play.answer({json.dumps(bool(right))}).catch(() => 0)')
    page.wait_for_function('__play.state === "reveal" || __play.state === "showme"', timeout=10000)
    v = page.locator('.pl-verdict')
    out = {'kind': v.get_attribute('data-kind'), 'text': v.inner_text(), 'marks': page.locator('.pl-grid .is-right, .pl-grid .is-missed').count()}
    page.wait_for_function('__play.state === "reveal"', timeout=20000)  # an automatic walkthrough ends (fast mode)
    out['show'] = page.locator('[data-showme]').is_visible()
    out['played'] = page.evaluate('__play.played.finished')
    return out


def library(page, C):
    tag = 'library'
    to_route(page, 'library')
    page.wait_for_selector('.px-lib-group[data-group="probe"]', timeout=8000)
    can = page.evaluate('PX.engine.config.measure.practise.slice()')
    cards = page.evaluate('[...document.querySelectorAll(".px-lib-group[data-group=probe] .px-probecard")].map((a) => [a.dataset.ex, a.dataset.probe])')
    C.ok(len(can) == 7 and 'wordlinks' not in can and 'balance' not in can, f'{tag}: seven tasks may be practised, not Word Links or Balance ({can})')
    C.ok([c[0] for c in cards] == can and all(c[1] == 'check-only' for c in cards), f'{tag}: the section lists them in the ladder order, check-only ({cards})')
    head = page.locator('.px-lib-group[data-group="probe"] .px-lib-group-head').inner_text()
    C.ok('Spatial Check tasks' in head and 'Check-only by default' in head and 'Word Links' in head, f'{tag}: the section says why they are check-only, and that Word Links stays so')
    C.ok(page.locator('.px-probecard .px-lvl.is-empty').count() == 7, f'{tag}: no level before any practice')
    groups = page.evaluate('[...document.querySelectorAll("#px-lib-jump optgroup")].map((g) => g.label + ":" + g.children.length)')
    C.ok('Spatial Check tasks:7' in groups, f'{tag}: Jump to has their group ({groups})')
    C.ok(page.locator('.px-excard[data-ex="cubematch"], .px-probecard[data-ex="wordlinks"], .px-probecard[data-ex="balance"]').count() == 0,
         f'{tag}: check tasks are not training cards; Word Links and Balance have none')
    meta = page.locator('.px-screen-head .px-screen-meta').first.inner_text()
    n_train = page.evaluate("PX.ex.list('train').length")
    C.ok(meta.startswith(f'{n_train} training exercises') and 'check task' not in meta, f'{tag}: the header line names no check task before any is practised ({meta!r})')
    # v1.3: what is new in this version, one tap away beside Jump to. 1.4 adds no exercise: Rotate's new figures bring its
    # card into view, Elite levels opens Rotate's page with the switch, and no Boards from a file (online cannot run there)
    new_ids = page.evaluate('[...document.querySelectorAll(".px-lib-new [data-lib^=new-]")].map((b) => b.dataset.lib.slice(4))')
    label = page.evaluate('(document.querySelector(".px-lib-new-label") || {}).textContent')
    C.ok(new_ids == ['figures', 'elite'] and label == 'New in ' + '.'.join(page.evaluate('PX.version').split('.')[:2]) + ':', f'{tag}: the new-in row lists what 1.4 adds ({label!r}; {new_ids})')
    page.locator('.px-lib-new [data-lib="new-figures"]').click()
    page.wait_for_timeout(300)
    top = page.evaluate('document.querySelector(\'.px-excard[data-ex="rotate"]\').getBoundingClientRect().top')
    C.ok(-5 <= top <= 400, f'{tag}: a tap on the new figures brings Rotate\'s card into view (top {top:.0f} px)')
    rows = page.evaluate('''[...document.querySelectorAll('.px-excard')].map((c) => [c.dataset.ex, [...c.querySelectorAll('.px-facts > div')].filter((r) => r.querySelector('dt').textContent === 'Elite levels').map((r) => r.querySelector('dd').textContent)]).filter((x) => x[1].length)''')
    C.ok(sorted(x[0] for x in rows) == ['form', 'rotate', 'spin'] and all(x[1] == ['off; switch in Details'] for x in rows), f'{tag}: the three cards with elite levels say so and where the switch is ({rows})')
    shot(page, 'library_tasks.png', full=True)
    page.evaluate('window.scrollTo(0, 0)')
    page.locator('.px-lib-new [data-lib="new-elite"]').click()
    page.wait_for_timeout(300)
    at = page.evaluate('({ r: PX.core.router.current(), sw: !!document.querySelector(".px-elite-page input[role=switch]") })')
    C.ok(at['r']['route'] == 'exercise/rotate' and at['sw'], f'{tag}: Elite levels opens Rotate\'s page with its switch ({at})')
    to_route(page, 'library')


def level_caption(page, C):
    tag = 'level caption'
    page.evaluate('''(() => { const r = PX.core.store.state, t = Date.now();
      r.ex.rotate = { mu: 0.4, sd: 0.55, n: 40, nRight: 31, last: t, seen: {}, best: {}, hist: [] };
      PX.core.store.save(); })()''')
    to_route(page, 'library')
    page.wait_for_selector('.px-excard[data-ex="rotate"] .px-lvl-num', timeout=8000)
    num = page.locator('.px-excard[data-ex="rotate"] .px-lvl-num').inner_text()
    C.ok('Your level' in num and 'likely range' in num, f'{tag}: the Library card names your level and its likely range ({num!r})')
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="level"] .px-lvl-num', timeout=8000)
    num = page.locator('[data-section="level"] .px-lvl-num').inner_text()
    lv = page.evaluate('PX.ui.exinfo.level(PX.core.store.state, PX.ex.get("rotate"), Date.now())')
    C.ok('Your level' in num and f"likely range {lv['lo']}–{lv['hi']}" in num and str(lv['level']) in num, f'{tag}: the page too ({num!r})')
    gate_js = 'PX.engine.path.gateOf(PX.ex.get("rotate"), (PX.core.store.state.path || {}).rotate) * 10'
    g = page.evaluate(gate_js)
    t = page.evaluate('PX.engine.path.gateT(PX.ex.get("rotate")) * 10')
    n = str(round(g)) if abs(g - round(g)) < 0.05 else f'{g:.1f}'
    note = page.locator('[data-path-note]').inner_text() if page.locator('[data-path-note]').count() else ''
    order = page.evaluate('''(() => { const s = document.querySelector('[data-section="level"]'); return [...s.querySelectorAll('dt, [data-path-note]')].map((e) => e.dataset.pathNote !== undefined ? 'note' : e.textContent); })()''')
    C.ok(abs(g - t) < 1e-9 and f'about {n} in 10 right' in note and 'a tenth of' in note and 'run ahead of your level' in note,
         f'{tag}: the Path line, N from the gate (no Path answers yet: the usual gate, {n}) ({note!r})')
    C.ok(order[:3] == ['Path', 'note', 'Answers'], f'{tag}: under the Path row ({order})')
    shot(page, 'rotate_level.png')
    # with answers at a stage, Path applies the player's own gate (gema: each answered item's own guessing rate; Rotate's
    # lies between 8.7, six-option items only, and 9, same-or-mirror only)
    page.evaluate('''(() => { const r = PX.core.store.state, t = Date.now(), D = 86400000; r.path = r.path || {};
      const pass = (k) => ({ at: t - k * D, iv: 0, next: t + 3 * D, held: true, maxHeld: 0, last: null });
      r.path.rotate = { stage: 3, ema: 0.72, items: 12, lastAt: t, gema: 0.89, passed: { 1: pass(2), 2: pass(1) }, watched: {} };
      PX.core.store.save(); })()''')
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-path-note]', timeout=8000)
    g2 = page.evaluate(gate_js)
    n2 = str(round(g2)) if abs(g2 - round(g2)) < 0.05 else f'{g2:.1f}'
    note2 = page.locator('[data-path-note]').inner_text()
    C.ok(abs(g2 - 8.9) < 1e-9 and n2 == '8.9' and f'about {n2} in 10 right' in note2 and n2 != n, f'{tag}: with Path answers, the gate Path applies to this player ({n2}) ({note2!r})')
    page.evaluate('(() => { const r = PX.core.store.state; delete r.ex.rotate; delete r.path.rotate; PX.core.store.save(); })()')


def warn_and_practise(page, C):
    tag = 'warning'
    before = page.evaluate(REC_JS)
    to_route(page, 'exercise/cubematch')
    page.wait_for_selector('[data-note="check-only"]', timeout=8000)
    text = warning(page, 'cubematch')
    page.wait_for_timeout(400)  # the dialog's fade-in, for the screenshot
    shot(page, 'warning.png')
    need = ['measures carry-over on tasks you have not practised', 'stops counting it', 'could just be practice', 'other check tasks keep counting', 'cannot be undone']
    C.ok(all(x in text for x in need) and 'never train' not in text, f'{tag}: the warning names the cost ({[x for x in need if x not in text]} missing)')
    C.ok(page.locator('[data-probe-warning] .px-probe-go').inner_text().strip() == 'Practise anyway' and
         page.locator('[data-probe-warning] .px-probe-keep').inner_text().strip() == 'Keep it check-only', f'{tag}: its two buttons')
    C.ok(page.evaluate('document.activeElement && document.activeElement.classList.contains("px-probe-keep")'), f'{tag}: keeping it check-only has the focus')
    page.locator('[data-probe-warning] .px-probe-keep').click()
    page.wait_for_timeout(300)
    after = page.evaluate(REC_JS)
    C.ok(after == before and page.evaluate('PX.core.router.current().name') == 'exercise', f'{tag}: declined, nothing is stored and the page stays ({after})')
    warning(page, 'cubematch')
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    C.ok(page.evaluate(REC_JS) == before and page.evaluate('PX.ui.modalOpen()') == 0, f'{tag}: closed with Escape, nothing is stored')
    warning(page, 'cubematch')
    page.locator('[data-probe-warning] .px-probe-go').click()
    page.wait_for_timeout(400)
    rec = page.evaluate(REC_JS)
    mark = rec['practised'].get('cubematch') or {}
    ver = page.evaluate('PX.ex.get("cubematch").version')
    C.ok(isinstance(mark.get('at'), (int, float)) and mark.get('v') == ver and list(rec['practised']) == ['cubematch'], f'{tag}: confirmed, the mark is stored ({rec["practised"]})')
    stored = page.evaluate('JSON.parse(localStorage.getItem("parallax.v1") || "{}").practised || null')
    C.ok(isinstance(stored, dict) and 'cubematch' in stored, f'{tag}: and saved ({stored})')
    route = page.evaluate('PX.core.router.current()')
    C.ok(route['name'] == 'play' and route['params'].get('mode') == 'probe' and route['params'].get('exId') == 'cubematch', f'{tag}: its practice opens ({route["params"]})')

    tag = 'practice'
    page.wait_for_selector('[data-card-box="wtg-offer"]', timeout=8000)
    C.ok(page.locator('[data-probe-line]').count() == 1 and 'reports it apart' in page.locator('[data-probe-line]').inner_text(), f'{tag}: its line says what it is')
    click_card(page, 'skip')
    wrong = answer_and_read(page, False)
    shot(page, 'practice_wrong.png')
    C.ok(wrong['kind'] == 'wrong' and 'Incorrect' in wrong['text'] and wrong['marks'] >= 1 and wrong['played'] >= 1, f'{tag}: a wrong answer gets feedback, the right answer marked and its solution ({wrong})')
    page.evaluate('__play.next()')
    right = answer_and_read(page, True)
    C.ok(right['kind'] == 'right' and 'Correct' in right['text'] and right['show'], f'{tag}: a right one too, with See solution ({right})')
    page.evaluate('__play.next()')
    drive(page, '__play.session && __play.session.answered >= 4', limit=200, right=0.7)
    page.evaluate('__play.end()')
    page.wait_for_selector('.pl-summary', timeout=10000)
    rows = page.evaluate(ROWS_JS, 'probe')
    n = page.evaluate('PX.core.store.state.ex.cubematch && PX.core.store.state.ex.cubematch.n')
    C.ok(len(rows) >= 4 and all(r.startswith('cubematch@') for r in rows) and n == len(rows), f'{tag}: rated on its own rating, logged under mode probe ({len(rows)} rows, n {n})')
    C.ok(page.locator('[data-probe-practice]').count() == 1 and 'reports it apart' in page.locator('[data-probe-practice]').inner_text(), f'{tag}: the summary says the Check reports it apart')
    shot(page, 'practice_summary.png', full=True)
    to_route(page, 'exercise/cubematch')
    page.wait_for_selector('[data-note="practised"]', timeout=8000)
    C.ok(page.locator('[data-section="level"] .px-lvl-num').count() == 1, f'{tag}: the page shows its level')
    shot(page, 'cubematch_practised.png', full=True)
    page.locator('[data-ex-action="practise"]').first.click()
    page.wait_for_timeout(300)
    C.ok(page.evaluate('PX.ui.modalOpen()') == 0 and page.evaluate('PX.core.router.current().params.mode') == 'probe', f'{tag}: once practised, Practise starts at once')
    page.evaluate('__play.end && __play.end()')
    page.wait_for_timeout(300)
    # its tutorial again, from the page: it ends on practising the task, never on Train
    to_route(page, 'exercise/cubematch')
    page.wait_for_selector('[data-ex-action="watch"]', timeout=8000)
    page.locator('[data-ex-action="watch"]').click()
    ok = drive(page, '!!document.querySelector(".pl-go-steps, [data-card=\\"session\\"]")', limit=300, right=1)
    go_btn = page.locator('[data-card="session"]')
    C.ok(ok and go_btn.count() == 1 and 'practise Cube Match' in go_btn.inner_text(), f'{tag}: Watch, Try, Go again ends on practising it ({go_btn.inner_text() if go_btn.count() else None})')
    go_btn.click()
    page.wait_for_timeout(300)
    C.ok(page.evaluate('PX.core.router.current().params.mode') == 'probe', f'{tag}: and Go practises it')
    page.evaluate('__play.end && __play.end()')
    page.wait_for_timeout(300)


def otherway(page, C):
    tag = 'other way round'
    page.evaluate('(() => { PX.engine.assess.practise(PX.core.store.state, "otherway", Date.now()); PX.core.store.save(); })()')
    go(page, {'mode': 'probe', 'exId': 'otherway'})
    page.wait_for_selector('[data-card-box="wtg-offer"]', timeout=8000)
    click_card(page, 'skip')
    w = answer_and_read(page, False)
    last = page.evaluate('__play.played.last')
    C.ok(w['kind'] == 'wrong' and w['played'] >= 1 and last and last.get('of') == 4,
         f'{tag}: a wrong answer plays the view\'s own show-me as its solution, four steps ({w}, {last})')
    page.evaluate('__play.next()')
    r = answer_and_read(page, True)
    C.ok(r['kind'] == 'right' and r['show'], f'{tag}: See solution after a right answer ({r})')
    page.evaluate('__play.end()')
    page.wait_for_selector('.pl-summary', timeout=10000)


def guards(page, C):
    tag = 'guards'
    for mode in ('probe', 'watch'):
        go(page, {'mode': mode, 'exId': 'viewmatch'})
        page.wait_for_timeout(300)
        body = page.locator('main').inner_text()
        C.ok('starts from its page in the Library' in body and page.evaluate('__play.state') in ('idle', 'unavailable'), f'{tag}: no {mode} on a task without the mark')
    go(page, {'mode': 'probe', 'exId': 'wordlinks'})
    page.wait_for_timeout(300)
    C.ok('Not available' in page.locator('main').inner_text(), f'{tag}: Word Links is never practised')
    to_route(page, 'exercise/wordlinks')
    C.ok(page.locator('[data-ex-action="practise"]').count() == 0 and 'stays check-only' in page.locator('main').inner_text(), f'{tag}: its page has no Practise')
    # How to play: a task's tutorial is practice, so its sheet offers Watch, Try, Go only once the task is practised
    for ex, offered in (('viewmatch', False), ('cubematch', True), ('wordlinks', False)):
        to_route(page, f'exercise/{ex}')
        page.locator('[data-ex-action="howto"]').first.click()
        page.wait_for_selector('.pl-howto', timeout=5000)
        has = page.locator('.pl-howto .px-modal-actions button', has_text='Watch, Try, Go').count() == 1
        line = page.locator('.pl-howto [data-howto-check]').inner_text() if page.locator('.pl-howto [data-howto-check]').count() else ''
        C.ok(has == offered and line, f'{tag}: {ex}\'s How to play offers Watch, Try, Go: {has} ({line!r})')
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
    C.ok(page.evaluate('Object.keys(PX.core.store.state.practised)') == ['cubematch', 'otherway'], f'{tag}: nothing else marked')
    # the Library's header line counts the practised check tasks (fresh-player run: it said only "none started yet")
    to_route(page, 'library')
    page.wait_for_selector('.px-lib-group[data-group="probe"]', timeout=8000)
    meta = page.locator('.px-screen-head .px-screen-meta').first.inner_text()
    n_train = page.evaluate("PX.ex.list('train').length")
    C.ok(meta.startswith(f'{n_train} training exercises') and meta.endswith(' · 2 check tasks practised'), f'library: the header line counts the practised check tasks ({meta!r})')


def following_check(page, C):
    tag = 'check'
    kinds = page.evaluate(BASELINES_JS)
    C.ok(kinds == ['B1', 'B2'], f'{tag}: two baselines made by the engine ({kinds})')
    page.evaluate('PX.ui.hooks.mute(false)')  # play.boot mutes the builders' hooks; Progress's panel is one
    go(page, {'mode': 'check', 'kind': 'block'})
    page.wait_for_selector('[data-card-box="check-intro"]', timeout=8000)
    ok = drive(page, '!!document.querySelector(".pl-summary")', cards={'expect': 'skip', 'overlap': 'skip'}, limit=900, right=0.65)
    C.ok(ok, f'{tag}: a short check runs to its end on the check screen')
    last = page.evaluate('(() => { const a = PX.core.store.state.assess; const e = a[a.length - 1]; return { kind: e.kind, ids: Object.keys(e.results), n: (e.items.cubematch || []).length }; })()')
    C.ok(last['kind'] == 'block' and 'cubematch' in last['ids'] and last['n'] >= 1, f'{tag}: the Check still gives the practised task\'s items and saves them ({last})')
    rep = page.evaluate('''(() => { const E = PX.engine, r = PX.core.store.state, rep = E.assess.report(r, Date.now()), inp = E.assess.trendInput(r);
      return { status: rep.status, apart: rep.practised.map((x) => [x.id, x.readings, x.since]), comp: rep.composite ? rep.composite.probes : null,
        fitted: [...new Set(inp.occasions.flatMap((o) => o.blocks.map((b) => b.probe.split('@')[0])))] }; })()''')
    apart = {a[0]: a for a in rep['apart']}
    C.ok('cubematch' not in rep['fitted'] and 'otherway' not in rep['fitted'] and 'viewmatch' in rep['fitted'], f'{tag}: the trend leaves practised tasks out ({rep["fitted"]})')
    C.ok('cubematch' in apart and apart['cubematch'][1] == 3 and apart['cubematch'][2] == 1, f'{tag}: the report gives Cube Match apart: 3 readings, 1 since the mark ({rep["apart"]})')
    C.ok(rep['comp'] is None or 'cubematch' not in rep['comp'], f'{tag}: the combined result never holds it ({rep["status"]}, {rep["comp"]})')
    to_route(page, 'progress')
    page.wait_for_selector('.px-ms-progress', state='attached', timeout=8000)
    jump = page.locator('[data-jump="check"]')
    if not page.locator('.px-ms-progress').is_visible() and jump.count():
        jump.first.click()
        page.wait_for_timeout(200)
    C.ok(page.locator('.px-ms-progress [data-apart="cubematch"]').count() == 1 and page.locator('.px-ms-progress [data-apart="otherway"]').count() == 1,
         f'{tag}: Progress reports the practised tasks apart')
    empty = page.locator('.px-ms-progress [data-rung-empty="near"]')
    C.ok(empty.count() == 1 and 'Other Way Round' in empty.inner_text(), f'{tag}: the near rung says it has no untrained task')
    shot(page, 'progress_apart.png', full=True)
    page.evaluate('PX.ui.hooks.mute(true)')


def phone(b, C):
    tag = 'phone'
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    to_route(page, 'library')
    page.wait_for_selector('.px-lib-group[data-group="probe"]', timeout=8000)
    basics(page, C, f'{tag} library', 390)
    to_route(page, 'exercise/patterns')
    page.wait_for_selector('[data-note="check-only"]', timeout=8000)
    basics(page, C, f'{tag} page', 390)
    shot(page, 'phone_patterns.png', full=True)
    warning(page, 'patterns')
    small = page.evaluate(TARGETS_JS)
    C.ok(not small, f'{tag} warning: targets of 44 px or more {small[:4]}')
    page.wait_for_timeout(400)
    shot(page, 'phone_warning.png')
    page.keyboard.press('Escape')
    errs = [e for e in con.errors() if 'favicon' not in e]
    C.ok(not errs, f'{tag}: no console errors {errs[:3]}')
    ctx.close()


def main():
    C = Checks('practise')
    with sync_playwright() as p:
        b = launch(p)
        ctx = b.new_context(viewport={'width': 1366, 'height': 900})
        page = ctx.new_page()
        con = Console(page)
        boot(page)
        library(page, C)
        level_caption(page, C)
        warn_and_practise(page, C)
        otherway(page, C)
        guards(page, C)
        following_check(page, C)
        errs = [e for e in con.errors() if 'favicon' not in e]
        C.ok(not errs, f'desktop: no console errors {errs[:3]}')
        ctx.close()
        phone(b, C)
        b.close()
    sys.exit(C.summary())


if __name__ == '__main__':
    main()
