// Dev server: static files from the repository root, plus /bundle/<entry>.js bundled on demand with esbuild.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

export const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };

// While parts of the game are still being written: a module that does not exist yet becomes one whose every export is an empty class. Only here, never in tools/build.mjs.
const standIn = { name: 'stand-in', setup(b) {
  b.onResolve({ filter: /^\.\.?\// }, async a => { const f = normalize(join(a.resolveDir, a.path)); try { if ((await stat(f)).isFile()) return; } catch { /* missing */ } console.warn('stand-in for ' + f.slice(ROOT.length)); const src = await readFile(a.importer, 'utf8'), q = a.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), m = src.match(new RegExp('(?:import|export)\\s*\\{([^}]*)\\}\\s*from\\s*[\'"]' + q)), names = m ? m[1].split(',').map(s => s.trim().split(/\s+as\s+/)[0]).filter(Boolean) : []; return { path: f, namespace: 'missing', pluginData: names }; });
  b.onLoad({ filter: /.*/, namespace: 'missing' }, a => ({ contents: (a.pluginData || []).map(n => /^[A-Z][a-z]/.test(n) ? `export class ${n} { step() {} }` : `export const ${n} = {};`).join('\n') + '\nexport default {};', loader: 'js' }));
} };
export async function bundle(entry, { minify = false, sourcemap = false } = {}) {
  const r = await esbuild.build({ plugins: [standIn], entryPoints: [join(ROOT, entry)], bundle: true, format: 'esm', target: 'es2022', write: false, minify,
    sourcemap: sourcemap ? 'inline' : false, logLevel: 'silent', nodePaths: [join(ROOT, 'node_modules')], loader: { '.glsl': 'text' } });
  return Buffer.from(r.outputFiles[0].contents);
}

export function startServer(port = 0, { cache = true, host = '127.0.0.1' } = {}) {
  const bundles = new Map();
  const srv = http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/game.js') p = '/bundle/main.js';
      if (p.startsWith('/bundle/')) {
        const entry = 'src/' + p.slice(8);
        if (!/^src\/[\w./-]+\.js$/.test(entry) || entry.includes('..')) throw Object.assign(new Error('bad entry'), { code: 'ENOENT' });
        if (!cache || !bundles.has(entry)) bundles.set(entry, bundle(entry));
        const body = await bundles.get(entry);
        res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
        return res.end(body);
      }
      if (p.endsWith('/')) p += 'index.html';
      const f = normalize(join(ROOT, p));
      if (!f.startsWith(ROOT)) throw Object.assign(new Error('outside'), { code: 'ENOENT' });
      if (!(await stat(f)).isFile()) throw Object.assign(new Error('dir'), { code: 'ENOENT' });
      const body = await readFile(f);
      res.writeHead(200, { 'content-type': MIME[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch (e) {
      const code = e.code === 'ENOENT' ? 404 : 500;
      if (code === 500) console.error(String(e.message || e).slice(0, 3000));
      res.writeHead(code, { 'content-type': 'text/plain' });
      res.end(code === 404 ? 'not found' : String(e.message || e));
    }
  });
  return new Promise(ok => srv.listen(port, host, () => ok({ srv, port: srv.address().port, url: `http://${host}:${srv.address().port}` })));
}
