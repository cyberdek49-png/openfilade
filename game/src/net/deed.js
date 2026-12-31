// Whose game is it? On the free web page anybody can show any notice, so a game has to prove by itself who may speak for it. Without that a stranger could draw everybody away who clicks on the game of somebody else.
//   bound(key) -> w               the public word of a new game: four letters by chance, then the fingerprint of these and of the key of its opener. So nobody else can ever show that word as a game of his own
//   opened(w, key)                has this key opened it?
// When the opener has gone somebody else goes on with his game. So as long as he is there he signs who is in it. Such a DEED is [the keys, eight letters of each, his signature, his own key]. Whoever has taken over shows the deeds that lead from the opener to him.
//   deed(K, w, L) -> deed         K = the Keys of this page (keys.js), L = the keys of all who are in the game
//   names(deed, key)              is this key among them?
//   lawful(w, key, D) -> how often the game has changed hands until it came to this key: 0 = he has opened it, -1 = he cannot prove that it is his
// A key is 64 letters here. Checking a deed takes two thousandths of a second and is done once, the word of a game costs next to nothing.
import { print, word } from './secret.js';
import { long, short, signed } from './keys.js';
const PART = 8, MOST = 3, owns = new Map(), chains = new Map(), tail = (salt, key) => print(salt + '\n' + key, 8), text = (w, L) => 'openfilade deed 1\n' + w + '\n' + L, part = key => short(key).slice(0, PART), keep = (M, k, v) => { M.set(k, v); if (M.size > 4000) M.delete(M.keys().next().value); return v; };
export const bound = key => { const s = word(4); return s + tail(s, key); };
export function opened(w, key) { if (typeof w !== 'string' || w.length !== 12) return false; const k = w + key; return owns.get(k) ?? keep(owns, k, w.slice(4) === tail(w.slice(0, 4), key)); }
export const deed = (K, w, L) => { const s = [...new Set(L.map(part))].sort().join(''); return [s, K.mark(text(w, s)), short(K.me)]; };
export function names(d, key) { const p = part(key), s = d[0]; for (let i = 0; i < s.length; i += PART) if (s.startsWith(p, i)) return true; return false; }
const shaped = d => Array.isArray(d) && typeof d[0] === 'string' && d[0].length <= 64 * PART && !(d[0].length % PART) && typeof d[1] === 'string' && d[1].length === 86 && typeof d[2] === 'string' && d[2].length === 43;
export function lawful(w, key, D) {
  if (opened(w, key)) return 0; if (!Array.isArray(D) || !D.length || D.length > MOST || !D.every(shaped)) return -1; const k = print(JSON.stringify([w, key, D]), 24), was = chains.get(k); if (was !== undefined) return was;
  let last = null; for (const d of D) { const by = long(d[2]); if (!by || !(last ? names(last, by) : opened(w, by)) || !signed(text(w, d[0]), by, d[1])) return keep(chains, k, -1); last = d; } return keep(chains, k, names(last, key) ? D.length : -1);
}
