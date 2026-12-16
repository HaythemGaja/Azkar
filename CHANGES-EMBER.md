# CHANGES-EMBER.md — Azkar perfecting pass (fresh eyes)

Scope read in full: `index.html` (single-file app, 1,008 lines before this
pass). No other source files exist in the repo. No prior test harness,
`package.json`, or build step existed. No commit, push, or remote change
was made (this workspace copy has no `.git`). No emulator was started.

Removals: **none.** No rows, content, or layout were removed or changed.
Row order is unchanged. The only numbering change is that search results
now show their original position number instead of a renumbered one
(fix F10 below).

## Fixes applied (smallest correct change each)

- **F1 — Stale-progress cleanup skipped adjacent keys.**
  `cleanupOldProgress` removed items from `localStorage` while iterating
  it forward by index, so the key after each removed key was skipped and
  survived. Now collects stale keys first, then removes them, inside a
  `try/catch` so blocked storage cannot abort page init.
- **F2 — Corrupt/blocked storage killed the app at load.**
  Top-level `JSON.parse(localStorage.getItem(...))` for settings, stats,
  and favorites threw on any corrupt value (blank app until storage was
  cleared by hand), and a missing settings key silently disabled
  features whose default is on. Added `safeLoad`/`safeGet` guards,
  defaults-merge for stored settings/stats, finite-nonnegative
  sanitizing of stats counters, and an array check for favorites.
  Font-size, theme, and scroll-restore reads use the guarded path too.
  (`loadProgress` already had a guard; unchanged.)
- **F3 — Theme icon wrong on first load in dark mode.**
  Markup defaults showed the moon in dark mode, but the toggle handler
  shows the sun in dark mode, so the icon flipped meaning after the
  first toggle. The dark init branch now sets sun visible / moon hidden,
  matching the toggle handler and the light init branch.
- **F4 — Streak reset to 0 on the day it was re-earned; DST-unsafe diff.**
  `checkAndUpdateStreak` set `streak = 0` when the gap was over one day,
  so completing all azkar after a break displayed a 0 streak. Split
  streaks now restart at 1 (today was completed). The day difference is
  now a calendar-day difference (UTC midnights), so the 25-hour
  fall-back day no longer reads as a two-day gap; the old
  `Math.ceil` over a 25-hour span broke streaks every fall-back.
- **F5 — Stats counted taps, not completions.**
  `tapZikr` incremented `totalCompleted`/`todayCompleted` on every tap,
  so one 100-count zikr added 100, while skips added 0 and undo never
  corrected anything. Counters now increment only when a tap completes
  the item (`p[id] === 0`), and `undoZikr` decrements when undoing a
  completed item (undoing a skip is neutral). Labels read "total azkar /
  today's azkar", i.e. completed items.
- **F6 — Favorites skip fired the all-done haptic.**
  `skipZikr` lacked the `azkarCurrentCat !== 'favorites'` guard that
  `tapZikr` has, so skipping the last favorite vibrated the completion
  pattern even though favorites never show the completion screen.
- **F7 — Share/copy claimed success before copying; crashed without the
  Clipboard API; embedded zikr text in fragile inline handlers.**
  The fallback called `navigator.clipboard.writeText` with no `catch`
  and showed "copied" unconditionally (and threw outright where
  `navigator.clipboard` is undefined). `shareZikr` is now async: the
  copied toast shows only after the write resolves, failures (including
  a missing API) show a failure toast, and share-sheet abort
  (`AbortError`) stays silent. Share buttons now call the new
  `shareZikrById(id)` lookup instead of interpolating raw zikr text
  into a template literal inside `onclick`.
- **F8 — Search could not match plain queries against vocalized text.**
  Filtering did a raw `includes` on fully vocalized strings, so typing
  unvocalized words almost never matched. Both sides now go through
  `removeTashkeel`, and the filter also covers the reference line
  (e.g. searching the surah name works). `removeTashkeel` now also
  strips Quranic combining marks U+06D6–U+06ED (present in the four
  muṣḥaf-style entries, previously left floating in plain mode) and
  folds U+0671 (ٱ) to ا.
- **F9 — Tab switch left a stale search query in the box; menu
  categories showed no active tab.**
  `switchTab` cleared the query variable but not the input's value, so
  reopening search showed old text over an unfiltered list. It now
  clears the input too. For menu categories (`favorites`,
  `after_prayer`, `travel`, `waking_up`) no nav button matched, so no
  tab looked active; the "المزيد" button is now activated as fallback.
- **F10 — Search results were renumbered from 1.**
  Badges now keep the item's original position in its category.
- **F11 — Scroll debounce could save to the wrong category.**
  The 100 ms timeout read `azkarCurrentCat` at fire time, so scrolling
  then switching tabs quickly wrote the old position under the new
  category. The category is now captured at scroll time.
- **F12 — No favicon.** Browsers 404'd `/favicon.ico` and the tab showed
  no icon. Added an inline SVG data-URI icon matching the manifest
  circle.
- **F13 — Keyboard/screen-reader access to sheets.**
  The five menu cards were mouse-only `<div onclick>`; they are now
  focusable (`tabindex`, `role="button"`, Enter/Space activates).
  `Escape` closes open sheets. Closed sheets are `inert`, so their
  controls are no longer tabbable while off-screen. Added `aria-label`
  to the search toggle button and search input.

