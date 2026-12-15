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
