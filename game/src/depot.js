// Where pictures and sounds come from. The server that gives out the page has all of them and is always enough. A page with many visitors can name a second one that holds the same files, a depot (tools/site.mjs writes it into index.html: <meta name="depot" content="https://…/" data-not="files that are different there">). Then they are asked for there first.
//   const r = await bring(url)      a Response like that of fetch(url)
// The own server takes over, file by file, when the depot does not have a file, sends something else (the notice of a company's filter), or falls silent. After two misses in a row it is left alone, and for a day also at the next visits. Only pictures and sounds come from there, nothing that runs.
const KIND = { webp: 'image/', mp3: 'audio/' }, BEAT = 250, FIRST = 16, STALL = 28, MISSES = 2, DAY = 864e5, MARK = 'of.depot'; // for so many beats nothing at all may come from there: before the first word (4 s), and later (7 s). Beats and not seconds: while this page is busy with something else for a moment it hears nothing, and that is not the fault of the depot
let own = '', far = '', not = new Set(), missed = 0, news = 0; export const count = { far: 0, own: 0 }; // files that came from there, and those that had to come from here instead
export function setDepot(o) { if (far && o?.far === far && o.own === own) return; own = o?.own || ''; far = own && o?.far || ''; not = new Set(o?.not); missed = news = 0; }
export const depot = () => far && missed < MISSES ? { own, far, not: [...not] } : null; // what a worker has to be told: it has no page to read it from
const mark = v => { try { const L = globalThis.localStorage; if (v) L.setItem(MARK, v); return +L.getItem(MARK) || 0; } catch { return 0; } };
{ const D = globalThis.document, m = D?.querySelector?.('meta[name="depot"]'); if (m?.content && Math.abs(Date.now() - mark()) > DAY) setDepot({ own: D.baseURI.replace(/[?#].*$/, '').replace(/[^/]*$/, ''), far: m.content, not: (m.dataset.not || '').split(' ').filter(Boolean) }); }

async function ask(path, kind) {
  const stop = new AbortController(); let last = news, quiet = 0; const iv = setInterval(() => { if (news !== last) { last = news; quiet = 0; } else if (++quiet > (news ? STALL : FIRST)) stop.abort(); }, BEAT); try { // on a slow line many files share the way: as long as anything comes from there, nobody is late
    const r = await fetch(far + path, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }), type = r.headers.get('content-type') || ''; news++; if (!r.ok || !type.startsWith(kind) || !r.body) { stop.abort(); return null; }
    const R = r.body.getReader(), L = []; for (;;) { const { done, value } = await R.read(); news++; if (done) break; L.push(value); } return new Response(new Blob(L, { type }));
  } catch { return null; } finally { clearInterval(iv); }
}
export async function bring(url) {
  if (far && missed < MISSES) {
    const full = new URL(url, own).href, path = full.startsWith(own) ? full.slice(own.length) : '', kind = KIND[path.split('.').pop()];
    if (kind && !not.has(path)) { const r = await ask(path, kind); if (r) { missed = 0; count.far++; return r; } count.own++; if (++missed === MISSES) mark(Date.now()); }
  }
  return fetch(url);
}
