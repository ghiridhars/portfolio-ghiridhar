#!/usr/bin/env node
/**
 * Xteink X4 Pro / CrossPoint 2.0 Reading Sync & SD Deployment CLI
 * Zero-dependency Node CLI for managing data/reading-progress.json,
 * ingesting GitHub Actions workflow_dispatch reading sessions, decoding
 * CrossPoint binary cache progress, and deploying versioned SD customizations.
 *
 * Subcommands:
 *   hash <file.epub>                     Print KOReader partial-file MD5 & filename MD5
 *   update <id-or-hash> <progress>       Update data/reading-progress.json (42%, 0.42, or 180/464)
 *   scan <sd-card-root>                  Inspect .crosspoint/epub_* cache & decode progress.bin
 *   sync-sd <sd-card-root> [--force]     Decode all cached EPUB progress from SD into reading-progress.json
 *   ingest-event [flags | SYNC_* env]    Ingest a CrossPoint reader.session event (used by GitHub Actions)
 *   deploy-sd <sd-card-root>             Install versioned gh-sync plugin & merge settings.profile.json
 *   set-token <pat> --sd <sd-card-root>  Write GitHub Fine-Grained PAT into SD plugin token.json
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const PROGRESS_JSON_PATH = path.join(REPO_ROOT, 'data', 'reading-progress.json');
const XTEINK_DIR = path.join(REPO_ROOT, 'xteink');
const PLUGIN_NAME = 'gh-sync';
const PLUGIN_SRC_DIR = path.join(XTEINK_DIR, 'plugins', PLUGIN_NAME);
const SETTINGS_PROFILE_PATH = path.join(XTEINK_DIR, 'settings.profile.json');
const MAX_PROCESSED_EVENT_IDS = 50;

function printUsage() {
    console.log(`Usage:
  node scripts/sync-xteink.mjs hash <path/to/book.epub>
  node scripts/sync-xteink.mjs update <bookId-or-kosyncHash> <42% | 0.42 | 180/464>
  node scripts/sync-xteink.mjs scan <path/to/xteink-sd-root>
  node scripts/sync-xteink.mjs sync-sd <path/to/xteink-sd-root> [--force]
  node scripts/sync-xteink.mjs ingest-event [--document <hash-or-id>] [--progress-bp <0..10000 | pct%>] [--duration <sec>] [--ts <epoch>] [--event-id <id>] [--force]
  node scripts/sync-xteink.mjs deploy-sd <path/to/xteink-sd-root>
  node scripts/sync-xteink.mjs set-token <github_pat> --sd <path/to/xteink-sd-root>`);
}

/**
 * Compute KOReader/CrossPoint partial-file MD5:
 * Reads 1024-byte chunks at offset 0 and 1024 * 4^i for i = 0..10.
 */
function computePartialMd5(filePath) {
    const stat = fs.statSync(filePath);
    const fd = fs.openSync(filePath, 'r');
    const hash = crypto.createHash('md5');
    const chunkSize = 1024;
    const buffer = Buffer.alloc(chunkSize);

    try {
        for (let i = -1; i <= 10; i++) {
            const offset = i === -1 ? 0 : chunkSize * (4 ** i);
            if (offset >= stat.size) break;
            const bytesRead = fs.readSync(fd, buffer, 0, chunkSize, offset);
            if (bytesRead > 0) {
                hash.update(buffer.subarray(0, bytesRead));
            }
        }
    } finally {
        fs.closeSync(fd);
    }

    return hash.digest('hex');
}

/**
 * Exact 32-bit unsigned MurmurHash2 (seed 0xc70f6907) matching libstdc++
 * std::hash<std::string> on ESP32-S3, used by CrossPoint for .crosspoint/epub_<hash>.
 */
