import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
    parseProgress,
    parseBasisPointsOrPercent,
    computePartialMd5,
    murmur2_32,
    decodeCrosspointProgress,
    cmdUpdate,
    cmdIngestEvent,
    cmdDeploySd,
    cmdSetToken
} from '../scripts/sync-xteink.mjs';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const HTML_PAGES = ['index.html', 'portfolio.html', 'books.html', 'coding.html', '404.html'];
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
        assert.match(html, /class="mode-switch"/, `${page}: missing unified mode-switch header`);
        assert.doesNotMatch(html, /class="nav-menu"/, `${page}: legacy nav-menu must be removed`);
        assert.doesNotMatch(html, /footer-site-nav/, `${page}: footer-site-nav must not exist`);
        assert.match(html, /localStorage\.getItem\('theme'\)/, `${page}: missing synchronous head theme init`);
        assert.match(html, /property="og:image"/, `${page}: missing og:image meta tag`);
        assert.match(html, /name="twitter:card"/, `${page}: missing twitter:card meta tag`);

        const h1Count = (html.match(/<h1[\s>]/g) || []).length;
        assert.equal(h1Count, 1, `${page}: expected exactly 1 <h1>, found ${h1Count}`);

        const headings = [...html.matchAll(/<h([1-6])[\s>]/g)].map(m => Number(m[1]));
        for (let i = 1; i < headings.length; i++) {
            assert.ok(
                headings[i] <= headings[i - 1] + 1,
                `${page}: skipped heading level from <h${headings[i - 1]}> to <h${headings[i]}>`
            );
        }

        // Verify referenced local stylesheets, scripts, images, and srcset entries exist
        for (const match of html.matchAll(/(href|src|srcset)="([^"]+)"/g)) {
            const attrName = match[1];
            const rawAttr = match[2];
            const candidates = attrName === 'srcset'
                ? rawAttr.split(',').map(part => part.trim().split(/\s+/)[0])
                : [rawAttr.trim()];

            for (const ref of candidates) {
                if (
                    !ref ||
                    ref.startsWith('http://') ||
                    ref.startsWith('https://') ||
                    ref.startsWith('mailto:') ||
                    ref.startsWith('#')
                ) {
                    continue;
                }
                const cleanRef = ref.split(/[?#]/)[0];
                assert.ok(
                    fs.existsSync(path.join(REPO_ROOT, cleanRef)),
                    `${page}: referenced asset does not exist: ${cleanRef}`
                );
            }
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
        { id: 12, title: 'Queued', status: 'want-to-read', pages: 300, kosyncHash: '' },
        { id: 13, title: 'Started on X4', status: 'want-to-read', pages: 250, kosyncHash: 'def456' }
    ];

    const syncData = {
        syncedAt: '2026-12-04T12:00:00Z',
        books: {
            '10': { percentage: 0.5, device: 'Xteink' },
            'abc123': { percentage: READING_SYNC_CONFIG.autoFinishThreshold, pagesRead: 197, updatedAt: '2026-12-04T15:00:00Z' },
            'def456': { percentage: 0.12, updatedAt: '2026-12-05T10:00:00Z', device: 'Xteink X4 Pro (CrossPoint)' }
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

    assert.equal(merged[2].status, 'want-to-read');
    assert.equal(merged[2].progressPct, null);

    assert.equal(merged[3].status, 'currently-reading');
    assert.equal(merged[3].progressPct, 12);
    assert.equal(merged[3].pagesRead, 30);
});

test('contact.js validateForm, formatPlainMessage, and buildMailtoHref work cleanly', () => {
    const {
        CANONICAL_EMAIL,
        validateForm,
        formatPlainMessage,
        buildMailtoHref
    } = require(path.join(REPO_ROOT, 'js', 'contact.js'));

    const sample = {
        name: '  Ghiridhar S ',
        email: '  test@example.com ',
        subject: 'Hello & Welcome?',
        message: 'Line 1\nLine 2 with plenty of chars.'
    };

    assert.deepEqual(validateForm(sample), []);

    const invalidErrors = validateForm({
        name: 'A',
        email: 'invalid-email',
        subject: 'Hi',
        message: 'Short'
    });
    assert.equal(invalidErrors.length, 4);

    const draft = formatPlainMessage(sample);
    assert.match(draft, new RegExp(`^To: ${CANONICAL_EMAIL}`));
    assert.match(draft, /Subject: Hello & Welcome\?/);
    assert.match(draft, /Line 1\nLine 2 with plenty of chars\./);
    assert.match(draft, /Ghiridhar S \(test@example\.com\)$/);

    const mailto = buildMailtoHref(sample);
    assert.ok(mailto.startsWith(`mailto:${CANONICAL_EMAIL}?subject=`));
    assert.ok(mailto.includes('Hello%20%26%20Welcome%3F'), 'Encodes spaces as %20 and escapes &/?');
    assert.ok(!mailto.includes('+'), 'Does not use + for spaces in mailto URI');
    assert.ok(mailto.includes('Line%201%0ALine%202'));
});

test('Removed integrations (Tech Radar, NASA APOD, EmailJS, Book Quiz, 3D Gallery, Physics, Contact page) have no remnants in app files', () => {
    const forbidden = ['tech-radar-section', 'TECH_RADAR_CONFIG', 'api.nasa.gov', 'apod-section', 'emailjs', 'opentdb.com', 'triviaQuestions', 'gallery3d', 'physics.js', 'physics.css', 'contact.html'];
    for (const relDir of ['.', 'css', 'js']) {
        const dirPath = path.join(REPO_ROOT, relDir);
        for (const file of fs.readdirSync(dirPath)) {
            if (!/\.(html|css|js)$/.test(file)) continue;
            const content = fs.readFileSync(path.join(dirPath, file), 'utf8');
            for (const token of forbidden) {
                assert.ok(
                    !content.toLowerCase().includes(token.toLowerCase()),
                    `Unexpected removed integration reference "${token}" in ${path.posix.join(relDir, file)}`
                );
            }
        }
    }
});

test('sync-xteink.mjs parseProgress handles %, decimals, page ratios, and invalid inputs', () => {
    assert.deepEqual(parseProgress('42%'), { percentage: 0.42, pagesRead: null });
    assert.deepEqual(parseProgress('0%'), { percentage: 0, pagesRead: null });
    assert.deepEqual(parseProgress('100%'), { percentage: 1, pagesRead: null });
    assert.deepEqual(parseProgress('0.42'), { percentage: 0.42, pagesRead: null });
    assert.deepEqual(parseProgress('42'), { percentage: 0.42, pagesRead: null });
    assert.deepEqual(parseProgress('180/464'), { percentage: 0.3879, pagesRead: 180 });
    assert.deepEqual(parseProgress('500/464'), { percentage: 1, pagesRead: 500 });

    assert.equal(parseProgress(''), null);
    assert.equal(parseProgress('-5%'), null);
    assert.equal(parseProgress('105%'), null);
    assert.equal(parseProgress('10/0'), null);
    assert.equal(parseProgress('abc'), null);
});

test('sync-xteink.mjs computePartialMd5 and cmdUpdate persist valid reading progress', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xteink-test-'));
    try {
        const sampleFile = path.join(tmpDir, 'sample.epub');
        const payloadBytes = Buffer.alloc(2048, 'a');
        fs.writeFileSync(sampleFile, payloadBytes);

        const expectedMd5 = crypto.createHash('md5').update(payloadBytes).digest('hex');
        assert.equal(computePartialMd5(sampleFile), expectedMd5);

        const progressPath = path.join(tmpDir, 'reading-progress.json');
        cmdUpdate('2', '180/464', progressPath);
        cmdUpdate('abc123', '75%', progressPath);

        const saved = JSON.parse(fs.readFileSync(progressPath, 'utf8'));
        assert.equal(saved.source, 'xteink-crosspoint');
        assert.ok(saved.syncedAt);
        assert.equal(saved.books['2'].percentage, 0.3879);
        assert.equal(saved.books['2'].pagesRead, 180);
        assert.equal(saved.books['abc123'].percentage, 0.75);
        assert.equal('pagesRead' in saved.books['abc123'], false);
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('sync-xteink.mjs CLI --help exits cleanly with usage instructions', () => {
    const stdout = execFileSync(
        process.execPath,
        [path.join(REPO_ROOT, 'scripts', 'sync-xteink.mjs'), '--help'],
        { encoding: 'utf8' }
    );
    assert.match(stdout, /node scripts\/sync-xteink\.mjs update/);
    assert.match(stdout, /node scripts\/sync-xteink\.mjs hash/);
    assert.match(stdout, /node scripts\/sync-xteink\.mjs scan/);
    assert.match(stdout, /node scripts\/sync-xteink\.mjs sync-sd/);
    assert.match(stdout, /node scripts\/sync-xteink\.mjs ingest-event/);
    assert.match(stdout, /node scripts\/sync-xteink\.mjs deploy-sd/);
});

test('sync-xteink.mjs murmur2_32 and decodeCrosspointProgress match CrossPoint 2.0 binary layout', () => {
    assert.equal(
        murmur2_32('/Pushed Books/1984 - Classic Novels and Literature.epub - George Orwell.epub'),
        2884122570
    );
    assert.equal(
        murmur2_32('/Pushed Books/To Kill A Mockingbird - Harper Lee.epub'),
        3494253440
    );

    // Build synthetic book.bin with 2 spine entries (cumSizes: 1000, 3000)
    const href0 = Buffer.from('ch0.xhtml', 'utf8');
    const href1 = Buffer.from('ch1.xhtml', 'utf8');
    const lutOffset = 9;
    const entry0Offset = lutOffset + 8; // 2 uint32 LUT entries
    const entry0Size = 4 + href0.length + 4 + 2;
    const entry1Offset = entry0Offset + entry0Size;
    const entry1Size = 4 + href1.length + 4 + 2;

    const bookBin = Buffer.alloc(entry1Offset + entry1Size);
    bookBin.writeUInt8(10, 0);
    bookBin.writeUInt32LE(lutOffset, 1);
    bookBin.writeUInt16LE(2, 5);
    bookBin.writeUInt16LE(0, 7);
    bookBin.writeUInt32LE(entry0Offset, lutOffset);
    bookBin.writeUInt32LE(entry1Offset, lutOffset + 4);

    bookBin.writeUInt32LE(href0.length, entry0Offset);
    href0.copy(bookBin, entry0Offset + 4);
    bookBin.writeUInt32LE(1000, entry0Offset + 4 + href0.length);

    bookBin.writeUInt32LE(href1.length, entry1Offset);
    href1.copy(bookBin, entry1Offset + 4);
    bookBin.writeUInt32LE(3000, entry1Offset + 4 + href1.length);

    // spine 1, page 5 of 10 => (1000 + 0.5 * 2000) / 3000 = 2000/3000 = 0.6667
    const progressBin = Buffer.alloc(6);
    progressBin.writeUInt16LE(1, 0);
    progressBin.writeUInt16LE(5, 2);
    progressBin.writeUInt16LE(10, 4);

    const decoded = decodeCrosspointProgress(bookBin, progressBin);
    assert.deepEqual(decoded, {
        version: 10,
        spineIdx: 1,
        spineCount: 2,
        page: 5,
        total: 10,
        percentage: 0.6667
    });
});

test('sync-xteink.mjs cmdIngestEvent handles basis points, percents, dedupe, and invalid inputs', () => {
    assert.equal(parseBasisPointsOrPercent('5342'), 0.5342);
    assert.equal(parseBasisPointsOrPercent('50'), 0.005);
    assert.equal(parseBasisPointsOrPercent('42.5%'), 0.425);
    assert.equal(parseBasisPointsOrPercent('10001'), null);
    assert.equal(parseBasisPointsOrPercent('abc'), null);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xteink-ingest-'));
    const prevExitCode = process.exitCode;
    try {
        const progressPath = path.join(tmpDir, 'reading-progress.json');
        const hash = '4666703e9a8df853c465eeabe6278c5c';

        const r1 = cmdIngestEvent({
            document: hash.toUpperCase(),
            progressBp: '5342',
            durationSeconds: '120',
            eventTs: '1765500000',
            eventId: 'evt-001'
        }, progressPath);
        assert.equal(r1.ok, true);
        assert.equal(r1.duplicate, false);

        const rDup = cmdIngestEvent({
            document: hash,
            progressBp: '6000',
            durationSeconds: '90',
            eventTs: '1765500500',
            eventId: 'evt-001'
        }, progressPath);
        assert.equal(rDup.ok, true);
        assert.equal(rDup.duplicate, true);

        const r2 = cmdIngestEvent({
            document: hash,
            progressBp: '62.5%',
            durationSeconds: '60',
            eventTs: '1765501000',
            eventId: 'evt-002'
        }, progressPath);
        assert.equal(r2.ok, true);

        const saved = JSON.parse(fs.readFileSync(progressPath, 'utf8'));
        assert.equal(saved.source, 'xteink-crosspoint-gha');
        assert.equal(saved.books[hash].percentage, 0.625);
        assert.equal(saved.books[hash].readingSeconds, 180);
        assert.equal(saved.books[hash].sessions, 2);
        assert.deepEqual(saved.processedEventIds, ['evt-001', 'evt-002']);

        const rBad = cmdIngestEvent({
            document: 'not-a-valid-hash!',
            progressBp: '500'
        }, progressPath);
        assert.equal(rBad.ok, false);
    } finally {
        process.exitCode = prevExitCode;
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
});

test('sync-xteink.mjs cmdDeploySd and cmdSetToken install plugin, back up settings, and protect tokens', () => {
    const tmpSd = fs.mkdtempSync(path.join(os.tmpdir(), 'xteink-sd-'));
    try {
        const cpDir = path.join(tmpSd, '.crosspoint');
        fs.mkdirSync(cpDir, { recursive: true });
        fs.writeFileSync(
            path.join(cpDir, 'settings.json'),
            JSON.stringify({ pluginsEnabled: 0, clockUtcOffsetQ: 48, frontlightWarmth: 46 }),
            'utf8'
        );

        const first = cmdDeploySd(tmpSd);
        assert.equal(first.createdPlaceholderToken, true);
        assert.equal(first.createdBackup, true);
        assert.equal(fs.existsSync(path.join(cpDir, 'settings.backup.json')), true);

        const merged = JSON.parse(fs.readFileSync(path.join(cpDir, 'settings.json'), 'utf8'));
        assert.equal(merged.pluginsEnabled, 1);
        assert.equal(merged.sleepScreen, 3);
        assert.equal(merged.sdFontFamilyName, 'Literata');
        assert.equal(merged.clockUtcOffsetQ, 48);
        assert.equal(merged.frontlightWarmth, 46);

        cmdSetToken('github_pat_example_secret_value', tmpSd);
        const tokenObj = JSON.parse(
            fs.readFileSync(path.join(cpDir, 'plugins', 'gh-sync', 'token.json'), 'utf8')
        );
        assert.equal(tokenObj.token, 'github_pat_example_secret_value');

        // Re-running deploy-sd must preserve existing token.json and original backup
        const second = cmdDeploySd(tmpSd);
        assert.equal(second.createdPlaceholderToken, false);
        assert.equal(second.createdBackup, false);
        const tokenAfter = JSON.parse(
            fs.readFileSync(path.join(cpDir, 'plugins', 'gh-sync', 'token.json'), 'utf8')
        );
        assert.equal(tokenAfter.token, 'github_pat_example_secret_value');
    } finally {
        fs.rmSync(tmpSd, { recursive: true, force: true });
    }
});

test('CrossPoint gh-sync plugin manifest conforms to firmware path, event, and workflow contracts', () => {
    const pluginName = 'gh-sync';
    const sdPluginDir = `/.crosspoint/plugins/${pluginName}`;
    assert.ok(Buffer.byteLength(pluginName, 'utf8') < 24, 'Plugin folder name must be < 24 bytes');
    assert.ok(Buffer.byteLength(sdPluginDir, 'utf8') < 64, 'Plugin SD path must be < 64 bytes');

    const device = JSON.parse(
        fs.readFileSync(path.join(REPO_ROOT, 'xteink', 'plugins', pluginName, 'device.json'), 'utf8')
    );
    const config = JSON.parse(
        fs.readFileSync(path.join(REPO_ROOT, 'xteink', 'plugins', pluginName, 'config.json'), 'utf8')
    );

    // Manual-only sync: sessions queue offline until the user taps Sync Progress.
    assert.equal(device.events['reader.session'].connect, false);
    assert.equal(device.events['reader.session'].request.method, 'POST');
    assert.equal(device.events['reader.session'].request.body.includes('{event.book}'), false);
    assert.equal(device.events['reader.session'].request.body.includes('{event.document}'), true);

    const workflowPath = path.join(REPO_ROOT, '.github', 'workflows', config.workflow);
    assert.ok(fs.existsSync(workflowPath), `Expected matching GitHub workflow at ${workflowPath}`);
});

test('SEO, 404, WebP thumbnails, OG card, and CI workflow invariants', () => {
    const requiredFiles = [
        'robots.txt',
        'sitemap.xml',
        '404.html',
        path.join('.github', 'workflows', 'ci.yml'),
        path.join('assets', 'images', 'og-card.png')
    ];
    for (const rel of requiredFiles) {
        assert.ok(fs.existsSync(path.join(REPO_ROOT, rel)), `Missing expected file: ${rel}`);
    }

    const ogBuf = fs.readFileSync(path.join(REPO_ROOT, 'assets', 'images', 'og-card.png'));
    assert.equal(ogBuf.subarray(0, 4).toString('hex'), '89504e47', 'og-card.png must be a valid PNG');
    assert.equal(ogBuf.readUInt32BE(16), 1200, 'og-card.png width must be 1200px');
    assert.equal(ogBuf.readUInt32BE(20), 630, 'og-card.png height must be 630px');

    const expectedThumbs = [
        'Avatar.webp',
        'Blood_Rose.webp',
        'Hulk_WallArt.webp',
        'Memento_Mori.webp',
        'Non_Omnis_Moriar.webp',
        'Pulp_Fiction.webp',
        'Robin_Williams.webp',
        'Ronaldo_WallArt.webp',
        'Walter_White.webp'
    ];
    let totalBytes = 0;
    for (const name of expectedThumbs) {
        const thumbPath = path.join(REPO_ROOT, 'assets', 'images', 'art', 'thumbs', name);
        assert.ok(fs.existsSync(thumbPath), `Missing WebP thumbnail: ${name}`);
        const buf = fs.readFileSync(thumbPath);
        assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF', `${name} must start with RIFF`);
        assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP', `${name} must contain WEBP signature`);
        totalBytes += buf.length;
    }
    assert.ok(totalBytes < 1_250_000, `Expected combined thumbs < 1.25 MB, got ${totalBytes} bytes`);
});

test('data/profile.json validates schema, asset paths, and confidentiality discipline', () => {
    const profilePath = path.join(REPO_ROOT, 'data', 'profile.json');
    assert.ok(fs.existsSync(profilePath), 'Missing data/profile.json');

    const raw = fs.readFileSync(profilePath, 'utf8');
    const profile = JSON.parse(raw);

    assert.match(profile.updatedAt, /^\d{4}-\d{2}$/, 'updatedAt must match YYYY-MM');
    assert.equal(profile.currentCompany, 'Naviq');
    assert.ok(Array.isArray(profile.workingWithNow) && profile.workingWithNow.length >= 4);
    assert.ok(Array.isArray(profile.coreStack) && profile.coreStack.length >= 4);
    assert.equal(profile.experience.length, 2, 'Expected 2 grouped career chapters');
    assert.ok(profile.personal && Array.isArray(profile.personal.projects) && profile.personal.projects.length >= 4);
    assert.ok(Array.isArray(profile.personal.featuredArt) && profile.personal.featuredArt.length >= 4);

    for (const art of profile.personal.featuredArt) {
        assert.ok(fs.existsSync(path.join(REPO_ROOT, art.thumb)), `Missing featuredArt thumb: ${art.thumb}`);
        assert.ok(fs.existsSync(path.join(REPO_ROOT, art.full)), `Missing featuredArt full image: ${art.full}`);
    }

    assert.ok(!raw.toLowerCase().includes('price aggregation'), 'Confidential project wording must not appear in profile.json');
});

test('home.js dual-mode helpers and index.html mode-switch invariants', () => {
    const home = require(path.join(REPO_ROOT, 'js', 'home.js'));

    assert.equal(home.resolveInitialMode(''), 'professional');
    assert.equal(home.resolveInitialMode('?mode=professional'), 'professional');
    assert.equal(home.resolveInitialMode('?mode=personal'), 'personal');
    assert.equal(home.resolveInitialMode('?mode=PERSONAL&foo=1'), 'personal');
    assert.equal(home.resolveInitialMode('?mode=unknown'), 'professional');

    assert.equal(home.formatUpdatedMonth('2026-12'), 'DEC 2026');
    assert.equal(home.formatUpdatedMonth('2027-01'), 'JAN 2027');

    const nowMs = Date.parse('2026-12-19T12:00:00Z');
    assert.equal(home.formatRelativePushDate('2026-12-19T11:30:00Z', nowMs), 'JUST NOW');
    assert.equal(home.formatRelativePushDate('2026-12-19T07:00:00Z', nowMs), '5H AGO');
    assert.equal(home.formatRelativePushDate('2026-12-16T12:00:00Z', nowMs), '3D AGO');
    assert.equal(home.formatRelativePushDate('2026-09-10T12:00:00Z', nowMs), 'SEP 2026');

    assert.equal(home.buildModeUrl('/', '', '', 'personal'), '/?mode=personal');
    assert.equal(home.buildModeUrl('/', '?mode=personal', '', 'professional'), '/');
    assert.equal(home.buildModeUrl('/index.html', '?foo=1&mode=personal', '#top', 'professional'), '/index.html?foo=1#top');

    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    assert.match(indexHtml, /data-home-mode/, 'index.html must initialize data-home-mode synchronously in <head>');
    assert.match(indexHtml, /data-mode-btn="professional"/, 'index.html must render PRO toggle button');
    assert.match(indexHtml, /data-mode-btn="personal"/, 'index.html must render PERSONAL toggle button');
    assert.match(indexHtml, /data-mode-panel="professional"/, 'index.html must render professional panel');
    assert.match(indexHtml, /data-mode-panel="personal"/, 'index.html must render personal panel');
    assert.match(indexHtml, /id="contactModalBackdrop"/, 'index.html must include in-page contact modal');
    assert.match(indexHtml, /id="proRecentRepos"/, 'index.html must include Pro recently committed repos');
    assert.match(indexHtml, /id="personalRecentRepos"/, 'index.html must include Personal recently committed repos');
    assert.match(indexHtml, /portfolio\.html#litterae/, 'index.html Personal mode must link to Litterae anchor');
});
