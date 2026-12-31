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
  if (address()) return new Net(o); if (typeof globalThis.claude?.use === 'function') return new RoomNet(o); const Q = new URLSearchParams(globalThis.location?.search || ''), codes = Q.get('way') === 'direct' || invited().length > 8, boards = (Q.get('meet') || '').split(',').filter(u => /^wss?:\/\//.test(u));
  if (!codes && able() && globalThis.WebSocket) return new RoomNet({ ...o, way: 'free', use: trace => openFree(boards.length ? { points: boards, trace } : { trace }) }); return globalThis.RTCPeerConnection ? new DirectNet(o) : new Net(o);
}

// An invitation leads straight into a lobby: ...#join-abcde, and on the direct way ...#join=(the long code of code.js). A published page passes nothing else on to the one who opens it; ?s=multi&a=ABCDE does the same where the address is all ours
export const invited = () => { const m = /^#join(?:-([a-z0-9]{5}|[a-z0-9]{8})|=([a-z0-9]{60,400}))$/i.exec(globalThis.location?.hash || ''); return m ? m[1]?.toUpperCase() || m[2] : ''; };
export const linkTo = c => { const L = globalThis.location; return /^https?:$/.test(L?.protocol) ? `${L.origin}${L.pathname}#join=${c}` : c; };
// The link into a lobby where everybody meets at the same place: a friend who opens it has the game and is in
export const linkIn = code => { const L = globalThis.location, Q = new URLSearchParams(L?.search || ''), m = ['world', 'meet'].filter(k => Q.get(k)).map(k => k + '=' + encodeURIComponent(Q.get(k))).join('&'); return /^https?:$/.test(L?.protocol) ? `${L.origin}${L.pathname}${m && '?' + m}#join-${code.toLowerCase()}` : ''; };
export function invite(code) { const L = globalThis.location, h = code ? '#join-' + code.toLowerCase() : ''; if (!L || (code ? L.hash === h : !invited())) return; try { L.hash = h; } catch { /* a page without an address */ } }
