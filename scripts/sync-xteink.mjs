#!/usr/bin/env node
/**
 * Local Xteink / CrossPoint Reading Sync Helper (Option C)
 * Zero-dependency Node CLI for managing data/reading-progress.json.
 *
 * Subcommands:
 *   hash <file.epub>                 Print KOReader partial-file MD5 & filename MD5
 *   update <id-or-hash> <progress>   Update data/reading-progress.json (42%, 0.42, or 180/464)
 *   scan <sd-card-root>              Inspect .crosspoint/epub_* cache & progress.bin files
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const PROGRESS_JSON_PATH = path.join(REPO_ROOT, 'data', 'reading-progress.json');

function printUsage() {
    console.log(`Usage:
  node scripts/sync-xteink.mjs hash <path/to/book.epub>
  node scripts/sync-xteink.mjs update <bookId-or-kosyncHash> <42% | 0.42 | 180/464>
  node scripts/sync-xteink.mjs scan <path/to/xteink-sd-root>`);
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

function cmdUpdate(key, rawProgress) {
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

    let payload = { syncedAt: null, source: 'local', books: {} };
    if (fs.existsSync(PROGRESS_JSON_PATH)) {
        try {
            const existing = JSON.parse(fs.readFileSync(PROGRESS_JSON_PATH, 'utf8'));
            if (existing && typeof existing === 'object') {
                payload = {
                    syncedAt: existing.syncedAt || null,
                    source: existing.source || 'local',
                    books: (existing.books && typeof existing.books === 'object') ? existing.books : {}
                };
            }
        } catch (err) {
            console.warn('Warning: overwriting unreadable reading-progress.json:', err.message);
        }
    }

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

    fs.mkdirSync(path.dirname(PROGRESS_JSON_PATH), { recursive: true });
    fs.writeFileSync(PROGRESS_JSON_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

    console.log(`Updated ${path.relative(REPO_ROOT, PROGRESS_JSON_PATH)} for key "${key}":`);
    console.log(JSON.stringify(entry, null, 2));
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
        if (fs.existsSync(progressBin)) {
            const stat = fs.statSync(progressBin);
            console.log(`  - ${dir.name}: progress.bin (${stat.size} B, mtime ${stat.mtime.toISOString()})`);
        } else {
            console.log(`  - ${dir.name}: (no progress.bin)`);
        }
    }
}

const [, , subcommand, ...rest] = process.argv;

switch (subcommand) {
    case 'hash':
        cmdHash(rest[0]);
        break;
    case 'update':
        cmdUpdate(rest[0], rest[1]);
        break;
    case 'scan':
        cmdScan(rest[0]);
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
