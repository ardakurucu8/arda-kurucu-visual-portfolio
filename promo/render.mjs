// Renders the launch film to out/ardakurucu-now-live.mp4
//   npm run render            → final quality (1.6M points, 12-sample motion blur)
//   npm run render -- --fast  → quick check (fewer points, 4 samples)
import { chromium } from 'playwright';
import ffmpegStatic from 'ffmpeg-static';
const ffmpegPath = process.env.FFMPEG_PATH || ffmpegStatic;
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const fast = process.argv.includes('--fast');
const fromArg = process.argv.find((a) => a.startsWith('--frames='));
const POINTS = fast ? 400000 : 1600000, SUB = fast ? 4 : 12;
const outDir = path.join(root, 'out'); fs.mkdirSync(outDir, { recursive: true });
const name = fast ? 'ardakurucu-now-live-fast' : 'ardakurucu-now-live';
const silent = path.join(outDir, `${name}.video.tmp.mp4`), tmp = path.join(outDir, `${name}.tmp.mp4`), final = path.join(outDir, `${name}.mp4`);

const types = { '.js': 'text/javascript', '.html': 'text/html', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (!p.startsWith(root)) { r.writeHead(403); r.end(); return; }
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(d); });
}).listen(0);
const port = server.address().port;

const gpuArgs = process.platform === 'darwin'
  ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu']
  : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
let browser;
const tries = [
  process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH },
  { channel: 'chrome' }, { channel: 'msedge' }, {},
].filter(Boolean);
for (const opt of tries) {
  try { browser = await chromium.launch({ ...opt, args: gpuArgs }); break; } catch { /* try next */ }
}
if (!browser) { console.error('\nNo browser found. Run once:  npx playwright install chromium   and try again.\n'); process.exit(1); }

const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('pageerror', (e) => console.error('[page]', e.message));
await page.goto(`http://localhost:${port}/index.html?points=${POINTS}`);
await page.waitForFunction(() => window.isReady || window.initError, null, { timeout: 0 });
const err = await page.evaluate(() => window.initError); if (err) { console.error(err); process.exit(1); }
const gl = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
const { FRAMES } = await page.evaluate(() => window.ready);
let [f0, f1] = [0, FRAMES];
if (fromArg) [f0, f1] = fromArg.split('=')[1].split('-').map(Number);
console.log(`GPU: ${gl}\nRendering ${f1 - f0} frames · ${POINTS.toLocaleString()} points · ${SUB}× motion blur${fast ? ' (fast check)' : ''}`);

const ff = spawn(ffmpegPath, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-',
  '-c:v', 'libx264', '-preset', fast ? 'veryfast' : 'slow', '-crf', fast ? '20' : '15', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] });
const start = Date.now();
for (let f = f0; f < f1; f++) {
  const url = await page.evaluate(([f, s]) => window.frameJPEG(f, 0.97, s), [f, SUB]);
  const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  const done = f - f0 + 1, el = (Date.now() - start) / 1000, eta = el / done * (f1 - f0 - done);
  process.stdout.write(`\r  frame ${done}/${f1 - f0}  ·  ${el.toFixed(0)}s elapsed  ·  ~${eta.toFixed(0)}s left   `);
}
ff.stdin.end();
await new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error('ffmpeg failed ' + c)))));
await browser.close(); server.close();

// add the score
await new Promise((r, j) => spawn(ffmpegPath, ['-y', '-loglevel', 'error', '-i', silent, '-i', path.join(root, 'assets/score.wav'),
  '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', tmp], { stdio: 'inherit' })
  .on('close', (c) => (c === 0 ? r() : j(new Error('mux failed')))));
fs.renameSync(tmp, final); fs.unlinkSync(silent);
console.log(`\n\nDone in ${((Date.now() - start) / 60000).toFixed(1)} min →  ${final}`);
