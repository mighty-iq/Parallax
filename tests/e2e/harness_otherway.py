"""E2E: the show-me of Other Way Round (PR-6) for check-task practice (v1.3 part 2, P2-C item 2; PLAN-v1.3, 4 Dec), and
the shared probe show-me check that tests/e2e/harness_motiongraphs.py reuses (run_showme).
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_otherway.py   (two browser slots per machine)

For every kind (strand) at 360 x 640 (touch, light) and 1366 x 768 (dark), level 0, two seeds:
1. a wrong pick by a tap or a click scores wrong;
2. the show-me, step by step (a recording runner): it opens on the question's deciding parts (marks on the stem),
   then names why the pick fails with the pick in focus, then marks the answer's deciding parts with the answer in
   focus (where am I: lines from the answer's spot to every landmark the circle shows, and the way it faces), and
   ends on "So the answer is ..."; no step names another option than its focus;
3. the show-me through the harness runner (fast) runs to the end and leaves no mark;
4. no horizontal scroll, no console errors.
The Spatial Check never runs it: the player plays a show-me only where feedback is on (js/ui/play.js showFn).
Screenshots: tests/e2e/out/<id>/<id>_showme_<kind>_<viewport>.png (the answer's step, marks on). """
import sys

from playwright.sync_api import sync_playwright

from common import OUT, Checks, Console, file_url, launch

READY = "() => window.__harness && __harness.state === 'respond'"
STATE = "(s) => window.__harness && __harness.state === s"
PHONE = {'device_scale_factor': 2, 'is_mobile': True, 'has_touch': True}

# a recording runner: each step's enter, then what it shows: its caption, the focused option, the marks
RECORD = """async ([resp, markSel, extraSel]) => {
  const v = PX.ex.view(__harness.item.ex), out = [];
  const focus = () => { const c = Array.from(document.querySelectorAll('.hx-grid .px-choice')); return c.findIndex((e) => e.classList.contains('ex-focus')); };
  await v.showMe(__harness.item, resp, { play: (steps) => { steps.forEach((s) => {
    if (s.enter) s.enter(); if (s.update) s.update(1);
    out.push({ cap: s.caption || '', focus: focus(), marks: document.querySelectorAll(markSel).length, extra: extraSel ? document.querySelectorAll(extraSel).length : 0 });
    if (s.exit) s.exit(); }); return Promise.resolve(); } });
  return out; }"""
# plays the steps up to the answer's (the last but one) and stays there, for a picture with the marks on
HOLD = """([resp]) => { const v = PX.ex.view(__harness.item.ex);
  v.showMe(__harness.item, resp, { play: (steps) => { steps.slice(0, -1).forEach((s) => { if (s.enter) s.enter(); if (s.update) s.update(1); }); return new Promise(() => {}); } });
  return true; }"""


def run_showme(C, b, ex, kinds, mark_sel, extra=None, seeds=(3, 8)):
    """kinds: [(variant, extra_check(steps, item) -> (ok, msg) or None)]; mark_sel: the CSS selector of the show-me's marks."""
    folder = OUT / ex
    folder.mkdir(parents=True, exist_ok=True)
    for (name, vp, touch, theme) in [('360x640', {'width': 360, 'height': 640}, True, 'light'), ('1366x768', {'width': 1366, 'height': 768}, False, 'dark')]:
        ctx = b.new_context(viewport=vp, **(PHONE if touch else {}))
        page = ctx.new_page()
        con = Console(page)
        for kind, check in kinds:
            for seed in seeds:
                tag = f'{ex} {kind} {name} seed {seed}'
                page.goto(file_url('tests/dev/harness.html', ex=ex, seed=seed, p='level:0', v=kind, fast=1, theme=theme))
                page.wait_for_function(READY, timeout=20000)
                item = page.evaluate('() => __harness.item')
                key = item['key']
                wrong = (key + 1) % 4
                cell = page.locator('.hx-grid .px-choice').nth(wrong)
                if touch:
                    cell.tap()
                else:
                    cell.click()
                page.wait_for_function(STATE, arg='reveal', timeout=10000)
                C.ok(page.evaluate('() => __harness.last.result.correct') is False, f'{tag}: a wrong pick scores wrong')
                st = page.evaluate(RECORD, [wrong, mark_sel, extra])
                caps = [s['cap'] for s in st]
                pick = [s for s in st if s['cap'].startswith('Your pick')]
                keys = [s for s in st if s['focus'] == key]
                C.ok(len(st) == 4 and st[0]['marks'] > 0 and st[0]['focus'] == -1 and len(st[0]['cap']) > 20, f'{tag}: four steps, opening on the question\'s marks ({[c[:40] for c in caps]}; marks {st[0]["marks"]})')
                C.ok(len(pick) == 1 and pick[0]['focus'] == wrong, f'{tag}: one step says why the pick fails, the pick in focus ({pick and pick[0]["cap"][:90]!r})')
                C.ok(len(keys) == 2 and keys[0]['marks'] > 0 and caps[-1].startswith('So the answer is'), f'{tag}: then the answer\'s marks, the answer in focus, and "So the answer is" ({caps[-1]!r}; marks {keys and keys[0]["marks"]})')
                if check:
                    ok, msg = check(st, item)
                    C.ok(ok, f'{tag}: {msg}')
                # the harness runner (fast): runs to the end and leaves no mark
                before = page.evaluate('() => __harness.played.finished')
                page.evaluate('() => __harness.showMe()')
                page.wait_for_function('(n) => __harness.played.finished > n', arg=before, timeout=20000)
                left = page.evaluate(f"() => document.querySelectorAll({mark_sel!r}).length + {('document.querySelectorAll(' + repr(extra) + ').length') if extra else '0'} + (document.querySelectorAll('.ex-focus').length ? 100 : 0)")
                C.ok(left == 0, f'{tag}: the show-me runs to the end and leaves no mark ({left})')
                if seed == seeds[0]:
                    page.evaluate(HOLD, [wrong])
                    page.wait_for_timeout(80)
                    page.screenshot(path=str(folder / f'{ex}_showme_{kind}_{name}.png'))
                sw = page.evaluate('document.documentElement.scrollWidth')
                C.ok(sw <= vp['width'], f'{tag}: no horizontal scroll ({sw})')
        errs = con.errors()
        C.ok(not errs, f'{ex} {name}: no console errors ({errs[:3]})')
        ctx.close()


def whereami_rays(st, item):
    k = [s for s in st if s['focus'] == item['key']][0]
    return k['extra'] == len(item['shown']) + 1, f"where am I: the answer's step draws a line to each of the {len(item['shown'])} landmarks and the way it faces ({k['extra']} lines)"


KINDS = [('turn', None), ('foldback', None), ('cutback', lambda st, it: (any('cube widths' in s['cap'] for s in st), 'cut back: the answer\'s step gives the sides in cube widths')),
         ('netback', None), ('viewfrom', lambda st, it: (any(' high' in s['cap'] for s in st), 'view from: the column heights are said')), ('whereami', whereami_rays)]

if __name__ == '__main__':
    C = Checks('harness_otherway')
    with sync_playwright() as p:
        b = launch(p)
        run_showme(C, b, 'otherway', KINDS, '.is-owmark', extra='.ow-showme line')
        b.close()
    sys.exit(C.summary())
