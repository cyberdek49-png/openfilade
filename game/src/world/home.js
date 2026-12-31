// Where the world is written down. The referee (tools/referee.mjs) runs four times a day on a computer of the code host and puts one file into a branch of its own; every page starts from it and adds what has happened since then. It is worked out from signed messages: whoever does not trust it lets the referee run himself.
//   HOME       the one address. Whoever makes a game of his own out of this one puts his own here (or '' = none), and gives it a name in src/net/kinds.js (OWN), so that the two worlds do not mix
//   await latest({ fetch, base }) -> { json: text of world.json or '', block: contents of block.json or null }        base = address of the page. First HOME, then the file beside the page, then nothing: the page works without it, it only knows less at the beginning
import { WORLD } from './base.js';
export const HOME = 'https://raw.githubusercontent.com/cyberdek49-png/openfilade/world/world.json', BESIDE = 'world.json', BLOCK = 'assets/block.json';
export async function latest({ fetch, base = '', ms = 6000 } = {}) {
  // No headers of our own: with them the browser asks for permission first, and that host says no
  const get = async (url, how) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms); try { const r = await fetch(url, { signal: stop.signal, credentials: 'omit', ...how }); return r.ok ? await r.text() : ''; } catch { return ''; } finally { clearTimeout(t); } }, near = f => /^https?:/.test(base) ? new URL(f, base).href : '', good = s => /^\s*\{"v":1,/.test(s) ? s : '';
  const own = near(BLOCK), [a, b] = await Promise.all([WORLD || !HOME ? '' : get(HOME), own ? get(own, { cache: 'no-cache' }) : '']); let block = null; try { block = b ? JSON.parse(b) : null; } catch { /* a list with a mistake in it is no list */ } return { json: good(a) || (WORLD || !near(BESIDE) ? '' : good(await get(near(BESIDE)))), block };
}
