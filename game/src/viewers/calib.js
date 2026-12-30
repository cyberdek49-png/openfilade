// Colour calibration: every surface as a big flat square in full sun, measured on the finished picture, tints solved until it matches TARGET.
import * as THREE from 'three';
import { Gfx } from '../render/gfx.js';
import { loadTextures } from '../render/textures.js';
import { Terrain } from '../render/terrain.js';
import { LIGHTS } from '../render/light.js';
import { TARGET, LAYER, ROAD } from '../render/palette.js';
import { G } from '../art/mats.js';
import { SURF } from '../sim/surf.js';
const cfg = JSON.parse(decodeURIComponent(location.hash.slice(1) || '%7B%7D')), cv = document.getElementById('c'); cv.width = cfg.w || 900; cv.height = cfg.h || 560; cv.style.width = cv.width + 'px'; cv.style.height = cv.height + 'px';
const g = new Gfx(cv, { quality: 'medium', preserve: true, pixelRatio: 1 }); g.resize(cv.width, cv.height); await loadTextures(g); g.post.params.vignette = 0;
const B = 48, C = 96, N = C * 4, N2 = C * 2, size = C * 2.4, H = new Float32Array((C + 1) * (C + 1)), surf = new Uint8Array(N2 * N2), lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), hex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255));
for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) surf[j * N2 + i] = Math.min(3, (i * 4 / N2) | 0) + 4 * Math.min(3, (j * 4 / N2) | 0);
const theme = cfg.theme || 'autumn', map = { theme, size, C, N, N2, H, surf, fdir: new Uint8Array(C * C).fill(2), roadD: new Uint8Array(N2 * N2).fill(255), roadK: new Uint8Array(N2 * N2), rivers: [], water: new Uint8Array(C * C), waterLevel: -99, hAt: () => 0 }; g.setLight(LIGHTS[cfg.light || theme]); const ter = new Terrain(g, map), two = document.createElement('canvas'); two.width = cv.width; two.height = cv.height; const cx = two.getContext('2d', { willReadFrequently: true });
g.setView({ x: size / 2, y: 0, z: size / 2, span: size * .86, yaw: 45, pitch: 35.264 }); void B;
const read = () => { g.render(.016); cx.drawImage(cv, 0, 0); const o = []; for (let s = 0; s < 16; s++) { const x = ((s % 4) + .5) * size / 4, z = ((s >> 2) + .5) * size / 4, q = new THREE.Vector3(x, 0, z).project(g.camera), px = (q.x * .5 + .5) * cv.width, py = (.5 - q.y * .5) * cv.height, rw = 34, rh = 14, d = cx.getImageData(px - rw, py - rh, rw * 2, rh * 2).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) a[c] += lin(d[i + c] / 255); o.push(a.map(v => v / (d.length / 4))); } return o; };
const srgb = v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)).toString(16).padStart(2, '0'), U = ter.uniforms.uSf.value, LT = ter.uniforms.uLt.value, keep = U.map(v => v.clone()), names = Object.keys(G), n = cfg.n || 3, step = (t, want, got) => ['x', 'y', 'z'].forEach((c, i) => { t[c] = Math.min(6, Math.max(.03, t[c] * Math.pow(want[i] / Math.max(1e-4, got[i]), .96))); });
// 1: every texture layer alone
for (const v of LT) v.set(1, 1, 1); const seenL = {}; for (let base = 0; base < names.length; base += 16) for (let k = 0; k <= n; k++) { for (let i = 0; i < 16; i++) { const l = G[names[base + i]] ?? 0; U[i * 2].set(l, l, 0, 0); U[i * 2 + 1].set(1, 1, 1, 8); } const o = read(); for (let i = 0; i < 16; i++) { const id = names[base + i]; if (!id) continue; if (k === n) seenL[id] = '#' + o[i].map(srgb).join('') + '/' + LAYER[theme][id]; else step(LT[G[id]], hex(LAYER[theme][id]), o[i]); } }
// 2: the mixed surfaces
SURF.forEach((s, i) => { U[i * 2].copy(keep[i * 2]); U[i * 2 + 1].copy(keep[i * 2 + 1]); U[i * 2 + 1].x = U[i * 2 + 1].y = U[i * 2 + 1].z = 1; }); let last; for (let k = 0; k <= n; k++) { last = read(); if (k < n) SURF.forEach((s, i) => step(U[i * 2 + 1], hex(TARGET[theme][s.id]), last[i])); }
const r3 = v => [v.x, v.y, v.z].map(q => +q.toFixed(3)), out = {}; SURF.forEach((s, i) => { out[s.id] = r3(U[i * 2 + 1]); }); out.layer = LT.map(r3); const th = ter.th, of = { track: th.track, rut: th.rut, road: th.road, tar: th.tar, spoil: th.earth, deep: th.earthDark, shoulder: th.shoulder, scorch: G.scorch }; out.road = {}; for (const [id, l] of Object.entries(of)) { const a = hex(ROAD[theme][id]), b = hex(LAYER[theme][names.find(n => G[n] === l)]); out.road[id] = a.map((v, c) => +(v / b[c]).toFixed(3)); }
window.__info = { theme, tint: out, layers: seenL, seen: Object.fromEntries(SURF.map((s, i) => [s.id, '#' + last[i].map(srgb).join('') + ' goal ' + TARGET[theme][s.id]])) }; window.__view = () => cv.toDataURL('image/png'); window.__ready = true;