function murmur2_32(input, seed = 0xc70f6907) {
    const data = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
    const m = 0x5bd1e995;
    let len = data.length;
    let h = (seed ^ len) >>> 0;
    let i = 0;

    while (len >= 4) {
        let k = data.readUInt32LE(i);
        k = Math.imul(k, m) >>> 0;
        k = (k ^ (k >>> 24)) >>> 0;
        k = Math.imul(k, m) >>> 0;
        h = Math.imul(h, m) >>> 0;
        h = (h ^ k) >>> 0;
        i += 4;
        len -= 4;
    }

    if (len === 3) h = (h ^ (data[i + 2] << 16)) >>> 0;
    if (len >= 2) h = (h ^ (data[i + 1] << 8)) >>> 0;
    if (len >= 1) {
        h = (h ^ data[i]) >>> 0;
        h = Math.imul(h, m) >>> 0;
    }

    h = (h ^ (h >>> 13)) >>> 0;
    h = Math.imul(h, m) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    return h >>> 0;
}

/**
 * Decode CrossPoint 2.0 book.bin + progress.bin into exact whole-book progress
 * matching Epub::calculateProgress(spine, fraction) in BookProgress.cpp.
 *
 * @param {Buffer} bookBinBuf
 * @param {Buffer} progressBinBuf
 * @returns {{ version: number, spineIdx: number, spineCount: number, page: number, total: number, percentage: number } | null}
 */
function decodeCrosspointProgress(bookBinBuf, progressBinBuf) {
    if (!Buffer.isBuffer(bookBinBuf) || !Buffer.isBuffer(progressBinBuf)) return null;
    if (bookBinBuf.length < 9) return null;
    if (progressBinBuf.length !== 4 && progressBinBuf.length !== 6 && progressBinBuf.length !== 10) {
        return null;
    }

    const version = bookBinBuf.readUInt8(0);
    const lutOffset = bookBinBuf.readUInt32LE(1);
    const spineCount = bookBinBuf.readUInt16LE(5);
    if (spineCount <= 0) return null;
    if (lutOffset + spineCount * 4 > bookBinBuf.length) return null;

    const cumSizes = [];
    for (let i = 0; i < spineCount; i++) {
        const off = bookBinBuf.readUInt32LE(lutOffset + i * 4);
        if (off + 4 > bookBinBuf.length) return null;
        const hrefLen = bookBinBuf.readUInt32LE(off);
        const cumOffset = off + 4 + hrefLen;
        if (cumOffset + 4 > bookBinBuf.length) return null;
        cumSizes.push(bookBinBuf.readUInt32LE(cumOffset));
    }

    const bookSize = cumSizes[cumSizes.length - 1];
    if (!bookSize) return null;

    const spineIdx = progressBinBuf.readUInt16LE(0);
    const page = progressBinBuf.readUInt16LE(2);
    const total = progressBinBuf.length >= 6 ? progressBinBuf.readUInt16LE(4) : 0;

    if (spineIdx > spineCount) return null;
    if (spineIdx === spineCount) {
        return { version, spineIdx, spineCount, page, total, percentage: 1 };
    }

    const prevSize = spineIdx >= 1 ? cumSizes[spineIdx - 1] : 0;
    const curSize = cumSizes[spineIdx] - prevSize;
    const frac = (total > 0 && page !== 0xFFFF) ? Math.min(1, Math.max(0, page / total)) : 0;
    const percentage = Number(Math.min(1, Math.max(0, (prevSize + frac * curSize) / bookSize)).toFixed(4));

    return { version, spineIdx, spineCount, page, total, percentage };
}

