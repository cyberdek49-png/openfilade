// The timers of a page that nobody looks at sleep for a second and longer, those of a worker do not. In a network battle the others wait for this page, above all when the hub runs in it: as soon as it is hidden its clock is a worker.
import { SYS } from './wire.js';
let on = false;
export function wakeful() {
  const doc = globalThis.document; if (on || !doc || !globalThis.Worker || !globalThis.URL?.createObjectURL) return; on = true; const M = new Map(), code = 'const T=new Map();onmessage=e=>{const[i,ms]=e.data;if(ms<0){clearTimeout(T.get(i));T.delete(i)}else T.set(i,setTimeout(()=>{T.delete(i);postMessage(i)},ms))}'; let w = null, n = 1;
  const make = () => { if (w !== null) return w; try { w = new Worker(URL.createObjectURL(new Blob([code]))); w.onmessage = e => { const f = M.get(e.data); M.delete(e.data); f?.f(); }; w.onerror = e => { e.preventDefault(); const L = [...M.values()]; M.clear(); w = false; for (const f of L) setTimeout(f.f, 0); }; } catch { w = false; } return w; };
  SYS.later = (f, ms) => { if (!doc.hidden || !make()) return setTimeout(f, ms); const h = { i: n++, f }; M.set(h.i, h); w.postMessage([h.i, Math.max(0, ms || 0)]); return h; };
  SYS.stop = t => { if (t && typeof t === 'object') { if (M.delete(t.i) && w) w.postMessage([t.i, -1]); } else clearTimeout(t); };
}
