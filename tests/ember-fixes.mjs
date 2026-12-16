// Dependency-free pinning tests for the Ember perfecting pass fixes in ../index.html.
// No prior test harness existed in this repo; this file uses only Node built-ins.
// Run from the Azkar/ directory:  node tests/ember-fixes.mjs
// Loads the real inline <script> in a vm context with DOM/storage stubs.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scriptSrc = html.match(/<script>([\s\S]*?)<\/script>/)[1];

let passed = 0;
const failures = [];
async function test(name, fn) {
  try { await fn(); passed++; console.log(`ok - ${name}`); }
  catch (e) { failures.push(`${name}: ${e.message}`); console.log(`FAIL - ${name}: ${e.message}`); }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Toast text lives in a span child (textContent) after the second-pass fix;
// fall back to innerHTML so the same assertion reads the pre-fix toasts too.
function toastTexts(env) {
  return env.getEl('toast-container').children.map(t => {
    const span = (t.children || []).find(c => c.textContent);
    return span ? span.textContent : t.innerHTML;
  });
}

function makeEl(id = '') {
  const classes = new Set();
  const el = {
    id,
    children: [],
    style: { setProperty() {} },
    textContent: '',
    innerHTML: '',
    value: '',
    checked: false,
    className: '',
    inert: false,
    _attrs: {},
    _listeners: {},
    classList: {
      add: c => classes.add(c),
      remove: c => classes.delete(c),
      toggle: c => (classes.has(c) ? classes.delete(c) : classes.add(c)),
      contains: c => classes.has(c),
    },
    setAttribute(k, v) { this._attrs[k] = v; },
    getAttribute(k) { return this._attrs[k] ?? null; },
    removeAttribute(k) { delete this._attrs[k]; },
    addEventListener(ev, fn) { (this._listeners[ev] ??= []).push(fn); },
    appendChild(ch) { this.children.push(ch); return ch; },
    remove() {},
    focus() {},
    getBoundingClientRect() { return { top: 0 }; },
    click() { (this._listeners.click || []).forEach(f => f({})); },
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return this._html ?? ''; },
    set(v) { this._html = v; if (v === '') this.children = []; },
  });
  return el;
}

function makeEnv(opts = {}) {
  const store = new Map(Object.entries(opts.storage || {}));
  const explosive = !!opts.explosiveStorage;
  const localStorage = {
    get length() { if (explosive) throw new Error('storage blocked'); return store.size; },
    key(i) { if (explosive) throw new Error('storage blocked'); return [...store.keys()][i] ?? null; },
    getItem(k) { if (explosive) throw new Error('storage blocked'); return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { if (explosive) throw new Error('storage blocked'); store.set(k, String(v)); },
    removeItem(k) { store.delete(k); },
  };

  const els = new Map();
  const getEl = id => {
    if (!els.has(id)) {
      const el = makeEl(id);
      if (id === 'search-panel' || id === 'azkar-completion') el.classList.add('hidden');
      els.set(id, el);
    }
    return els.get(id);
  };
  const navStubs = ['morning', 'evening', 'sleep', 'openMenu'].map(name => {
    const el = makeEl('nav-' + name);
    el.onclickAttr = name === 'openMenu' ? 'openMenu()' : `switchTab('${name}')`;
    return el;
  });
  const docListeners = {};
  const documentStub = {
    body: makeEl('body'),
    getElementById: getEl,
    createElement: () => makeEl('created'),
    querySelectorAll: sel => (sel === '.nav-item' ? navStubs : []),
    querySelector(sel) {
      if (sel.includes('azkar-item')) {
        return getEl('azkar-list').children.find(c => !/(^|\s)(done|skipped)(\s|$)/.test(c.className)) || null;
      }
      const m = sel.match(/onclick\*="([^"]+)"/);
      if (m) return navStubs.find(n => n.onclickAttr.includes(m[1])) || null;
      return null;
    },
    addEventListener(ev, fn) { (docListeners[ev] ??= []).push(fn); },
  };
  documentStub.body._attrs['data-tod'] = 'morning';

  const vibrateCalls = [];
  const sandbox = {
    console,
    document: documentStub,
    localStorage,
    navigator: opts.navigator ?? { vibrate: v => vibrateCalls.push(v) },
    setTimeout, clearTimeout,
    setInterval: () => 0,
    scrollY: 0,
    addEventListener(ev, fn) { (this._winListeners ??= {})[ev] = fn; },
    scrollTo() {},
  };
  sandbox.window = sandbox;
  if (opts.DateClass) sandbox.Date = opts.DateClass;
  vm.createContext(sandbox);
  vm.runInContext(scriptSrc, sandbox, { filename: 'inline-script.js' });
  const fireDOMContentLoaded = () => (docListeners.DOMContentLoaded || []).forEach(f => f());
  const ev = code => vm.runInContext(code, sandbox);
  return { sandbox, store, els, getEl, navStubs, docListeners, fireDOMContentLoaded, ev, vibrateCalls, localStorage };
}

