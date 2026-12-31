// Worker: makes real battlefields from map options, while the page goes on drawing.
//   { id, opt, check }     -> { id, model, ms, failed, fair } or { id, error }     the paper map of one. A newer request makes older ones that wait worthless, the page simply ignores them.
//   { id, field: opt, sheet } -> { id, step, share } ... { id, model } (when sheet is set) ... { id, field, works, build } or { id, error }     everything a battle needs of its map: ground, tiles and ways (sim/ready.js), and what the
//                             picture of the ground is made of (render/landworks.js)
import { modelOf, paperModel, buffersOf } from './papermodel.js';
import { generateMap } from '../sim/mapgen.js';
import { makePlan } from '../sim/bplan.js';
import { field, freight } from '../sim/ready.js';
import { landWorks } from '../render/landworks.js';
import { BUILD } from '../sim/stamp.js';
let queue = null, jobs = [], busy = false, last = null, idle = 0;
// The last battlefield stays for a few seconds: whoever has just looked at its sheet often wants to fight on it
const make = opt => { const k = JSON.stringify(opt); clearTimeout(idle); idle = setTimeout(() => { last = null; }, 6000); if (last?.k !== k) { last = null; last = { k, map: generateMap(opt, { makePlan }) }; } return last.map; };
function battle({ id, field: opt, sheet }) {
  const say = (step, share) => postMessage({ id, step, share }), t = performance.now(); say('ground', 0); const map = make(opt); last = null; if (sheet) { const model = paperModel(map, opt); postMessage({ id, model, ms: performance.now() - t }, buffersOf(model)); }
  const works = {}, F = field(opt, { makePlan, map, step: (n, k) => { if (n === 'ways') say('ways', k * .55); } }); say('picture', .55); for (const k of landWorks(map, works)) say('picture', .55 + .45 * k); say('picture', 1); const L = new Set([...freight(F), ...freight(works)]); postMessage({ id, field: F, works, build: BUILD }, [...L]);
}
function run() { while (jobs.length || queue) { let m = jobs.shift(); try { if (m) { battle(m); continue; } m = queue; queue = null; const t = performance.now(), r = modelOf(m.opt, m.check, make); postMessage({ id: m.id, ...r, ms: performance.now() - t }, buffersOf(r.model)); } catch (e) { postMessage({ id: m.id, error: String(e?.stack || e) }); } } busy = false; }
onmessage = e => { if (e.data.field) { jobs.push(e.data); if (queue && !queue.check && JSON.stringify(queue.opt) === JSON.stringify(e.data.field)) queue = null; } else queue = e.data; if (!busy) { busy = true; setTimeout(run, 0); } };
