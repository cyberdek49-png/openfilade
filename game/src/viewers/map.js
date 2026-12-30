// Whole-map viewer for terrain and environment work: window.__view({x, y, span, yaw, pitch}).
import * as THREE from 'three';
import { Gfx } from '../render/gfx.js';
import { loadTextures } from '../render/textures.js';
import { Terrain } from '../render/terrain.js';
import { generateMap } from '../sim/mapgen.js';
import { LIGHTS } from '../render/light.js';
const cfg = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D')), cv = document.getElementById('c'); cv.width = cfg.w || 1280; cv.height = cfg.h || 720; cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
const g = new Gfx(cv, { quality: cfg.quality || 'high', preserve: true, pixelRatio: 1 }); g.resize(cv.width, cv.height); await loadTextures(g);
const dyn = p => import(p); let mp; try { mp = (await dyn('/bundle/sim/bplan.js')).makePlan; } catch { mp = (await dyn('/tools/lib/stubplan.mjs')).stubPlan; }
const map = generateMap(cfg.map || {}, { makePlan: mp }); g.setLight(LIGHTS[cfg.light || (map.time === 'dusk' ? 'dusk_' : '') + map.theme]); const terrain = new Terrain(g, map); window.__m = { g, map, terrain, THREE };
if (cfg.extra) await (await dyn('/bundle/' + cfg.extra)).default(window.__m, cfg);
window.__info = { size: map.size, towns: map.towns, flags: map.flags, starts: map.starts };
window.__view = v => { const at = v.at === 'town' ? map.towns[v.i || 0] : v.at === 'start' ? map.starts[v.i || 0] : v.at === 'river' ? { x: map.rivers[0].pts[v.i || 60][0], y: map.rivers[0].pts[v.i || 60][1] } : { x: map.size / 2, y: map.size / 2 }; const x = v.x ?? at.x + (v.dx || 0), y = v.y ?? at.y + (v.dy || 0); g.setView({ x, z: y, y: map.hAt(x, y), span: v.span || 60, yaw: v.yaw ?? 45, pitch: v.pitch ?? 35.264 }); g.render(0.016); return cv.toDataURL('image/png'); };
window.__ready = true;
