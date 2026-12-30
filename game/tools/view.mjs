// Renders a model with the game's own renderer.   node tools/view.mjs <module under src/> <id[,id2,...]|all> [--out f.png] [--views game,close,turn,side,front,back,top] [--light day|winter|desert|dusk] [--paint camo_east] [--w 640 --h 480] [--burn 1] [--turret 40] [--elev 10] [--table NAME] [--span m] [--ground gravel] [--noao]
import { startServer } from './lib/server.mjs';
import { openPage } from './lib/browser.mjs';
import { createCanvasMontage } from './lib/montage.mjs';
const a = process.argv.slice(2), opt = {}; const pos = []; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[i + 1]?.startsWith('--') || a[i + 1] === undefined ? true : a[++i]; else pos.push(a[i]);
const [mod, id = 'all'] = pos; if (!mod) { console.log('usage: node tools/view.mjs art/vehicles/west.js leopard2 --out /tmp/x.png'); process.exit(1); }
const V = { game: { span: 42, yaw: 45 }, close: { fit: 1.15, yaw: 45 }, close2: { fit: 1.15, yaw: 135 }, close3: { fit: 1.15, yaw: 225 }, close4: { fit: 1.15, yaw: 315 }, side: { pitch: 4, yaw: 90, fit: 1.1 }, front: { pitch: 6, yaw: 0, fit: 1.1 }, back: { pitch: 6, yaw: 180, fit: 1.1 }, top: { pitch: 89, yaw: 90, fit: 1.1 }, low: { pitch: 22, yaw: 35, fit: 1.1 } };
let views = (opt.views || 'close,close2,close3,close4,side,game').split(',').flatMap(v => v === 'turn' ? ['close', 'close2', 'close3', 'close4'] : [v]).map(v => ({ ...V[v] })); if (opt.span) views.forEach(v => { v.span = +opt.span; });
const cfg = { mod, side: opt.side === undefined ? undefined : +opt.side, table: opt.table, w: +(opt.w || 640), h: +(opt.h || 480), light: opt.light, paint: opt.paint, burn: +(opt.burn || 0), turret: +(opt.turret || 0), elev: +(opt.elev || 0), ground: opt.ground, quality: opt.quality, args: opt.args ? JSON.parse(opt.args) : undefined, dirt: opt.dirt === undefined ? undefined : +opt.dirt, gap: opt.gap ? +opt.gap : undefined, noao: !!opt.noao }; if (id !== 'all') cfg.ids = id.split(',');
const { srv, url } = await startServer(0); const { browser, page } = await openPage(`${url}/tools/viewer.html?v=${opt.viewer || 'model'}#${encodeURIComponent(JSON.stringify(cfg))}`, { width: cfg.w, height: cfg.h });
try {
  await page.waitForFunction('window.__ready||window.__fail', null, { timeout: 120000 }); const f = await page.evaluate('window.__fail'); if (f) throw new Error(f);
  console.log(JSON.stringify(await page.evaluate('window.__info'))); const shots = []; for (const v of views) shots.push(await page.evaluate(v => window.__view(v), v));
  const out = opt.out || 'view.png'; await createCanvasMontage(page, shots, +(opt.cols || Math.min(3, shots.length)), out); console.log(out);
} finally { await browser.close(); srv.close(); }