## Found, not fixed (with mechanism)

- **N1 — Notifications toggle is cosmetic.** `requestNotifications` only
  saves a flag and shows an in-app toast; the file contains no
  `Notification.requestPermission`, no `new Notification`, and no
  service worker. Real notification delivery requires platform
  permission plus scheduled/background machinery — a new feature,
  out of scope for this pass.
- **N2 — PWA installability/offline is absent.** No service worker is
  registered, and the data-URI manifest declares a single 192×192 icon.
  The page works as a normal web page; install prompt and offline
  behavior are effectively unavailable. Adding a service worker file
  would be a new feature.
- **N3 — Streak can be earned trivially, and skips count as completion.**
  Completion is "every item done or skipped" for any category, so
  skipping all items, or completing only the 3-item travel category,
  sets today's streak date. Whether that is intended product semantics
  is ambiguous; no threshold was invented here.
- **N4 — Favorites are isolated per category by design of the ids.**
  The same text exists with different ids per category (morning/evening
  duplicates) and progress is stored per category, so starring or
  completing one copy does not carry to the other. Merging would orphan
  existing stored favorites/progress; left as designed.
- **N5 — Content gaps (content was not changed).** Two entries are
  present only as truncated text ending in "..." (sleep `s1` and
  after-prayer `ap7`, both Ayat al-Kursi). Only 1 of 63 items carries a
  translation/transliteration, so the translation toggle affects a
  single entry. 32 entries have an empty virtue (the evening duplicates
  mostly rely on the morning copies carrying them). Completing any of
  this is content work outside the pass rules.
- **N6 — Dead/unstyled CSS left in place.** `.prayer-bar`/`.prayer-live`
  have no element in the document; `.card-sub` and
  `.azkar-reset-wrapper` are used but have no rules. Zero functional
  impact; removing or styling them was judged layout-risk for no gain.
- **N7 — Pinch zoom disabled.** The viewport meta sets
  `user-scalable=no, maximum-scale=1.0` (accessibility tradeoff). Left
  as the app's deliberate setting rather than silently changing mobile
  behavior.
- **N8 — Time-of-day theme does not roll over on its own.** The 60-second
  clock tick updates the displayed time/date but never re-evaluates the
  category theme; the theme changes on init or tab switch. Auto-switching
  could fight a tab the user opened manually; left.
- **N9 — Storage writes during interaction remain unguarded.** Load-path
  reads are guarded (F2), but `setItem` in save/toggle paths can still
  throw when storage is blocked or full (quota), leaving that tap's
  render stale. Accepted residual; fixing every write site was out of
  proportion to the risk.
- **N10 — First-paint flash.** Markup starts with `data-tod="morning"`
  and no theme attribute; the correct time-of-day/theme apply at
  `DOMContentLoaded`. A pre-paint script was judged out of scope.
- Minor: while searching, the progress pill totals reflect the filtered
  set rather than the whole category. Left; the completion screen is
  correctly suppressed during search.

## Restated clean (checked, no defect)

- Data: 63 items; all ids unique; all counts positive integers.
- The manifest data URI's double-encoding decodes correctly (JSON
  string → icon data URI); not a bug.
- No credentials, keys, or keystores anywhere in the tree (scanned).

## Tests and verification (exact results)

No test harness existed before this pass, so one was created:
`tests/ember-fixes.mjs` (Node built-ins only; loads the real inline
script in a `vm` context with DOM/`localStorage` stubs; 19 tests, one
per fix above).

- Fixed file: **`node tests/ember-fixes.mjs` (from `Azkar/`) →
  19 passed, 0 failed** (Node v24.21.0 on this machine).
- Original file, same harness: **0 passed, 19 failed** — each test pins
  an old defect (the 3 share tests also reference the new
  `shareZikrById` helper, which the original lacks).
- `node --check` on the extracted inline script: OK (1 script block).
- Static serve check (Python `http.server` on localhost, fetched and
  shut down in the same probe): `GET /index.html` → **200**, 78,958
  bytes, title and script present.
- Size after fixes: 1,064 lines (was 1,008). CRLF line endings preserved.

## Unverified, plainly

- No browser was opened and no emulator started (per orders): layout,
  RTL toggle motion, sheet transitions, and safe-area rendering were
  **not** visually checked.
- Real-device paths untested: haptics, `navigator.share`/Clipboard in
  real browsers, PWA install, Hijri date output across browsers (the
  `Intl` islamic-calendar call has a catch fallback), and storage in
  real private-browsing modes.
- Google Fonts requires network access; offline fallback appearance
  unverified.
- There is no build to run: nothing to compile (single static HTML
  file), so "build passes" means the syntax, serve, and harness checks
  above — nothing more is claimed.

---

# Second fresh-eyes pass (appended; first-pass F1–F13 above were not redone)

Scope: `index.html` re-read in full as it stood after the first pass
(1,064 lines), plus `tests/ember-fixes.mjs`. Baseline first: the
first-pass harness still passed **19 passed, 0 failed** before any
second-pass edit. New pinning tests were added and run against the
unfixed file first (authentic failures observed, see Tests), then the
fixes below were applied.

Removals: **none.** No rows, content, or layout were removed or changed.
Row order is unchanged. No data values were edited.

## Fixes applied (smallest correct change each)

