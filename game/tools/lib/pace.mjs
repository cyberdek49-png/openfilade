// How fast is this computer right now? Limits in milliseconds were written for one computer; on a slower or a busy one (GitHub lends out very different ones) a check would fail although nothing in the game has become slower.
//   limit * slow()        1 on a computer as fast as the one the limits were written for or faster, 1.6 on one that needs 1.6 times as long for the same piece of work at this moment
//   limit * slow('wall')  the same by the clock on the wall: other programs that take the processor away count as well
const N = 1 << 16, A = new Float64Array(N), B = new Int32Array(N), REF = 3.6; for (let i = 0, r = 7; i < N; i++) { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; A[i] = (r & 1023) / 64; B[i] = r & (N - 1); }
// a bit of everything a tick of the battle does: distances, look-ups all over a table, small objects
const work = () => { let s = 0, k = 0; const L = []; for (let i = 0; i < 700000; i++) { k = B[(k + i) & (N - 1)]; const dx = A[k] - A[i & (N - 1)], dy = A[(k + 77) & (N - 1)] - 8; s += Math.sqrt(dx * dx + dy * dy); if ((i & 63) === 0) { L.push({ x: dx, y: dy, k }); if (L.length > 400) L.splice(0, 200); } } return s + L.length; };
const once = kind => { const c = process.cpuUsage(), t = performance.now(); work(); const u = process.cpuUsage(c); return kind === 'wall' ? performance.now() - t : (u.user + u.system) / 1000; };
for (let i = 0; i < 6; i++) work();
export const measure = (kind = 'cpu', n = 5) => Array.from({ length: n }, () => once(kind)).sort((a, b) => a - b)[n >> 1]; export const slow = (kind = 'cpu', n = 5) => Math.max(1, measure(kind, n) / REF);
