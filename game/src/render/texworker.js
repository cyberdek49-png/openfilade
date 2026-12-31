// Decodes the pictures of one texture array away from the page, so that menus and loading screen keep moving. In: { id, base, kind, out, depot? }   out: { id, data, means } or { id, error }, and { id, tick } per layer
//   { id, base, need, snow, depot? }   leaf drawings for the plants of a map, out: what cutLeaves() of leafart.js returns
import { compose } from './texcompose.js';
import { cutLeaves, leafPicture } from './leafart.js';
import { setDepot } from '../depot.js';
onmessage = async e => { const { id, base, kind, out, need, snow, depot } = e.data; if (depot) setDepot(depot); try { if (need) { const r = cutLeaves(await leafPicture(base), need, snow); postMessage({ id, ...r }, [...r.data, r.nd].map(a => a.buffer)); return; } const r = await compose(base, kind, out, () => postMessage({ id, tick: 1 })); postMessage({ id, ...r }, [r.data.buffer]); } catch (x) { postMessage({ id, error: String(x?.message || x) }); } };