- **G1 — Stored settings/stats/favorites type confusion survived F2.**
  F2 merged defaults but kept wrong-typed stored values: a string
  `"no"` for `showTranslation` stayed truthy-string, fractional counters
  like `2.7` passed the finite check and rendered as-is, an object
  `lastDate` produced `Invalid Date` → `diffDays = NaN` in the streak
  check, and non-string favorite ids were kept forever. Stored
  settings/stats that are not plain objects now fall back wholly;
  boolean settings with non-boolean stored values revert to defaults;
  counters are floored; `lastDate`/`todayDate` must be `null` or a
  parseable date string; favorites keep strings only.
- **G2 — Valid-JSON, wrong-type progress silently killed taps.**
  `loadProgress` only guarded `JSON.parse` errors. A stored `5` or
  `[...]` was returned as-is; assigning `p[id]` on a number primitive is
  a silent no-op in sloppy mode, so every tap appeared dead and nothing
  ever healed it. Per-value garbage (`"x"`, `-3`, `2.7`, `99` on a
  3-count item) rendered as literal broken counts. `loadProgress` now
  requires a plain object and keeps only `'skip'` or finite numbers ≥ 0,
  floored and clamped to the item's count.
- **G3 — Font size init never clamped; steps accumulated float error.**
  `initSettingsUI` applied the stored value raw (`0.1` → `0.1rem`,
  `99` → `99rem`) while only `updateFontSize` clamped, and repeated
  ±0.1 steps stored values like `1.3000000000000003`. Init now clamps to
  [0.9, 2.5] like the stepper, and both paths round to one decimal.
- **G4 — `var()` in SVG presentation attributes never resolves.**
  Browsers do not resolve CSS variables in presentation attributes, so
  `stroke="var(--emerald)"` (toast icon), `stop-color="var(--…)"`
  (completion checkmark gradient), and the favorite star's
  `fill="var(--gold)"`/`stroke="var(--gold)"` (injected by template)
  fell back to default black/auto instead of the theme colors. All
  three now use `style="…:var(--…)"`, which resolves everywhere. No
  geometry or layout change; only the intended colors now render.
- **G5 — Toast message was interpolated into `innerHTML`; toasts were
  silent to screen readers.** `showToast` built
  `` `<span>${message}</span>` `` as HTML (safe only because every
  caller passes a constant today) and had no live region. The message
  is now a `span` filled via `textContent`, and the toast carries
  `role="status"`. The three first-pass share tests were updated to
  read the span text (intent unchanged; see Tests note).
- **G6 — Non-abort share-sheet failure was silent.** F7 made the
  clipboard branch honest, but when `navigator.share` existed and
  rejected with anything except `AbortError` (e.g. `TypeError` when
  share is disallowed), the tap produced only a `console.error` — no
  clipboard fallback, no toast. Share rejection now falls through to
  the clipboard attempt and then the failure toast; `AbortError` still
  returns silently (pinned by G6c, which passes before and after).
- **G7 — Stats sheet could open after Escape; sheets could stack.**
  `openStats` deferred opening by 100 ms, but `closeAllModals` did not
  cancel that timer, so Escape inside the window was overruled 100 ms
  later. `openMenu` also never closed the stats sheet (asymmetric with
  `openStats`). The pending timer is now stored and cleared in
  `closeAllModals`, and `openMenu` closes other sheets first.
- **G8 — Two delayed scroll actions fired in the wrong category.**
  (a) `switchTab`'s 50 ms scroll-restore ran even after switching away
  again, scrolling the new tab to the old tab's saved position.
  (b) `scrollToNextUnfinished`'s 150 ms timer likewise scrolled
  whatever category was current when it fired. Both now capture the
  category at schedule time and no-op if it is no longer current (same
  pattern as F11).
- **G9 — Reset resurrected its scroll save and kept erased completions
  in the stats.** `resetAzkar` removed `azkar_scroll_<cat>`, but a
  scroll-save timeout scheduled up to 100 ms earlier still fired
  afterwards and wrote the position back. It also left stats untouched,
  breaking F5's invariant on this path: complete items, reset the
  category, complete them again, and the same items counted twice
  (undo decrements, reset did not). Reset now clears the pending
  scroll-save timeout and decrements total/today counters by the number
  of done items being wiped (skips were never counted and stay neutral;
  the streak credit for today is not revoked, matching undo).
- **G10 — Blocked-storage writes aborted half-finished UI updates.**
  Several `setItem` calls sat before their UI work, so a throw (private
  mode, quota) left partial state: the theme toggle flipped
  `data-theme` but never swapped icons or the meta color; settings and
  favorite toggles mutated in-memory state but never re-rendered. A
  `safeSet` guard now covers those write sites (settings, favorites,
  stats, font size, scroll save, theme). `saveProgress` and the reset
  `removeItem` calls are deliberately still unguarded — see N11.
- **G11 — Progress pill showed filtered-set totals while searching**
  (the first pass noted this as "minor" and left it). Searching
  `البقرة` in the morning showed `0/1` instead of `0/21`. The pill now
  always reflects the whole category; the completion screen remains
  suppressed during search, as before.
- **G12 — Tatweel broke search and plain mode; hamza variants and
  spacing were not folded for matching.** `removeTashkeel` now also
  strips U+0640 (tatweel, common in copied text; no shipped entry
  contains it, so this fixes matching of pasted queries). Search
  matching additionally folds `أإآ→ا`, `ؤ→و`, `ئ→ي`, `ى→ي`, `ة→ه` and
  collapses whitespace on both sides (`normalizeForSearch`), so e.g.
  `ابراهيم` matches `إبراهيم` (m11). Display text and shared text are
  untouched — folding applies to matching only.
