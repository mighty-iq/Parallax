/* Parallax as an app (1.4.1): the pure rules of js/ui/install.js (what a copy can do about installing, when Today offers it,
   the version in a copy's name) and the worker's messages. The screens and the real worker are tests/e2e/install.py's. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = fs.readFileSync(path.join(ROOT, 'js/ui/install.js'), 'utf8');

// The module on the least it needs: a bus, a router, a store with one setting, no page.
function load(over = {}) {
  const said = { toasts: [], events: [], settings: {}, hooks: {}, posted: [], reloads: 0 };
  const on = {};
  const bus = { on: (n, f) => { (on[n] = on[n] || []).push(f); return () => {}; }, emit: (n, x) => { said.events.push([n, x]); (on[n] || []).forEach((f) => f(x)); } };
  const route = { name: 'home' };
  const store = { state: { settings: {}, sessions: [], trials: [] }, setting: (k, s) => { said.settings[k] = s; store.state.settings[k] = s.def; }, save: () => { said.saved = (said.saved || 0) + 1; }, flush: () => {} };
  const listeners = {};
  const PX = {
    version: '1.4.1', bus, core: { store, router: { NAMES: ['home'], current: () => route, go: (r) => { route.name = r; } }, net: { SITE: 'https://site.test/Parallax/' } },
    engine: { streak: { counts: (s) => s.mode !== 'check' && (s.trials >= 10 || s.practiceMs >= 3e5) } },
    ui: { h: () => ({}), modalOpen: () => 0, toast: (t, o) => { said.toasts.push([t, o]); }, hooks: { on: (n, f, o) => { said.hooks[n] = { f, o }; } } },
    ...over,
  };
  const window = {
    PX, document: { body: { classList: { contains: () => false } }, addEventListener() {}, visibilityState: 'visible' }, addEventListener() {}, location: { reload: () => { said.reloads++; } },
    navigator: { serviceWorker: { addEventListener: (n, f) => { listeners[n] = f; }, controller: { postMessage: (m) => said.posted.push(m) }, ready: new Promise(() => {}) } },
  };
  window.window = window;
  const ctx = vm.createContext({ window, console, Date, Promise, String, RegExp, Object, Array });
  vm.runInContext(SRC, ctx, { filename: 'js/ui/install.js' });
  return { I: PX.ui.install, PX, said, route, store, message: (d) => listeners.message({ data: d }) };
}

export const name = 'install';
export function run(t) {
  const { I, PX, said } = load();
  const f = (o) => ({ standalone: false, installed: false, site: true, offered: false, inApp: false, ios: false, touch: true, ...o });

  // what a copy can do about installing
  t.eq(I.kindOf(f({})), 'menu', 'a browser on the website without a prompt: its menu');
  t.eq(I.kindOf(f({ offered: true })), 'button', 'the browser offers its prompt: a button');
  t.eq(I.kindOf(f({ ios: true })), 'ios', 'an iPhone or iPad browser: the steps');
  t.eq(I.kindOf(f({ inApp: true })), 'inapp', 'an app\'s built-in browser');
  t.eq(I.kindOf(f({ inApp: true, ios: true })), 'inapp', '... on an iPhone too (it has no Add to Home Screen)');
  t.eq(I.kindOf(f({ site: false, offered: true, ios: true })), 'elsewhere', 'a file, the single file or a frame: installed from the website only');
  t.eq(I.kindOf(f({ standalone: true, offered: true, ios: true })), 'installed', 'opened from the home screen');
  t.eq(I.kindOf(f({ standalone: true, site: false })), 'installed', '... whatever else holds');
  t.eq(I.kindOf(f({ installed: true })), 'installed', 'installed in this visit');

  // Today's one offer
  const due = (o) => I.offerDue({ kind: 'button', touch: true, sessions: 2, shown: 0, ...o });
  t.eq(I.OFFER_AFTER, 2, 'the offer waits for two finished sessions');
  t.ok(due({}) && due({ kind: 'ios' }) && due({ sessions: 40 }), 'due after two sessions, with a button or the iPhone steps');
  t.ok(!due({ sessions: 1 }) && !due({ sessions: 0 }), 'not before');
  t.ok(!due({ shown: 1 }) && !due({ shown: Date.now(), sessions: 99 }), 'never a second time');
  t.ok(!due({ touch: false }), 'phones and tablets only');
  for (const kind of ['installed', 'menu', 'inapp', 'elsewhere']) t.ok(!due({ kind }), 'not where a tap or the steps install nothing: ' + kind);

  // the version in a copy's name (sw.js: parallax-<version>-<stamp>@<path>)
  t.eq(I.versionOf('parallax-1.4.2-mfk3j2@/Parallax/'), '1.4.2', 'a release');
  t.eq(I.versionOf('parallax-1.5.0-test.2-mfk3j2.1@/Parallax/'), '1.5.0-test.2', 'a test build, a second name');
  t.eq(I.versionOf('other-1.0@/x/'), null, 'not one of ours');

  // the wiring: the route, the setting (in settings, so in backups and never in the community export), Today's hook
  t.ok(PX.core.router.NAMES.includes('install') && typeof PX.ui.screens.install.render === 'function', 'the route and its screen');
  t.eq([said.settings.installOffer.def, said.settings.installOffer.type], [0, 'num'], 'the setting installOffer: 0, a time');
  t.eq(said.hooks['today:slots'].o.id, 'install.today', 'Today\'s hook');

  // the worker's messages
  const w = load();
  w.message({ px: 'sw-check', outcome: 'same', name: 'parallax-1.4.1-a@/P/', version: '1.4.1' });
  w.message({ px: 'sw-check', outcome: 'refused', name: null, version: '1.4.2' });
  w.message({ px: 'other', outcome: 'written', version: '1.4.2' });
  w.message(null);
  w.message({ px: 'sw-check', outcome: 'written', name: 'parallax-1.4.1-b@/P/', version: '1.4.1' });
  t.ok(!w.I.update.ready && w.said.toasts.length === 0, 'nothing new, a refusal, a stranger\'s message, the same version: no word');
  w.message({ px: 'sw-check', outcome: 'written', name: 'parallax-1.4.2-c@/P/' }); // an older worker: no version field
  t.ok(w.I.update.ready && w.I.update.version === '1.4.2' && w.said.toasts.length === 1 && /1\.4\.2 is ready/.test(w.said.toasts[0][0]), 'another version kept: ready, said once');
  w.message({ px: 'sw-check', outcome: 'written', name: 'parallax-1.4.2-d@/P/', version: '1.4.2' });
  t.eq(w.said.toasts.length, 1, 'the same news again: no second toast');
  t.ok(w.I.applyUpdate() === true && w.said.reloads === 1, 'Update now reloads the page');
  const p = load();
  p.route.name = 'play';
  p.message({ px: 'sw-check', outcome: 'written', version: '1.4.2', name: 'x' });
  t.ok(p.I.update.ready && p.said.toasts.length === 0 && p.I.applyUpdate() === false && p.said.reloads === 0, 'during a session: kept, no toast, no reload');

  // an app left open
  t.ok(w.I._.askWorker() === false && w.said.posted.length === 0, 'just launched: the worker checks by itself');
  w.I._.asked(Date.now() - w.I.CHECK_EVERY - 1);
  t.ok(w.I._.askWorker() === true && w.said.posted.length === 1 && w.said.posted[0].px === 'check', 'back after hours: it asks for a check');
  t.ok(w.I._.askWorker() === false, 'once, not at every return');
  p.I._.asked(0);
  t.ok(p.I._.askWorker() === false && p.said.posted.length === 0, 'never during a session');
}