function loadProgressPayload(progressJsonPath) {
    let payload = { syncedAt: null, source: 'local', books: {} };
    if (fs.existsSync(progressJsonPath)) {
        try {
            const existing = JSON.parse(fs.readFileSync(progressJsonPath, 'utf8'));
            if (existing && typeof existing === 'object') {
                payload = {
                    syncedAt: existing.syncedAt || null,
                    source: existing.source || 'local',
                    books: (existing.books && typeof existing.books === 'object') ? existing.books : {}
                };
                if (Array.isArray(existing.processedEventIds)) {
                    payload.processedEventIds = existing.processedEventIds.slice(-MAX_PROCESSED_EVENT_IDS);
                }
            }
        } catch (err) {
            console.warn('Warning: overwriting unreadable reading-progress.json:', err.message);
        }
    }
    return payload;
}

function saveProgressPayload(progressJsonPath, payload) {
    fs.mkdirSync(path.dirname(progressJsonPath), { recursive: true });
    fs.writeFileSync(progressJsonPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

function cmdHash(epubPath) {
    if (!epubPath) {
        console.error('Error: missing <file.epub> argument.');
        process.exitCode = 1;
        return;
    }
    const resolved = path.resolve(epubPath);
    if (!fs.existsSync(resolved)) {
        console.error(`Error: file not found: ${resolved}`);
        process.exitCode = 1;
        return;
    }

    const partialMd5 = computePartialMd5(resolved);
    const filenameMd5 = crypto.createHash('md5').update(path.basename(resolved)).digest('hex');

    console.log(`File:          ${path.basename(resolved)}`);
    console.log(`Partial MD5:   ${partialMd5}  (KOReader / CrossPoint binary hash)`);
    console.log(`Filename MD5:  ${filenameMd5}  (filename-matching mode)`);
    console.log(`\nPaste the active kosyncHash into js/books-data.js to link this book.`);
}

function parseProgress(raw) {
    const str = String(raw || '').trim();
    if (!str) return null;

    if (str.includes('/')) {
        const [readStr, totalStr] = str.split('/');
        const pagesRead = Number(readStr);
        const totalPages = Number(totalStr);
        if (!Number.isFinite(pagesRead) || !Number.isFinite(totalPages) || totalPages <= 0 || pagesRead < 0) {
            return null;
        }
        return {
            percentage: Math.min(1, Math.max(0, Number((pagesRead / totalPages).toFixed(4)))),
            pagesRead: Math.round(pagesRead)
        };
    }

    if (str.endsWith('%')) {
        const pct = Number(str.slice(0, -1));
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
        return {
            percentage: Number((pct / 100).toFixed(4)),
            pagesRead: null
        };
    }

    const num = Number(str);
    if (!Number.isFinite(num) || num < 0) return null;
    const normalized = num > 1 && num <= 100 ? num / 100 : num;
    if (normalized > 1) return null;
    return {
        percentage: Number(normalized.toFixed(4)),
        pagesRead: null
    };
}

/**
 * Parse CrossPoint reader.session basis points (0..10000) or explicit percentage ("42.5%").
 * Note: raw integer "50" means 50 basis points (0.50% = 0.005), NOT 50%.
 */
function parseBasisPointsOrPercent(raw) {
    const str = String(raw ?? '').trim();
    if (!str) return null;

    if (str.endsWith('%')) {
        const pct = Number(str.slice(0, -1));
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
        return Number((pct / 100).toFixed(4));
    }

    if (!/^\d+$/.test(str)) return null;
    const bp = Number(str);
    if (!Number.isInteger(bp) || bp < 0 || bp > 10000) return null;
    return Number((bp / 10000).toFixed(4));
}

function cmdUpdate(key, rawProgress, progressJsonPath = PROGRESS_JSON_PATH) {
    if (!key || !rawProgress) {
        console.error('Error: usage is `update <bookId-or-hash> <progress>`');
        process.exitCode = 1;
        return;
    }

    const parsed = parseProgress(rawProgress);
    if (!parsed) {
        console.error(`Error: invalid progress value "${rawProgress}". Use 42%, 0.42, or 180/464.`);
        process.exitCode = 1;
        return;
    }

    const payload = loadProgressPayload(progressJsonPath);
    const now = new Date().toISOString();
    payload.syncedAt = now;
    payload.source = 'xteink-crosspoint';

    const entry = {
        percentage: parsed.percentage,
        updatedAt: now,
        device: 'Xteink (CrossPoint)'
    };
    if (parsed.pagesRead !== null) {
        entry.pagesRead = parsed.pagesRead;
    }

    payload.books[String(key).trim()] = entry;
    saveProgressPayload(progressJsonPath, payload);

    console.log(`Updated ${path.relative(REPO_ROOT, progressJsonPath)} for key "${key}":`);
    console.log(JSON.stringify(entry, null, 2));
}

function findEpubFiles(rootDir, currentDir = rootDir, results = []) {
    const SKIP_DIRS = new Set([
        'System Volume Information',
        'XTCache',
        'XTData',
        'XTApps',
        'fonts',
        'Pushed Fonts',
        'Pushed Images',
        'screenshots'
    ]);

    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        const fullPath = path.join(currentDir, entry.name);
        if (entry.isDirectory()) {
            if (SKIP_DIRS.has(entry.name)) continue;
            findEpubFiles(rootDir, fullPath, results);
        } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.epub')) {
            results.push(fullPath);
        }
    }
    return results;
}

