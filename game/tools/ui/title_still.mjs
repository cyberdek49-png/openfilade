// Takes the still pictures of the start screen: assets/ui/title.webp (2560 x 1440) and, for larger screens, assets/ui/title_4k.webp (3840 x 2160). They are shown until the living scene is ready and wherever WebGL is missing or the picture quality is "low".
//   node tools/ui/title_still.mjs [title | title_4k] [folder]       without a name both, the small one first; without a folder they go to assets/ui
// It opens the real page and stops it at the first picture of src/title.js, so that the living scene begins exactly with the still. That moment is drawn in pieces (still_tiles.js), without the menu. Needs about 2.5 GB of free memory and, without a graphics card, some minutes.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { startServer, ROOT } from '../lib/server.mjs';
import { openPage } from '../lib/browser.mjs';
const want = process.argv[2], dir = process.argv[3] || ROOT + '/assets/ui', SIZES = { title: [2560, 1440, .86, 1.7e6], title_4k: [3840, 2160, .84, 2.95e6] }, S = await startServer(0), { browser, page, errors } = await openPage(`${S.url}/assets/ui/index.json`, { width: 1280, height: 720, log: false }), t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s'; let ok = true;
try {
  await page.addInitScript(() => { window.__hold = true; }); page.on('console', m => { if (m.text().startsWith('piece ')) console.log('  ' + m.text()); }); await page.goto(`${S.url}/index.html?shot`, { timeout: 120000 }); await page.waitForFunction('window.__app?.title?.on', null, { timeout: 25 * 60000, polling: 1000 }); console.log('the scene stands', sec()); await page.addScriptTag({ content: await readFile(ROOT + '/tools/ui/still_tiles.js', 'utf8') });
  for (const [name, [W, H, quality, most]] of Object.entries(SIZES)) {
    if (want && want !== name) continue; const d = await page.evaluate(([W, H, quality, max]) => window.still_tiles({ W, H, quality, max, say: s => console.log(s) }), [W, H, quality, most]), file = `${dir}/${name}.webp`; await writeFile(file + '.tmp', Buffer.from(d.split(',')[1], 'base64')); await rename(file + '.tmp', file); console.log(`${file}, ${d.length * .75 >> 10} KB, ${sec()}`);
    if (dir === ROOT + '/assets/ui') { const list = dir + '/index.json', o = JSON.parse(await readFile(list, 'utf8').catch(() => '{}')); if (o[name] !== name + '.webp') { o[name] = name + '.webp'; await writeFile(list + '.tmp', JSON.stringify(o, null, 1) + '\n'); await rename(list + '.tmp', list); } }
  }
} catch (e) { ok = false; console.error('no picture:', e.message.split('\n')[0], errors.slice(-3).join(' | ').slice(0, 600)); }
await browser.close().catch(() => {}); S.srv.close(); process.exit(ok ? 0 : 1);
