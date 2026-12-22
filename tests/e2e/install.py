"""Parallax as an app (1.4.1; js/ui/install.js, css/install.css; the parts of js/ui/app.js, settings.js, welcome.js and
sw.js under it), on a copy of the site served over http://localhost as tests/e2e/sw.py serves it. Parts:
- entry: More → "Parallax as an app", the footer's link and the row in Settings → Your data are always there (44 px, no
  sideways scroll at 360 px) and open #/install; the held prompt (preventDefault) turns the screen's text into an
  Install button that prompts once; accepted, dismissed, appinstalled; nothing of it in the player;
- offer: Today's card on a touch screen after two sessions that count (not after one, not for short ones, not for a
  Spatial Check), only while installing takes a tap; it stays for the visit, goes when a session starts, and never comes
  back, not after "Not now" and not after a reload; none on a desktop;
- ios: the steps with and without progress, the card's way there, the backup button; in the home-screen app the first
  welcome and the screen say how to bring progress over, and settings?section=import lands on the import field;
- elsewhere: file://, the single file and an app's built-in browser say where to install from, with the address;
- update: a new version on the server gives a toast and Today's card, none of it during a session, and "Update now" starts
  it with the record as it was; an app left open asks the worker for a check.
Run: tests/e2e/pwslot.sh python3 tests/e2e/install.py
"""
import os, pathlib, subprocess, sys, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from playwright.sync_api import sync_playwright
import sw
from common import launch, Console, OUT as OUT_ROOT
from sw import Site, Report, launch_page, boot, errors_of, sw_state, checked, LISTEN, OFFER, INSTALL, GAP_S, SRC

OUT = OUT_ROOT / 'install'
OUT.mkdir(parents=True, exist_ok=True)
PHONE = dict(viewport={'width': 360, 'height': 640}, device_scale_factor=2, is_mobile=True, has_touch=True)
IPHONE = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True,
              user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1')
STANDALONE = 'Object.defineProperty(navigator, "standalone", { get: () => true })'
FIT = 'document.documentElement.scrollWidth <= window.innerWidth'
CARD = '[data-install="offer"]'
UPDATE = '[data-install="update"]'
PAGE = '[data-install="page"]'
# (screenshots of the visible part only: Playwright's full-page screenshot ends the touch emulation of the page)

# A session as the player's record holds it, minutes ago: mode train (counts from 10 answers or 5 minutes) or check.
SEED = '''([n, trials, mode]) => { const r = PX.core.store.state, t = Date.now() - (n + 1) * 3600e3;
  r.sessions.push({ id: 'e2e-' + n, start: t, end: t + 9e5, mode, trials, right: Math.round(trials * 0.75), practiceMs: trials * 4000, exs: ['rotate'] });
  PX.core.store.save(); PX.core.store.flush(); return r.sessions.length; }'''


def go(page, route):
    page.evaluate('(r) => void PX.core.router.go(r, null, { force: true })', route)
    page.wait_for_timeout(120)


def seed(page, n, trials=24, mode='train'):
    return page.evaluate(SEED, [n, trials, mode])


def text(page, sel):
    return ' '.join(page.locator(sel).first.inner_text().split())


def tall(page, sel):
    b = page.locator(sel).first.bounding_box() or {}
    return b.get('height', 0) >= 43.9 and b.get('width', 0) >= 43.9


