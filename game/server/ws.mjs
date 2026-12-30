// WebSocket (RFC 6455) for the relay, written out here so that the server needs nothing but Node: handshake, frames, fragments, ping and pong, closing, limits.
//   const c = accept(req, socket, head, { max })     c.onmessage(text | Uint8Array)  c.onclose(code)     c.send(text | Uint8Array)  c.ping()  c.close(code, reason)
//   c.waiting = bytes that the other side has not taken yet       c.rtt = way there and back in ms, measured with ping frames       c.seen = when something was heard last
import { createHash } from 'node:crypto';
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11', utf8 = new TextDecoder('utf-8', { fatal: true });

// Why a request cannot become a WebSocket: '' = it can
export function refuse(req) { const h = req.headers; return req.method !== 'GET' ? '405 Method Not Allowed' : !/^websocket$/i.test(h.upgrade || '') || !/\bupgrade\b/i.test(h.connection || '') ? '400 Bad Request' : h['sec-websocket-version'] !== '13' ? '426 Upgrade Required' : !/^[A-Za-z0-9+/]{22}==$/.test(h['sec-websocket-key'] || '') ? '400 Bad Request' : ''; }
export function accept(req, socket, head, opt) { const k = createHash('sha1').update(req.headers['sec-websocket-key'] + GUID).digest('base64'); socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${k}\r\n\r\n`); return new Conn(socket, head, opt); }

export function frame(op, body) { const n = body.length, h = n < 126 ? Buffer.alloc(2) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10); h[0] = 0x80 | op; if (n < 126) h[1] = n; else if (n < 65536) { h[1] = 126; h.writeUInt16BE(n, 2); } else { h[1] = 127; h.writeUInt32BE(Math.floor(n / 2 ** 32), 2); h.writeUInt32BE(n >>> 0, 6); } return Buffer.concat([h, body]); }

export class Conn {
  constructor(socket, head, { max = 1 << 16 } = {}) {
    this.s = socket; this.max = max; this.buf = []; this.have = 0; this.part = null; this.open = true; this.onmessage = null; this.onclose = null; this.rtt = 0; this.seen = Date.now(); this.sentPing = 0; socket.setNoDelay(true); socket.setTimeout(0);
    socket.on('data', d => this.data(d)); socket.on('error', () => this.gone(1006)); socket.on('close', () => this.gone(1006)); socket.on('end', () => { this.gone(1006); this.hang(); }); if (head?.length) queueMicrotask(() => this.data(head));
  }
  get waiting() { return this.s.writableLength; }
  // Bytes come in any portions: they are kept until a whole frame is here
  data(d) { if (!this.open) return; this.seen = Date.now(); this.buf.push(d); this.have += d.length; if (this.have > this.max * 2 + 65536) { this.close(1009, 'too much'); return; } while (this.open && this.next()); }
  peek(n) { if (this.have < n) return null; if (this.buf[0].length < n) this.buf = [Buffer.concat(this.buf)]; return this.buf[0]; }
  drop(n) { this.have -= n; const b = this.buf[0]; if (b.length === n) this.buf.shift(); else this.buf[0] = b.subarray(n); }
  next() {
    let b = this.peek(2); if (!b) return false; const fin = b[0] & 0x80, op = b[0] & 15, masked = b[1] & 0x80; let n = b[1] & 127, at = 2; if (b[0] & 0x70 || !masked || op > 7 && (!fin || n > 125) || ![0, 1, 2, 8, 9, 10].includes(op)) { this.close(1002, 'protocol'); return false; }
    if (n === 126) { b = this.peek(4); if (!b) return false; n = b.readUInt16BE(2); at = 4; } else if (n === 127) { b = this.peek(10); if (!b) return false; if (b.readUInt32BE(2)) { this.close(1009, 'too big'); return false; } n = b.readUInt32BE(6); at = 10; } if (n + (this.part?.n || 0) > this.max) { this.close(1009, 'too big'); return false; }
    b = this.peek(at + 4 + n); if (!b) return false; const m = b.subarray(at, at + 4), body = Buffer.allocUnsafe(n); for (let i = 0; i < n; i++) body[i] = b[at + 4 + i] ^ m[i & 3]; this.drop(at + 4 + n); this.take(op, !!fin, body); return true;
  }
  take(op, fin, body) {
    if (op === 9) { this.write(frame(10, body)); return; } if (op === 10) { if (this.sentPing) { const r = Date.now() - this.sentPing; this.rtt = this.rtt ? Math.round(this.rtt * .7 + r * .3) : r; this.sentPing = 0; } return; } if (op === 8) { const c = body.length > 1 ? body.readUInt16BE(0) : 1000; this.write(frame(8, body.subarray(0, 2))); this.hang(); this.gone(c); return; }
    if (op) { if (this.part) { this.close(1002, 'protocol'); return; } this.part = { op, L: [body], n: body.length }; } else { if (!this.part) { this.close(1002, 'protocol'); return; } this.part.L.push(body); this.part.n += body.length; } if (!fin) { if (this.part.L.length > 1000) this.close(1009, 'too many parts'); return; }
    const P = this.part, all = P.L.length === 1 ? P.L[0] : Buffer.concat(P.L); this.part = null; if (P.op === 1) { let t; try { t = utf8.decode(all); } catch { this.close(1007, 'text'); return; } this.onmessage?.(t); } else this.onmessage?.(new Uint8Array(all.buffer, all.byteOffset, all.length));
  }
  write(b) { if (this.open && this.s.writable) this.s.write(b); }
  send(m) { this.write(typeof m === 'string' ? frame(1, Buffer.from(m)) : frame(2, Buffer.from(m.buffer, m.byteOffset, m.byteLength))); }
  // The same message for many: the frame is made only once
  static ready(m) { return typeof m === 'string' ? frame(1, Buffer.from(m)) : frame(2, Buffer.from(m.buffer, m.byteOffset, m.byteLength)); }
  ping() { if (!this.sentPing) { this.sentPing = Date.now(); this.write(frame(9, Buffer.alloc(0))); } }
  close(code = 1000, why = '') { if (!this.open) return; const b = Buffer.alloc(2 + Buffer.byteLength(why)); b.writeUInt16BE(code, 0); b.write(why, 2); this.write(frame(8, b)); this.hang(); this.gone(code); }
  // Our side of the connection is closed as well, by force after a moment. The web server of Node leaves connections half open: who goes away without a word (a killed browser, a crash) would leave one behind for ever
  hang() { const s = this.s; s.end(); setTimeout(() => s.destroy(), 1500).unref(); }
  kill() { this.s.destroy(); this.gone(1006); }
  gone(code) { if (!this.open) return; this.open = false; this.buf = []; this.have = 0; this.onclose?.(code); }
}