- **G13 — Icon-only buttons had no accessible name beyond `title`;
  settings toggles had no visible keyboard focus.** The theme toggle,
  header reset, and the rendered share/favorite/skip buttons now carry
  `aria-label`, and `.toggle-switch input:focus-visible + .slider`
  draws a gold outline (the input itself is 0×0 transparent, so focus
  was previously invisible). No visual change when not focused.

## Found, not fixed (with mechanism)

First-pass N1–N10 stand unchanged and were not redone (cosmetic
notifications toggle, no PWA offline support, trivially earnable
streaks, per-category favorites/progress isolation, content gaps, dead
CSS, pinch-zoom disabled, no automatic theme rollover on its own,
unguarded interaction writes in part, first-paint flash). New items:

- **N11 — `saveProgress` and reset `removeItem` remain unguarded, on
  purpose (narrows N9).** Progress is re-read from storage on every
  render/tap, unlike settings/stats/favorites which live in variables.
  Guarding `saveProgress` would let a tap count stats and fire haptics
  while the progress write silently vanished, then double-count on the
  next tap; unguarded, the tap fails consistently with nothing applied.
  Same reasoning for the reset removals. A correct fix needs an
  in-memory progress cache — a redesign beyond this pass.
- **N12 — Day rollover while the page stays open.** Progress keys embed
  `toDateString()` evaluated at render time, and `cleanupOldProgress`
  runs only at load, so a page left open past midnight keeps showing
  yesterday's progress until reload, and the streak is only ever
  credited from the completion render. Stats self-correct on the next
  completion tap (`todayDate` check). Needs a midnight watcher or
  reload-on-date-change policy; not invented here.
- **N13 — No `apple-touch-icon`.** iOS home-screen installs fall back
  to a screenshot or generic glyph. A proper icon needs a PNG asset,
  which is new content (see N2); the inline SVG favicon (F12) does not
  serve iOS.
- **N14 — Auto-scroll offset is a fixed 160 px.** With the search panel
  open, the panel (~60 px under the top bar) can cover the scrolled-to
  item's top. Visual only; unverified without a browser (see below).
- **N15 — Toasts stack without a cap.** Repeated share taps or toggles
  can pile up multiple 4-second toasts. Cosmetic; a cap would need a
  queueing/dismiss policy, not invented here.
- Restated from N4 with a second-pass consequence now handled partly
  by G9: the same text completed in its home category and again from
  Favorites counts twice, because progress namespaces are per category.
  Reset now reverses each namespace symmetrically; merging namespaces
  was judged out of scope (would orphan stored progress).

## Restated clean (checked this pass, no defect)

- Data re-verified by probe: 63 items (m21/e21/s7/w3/ap8/t3), all ids
  unique, all counts positive integers, no `<`, `>`, or `&` in any text
  field (so the `innerHTML` render sink has no live payload today).
- No credentials, keys, or keystores anywhere in the tree (re-scanned).
- The manifest data URI's double-encoding still decodes correctly
  (first-pass finding stands). CRLF line endings preserved: the file
  is still uniformly CRLF with zero bare LF lines.

## Tests and verification (exact results)

The harness `tests/ember-fixes.mjs` gained a `toastTexts` helper and
17 second-pass tests (G1, G1b, G2, G3, G4, G5, G6, G6b, G6c, G7, G8,
G8b, G9, G10, G11, G12/G15, G13), pinning every fix above. The three
first-pass share tests now read toast text via the helper (span
`textContent`, falling back to `innerHTML`): same assertions, new
mechanism from G5. Observed sequence on this machine (Node v24.21.0):

- Baseline before second-pass edits: **19 passed, 0 failed**.
- Extended harness against the unfixed (post-first-pass) file, run
  before any fix and re-run afterwards from a saved copy:
  **21 passed, 15 failed** — the 15 failures are exactly the G-defect
  pins; G1b and G6c are regression pins that pass on both files.
- Fixed file: **`node tests/ember-fixes.mjs` (from `Azkar/`) →
  36 passed, 0 failed**.
- `node --check` on the extracted inline script: OK (1 script block).
- Static serve check (Python `http.server` on localhost, fetched and
  shut down in the same probe): `GET /index.html` → **200**, 81,883
  bytes, title and script present.
- Size after fixes: 1,115 lines (was 1,064; diff +91/−40 lines).
  CRLF preserved throughout (0 bare LF).

## Unverified, plainly

- No browser was opened and no emulator started (per orders): layout,
  RTL toggle motion, sheet transitions, safe-area rendering, and the
  N14 offset question were **not** visually checked. The G4 color fix
  is verified at the markup level (no `var()` presentation attributes
  remain; star/toast/gradient now use `style=`) plus the established
  browser behavior, not by pixels.
- Real-device paths untested: haptics, `navigator.share`/Clipboard in
  real browsers (harness stubs them, including rejection shapes),
  PWA install, Hijri date output across browsers, and storage in real
  private-browsing modes (harness uses a throwing stub only).
- Google Fonts requires network access; offline fallback appearance
  unverified.
