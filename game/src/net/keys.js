// Who somebody is in a world without a server, and words that only one other person can read. A person is a pair of keys: what he signs with the secret one, everybody can check with the public one, which is his name for all machines. No account, no password.
//   const K = new Keys(secret)       secret = 64 letters from K.secret of another day, without it a new person is born         K.me = public key, 64 letters         K.secret whoever knows it is this person
//   K.sign({ kind, created_at, tags, content })     the same with pubkey, id and signature, as the Nostr relays want it (NIP-01, BIP 340)
//   K.seal(to, text) -> Promise of letters that only `to` can read, and that only K can have written            K.open(from, letters) -> Promise of the text, rejects for everything else
//   K.mark(text) -> 86 letters       signed(text, key, letters)     a signature under any text, for what is no message. The text has to begin with what it is for, so that nobody can use it for something else
//   checked(event) -> is it written by the one it names, and unchanged?  (1.6 ms)       whole(event) -> unchanged at least  (0.05 ms)        lock(word, text)  unlock(word, letters)     sealed for everybody who knows a word
//   short(public key) -> the same in 43 letters       long(short) -> 64 letters again, or ''
//   bits(id) -> how much work is in a message: zero bits at the beginning of its number (NIP-13)          mine({ ...event, pubkey }, n, stop) -> Promise of the event with the tag `nonce` and at least n bits, to be signed afterwards. It runs beside the page; stop = AbortSignal
//   dig(before, after, n, from, count) -> the first number between the two texts whose fingerprint has n bits, or -1     the work itself, also for a proof over something else than a message
// The curve is @noble/secp256k1 (MIT), the cipher AES-GCM of the browser: that one is only there on pages that came over https, from this computer or from a disk (able() says so).
import { getSharedSecret, hashes, schnorr } from '@noble/secp256k1';
import { sha } from './secret.js';
import { bytesOf, letters } from './stream.js';
hashes.sha256 = m => sha(m);
const utf8 = new TextEncoder(), words = new TextDecoder(), HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
export const hex = u => { let s = ''; for (const b of u) s += HEX[b]; return s; }, raw = s => { const u = new Uint8Array(s.length >> 1); for (let i = 0; i < u.length; i++) u[i] = parseInt(s.substr(i * 2, 2), 16); return u; };
export const isHex = (s, n) => typeof s === 'string' && s.length === n && /^[0-9a-f]+$/.test(s), able = () => !!globalThis.crypto?.subtle;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const short = h => { let s = '', v = 0, n = 0; for (let i = 0; i < 64; i++) { v = v << 4 | parseInt(h[i], 16); n += 4; if (n >= 6) { n -= 6; s += B64[v >> n & 63]; } } return s + B64[v << 6 - n & 63]; }, long = s => { if (!/^[\w-]{43}$/.test(s)) return ''; let h = '', v = 0, n = 0; for (const c of s) { v = v << 6 | B64.indexOf(c); n += 6; while (n >= 4 && h.length < 64) { n -= 4; h += (v >> n & 15).toString(16); } v &= 63; } return h; };
const textOf = e => JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content]);
// The cipher goes through this object, so that a test in virtual time can put its own in (netlab.mjs)
export const AES = {
  key: u => crypto.subtle.importKey('raw', u, 'AES-GCM', false, ['encrypt', 'decrypt']), seal: async (k, iv, u) => new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await k, u)), open: async (k, iv, u) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await k, u)),
};
const scramble = async (k, s) => { const iv = globalThis.crypto.getRandomValues(new Uint8Array(12)), c = await AES.seal(k, iv, utf8.encode(s)), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); return letters(u); }, plainly = async (k, s) => { const u = bytesOf(s); if (u.length < 28) throw new Error('too short'); return words.decode(await AES.open(k, u.subarray(0, 12), u.subarray(12))); }, keyOf = w => AES.key(sha('openfilade word ' + w));
export const lock = (w, s) => scramble(keyOf(w), s), unlock = (w, s) => plainly(keyOf(w), s);
// The number of a message is the fingerprint of all that is in it: nobody can put other words under the same number
export const whole = e => isHex(e.id, 64) && isHex(e.pubkey, 64) && hex(sha(textOf(e))) === e.id;
export function checked(e) { if (!isHex(e.sig, 128) || !Number.isInteger(e.created_at) || !Number.isInteger(e.kind) || typeof e.content !== 'string' || !Array.isArray(e.tags) || !whole(e)) return false; try { return schnorr.verify(raw(e.sig), raw(e.id), raw(e.pubkey)); } catch { return false; } }

const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export function signed(text, key, s) { try { const u = unb64(s); return u.length === 64 && isHex(key, 64) && schnorr.verify(u, sha(text), raw(key)); } catch { return false; } }

export class Keys {
  constructor(secret) { const k = schnorr.keygen(), own = isHex(secret, 64); this.secret = own ? secret : hex(k.secretKey); this.key = own ? raw(secret) : k.secretKey; this.me = hex(schnorr.getPublicKey(this.key)); this.with = new Map(); }
  sign(o) { const e = { kind: o.kind, created_at: o.created_at, tags: o.tags, content: o.content, pubkey: this.me }, h = sha(textOf(e)); e.id = hex(h); e.sig = hex(schnorr.sign(h, this.key)); return e; }
  mark(text) { return b64(schnorr.sign(sha(text), this.key)); }
  // One key for every pair of people: both can compute it, nobody else can. The words in front make sure that it is never used for anything else
  pair(o) { let k = this.with.get(o); if (!k) { if (!isHex(o, 64)) throw new Error('no key'); const p = new Uint8Array(33); p[0] = 2; p.set(raw(o), 1); const x = getSharedSecret(this.key, p).slice(1), t = utf8.encode('openfilade 1 ' + [this.me, o].sort().join(' ')), u = new Uint8Array(x.length + t.length); u.set(x); u.set(t, x.length); this.with.set(o, k = AES.key(sha(u))); if (this.with.size > 400) this.with.delete(this.with.keys().next().value); } return k; }
  async seal(to, s) { return scramble(this.pair(to), s); }
  async open(from, s) { return plainly(this.pair(from), s); }
}