def part_entry(b, C):
    tag = 'entry'
    site = Site('install-entry')
    ctx = b.new_context(**PHONE)
    cons = []
    page = launch_page(ctx, site.url, cons)
    sw_state(page)
    C.ok(page.evaluate(f'!!{INSTALL} && {INSTALL}.available === false && typeof {INSTALL}.prompt === "function"') and page.evaluate(f'{INSTALL}.prompt()') == 'unavailable',
         f'{tag}: nothing is held before the browser offers an install; prompt() then says unavailable')
    # the three ways in
    page.locator('.px-tabbar [data-more]').click()
    more = page.locator('[data-more-go="install"]')
    C.ok(more.is_visible() and tall(page, '[data-more-go="install"]') and 'Parallax as an app' in more.inner_text(), f'{tag}: More has "Parallax as an app" (44 px or more)')
    page.screenshot(path=str(OUT / 'more_360.png'))
    more.click()
    page.wait_for_timeout(150)
    C.ok(page.evaluate('PX.core.router.current().route') == 'install' and page.locator('h1').first.inner_text().strip() == 'Parallax as an app', f'{tag}: it opens the screen #/install')
    C.ok(page.evaluate('document.title') == 'Parallax as an app · Parallax' and page.evaluate('document.querySelector(".px-tabbar [data-more]").classList.contains("is-active")'), f'{tag}: titled, with More lit')
    go(page, 'home')
    foot = page.locator('.px-footer-links [data-go="install"]')
    foot.click()
    page.wait_for_timeout(120)
    C.ok(page.evaluate('PX.core.router.current().route') == 'install', f'{tag}: the footer\'s link opens it too')
    go(page, 'settings')
    row = page.locator('[data-section="data"] [data-action="install"]')
    before = text(page, '.px-install .px-field-hint')
    C.ok(row.is_visible() and tall(page, '[data-section="data"] [data-action="install"]') and row.inner_text().strip() == 'Parallax as an app' and page.evaluate(FIT),
         f'{tag}: Settings, Your data: the row is there with nothing offered (44 px, no sideways scroll at 360 px)')
    held = page.evaluate(OFFER, 'dismissed')
    page.wait_for_timeout(80)
    C.ok(held is True and page.evaluate(f'{INSTALL}.available') is True, f'{tag}: the browser\'s beforeinstallprompt is held (preventDefault: no install bar of its own) and kept')
    after = text(page, '.px-install .px-field-hint')
    C.ok(before != after and 'one tap' in after, f'{tag}: the row\'s line follows what the browser offers', f'{before} | {after}')
    page.evaluate(f'{INSTALL}.prompt()')  # used up: dismissed
    # the screen by kind
    row.click()
    page.wait_for_timeout(120)
    kind = lambda: page.locator(f'{PAGE} [data-kind]').get_attribute('data-kind')
    C.ok(kind() == 'menu' and 'menu' in text(page, PAGE) and page.evaluate(FIT), f'{tag}: no prompt held: how to install from the browser\'s menu')
    C.ok('github.io/Parallax/' in text(page, f'{PAGE} .in-address') and tall(page, '[data-install-copy]'), f'{tag}: with the website\'s address to copy')
    page.wait_for_function('document.querySelector(\'[data-install="offline"]\').textContent.indexOf("opens without a connection") > 0', timeout=60000)
    C.ok('never during a session' in text(page, '[data-install="updates"]') and page.evaluate('PX.version') in text(page, '[data-install="updates"]'), f'{tag}: it says that Parallax is saved here, how updates come, and the version')
    page.screenshot(path=str(OUT / 'page_menu_360.png'))
    page.evaluate(OFFER, 'dismissed')
    page.wait_for_timeout(80)
    btn = page.locator('[data-install-go]')
    C.ok(kind() == 'button' and btn.is_visible() and tall(page, '[data-install-go]') and 'home screen' in text(page, PAGE), f'{tag}: the prompt held: an Install Parallax button, at once, in words for a phone')
    page.screenshot(path=str(OUT / 'page_button_360.png'))
    n0 = page.evaluate('window.__prompts')
    btn.click()
    page.wait_for_timeout(200)
    C.ok(page.evaluate('window.__prompts') == n0 + 1 and kind() == 'menu', f'{tag}: a tap shows the browser\'s prompt once; dismissed, the button goes (a held event prompts once)')
    page.evaluate(OFFER, 'accepted')
    page.wait_for_timeout(80)
    page.locator('[data-install-go]').click()
    page.wait_for_timeout(200)
    C.ok(kind() == 'installed' and 'home screen' in text(page, PAGE), f'{tag}: accepted: the screen says it is installed')
    page.evaluate('window.dispatchEvent(new Event("appinstalled"))')
    C.ok(page.evaluate(f'{INSTALL}.available') is False and page.evaluate('PX.ui.install.kind()') == 'installed', f'{tag}: appinstalled clears the prompt')
    # during a session: held, nothing in the player
    page.reload()
    boot(page)
    page.evaluate('''PX.ui.hooks && PX.ui.hooks.mute(true); PX.debug.fast(true);
      PX.ex.list('train').forEach(d => { PX.core.store.state.tour.seen[d.id] = true; });''')
    page.evaluate('void PX.core.router.go("play", { mode: "train", exId: "rotate", count: 1 }, { force: true })')
    page.wait_for_function('__play.state === "respond"', timeout=15000)
    held = page.evaluate(OFFER, 'accepted')
    page.wait_for_timeout(300)
    C.ok(held and page.evaluate('__play.state') == 'respond' and page.locator('[data-install], [data-action="install"]').count() == 0 and not page.evaluate('window.__prompts'),
         f'{tag}: offered during an item: held, the item stays up, nothing of it in the player, no prompt')
    errs = errors_of(cons)
    C.ok(not errs, f'{tag}: no console errors', str(errs[:4]))
    ctx.close()
    # a wide screen: not in the header's row, in the footer
    ctx = b.new_context(viewport={'width': 1366, 'height': 768})
    cons = []
    page = launch_page(ctx, site.url, cons)
    C.ok(page.locator('.px-header [data-nav="install"]').count() == 0 and page.locator('.px-footer-links [data-go="install"]').is_visible(), f'{tag}: 1366 px: in the footer, not in the header\'s row')
    go(page, 'install')
    page.screenshot(path=str(OUT / 'page_menu_1366.png'))
    C.ok(page.evaluate(FIT) and 'computer' in text(page, PAGE), f'{tag}: 1366 px: the words for a computer')
    # wide and with two sessions done: still no card (phones and tablets only)
    seed(page, 0); seed(page, 1)
    page.evaluate(OFFER, 'accepted')
    go(page, 'home')
    C.ok(page.locator(CARD).count() == 0 and page.evaluate('PX.core.store.state.settings.installOffer') == 0, f'{tag}: a desktop gets no card on Today')
    C.ok(not errors_of(cons), f'{tag}: no console errors at 1366 px', str(errors_of(cons)[:4]))
    ctx.close()
    site.stop()


