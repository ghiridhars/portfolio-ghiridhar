# Portfolio GitHub Sync

Automatically pushes Xteink X4 Pro reading progress to
ghiridhars/portfolio-ghiridhar via GitHub Actions.

## How it works

1. While you read offline, CrossPoint records active reading
   sessions (>= 10s dwell) into events.jsonl inside this folder.
2. When you put the device to sleep with Wi-Fi in range and
   battery >= 20%, CrossPoint wakes Wi-Fi briefly and dispatches
   the sync-xteink.yml workflow with your book hash and progress.
3. GitHub Actions updates data/reading-progress.json on main and
   GitHub Pages publishes your updated reading desk automatically.

## Token setup & rotation

Create a GitHub Fine-Grained Personal Access Token scoped ONLY to:
- Repository: ghiridhars/portfolio-ghiridhar
- Permission: Actions -> Read and write (no Contents write needed)

Then connect the X4 Pro via USB and run from portfolio-ghiridhar:

  node scripts/sync-xteink.mjs set-token <YOUR_PAT> --sd /media/$USER/<sd>

Your token is stored only in token.json on this SD card and is
never committed to Git.