// ---------- T1: corrupt / partial storage must not kill load ----------
await test('corrupt storage falls back to defaults (no crash)', async () => {
  const env = makeEnv({ storage: {
    azkar_settings: 'not json',
    azkar_stats: '{"streak":"x","totalCompleted":-5}',
    azkar_favs: '{"a":1}',
  }});
  assert.equal(env.ev('appSettings.showTranslation'), true);
  assert.equal(env.ev('stats.streak'), 0);
  assert.equal(env.ev('stats.totalCompleted'), 0);
  assert.equal(env.ev('favorites.size'), 0);
  env.fireDOMContentLoaded(); // must not throw
});

await test('partial settings keep defaults for missing keys', async () => {
  const env = makeEnv({ storage: { azkar_settings: '{"showTashkeel":false}' } });
  assert.equal(env.ev('appSettings.showTashkeel'), false);
  assert.equal(env.ev('appSettings.showTranslation'), true);
  assert.equal(env.ev('appSettings.enableHaptics'), true);
});

// ---------- T2: cleanup removes ALL adjacent stale keys ----------
await test('cleanupOldProgress removes every stale key (adjacent included)', async () => {
  const today = new Date().toDateString();
  const env = makeEnv({ storage: {
    'progress_morning_Mon Jan 01 2024': '{}',
    'progress_evening_Tue Jan 02 2024': '{}',
    'progress_sleep_Wed Jan 03 2024': '{}',
    [`progress_morning_${today}`]: '{}',
    azkar_favs: '[]',
  }});
  env.sandbox.cleanupOldProgress();
  assert.deepEqual([...env.store.keys()].sort(), ['azkar_favs', `progress_morning_${today}`].sort());
});

// ---------- T3: tashkeel stripping incl. Quranic marks + alef wasla ----------
await test('removeTashkeel strips harakat, Quranic marks, folds wasla', async () => {
  const env = makeEnv();
  const out = env.sandbox.removeTashkeel('قُلۡ هُوَ ٱللَّهُ أَحَدٌ ۢ');
  assert.equal(out, 'قل هو الله أحد ');
});

// ---------- T4: plain search matches vocalized text; badge keeps original number ----------
await test('search without tashkeel matches; numbering preserved', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.ev(`currentSearchQuery = 'بسم الله الذي لا يضر'`);
  env.sandbox.renderAzkar('morning');
  const kids = env.getEl('azkar-list').children;
  assert.equal(kids.length, 1);
  assert.ok(kids[0].innerHTML.includes('zikr-badge">10<'), 'badge should be original #10, got: ' + kids[0].innerHTML.slice(0, 200));
});

await test('search matches reference text', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.ev(`currentSearchQuery = 'البقرة'`);
  env.sandbox.renderAzkar('morning');
  assert.equal(env.getEl('azkar-list').children.length, 1);
});

// ---------- T5: switchTab clears search input; nav fallback for menu cats ----------
await test('switchTab clears stale search input and activates menu nav', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.getEl('azkar-search').value = 'stale query';
  env.ev(`currentSearchQuery = 'stale query'`);
  env.sandbox.switchTab('evening');
  assert.equal(env.getEl('azkar-search').value, '');
  assert.equal(env.ev('currentSearchQuery'), '');
  env.sandbox.switchTab('favorites');
  const menuNav = env.navStubs.find(n => n.onclickAttr.includes('openMenu'));
  assert.equal(menuNav.classList.contains('active'), true);
  env.sandbox.switchTab('morning');
  const morningNav = env.navStubs.find(n => n.onclickAttr.includes('morning'));
  assert.equal(morningNav.classList.contains('active'), true);
  assert.equal(menuNav.classList.contains('active'), false);
  await sleep(80); // let scroll-restore timers run
});