- There is still no build to run: nothing to compile (single static
  HTML file), so "build passes" means the syntax, serve, and harness
  checks above — nothing more is claimed.

---

# Third targeted pass (appended; pass 1 F1–F13 and pass 2 G1–G13 above were not redone)

Scope, per the Dec 15 plan's targeted lane only: clean-checkout
buildability, README accuracy, and security (exported-component
surface, notification/alarm correctness). `index.html` re-read in
full as it stood after pass 2 (1,115 lines), plus
`tests/ember-fixes.mjs` and a clean-copy probe. Baseline first: the
pass-2 harness still passed **36 passed, 0 failed** before any
pass-3 edit. New pinning tests were added and run against the
unfixed file first (authentic failures observed, see Tests), then
the fixes below were applied.

Removals: **none.** No rows, layout, or data values were removed or
changed, and row order is unchanged. Two user-visible strings were
corrected (H2) and disclosed here; `README.md` was added (H3) —
documentation only, no app code.

## Fixes applied (smallest correct change each)

- **H1 — Load reminder never fired once any azkar were done.**
  When the in-app reminder was enabled, the load-time reminder
  checked `Object.keys(p).length === 0`, so a single done or skipped
  item (e.g. `{"m0":0}` with 20 morning azkar remaining) suppressed
  it for the whole day. It now fires unless every item in the
  category is done or skipped (`p[id] === 0 || p[id] === 'skip'`
  for all items, the same completion test `renderAzkar` uses);
  progress is still re-read inside the 500 ms timeout, so finishing
  the last item in that window still suppresses it. The category
  is also captured at load (`reminderCat`, set after
  `switchTab(initialTod)`), so switching tabs within the 500 ms
  window no longer suppresses the reminder (switch to favorites)
  or renames it to the new tab — the same capture pattern as G8.
- **H2 — Enabling reminders promised a scheduled alert that does
  not exist.** The success toast read "سيتم تنبيهك عند دخول وقت
  الأذكار" ("you will be alerted when azkar time enters") and the
  settings row was labelled "تفعيل الإشعارات والتذكير" (enable
  notifications). The file contains no
  `Notification.requestPermission`, no `new Notification`, and no
  service worker (grep: 0 matches); the only timer besides UI
  delays is the 60-second clock *display* tick. Nothing is
  scheduled at any azkar time, and nothing can alert while the page
  is closed. The toast and the row label now say what is true —
  "التذكير داخل التطبيق" (in-app reminder): a toast on opening the
  app when azkar remain (H1). No notification machinery was added;
  that residual stays found-not-fixed below.
- **H3 — No README: a clean checkout gave no run instructions.**
  The tree held only `index.html`, this log, and `tests/`; a user
  landing on the repo could not tell that nothing needs building
  or installing. Added `README.md` stating exactly that (no build
  step, static serve via `python3 -m http.server 8000`, or open
  `index.html` directly), the real test command
  (`node tests/ember-fixes.mjs`, built-ins only), what each setting
  actually does, and the H2 reminder scope (in-app only; no
  operating-system notifications, no background alarms). Every
  README claim was checked against the code (categories from
  `AZKAR_DATA`, translation toggle "for entries that carry one",
  haptics guarded by `navigator.vibrate`, fonts with offline
  fallbacks, clipboard/share gated to secure contexts).

## Found, not fixed (with mechanism)

Pass-1 N1–N10 and pass-2 N11–N15 otherwise stand unchanged and were
not redone. H1/H2 narrow N1 only (its logic and wording were wrong;
its missing-machinery half remains):

- **N1 residual — Still no OS/background notifications or alarms.**
  With H2 the UI no longer claims otherwise, and the in-app load
  reminder (H1) is real while the page is opened. Delivering an
  OS notification (permission request plus, on Chrome/Android, a
  service-worker registration to show it) or a scheduled alert
  while the page is closed would be new platform machinery — a
  feature, out of scope for a targeted pass.
- **N16 — Latent `innerHTML` sink in the render template, no live
  payload.** `renderAzkar` interpolates shipped data fields
  (`text`, `ref`, `virtue`, `translation`, `transliteration`) and
  ids into `innerHTML` (including single-quoted `onclick`
  arguments). Pass-3 probe re-verified all 63 items: no `<`, `>`,
  `&`, `"`, `'`, or template markers in any of those fields, ids
  all match `^[a-z]+\d+$` and are unique, counts are positive
  integers. No stored or user-typed string reaches the sink
  (progress values are clamped numbers/`'skip'` per G2, favorites
  are only membership-tested, settings are booleans, the search
  query is never rendered as HTML, toast text is `textContent`
  per G5). So nothing a user can actually hit today; the sink
  would only become live if a maintainer edited the data to
  include markup characters. Escaping the whole render path was
  rejected under the pass bar (theoretical, not reachable from
  real data) — recorded here so a future data edit re-checks it.

## Restated clean (checked this pass, no defect)

- **Clean-checkout buildability:** the app is one self-contained
  file — 1 inline `<script>`, no external script, zero local
  `src`/`href` references (probe: every reference is `https:` fonts
  or a `data:` URI). A clean copy containing only `index.html`,
  `README.md`, and `tests/` passed the full harness and served
  `200` (see Tests). Nothing to install or compile; `tests/`
  uses Node built-ins only and loads `../index.html` relatively.