function readReadingSessions(crosspointDir) {
    const sessionsPath = path.join(crosspointDir, 'reading_sessions.jsonl');
    const byDoc = new Map();
    if (!fs.existsSync(sessionsPath)) return byDoc;

    const lines = fs.readFileSync(sessionsPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
            const obj = JSON.parse(trimmed);
            const doc = typeof obj.doc === 'string' ? obj.doc.toLowerCase() : '';
            if (!doc) continue;
            const prev = byDoc.get(doc) || { readingSeconds: 0, sessions: 0, lastEndTime: 0 };
            const dur = Number(obj.duration_seconds) || 0;
            const endTime = Number(obj.end_time) || Number(obj.ts) || 0;
            prev.readingSeconds += dur > 0 ? dur : 0;
            prev.sessions += 1;
            if (endTime > prev.lastEndTime) prev.lastEndTime = endTime;
            byDoc.set(doc, prev);
        } catch (_) {
            // Skip malformed JSONL lines
        }
    }
    return byDoc;
}

function cmdScan(sdRoot) {
    if (!sdRoot) {
        console.error('Error: missing <sd-card-root> argument.');
        process.exitCode = 1;
        return;
    }
    const resolved = path.resolve(sdRoot);
    if (!fs.existsSync(resolved)) {
        console.error(`Error: path not found: ${resolved}`);
        process.exitCode = 1;
        return;
    }

    const crosspointDir = path.basename(resolved) === '.crosspoint'
        ? resolved
        : path.join(resolved, '.crosspoint');

    if (!fs.existsSync(crosspointDir)) {
        console.error(`No .crosspoint directory found at ${crosspointDir}`);
        process.exitCode = 1;
        return;
    }

    const stateJsonPath = path.join(crosspointDir, 'state.json');
    if (fs.existsSync(stateJsonPath)) {
        console.log(`Found state.json: ${stateJsonPath}`);
        try {
            console.log(fs.readFileSync(stateJsonPath, 'utf8').trim());
        } catch (err) {
            console.warn(`Could not read state.json: ${err.message}`);
        }
        console.log('');
    }

    const recentTitles = new Map();
    const recentJsonPath = path.join(crosspointDir, 'recent.json');
    if (fs.existsSync(recentJsonPath)) {
        try {
            const recent = JSON.parse(fs.readFileSync(recentJsonPath, 'utf8'));
            for (const b of (recent.books || [])) {
                const match = typeof b.coverBmpPath === 'string'
                    ? b.coverBmpPath.match(/\/(epub_\d+)\//)
                    : null;
                if (match) {
                    recentTitles.set(match[1], b.title || b.path || match[1]);
                }
            }
        } catch (_) {}
    }

    const entries = fs.readdirSync(crosspointDir, { withFileTypes: true })
        .filter(d => d.isDirectory() && d.name.startsWith('epub_'));

    if (!entries.length) {
        console.log(`No epub_* cache folders found inside ${crosspointDir}`);
        return;
    }

    console.log(`Discovered ${entries.length} CrossPoint EPUB cache folder(s):`);
    for (const dir of entries) {
        const dirPath = path.join(crosspointDir, dir.name);
        const progressBin = path.join(dirPath, 'progress.bin');
        const bookBin = path.join(dirPath, 'book.bin');
        const label = recentTitles.has(dir.name) ? ` [${recentTitles.get(dir.name)}]` : '';
        if (fs.existsSync(progressBin)) {
            const stat = fs.statSync(progressBin);
            let decodedStr = '';
            if (fs.existsSync(bookBin)) {
                const decoded = decodeCrosspointProgress(
                    fs.readFileSync(bookBin),
                    fs.readFileSync(progressBin)
                );
                if (decoded) {
                    decodedStr = ` -> ${(decoded.percentage * 100).toFixed(2)}% (spine ${decoded.spineIdx}/${decoded.spineCount}, page ${decoded.page}/${decoded.total})`;
                }
            }
            console.log(`  - ${dir.name}${label}: progress.bin (${stat.size} B, mtime ${stat.mtime.toISOString()})${decodedStr}`);
        } else {
            console.log(`  - ${dir.name}${label}: (no progress.bin)`);
        }
    }
}

function cmdSyncSd(sdRoot, progressJsonPath = PROGRESS_JSON_PATH, options = {}) {
    if (!sdRoot) {
        console.error('Error: missing <sd-card-root> argument.');
        process.exitCode = 1;
        return null;
    }
    const resolvedRoot = path.resolve(sdRoot);
    const crosspointDir = path.join(resolvedRoot, '.crosspoint');
    if (!fs.existsSync(crosspointDir)) {
        console.error(`Error: no .crosspoint directory found at ${crosspointDir}`);
        process.exitCode = 1;
        return null;
    }

    let openEpubPath = '';
    const stateJsonPath = path.join(crosspointDir, 'state.json');
    if (fs.existsSync(stateJsonPath)) {
        try {
            const st = JSON.parse(fs.readFileSync(stateJsonPath, 'utf8'));
            openEpubPath = typeof st.openEpubPath === 'string' ? st.openEpubPath : '';
        } catch (_) {}
    }

    const sessionsByDoc = readReadingSessions(crosspointDir);
    const epubFiles = findEpubFiles(resolvedRoot);
    const payload = loadProgressPayload(progressJsonPath);
    const now = new Date().toISOString();
    let updatedCount = 0;

    for (const fullPath of epubFiles) {
        const relPosix = path.relative(resolvedRoot, fullPath).split(path.sep).join('/');
        const sdPath = `/${relPosix}`;
        const cacheDir = path.join(crosspointDir, `epub_${murmur2_32(sdPath)}`);
        const bookBinPath = path.join(cacheDir, 'book.bin');
        const progressBinPath = path.join(cacheDir, 'progress.bin');

        if (!fs.existsSync(bookBinPath) || !fs.existsSync(progressBinPath)) continue;

        const decoded = decodeCrosspointProgress(
            fs.readFileSync(bookBinPath),
            fs.readFileSync(progressBinPath)
        );
        if (!decoded) continue;

        const isActiveOpen = openEpubPath && sdPath === openEpubPath;
        if (decoded.percentage <= 0 && !isActiveOpen) continue;

        const kosyncHash = computePartialMd5(fullPath);
        const existing = payload.books[kosyncHash];
        const prevPct = (existing && typeof existing.percentage === 'number') ? existing.percentage : 0;
        const finalPct = options.force ? decoded.percentage : Math.max(prevPct, decoded.percentage);

        const sessionInfo = sessionsByDoc.get(kosyncHash);
        let updatedAt = now;
        if (sessionInfo && sessionInfo.lastEndTime > 1700000000) {
            updatedAt = new Date(sessionInfo.lastEndTime * 1000).toISOString();
        } else {
            const stat = fs.statSync(progressBinPath);
            if (stat.mtimeMs > Date.UTC(2020, 0, 1) && stat.mtimeMs <= Date.now() + 86400_000) {
                updatedAt = stat.mtime.toISOString();
            }
        }

        const entry = {
            ...(existing && typeof existing === 'object' ? existing : {}),
            percentage: finalPct,
            updatedAt,
            device: 'Xteink X4 Pro (CrossPoint)'
        };
        if (sessionInfo && sessionInfo.readingSeconds > 0) {
            entry.readingSeconds = Math.max(entry.readingSeconds || 0, sessionInfo.readingSeconds);
            entry.sessions = Math.max(entry.sessions || 0, sessionInfo.sessions);
        }

        payload.books[kosyncHash] = entry;
        updatedCount++;
        console.log(`  Synced ${path.basename(fullPath)} (${kosyncHash}): ${(finalPct * 100).toFixed(2)}%`);
    }

    payload.syncedAt = now;
    payload.source = 'xteink-crosspoint-sd';
    saveProgressPayload(progressJsonPath, payload);
    console.log(`Synced ${updatedCount} book(s) from ${resolvedRoot} into ${path.relative(REPO_ROOT, progressJsonPath)}.`);
    return { updatedCount, payload };
}

function cmdIngestEvent(options = {}, progressJsonPath = PROGRESS_JSON_PATH) {
    const rawDoc = String(options.document ?? process.env.SYNC_DOCUMENT ?? '').trim();
    const rawBp = String(options.progressBp ?? process.env.SYNC_PROGRESS_BP ?? '').trim();
    const rawDuration = String(options.durationSeconds ?? process.env.SYNC_DURATION_SECONDS ?? '0').trim();
    const rawTs = String(options.eventTs ?? process.env.SYNC_EVENT_TS ?? '').trim();
    const eventId = String(options.eventId ?? process.env.SYNC_EVENT_ID ?? '').trim();
    const force = Boolean(options.force || process.env.SYNC_FORCE === '1' || process.env.SYNC_FORCE === 'true');

    if (!rawDoc || (!/^[0-9a-f]{32}$/i.test(rawDoc) && !/^\d+$/.test(rawDoc))) {
        const error = `Invalid document key "${rawDoc}". Expected a 32-char hex kosyncHash or numeric book ID.`;
        console.error(`Error: ${error}`);
        process.exitCode = 1;
        return { ok: false, error };
    }

    const percentage = parseBasisPointsOrPercent(rawBp);
    if (percentage === null) {
        const error = `Invalid progress_bp "${rawBp}". Expected integer basis points 0..10000 or percentage like 42.5%.`;
        console.error(`Error: ${error}`);
        process.exitCode = 1;
        return { ok: false, error };
    }

    const key = /^[0-9a-f]{32}$/i.test(rawDoc) ? rawDoc.toLowerCase() : rawDoc;
    const payload = loadProgressPayload(progressJsonPath);
    const processed = Array.isArray(payload.processedEventIds) ? payload.processedEventIds : [];

    if (eventId && processed.includes(eventId)) {
        console.log(`Duplicate event ignored (event_id=${eventId}).`);
        return { ok: true, duplicate: true, key };
    }

    const parsedTs = Number(rawTs);
    const updatedAt = (Number.isFinite(parsedTs) && parsedTs > 1700000000)
        ? new Date(parsedTs * 1000).toISOString()
        : new Date().toISOString();

    const durationSec = Number.isFinite(Number(rawDuration)) && Number(rawDuration) > 0
        ? Math.round(Number(rawDuration))
        : 0;

    const existing = payload.books[key];
    const prevPct = (existing && typeof existing.percentage === 'number') ? existing.percentage : 0;
    const finalPct = force ? percentage : Math.max(prevPct, percentage);

    const entry = {
        ...(existing && typeof existing === 'object' ? existing : {}),
        percentage: finalPct,
        updatedAt,
        device: 'Xteink X4 Pro (CrossPoint)'
    };

    if (durationSec > 0) {
        entry.readingSeconds = (typeof entry.readingSeconds === 'number' ? entry.readingSeconds : 0) + durationSec;
        entry.sessions = (typeof entry.sessions === 'number' ? entry.sessions : 0) + 1;
    }

    payload.books[key] = entry;
    payload.syncedAt = updatedAt;
    payload.source = 'xteink-crosspoint-gha';

    if (eventId) {
        processed.push(eventId);
        payload.processedEventIds = processed.slice(-MAX_PROCESSED_EVENT_IDS);
    }

    saveProgressPayload(progressJsonPath, payload);
    console.log(`Ingested event for "${key}" -> ${(finalPct * 100).toFixed(2)}% (duration=${durationSec}s, event_id=${eventId || 'none'}).`);
    return { ok: true, duplicate: false, key, entry };
}

function cmdDeploySd(sdRoot, options = {}) {
    if (!sdRoot) {
        console.error('Error: missing <sd-card-root> argument.');
        process.exitCode = 1;
        return null;
    }
    const resolvedRoot = path.resolve(sdRoot);
    if (!fs.existsSync(resolvedRoot)) {
        console.error(`Error: SD root not found: ${resolvedRoot}`);
        process.exitCode = 1;
        return null;
    }

    const pluginSrcDir = options.pluginSrcDir || PLUGIN_SRC_DIR;
    const profilePath = options.settingsProfilePath || SETTINGS_PROFILE_PATH;
    const crosspointDir = path.join(resolvedRoot, '.crosspoint');
    const pluginDestDir = path.join(crosspointDir, 'plugins', PLUGIN_NAME);

    fs.mkdirSync(pluginDestDir, { recursive: true });

    const pluginFiles = ['manifest.json', 'device.json', 'config.json', 'README.md'];
    for (const file of pluginFiles) {
        const src = path.join(pluginSrcDir, file);
        if (!fs.existsSync(src)) {
            throw new Error(`Missing plugin source file: ${src}`);
        }
        fs.copyFileSync(src, path.join(pluginDestDir, file));
    }

    const tokenDest = path.join(pluginDestDir, 'token.json');
    let createdPlaceholderToken = false;
    if (!fs.existsSync(tokenDest)) {
        const tokenExample = path.join(pluginSrcDir, 'token.example.json');
        fs.copyFileSync(tokenExample, tokenDest);
        createdPlaceholderToken = true;
    }

    const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    const settingsPath = path.join(crosspointDir, 'settings.json');
    const backupPath = path.join(crosspointDir, 'settings.backup.json');

    let mergedSettings = { ...profile };
    let createdBackup = false;
    if (fs.existsSync(settingsPath)) {
        const rawExisting = fs.readFileSync(settingsPath, 'utf8');
        if (!fs.existsSync(backupPath)) {
            fs.writeFileSync(backupPath, rawExisting, 'utf8');
            createdBackup = true;
        }
        const existingSettings = JSON.parse(rawExisting);
        mergedSettings = { ...existingSettings, ...profile };
    }

    // CrossPoint ArduinoJson persists compact single-line JSON
    fs.writeFileSync(settingsPath, JSON.stringify(mergedSettings), 'utf8');

    console.log(`Deployed plugin "${PLUGIN_NAME}" to ${pluginDestDir}`);
    if (createdPlaceholderToken) {
        console.log(`Created placeholder ${tokenDest} (run \`set-token <PAT> --sd ${resolvedRoot}\` to activate wireless sync).`);
    } else {
        console.log(`Preserved existing ${tokenDest}.`);
    }
    if (createdBackup) {
        console.log(`Backed up original settings to ${backupPath}.`);
    }
    console.log(`Applied ${Object.keys(profile).length} profile settings to ${settingsPath}.`);

    return {
        pluginDestDir,
        tokenDest,
        settingsPath,
        backupPath,
        createdPlaceholderToken,
        createdBackup,
        mergedSettings
    };
}

function cmdSetToken(token, sdRoot) {
    const cleanToken = String(token ?? '').trim();
    if (!cleanToken || /\s/.test(cleanToken)) {
        console.error('Error: token must be a non-empty string with no whitespace.');
        process.exitCode = 1;
        return null;
    }
    if (!sdRoot) {
        console.error('Error: missing --sd <sd-card-root> argument.');
        process.exitCode = 1;
        return null;
    }
    const resolvedRoot = path.resolve(sdRoot);
    if (!fs.existsSync(resolvedRoot)) {
        console.error(`Error: SD root not found: ${resolvedRoot}`);
        process.exitCode = 1;
        return null;
    }

    const pluginDestDir = path.join(resolvedRoot, '.crosspoint', 'plugins', PLUGIN_NAME);
    fs.mkdirSync(pluginDestDir, { recursive: true });
    const tokenPath = path.join(pluginDestDir, 'token.json');
    fs.writeFileSync(tokenPath, `${JSON.stringify({ token: cleanToken })}\n`, 'utf8');
    console.log(`Wrote GitHub PAT to ${tokenPath}.`);
    return tokenPath;
}

function parseCliFlags(args) {
    const flags = {};
    const positionals = [];
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg.startsWith('--')) {
            const key = arg.slice(2);
            if (key === 'force') {
                flags.force = true;
            } else if (i + 1 < args.length && !args[i + 1].startsWith('--')) {
                flags[key] = args[++i];
            } else {
                flags[key] = true;
            }
        } else {
            positionals.push(arg);
        }
    }
    return { flags, positionals };
}

