// Headless Chromium with software WebGL2, for screenshots and page tests.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = createRequire('/usr/lib/node_modules/')('playwright'); }
export const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
// Many test tools at the same time run the machine out of memory (then the kernel kills something, not always the one that asked): at most three browsers are open at once and none starts with less than 3 GB free. Further ones wait and say so. A standing page that nobody asks for five minutes ends itself (idle). OF_FIRST=1 skips the queue.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const LINE = '/tmp/openfilade-browsers', SEATS = 3, HOLD = 25 * 60e3;
function taken() { let n = 0; try { for (const f of readdirSync(LINE)) { let ok = false; try { process.kill(+f, 0); ok = Date.now() - +readFileSync(`${LINE}/${f}`, 'utf8') < HOLD; } catch { /* that program is gone */ } if (ok) n++; else rmSync(`${LINE}/${f}`, { force: true }); } } catch { /* nobody waits yet */ } return n; }
// memory still free on this machine: a browser with the whole game needs about 1.5 GB
const roomGB = () => { let a = 99; try { const m = readFileSync('/proc/meminfo', 'utf8'), n = k => +(new RegExp(k + ':\\s+(\\d+)').exec(m)?.[1] || 0) / 1048576; a = n('MemAvailable'); if (n('SwapTotal') > 1 && n('SwapFree') < 1.5) a = Math.min(a, 1); /* everything is already pushed out */ } catch { /* not Linux */ }
  try { const g = /^\d+:memory:(.*)$/m.exec(readFileSync('/proc/self/cgroup', 'utf8'))[1], d = '/sys/fs/cgroup/memory' + g + '/', n = f => +readFileSync(d + f, 'utf8'), st = readFileSync(d + 'memory.stat', 'utf8'), rss = +/^total_rss (\d+)/m.exec(st)[1]; a = Math.min(a, (n('memory.limit_in_bytes') - rss) / 1073741824 - .4); } catch { /* no limit for this group of programs */ } return a; };
export async function seat() { if (process.env.OF_FIRST) return; const t0 = Date.now(), end = t0 + 20 * 60e3; let said = 0; await new Promise(r => setTimeout(r, Math.random() * 900)); while (Date.now() < end ? taken() >= SEATS || roomGB() < 3 : roomGB() < 3 && Date.now() < end + 40 * 60e3) { /* after 20 minutes a place is no longer waited for, but there must still be memory */ if (Date.now() - said > 30e3) { said = Date.now(); console.error(`waiting for a free place: ${taken()} of ${SEATS} browsers open, ${roomGB().toFixed(1)} GB free (needs 3), ${Math.round((said - t0) / 1000)} s so far`); } await new Promise(r => setTimeout(r, 700 + Math.random() * 900)); } try { mkdirSync(LINE, { recursive: true }); writeFileSync(`${LINE}/${process.pid}`, String(Date.now())); process.on('exit', () => rmSync(`${LINE}/${process.pid}`, { force: true })); } catch { /* go on without */ } }
// for standing pages: call the returned function at every request; after five quiet minutes end() is called
export function idle(end, min = 5) { let t = Date.now(); if (!process.env.OF_FIRST) setInterval(() => { if (Date.now() - t > min * 60e3) { console.error(`closed by itself: nobody asked for ${min} minutes`); end(); } }, 5000).unref(); return () => { t = Date.now(); }; }
// Another browser than Chromium: 'firefox' or 'webkit' (the engine of Safari), as Playwright brings them. null when it is not on this computer.   npx playwright install --with-deps firefox webkit
export async function launch(kind) { const E = pw[kind]; if (!existsSync(E.executablePath())) return null; return E.launch(kind === 'firefox' ? { headless: !process.env.DISPLAY, /* without a screen it gets no 3D from the processor: xvfb-run -a node ... gives it one */ firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0, 'media.volume_scale': '0.0', 'media.peerconnection.ice.obfuscate_host_addresses': false, 'media.peerconnection.ice.loopback': true } } : kind === 'chromium' ? { args: [...GL_ARGS, '--disable-features=WebRtcHideLocalIpsWithMdns'] } : {}); }
export async function openPage(url, { width = 1280, height = 720, dsf = 1, log = true, args = [] } = {}) {
  await seat(); const browser = await pw.chromium.launch({ args: [...GL_ARGS, ...args, ...(process.env.OF_ARGS || '').split(' ').filter(Boolean)] }); // OF_ARGS=--font-render-hinting=full: letters on whole pixels, as on a usual Linux screen
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dsf });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on('pageerror', e => { errors.push(String(e.stack || e)); if (log) console.error('PAGEERROR', String(e.stack || e).slice(0, 2000)); });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (/GPU stall|Automatic fallback|swiftshader|closed before the connection is established/i.test(t)) return; /* the last one: the page itself gave up a board that was too slow */ errors.push(t); if (log) console.error('CONSOLE', m.type(), t.slice(0, 2500)); } });
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  return { browser, page, errors };
}
export async function grab(page, file, expr = 'window.__grab()') {
  const { writeFile } = await import('node:fs/promises');
  const d = await page.evaluate(expr);
  await writeFile(file, Buffer.from(d.split(',')[1], 'base64'));
}