def part_offer(b, C):
    tag = 'offer'
    site = Site('install-offer')
    ctx = b.new_context(**PHONE)
    cons = []
    page = launch_page(ctx, site.url, cons)
    sw_state(page)
    card = page.locator(CARD)
    flag = lambda: page.evaluate('PX.core.store.state.settings.installOffer')
    page.evaluate(OFFER, 'dismissed')
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 0, f'{tag}: a newcomer gets no card')
    seed(page, 0)
    seed(page, 1, trials=4)            # 4 answers, 16 seconds: does not count
    seed(page, 2, trials=30, mode='check')  # a Spatial Check: a measurement, not practice
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 0 and flag() == 0, f'{tag}: one session, a very short one and a Spatial Check: no card')
    seed(page, 3)
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 1 and card.is_visible() and flag() > 0, f'{tag}: after two finished sessions Today offers it, and the time is kept')
    order = page.evaluate('''[...document.querySelectorAll('.px-today > *')].filter(e => e.offsetParent).slice(0, 2).map(e => e.getAttribute('data-slot') || e.getAttribute('data-install'))''')
    C.ok(order == ['session', 'offer'], f'{tag}: right after the session card', str(order))
    C.ok(page.evaluate(FIT) and all(tall(page, f'{CARD} .px-btn >> nth={i}') for i in (0, 1)), f'{tag}: 360 px: two 44 px buttons, no sideways scroll')
    card.scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / 'offer_360.png'))
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 1, f'{tag}: it stays for this visit until it is answered')
    page.locator(f'{CARD} .px-btn', has_text='Not now').click()
    page.wait_for_timeout(120)
    C.ok(card.count() == 0 and page.evaluate('document.activeElement && document.activeElement.tagName') == 'H1', f'{tag}: "Not now" takes it away, and the focus goes to the heading')
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 0, f'{tag}: ... for good')
    page.reload()
    boot(page)
    page.evaluate(OFFER, 'dismissed')
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 0 and flag() > 0, f'{tag}: a later launch does not offer it again')
    # shown and not answered: a session takes it away for good; Install works from the card
    page.evaluate('PX.core.store.state.settings.installOffer = 0; PX.core.store.save(); PX.core.store.flush()')
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 1, f'{tag}: (the time cleared by the test: offered)')
    page.evaluate('''PX.ui.hooks.mute((id) => id === 'install.today'); PX.debug.fast(true);
      PX.ex.list('train').forEach(d => { PX.core.store.state.tour.seen[d.id] = true; });''')
    page.evaluate('void PX.core.router.go("play", { mode: "train", exId: "rotate", count: 1 }, { force: true })')
    page.wait_for_function('__play.state === "respond"', timeout=15000)
    C.ok(card.count() == 0, f'{tag}: not in the player')
    go(page, 'home')
    page.wait_for_timeout(200)
    if page.evaluate('PX.ui.modalOpen()'):
        page.keyboard.press('Escape')
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 0, f'{tag}: once a session has started, an unanswered card does not come back')
    page.evaluate('PX.core.store.state.settings.installOffer = 0')
    page.evaluate(OFFER, 'accepted')
    go(page, 'library'); go(page, 'home')
    n0 = page.evaluate('window.__prompts') or 0
    page.locator(f'{CARD} .px-btn', has_text='Install Parallax').click()
    page.wait_for_timeout(200)
    C.ok(page.evaluate('window.__prompts') == n0 + 1 and 'Installed.' in text(page, CARD), f'{tag}: Install on the card shows the browser\'s prompt; accepted, the card says so')
    go(page, 'library'); go(page, 'home')
    C.ok(card.count() == 0, f'{tag}: installed: no card')
    errs = errors_of(cons)
    C.ok(not errs, f'{tag}: no console errors', str(errs[:4]))
    ctx.close()
    site.stop()