// ---------- T6: streak restart at 1 after gap; consecutive +1; DST-safe calendar diff ----------
await test('streak: gap restarts at 1 (not 0), consecutive day increments', async () => {
  const env = makeEnv();
  const d = new Date(); const threeAgo = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 3);
  env.ev(`stats = { streak: 5, lastDate: ${JSON.stringify(threeAgo.toDateString())}, totalCompleted: 0, todayCompleted: 0, todayDate: null }`);
  env.sandbox.checkAndUpdateStreak();
  assert.equal(env.ev('stats.streak'), 1);
  const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  env.ev(`stats = { streak: 3, lastDate: ${JSON.stringify(y.toDateString())}, totalCompleted: 0, todayCompleted: 0, todayDate: null }`);
  env.sandbox.checkAndUpdateStreak();
  assert.equal(env.ev('stats.streak'), 4);
});

await test('streak: day after 25h fall-back day still counts as consecutive', async () => {
  const RealDate = Date;
  const fixed = new RealDate(2025, 10, 3, 12, 0, 0); // Nov 3 2025 (US fall-back was Nov 2)
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [fixed.getTime()])); }
    static now() { return fixed.getTime(); }
  }
  const env = makeEnv({ DateClass: FakeDate });
  const lastDate = new RealDate(2025, 10, 2).toDateString();
  env.ev(`stats = { streak: 2, lastDate: ${JSON.stringify(lastDate)}, totalCompleted: 0, todayCompleted: 0, todayDate: null }`);
  env.sandbox.checkAndUpdateStreak();
  assert.equal(env.ev('stats.streak'), 3);
});

// ---------- T7: stats count completions, not taps; undo symmetry ----------
await test('stats: intermediate taps do not count, completion counts once, undo reverses', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  env.sandbox.tapZikr('m19', 100);
  assert.equal(env.ev('stats.totalCompleted'), 0);
  env.sandbox.tapZikr('m19', 2);
  assert.equal(env.ev('stats.totalCompleted'), 0);
  env.sandbox.tapZikr('m19', 1);
  assert.equal(env.ev('stats.totalCompleted'), 1);
  assert.equal(env.ev('stats.todayCompleted'), 1);
  env.sandbox.undoZikr('m19');
  assert.equal(env.ev('stats.totalCompleted'), 0);
  assert.equal(env.ev('stats.todayCompleted'), 0);
  env.sandbox.skipZikr('m19');
  env.sandbox.undoZikr('m19'); // undoing a skip must not decrement
  assert.equal(env.ev('stats.totalCompleted'), 0);
  await sleep(200);
});

// ---------- T8: share clipboard honesty + by-id lookup ----------
await test('share: clipboard success toasts copied, text is tashkeel-free', async () => {
  let written = null;
  const env = makeEnv({ navigator: { vibrate() {}, clipboard: { writeText: async t => { written = t; } } } });
  env.fireDOMContentLoaded();
  await env.sandbox.shareZikrById('m0');
  assert.ok(written && written.startsWith('الله لا إله إلا هو'), 'written=' + written);
  assert.ok(written.includes('[سورة البقرة: 255]'));
  assert.ok(toastTexts(env).some(t => t.includes('تم نسخ')));
});

await test('share: clipboard rejection toasts failure (no false success)', async () => {
  const env = makeEnv({ navigator: { vibrate() {}, clipboard: { writeText: async () => { throw new Error('denied'); } } } });
  env.fireDOMContentLoaded();
  await env.sandbox.shareZikrById('m0');
  assert.ok(toastTexts(env).some(t => t.includes('تعذر نسخ')));
  assert.ok(!toastTexts(env).some(t => t.includes('تم نسخ')));
});

await test('share: no clipboard API -> failure toast, no throw', async () => {
  const env = makeEnv({ navigator: { vibrate() {} } });
  env.fireDOMContentLoaded();
  await env.sandbox.shareZikrById('m0');
  assert.ok(toastTexts(env).some(t => t.includes('تعذر نسخ')));
});

