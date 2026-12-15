# Azkar — الأذكار اليومية

A single-file web app (`index.html`) for daily azkar: morning, evening,
and sleep categories, plus after-prayer, travel, waking-up, and
favorites. Tap to count, skip, or undo; search within a category; and
track daily completions and a streak. Settings, favorites, progress,
and stats are stored only in the browser's `localStorage` — there is
no account, backend, or data collection by the app itself.

## Run it

No build step and no dependencies to install: the whole app is the
static file `index.html` (styles, data, and script are inline).

Serve the folder (recommended — clipboard and share work in a secure
context such as `localhost`):

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/> in a browser.

Opening `index.html` directly from disk also works, but clipboard and
share behavior can be restricted outside a secure context. Google
Fonts loads when online; offline, the page falls back to system fonts.

## Settings — what they actually do

- **Translation / tashkeel**: show or hide the translation (for entries
  that carry one) and the vocalization marks.
- **Haptics**: vibration on tap, where the device/browser supports it.
- **In-app reminder**: the only reminder this app sends. If it is on,
  opening the app shows an in-app toast when azkar remain in the
  current time-of-day category. It does not send operating-system
  notifications and does not schedule background alerts or alarms
  while the app is closed.

## Tests

The pinning tests use Node.js built-ins only (no install step):

```sh
node tests/ember-fixes.mjs
```

Run it from the repository root (the folder containing `index.html`).
It loads the real inline script with DOM/storage stubs and prints a
pass/fail count.

## Files

- `index.html` — the entire app.
- `tests/ember-fixes.mjs` — dependency-free pinning tests.
- `CHANGES-EMBER.md` — dated pass-by-pass fix log.
