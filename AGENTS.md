# Agent Guidelines: Portfolio Ghiridhar

Personal portfolio and interactive web playground built with vanilla HTML5, CSS3, and modern ES6+ JavaScript.

## Architecture & Project Structure

- **Core Pages**: `index.html` (Dual-Mode `[ PRO | PERSONAL ]` Home + in-page Contact Modal), `portfolio.html` (`Artēs` Lightbox & `Litterae` Poetry), `books.html` (Librī 2D E-Ink Reader Desk & Book Ledger), `coding.html` (GitHub Activity, Contribution Piano, Language Footprint & Xteink Selected Systems Case Study), `404.html` (Custom Not Found page).
- **Styles**: Modular CSS in `css/styles.css` (base tokens, unified minimal header, buttons, HUD & footer components), `css/home.css`, `css/portfolio.css`, `css/books.css`, `css/coding.css`.
- **Scripts**:
  - `js/utils.js`: Shared helpers (`logger`, `throttle`, `debounce`, `escapeHTML`, `sanitizeHttpUrl`, `createModalController`).
  - `js/space-background.js`: Custom 3D canvas starfield with depth projection and transient constellation vectors.
  - `js/components.js`: Reusable shared Footer, Ambient Cockpit HUD, and analytics injectors.
  - `js/ambient.js`: Open-Meteo weather telemetry and offline Julian astronomical lunar calculator.
  - `js/main.js`: Core UI orchestrator (theme toggle, Sisyphus monogram micro-physics, quotes, poetry, GoatCounter stats, scroll entrance animations).
  - `js/home.js`, `js/profile-sync.js`: Dual-mode (`[ PRO | PERSONAL ]`) Home toggle controller, URL sync, `data/profile.json` hydration across `index.html`/`coding.html`, live `Librī` nightstand progress widget, and Recently Committed GitHub repos.
  - `js/portfolio.js`: `Artēs` gallery toggle and keyboard-accessible brutalist artwork lightbox.
  - `js/books-data.js`, `js/books.js`: Curated library catalog, Open Library batch enrichment, Xteink/CrossPoint progress merge, E-Ink desk, and ledger.
  - `js/github.js`: GitHub profile/repo stats, language breakdown bar, and contribution graph piano.
  - `js/contact.js`: In-page Contact Modal (`index.html`), real-time and submit validation, native `mailto:` composer, and clipboard copy controls.
- **Data, Media & Sync**: `data/profile.json` (single-source professional & personal profile/stack data), `data/reading-progress.json`, `scripts/sync-xteink.mjs` (local/CI Xteink progress updates), `scripts/generate-media.mjs` (WebP thumbnails & `assets/images/og-card.png`), and `.github/workflows/ci.yml` (`npm test` + syntax lint on push/PR).
- **Design Language**: Monochrome brutalist retro-tech aesthetic (`Doto` + `Courier New`) with light/dark theme persistence.

## Verification

Before finishing any task, run syntax checks and the built-in test suite:
```bash
npm test
```

## Workflow Rules

- **Never create or update `walkthrough.md` artifacts.** Summarize completed work concisely directly in chat instead.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (using the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Canonical triage roles mapped to repository labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repository. See `docs/agents/domain.md`.
