// Worker thread that builds models (see artbuild.js), so that the page never stands still.
import { buildArt, transfers } from './artbuild.js';
self.onmessage = async e => { const { n, job } = e.data; try { const r = await buildArt(job); self.postMessage({ n, r }, transfers(r)); } catch (err) { self.postMessage({ n, err: String(err?.message || err) + ' ' + String(err?.stack || '').split('\n').slice(1, 3).join(' ') }); } };
self.postMessage({ n: 0 });
