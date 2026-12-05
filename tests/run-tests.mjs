import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const HTML_PAGES = ['index.html', 'portfolio.html', 'books.html', 'coding.html', 'contact.html'];
const BANNED_NON_MONOCHROME_HEX = ['#ef4444', '#22c55e', '#f59e0b', '#ff4444', '#dc2626', '#0f0'];

test('All JavaScript and MJS files pass Node syntax check', () => {
    const dirs = ['js', 'scripts', 'tests'];
    let checked = 0;

    for (const dir of dirs) {
        const fullDir = path.join(REPO_ROOT, dir);
        if (!fs.existsSync(fullDir)) continue;
        for (const entry of fs.readdirSync(fullDir)) {
            if (!/\.(js|mjs)$/.test(entry)) continue;
            const target = path.join(fullDir, entry);
            execFileSync(process.execPath, ['--check', target]);
            checked++;
        }
    }

    assert.ok(checked > 0, 'Expected at least one JS/MJS file to syntax check');
});

test('HTML pages satisfy core structure, shared placeholders, asset links, and heading hierarchy', () => {
    for (const page of HTML_PAGES) {
        const html = fs.readFileSync(path.join(REPO_ROOT, page), 'utf8');

        assert.match(html, /class="skip-link"/, `${page}: missing skip-link`);
        assert.match(html, /<main id="main-content">/, `${page}: missing main-content landmark`);
        assert.match(html, /<div id="footer-placeholder"><\/div>/, `${page}: missing footer-placeholder`);
        assert.match(html, /<div id="hud-placeholder"><\/div>/, `${page}: missing hud-placeholder`);
        assert.match(html, /localStorage\.getItem\('theme'\)/, `${page}: missing synchronous head theme init`);

        const h1Count = (html.match(/<h1[\s>]/g) || []).length;
        assert.equal(h1Count, 1, `${page}: expected exactly 1 <h1>, found ${h1Count}`);

        const headings = [...html.matchAll(/<h([1-6])[\s>]/g)].map(m => Number(m[1]));
        for (let i = 1; i < headings.length; i++) {
            assert.ok(
                headings[i] <= headings[i - 1] + 1,
                `${page}: skipped heading level from <h${headings[i - 1]}> to <h${headings[i]}>`
            );
        }

        // Verify referenced local stylesheets and scripts exist
        for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
            const ref = match[1];
            if (
                ref.startsWith('http://') ||
                ref.startsWith('https://') ||
                ref.startsWith('mailto:') ||
                ref.startsWith('#')
            ) {
                continue;
            }
            const cleanRef = ref.split('?')[0];
            assert.ok(
                fs.existsSync(path.join(REPO_ROOT, cleanRef)),
                `${page}: referenced asset does not exist: ${cleanRef}`
            );
        }
    }
});

test('Monochrome palette discipline holds across HTML, CSS, and JS files', () => {
    const scanDirs = ['.', 'css', 'js'];
    for (const relDir of scanDirs) {
        const dirPath = path.join(REPO_ROOT, relDir);
        for (const file of fs.readdirSync(dirPath)) {
            if (!/\.(html|css|js)$/.test(file)) continue;
            const content = fs.readFileSync(path.join(dirPath, file), 'utf8').toLowerCase();
            for (const hex of BANNED_NON_MONOCHROME_HEX) {
                assert.ok(
                    !content.includes(hex),
                    `Unexpected non-monochrome literal ${hex} found in ${path.posix.join(relDir, file)}`
                );
            }
        }
    }
});

test('reading-progress.json parses cleanly with expected shape', () => {
    const raw = fs.readFileSync(path.join(REPO_ROOT, 'data', 'reading-progress.json'), 'utf8');
    const parsed = JSON.parse(raw);
    assert.equal(typeof parsed, 'object');
    assert.equal(typeof parsed.books, 'object');
    assert.ok(parsed.books !== null);
});