- **Exported-surface analogue:** there is no `AndroidManifest`
  or native component in this tree (single HTML file). The web
  analogue — inline handlers and globals — was enumerated: 23
  distinct inline handler strings, all static literals or
  `${z.id}`/`${pVal}` from the verified data above;
  `window.tapZikr`/`skipZikr`/`undoZikr`/`resetAzkar` plus classic
  script function declarations are reachable only by same-origin
  script, and no external script is loaded. Pattern grep for
  `eval(`, `fetch(`, `XMLHttpRequest`, `WebSocket`,
  `postMessage`, `document.write`, `new Notification`,
  `serviceWorker`: **0 matches**.
- **Manifest:** data-URI manifest still decodes to valid JSON
  (double-encoding noted in pass 1 stands); icon SVG decodes;
  `start_url` is `.`. Installability limits remain as pass-1 N2.
- **Secrets:** pattern scan (api keys, passwords, private-key
  headers, token prefixes) over `index.html` and the harness:
  no matches. The app stores no credentials; its `localStorage`
  keys are settings/stats/favorites/progress/scroll/theme/font.
- CRLF preserved: still uniformly CRLF (1,117 CRLF, 0 bare LF).

## Tests and verification (exact results)

The harness gained a `seedProgress` helper and 6 third-pass tests
(H1, H1b, H1c, H2, H3, H4), pinning every fix above; H1c and H4 are
regression pins that pass before and after. Observed sequence on
this machine (Node v24.21.0):

- Baseline before pass-3 edits: **36 passed, 0 failed**.
- Extended harness against the unfixed (post-pass-2) file, run
  before any fix: **38 passed, 4 failed** — H1/H1b (`toasts=[]`
  with partial progress), H2 (toast text was the old
  "عند دخول وقت الأذكار" promise), H3 (`ENOENT` README.md).
- Fixed file: **`node tests/ember-fixes.mjs` (from `Azkar/`) →
  42 passed, 0 failed**.
- `node --check` on the extracted inline script: OK (1 script
  block).
- Clean-copy check (`/tmp`, only `index.html` + `README.md` +
  `tests/`): **42 passed, 0 failed**. Static serve of that copy:
  `GET /` and `/index.html` → **200**, 82,059 bytes; `/README.md`
  → **200**, 1,942 bytes.
- Size after fixes: 1,117 lines (was 1,115), 82,059 bytes (was
  81,883). CRLF preserved throughout (0 bare LF).

## Unverified, plainly

- No browser was opened and no emulator started (per orders):
  the H1/H2 strings and reminder timing were verified through the
  harness stubs only, not by pixels or a real `localStorage`.
- Opening `index.html` via `file://` was not browser-tested; the
  README recommends serving over `localhost` for
  clipboard/share. Real-device share/clipboard and haptics remain
  as pass-2 stated.
- Google Fonts requires network access; offline fallback
  appearance unverified (unchanged from passes 1–2).
- There is still no build to run: nothing to compile (single
  static HTML file), so "build passes" means the syntax, serve,
  clean-copy, and harness checks above — nothing more is claimed.

---

# Fourth pass — performance and accessibility only (appended; passes 1–3 F/G/H above were not redone)

Scope per the Dec 15 plan bar and this pass's order: NEW theme only —
performance and accessibility, and only *measurable waste or unreachable
controls*, evidence first. `index.html` re-read in full as it stood
after pass 3 (1,117 lines). Baseline first: the pass-3 harness still
passed **42 passed, 0 failed** before any pass-4 edit. Evidence was
probed before fixing (probe kept outside the tree at
`~/azkar-p4-probe.mjs`): a static enumeration of every interactive
element and its accessible name/state, computed WCAG contrast ratios,
measured CSS target sizes, and Node timing benches for the suspected
hot spots. New pinning tests were added and run against the unfixed
file first (authentic failures observed, see Tests), then the fixes
below were applied.

Removals: **none.** No rows, content, or layout were removed or
changed, and row order is unchanged. No visible text changed: every
fix is an ARIA attribute, a focus restoration, or behaviour gated on
the user's own reduced-motion setting. Default rendering for a user
who has not set reduced motion is pixel-identical (failure to verify
pixels is stated under Unverified).

## Fixes applied (smallest correct change each)

- **J1 — The four settings checkboxes had no accessible name.**
  Each row is `<span>visible label</span><label><input …><span
  class="slider"></span></label>`: the text span is a sibling (no
  `for=`, not inside the label), and the wrapping label contains only
  the empty slider span, so each checkbox's accessible name computed
  to `""` (probe: label-for matches 0; no `aria-label` on any of the
  four inputs at lines 421/425/429/433). Keyboard/screen-reader users
  landed on four nameless checkboxes (the G13 slider outline shows
  *that* something is focused, never *which* setting). Each input now
  carries `aria-label` set to its exact visible label text.
- **J2 — Count button named only "✓"/"×N"; favourite state was
  colour-only.** The primary action of every item (`tapZikr`
  button) had no `aria-label` (template line 927), so assistive tech
  announced a checkmark or "×100" with no purpose and no progress.
  It now carries `aria-label="المتبقي {remaining} من {count}"`
  (visible glyph unchanged). The favourite toggle conveyed its state
  solely by star fill (`var(--gold)` vs `none`); it now also carries
  `aria-pressed="true|false"`.
