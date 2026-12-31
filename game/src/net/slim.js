// A state of a battle (sim/save.js) made ready for packing, before it travels to somebody who joins. Neighbours in its number fields are alike: the difference to the one before packs far better than the number itself, and of a fraction the first, second, third and fourth bytes among themselves. A third less has to travel.
//   await slim(bytes, rest) and fat(bytes) undo each other. Both work on a copy and leave the length as it is; only number fields are touched, the head that says where they lie stays readable
//   rest() -> promise   lets the game go on between two fields: whoever gives his state away is in the middle of a battle
const WIDE = { Int16Array: 2, Uint16Array: 2, Int32Array: 4, Uint32Array: 4, Float32Array: 4 }, BLOCK = 4096, LEAST = 600;
// Where the fields lie: [place, bytes, kind]
function* fields(u) {
  const D = new DataView(u.buffer, u.byteOffset, u.byteLength), n = D.getUint32(8), base = u.length - D.getUint32(12); for (const r of JSON.parse(new TextDecoder().decode(u.subarray(16, 16 + n))).rows) { const w = WIDE[r[1]]; if (!w || r[0] !== 't' && r[0] !== 'd') continue; const all = r[2] * w; let b = 0; if (r[0] === 't') b = all; else for (const k of r[4]) b += Math.min(BLOCK, all - k * BLOCK); if (b > LEAST) yield [base + r[3], b - b % w, w === 2 ? 2 : r[1] === 'Float32Array' ? 5 : 4]; }
}
export async function slim(bytes, rest) {
  const u = bytes.slice(); let t = performance.now(); for (const [at, n, k] of fields(bytes)) {
    if (rest && performance.now() - t > 5) { await rest(); t = performance.now(); }
    if (k === 2) { let p = 0; for (let i = at; i < at + n; i += 2) { const v = bytes[i] | bytes[i + 1] << 8, d = v - p; u[i] = d; u[i + 1] = d >> 8; p = v; } continue; }
    const m = n >> 2, a = at + m, b = a + m, c = b + m; let p = 0, o = 0; for (let i = at; i < at + n; i += 4) { const v = bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16 | bytes[i + 3] << 24, d = v - p | 0; p = v; if (k === 5) { u[at + o] = d; u[a + o] = d >> 8; u[b + o] = d >> 16; u[c + o++] = d >> 24; } else { u[i] = d; u[i + 1] = d >> 8; u[i + 2] = d >> 16; u[i + 3] = d >> 24; } }
  } return u;
}
export function fat(bytes) {
  const u = bytes.slice(); for (const [at, n, k] of fields(bytes)) {
    if (k === 2) { let p = 0; for (let i = at; i < at + n; i += 2) { p = p + (bytes[i] | bytes[i + 1] << 8) & 65535; u[i] = p; u[i + 1] = p >> 8; } continue; }
    const m = n >> 2, a = at + m, b = a + m, c = b + m; let p = 0, o = 0; for (let i = at; i < at + n; i += 4) { const d = k === 5 ? bytes[at + o] | bytes[a + o] << 8 | bytes[b + o] << 16 | bytes[c + o++] << 24 : bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16 | bytes[i + 3] << 24; p = p + d | 0; u[i] = p; u[i + 1] = p >> 8; u[i + 2] = p >> 16; u[i + 3] = p >> 24; }
  } return u;
}