// ---------- T9: theme icons initial state ----------
await test('theme icons: first-load dark shows sun, stored light shows moon', async () => {
  const dark = makeEnv();
  dark.fireDOMContentLoaded();
  assert.equal(dark.getEl('icon-sun').style.display, 'block');
  assert.equal(dark.getEl('icon-moon').style.display, 'none');
  const light = makeEnv({ storage: { mizan_theme: 'light' } });
  light.fireDOMContentLoaded();
  assert.equal(light.getEl('icon-sun').style.display, 'none');
  assert.equal(light.getEl('icon-moon').style.display, 'block');
});

// ---------- T10: sheets inert lifecycle + Escape ----------
await test('sheets: inert when closed, Escape closes', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  assert.equal(env.getEl('menu-sheet').inert, false); // stub default; closeAllModals not yet called
  env.sandbox.closeAllModals();
  assert.equal(env.getEl('menu-sheet').inert, true);
  assert.equal(env.getEl('stats-sheet').inert, true);
  env.sandbox.openMenu();
  assert.equal(env.getEl('menu-sheet').inert, false);
  assert.equal(env.getEl('menu-sheet').classList.contains('active'), true);
  const esc = (env.docListeners.keydown || []).find(f => f.toString().includes('Escape'));
  assert.ok(esc, 'Escape handler registered');
  esc({ key: 'Escape' });
  assert.equal(env.getEl('menu-sheet').classList.contains('active'), false);
  assert.equal(env.getEl('menu-sheet').inert, true);
});

// ---------- T11: scroll debounce saves under category at scroll time ----------
await test('scroll save uses category captured at scroll time', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  const handler = env.sandbox._winListeners.scroll;
  assert.ok(handler, 'scroll handler registered');
  env.sandbox.scrollY = 321;
  handler();
  env.ev(`azkarCurrentCat = 'evening'`);
  await sleep(180);
  assert.equal(env.store.get('azkar_scroll_morning'), '321');
  assert.equal(env.store.has('azkar_scroll_evening'), false);
});

// ---------- T12: favorites skip does not fire finish_all haptic ----------
await test('favorites: skipping last item does not fire finish_all pattern', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.ev(`favorites = new Set(['m0'])`);
  env.sandbox.switchTab('favorites');
  env.sandbox.skipZikr('m0');
  const finishAll = [80, 40, 80, 40, 200, 40, 400];
  assert.ok(!env.vibrateCalls.some(c => JSON.stringify(c) === JSON.stringify(finishAll)),
    'vibrate calls: ' + JSON.stringify(env.vibrateCalls));
  await sleep(200);
});

// ---------- T13: exploded storage still initializes ----------
await test('blocked storage: load + DOMContentLoaded init do not throw', async () => {
  const env = makeEnv({ explosiveStorage: true });
  env.fireDOMContentLoaded();
  await sleep(80);
  assert.ok(env.getEl('azkar-list').children.length > 0, 'morning list rendered');
});

// ---------- T14: static pins ----------
await test('static: favicon, inert sheets, keyboard cards, no backtick-share', async () => {
  assert.ok(html.includes('rel="icon"'));
  assert.equal((html.match(/class="bottom-sheet"[^>]*\binert\b/g) || []).length, 2);
  assert.equal((html.match(/class="menu-card" tabindex="0" role="button"/g) || []).length, 5);
  assert.ok(!html.includes('shareZikr(`'));
  assert.ok(html.includes(`shareZikrById('${'${z.id}'}')`) || html.includes("shareZikrById('"));
  assert.equal((html.match(/aria-label=/g) || []).length >= 2, true);
});

// ---------- Second pass (G-series) ----------
await test('G1: wrong-type stored settings/stats/favs sanitized to defaults', async () => {
  const env = makeEnv({ storage: {
    azkar_settings: '{"showTranslation":"no","showTashkeel":0,"enableHaptics":false}',
    azkar_stats: '{"streak":2.7,"totalCompleted":3.9,"todayCompleted":-1,"lastDate":{},"todayDate":42}',
    azkar_favs: '["m0",7,null,"m1"]',
  }});
  assert.equal(env.ev('appSettings.showTranslation'), true);
  assert.equal(env.ev('appSettings.showTashkeel'), true);
  assert.equal(env.ev('appSettings.enableHaptics'), false);
  assert.equal(env.ev('stats.streak'), 2);
  assert.equal(env.ev('stats.totalCompleted'), 3);
  assert.equal(env.ev('stats.todayCompleted'), 0);
  assert.equal(env.ev('stats.lastDate'), null);
  assert.equal(env.ev('stats.todayDate'), null);
  assert.equal(env.ev('favorites.has("m0")'), true);
  assert.equal(env.ev('favorites.size'), 2);
});