test('utils.js pure helpers: escapeHTML, sanitizeHttpUrl, and formatNumber', () => {
    const utils = require(path.join(REPO_ROOT, 'js', 'utils.js'));

    assert.equal(
        utils.escapeHTML(`<script>alert("x&'y")</script>`),
        '&lt;script&gt;alert(&quot;x&amp;&#39;y&quot;)&lt;/script&gt;'
    );
    assert.equal(utils.escapeHTML(null), '');
    assert.equal(utils.escapeHTML(42), '42');

    assert.equal(utils.sanitizeHttpUrl('https://openlibrary.org/isbn/123'), 'https://openlibrary.org/isbn/123');
    assert.equal(utils.sanitizeHttpUrl('javascript:alert(1)'), '#');
    assert.equal(utils.sanitizeHttpUrl('data:text/html,<svg>'), '#');
    assert.equal(utils.sanitizeHttpUrl(''), '#');

    assert.equal(utils.formatNumber(999), '999');
    assert.equal(utils.formatNumber(1500), '1.5K');
    assert.equal(utils.formatNumber(2500000), '2.5M');
});

test('ambient.js astronomical lunar calculation and temperature formatting', () => {
    const ambient = require(path.join(REPO_ROOT, 'js', 'ambient.js'));

    // Reference epoch new moon in ambient.js: Jan 6, 2000 18:14 UTC
    const refNewMoon = ambient.getLunarPhase(new Date('2000-01-06T18:14:00Z'));
    assert.equal(refNewMoon.name, 'New Moon');
    assert.ok(refNewMoon.illumination <= 1);

    const sample = ambient.getLunarPhase(new Date('2026-12-05T00:00:00Z'));
    assert.ok(sample.age >= 0 && sample.age <= 29.6);
    assert.ok(sample.illumination >= 0 && sample.illumination <= 100);
    assert.ok(typeof sample.icon === 'string' && sample.icon.length > 0);

    assert.equal(ambient.formatTemperature(25, 'C'), '25°C');
    assert.equal(ambient.formatTemperature(25, 'F'), '77°F');
});

test('books-data.js mergeReadingProgress merges IDs, hashes, percentages, and auto-finish cap', () => {
    const { mergeReadingProgress, READING_SYNC_CONFIG } = require(path.join(REPO_ROOT, 'js', 'books-data.js'));

    const sampleBooks = [
        { id: 10, title: 'By ID', status: 'currently-reading', pages: 400, pagesRead: 50, kosyncHash: '' },
        { id: 11, title: 'By Hash', status: 'currently-reading', pages: 200, pagesRead: 0, kosyncHash: 'abc123' },
        { id: 12, title: 'Queued', status: 'want-to-read', pages: 300, kosyncHash: '' }
    ];

    const syncData = {
        syncedAt: '2026-12-04T12:00:00Z',
        books: {
            '10': { percentage: 0.5, device: 'Xteink' },
            'abc123': { percentage: READING_SYNC_CONFIG.autoFinishThreshold, pagesRead: 197, updatedAt: '2026-12-04T15:00:00Z' }
        }
    };

    const merged = mergeReadingProgress(sampleBooks, syncData);
    assert.equal(merged[0].progressPct, 50);
    assert.equal(merged[0].pagesRead, 200);
    assert.equal(merged[0].lastSyncedAt, '2026-12-04T12:00:00Z');
    assert.equal(merged[0].syncDevice, 'Xteink');

    assert.equal(merged[1].progressPct, 100);
    assert.equal(merged[1].pagesRead, 197);
    assert.equal(merged[1].lastSyncedAt, '2026-12-04T15:00:00Z');

    assert.equal(merged[2].progressPct, null);
});

test('contact.js validateForm validates shared rules consistently', () => {
    const { validateForm } = require(path.join(REPO_ROOT, 'js', 'contact.js'));

    const validErrors = validateForm({
        name: '  Ghiridhar S ',
        email: '  test@example.com ',
        subject: 'Hello world',
        message: 'This message has enough characters.'
    });
    assert.deepEqual(validErrors, []);

    const invalidErrors = validateForm({
        name: 'A',
        email: 'invalid-email',
        subject: 'Hi',
        message: 'Short'
    });
    assert.equal(invalidErrors.length, 4);
});
