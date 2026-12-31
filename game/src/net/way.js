// Which way leads to other people depends on where this copy of the page came from. It is picked here, so that nobody has to ask:
//   server   the page was handed out by server/relay.mjs, or ?relay=ws://... names one: everybody who opens the same address meets there (client.js)
//   room     a published page: everybody who can open it and is signed in. The hub runs in the page of the host (room.js)
//   free     any other web server: everybody who has the game open, wherever it came from. They find each other on public notice boards, and play from browser to browser (free.js)
//   direct   where no board can be reached, or with ?way=direct: from browser to browser, with codes that the players send each other (direct.js)
// net.way says which one it is. All of them offer the same calls and events (ui/lobby.js describes them); net.state is 'none' if nothing of that works in this browser.
import { Net, address } from './client.js';
import { RoomNet } from './room.js';
import { DirectNet } from './direct.js';
import { openFree } from './free.js';
import { able } from './keys.js';

// ?meet=wss://...,wss://... names other boards than those of the game: for a club of its own, and for tests
export function makeNet(o) {
  if (address()) return new Net(o); if (typeof globalThis.claude?.use === 'function') return new RoomNet(o); const Q = new URLSearchParams(globalThis.location?.search || ''), codes = Q.get('way') === 'direct' || invited().length > 40, boards = (Q.get('meet') || '').split(',').filter(u => /^wss?:\/\//.test(u));
  if (!codes && able() && globalThis.WebSocket) return new RoomNet({ ...o, way: 'free', use: o => openFree(boards.length ? { points: boards, ...o } : o) }); return globalThis.RTCPeerConnection ? new DirectNet(o) : new Net(o);
}

// An invitation leads straight into a lobby: ...#join-abcde, on the free web page with the word of the game behind it (...#join-abcde.k3f0Ab7-Xz_q, RoomNet.ref), because two games may have the same code. On the direct way it is ...#join=(the long code of code.js). A published page passes nothing else on to the one who opens it; ?s=multi&a=ABCDE does the same where the address is all ours
const asked = s => { const m = /#join(?:-([a-z0-9]{5}|[a-z0-9]{8})(\.[\w-]{12})?|=([a-z0-9]{60,400}))$/i.exec(s); return m ? m[1] ? m[1].toUpperCase() + (m[2] || '') /* the word of the game: large and small letters differ */ : m[3] : ''; };
export const invited = () => asked(globalThis.location?.hash || '');
// What somebody has typed or pasted where a code is asked for: a code, with or without a dash in the middle, or the whole link that leads into a game
export const typed = s => asked(String(s).trim()) || String(s).replace(/[^a-z0-9]/gi, '').slice(0, 12).toUpperCase();
export const linkTo = c => { const L = globalThis.location; return /^https?:$/.test(L?.protocol) ? `${L.origin}${L.pathname}#join=${c}` : c; };
// The link into a lobby where everybody meets at the same place: a friend who opens it has the game and is in
const small = s => { const [c, w] = s.split('.'); return c.toLowerCase() + (w ? '.' + w : ''); };
export const linkIn = code => { const L = globalThis.location, Q = new URLSearchParams(L?.search || ''), m = ['world', 'meet'].filter(k => Q.get(k)).map(k => k + '=' + encodeURIComponent(Q.get(k))).join('&'); return /^https?:$/.test(L?.protocol) ? `${L.origin}${L.pathname}${m && '?' + m}#join-${small(code)}` : ''; };
export function invite(code) { const L = globalThis.location, h = code ? '#join-' + small(code) : ''; if (!L || (code ? L.hash === h : !invited())) return; try { L.hash = h; } catch { /* a page without an address */ } }