await test('G1b: non-object stored settings fall back wholly', async () => {
  const env = makeEnv({ storage: { azkar_settings: '"hello"', azkar_stats: '[1,2]' } });
  assert.equal(env.ev('appSettings.showTranslation'), true);
  assert.equal(env.ev('stats.streak'), 0);
});

await test('G2: corrupt progress types dropped/clamped; tap still works', async () => {
  const today = new Date().toDateString();
  const env = makeEnv({ storage: { [`progress_morning_${today}`]: '5' } });
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  env.sandbox.tapZikr('m0', 1);
  assert.equal(env.ev(`loadProgress('morning').m0`), 0);
  const env2 = makeEnv({ storage: { [`progress_morning_${today}`]: '{"m0":"x","m1":-3,"m2":2.7,"m3":99,"m4":"skip"}' } });
  assert.equal(JSON.stringify(env2.ev(`loadProgress('morning')`)), JSON.stringify({ m2: 2, m3: 3, m4: 'skip' }));
});

await test('G3: font size clamped on init; repeated steps stay clean decimals', async () => {
  for (const [stored, expect] of [['0.1', '0.9rem'], ['99', '2.5rem'], ['abc', '1.2rem']]) {
    const env = makeEnv({ storage: { mizan_font_size: stored } });
    const props = {};
    env.sandbox.document.body.style.setProperty = (k, v) => { props[k] = v; };
    env.fireDOMContentLoaded();
    assert.equal(props['--font-size-azkar'], expect, stored);
  }
  const env = makeEnv();
  for (let i = 0; i < 3; i++) env.sandbox.updateFontSize(0.1);
  assert.equal(env.store.get('mizan_font_size'), '1.5');
});

await test('G4: SVG colors via style var() not presentation attributes', async () => {
  assert.ok(!html.includes('stop-color="var('));
  assert.ok(!html.includes('stroke="var('));
  const env = makeEnv({ storage: { azkar_favs: '["m0"]' } });
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('favorites');
  const kid = env.getEl('azkar-list').children[0];
  assert.ok(kid.innerHTML.includes('style="fill:var(--gold);stroke:var(--gold)"'), kid.innerHTML.slice(0, 300));
  assert.ok(!kid.innerHTML.includes('fill="var('));
});

await test('G5: toast role=status, message as text not HTML', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.showToast('<b>نص</b>');
  const toast = env.getEl('toast-container').children[0];
  assert.equal(toast._attrs.role, 'status');
  const span = toast.children.find(c => c.textContent);
  assert.equal(span.textContent, '<b>نص</b>');
  assert.ok(!toast.innerHTML.includes('<b>نص</b>'));
  assert.ok(toast.innerHTML.includes('style="stroke:var(--emerald)"'));
});

await test('G6: non-abort share failure falls back to clipboard', async () => {
  let written = null;
  const env = makeEnv({ navigator: { vibrate() {}, share: async () => { throw new TypeError('not allowed'); }, clipboard: { writeText: async t => { written = t; } } } });
  env.fireDOMContentLoaded();
  await env.sandbox.shareZikrById('m0');
  assert.ok(written && written.startsWith('الله لا إله إلا هو'), 'written=' + written);
  assert.ok(toastTexts(env).some(t => t.includes('تم نسخ')));
});

await test('G6b: share failure without clipboard toasts failure (not silent)', async () => {
  const env = makeEnv({ navigator: { vibrate() {}, share: async () => { throw new Error('boom'); } } });
  env.fireDOMContentLoaded();
  await env.sandbox.shareZikrById('m0');
  assert.ok(toastTexts(env).some(t => t.includes('تعذر نسخ')));
});

await test('G6c: share abort stays silent, clipboard untouched', async () => {
  let written = null;
  const err = new Error('cancelled'); err.name = 'AbortError';
  const env = makeEnv({ navigator: { vibrate() {}, share: async () => { throw err; }, clipboard: { writeText: async t => { written = t; } } } });
  env.fireDOMContentLoaded();
  await env.sandbox.shareZikrById('m0');
  assert.equal(written, null);
  assert.equal(toastTexts(env).length, 0);
});