function isMainEntry() {
    if (!process.argv[1]) return false;
    try {
        return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
    } catch (_) {
        return path.resolve(process.argv[1]) === __filename;
    }
}

if (isMainEntry()) {
    const [, , subcommand, ...rest] = process.argv;
    const { flags, positionals } = parseCliFlags(rest);

    switch (subcommand) {
        case 'hash':
            cmdHash(positionals[0]);
            break;
        case 'update':
            cmdUpdate(positionals[0], positionals[1]);
            break;
        case 'scan':
            cmdScan(positionals[0]);
            break;
        case 'sync-sd':
            cmdSyncSd(positionals[0], PROGRESS_JSON_PATH, { force: Boolean(flags.force) });
            break;
        case 'ingest-event':
            cmdIngestEvent({
                document: flags.document,
                progressBp: flags['progress-bp'],
                durationSeconds: flags.duration,
                eventTs: flags.ts,
                eventId: flags['event-id'],
                force: Boolean(flags.force)
            });
            break;
        case 'deploy-sd':
            cmdDeploySd(positionals[0]);
            break;
        case 'set-token':
            cmdSetToken(positionals[0], flags.sd || positionals[1]);
            break;
        case '--help':
        case '-h':
        case undefined:
            printUsage();
            break;
        default:
            console.error(`Unknown subcommand: ${subcommand}`);
            printUsage();
            process.exitCode = 1;
    }
}

export {
    PROGRESS_JSON_PATH,
    computePartialMd5,
    murmur2_32,
    decodeCrosspointProgress,
    parseProgress,
    parseBasisPointsOrPercent,
    cmdHash,
    cmdUpdate,
    cmdScan,
    cmdSyncSd,
    cmdIngestEvent,
    cmdDeploySd,
    cmdSetToken
};
