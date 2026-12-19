#!/usr/bin/env node
/**
 * Zero-dependency media generator using Node v22 + headless Chromium CDP.
 * Generates:
 *   1. Responsive WebP thumbnails under assets/images/art/thumbs/ (max 800px, q=0.80)
 *   2. Monochrome brutalist 1200x630 social preview card at assets/images/og-card.png
 */

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const ART_DIR = path.join(REPO_ROOT, 'assets', 'images', 'art');
const THUMBS_DIR = path.join(ART_DIR, 'thumbs');
const OG_CARD_PATH = path.join(REPO_ROOT, 'assets', 'images', 'og-card.png');

const MAX_THUMB_DIM = 800;
const WEBP_QUALITY = 0.80;

const ARTWORKS = [
    'Avatar.jpg',
    'Blood_Rose.jpeg',
    'Hulk_WallArt.jpg',
    'Memento_Mori.jpeg',
    'Non_Omnis_Moriar.jpeg',
    'Pulp_Fiction.jpg',
    'Robin_Williams.jpeg',
    'Ronaldo_WallArt.jpg',
    'Walter_White.jpeg'
];

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml'
};

function buildOgCardHtml() {
    // Deterministic starfield dots for reproducible builds
    const stars = [];
    for (let i = 0; i < 95; i++) {
        const s1 = Math.abs(Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1;
        const s2 = Math.abs(Math.sin(i * 93.9898 + 67.345) * 28461.1234) % 1;
        const s3 = Math.abs(Math.sin(i * 45.164 + 19.731) * 19283.4567) % 1;
        const x = Math.round(s1 * 1200);
        const y = Math.round(s2 * 630);
        const size = s3 > 0.88 ? 3 : (s3 > 0.55 ? 2 : 1);
        const alpha = (0.28 + s3 * 0.65).toFixed(2);
        stars.push(`<span class="star" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;opacity:${alpha};"></span>`);
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Doto:wght@500;700;900&display=swap">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #000000;
    color: #ffffff;
    font-family: 'Courier New', monospace;
  }
  .canvas {
    position: relative;
    width: 1200px;
    height: 630px;
    background: #000000;
    padding: 34px;
    display: flex;
    align-items: stretch;
    justify-content: stretch;
  }
  .star {
    position: absolute;
    background: #ffffff;
    pointer-events: none;
  }
  .frame-outer {
    position: relative;
    z-index: 2;
    width: 100%;
    height: 100%;
    border: 2px solid #ffffff;
    padding: 10px;
    background: rgba(0, 0, 0, 0.72);
  }
  .frame-inner {
    width: 100%;
    height: 100%;
    border: 1px solid rgba(255, 255, 255, 0.45);
    padding: 52px 64px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .top-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .badge {
    font-size: 17px;
    letter-spacing: 0.16em;
    color: rgba(255, 255, 255, 0.75);
    text-transform: uppercase;
  }
  .sisyphus {
    width: 228px;
    height: 80px;
    color: #ffffff;
  }
  .center {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .title {
    font-family: 'Doto', 'Courier New', monospace;
    font-size: 92px;
    font-weight: 700;
    line-height: 1.02;
    letter-spacing: -0.02em;
    color: #ffffff;
  }
  .subtitle {
    font-family: 'Courier New', monospace;
    font-size: 28px;
    font-weight: 700;
    letter-spacing: 0.22em;
    color: rgba(255, 255, 255, 0.85);
    text-transform: uppercase;
  }
  .bottom-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-top: 22px;
    border-top: 1px dashed rgba(255, 255, 255, 0.45);
    font-size: 19px;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.82);
  }
  .pill {
    border: 1px solid #ffffff;
    padding: 6px 14px;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #000000;
    background: #ffffff;
  }
</style>
</head>
<body>
  <div class="canvas">
    ${stars.join('\n    ')}
    <div class="frame-outer">
      <div class="frame-inner">
        <div class="top-row">
          <div class="badge">[ PORTFOLIO // MONOCHROME ARCHIVE ]</div>
          <svg class="sisyphus" viewBox="0 0 114 40" width="228" height="80" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polygon points="8,35 90,8 90,35" fill="rgba(255,255,255,0.12)" />
            <line x1="8" y1="35" x2="90" y2="8" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
            <line x1="4" y1="35" x2="108" y2="35" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
            <line x1="90" y1="8" x2="90" y2="35" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="2 2" opacity="0.4" />
            <g>
              <circle cx="21" cy="18" r="3.2" fill="#ffffff" />
              <path d="M22 21 L27 27" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
              <path d="M22 27 L16 33.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
              <path d="M22 27 L24 31 L28 31.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" />
              <path d="M23.5 22 L31 18.5" stroke="#ffffff" stroke-width="2" stroke-linecap="round" />
              <circle cx="37.5" cy="18" r="7" fill="#ffffff" />
              <circle cx="37.5" cy="18" r="4.8" stroke="#000000" stroke-width="1" stroke-dasharray="3 2" fill="none" opacity="0.7" />
              <line x1="33" y1="18" x2="42" y2="18" stroke="#000000" stroke-width="1" opacity="0.6" />
            </g>
          </svg>
        </div>
        <div class="center">
          <h1 class="title">Ghiridhar S</h1>
          <p class="subtitle">ENGINEER | PERUSER</p>
        </div>
        <div class="bottom-row">
          <span>[ ghiridhars.github.io/portfolio-ghiridhar ]</span>
          <span class="pill">WORK · LIBRĪ · CODING</span>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function getFreePort() {
    return new Promise((resolve, reject) => {
        const srv = net.createServer();
        srv.once('error', reject);
        srv.listen(0, '127.0.0.1', () => {
            const addr = srv.address();
            const port = addr.port;
            srv.close(() => resolve(port));
        });
    });
}

function startStaticServer() {
    const ogHtml = buildOgCardHtml();
    return new Promise((resolve, reject) => {
        const server = http.createServer((req, res) => {
            const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
            if (reqPath === '/__og_card__') {
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(ogHtml);
                return;
            }
            const filePath = path.join(REPO_ROOT, reqPath);
            if (!filePath.startsWith(REPO_ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
                res.writeHead(404);
                res.end('Not found');
                return;
            }
            const ext = path.extname(filePath).toLowerCase();
            res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
            fs.createReadStream(filePath).pipe(res);
        });
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve(server));
    });
}

async function waitForCdp(cdpPort) {
    const url = `http://127.0.0.1:${cdpPort}/json/version`;
    for (let i = 0; i < 60; i++) {
        try {
            const res = await fetch(url);
            if (res.ok) return;
        } catch (_) {}
        await new Promise(r => setTimeout(r, 150));
    }
    throw new Error(`Timed out waiting for Chromium CDP on port ${cdpPort}`);
}

async function createCdpSession(cdpPort, targetUrl) {
    const res = await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURIComponent(targetUrl)}`, {
        method: 'PUT'
    });
    const target = await res.json();
    const ws = new WebSocket(`ws://127.0.0.1:${cdpPort}/devtools/page/${target.id}`);
    await new Promise((resolve, reject) => {
        ws.addEventListener('open', resolve, { once: true });
        ws.addEventListener('error', reject, { once: true });
    });

    let seq = 0;
    const pending = new Map();
    ws.addEventListener('message', (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && pending.has(msg.id)) {
            const entry = pending.get(msg.id);
            pending.delete(msg.id);
            if (msg.error) entry.reject(new Error(JSON.stringify(msg.error)));
            else entry.resolve(msg.result);
        }
    });

    function send(method, params = {}) {
        const id = ++seq;
        ws.send(JSON.stringify({ id, method, params }));
        return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    }

    async function evalExpr(expression) {
        const result = await send('Runtime.evaluate', {
            expression,
            returnByValue: true,
            awaitPromise: true
        });
        if (result.exceptionDetails) {
            throw new Error(`CDP eval error: ${JSON.stringify(result.exceptionDetails)}`);
        }
        return result.result?.value;
    }

    async function close() {
        ws.close();
        try {
            await fetch(`http://127.0.0.1:${cdpPort}/json/close/${target.id}`);
        } catch (_) {}
    }

    return { send, evalExpr, close };
}

async function generateWebpThumbs(cdpPort, baseUrl) {
    fs.mkdirSync(THUMBS_DIR, { recursive: true });
    const session = await createCdpSession(cdpPort, `${baseUrl}/__og_card__`);
    try {
        await session.send('Page.enable');
        await session.send('Runtime.enable');
        for (let i = 0; i < 40; i++) {
            const loaded = await session.evalExpr(`document.readyState === 'complete' && location.origin === '${baseUrl}'`).catch(() => false);
            if (loaded) break;
            await new Promise(r => setTimeout(r, 100));
        }
        let origTotal = 0;
        let thumbTotal = 0;

        for (const filename of ARTWORKS) {
            const srcPath = path.join(ART_DIR, filename);
            const origSize = fs.statSync(srcPath).size;
            origTotal += origSize;

            const base = path.parse(filename).name;
            const outPath = path.join(THUMBS_DIR, `${base}.webp`);

            const encoded = await session.evalExpr(`(async () => {
                const res = await fetch('${baseUrl}/assets/images/art/${filename}');
                if (!res.ok) throw new Error('Failed to fetch ${filename}: ' + res.status);
                const blob = await res.blob();
                const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
                const maxDim = Math.max(bmp.width, bmp.height);
                const scale = maxDim > ${MAX_THUMB_DIM} ? ${MAX_THUMB_DIM} / maxDim : 1;
                const targetW = Math.max(1, Math.round(bmp.width * scale));
                const targetH = Math.max(1, Math.round(bmp.height * scale));
                const canvas = document.createElement('canvas');
                canvas.width = targetW;
                canvas.height = targetH;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(bmp, 0, 0, targetW, targetH);
                bmp.close();
                return {
                    dataUrl: canvas.toDataURL('image/webp', ${WEBP_QUALITY}),
                    width: targetW,
                    height: targetH
                };
            })()`);

            const prefix = 'data:image/webp;base64,';
            if (!encoded?.dataUrl?.startsWith(prefix)) {
                throw new Error(`Chromium did not encode WebP for ${filename} (got prefix: ${encoded?.dataUrl?.slice(0, 32)})`);
            }

            const buf = Buffer.from(encoded.dataUrl.slice(prefix.length), 'base64');
            fs.writeFileSync(outPath, buf);
            thumbTotal += buf.length;
            console.log(`  ${filename} -> thumbs/${base}.webp (${encoded.width}x${encoded.height}, ${(buf.length / 1024).toFixed(1)} KB from ${(origSize / 1024).toFixed(1)} KB)`);
        }

        const pctSaved = ((1 - thumbTotal / origTotal) * 100).toFixed(1);
        console.log(`WebP thumbs total: ${(thumbTotal / 1024).toFixed(1)} KB (saved ${pctSaved}% vs ${(origTotal / 1024 / 1024).toFixed(2)} MB originals)`);
    } finally {
        await session.close();
    }
}

async function generateOgCard(cdpPort, baseUrl) {
    const session = await createCdpSession(cdpPort, 'about:blank');
    try {
        await session.send('Page.enable');
        await session.send('Runtime.enable');
        await session.send('Emulation.setDeviceMetricsOverride', {
            width: 1200,
            height: 630,
            deviceScaleFactor: 1,
            mobile: false
        });
        await session.send('Page.navigate', { url: `${baseUrl}/__og_card__` });

        for (let i = 0; i < 40; i++) {
            const loaded = await session.evalExpr(`document.readyState === 'complete'`).catch(() => false);
            if (loaded) break;
            await new Promise(r => setTimeout(r, 100));
        }

        await session.evalExpr(`Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2000))])`);
        await new Promise(r => setTimeout(r, 150));

        const shot = await session.send('Page.captureScreenshot', {
            format: 'png',
            clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 }
        });
        const buf = Buffer.from(shot.data, 'base64');
        fs.writeFileSync(OG_CARD_PATH, buf);
        console.log(`Generated assets/images/og-card.png (${buf.length} bytes)`);
    } finally {
        await session.close();
    }
}

async function main() {
    const profileDir = `/home/ghiridhars/chrome_media_tmp_${process.pid}`;
    fs.mkdirSync(profileDir, { recursive: true });
    const server = await startStaticServer();
    const cdpPort = await getFreePort();
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    let chrome = null;

    try {
        chrome = spawn('/snap/bin/chromium', [
            '--headless',
            '--no-sandbox',
            '--disable-gpu',
            `--remote-debugging-port=${cdpPort}`,
            `--user-data-dir=${profileDir}`,
            'about:blank'
        ], { stdio: 'ignore' });

        await waitForCdp(cdpPort);
        await generateWebpThumbs(cdpPort, baseUrl);
        await generateOgCard(cdpPort, baseUrl);
    } finally {
        if (chrome && !chrome.killed) {
            chrome.kill('SIGTERM');
            await new Promise(resolve => {
                chrome.once('exit', resolve);
                setTimeout(resolve, 1500);
            });
        }
        server.close();
        await new Promise(r => setTimeout(r, 500));
        fs.rmSync(profileDir, { recursive: true, force: true });
    }
}

main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
});
