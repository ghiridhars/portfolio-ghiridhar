# Portfolio Website

A monochrome brutalist retro-tech personal portfolio and interactive web playground built with vanilla HTML5, CSS3, and ES6+ JavaScript.

## Features

### Pages
- **Home** (`index.html`) — Hero introduction, interactive Stoic quote reader, profile overview, and quick links.
- **Work** (`portfolio.html`) — Monochrome art showcase (`Artēs`) with responsive WebP thumbnails, keyboard-accessible lightbox, lazy-loaded Three.js 3D art gallery room, and random classic poetry (`Litterae`).
- **Librī** (`books.html`) — 2D E-Ink Reader Desk + searchable Unified Book Ledger, Collection Balance bar, Open Library dossier modal, and Xteink/CrossPoint reading progress sync.
- **Coding** (`coding.html`) — GitHub profile stats, 30-day musical contribution graph, GitHub Language Footprint bar, pinned Xteink X4 Pro wireless sync case study, and recent repository cards.
- **Contact** (`contact.html`) — Validated native `mailto:` draft composer with Copy Draft fallback, canonical email with copy button, and social links.
- **Custom 404** (`404.html`) — Monochrome fallback page for missing GitHub Pages routes with dynamic subpath `<base>` resolution.

### Shared Platform Features
- **Dark/Light Theme Persistence** — Zero-FOUC synchronous `<head>` theme restoration via `localStorage` (defaults to `dark`).
- **3D Celestial Background** — Canvas starfield with parallax, warp velocity, gravitational spacetime well, and reduced-motion static frame support.
- **Ambient Cockpit HUD** — Live Open-Meteo atmospheric telemetry + instant offline Julian lunar calculator injected via `js/components.js`.
- **Animated Footer & Analytics** — Shared footer component, GoatCounter live visitor stats with `localStorage` fallback, and GA4 initialization.

## Project Structure

```
portfolio-ghiridhar/
├── index.html
├── portfolio.html
├── books.html
├── coding.html
├── contact.html
├── 404.html
├── robots.txt
├── sitemap.xml
├── package.json
├── .github/workflows/
│   ├── ci.yml               # Automated npm test & syntax checks on push/PR
│   └── sync-xteink.yml      # Event-driven Xteink X4 Pro reading sync workflow
├── css/
│   ├── styles.css           # Global tokens, navbar, HUD, footer, buttons, 404, focus states
│   ├── home.css             # Home page styles
│   ├── portfolio.css        # Work, poetry, and lightbox styles
│   ├── books.css            # E-Ink Desk, ledger, and dossier styles
│   ├── coding.css           # GitHub stats, calendar, language bar, Selected Systems, projects
│   ├── contact.css          # Contact form and validation styles
│   ├── physics.css          # Spring tilt and micro-interaction styles
│   └── gallery3d.css        # 3D Three.js exhibition overlay styles
├── js/
│   ├── utils.js             # Logger, throttle/debounce, escapeHTML, sanitizeHttpUrl, createModalController
│   ├── space-background.js  # Volumetric starfield canvas engine
│   ├── components.js        # Shared Footer, Ambient HUD, and analytics injector
│   ├── main.js              # Theme toggle, kinetic Sisyphus logo, quotes, poetry, stats, reveal animations
│   ├── ambient.js           # Open-Meteo telemetry and offline Julian lunar math
│   ├── portfolio.js         # Work gallery toggle & accessible lightbox
│   ├── gallery3d.js         # Three.js first-person 3D gallery room
│   ├── books-data.js        # Book catalog, Open Library batch enricher, sync merger
│   ├── books.js             # E-Ink desk, ledger filters, and dossier modal
│   ├── github.js            # GitHub API integration, Language Footprint, contribution piano
│   ├── contact.js           # Form validation rules, native mailto: composer, copy draft & email controls
│   └── physics.js           # Custom spring physics and dynamic MutationObserver tilt
├── data/
│   └── reading-progress.json # Live reading progress overlay synced from Xteink/CrossPoint
├── scripts/
│   ├── generate-media.mjs   # Chromium CDP generator for WebP artwork thumbs & og-card.png
│   └── sync-xteink.mjs      # Zero-dependency Node CLI to compute book hashes & update reading progress
├── tests/
│   └── run-tests.mjs        # Built-in Node unit, syntax, and static integrity tests
└── assets/
    └── images/              # Profile image, SVG favicon, og-card.png, artwork & thumbs/
```

## Local Development & Verification

1. Clone the repository and open over a local HTTP server (required for `fetch('data/reading-progress.json')` and live API testing):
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
