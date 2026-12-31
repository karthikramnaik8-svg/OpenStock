# OpenStock contributor guide

## Scope and structure

OpenStock is a self-contained browser demo written in HTML, CSS and vanilla JavaScript. Keep all work inside this project. Use original code, neutral artwork and newly generated fictional fixtures. Never import client records, private repositories, credentials, browser data or deployment settings.

- `index.html` defines the shell and application content security policy. `css/app.css` covers desktop, mobile and print.
- `js/inventory.js` implements validation, commands, lot allocation, movements, corrections and analytics. Keep it independent of DOM, network and storage.
- `js/barcode.js` implements EAN-13 calculations, SVG and scanline decoding. `js/scanner.js` owns camera and image lifecycle.
- `js/sample.js` creates the initial fictional catalogue and replays transactions through the business logic.
- `js/storage.js` owns local persistence, schema keys, revision checks and locks.
- `js/app.js` connects navigation and events. `js/ui.js`, `js/dashboard.js` and `js/views.js` render the screens.
- `server.js` serves allowlisted files on loopback. `tests/` contains Node and isolated browser checks.

## Development workflow

1. Use Node 22+ and run `node server.js` from the project root. No dependency install or build is required. Use a separate local port for manual testing to protect existing browser records.
2. Keep business changes in the command layer. Preserve atomic writes, whole units, integer paise, immutable historical bill details, inclusive expiry dates and earliest-expiry-first allocation. Add regression tests for changed rules.
3. Escape user text in all generated markup. Keep camera processing local. Avoid external scripts, remote fonts, telemetry and shared credentials. Treat demo roles as a UI simulation.
4. Run `node --test tests/*.test.js` and `node tests/layouts.js` after changes. Set CHROME_PATH if needed. Test phone and desktop flows, keyboard navigation and print preview when changing layouts. Check physical devices before claiming hardware support.
5. For storage changes, plan a versioned migration and test it against fictional data. Never silently replace an unreadable store.
6. Keep screenshots, local data, logs, exports, browser profiles and secrets outside the project. Do not publish or deploy without explicit approval and a licence decision.
