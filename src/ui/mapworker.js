// Worker: makes the real battlefield from map options and sends back its paper map. Message { id, opt, check } -> { id, model, ms, failed, fair } or { id, error }. A newer request makes older ones that wait worthless, the page simply ignores them.
import { modelOf, buffersOf } from './papermodel.js';
let queue = null, busy = false;
function run() { while (queue) { const { id, opt, check } = queue; queue = null; try { const t = performance.now(), r = modelOf(opt, check); postMessage({ id, ...r, ms: performance.now() - t }, buffersOf(r.model)); } catch (e) { postMessage({ id, error: String(e?.stack || e) }); } } busy = false; }
onmessage = e => { queue = e.data; if (!busy) { busy = true; setTimeout(run, 0); } };
