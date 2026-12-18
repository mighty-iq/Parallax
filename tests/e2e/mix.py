"""E2E: "Your Train mix" (v1.3; docs/dev/v1.3/MIX.md; js/ui/trainmix.js, js/engine/trainmix.js).

At 390 x 844 (touch) and 1366 x 768:
- Settings: the section "Your Train mix" sits after the Spatial Check's and before DAT-style formats (Measurement week
  keeps its place right after Training), says how many exercises are on, and opens its list on
  "Choose exercises"; the groups are Progress's (each exercise under its main ability, Gv first, then the others),
  then the DAT-style formats; each group says "N of M on", groups of two or more have All on and All off, and every
  switch carries the exercise's Library card line.
- All off and All on on a group change the record, the counts and the events table.
- The guard: switched off down to three, the last three are disabled and say "Locked", one line under the summary
  says why (Free play, Path), the change that locks them and a tap on a locked switch say it again (a toast), and an
  All off that would leave fewer is marked disabled; a DAT-style format switched on turns the DAT-style focus on
  (the switch in "DAT-style formats" follows) and frees the guard.
- A Train session deals only the exercises that are on.
- The exercise page: "In your Train mix" in the Practise panel; off, the page's tags say "not in your Train mix";
  the board's switch on Orient's page (it names the bet trial) and the ring's on Knots', both logged.
- No console errors; screenshots looked at.
At 360 x 640: Settings with the list open does not scroll sideways, and every control in the section is at least
44 px. Screenshots: tests/e2e/out/mix/. Run: tests/e2e/pwslot.sh python3 tests/e2e/mix.py
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
from common import launch, Console, Checks, OUT as OUT_ROOT
from play import boot, go, drive

OUT = OUT_ROOT / 'mix'
OUT.mkdir(parents=True, exist_ok=True)
SEC = '[data-section="trainmix"]'
SMALL_JS = '''(sel) => {
  const out = [], root = document.querySelector(sel);
  for (const el of root.querySelectorAll('button, .px-switch')) {
    if (el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.width < 43.5 || r.height < 43.5) out.push(`${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.width)}x${Math.round(r.height)} "${(el.textContent || '').trim().slice(0, 24)}"`);
  }
  return out;
}'''


def to_route(page, route):
    page.evaluate(f'void PX.core.router.go({json.dumps(route)}, {{}}, {{ force: true }})')
    page.wait_for_timeout(250)


def settings(page, open_list=True):
    to_route(page, 'settings')
    page.wait_for_selector(SEC, timeout=8000)
    if open_list and page.locator(f'{SEC} .px-mix-list').get_attribute('hidden') is not None:
        page.locator(f'{SEC} [data-mix="open"]').click()
        page.wait_for_timeout(100)


def group_count(page, gid):
    return page.locator(f'{SEC} [data-mix-group="{gid}"] [data-mix="count"]').inner_text().strip()


def mix_state(page):
    return page.evaluate('''(() => { const r = PX.core.store.state, X = PX.engine.trainmix;
      return { mix: r.settings.trainMix, focus: r.settings.patFocus === true, on: X.onIds(r), n: X.count(r),
        events: PX.engine.events.list(r, { kind: 'mix' }).map((e) => e.data) }; })()''')


def click_switch(page, sel):
    page.locator(f'{sel} .px-switch').first.click()
    page.wait_for_timeout(120)


def run(b, C, w, hgt, touch):
    tag = f'mix {w}x{hgt}'
    ctx = b.new_context(viewport={'width': w, 'height': hgt}, device_scale_factor=2, has_touch=touch, is_mobile=touch)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    page.evaluate('PX.ui.hooks.mute(false)')  # Settings' sections from every module, as players see them
    settings(page, open_list=False)
    sec = page.locator(SEC)
    order = page.evaluate('''Array.from(document.querySelectorAll('.px-settings > [data-section]')).map((e) => e.getAttribute('data-section'))''')
    C.ok(order.index('trainmix') == order.index('measureoffers') + 1 and order.index('patfocus') == order.index('trainmix') + 1 and order.index('measureweek') == order.index('training') + 1,
         f'{tag}: the section sits between the Spatial Check and DAT-style formats; Measurement week still follows Training ({order[:7]})')
    C.ok('18 of 24 exercises on.' in sec.inner_text() and 'DAT-style formats are opt-in' in sec.inner_text(), f'{tag}: a new player\'s summary: 18 of 24 on, the DAT-style formats opt-in')
    C.ok(page.locator(f'{SEC} .px-mix-list').get_attribute('hidden') is not None, f'{tag}: the list waits behind "Choose exercises"')
    sec.screenshot(path=str(OUT / f'closed_{w}.png'))
    page.locator(f'{SEC} [data-mix="open"]').click()
    page.wait_for_timeout(100)
    C.ok(page.locator(f'{SEC} [data-mix="open"]').get_attribute('aria-expanded') == 'true' and page.locator(f'{SEC} .px-mix-list').is_visible(), f'{tag}: the list opens')

    # groups: Progress's, from the code
    want = page.evaluate('''(() => {
      const A = PX.ui.progress.ABILITY, NG = PX.ui.progress.NOT_GV, keys = Object.keys(A), seen = [];
      PX.ex.list('train').filter((d) => !d.pat).forEach((d) => { if (!seen.includes(d.abilities[0])) seen.push(d.abilities[0]); });
      const rank = (a) => (NG[a] ? 100 : 0) + keys.indexOf(a);
      return seen.sort((a, b) => rank(a) - rank(b)).concat(['pat']).map((a) => [a, a === 'pat' ? 'DAT-style formats' : A[a]]);
    })()''')
    got = page.evaluate(f'''Array.from(document.querySelectorAll('{SEC} [data-mix-group]')).map((g) => [g.getAttribute('data-mix-group'), g.querySelector('.px-mix-group-name').firstChild.textContent])''')
    C.ok(got == want, f'{tag}: the groups and their names are Progress\'s, Gv first ({[g[0] for g in got]})')
    C.ok(group_count(page, 'Vz') == '6 of 6 on' and group_count(page, 'pat') == '0 of 6 on' and group_count(page, 'NAV') == '3 of 3 on', f'{tag}: counts (Vz {group_count(page, "Vz")}, NAV {group_count(page, "NAV")}, DAT-style {group_count(page, "pat")})')
    lines = page.evaluate(f'''Array.from(document.querySelectorAll('{SEC} [data-mix-ex]')).map((r) => [r.getAttribute('data-mix-ex'), r.querySelector('.px-field-hint').textContent, PX.ui.exinfo.entry(r.getAttribute('data-mix-ex')).blurb])''')
    C.ok(len(lines) == 24 and all(x[1] and x[1] == x[2] for x in lines), f'{tag}: 24 switches, each with its Library card line')
    alls = page.evaluate(f'''Array.from(document.querySelectorAll('{SEC} [data-mix-group]')).map((g) => [g.getAttribute('data-mix-group'), g.querySelectorAll('[data-mix-ex]').length, g.querySelectorAll('[data-mix-all]').length])''')
    C.ok(all((n > 1) == (k == 2) for _, n, k in alls), f'{tag}: All on and All off in every group of two or more, none in a group of one')
    C.ok(page.locator(f'{SEC} [data-mix-form="orient:scene"]').count() == 1 and page.locator(f'{SEC} [data-mix-form="knots:ring"]').count() == 1, f'{tag}: the board and the ring sit in the list')
    C.ok('bet trial' in page.locator(f'{SEC} [data-mix-form="orient:scene"]').inner_text(), f'{tag}: the board\'s switch says that it is a bet trial')
    sec.screenshot(path=str(OUT / f'open_{w}.png'))

    # All off, All on
    page.locator(f'{SEC} [data-mix-group="Vz"] [data-mix-all="off"]').click()
    page.wait_for_timeout(120)
    st = mix_state(page)
    vz = ['rotate', 'fold', 'nets', 'slice', 'views', 'knots']
    C.ok(group_count(page, 'Vz') == '0 of 6 on' and sorted(st['mix']['off']) == sorted(vz) and st['n'] == 12, f'{tag}: All off on Visualization: 0 of 6, stored, 12 on ({st["mix"]})')
    C.ok(st['events'] and sorted(st['events'][-1]['off']) == sorted(vz) and st['events'][-1]['src'] == 'settings', f'{tag}: one mix event names the six ({st["events"][-1:]})')
    C.ok('12 of 24 exercises on' in page.locator(f'{SEC} [data-mix="summary"]').inner_text(), f'{tag}: the summary follows')
    page.locator(f'{SEC} [data-mix-group="Vz"] [data-mix-all="on"]').click()
    page.wait_for_timeout(120)
    st = mix_state(page)
    C.ok(group_count(page, 'Vz') == '6 of 6 on' and st['mix'] is None and st['n'] == 18, f'{tag}: All on: back to no setting')

    # the guard: down to three
    page.locator(f'{SEC} [data-mix-group="Vz"] [data-mix-all="off"]').click()
    page.locator(f'{SEC} [data-mix-group="NAV"] [data-mix-all="off"]').click()
    for ex in ['track', 'orient', 'span', 'routes', 'centralpoint', 'penmind']:
        click_switch(page, f'{SEC} [data-mix-ex="{ex}"]')
    st = mix_state(page)
    C.ok(sorted(st['on']) == ['glimpse', 'hidden', 'spin'], f'{tag}: three left on ({st["on"]})')
    toast = page.locator('.px-toast').last
    C.ok(toast.count() == 1 and 'At least three' in toast.inner_text(), f'{tag}: the change that locks them says why (a toast)')
    locked = page.evaluate(f'''Array.from(document.querySelectorAll('{SEC} [data-mix-ex] input')).filter((i) => i.disabled).map((i) => [i.closest('[data-mix-ex]').getAttribute('data-mix-ex'), i.closest('.px-switch').querySelector('.px-switch-state').textContent])''')
    C.ok(sorted(locked) == [['glimpse', 'Locked'], ['hidden', 'Locked'], ['spin', 'Locked']], f'{tag}: the last three switches are disabled and say Locked ({locked})')
    guards = page.evaluate(f'''Array.from(document.querySelectorAll('{SEC} .px-mix-guard')).filter((g) => !g.hidden).map((g) => g.textContent)''')
    C.ok(len(guards) == 1 and 'At least three' in guards[0] and 'Free play' in guards[0] and 'Path' in guards[0] and page.locator(f'{SEC} .px-mix-head .px-mix-guard').is_visible(),
         f'{tag}: one guard line, under the summary, points to Free play and Path ({len(guards)})')
    desc = page.evaluate(f'''(() => {{ const i = document.querySelector('{SEC} [data-mix-ex="spin"] input'); return (i.getAttribute('aria-describedby') || '').split(' ').map((id) => (document.getElementById(id) || {{}}).textContent || ''); }})()''')
    C.ok(any('At least three' in d for d in desc), f'{tag}: a locked switch is described by the guard line')
    page.evaluate("document.querySelectorAll('.px-toast').forEach((t) => t.remove())")
    # centred first: a forced click lands at the element's centre, which the sticky header may cover
    page.locator(f'{SEC} [data-mix-ex="spin"]').evaluate('(el) => el.scrollIntoView({ block: "center" })')
    page.locator(f'{SEC} [data-mix-ex="spin"] .px-switch').click(force=True)
    page.wait_for_timeout(150)
    C.ok(mix_state(page)['n'] == 3 and page.locator('.px-toast').count() >= 1 and 'At least three' in page.locator('.px-toast').last.inner_text(), f'{tag}: tapping a locked switch changes nothing and says why')
    page.locator(f'{SEC} [data-mix-group="SR"]').scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / f'guard_{w}.png'))
    page.locator(f'{SEC} .px-mix-head').scroll_into_view_if_needed()
    page.locator(f'{SEC} .px-mix-head').screenshot(path=str(OUT / f'guard_head_{w}.png'))
    # an All off that would leave fewer: three of Visualization on and nothing else
    page.evaluate('''(() => { const r = PX.core.store.state; PX.engine.trainmix.set(r, ['rotate', 'fold', 'nets'], true, Date.now(), 'test');
      PX.engine.trainmix.set(r, ['spin', 'glimpse', 'hidden'], false, Date.now(), 'test'); PX.core.store.save(); })()''')
    settings(page)
    vz_off = page.locator(f'{SEC} [data-mix-group="Vz"] [data-mix-all="off"]')
    vz_off.evaluate('(el) => el.scrollIntoView({ block: "center" })')
    C.ok(vz_off.get_attribute('aria-disabled') == 'true' and page.locator(f'{SEC} .px-mix-head .px-mix-guard').is_visible(),
         f'{tag}: an All off that would leave fewer than three is marked disabled, with the line')
    vz_off.click(force=True)  # aria-disabled: Playwright waits for "enabled"; a tap still lands
    page.wait_for_timeout(150)
    C.ok(mix_state(page)['n'] == 3 and 'At least three' in page.locator('.px-toast').last.inner_text(), f'{tag}: its tap changes nothing and says why')
    page.evaluate('''(() => { const r = PX.core.store.state; PX.engine.trainmix.set(r, ['spin', 'glimpse', 'hidden'], true, Date.now(), 'test');
      PX.engine.trainmix.set(r, ['rotate', 'fold', 'nets'], false, Date.now(), 'test'); PX.core.store.save(); })()''')
    settings(page)

    # a DAT-style format on: the focus on, the guard free
    page.locator(f'{SEC} [data-mix-ex="form"]').scroll_into_view_if_needed()
    click_switch(page, f'{SEC} [data-mix-ex="form"]')
    st = mix_state(page)
    C.ok(st['focus'] and sorted(st['on']) == ['form', 'glimpse', 'hidden', 'spin'] and group_count(page, 'pat') == '1 of 6 on', f'{tag}: Form on turns the focus on, and only Form of the six ({st["on"]})')
    C.ok(page.locator('[data-section="patfocus"] [data-setting="patFocus"] input').is_checked(), f'{tag}: the DAT-style focus switch in Settings follows')
    C.ok(page.evaluate(f'''Array.from(document.querySelectorAll('{SEC} [data-mix-ex] input')).filter((i) => i.disabled).length''') == 0, f'{tag}: four on: no switch is locked')
    hyg = page.evaluate('PX.core.store.state.hygiene.focus.map((e) => e[1])')
    C.ok(hyg[-1:] == [1], f'{tag}: the focus keeps its history entry ({hyg})')
    # the focus switch below turns the formats off: the list follows, and a mix event says which
    page.locator('[data-section="patfocus"] [data-setting="patFocus"] .px-switch').click()
    page.wait_for_timeout(150)
    st = mix_state(page)
    C.ok(not st['focus'] and group_count(page, 'pat') == '0 of 6 on' and st['events'][-1] == {'off': ['form'], 'on': [], 'n': 3, 'src': 'focus'}, f'{tag}: the focus switched off below: the list follows, one event ({st["events"][-1:]})')
    page.locator('[data-section="patfocus"] [data-setting="patFocus"] .px-switch').click()
    page.wait_for_timeout(150)
    st = mix_state(page)
    C.ok(st['focus'] and group_count(page, 'pat') == '1 of 6 on' and 'form' in st['on'], f'{tag}: switched on again: Form is back, alone')

    # a Train session deals only what is on (the players' cards muted: this checks the choice, not the cards)
    page.evaluate('PX.ui.hooks.mute(true); PX.ui.play.config.budgetMs = 20000')
    on = set(mix_state(page)['on'])
    go(page, {'mode': 'train'})
    drive(page, '!!document.querySelector(".pl-summary")', cards={'wtg-offer': 'skip'}, limit=400, right=0.8)
    played = page.evaluate('''(() => { const r = PX.core.store.state, mi = r.idx.mode.indexOf('train');
      return r.trials.filter((t) => t[2] === mi).map((t) => r.idx.ex[t[1]].split('@')[0]); })()''')
    C.ok(len(played) >= 3 and set(played) <= on, f'{tag}: a Train session of {len(played)} items deals only {sorted(set(played))} (on: {sorted(on)})')
    page.evaluate('PX.ui.hooks.mute(false)')

    # the exercise page
    to_route(page, 'exercise/rotate')
    page.wait_for_selector('[data-section="practise"] [data-mix-page="rotate"]', timeout=8000)
    blk = page.locator('[data-section="practise"] [data-mix="page"]')
    own = blk.locator('[data-mix-page="rotate"]')  # 1.4: the block also holds Rotate's figure kinds' switches
    C.ok(not own.locator('input').is_checked() and 'not in your Train mix' in page.locator('.px-ex-tags').inner_text(), f'{tag}: Rotate\'s page: the switch off, the tag says so')
    blk.screenshot(path=str(OUT / f'page_off_{w}.png'))
    own.locator('.px-switch').click()
    page.wait_for_timeout(250)
    st = mix_state(page)
    C.ok('rotate' in st['on'] and 'not in your Train mix' not in page.locator('.px-ex-tags').inner_text() and page.locator('[data-mix-page="rotate"] input').is_checked(), f'{tag}: switched on from the page: stored, the tag gone')
    C.ok(st['events'][-1] == {'off': [], 'on': ['rotate'], 'n': 5, 'src': 'library'}, f'{tag}: the page\'s switch is logged ({st["events"][-1:]})')
    C.ok(page.evaluate('document.activeElement && document.activeElement.closest("[data-mix-page]") !== null'), f'{tag}: the focus stays on the switch after the page redraws')
    # the guard on a page: three on, the page of one of them
    page.evaluate('''(() => { const r = PX.core.store.state; PX.engine.trainmix.set(r, ['rotate', 'form'], false, Date.now(), 'test'); PX.core.store.save(); })()''')
    to_route(page, 'exercise/spin')
    page.wait_for_selector('[data-mix-page="spin"]', timeout=8000)
    g = page.locator('[data-section="practise"] .px-mix-guard')
    C.ok(page.locator('[data-mix-page="spin"] input').is_disabled() and g.is_visible() and 'To train Spin alone' in g.inner_text(), f'{tag}: three on: Spin\'s page switch is disabled, its line points above to Free play and Path')
    page.locator('[data-section="practise"]').screenshot(path=str(OUT / f'page_guard_{w}.png'))
    page.evaluate('''(() => { const r = PX.core.store.state; PX.engine.trainmix.set(r, ['orient', 'knots', 'rotate'], true, Date.now(), 'test'); PX.core.store.save(); })()''')
    # the board and the ring
    to_route(page, 'exercise/orient')
    page.wait_for_selector('[data-section="practise"] [data-mix-form="orient:scene"]', timeout=8000)
    board = page.locator('[data-section="practise"] [data-mix-form="orient:scene"]')
    C.ok(board.locator('input').is_checked() and 'bet trial' in board.inner_text(), f'{tag}: Orient\'s page has the board\'s switch, on, naming the bet trial')
    board.locator('.px-switch').click()
    page.wait_for_timeout(150)
    st = mix_state(page)
    C.ok(st['mix'] and 'orient:scene' in st['mix']['forms'] and st['events'][-1]['off'] == ['orient:scene'] and not board.locator('input').is_checked(), f'{tag}: the board switched off: stored and logged')
    page.locator('[data-section="practise"]').screenshot(path=str(OUT / f'page_orient_{w}.png'))
    to_route(page, 'exercise/knots')
    page.wait_for_selector('[data-section="practise"] [data-mix-form="knots:ring"]', timeout=8000)
    page.locator('[data-section="practise"] [data-mix-form="knots:ring"] .px-switch').click()
    page.wait_for_timeout(150)
    st = mix_state(page)
    C.ok('knots:ring' in st['mix']['forms'] and st['events'][-1]['off'] == ['knots:ring'], f'{tag}: the ring switched off on Knots\' page: stored and logged')
    settings(page)
    C.ok(not page.locator(f'{SEC} [data-mix-form="orient:scene"] input').is_checked() and not page.locator(f'{SEC} [data-mix-form="knots:ring"] input').is_checked(), f'{tag}: Settings shows both forms off')
    click_switch(page, f'{SEC} [data-mix-form="knots:ring"]')
    C.ok('knots:ring' not in (mix_state(page)['mix'] or {}).get('forms', []), f'{tag}: and turns the ring back on')
    # the Library list: the tag on a card
    page.evaluate('''(() => { const r = PX.core.store.state; PX.engine.trainmix.set(r, ['views'], false, Date.now(), 'test'); PX.core.store.save(); })()''')
    to_route(page, 'library')
    page.wait_for_selector('.px-excard[data-ex="views"]', timeout=8000)
    C.ok('not in your Train mix' in page.locator('.px-excard[data-ex="views"] .px-excard-tags').inner_text() and 'not in your Train mix' not in page.locator('.px-excard[data-ex="spin"] .px-excard-tags').inner_text(), f'{tag}: the Library card of a switched-off exercise says so, the others do not')
    C.ok(page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), f'{tag}: no horizontal scroll')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:2]}')
    ctx.close()


def small(b, C):
    tag = 'mix 360x640'
    ctx = b.new_context(viewport={'width': 360, 'height': 640}, device_scale_factor=2, has_touch=True, is_mobile=True)
    page = ctx.new_page()
    con = Console(page)
    boot(page)
    page.evaluate('PX.ui.hooks.mute(false)')
    settings(page)
    page.evaluate('''(() => { const r = PX.core.store.state; PX.engine.trainmix.set(r, ['rotate', 'fold', 'nets', 'slice', 'views', 'knots', 'homing', 'reckon', 'steer', 'track', 'orient', 'span', 'routes', 'centralpoint', 'penmind'], false, Date.now(), 'test'); PX.core.store.save(); })()''')
    settings(page)
    C.ok(page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), f'{tag}: Settings with the list open does not scroll sideways')
    bad = page.evaluate(SMALL_JS, SEC)
    C.ok(not bad, f'{tag}: every control in the section is at least 44 px ({bad[:3]})')
    page.locator(SEC).screenshot(path=str(OUT / 'open_360.png'))
    to_route(page, 'exercise/orient')
    page.wait_for_selector('[data-mix-page="orient"]', timeout=8000)
    C.ok(page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1') and not page.evaluate(SMALL_JS, '[data-mix="page"]'), f'{tag}: the page block fits, its controls are 44 px')
    C.ok(not con.errors(), f'{tag}: no console errors {con.errors()[:2]}')
    ctx.close()


def main():
    C = Checks('mix')
    with sync_playwright() as p:
        b = launch(p)
        run(b, C, 390, 844, True)
        run(b, C, 1366, 768, False)
        small(b, C)
        b.close()
    sys.exit(C.summary())


if __name__ == '__main__':
    main()