- **J3 — Active nav tab was colour-only.** `switchTab` marked the
  current tab with the `.active` class alone (`aria-current`
  occurrences: 0). It now clears `aria-current` from all nav items
  and sets `aria-current="true"` on the active one, including the
  "المزيد" fallback for menu categories (F9).
- **J4 — Search toggle did not expose its state.** The button had
  `aria-label` (F13) but no `aria-expanded`/`aria-controls` (0
  occurrences), and `switchTab` closed the panel without any state
  update. The markup now declares `aria-expanded="false"
  aria-controls="search-panel"`; the toggle handler flips the
  attribute with the panel, and `switchTab` resets it to `"false"`
  when it hides the panel.
- **J5 — Every tap/skip/undo/favourite destroyed keyboard focus.**
  `renderAzkar` clears the list with `innerHTML = ''` and rebuilds
  every button, and all four handlers end in `renderAzkar(...)`, so
  activating a list button by keyboard dropped focus to `<body>`
  (probe: 0 `activeElement` references in the file). Reaching the
  morning count button for m19 by Tab takes roughly 59 presses
  (~3 buttons per preceding item); a 100-count zikr therefore needed
  ~100 full tab-throughs — unreachable in practice. `renderAzkar`
  now captures the focused button's action signature
  (`tapZikr|skipZikr|undoZikr|toggleFav|shareZikrById` + id) before
  clearing, and `restoreListFocus` refocuses the equivalent button
  after rebuilding (same action, or its undo counterpart once the
  item flips state; on the completion screen, the reset button when
  no list button matches). Focus outside the list is untouched —
  the search input and settings checkboxes have no matching
  `onclick`, so signatures stay null and nothing is stolen (pinned
  by J5's second half).
- **J6 — `prefers-reduced-motion` was ignored.** Probe: 0 matches,
  against 2 `@keyframes`, 25 `transition:` declarations (including
  the bottom-sheet spring overshoot), and two JS `behavior:
  'smooth'` scrolls. A `@media (prefers-reduced-motion: reduce)`
  block now collapses transition/animation durations, and both
  smooth scrolls (`scrollToNextUnfinished`, reset) fall back to
  `'auto'` when `window.matchMedia?.('(prefers-reduced-motion:
  reduce)')?.matches` (guarded, so stub/older environments keep
  smooth). Nothing changes for users who have not set it.

## Performance — probed, nothing cleared the bar, no perf code changed

Benches are Node v24.21.0 on this machine (desktop; a phone is slower
in absolute terms but the same order of magnitude applies at this
app's scale — at most 63 items, 21 per category):

- **Clock `Intl` construction**: constructing the Hijri
  `Intl.DateTimeFormat` + formatting costs ~139–158 µs/op vs ~2.4–2.7
  µs/op for a cached formatter (two probe runs). Real waste in
  relative terms, but it happens once per 60-second tick, saving
  ~0.15 ms/min — below the user-hittable bar. Not changed.
- **`getAllAzkarFlat()` / counts-map rebuild**: spreading the 63-item
  flat array costs ~1.7 µs/op; `loadProgress`'s id→count map build
  ~5.4 µs/op, and a tap calls it twice (~11 µs/tap). A precomputed map
  would save microseconds nobody can feel. Not changed.
- **Search normalization per keystroke**: ~174 µs to normalize all 21
  morning texts vs ~1.8 µs against precomputed haystacks — 0.17 ms
  per keystroke on desktop. Not changed.
- **JSON parse per tap**: ~0.4 µs. Not a factor.
- **Fonts**: family use is JetBrains Mono 9 stylesheet refs (time,
  badges, pill, stats), Noto Naskh Arabic 7, Crimson Pro 1 (the
  `.azkar-transliteration` class, on exactly 1 of 63 entries). Font
  files are fetched lazily per used style/unicode subset and
  `display=swap` is already set; trimming Crimson's unused upright
  axes would save only CSS bytes in the one shared render-blocking
  stylesheet, while dropping Crimson would visibly change m0's
  transliteration typeface. No measurable network gain; not changed.
- **Full-list re-render per tap** is the largest algorithmic waste
  (21 nodes rebuilt per category render, up to 63 in Favorites).
  The real fix — updating only the changed item — needs a real DOM
  to verify focus/scroll behaviour safely; the harness stubs do not
  parse `innerHTML`, and no browser was opened (per orders, as in
  passes 1–3). Recorded below instead of shipping unverifiable
  surgery; J5 removes its worst user-visible consequence (focus
  loss) without changing the render strategy.

## Found, not fixed (with mechanism)

Pass-1 N1–N10, pass-2 N11–N15, and pass-3 N16 stand unchanged and
were not redone. New items:

- **N17 — Light-theme small gold text fails WCAG AA contrast
  (computed, not sampled).** Relative-luminance ratios from the CSS
  hex values: morning-light gold `#D97706` on `#F8FAFC` = 3.04:1 and
  on the badge surface `#F1F5F9` = 2.91:1; evening-light `#EA580C`
  = 3.35:1 / 3.11:1 — against the 4.5:1 needed for normal text (the
  0.75rem badge and 0.85rem virtue lines are normal-size text).
  `--gold-light` as small text (transliteration) is worse:
  `#FBBF24` on `#F8FAFC` = 1.60:1, `#A78BFA` on `#F5F3FF` = 2.48:1,
  the latter failing even the 3:1 large-text floor at the light end
  of `gradient-text` headings. Dark themes pass (gold 8.70:1 and
  6.30:1; secondary text 6.35:1). Separately, `.azkar-item.skipped`
  at `opacity: 0.4` blends the zikr text to an effective 3.67:1
  (done at 0.6 reaches 6.88:1 and passes). Mechanism preventing a
  smallest-change fix: one `--gold`/`--gold-light` token feeds small
  text, large gradient headings, and button gradients alike, so
  retuning it recolours every gold surface — a design decision.
  Passing shades exist (probe: `#B45309` = 4.80:1/4.58:1,
  `#C2410C` = 4.88:1; skipped at 0.55 would reach 5.94:1); left for
  that decision, not silently restyled here.
- **N18 — Sheets are not dialogs for keyboard/screen-reader users.**
  Neither sheet has `role="dialog"`/`aria-modal` (0 occurrences),
  opening one neither moves focus into it nor traps Tab (background
  top-bar and list controls stay tabbable behind the overlay;
  `inert` applies only while closed), and closing does not return
  focus to the trigger. A correct fix is a focus-trap + return-focus
  policy; adding `aria-modal` without the trap would misdescribe the
  behaviour. Left.
- **N19 — Touch targets below the 44px guideline (measured CSS).**
  `.tool-btn` 34×34, `.icon-btn` 40×40 (36×36 at ≤380px),
  `.azkar-skip-btn` 40×40 (36×36 small), `.toggle-switch` 48×26;
  only `.azkar-count-btn` (64/54px) meets it. Enlarging them is a
  layout change, excluded by this pass's rules. Left.
- **N20 — `gradient-text` under forced-colors (inferred, not
  browser-verified).** Headings/time/streak use
  `background-clip: text` with `-webkit-text-fill-color:
  transparent`; grep `forced-colors` = 0. Under Windows forced
  colors the clipped background is stripped, leaving transparent-fill
  text at risk of invisibility. Remediation needs a forced-color
  override palette (design). Left.
- **N21 — Incremental list updates (performance).** See the
  Performance section: full re-render per tap is real but small at
  this scale (≤63 nodes) and cannot be pinned safely without a real
  DOM. Left until it can be browser-verified.
- Pass-1 **N7 re-checked** under this pass's accessibility theme and
  left standing as the pass-1 decision: pinch zoom stays disabled
  (`maximum-scale=1.0, user-scalable=no`); the A+/A− stepper scales
  zikr text only, a partial alternative. Not redone here.

## Restated clean (checked this pass, no defect)

- **Focus visibility for sighted keyboard users**: no stylesheet
  rule removes outlines from native buttons (grep `outline`: only
  `.search-input`, which substitutes a `:focus` border + shadow,
  and the G13 toggle `:focus-visible` rule), so UA focus outlines
  remain on buttons, nav items, and menu cards.
- **Live announcements**: toasts already carry `role="status"`
  (G5); the clock text is deliberately not a live region, so the
  per-minute updates stay silent.
- **Hidden search input** is `display: none` via `.hidden`, hence
  out of the tab order while closed; scroll listener is passive
  and debounced (passes 1–2).
- No credentials, keys, or keystores anywhere in the tree
  (pattern scan over `index.html` and the harness: no matches).

## Tests and verification (exact results)

The harness `tests/ember-fixes.mjs` gained a `removeAttribute` stub
and 6 fourth-pass tests (J1–J6), pinning every fix above. J5 pins
the restore logic at the same stub level as the rest of the harness
(patched `document.activeElement`/`querySelector`), including the
no-steal case. Observed sequence on this machine (Node v24.21.0):

- Baseline before pass-4 edits: **42 passed, 0 failed**.
- Extended harness against the unfixed (post-pass-3) file, run
  before any fix and re-run afterwards from a saved copy:
  **42 passed, 6 failed** — the failures are exactly J1–J6.
- Fixed file: **`node tests/ember-fixes.mjs` (from `Azkar/`) →
  48 passed, 0 failed** (run after the fixes and again after the
  pre-fix-copy verification restore).
- `node --check` on the extracted inline script: OK (1 script block).
- Static serve check (Python `http.server` on localhost, fetched
  and shut down in the same probe): `GET /index.html` → **200**,
  84,202 bytes; `GET /README.md` → **200**, 1,942 bytes.
- Size after fixes: 1,145 lines (was 1,117; diff +41/−13 lines),
  84,202 bytes (was 82,059). CRLF preserved throughout (1,145 CRLF,
  0 bare LF).

## Unverified, plainly

- No browser was opened and no emulator started (per orders, as in
  passes 1–3): J5's focus restoration is verified at the logic
  level by the harness stubs only — real-browser focus behaviour
  (including Safari's click-does-not-focus quirk and any
  `:focus-visible` outline after programmatic refocus), screen-
  reader announcements of the new labels/states, reduced-motion
  rendering, and sheet transitions were **not** observed by pixels
  or a real assistive technology.
- Contrast ratios in N17 are computed from the CSS hex values by
  the WCAG luminance formula, not sampled from rendered pixels;
  gradient-text ratios vary along the gradient.
- Benchmarks are Node-on-desktop timings; phone timings will differ
  in absolute terms. Font loading behaviour offline remains as
  stated in passes 1–3.
- There is still no build to run: nothing to compile (single static
  HTML file), so "build passes" means the syntax, serve, and
  harness checks above — nothing more is claimed.
