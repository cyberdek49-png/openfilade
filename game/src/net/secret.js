// Who somebody is, when there is no server and everybody in the room hears every word: SHA-256 written out (the page may come from plain http or from a disk, where the browser offers none), words by chance, and what a hub in a page needs of it.
//   sha(text | bytes) -> 32 bytes     print(text, n) -> n characters of its fingerprint     word(n, letters)     stretch(password, salt)     PAGE_KIT for hub.js     chain(secret, k)
const K = [], H = []; { const f = v => (v - Math.floor(v)) * 2 ** 32 | 0; for (let p = 2, n = 0; n < 64; p++) { let prime = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { prime = false; break; } if (!prime) continue; if (n < 8) H[n] = f(Math.sqrt(p)); K[n++] = f(Math.cbrt(p)); } }
const utf8 = new TextEncoder(), W = new Int32Array(64);
export function sha(d) {
  const u = typeof d === 'string' ? utf8.encode(d) : d, n = u.length, N = n + 72 >> 6 << 6, b = new Uint8Array(N), D = new DataView(b.buffer), h = H.slice(); b.set(u); b[n] = 128; D.setUint32(N - 8, Math.floor(n / 2 ** 29)); D.setUint32(N - 4, n * 8 % 2 ** 32);
  for (let o = 0; o < N; o += 64) {
    for (let i = 0; i < 64; i++) if (i < 16) W[i] = D.getInt32(o + i * 4); else { const x = W[i - 15], y = W[i - 2]; W[i] = W[i - 16] + W[i - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10) | 0; }
    let [a, c, e, f, g, i, j, k] = h; for (let t = 0; t < 64; t++) { const x = k + ((g >>> 6 | g << 26) ^ (g >>> 11 | g << 21) ^ (g >>> 25 | g << 7)) + (g & i ^ ~g & j) + K[t] + W[t] | 0, y = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & c ^ a & e ^ c & e) | 0; k = j; j = i; i = g; g = f + x | 0; f = e; e = c; c = a; a = x + y | 0; }
    [a, c, e, f, g, i, j, k].forEach((v, q) => { h[q] = h[q] + v | 0; });
  } const out = new Uint8Array(32), O = new DataView(out.buffer); h.forEach((v, i) => O.setInt32(i * 4, v)); return out;
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', text = u => { let s = ''; for (let i = 0; i < u.length; i += 3) { const v = u[i] << 16 | (u[i + 1] || 0) << 8 | (u[i + 2] || 0); s += B64[v >> 18] + B64[v >> 12 & 63] + B64[v >> 6 & 63] + B64[v & 63]; } return s; };
export const print = (s, n = 12) => text(sha(s)).slice(0, n);
// Chance that nobody can guess. pick(n) = 0 .. n-1, every number equally often
const noise = n => globalThis.crypto.getRandomValues(new Uint8Array(n)); export const pick = n => { const top = 2 ** 32 - 2 ** 32 % n, a = new Uint32Array(1); do globalThis.crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
export const word = (n, abc = 'abcdefghijklmnopqrstuvwxyz0123456789') => { let s = ''; while (s.length < n) s += abc[pick(abc.length)]; return s; };
// A password goes through some thousand rounds: whoever hears the answer cannot try out many of them
export function stretch(pass, salt) { let u = sha(salt + '\n' + pass); const b = new Uint8Array(64); for (let i = 0; i < 4000; i++) { b.set(u); b.set(sha(b), 32); u = sha(b); } return text(u).slice(0, 32); }
export const proof = (pass, lock, id) => print(stretch(pass, lock.s) + '\n' + lock.n + '\n' + id, 32);
// Coming back: nobody sends his secret, everybody hears everything. Who comes first leaves the end of a chain (each link is the fingerprint of the one before it), who comes back shows the link before the end: only he can know it, and the next time it is worth nothing
export const LINKS = 48, chain = (secret, k) => { let s = secret; for (let i = k; i < LINKS; i++) s = print('link' + s, 24); return s; };

// What the hub needs at its place (hub.js, kit). The server has its own: scrypt and the frames of its sockets (server/hub.mjs)
export const PAGE_KIT = {
  id: key => print('openfilade' + key, 12), word, pick, ready: m => m,
  // a password is never sent: the hub says salt and a number for once, the answer fits only the one who was asked
  lock: async pass => { const s = word(10); return { s, k: stretch(pass, s), n: new Map() }; },
  ask: (L, id) => { const n = word(10); L.n.set(id, n); if (L.n.size > 60) L.n.delete(L.n.keys().next().value); return { lock: { s: L.s, n } }; },
  open: async (L, m, id) => { const n = L.n.get(id); L.n.delete(id); return !!n && typeof m.proof === 'string' && m.proof === print(L.k + '\n' + n + '\n' + id, 32); },
};
