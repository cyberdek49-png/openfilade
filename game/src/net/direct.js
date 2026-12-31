// From browser to browser: for every copy of the game that no server of OpenFilade has handed out and that is no published page, so for a file on this disk and for any other web server. The hub (hub.js) runs in the page of whoever opens a game, each of the others has a line of his own to that page (WebRTC, one data channel).
// Two browsers can only talk once each of them knows where the other one is, and nobody is here who could tell them: the players send each other two codes (code.js) over whatever they talk with anyway. The host sends an invitation, his friend sends back an answer, the host puts it in. One invitation is for one person.
// The only foreign computers that are asked are public STUN servers: they tell a browser how its own address looks from outside, nothing of the game goes there (link.js names them, and how to use others)
//   const net = new DirectNet({ version, name })     the same calls and events as Net (ui/lobby.js describes them), net.way = 'direct', without a list and without quick match: there is no place where strangers could meet. Instead:
//   net.invite(more) -> { code, n }                  the host: a code for one more person, more = another one although the last is not used yet        net.answer(text) -> { ok } | { ok: false, why: 'code' | 'mine' | 'used' | 'way' }        what came back
//   net.take(text) -> { ok, code } | { ok: false, why: 'code' | 'answer' | 'older' | 'newer' | 'other' | 'way' }      the guest: takes an invitation, code = the answer to send back. Then it goes on by itself: net.on('room')
//   net.lines                                        how many people are connected               net.on('line') something about that has changed
import { LOADING, Net, SILENT } from './client.js';
import { Hub, order } from './hub.js';
import { inside } from './room.js';
import { facts, lineOf, read, sdp, write } from './code.js';
import { PAGE_KIT, pick, print, sha } from './secret.js';
import { SYS } from './wire.js';
import { servers } from './link.js';
import { wakeful } from './clock.js';
const HOME = { perIp: 99, roomsPerIp: 9, rooms: 3, clients: 40 }, LONG = 40000, PART = 60000, WAIT = 30e3, utf8 = new TextEncoder(), words = new TextDecoder();
// The version in four bytes: three numbers and a fingerprint of the rest
const mark = v => { const [a = 0, b = 0, c = 0] = String(v).split('+')[0].split('.').map(Number); return [a & 255, b & 255, c & 255, sha(String(v))[0]]; };

// One data channel. The hub sees a connection in it (hub.js), client.js what it knows from a WebSocket. Long texts go in parts, and `~` stands before the few words that belong to the line itself: ~p ~q there and back, for the time it takes, ~b good bye
class Pipe {
  constructor(ch, client) {
    this.ch = ch; this.client = client; this.open = true; this.readyState = 0; this.local = false; this.seen = SYS.now(); this.rtt = 0; this.max = 1 << 16; this.part = []; this.size = 0; this.gone = false; this.onopen = this.onmessage = this.onclose = null; ch.binaryType = 'arraybuffer';
    ch.onmessage = e => this.hear(e.data); ch.onclose = () => this.end(1006); ch.onerror = () => {}; const up = () => { if (this.readyState) return; this.readyState = 1; this.onopen?.({}); }; if (ch.readyState === 'open') queueMicrotask(up); else ch.onopen = up;
  }
  get waiting() { return this.ch.bufferedAmount || 0; }
  raw(m) { if (this.ch.readyState !== 'open') return; try { this.ch.send(m); } catch { this.kill(); } }
  // done = the browser has it: it goes out even if this page stands still
  send(m, done) { this.pass(m); done?.(); }
  pass(m) { if (typeof m !== 'string' || m.length < LONG) { this.raw(m); return; } const u = utf8.encode(m); for (let i = 0; i < u.length; i += PART) { const p = u.subarray(i, i + PART), b = new Uint8Array(p.length + 2); b[0] = 2; b[1] = i + PART >= u.length ? 1 : 0; b.set(p, 2); this.raw(b); } }
  write(m) { this.send(m); }
  ping() { this.raw('~p' + Math.round(SYS.now())); }
  tell(m) { this.onmessage?.(this.client ? { data: m } : m); }
  hear(d) {
    this.seen = SYS.now(); if (typeof d === 'string') { if (d[0] !== '~') { this.tell(d); return; } if (d[1] === 'p') this.raw('~q' + d.slice(2, 20)); else if (d[1] === 'q') { const r = SYS.now() - +d.slice(2); if (r >= 0 && r < 60e3) this.rtt = Math.round(this.rtt ? this.rtt * .7 + r * .3 : r); } else if (d[1] === 'b') { this.gone = true; this.onbye?.(); this.end(1001); } return; }
    const u = new Uint8Array(d); if (u[0] !== 2) { this.tell(u); return; } this.part.push(u.subarray(2)); this.size += u.length - 2; if (this.size > this.max * 2) { this.kill(); return; } if (!u[1]) return; const all = new Uint8Array(this.size); let at = 0; for (const p of this.part) { all.set(p, at); at += p.length; } this.part = []; this.size = 0; this.tell(words.decode(all));
  }
  bye() { this.raw('~b'); }
  close(code = 1000) { try { this.ch.close(); } catch { /* closed already */ } this.end(code); }
  kill() { this.close(1006); }
  end(code) { if (!this.open) return; this.open = false; this.readyState = 3; this.onclose?.(this.client ? {} : code); }
}

