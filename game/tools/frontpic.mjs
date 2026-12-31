// A photograph of the war map for the front page of the repository: the same page as on the web site (site/front.html?pic), taken with Chromium.
//   node tools/frontpic.mjs --in world.json --out front.jpg [--wide 1600] [--high 840] [--sharp 2] [--now seconds]
// The GitHub job "War map" does this after every count (.github/workflows/war-map.yml). There are no names of people in the picture, only sectors and armies.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildFront } from './lib/frontpage.mjs';

const A = process.argv, arg = (k, d) => { const i = A.indexOf('--' + k); return i > 0 ? A[i + 1] : d; }, ROOT = new URL('../', import.meta.url).pathname, IN = arg('in', 'world.json'), OUT = path.resolve(arg('out', 'front.jpg')), W = +arg('wide', 1600), H = +arg('high', 840), SHARP = +arg('sharp', 2), NOW = arg('now', '');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'openfilade-front-')); for (const d of ['play/assets/ui', 'play/assets/fonts', 'media']) fs.mkdirSync(path.join(dir, d), { recursive: true });
await buildFront(dir); fs.copyFileSync(ROOT + 'assets/ui/filade-block.woff2', path.join(dir, 'play/assets/ui/filade-block.woff2')); fs.copyFileSync(ROOT + 'assets/fonts/inter.woff2', path.join(dir, 'play/assets/fonts/inter.woff2')); if (fs.existsSync(ROOT + 'site/icon.png')) fs.copyFileSync(ROOT + 'site/icon.png', path.join(dir, 'media/icon.png')); fs.copyFileSync(IN, path.join(dir, 'state.json'));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png' }, srv = http.createServer((q, r) => { const f = path.join(dir, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const need = createRequire(import.meta.url); let pw; try { pw = need('playwright'); } catch { pw = createRequire('/usr/lib/node_modules/')('playwright'); }
let bad = ''; const browser = await pw.chromium.launch(); try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: SHARP }); page.on('pageerror', e => { bad = String(e.message).slice(0, 200); }); await page.goto(`http://127.0.0.1:${srv.address().port}/front.html?pic&file=state.json${NOW ? '&now=' + NOW : ''}`);
  await page.waitForFunction(() => document.title === 'ready' && document.fonts.status === 'loaded', null, { timeout: 60000 }); await page.waitForTimeout(600); await page.screenshot({ path: OUT, type: 'jpeg', quality: 86 });
} finally { await browser.close(); srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
if (bad) { console.error('the page reports: ' + bad); process.exit(1); } console.log(`${path.basename(OUT)}: ${W * SHARP} x ${H * SHARP}, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