def part_ios(b, C):
    tag = 'ios'
    site = Site('install-ios')
    ctx = b.new_context(**IPHONE)
    cons = []
    page = launch_page(ctx, site.url, cons)
    go(page, 'install')
    t = text(page, PAGE)
    C.ok(page.evaluate('PX.ui.install.kind()') == 'ios' and page.locator('.in-steps > li').count() == 3 and page.locator('[data-install-backup]').count() == 0,
         f'{tag}: an iPhone without progress: three steps')
    C.ok(all(x in t for x in ('Share', 'Add to Home Screen', 'Open as Web App', 'keeps its own progress')), f'{tag}: Share, Add to Home Screen, and that the app keeps its own progress', t)
    C.ok('open the website in Safari' in t and page.locator(f'{PAGE} .in-address').count() == 1, f'{tag}: a page opened inside Discord has no Add to Home Screen: it says to open the website in Safari, with the address')
    seed(page, 0); seed(page, 1)
    go(page, 'library'); go(page, 'home')
    C.ok(page.locator(CARD).count() == 1 and 'A backup brings your progress along' in text(page, CARD), f'{tag}: after two sessions Today\'s card offers the steps, and names the backup')
    page.locator(CARD).scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / 'offer_ios_390.png'))
    page.locator(f'{CARD} .px-btn', has_text='Show me the steps').click()
    page.wait_for_timeout(150)
    t = text(page, PAGE)
    C.ok(page.evaluate('PX.core.router.current().route') == 'install' and page.locator('.in-steps > li').count() == 4 and 'Import a backup' in t and page.evaluate(FIT),
         f'{tag}: with progress: four steps, the backup first and the import last', t)
    page.screenshot(path=str(OUT / 'page_ios_390.png'))
    page.locator('[data-install-backup]').click()
    page.wait_for_timeout(250)
    C.ok(page.evaluate('PX.ui.modalOpen()') == 1, f'{tag}: Back up now opens the backup dialog')
    page.keyboard.press('Escape')
    go(page, 'library'); go(page, 'home')
    C.ok(page.locator(CARD).count() == 0, f'{tag}: the card was answered: it does not come back')
    go(page, 'settings')
    C.ok('keeps its own progress, apart from Safari' in text(page, '[data-section="data"]'), f'{tag}: Settings says that the home-screen app keeps its own progress')
    C.ok(not errors_of(cons), f'{tag}: no console errors in the browser', str(errors_of(cons)[:4]))
    ctx.close()
    # the home-screen app: a record of its own
    ctx = b.new_context(**IPHONE)
    ctx.add_init_script(STANDALONE)
    page = ctx.new_page()
    con = Console(page)
    page.goto(site.url)
    page.wait_for_function(sw.READY, timeout=30000)
    hint = page.locator('[data-welcome="import-hint"]')
    C.ok(hint.count() == 1 and all(x in hint.inner_text() for x in ('Trained in Safari before?', 'Back up now', 'import that file here')), f'{tag}: the home-screen app\'s first welcome says how to bring progress over from Safari')
    page.screenshot(path=str(OUT / 'welcome_ios_app_390.png'))
    boot(page)
    go(page, 'install')
    t = text(page, PAGE)
    C.ok(page.evaluate('PX.ui.install.kind()') == 'installed' and 'You are using the installed app' in t and 'apart from Safari' in t, f'{tag}: its screen says so too', t)
    page.locator(f'{PAGE} .px-btn', has_text='Import a backup').click()
    page.wait_for_timeout(400)
    C.ok(page.evaluate('PX.core.router.current().route') == 'settings' and page.evaluate('document.activeElement && document.activeElement.id') == 'px-import-file'
         and page.evaluate('(() => { const r = document.getElementById("px-import-file").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()'),
         f'{tag}: Import a backup lands on Settings\' import field, on the screen')
    seed(page, 0); seed(page, 1)
    go(page, 'home')
    C.ok(page.locator(CARD).count() == 0, f'{tag}: the installed app gets no offer')
    page.reload()
    page.wait_for_function(sw.READY, timeout=30000)
    C.ok(page.locator('[data-welcome="import-hint"]').count() == 0, f'{tag}: with progress of its own the hint is gone')
    C.ok(not con.errors(), f'{tag}: no console errors in the home-screen app', str(con.errors()[:4]))
    ctx.close()
    site.stop()