await test('G7: Escape cancels pending stats-open; openMenu closes stats sheet', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.openStats();
  env.sandbox.closeAllModals();
  await sleep(180);
  assert.equal(env.getEl('stats-sheet').classList.contains('active'), false);
  env.sandbox.openStats();
  await sleep(180);
  assert.equal(env.getEl('stats-sheet').classList.contains('active'), true);
  env.sandbox.openMenu();
  assert.equal(env.getEl('stats-sheet').classList.contains('active'), false);
  assert.equal(env.getEl('menu-sheet').classList.contains('active'), true);
});

await test('G8: stale tab scroll-restore does not fire after switching away', async () => {
  const env = makeEnv({ storage: { azkar_scroll_evening: '777' } });
  env.fireDOMContentLoaded();
  const calls = [];
  env.sandbox.scrollTo = o => calls.push(o);
  env.sandbox.switchTab('evening');
  env.sandbox.switchTab('sleep');
  await sleep(120);
  assert.ok(!calls.some(c => c.top === 777), JSON.stringify(calls));
  assert.ok(calls.some(c => c.top === 0), JSON.stringify(calls));
});

await test('G8b: auto-scroll to next item cancelled by tab switch', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  const calls = [];
  env.sandbox.scrollTo = o => calls.push(o);
  env.sandbox.tapZikr('m0', 1);
  env.sandbox.switchTab('evening');
  await sleep(250);
  assert.ok(!calls.some(c => c.behavior === 'smooth'), JSON.stringify(calls));
});

await test('G9: reset cancels pending scroll save; done-item stats reversed', async () => {
  const today = new Date().toDateString();
  const env = makeEnv({ storage: { [`progress_morning_${today}`]: '{"m0":0,"m1":"skip"}' } });
  env.fireDOMContentLoaded();
  env.sandbox.confirm = () => true;
  env.ev(`stats = { streak: 1, lastDate: ${JSON.stringify(today)}, totalCompleted: 5, todayCompleted: 2, todayDate: ${JSON.stringify(today)} }`);
  env.sandbox.switchTab('morning');
  const handler = env.sandbox._winListeners.scroll;
  env.sandbox.scrollY = 432;
  handler();
  env.sandbox.resetAzkar('morning');
  await sleep(180);
  assert.equal(env.store.has('azkar_scroll_morning'), false);
  assert.equal(env.ev('stats.totalCompleted'), 4);
  assert.equal(env.ev('stats.todayCompleted'), 1);
  assert.equal(env.store.has(`progress_morning_${today}`), false);
});

await test('G10: blocked-storage writes do not abort UI updates', async () => {
  const env = makeEnv({ explosiveStorage: true });
  env.fireDOMContentLoaded();
  env.sandbox.toggleFav('m0');
  assert.equal(env.ev('favorites.has("m0")'), true);
  env.sandbox.toggleSetting('showTashkeel', false);
  assert.equal(env.ev('appSettings.showTashkeel'), false);
  assert.ok(env.getEl('azkar-list').children.length > 0);
  env.sandbox.saveStats();
  env.sandbox.updateFontSize(0.1);
  env.getEl('theme-toggle').click();
  assert.equal(env.getEl('icon-sun').style.display, 'none');
  assert.equal(env.getEl('icon-moon').style.display, 'block');
});

await test('G11: progress pill reflects whole category while searching', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  env.ev(`currentSearchQuery = 'البقرة'`);
  env.sandbox.renderAzkar('morning');
  assert.equal(env.getEl('azkar-list').children.length, 1);
  assert.equal(env.getEl('azkar-prog-total').textContent, 21);
});

await test('G12/G15: tatweel stripped; search folds hamza variants and spacing', async () => {
  const env = makeEnv();
  assert.equal(env.sandbox.removeTashkeel('اللــه'), 'الله');
  env.fireDOMContentLoaded();
  env.ev(`currentSearchQuery = 'ابراهيم'`);
  env.sandbox.renderAzkar('morning');
  assert.equal(env.getEl('azkar-list').children.length, 1);
  env.ev(`currentSearchQuery = 'بسم  الله'`);
  env.sandbox.renderAzkar('morning');
  assert.equal(env.getEl('azkar-list').children.length, 1);
});

