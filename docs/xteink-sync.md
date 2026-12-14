# Syncing Xteink X4 Pro / CrossPoint 2.0 Reading Data

Librī (`books.html`) reads your baseline library catalog from `js/books-data.js` (`BOOKS_DATA`) and overlays live reading progress from `data/reading-progress.json` via `fetchLiveReadingProgress()` + `mergeReadingProgress()`.

## How Merging Works

1. Lookups check `book.kosyncHash` (the 32-character KOReader/CrossPoint partial-MD5 hash) first, then fall back to `String(book.id)`.
2. Valid entries update:
   - `progressPct` (rounded percentage `0–100`)
   - `pagesRead` (uses explicit `record.pagesRead`, or calculates `Math.round(book.pages * percentage)`)
   - `lastSyncedAt` and `syncDevice`
3. If a `want-to-read` book receives synced progress (`percentage > 0`), `mergeReadingProgress()` automatically promotes it to `currently-reading` so it appears on the 2D E-Ink Reader Desk without manual edits.
4. Progress `>= 98%` (`READING_SYNC_CONFIG.autoFinishThreshold = 0.98`) clamps `progressPct` to `100` in the desk view.
5. When a book is finished, update its `status` to `'finished'` (and add `rating`/`year`/`month`/`review`) in `js/books-data.js`.

> [!NOTE]
> **Local Preview (`http://` vs `file://`):** Opening `books.html` directly via `file://` blocks `fetch('data/reading-progress.json')` in browsers, so Librī shows `[ LOCAL ARCHIVE ]`. Start `python3 -m http.server 8000` (or view the live GitHub Pages deployment) to see `[ ● XTEINK · ... ]` and overlaid sync progress.

---

## Wireless Sync via CrossPoint 2.0 Plugin → GitHub Actions (Recommended)

Your version-controlled Xteink X4 Pro configuration lives under `xteink/`:
- `xteink/plugins/gh-sync/` — CrossPoint 2.0 declarative SD-card event plugin (`manifest.json`, `device.json`, `config.json`, `README.md`)
- `xteink/settings.profile.json` — Reader typography, cover sleep screen, and plugin settings overlay
- `.github/workflows/sync-xteink.yml` — GitHub Actions `workflow_dispatch` receiver that updates `data/reading-progress.json` and triggers GitHub Pages rebuilds automatically

### One-Time Setup

1. **Push `.github/workflows/sync-xteink.yml` to `main` on GitHub** so GitHub registers the `workflow_dispatch` endpoint.
2. **Create a Fine-Grained GitHub Personal Access Token**:
   - Visit **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - **Repository access**: Only select repositories → `ghiridhars/portfolio-ghiridhar`.
   - **Permissions → Repository permissions**: set **Actions** to **Read and write** (do **not** grant `Contents` write—the token can only trigger `sync-xteink.yml` with validated inputs).
3. **Deploy the plugin & settings profile onto your mounted X4 Pro SD card**:
   ```bash
   node scripts/sync-xteink.mjs deploy-sd /media/$USER/06CF-4F2A
   node scripts/sync-xteink.mjs set-token <YOUR_FINE_GRAINED_PAT> --sd /media/$USER/06CF-4F2A
   sync
   ```
4. **Safely eject/unmount the X4 Pro.**

### Publishing (Manual, On Demand)

The plugin uses `"connect": false`, so sleeping the X4 Pro never turns on Wi-Fi or triggers GitHub Actions. Reading sessions (`>= 10s` of page dwell across forward page turns) queue locally in `/.crosspoint/plugins/gh-sync/events.jsonl` until you publish:

- **Inside any open book:** tap the center of the page → **More** → **Sync Progress**. CrossPoint joins your saved Wi-Fi network, sends every queued session to `sync-xteink.yml`, and shows **"Synced portfolio progress"**. GitHub Pages updates `books.html` within ~1 minute.
- **Optional shortcut:** **Settings → Controls → Home Button** → bind **Double-Tap** or **Long-Press** to **Sync Progress**.
- **Piggyback:** joining Wi-Fi via **File Transfer → Join Network** also sends the queue.

> [!NOTE]
> Each queued session is one `workflow_dispatch` run. CrossPoint drains up to 4 sessions per sync; tap **Sync Progress** again if more are queued. The outbox caps at 4 KB and drops the oldest sessions if it is never flushed, so sync at least every few days of reading.

> [!IMPORTANT]
> Sleep-time and on-demand sync only use networks saved **with a password** (WPA2). Open hotspots are not saved to `wifi.json`, so CrossPoint cannot rejoin them automatically.

---

## USB Sync & Inspection Commands (Ubuntu)

When your X4 Pro is connected over USB:

```bash
# Inspect .crosspoint/state.json and decode all cached book.bin + progress.bin percentages
node scripts/sync-xteink.mjs scan /media/$USER/06CF-4F2A

# Decode all cached EPUB progress from the SD card into data/reading-progress.json
node scripts/sync-xteink.mjs sync-sd /media/$USER/06CF-4F2A

# Restore or update your versioned gh-sync plugin & settings profile onto any SD card
node scripts/sync-xteink.mjs deploy-sd /media/$USER/06CF-4F2A
```

---

## Manual CLI Helpers

```bash
# Compute KOReader/CrossPoint partial-MD5 (kosyncHash) for a new EPUB
node scripts/sync-xteink.mjs hash path/to/book.epub

# Manually update by book ID or kosyncHash
node scripts/sync-xteink.mjs update 2 245/464
node scripts/sync-xteink.mjs update 2 53%
node scripts/sync-xteink.mjs update <32-char-hash> 0.53
```