// --- work ---------------------------------------------------------------------------------------------------------------
export function bits(id) { let n = 0; for (let i = 0; i < id.length; i++) { const v = parseInt(id[i], 16); if (!v) { n += 4; continue; } return n + Math.clz32(v) - 28; } return n; }
// SHA-256 for this one purpose: what stands before the number is computed only once. Everything it needs is inside, because its text is also the program of the worker
export function dig(pre, post, n, from, count) {
  const K = [], H = []; { const f = v => (v - Math.floor(v)) * 4294967296 | 0; for (let p = 2, k = 0; k < 64; p++) { let ok = true; for (let d = 2; d * d <= p; d++) if (p % d === 0) { ok = false; break; } if (!ok) continue; if (k < 8) H[k] = f(Math.sqrt(p)); K[k++] = f(Math.cbrt(p)); } }
  const T = new TextEncoder(), a = T.encode(pre), b = T.encode(post), D = 10, L = a.length + D + b.length, N = L + 72 >> 6 << 6, u = new Uint8Array(N), V = new DataView(u.buffer), C = Int32Array.from(K), W = new Int32Array(64); u.set(a); u.set(b, a.length + D); u[L] = 128; V.setUint32(N - 8, Math.floor(L / 536870912)); V.setUint32(N - 4, L * 8 >>> 0);
  const block = (h, o) => { for (let i = 0; i < 16; i++) W[i] = u[o + i * 4] << 24 | u[o + i * 4 + 1] << 16 | u[o + i * 4 + 2] << 8 | u[o + i * 4 + 3]; for (let i = 16; i < 64; i++) { const x = W[i - 15], y = W[i - 2]; W[i] = W[i - 16] + W[i - 7] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ x >>> 3) + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ y >>> 10) | 0; } let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7]; for (let t = 0; t < 64; t++) { const x = k + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + C[t] + W[t] | 0, y = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0; k = g; g = f; f = e; e = d + x | 0; d = c; c = b; b = a; a = x + y | 0; } h[0] = h[0] + a | 0; h[1] = h[1] + b | 0; h[2] = h[2] + c | 0; h[3] = h[3] + d | 0; h[4] = h[4] + e | 0; h[5] = h[5] + f | 0; h[6] = h[6] + g | 0; h[7] = h[7] + k | 0; };
  const mid = Int32Array.from(H), h = new Int32Array(8), at = a.length >> 6 << 6, w = a.length; for (let o = 0; o < at; o += 64) block(mid, o); for (let v = from, end = from + count; v < end; v++) { let q = v; for (let i = D - 1; i >= 0; i--) { u[w + i] = 48 + q % 10; q = Math.floor(q / 10); } h.set(mid); for (let o = at; o < N; o += 64) block(h, o); if (Math.clz32(h[0]) >= n || !h[0] && 32 + Math.clz32(h[1]) >= n) return v; } return -1;
}
let bench = null; // the workers, made when they are needed for the first time: half of the processors, four at most. A page that may not have any digs a little between two pictures
const diggers = () => { if (bench) return bench; try { const u = URL.createObjectURL(new Blob(['const dig=' + dig + ';onmessage=e=>{const[i,...a]=e.data;postMessage([i,dig(...a)])}'])); bench = Array.from({ length: Math.max(1, Math.min(4, (globalThis.navigator?.hardwareConcurrency || 2) >> 1)) }, () => { const w = new Worker(u), M = new Map(), f = (...a) => new Promise(ok => { M.set(++n, ok); w.postMessage([n, ...a]); }); let n = 0; w.onmessage = e => { const g = M.get(e.data[0]); M.delete(e.data[0]); g?.(e.data[1]); }; w.onerror = e => { e.preventDefault?.(); f.dead = true; for (const g of M.values()) g(-2); M.clear(); }; return f; }); } catch { bench = []; } return bench; };
// The number that makes the fingerprint of before + number + after begin with n zero bits. How long it takes is luck: one in twenty needs three times as long as usual. So several look side by side, everybody takes the next piece when he has done one, and the first one who finds it ends it for all
export async function work(pre, post, n, stop) {
  const page = !!globalThis.document, D = page ? diggers().filter(d => !d.dead) : []; let v = 1e9 + Math.floor(Math.random() * 5e8), r = -1; const next = c => { if (stop?.aborted) throw new Error('stopped'); return (v += c) - c; };
  if (D.length) await new Promise((ok, no) => { let left = D.length; for (const d of D) (async () => { while (r < 0) { const q = await d(pre, post, n, next(100000), 100000); if (q === -2) break; if (q >= 0 && r < 0) r = q; } if (r >= 0 || !--left) ok(); })().catch(no); });
  for (const c = page ? 4000 : 100000; r < 0;) { r = dig(pre, post, n, next(c), c); await new Promise(ok => setTimeout(ok, 0)); } return r;
}
export async function mine(e, n, stop) { const tags = e.tags.filter(t => t[0] !== 'nonce'), X = '0000000000', s = textOf({ ...e, tags: [...tags, ['nonce', X, String(n)]] }), i = s.lastIndexOf(`["nonce","${X}"`) + 10; return { ...e, tags: [...tags, ['nonce', String(await work(s.slice(0, i), s.slice(i + 10), n, stop)), String(n)]] }; }