def part_elsewhere(b, C):
    tag = 'elsewhere'
    single = OUT / 'single' / 'Parallax.html'
    single.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['node', str(SRC / 'tools' / 'build-single.mjs'), '--out', str(single)], cwd=str(SRC), check=True, capture_output=True)
    for name, url in (('file:// index.html', (SRC / 'index.html').as_uri()), ('the single file', single.as_uri())):
        ctx = b.new_context(**PHONE)
        page = ctx.new_page()
        con = Console(page)
        boot(page, url)
        seed(page, 0); seed(page, 1)
        page.evaluate(OFFER, 'accepted')
        go(page, 'home')
        none = page.locator(CARD).count() == 0
        go(page, 'install')
        C.ok(page.evaluate('PX.ui.install.kind()') == 'elsewhere' and 'github.io/Parallax/' in text(page, PAGE) and page.locator('[data-install="updates"], [data-install="offline"]').count() == 0 and none,
             f'{tag}: {name}: it says where to install from, and Today offers nothing')
        C.ok(page.evaluate(FIT) and not con.errors(), f'{tag}: {name}: no sideways scroll, no console errors', str(con.errors()[:3]))
        ctx.close()
    site = Site('install-inapp')
    ctx = b.new_context(**dict(PHONE, user_agent='Mozilla/5.0 (Linux; Android 16; Phone Build/X; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/157.0.0.0 Mobile Safari/537.36'))
    cons = []
    page = launch_page(ctx, site.url, cons)
    seed(page, 0); seed(page, 1)
    go(page, 'install')
    C.ok(page.evaluate('PX.ui.install.kind()') == 'inapp' and 'inside another app' in text(page, PAGE) and page.locator('[data-install-backup]').count() == 1, f'{tag}: an app\'s built-in browser: open the website in the phone\'s browser, with a backup to take along')
    page.screenshot(path=str(OUT / 'page_inapp_360.png'))
    C.ok(not errors_of(cons), f'{tag}: no console errors there', str(errors_of(cons)[:3]))
    ctx.close()
    site.stop()


