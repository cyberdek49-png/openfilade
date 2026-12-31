// Puts the colour strips (RGB) and height strips (grey) of a texture pack together into one block of RGBA layers. Runs in texworker.js or on the page. kind = { size, layers: [names], albedo: [files], height: [files] }
import { bring } from '../depot.js';
const canvas = (w, h) => globalThis.OffscreenCanvas ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
export async function bitmap(url) { const r = await bring(url); if (!r.ok) throw new Error(url + ' ' + r.status); return createImageBitmap(await r.blob()); }
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
export async function compose(base, kind, out, tick) {
  const n = kind.layers.length, S = kind.size, data = new Uint8Array(out * out * 4 * n), words = new Uint32Array(data.buffer), means = []; let layer = 0; const cv = canvas(out, out), cx = cv.getContext('2d', { willReadFrequently: true }); const strips = kind.albedo.map((f, i) => Promise.all([bitmap(base + f), bitmap(base + kind.height[i])]));
  for (const p of strips) {
    const [a, h] = await p, cnt = Math.round(a.height / S);
    for (let i = 0; i < cnt; i++, layer++) {
      cx.drawImage(a, 0, i * S, S, S, 0, 0, out, out); const A = cx.getImageData(0, 0, out, out).data; cx.drawImage(h, 0, i * S, S, S, 0, 0, out, out); const B = cx.getImageData(0, 0, out, out).data, WA = new Uint32Array(A.buffer), WB = new Uint32Array(B.buffer), o = layer * out * out;
      for (let k = 0; k < WA.length; k++) words[o + k] = WA[k] & 0xffffff | (WB[k] & 255) << 24;
      const m = [0, 0, 0]; let c = 0; for (let k = 0; k < A.length; k += 4 * 37, c++) for (let q = 0; q < 3; q++) m[q] += LIN[A[k + q]]; means.push(m.map(v => v / c)); tick?.(); // average colour of the layer, for colour matching
    }
    a.close?.(); h.close?.();
  }
  return { data, means };
}
