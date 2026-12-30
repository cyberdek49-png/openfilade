// Decodes the pictures of one texture array away from the page, so that menus and loading screen keep moving. In: { id, base, kind, out }   out: { id, data, means } or { id, error }, and { id, tick } per layer
import { compose } from './texcompose.js';
onmessage = async e => { const { id, base, kind, out } = e.data; try { const r = await compose(base, kind, out, () => postMessage({ id, tick: 1 })); postMessage({ id, ...r }, [r.data.buffer]); } catch (x) { postMessage({ id, error: String(x?.message || x) }); } };
