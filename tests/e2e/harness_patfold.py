"""E2E: the dev harness with Hole Punch (EX-17, SVG). Shared flow in tests/e2e/pat_harness.py.
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_patfold.py
Hole Punch runs Fold's model (js/ex/fold/gen.js), so the harness is inlined with it (until the
harness loads `def.requires`). Own checks: one panel per fold plus the punch panel, each fold panel
with the paper's position before the fold dashed, holes only in the punch panel; every option
sheet shows all 16 positions with exactly its item.options holes filled; show me ends on the flat
sheet with exactly the key's holes. Screenshots: tests/e2e/out/patfold/. """
import sys

from pat_harness import Pat

CELLS_JS = """(sel) => Array.from(document.querySelectorAll(sel)).map((c) => [Math.round(+c.getAttribute('cx') - 0.5), Math.round(+c.getAttribute('cy') - 0.5)]).sort((a, b) => a[0] - b[0] || a[1] - b[1])"""


def sort_cells(cells):
    return sorted([list(c) for c in cells], key=lambda c: (c[0], c[1]))


def stem(C, page, tag):
    d = page.evaluate("""() => {
        const it = __harness.item, panels = Array.from(document.querySelectorAll('.ex-patfold-strip .ex-patfold-panel'));
        return { folds: it.folds.length, panels: panels.length, labels: panels.map((p) => p.querySelector('.ex-label').textContent),
                 holes: panels.map((p) => p.querySelectorAll('.ex-patfold-hole, .ex-patfold-punch-open').length), was: panels.map((p) => p.querySelectorAll('.ex-patfold-was').length),
                 scaffolds: document.querySelectorAll('.ex-patfold-strip .is-flap, .ex-patfold-strip .ex-patfold-arrow, .ex-patfold-strip .ex-patfold-grid, .ex-patfold-strip .ex-patfold-dot').length,
                 open: document.querySelectorAll('.ex-patfold-strip .ex-patfold-punch-open').length };
    }""")
    C.ok(d['panels'] == d['folds'] + 1 and d['labels'][-1] == 'Punch', f'{tag}: one panel per fold and the punch panel ({d["labels"]})')
    C.ok(all(h == 0 for h in d['holes'][:-1]) and d['holes'][-1] == 1, f'{tag}: holes only in the punch panel, one punch ({d["holes"]})')
    C.ok(all(w == 1 for w in d['was']), f'{tag}: every panel shows where the paper was, dashed ({d["was"]})')
    # version 3: from two folds on the test look (no flap shading, arrows, cell lines or dots; the punch an open circle)
    plain = d['folds'] > 1
    C.ok((d['scaffolds'] == 0 and d['open'] == 1) if plain else (d['scaffolds'] > 0 and d['open'] == 0), f'{tag}: {"the test look: no scaffolds, an open punch" if plain else "the starter scaffolds"} ({d["scaffolds"]} scaffolds, {d["open"]} open punch)')


def options(C, page, tag):
    item = page.evaluate('() => __harness.item')
    n = len(item['options'])
    drawn = [page.evaluate(CELLS_JS, f'.hx-grid .px-choice:nth-child({i + 1}) .ex-patfold-hole') for i in range(n)]
    pos = [page.evaluate(f"() => document.querySelectorAll('.hx-grid .px-choice:nth-child({i + 1}) .ex-patfold-hole, .hx-grid .px-choice:nth-child({i + 1}) .ex-patfold-pos').length") for i in range(n)]
    C.ok(all(drawn[i] == sort_cells(item['options'][i]) for i in range(n)), f'{tag}: every option sheet shows exactly its holes')
    C.ok(all(p == 16 for p in pos), f'{tag}: every option shows all 16 positions ({pos})')


def showme(C, frame, tag):
    end = frame.evaluate(CELLS_JS, '.ex-patfold-svg--big .ex-patfold-hole')
    key = frame.evaluate('() => __harness.item.options[__harness.key]')
    C.ok(end == sort_cells(key), f'{tag}: show me ends on the flat sheet with exactly the key\'s holes ({len(end)} holes)')


if __name__ == '__main__':
    # v1.2: folds level 0 is the starter band (one fold); 2 and 3 folds are levels 1 and 2
    # version 3: dim 'sheets' (0: wrong sheets may have other hole counts; 1: all at the key's count)
    # version 4 (v1.3): type 4, creases through a row of positions (their own model; the same view)
    P = Pat('patfold', [('band', 'folds:0,sheets:0', 1), ('easy', 'folds:1,idle:1,sheets:0', 3), ('three', 'folds:2,type:3,sheets:1', 6), ('corner', 'folds:2,type:1,idle:1,sheets:0', 11),
                        ('through', 'folds:1,type:4,sheets:0', 5), ('through1', 'folds:0,type:4,sheets:1', 2)], deps=['js/ex/fold/gen.js'],
            stem_check=stem, option_check=options, showme_check=showme)
    sys.exit(P.run(demo=('folds:0,sheets:0', 14), sandbox=('folds:2,type:2,sheets:0', 21)))
