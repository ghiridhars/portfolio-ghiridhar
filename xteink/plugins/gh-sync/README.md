# Portfolio GitHub Sync

Pushes Xteink X4 Pro reading progress to
ghiridhars/portfolio-ghiridhar via GitHub Actions - only when
you ask it to.

## How it works

1. While you read, CrossPoint records active reading sessions
   (>= 10s of page dwell across forward page turns) into
   events.jsonl inside this folder. Sleeping the device does NOT
   turn on Wi-Fi or contact GitHub.
2. When you want to publish, open any book, tap the center of
   the page, then More -> Sync Progress. CrossPoint joins your
   saved Wi-Fi network and sends every queued session.
   (Joining Wi-Fi via File Transfer -> Join Network also sends
   the queue.)
3. GitHub Actions updates data/reading-progress.json on main and
   GitHub Pages publishes your updated reading desk.

Tip: Settings -> Controls -> Home Button can bind Double-Tap or
Long-Press to Sync Progress for a one-gesture sync.

## Token setup & rotation

Create a GitHub Fine-Grained Personal Access Token scoped ONLY to:
- Repository: ghiridhars/portfolio-ghiridhar
- Permission: Actions -> Read and write (no Contents write needed)

Then connect the X4 Pro via USB and run from portfolio-ghiridhar:

  node scripts/sync-xteink.mjs set-token <YOUR_PAT> --sd /media/$USER/<sd>

Your token is stored only in token.json on this SD card and is
never committed to Git.