await test('G13: icon-only buttons labelled; toggle focus visible', async () => {
  assert.ok(html.includes('aria-label="المظهر"'));
  assert.ok(html.includes('aria-label="إعادة تعيين"'));
  assert.ok(html.includes(':focus-visible'));
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  const kid = env.getEl('azkar-list').children[0];
  assert.ok(kid.innerHTML.includes('aria-label="مشاركة"'), kid.innerHTML.slice(0, 300));
  assert.ok(kid.innerHTML.includes('aria-label="المفضلة"'));
  assert.ok(kid.innerHTML.includes('aria-label="تخطي"'));
});

// ---------- Third pass (H-series: notifications, README/clean-checkout, security surface) ----------
function seedProgress(env, mode) {
  const today = new Date().toDateString();
  for (const cat of ['morning', 'evening', 'sleep']) {
    const ids = JSON.parse(JSON.stringify(env.ev(`getZikrData('${cat}').map(z => z.id)`)));
    const prog = {};
    if (mode === 'partial') prog[ids[0]] = 0; // first item done, the rest remain
    else for (const id of ids) prog[id] = 0; // complete
    env.store.set(`progress_${cat}_${today}`, JSON.stringify(prog));
  }
}

await test('H1: load reminder fires when progress is partial (not only when empty)', async () => {
  const env = makeEnv({ storage: { azkar_settings: '{"notifications":true}' } });
  seedProgress(env, 'partial');
  env.fireDOMContentLoaded();
  await sleep(700);
  assert.ok(toastTexts(env).some(t => t.includes('لا تنسَ قراءة أذكار')), 'toasts=' + JSON.stringify(toastTexts(env)));
});

await test('H1b: load reminder uses category captured at load, not after a fast switch', async () => {
  const env = makeEnv({ storage: { azkar_settings: '{"notifications":true}' } });
  seedProgress(env, 'partial');
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('favorites'); // within the 500ms reminder delay
  await sleep(700);
  assert.ok(toastTexts(env).some(t => t.includes('لا تنسَ قراءة أذكار')), 'toasts=' + JSON.stringify(toastTexts(env)));
});

await test('H1c: no load reminder when the time-of-day category is complete', async () => {
  const env = makeEnv({ storage: { azkar_settings: '{"notifications":true}' } });
  seedProgress(env, 'complete');
  env.fireDOMContentLoaded();
  await sleep(700);
  assert.ok(!toastTexts(env).some(t => t.includes('لا تنسَ قراءة أذكار')), 'toasts=' + JSON.stringify(toastTexts(env)));
});

await test('H2: enabling reminders claims only the in-app reminder (no scheduled/OS alert)', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.requestNotifications(true);
  const texts = toastTexts(env).join(' | ');
  assert.ok(texts.includes('داخل التطبيق'), 'toast=' + texts);
  assert.ok(!texts.includes('عند دخول وقت الأذكار'), 'toast still promises an alert at azkar time: ' + texts);
  assert.ok(html.includes('التذكير داخل التطبيق'), 'settings label should name the in-app reminder');
  assert.ok(!html.includes('عند دخول وقت الأذكار'));
});

await test('H3: README exists with accurate run and test instructions', async () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('index.html'));
  assert.ok(readme.includes('No build step'));
  assert.ok(readme.includes('python3 -m http.server'));
  assert.ok(readme.includes('node tests/ember-fixes.mjs'));
  assert.ok(readme.toLowerCase().includes('in-app'));
});

