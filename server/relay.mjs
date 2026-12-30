#!/usr/bin/env node
// The server of OpenFilade for playing with friends: it hands out the game and passes orders between the players. Needs Node 20 or newer and nothing else.
//   npm run relay                     then open the address it prints, and give the same address to the others
//   node server/relay.mjs --port 8080 --host 0.0.0.0
// More switches:   --cert file --key file   speak https by itself (otherwise put it behind a web server that does)      --proxy   believe the header X-Forwarded-For of such a web server
//                  --rooms 300 --people 1200   limits      --origin https://my.page   also let a page from there connect (may be given several times, * = any)      --dev   serve the source instead of the built game      --bare   only the relay, no files      --quiet
//                  --turn 100   length of a turn in ms, for tests
import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Hub } from './hub.mjs';
import { accept, refuse } from './ws.mjs';
import { ROOT, built, files } from './files.mjs';

export async function relay(o = {}) {
  const say = o.quiet ? () => {} : s => console.log(s), pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')), hub = new Hub({ version: o.dev || o.bare ? '' : pkg.version, turn: o.turn || undefined, log: say, limits: { ...(o.rooms ? { rooms: o.rooms } : {}), ...(o.people ? { clients: o.people } : {}), ...o.limits } }); let serve = (q, r) => { r.writeHead(404); r.end(); };
  if (!o.bare) { const tag = '<meta name="openfilade-relay" content="/ws">'; let dir = o.dev ? null : o.dir || await built(say), bundle = null; if (!dir) { const L = await import('../tools/lib/server.mjs').catch(() => null); if (!L) throw new Error('There is no built game. Run "npm install" and "npm run build" first.'); dir = ROOT; bundle = e => { if (!/^src\/[\w./-]+\.js$/.test(e) || e.includes('..')) throw new Error('no such file'); return L.bundle(e); }; } serve = files(dir, { tag, bundle }); }
  const srv = o.cert ? https.createServer({ cert: readFileSync(o.cert), key: readFileSync(o.key) }, front) : http.createServer(front), allowed = [].concat(o.origin || []); srv.headersTimeout = 10e3; srv.requestTimeout = 60e3; srv.maxHeadersCount = 60;
  function front(q, r) { if (q.url === '/health') { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ ok: true, people: hub.all.size, rooms: hub.rooms.size, battles: [...hub.rooms.values()].filter(R => R.battle).length })); return; } Promise.resolve(serve(q, r)).catch(() => { try { r.writeHead(500); r.end(); } catch { r.destroy(); } }); }
  const up = new Set(); // connections that left the web server for a WebSocket: it no longer closes them by itself
  srv.on('upgrade', (q, s, head) => {
    up.add(s); s.on('close', () => up.delete(s)); s.on('error', () => {}); const no = refuse(q) || (String(q.url).split('?')[0] !== '/ws' ? '404 Not Found' : ''), from = q.headers.origin; let ok = !from || allowed.includes('*') || allowed.includes(from); try { ok ||= new URL(from).host === q.headers.host; } catch { /* "null" */ } if (no || !ok) { s.end(`HTTP/1.1 ${no || '403 Forbidden'}\r\nConnection: close\r\n\r\n`); setTimeout(() => s.destroy(), 1500).unref(); return; } // only pages from here, so that no foreign page can use the browser of a visitor
    const ip = o.proxy && q.headers['x-forwarded-for'] ? String(q.headers['x-forwarded-for']).split(',').pop().trim() : s.remoteAddress; hub.add(accept(q, s, head, {}), ip);
  });
  await new Promise((ok, no) => { srv.once('error', no); srv.listen(o.port ?? 8080, o.host || '0.0.0.0', ok); }); const port = srv.address().port, s = o.cert ? 's' : ''; if (!o.bare) { say(`OpenFilade is running.\n  on this computer   http${s}://localhost:${port}/`); for (const L of Object.values(networkInterfaces())) for (const a of L || []) if (a.family === 'IPv4' && !a.internal) say(`  for your friends   http${s}://${a.address}:${port}/`); } return { port, hub, srv, close: () => new Promise(ok => { hub.close(); srv.close(ok); srv.closeAllConnections?.(); for (const s of up) s.destroy(); }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const A = process.argv.slice(2), o = {}; for (let i = 0; i < A.length; i++) { const k = A[i].replace(/^--/, ''); if (['dev', 'bare', 'quiet', 'proxy'].includes(k)) o[k] = true; else if (k === 'origin') (o.origin ||= []).push(A[++i]); else if (['port', 'host', 'cert', 'key', 'rooms', 'people', 'turn', 'dir'].includes(k)) o[k] = /^\d+$/.test(A[i + 1]) ? +A[++i] : A[++i]; else { console.log('unknown switch ' + A[i] + ', see the top of server/relay.mjs'); process.exit(1); } } o.port ??= +process.env.PORT || 8080;
  relay(o).then(R => { if (o.bare || o.quiet) console.log('port ' + R.port); const stop = () => R.close().then(() => process.exit(0)); process.on('SIGTERM', stop); process.on('SIGINT', stop); }).catch(e => { console.error(e.code === 'EADDRINUSE' ? `Port ${o.port} is in use. Try another one: node server/relay.mjs --port 8090` : String(e.message || e)); process.exit(1); });
}
