# Portfolio Website

A monochrome brutalist retro-tech personal portfolio and interactive web playground built with vanilla HTML5, CSS3, and ES6+ JavaScript.

## Features

### Pages
- **Home** (`index.html`) — Hero introduction, interactive Stoic quote reader, profile overview, and daily NASA APOD perspective.
- **Work** (`portfolio.html`) — Monochrome art showcase (`Artēs`) with keyboard-accessible lightbox, lazy-loaded Three.js 3D art gallery room, and random classic poetry (`Litterae`).
- **Librī** (`books.html`) — 2D E-Ink Reader Desk + searchable Unified Book Ledger, Collection Balance bar, Open Library dossier modal, Xteink/CrossPoint reading progress sync, and literary trivia quiz.
- **Coding** (`coding.html`) — GitHub profile stats, 30-day musical contribution graph, GitHub Language Footprint bar, curated Tech Radar channels, and recent repository cards.
- **Contact** (`contact.html`) — Validated EmailJS contact form, canonical email with copy-to-clipboard button, and social links.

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
├── package.json
├── css/
│   ├── styles.css           # Global tokens, navbar, HUD, footer, buttons, focus states
│   ├── home.css             # Home page styles
│   ├── portfolio.css        # Work, poetry, and lightbox styles
│   ├── books.css            # E-Ink Desk, ledger, dossier, and quiz styles
│   ├── coding.css           # GitHub stats, calendar, language bar, Tech Radar
│   ├── contact.css          # Contact form and validation styles
│   ├── physics.css          # Spring tilt and micro-interaction styles
│   └── gallery3d.css        # 3D Three.js exhibition overlay styles
├── js/
│   ├── utils.js             # Logger, throttle/debounce, escapeHTML, sanitizeHttpUrl, createModalController
│   ├── space-background.js  # Volumetric starfield canvas engine
│   ├── components.js        # Shared Footer, Ambient HUD, and analytics injector
│   ├── main.js              # Theme toggle, kinetic Sisyphus logo, quotes, poetry, stats, reveal animations
│   ├── ambient.js           # Open-Meteo telemetry, Julian lunar math, NASA APOD widget
│   ├── portfolio.js         # Work gallery toggle & accessible lightbox
│   ├── gallery3d.js         # Three.js first-person 3D gallery room
│   ├── books-data.js        # Book catalog, Open Library batch enricher, sync merger
│   ├── books.js             # E-Ink desk, ledger filters, dossier modal, trivia quiz
│   ├── github.js            # GitHub API integration, Language Footprint, Tech Radar
│   ├── contact.js           # Form validation rules, EmailJS submit, copy email control
│   └── physics.js           # Custom spring physics and dynamic MutationObserver tilt
├── data/
│   └── reading-progress.json # Live reading progress overlay synced from Xteink/CrossPoint
├── scripts/
│   └── sync-xteink.mjs      # Zero-dependency Node CLI to compute book hashes & update reading progress
├── tests/
│   └── run-tests.mjs        # Built-in Node unit, syntax, and static integrity tests
└── assets/
    └── images/              # Profile image, SVG favicon, and artwork pieces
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