// The way to one other browser
class Peer {
  constructor(RTC, { n = 0, cert } = {}) {
    this.n = n; this.far = null; this.dead = this.gone = false; /* gone = the other one has closed his page */ this.was = false; this.pipes = new Set(); const pc = this.pc = new RTC({ iceServers: servers(), ...(cert ? { certificates: [cert] } : {}) }); this.up = new Promise(ok => { this.upOk = ok; }); const look = () => { if (this.on && !this.was) { this.was = true; this.upOk(true); } this.onchange?.(); }; pc.onconnectionstatechange = look; pc.oniceconnectionstatechange = look;
    // The address from outside comes a moment after those of the house. Nobody waits for a server that does not answer
    this.found = new Promise(ok => { const t = SYS.later(ok, 5000), done = () => { SYS.stop(t); ok(); }; pc.onicecandidate = e => { if (!e.candidate) done(); else if (/ typ srflx/.test(e.candidate.candidate || '')) SYS.later(done, 350); }; pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') done(); }; });
  }
  get on() { const s = this.pc.connectionState; return s ? s === 'connected' : ['connected', 'completed'].includes(this.pc.iceConnectionState); }
  get lost() { return this.dead || this.pc.connectionState === 'closed'; }
  async offer() { const pc = this.pc; pc.createDataChannel('door', { negotiated: true, id: 0 }); await pc.setLocalDescription(await pc.createOffer()); this.mine = facts(pc.localDescription.sdp); return this.mine; }
  async code(v) { await this.found; const f = facts(this.pc.localDescription.sdp); return write({ ...f, back: !v, n: this.n, v }); }
  // What the other side says about itself. Until the line stands its addresses are given again and again: whoever has the answer needs a while to paste it, and a browser gives up knocking after a quarter of a minute
  async take(f) { const pc = this.pc; if (!f.back) pc.createDataChannel?.('door', { negotiated: true, id: 0 }); await pc.setRemoteDescription({ type: f.back ? 'answer' : 'offer', sdp: sdp(f, this.mine?.mid) }); this.far = f; if (!f.back) { await pc.setLocalDescription(await pc.createAnswer()); this.mine = facts(pc.localDescription.sdp); } this.knock(); }
  knock() { SYS.stop(this.timer); if (this.lost) return; this.timer = SYS.later(() => { if (!this.on && this.far) for (const [i, c] of this.far.cands.entries()) this.pc.addIceCandidate?.({ candidate: lineOf(c, i), sdpMid: this.mine?.mid || '0', sdpMLineIndex: 0 })?.catch?.(() => {}); this.knock(); }, 4000); this.timer?.unref?.(); }
  call() { const p = new Pipe(this.pc.createDataChannel('play'), true); p.onbye = () => { this.gone = true; }; this.pipes.add(p); return p; }
  close() { if (this.dead) return; this.dead = true; SYS.stop(this.timer); this.upOk(false); try { this.pc.close(); } catch { /* closed already */ } this.onchange?.(); }
}

export class DirectNet extends Net {
  constructor({ rtc, ...o } = {}) { super({ ...o, where: 'direct', socket: Pipe }); this.way = 'direct'; this.RTC = rtc || globalThis.RTCPeerConnection; this.state = this.RTC ? 'on' : 'none'; this.hub = null; this.peers = new Set(); this.next = null; this.target = null; this.no = pick(256); wakeful(); globalThis.addEventListener?.('pagehide', () => this.bye()); }
  set(line, why = '') { if (this.line !== line) this.trace(`line ${line} ${why}`); this.line = line; }
  // A line from browser to browser says by itself when the other browser has gone. As long as it stands his page is only busy
  get patience() { return this.loading ? LOADING : SILENT * 2; }
  connect() { return Promise.resolve(true); }
  warm() {}
  list() {}
  find() {}
  forget() { this.lost = null; this.tell('lost'); }
  get lines() { let n = 0; for (const P of this.peers) if (P.on) n++; return n; }
  idFor(w) { return PAGE_KIT.id(this.secret(w)); }
  secret(w) { return print(this.key + '|' + w, 32); } // for this one game: the page of the host sees it, and it is worth nothing anywhere else
  bye() { for (const P of this.peers) for (const p of P.pipes) p.bye(); }

  // --- the host ---------------------------------------------------------------------------------------------------------
  // The next invitation is made before anybody asks for it. All of them have the same certificate, and its fingerprint is the name of this game: who comes back with another invitation is known by it
  prepare() { return this.next ||= (async () => { this.cert ??= await this.RTC.generateCertificate?.({ name: 'ECDSA', namedCurve: 'P-256' }).catch(() => null) || null; const P = new Peer(this.RTC, { n: this.no = this.no + 1 & 255, cert: this.cert }), f = await P.offer(); P.w = print([...f.print].join(), 8); P.pc.ondatachannel = e => { const p = new Pipe(e.channel); p.door = true; for (const o of P.pipes) if (!o.open) P.pipes.delete(o); P.pipes.add(p); this.hub?.add(p, 'direct'); }; P.onchange = () => this.tell('line'); this.peers.add(P); return P; })().catch(e => { this.next = null; throw e; }); }
  async invite(more) { if (more && this.next) { this.next = null; const L = [...this.peers].filter(P => !P.far && !P.lost); for (const P of L.slice(0, Math.max(0, L.length - 11))) this.drop(P); } const P = await this.prepare(); return { code: await P.code(mark(this.version)), n: P.n }; }
  async answer(text) {
    const f = read(text); if (!f) return { ok: false, why: 'code' }; if (!f.back) return { ok: false, why: 'mine' }; const P = [...this.peers].find(P => P.n === f.n && !P.far && !P.lost); if (!P) return { ok: false, why: 'used' }; if (await this.next === P) this.next = null; try { await P.take(f); } catch (e) { console.warn('answer', e); this.drop(P); return { ok: false, why: 'code' }; }
    if (!await Promise.race([P.up, new Promise(r => SYS.later(() => r(false), WAIT))])) { this.drop(P); return { ok: false, why: 'way' }; } this.tell('line'); return { ok: true };
  }
  drop(P) { this.peers.delete(P); for (const p of P.pipes) p.kill(); P.close(); this.tell('line'); }
  async host(o) {
    if (this.target) this.leave(); let P; try { P = await this.prepare(); } catch (e) { console.warn('direct', e); return { ok: false, why: 'server' }; } this.hub = new Hub({ version: this.version, kit: PAGE_KIT, limits: HOME, log: s => this.log?.(s) }); this.target = { w: P.w, hub: this.hub }; this.room = null; if (!await this.dial()) { this.part(); return { ok: false, why: 'server' }; } const r = await super.host({ ...o, pass: '', open: false }); if (!r.ok) this.part(); return r;
  }

  // --- the guest --------------------------------------------------------------------------------------------------------
  async take(text) {
    const f = read(text); if (!f) return { ok: false, why: 'code' }; if (f.back) return { ok: false, why: 'answer' }; const v = mark(this.version), d = order(f.v.slice(0, 3).join('.'), v.slice(0, 3).join('.')); if (d || f.v[3] !== v[3]) return { ok: false, why: d > 0 ? 'newer' : d < 0 ? 'older' : 'other' }; if (this.target) this.leave();
    const P = new Peer(this.RTC, { n: f.n }), T = this.target = { w: print([...f.print].join(), 8), peer: P }; this.peers.add(P); P.onchange = () => { this.tell('line'); if (P.on && this.target === T && !this.sock && this.wanted && this.line === 'connecting') { SYS.stop(this.timer); this.tries = 0; this.open(); } }; try { await P.take(f); } catch (e) { console.warn('invitation', e); this.part(); return { ok: false, why: 'code' }; } const code = await P.code(); if (this.target !== T) return { ok: false, why: 'gone' };
    P.up.then(async ok => { if (!ok || this.target !== T) return; if (!await this.dial()) { this.part(); this.tell('left', { why: 'lost' }); return; } if (this.room || this.session || this.lost) return; const r = await this.ask({ t: 'join', id: '', name: this.me.name }); if (!r.ok && this.target === T) { this.part(); this.tell('left', { why: r.why }); } }); return { ok: true, code };
  }
  // Waiting for the host no longer
  untake() { if (this.target && !this.target.hub && !this.room && !this.session) this.part(); }
  got(m) { if (m.t === 'hi') delete m.key; /* the word for this game, not the one of this player */ if (m.t === 'lost' && m.L && this.target && !this.target.hub) { this.send({ t: 'rejoin', code: m.L.code }); return; } super.got(m); if (m.t === 'left') this.part(); } // he comes back into the battle he has left: nobody has to ask him, he has just taken an invitation to it

  // --- the line of this page to the hub of its game -------------------------------------------------------------------------
  plug() { const T = this.target; if (!T) throw new Error('no game'); this.id = this.idFor(T.w); if (T.hub) return inside(T.hub, this.id); if (!T.peer.on) throw new Error('no line'); return T.peer.call(); }
  hello(at) { return { ...super.hello(at), key: this.secret(this.target.w) }; }
  // The page of the host is closed, and with it the hub: nobody comes back from that, so nobody waits
  failed() { const P = this.target?.peer; if (P && (P.gone || P.lost)) { this.line = 'connecting'; this.down = -1e9; } super.failed(); if (P?.gone && this.target?.peer === P && !this.sock) this.part(); }
  // Out of the game this page is in. What was said last still arrives, then the lines close
  part() { const T = this.target; this.wanted = false; SYS.stop(this.timer); SYS.stop(this.pulse); const s = this.sock; this.sock = null; this.line = 'off'; this.target = null; for (const f of [...this.asks.values()]) f({ ok: false, why: 'gone' }); this.upOk?.(false); try { s?.close(); } catch { /* closed already */ } if (!T) return; const L = T.hub ? [...this.peers] : [T.peer]; if (T.hub) this.next = null; for (const P of L) this.peers.delete(P); SYS.later(() => { for (const P of L) P.close(); T.hub?.close(); }, 1500); if (T.hub === this.hub) this.hub = null; this.tell('line'); }
  leave() { super.leave(); if (this.target) this.part(); }
  make(m, from) { const S = super.make(m, from); S.hosts = () => { const g = this.room?.guests.find(g => g.id === this.room.host); return g ? [g.id, g.name] : ['', '']; }; S.server = S.hosts()[1]; return S; }
  close() { this.bye(); this.part(); super.close(); for (const P of this.peers) P.close(); this.peers.clear(); }
}
