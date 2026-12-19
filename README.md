# Portfolio Website

A monochrome brutalist retro-tech personal portfolio and interactive web playground built with vanilla HTML5, CSS3, and ES6+ JavaScript.

## Features

### Pages
- **Home** (`index.html`) — Dual-mode `[ PRO | PERSONAL ]` hub with top-right mode toggle (`/` default Pro, `/?mode=personal` deep link), in-page brutalist Contact Modal (`COPY` email + native `mailto:` draft composer), `Working With Now` active tech stack & 2-chapter Career Ledger (`PRO`), Stoic quotes + live `Librī` Nightstand + compact `Artēs & Litterae` teaser + Personal Builds (`PERSONAL`), and live Recently Committed GitHub repos in both modes.
- **Artēs & Litterae** (`portfolio.html`) — Monochrome art showcase (`Artēs`) with responsive WebP thumbnails, keyboard-accessible brutalist lightbox, and random classic poetry (`#litterae`).
- **Librī** (`books.html`) — 2D E-Ink Reader Desk + searchable Unified Book Ledger, Collection Balance bar, Open Library dossier modal, and Xteink/CrossPoint reading progress sync.
- **Coding** (`coding.html`) — GitHub profile stats, 30-day musical contribution graph, GitHub Language Footprint bar, pinned Xteink X4 Pro wireless sync case study, and repository cards.
- **Custom 404** (`404.html`) — Monochrome fallback page for missing GitHub Pages routes with dynamic subpath `<base>` resolution.

### Shared Platform Features
- **Unified Minimal Header** — Sisyphus kinetic logo on the left, `[ PRO | PERSONAL ]` switch + Dark/Light theme toggle on the right across every page.
- **Dark/Light Theme Persistence** — Zero-FOUC synchronous `<head>` theme restoration via `localStorage` (defaults to `dark`).
- **3D Celestial Background** — Canvas starfield with parallax, warp velocity, gravitational spacetime well, and reduced-motion static frame support.
- **Ambient Cockpit HUD** — Live Open-Meteo atmospheric telemetry + instant offline Julian lunar calculator injected via `js/components.js`.
- **Single-Source Profile** — Hand-edited `data/profile.json` drives Professional/Personal copy, current stack, and experience on `index.html` and syncs stack tags onto `coding.html`.

## Project Structure

```
portfolio-ghiridhar/
├── index.html
├── portfolio.html
├── books.html
├── coding.html
├── 404.html
├── robots.txt
├── sitemap.xml
├── package.json
├── .github/workflows/
│   ├── ci.yml                  # Automated npm test & syntax checks on push/PR
│   └── sync-xteink.yml         # Event-driven Xteink X4 Pro reading sync workflow
├── css/
│   ├── styles.css              # Global tokens, unified minimal header, HUD, footer, buttons, 404
│   ├── home.css                # Dual-mode Home layout, recent repos, teaser, contact modal
│   ├── portfolio.css           # Artēs gallery, Litterae poetry, and lightbox styles
│   ├── books.css               # E-Ink Desk, ledger, and dossier styles
│   └── coding.css              # GitHub stats, calendar, language bar, Selected Systems, projects
├── js/
│   ├── utils.js                # Logger, throttle/debounce, escapeHTML, sanitizeHttpUrl, createModalController
│   ├── space-background.js     # Volumetric starfield canvas engine
│   ├── components.js           # Shared Footer, Ambient HUD, and analytics injector
│   ├── main.js                 # Theme toggle, kinetic Sisyphus logo, quotes, poetry, stats, reveal animations
│   ├── ambient.js              # Open-Meteo telemetry and offline Julian lunar math
│   ├── home.js                 # Dual-mode switch, URL sync, profile hydration, nightstand & recent GitHub repos
│   ├── profile-sync.js         # Syncs coding.html tech stack with data/profile.json
│   ├── contact.js              # In-page Contact Modal, validation, native mailto: composer, clipboard copy
│   ├── portfolio.js            # Artēs gallery toggle & accessible lightbox
│   ├── books-data.js           # Book catalog, Open Library batch enricher, sync merger
│   ├── books.js                # E-Ink desk, ledger filters, and dossier modal
│   └── github.js               # GitHub API integration, Language Footprint, contribution piano
├── data/
│   ├── profile.json            # Single-source professional & personal profile, active stack, career ledger
│   └── reading-progress.json   # Live reading progress overlay synced from Xteink/CrossPoint
├── scripts/
│   ├── generate-media.mjs      # Chromium CDP generator for WebP artwork thumbs & og-card.png
│   └── sync-xteink.mjs         # Zero-dependency Node CLI to compute book hashes & update reading progress
├── tests/
│   └── run-tests.mjs           # Built-in Node unit, syntax, and static integrity tests
└── assets/
    └── images/                 # Profile image, SVG favicon, og-card.png, artwork & thumbs/
```

## Local Development & Verification

1. Serve locally over HTTP (required for `fetch('data/profile.json')` and `fetch('data/reading-progress.json')`):
   ```bash
   python3 -m http.server 8000
   ```
2. Run the zero-dependency syntax, static integrity, and unit test suite:
   ```bash
   npm test
   ```
3. Sync local Xteink/CrossPoint reading progress (see [docs/xteink-sync.md](docs/xteink-sync.md)):
   ```bash
   node scripts/sync-xteink.mjs update <bookId-or-kosyncHash> <42% | 0.42 | 180/464>
   ```

## License

Free to use for personal and commercial purposes.
