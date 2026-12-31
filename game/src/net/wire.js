// What the machines of a network battle agree on, used by the page (client.js, lockstep.js) and by the server (server/*.mjs). No imports, so that both sides can read it.
//
// THE STREAM. The server numbers the turns: turn n = the ticks 2n+1 and 2n+2 of the world. Ten times a second it closes a turn and sends everybody the orders that came in meanwhile, in one fixed order. Nobody simulates a tick whose orders have not arrived,
// everybody simulates the same ticks with the same orders, so all worlds stay equal and nothing else has to be sent. While the battle stands still (pause, waiting for somebody) orders go out at once as extra packets between two turns.
// A place in the stream is therefore { n, z }: all turns before n, and z extra packets behind them. With a saved state of some place and the packets from there on, anybody can join later.
//
// Text messages are JSON objects with t = kind. From the server in a battle:   T { n, c: [orders] } a turn   Z { n, z, c } an extra packet before turn n   B { n, z, to, L: [[n, orders, extra packets]] } everything since the place n, z (joining, or something was missing)
//   pause { n, by, left }   go { s } on again in s seconds   pace { ms } length of a turn (a slow computer sets the pace)   wait { L: [{ id, name, why, ms }], left }   save { id } "send me your state"   desync { tick }
// To the server:   c { L: [orders] }   a { n, z, o, h: [tick, fingerprint] } done up to here, o = turns in hand beyond need   pause { on }   end { tick, team }   in { }   load { k }
// Binary messages carry a state: [1, flags (1 first, 2 last), request number u32], in the first one also n, z and the length as u32, then packed bytes.
export const PROTO = 4, TURN = 2, TURN_MS = 100, MARK = 40; // MARK = ticks between two fingerprints
export const MAX = { text: 1 << 16, opt: 1 << 19, chunk: 1 << 15, state: 48e6, cmd: 6000, cmds: 48, name: 20, chat: 160 };
export const STATE = 1, HEAD = 6;

// Orders that say how things are held and not that something happens: where a man looks and walks who is steered by hand, the stick of a drone. They come many times a second, and in a turn only the last one counts (battle.js, steer)
export const STEER = c => c.c === 'hand' || c.c === 'stick' || c.c === 'fpv' && c.yaw !== undefined && c.on === undefined && c.end === undefined && c.boom === undefined;

// Time and packing go through this object, so that a test can put its own in: a whole network battle then runs in one process, as fast as the computer can, and always in the same way
export const SYS = { now: () => Date.now(), later: (f, ms) => setTimeout(f, ms), stop: t => clearTimeout(t), pack: u8 => pipe(u8, new CompressionStream('deflate-raw')), unpack: (u8, max) => pipe(u8, new DecompressionStream('deflate-raw'), max) };
// A deadline for somebody else. If this page stood still itself meanwhile (it was building a world, the computer slept), his answer may lie here unread: then it waits a moment, until the post has been read
export function due(f, ms) { const T = { h: null, n: 0 }, go = ms => { const t = SYS.now() + ms; T.h = SYS.later(() => { const late = SYS.now() - t; if (late > 400 && T.n++ < 3) go(Math.min(2500, late)); else f(); }, ms); T.h?.unref?.(); }; go(ms); return T; }
export const undue = T => { if (T) SYS.stop(T.h); };
// max: what comes from other people may not blow up to any size
async function pipe(u8, s, max = Infinity) { const r = new Blob([u8]).stream().pipeThrough(s).getReader(), L = []; let n = 0, at = 0; for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > max) { r.cancel().catch(() => {}); throw new Error('too large'); } L.push(value); } const all = new Uint8Array(n); for (const p of L) { all.set(p, at); at += p.length; } return all; }
export const pack = u8 => SYS.pack(u8), unpack = (u8, max) => SYS.unpack(u8, max);

// A state cut into binary messages
export function* cut(id, n, z, bytes) { const N = MAX.chunk; let at = 0, first = true; do { const part = bytes.subarray(at, at + N), h = first ? HEAD + 12 : HEAD, out = new Uint8Array(h + part.length), D = new DataView(out.buffer); at += part.length; out[0] = STATE; out[1] = (first ? 1 : 0) | (at >= bytes.length ? 2 : 0); D.setUint32(2, id); if (first) { D.setUint32(6, n); D.setUint32(10, z); D.setUint32(14, bytes.length); } out.set(part, h); first = false; yield out; } while (at < bytes.length); }
export const headOf = u => { const D = new DataView(u.buffer, u.byteOffset, u.byteLength), first = u[1] & 1; return { id: D.getUint32(2), first: !!first, last: !!(u[1] & 2), n: first ? D.getUint32(6) : 0, z: first ? D.getUint32(10) : 0, size: first ? D.getUint32(14) : 0, body: u.subarray(first ? HEAD + 12 : HEAD) }; };

// Names and lines of talk: no control characters, no invisible or direction-changing ones, single spaces
export const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