await test('H4: clean checkout is one self-contained file (no local/external script refs)', async () => {
  assert.ok(!/<script[^>]+src=/.test(html));
  const localRefs = [...html.matchAll(/(?:src|href)="(?!https?:|data:|#)([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(localRefs, []);
  assert.ok(!/Notification\.requestPermission|new Notification\(|serviceWorker/.test(html));
});

// ---------- Fourth pass (J-series: accessibility — unreachable/unlabelled controls) ----------
await test('J1: settings checkboxes have accessible names matching their visible labels', async () => {
  const expected = {
    'set-trans': 'إظهار الترجمة (Translation)',
    'set-tash': 'إظهار التشكيل',
    'set-hap': 'الاهتزاز عند النقر (Haptics)',
    'set-notif': 'التذكير داخل التطبيق',
  };
  for (const [id, label] of Object.entries(expected)) {
    const line = html.split('\n').find(l => l.includes(`id="${id}"`)) || '';
    assert.ok(line.includes(`aria-label="${label}"`), `${id} line lacks aria-label: ${line.trim()}`);
  }
});

await test('J2: count button names its remaining/total; favourite button exposes pressed state', async () => {
  const env = makeEnv({ storage: { azkar_favs: '["m0"]' } });
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  const kids = env.getEl('azkar-list').children;
  assert.ok(kids[0].innerHTML.includes('aria-label="المتبقي 1 من 1"'), kids[0].innerHTML.slice(0, 400));
  assert.ok(kids[19].innerHTML.includes('aria-label="المتبقي 100 من 100"'), kids[19].innerHTML.slice(0, 400));
  assert.ok(kids[0].innerHTML.includes('aria-pressed="true"'), 'm0 is favourited');
  assert.ok(kids[1].innerHTML.includes('aria-pressed="false"'), 'm1 is not favourited');
});

await test('J3: nav exposes aria-current for the active tab (incl. menu fallback)', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  const byName = n => env.navStubs.find(s => s.onclickAttr.includes(n));
  env.sandbox.switchTab('favorites');
  assert.equal(byName('openMenu').getAttribute('aria-current'), 'true');
  assert.equal(byName('morning').getAttribute('aria-current'), null);
  env.sandbox.switchTab('evening');
  assert.equal(byName('evening').getAttribute('aria-current'), 'true');
  assert.equal(byName('openMenu').getAttribute('aria-current'), null);
});

await test('J4: search toggle exposes aria-expanded/aria-controls and flips state', async () => {
  assert.ok(html.includes('aria-controls="search-panel"'));
  assert.ok(/id="search-toggle"[^>]*aria-expanded="false"/.test(html));
  const env = makeEnv();
  env.fireDOMContentLoaded();
  const btn = env.getEl('search-toggle');
  btn.click();
  assert.equal(btn.getAttribute('aria-expanded'), 'true');
  btn.click();
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
  btn.click(); // reopen, then a tab switch closes the panel and must reset state
  env.sandbox.switchTab('evening');
  assert.equal(btn.getAttribute('aria-expanded'), 'false');
});

await test('J5: keyboard focus is restored to the replacement button after re-render (no steal otherwise)', async () => {
  const env = makeEnv();
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  const focusedTo = [];
  env.sandbox.document.activeElement = { getAttribute: () => "tapZikr('m19', 100)" };
  const origQS = env.sandbox.document.querySelector;
  env.sandbox.document.querySelector = sel => {
    if (sel.includes("tapZikr('m19'")) return { focus() { focusedTo.push(sel); } };
    return origQS.call(env.sandbox.document, sel);
  };
  env.sandbox.tapZikr('m19', 100);
  assert.equal(focusedTo.length, 1, 'replacement count button should be refocused');

  const env2 = makeEnv();
  env2.fireDOMContentLoaded();
  env2.sandbox.switchTab('morning');
  const focused2 = [];
  env2.sandbox.document.activeElement = { getAttribute: () => null }; // e.g. search input
  const origQS2 = env2.sandbox.document.querySelector;
  env2.sandbox.document.querySelector = sel => {
    if (sel.includes('#azkar-list button')) return { focus() { focused2.push(sel); } };
    return origQS2.call(env2.sandbox.document, sel);
  };
  env2.sandbox.tapZikr('m19', 100);
  assert.equal(focused2.length, 0, 'focus outside the list must not be stolen');
});

await test('J6: prefers-reduced-motion disables CSS animation and JS smooth scrolling', async () => {
  assert.ok(html.includes('@media (prefers-reduced-motion: reduce)'));
  const env = makeEnv();
  env.sandbox.matchMedia = () => ({ matches: true });
  env.fireDOMContentLoaded();
  env.sandbox.switchTab('morning');
  const calls = [];
  env.sandbox.scrollTo = o => calls.push(o);
  env.sandbox.tapZikr('m0', 1); // completes m0 -> finish_one -> scrollToNextUnfinished
  await sleep(250);
  assert.ok(calls.some(c => c.behavior === 'auto'), JSON.stringify(calls));
  assert.ok(!calls.some(c => c.behavior === 'smooth'), JSON.stringify(calls));
});

console.log(`\n${passed} passed, ${failures.length} failed`);
failures.forEach(f => console.log('FAILED:', f));
process.exit(failures.length ? 1 : 0);