def part_update(b, C):
    tag = 'update'
    site = Site('install-update')
    ctx = b.new_context(**PHONE)
    ctx.add_init_script(LISTEN)
    cons = []
    page = launch_page(ctx, site.url, cons)
    sw_state(page)
    page.evaluate('navigator.serviceWorker.ready.then(() => 1)')
    v0 = page.evaluate('PX.version')
    v1 = v0 + '.next'
    page.evaluate('PX.core.store.state.settings.nickname = "Kestrel"; PX.core.store.save(); PX.core.store.flush()')
    # the same version number: the next launch takes the copy without a word
    site.edit('js/ui/about.js', lambda s: s + '\n// a small fix\n')
    page.close()
    page = launch_page(ctx, site.url, cons)
    m = checked(page)
    page.wait_for_timeout(200)
    C.ok(m['outcome'] == 'written' and m['version'] == v0 and page.evaluate('PX.ui.install.update.ready') is False and page.locator('.px-toast').count() == 0,
         f'{tag}: new files under the same version number: kept for the next launch without a word', str(m))
    # a new version, found while a session runs: nothing in the player
    site.edit('js/core/px.js', lambda s: s.replace(f"PX.version = '{v0}'", f"PX.version = '{v1}'"))
    site.edit('index.html', lambda s: s.replace(f'<meta name="px-version" content="{v0}">', f'<meta name="px-version" content="{v1}">'))
    page.close()
    time.sleep(GAP_S)
    page = launch_page(ctx, site.url, cons)
    page.evaluate('''PX.ui.hooks.mute((id) => id === 'install.today'); PX.debug.fast(true);
      PX.ex.list('train').forEach(d => { PX.core.store.state.tour.seen[d.id] = true; });''')
    page.evaluate('void PX.core.router.go("play", { mode: "train", exId: "rotate", count: 1 }, { force: true })')
    page.wait_for_function('__play.state === "respond"', timeout=15000)
    m = checked(page)
    page.wait_for_timeout(200)
    C.ok(m['outcome'] == 'written' and m['version'] == v1 and page.evaluate('PX.ui.install.update.ready') is True and page.evaluate('PX.ui.install.update.version') == v1,
         f'{tag}: the launch after a release finds {v1} and keeps it', str(m))
    C.ok(page.locator('.px-toast').count() == 0 and page.locator(UPDATE).count() == 0 and page.evaluate('__play.state') == 'respond', f'{tag}: during a session: no toast, no card, the item stays up')
    C.ok(page.evaluate('PX.ui.install.applyUpdate()') is False and page.evaluate('PX.version') == v0, f'{tag}: ... and an update cannot start')
    go(page, 'home')
    page.wait_for_timeout(200)
    if page.evaluate('PX.ui.modalOpen()'):
        page.keyboard.press('Escape')
        page.wait_for_timeout(150)
    go(page, 'library'); go(page, 'home')
    C.ok(page.locator(UPDATE).count() == 1 and v1 in text(page, UPDATE) and page.evaluate('PX.version') == v0, f'{tag}: back on Today a card says that {v1} is ready; {v0} still runs')
    page.locator(UPDATE).scroll_into_view_if_needed()
    page.screenshot(path=str(OUT / 'update_360.png'))
    page.locator(f'{UPDATE} .px-btn', has_text='Later').click()
    go(page, 'library'); go(page, 'home')
    C.ok(page.locator(UPDATE).count() == 0, f'{tag}: Later hides the card for this visit')
    go(page, 'install')
    now = page.locator('[data-install-update]')
    C.ok(now.is_visible() and tall(page, '[data-install-update]') and v1 in text(page, '[data-install="updates"]'), f'{tag}: the screen keeps "Update now"')
    with page.expect_navigation():
        now.click()
    boot(page)
    C.ok(page.evaluate('PX.version') == v1 and page.evaluate('PX.core.store.state.settings.nickname') == 'Kestrel' and page.evaluate('PX.core.router.current().route') == 'install',
         f'{tag}: Update now starts {v1} on the same screen, with the record as it was')
    # found on a quiet screen: a toast, and an app left open asks for a check
    v2 = v0 + '.later'
    site.edit('js/core/px.js', lambda s: s.replace(f"PX.version = '{v1}'", f"PX.version = '{v2}'"))
    site.edit('index.html', lambda s: s.replace(f'content="{v1}"', f'content="{v2}"'))
    page.wait_for_timeout(int(GAP_S * 1000))
    n = page.evaluate('window.__swChecks.length')
    C.ok(page.evaluate('PX.ui.install._.askWorker()') is False, f'{tag}: just launched: no extra check')
    page.evaluate('PX.ui.install._.asked(Date.now() - PX.ui.install.CHECK_EVERY - 1000)')
    C.ok(page.evaluate('PX.ui.install._.askWorker()') is True, f'{tag}: left open for hours, it asks the worker')
    page.wait_for_function(f'window.__swChecks.some((c, i) => i >= {n} && c.version === {v2!r})', timeout=120000)
    page.wait_for_timeout(150)
    toast = page.locator('.px-toast')
    C.ok(toast.count() == 1 and v2 in toast.inner_text() and 'Update now' in toast.inner_text(), f'{tag}: on a quiet screen a toast says that {v2} is ready')
    page.screenshot(path=str(OUT / 'update_toast_360.png'))
    with page.expect_navigation():
        toast.locator('button').click()
    boot(page)
    C.ok(page.evaluate('PX.version') == v2, f'{tag}: its Update now starts {v2}')
    errs = errors_of(cons)
    C.ok(not errs, f'{tag}: no console errors', str(errs[:4]))
    ctx.close()
    site.stop()


PARTS = {'entry': part_entry, 'offer': part_offer, 'ios': part_ios, 'elsewhere': part_elsewhere, 'update': part_update}


def main():
    C = Report('install')
    want = [a for a in sys.argv[1:] if a in PARTS] or list(PARTS)
    with sync_playwright() as p:
        b = launch(p)
        for name in want:
            try:
                PARTS[name](b, C)
            except Exception as e:  # one part's failure must not hide the others' results
                C.ok(False, f'{name}: a part threw: {type(e).__name__}: {str(e)[:400]}')
        b.close()
    sys.exit(C.summary({'out': str(OUT)}))


if __name__ == '__main__':
    main()
