"""E2E: the show-me of Motion Graphs (PR-7) for check-task practice (v1.3 part 2, P2-C item 2; PLAN-v1.3, 4 Dec), with the
shared probe show-me check of tests/e2e/harness_otherway.py (run_showme): for each kind (pos, vel, strobe, frame) at
360 x 640 (touch) and 1366 x 768 (dark), a wrong pick, the show-me step by step (the question's dots or points marked
with the cart's steps in marks in the caption, why the pick fails with it in focus, the answer's points marked with it in
focus, "So the answer is ..."), the harness runner to the end with no mark left, no horizontal scroll, no console errors.
Run:  tests/e2e/pwslot.sh python3 tests/e2e/harness_motiongraphs.py
Screenshots: tests/e2e/out/motiongraphs/motiongraphs_showme_<kind>_<viewport>.png """
import sys

from playwright.sync_api import sync_playwright

from common import Checks, launch
from harness_otherway import run_showme


def steps_said(st, item):
    return 'marks' in st[0]['cap'], f"the opening caption gives the steps in marks ({st[0]['cap'][:80]!r})"


KINDS = [(k, steps_said) for k in ('pos', 'vel', 'strobe', 'frame')]

if __name__ == '__main__':
    C = Checks('harness_motiongraphs')
    with sync_playwright() as p:
        b = launch(p)
        run_showme(C, b, 'motiongraphs', KINDS, '.is-mgmark')
        b.close()
    sys.exit(C.summary())
