// Hands out the game itself: the built folder dist/ (made on the first start, or again when the source is newer), or with dev the source, put together on demand by tools/lib/server.mjs. Every page gets the address of the relay written into it.
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzip } from 'node:zlib';
import { spawn } from 'node:child_process';
import { promisify } from 'node:util';
export const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' }, ZIP = /^(text\/|application\/(json|wasm|octet-stream)|image\/svg)/, zip = promisify(gzip), HEAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' };
const is = async f => { try { return await stat(f); } catch { return null; } };
async function newest(dir) { let t = 0; for (const e of await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => [])) if (e.isFile()) { const s = await is(join(e.parentPath || e.path, e.name)); if (s && s.mtimeMs > t) t = s.mtimeMs; } return t; }
// The finished game, built if there is none yet or if the source has changed since
export async function built(say) { const out = join(ROOT, 'dist'), have = await is(join(out, 'index.html')), src = await newest(join(ROOT, 'src')); if (have && have.mtimeMs >= src || have && !src) return out; say('building the game, this takes some seconds ...'); const ok = await new Promise(done => { const p = spawn(process.execPath, [join(ROOT, 'tools', 'build.mjs')], { cwd: ROOT, stdio: 'inherit' }); p.on('exit', c => done(c === 0)); p.on('error', () => done(false)); }); return ok || have ? out : null; }

export function files(dir, { tag = '', bundle = null } = {}) {
  const kept = new Map(), text = (r, code, s) => { r.writeHead(code, { 'content-type': 'text/plain', ...HEAD }); r.end(s); }; let bytes = 0;
  return async (q, r) => {
    if (q.method !== 'GET' && q.method !== 'HEAD') return text(r, 405, 'only GET'); let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { return text(r, 400, 'bad address'); } if (p.includes('\0') || p.split(/[\\/]/).some(d => d.startsWith('.') || d === 'node_modules')) return text(r, 404, 'not here'); if (p.endsWith('/')) p += 'index.html';
    if (bundle && (p === '/game.js' || p.startsWith('/bundle/'))) { try { const b = await bundle(p === '/game.js' ? 'src/main.js' : 'src/' + p.slice(8)); r.writeHead(200, { 'content-type': MIME['.js'], 'cache-control': 'no-store', ...HEAD }); r.end(b); } catch (e) { text(r, 500, String(e?.message || e)); } return; }
    const f = normalize(join(dir, p)); if (!f.startsWith(normalize(dir + sep))) return text(r, 404, 'not here'); const s = await is(f); if (!s?.isFile()) return text(r, 404, 'not here'); const type = MIME[extname(f).toLowerCase()] || 'application/octet-stream', etag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}${tag ? 'r' : ''}"`, h = { 'content-type': type, etag, 'cache-control': 'no-cache', vary: 'accept-encoding', ...HEAD }; if (q.headers['if-none-match'] === etag) { r.writeHead(304, h); r.end(); return; }
    const page = /index\.html$/.test(f) && tag, small = page || ZIP.test(type) && s.size > 600 && s.size < 40e6 && /\bgzip\b/.test(q.headers['accept-encoding'] || ''); if (!small) { r.writeHead(200, { ...h, 'content-length': s.size }); if (q.method === 'HEAD') r.end(); else createReadStream(f).on('error', () => r.destroy()).pipe(r); return; }
    let e = kept.get(f); if (!e || e.etag !== etag) { let b = await readFile(f); if (page) b = Buffer.from(b.toString('utf8').replace(/<head>/i, '<head>\n' + tag)); const z = await zip(b, { level: 7 }); if (e) bytes -= e.b.length + e.z.length; e = { etag, b, z }; if (bytes < 200e6) { kept.set(f, e); bytes += b.length + z.length; } } const pack = /\bgzip\b/.test(q.headers['accept-encoding'] || ''), out = pack ? e.z : e.b; r.writeHead(200, { ...h, ...(pack ? { 'content-encoding': 'gzip' } : {}), 'content-length': out.length }); r.end(q.method === 'HEAD' ? undefined : out);
  };
}
