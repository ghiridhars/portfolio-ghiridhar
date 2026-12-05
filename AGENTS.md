# Agent Guidelines: Portfolio Ghiridhar

Personal portfolio and interactive web playground built with vanilla HTML5, CSS3, and modern ES6+ JavaScript.

## Architecture & Project Structure

- **Core Pages**: `index.html` (Home), `portfolio.html` (Work, Artwork Lightbox & 3D Art Gallery), `books.html` (Librī 2D E-Ink Reader Desk & Book Ledger), `coding.html` (Engineering, Language Footprint & Tech Radar), `contact.html` (Get in Touch).
- **Styles**: Modular CSS in `css/styles.css` (base tokens, buttons, HUD & footer components), `css/home.css`, `css/portfolio.css`, `css/books.css`, `css/coding.css`, `css/contact.css`, `css/physics.css`, `css/gallery3d.css`.
- **Scripts**:
  - `js/utils.js`: Shared helpers (`logger`, `throttle`, `debounce`, `escapeHTML`, `sanitizeHttpUrl`, `createModalController`).
  - `js/space-background.js`: Custom 3D canvas starfield with depth projection and transient constellation vectors.
  - `js/components.js`: Reusable shared Footer, Ambient Cockpit HUD, and analytics injectors.
  - `js/ambient.js`: Open-Meteo weather telemetry, offline Julian astronomical lunar calculator, and NASA APOD widget.
  - `js/main.js`: Core UI orchestrator (theme toggle, Sisyphus monogram micro-physics, quotes, poetry, GoatCounter stats, scroll entrance animations).
  - `js/portfolio.js`, `js/gallery3d.js`: Work showcase, brutalist artwork lightbox, and lazy-loaded Three.js 3D gallery.
  - `js/books-data.js`, `js/books.js`: Curated library catalog, Open Library batch enrichment, Xteink/CrossPoint progress merge, E-Ink desk, ledger, and book quiz.
  - `js/github.js`: GitHub profile/repo stats, language breakdown bar, contribution graph piano, and Tech Radar.
  - `js/contact.js`: Real-time and submit validation, EmailJS dispatch, and clipboard copy control.
  - `js/physics.js`: Custom spring physics, magnetic buttons, and card tilt observer.
- **Data & Sync**: `data/reading-progress.json` and CLI `scripts/sync-xteink.mjs` for local Xteink/CrossPoint progress updates.
- **Design Language**: Monochrome brutalist retro-tech aesthetic (`Doto` + `Courier New`) with light/dark theme persistence.

## Verification

Before finishing any task, run syntax checks and the built-in test suite:
```bash
npm test
```

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (using the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles mapped to repository labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repository. See `docs/agents/domain.md`.
