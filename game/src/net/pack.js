// Packing of bytes without anything of the page, so that the game itself and the tests in Node can use it
// most: what comes out of a packed file may not blow up to any size, for a file can come from anybody
export const MOST = 600e6, pipe = async (u8, s, most = Infinity) => { const r = new Blob([u8]).stream().pipeThrough(s).getReader(), L = []; let n = 0, at = 0; for (;;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > most) { r.cancel().catch(() => {}); throw new Error('too large'); } L.push(value); } const all = new Uint8Array(n); for (let i = 0; i < L.length; i++) { all.set(L[i], at); at += L[i].length; L[i] = null; } return all; };
// the state of a battle is some 28 MB of plain bytes: packed off the main thread before it goes into the save, so that nothing stutters
export const squeeze = async u8 => { try { return globalThis.CompressionStream ? await pipe(u8, new CompressionStream('gzip')) : u8; } catch { return u8; } };
export const swell = async u8 => u8 && u8[0] === 0x1f && u8[1] === 0x8b ? pipe(u8, new DecompressionStream('gzip'), MOST) : u8;
