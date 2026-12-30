// Packing of bytes without anything of the page, so that the game itself and the tests in Node can use it
const pipe = async (u8, s) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(s)).arrayBuffer());
// the state of a battle is some 28 MB of plain bytes: packed off the main thread before it goes into the save, so that nothing stutters
export const squeeze = async u8 => { try { return globalThis.CompressionStream ? await pipe(u8, new CompressionStream('gzip')) : u8; } catch { return u8; } };
export const swell = async u8 => u8 && u8[0] === 0x1f && u8[1] === 0x8b ? pipe(u8, new DecompressionStream('gzip')) : u8;
