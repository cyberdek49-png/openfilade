// Lines from browser to browser that find their way by themselves (WebRTC, one data channel). What two browsers have to tell each other before they can talk goes sealed over the notice boards (board.js, free.js); after that nobody else is needed.
// Whoever has a line to somebody can see his internet address. So only people who are in one game together get one (want), never a stranger who merely asks.
//   const L = new Lines({ me, rtc, tell, heard, changed })       tell(peer, message) what the other browser has to know        heard(peer, text) something has come over a line        changed(peer) a line stands, or has broken
//   L.want(set of peers, soon)       with whom this page plays        L.signal(peer, message) the counterpart of tell        L.get(peer) -> { on, send(text), waiting, tries }        L.on = how many stand        L.end(peer) he has closed his page        L.wake(peer) he is back, L.wake() the network is
// The channel keeps no order and repeats nothing: stream.js does both, and quicker. If a line breaks (another network, a sleeping computer) a new one is made, as long as the two still play together.
// The only foreign computers that are asked are public STUN servers: they tell a browser how its own address looks from outside, nothing of the game goes there.   ?stun=host:port names others, ?stun= none at all        ?turn=host:port,name,password a server that passes everything on, for those who have one
import { SYS, due, undue } from './wire.js';
const STUN = ['stun.l.google.com:19302', 'stun.cloudflare.com:3478', 'global.stun.twilio.com:3478'], AGAIN = [700, 2500, 7000, 18e3, 40e3], LONG = 14e3, SHAKY = 2500;
export function servers() { const Q = new URLSearchParams(globalThis.location?.search || ''), q = Q.get('stun'), L = q === null ? STUN : q.split(',').filter(Boolean), t = (Q.get('turn') || '').split(','), S = L.length ? [{ urls: L.map(s => 'stun:' + s) }] : []; if (t[0]) S.push({ urls: 'turn:' + t[0], username: t[1] || '', credential: t[2] || '' }); return S; }

class Line {
  constructor(S, peer) { this.S = S; this.peer = peer; this.first = S.me < peer; this.T = null; this.on = false; this.tries = 0; this.born = SYS.now(); this.last = 0; /* when something came over it */ }
  get waiting() { return this.T?.ch.bufferedAmount || 0; }
  send(m) { try { if (!this.on || this.T.ch.readyState !== 'open') return false; this.T.ch.send(m); return true; } catch { return false; } }
  // One attempt. Everything it waits for looks first whether it is still the running one
  make(a, call) {
    this.clear(); const pc = new this.S.RTC({ iceServers: servers() }), T = this.T = { a, call, pc, ch: pc.createDataChannel('play', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }), late: [], early: [], told: 0, at: SYS.now() }; T.ch.binaryType = 'arraybuffer';
    T.ch.onopen = () => this.up(T); T.ch.onclose = () => this.failed(T); T.ch.onerror = () => {}; T.ch.onmessage = e => { if (this.T !== T) return; this.last = SYS.now(); this.S.heard(this.peer, e.data); }; pc.onconnectionstatechange = () => { if (this.T !== T) return; const s = pc.connectionState; if (s !== 'disconnected') { undue(T.shaky); T.shaky = null; } if (s === 'connected') this.up(T); else if (s === 'failed') this.failed(T); else if (s === 'disconnected') T.shaky ||= due(() => this.failed(T), SHAKY); };
    // The address from outside comes a moment after those of the house. Nobody waits long for a server that does not answer: what comes later is sent after it
    T.found = new Promise(ok => { SYS.later(ok, 1500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') ok(); }; pc.onicecandidate = e => { const c = e.candidate; if (!c?.candidate) { ok(); return; } if (/ typ srflx/.test(c.candidate)) SYS.later(ok, 150); if (!T.told) return; T.late.push({ candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex }); if (T.late.length === 1) SYS.later(() => { if (this.T === T) this.tell(T, { t: 'more', c: T.late.splice(0) }); }, 600); }; }); T.limit = due(() => this.failed(T), LONG); return T;
  }
  // Addresses for TCP are of no use between browsers, and nobody needs more than twenty: so it always fits into one message (kinds.js)
  tell(T, m) { let n = 0; if (m.d) m.d = m.d.split('\r\n').filter(l => !l.startsWith('a=candidate') || !/ tcp /i.test(l) && ++n <= 20).join('\r\n'); if (m.c && !(m.c = m.c.filter(c => !/ tcp /i.test(c.candidate)).slice(0, 12)).length) return; this.S.tell(this.peer, { ...m, a: T.a }); }
  async call() { if (this.dead) return; try { const T = this.make(this.S.word(8), true); await T.pc.setLocalDescription(await T.pc.createOffer()); await T.found; if (this.T !== T) return; T.told = SYS.now(); this.tell(T, { t: 'offer', d: T.pc.localDescription.sdp }); } catch (e) { this.odd(e); } }
  async take(m) {
    let T = this.T; try {
      if (m.t === 'offer') { if (T?.a === m.a) return; if (T?.call && !this.on && this.first && SYS.now() - T.at < 8000) { if (T.told && SYS.now() - T.told > 1000) { T.told = SYS.now(); this.tell(T, { t: 'offer', d: T.pc.localDescription.sdp }); } return; } /* both have called at once: the one whose key comes first goes on, and says it again if it was not heard */ T = this.make(m.a, false); await T.pc.setRemoteDescription({ type: 'offer', sdp: m.d }); await T.pc.setLocalDescription(await T.pc.createAnswer()); await T.found; if (this.T !== T) return; T.told = SYS.now(); this.tell(T, { t: 'answer', d: T.pc.localDescription.sdp }); await this.more(T); return; }
      if (!T || T.a !== m.a) return; if (m.t === 'answer' && T.call && T.pc.signalingState === 'have-local-offer') { await T.pc.setRemoteDescription({ type: 'answer', sdp: m.d }); await this.more(T); } else if (m.t === 'more') { T.early.push(...m.c.slice(0, 20)); await this.more(T); }
    } catch (e) { if (this.T === T) this.odd(e); }
  }
  async more(T) { if (!T.pc.remoteDescription) return; for (const c of T.early.splice(0)) await T.pc.addIceCandidate(c).catch(() => {}); }
  odd(e) { this.S.log?.('line: ' + (e?.message || e)); const T = this.T; if (T) this.failed(T); else this.later(); }
  up(T) { if (this.T !== T || this.on || T.ch.readyState !== 'open') return; undue(T.limit); this.on = true; this.tries = 0; this.S.changed(this.peer); }
  failed(T) { if (this.T !== T || this.dead) return; const was = this.on; this.clear(); if (!was) this.tries++; this.S.changed(this.peer); this.later(was); }
  // The one whose key comes first tries first. The other one gives him a moment, then he tries himself
  later(was) { SYS.stop(this.timer); if (this.dead) return; this.timer = SYS.later(() => { if (!this.T) this.call(); }, (was ? 150 : AGAIN[Math.min(this.tries, AGAIN.length - 1)]) + (this.first ? 0 : 3000)); this.timer?.unref?.(); }
  // The network is back, or he is: at once, and as if it was the first time
  again() { if (this.on || this.dead || this.T && SYS.now() - this.T.at < 4000) return; this.clear(); this.tries = 0; this.later(true); }
  clear() { const T = this.T; this.T = null; this.on = false; if (!T) return; undue(T.limit); undue(T.shaky); try { T.pc.close(); } catch { /* closed already */ } }
  close() { if (this.dead) return; this.dead = true; SYS.stop(this.timer); this.clear(); }
}

export class Lines {
  constructor({ me, rtc = globalThis.RTCPeerConnection, tell, heard, changed = () => {}, word, log }) { this.me = me; this.RTC = rtc; this.tell = tell; this.heard = heard; this.changed = changed; this.word = word; this.log = log; this.all = new Map(); this.early = new Map(); this.stats = { calls: 0, up: 0 }; }
  get on() { let n = 0; for (const l of this.all.values()) if (l.on) n++; return n; }
  get(peer) { return this.all.get(peer); }
  // soon = with whom the line has to be begun from here, whoever's key comes first: they do not know of this page yet
  want(S, soon) {
    if (!this.RTC) return; const now = SYS.now(); for (const [p, l] of this.all) if (S.has(p)) l.idle = 0; else if (!(l.idle ||= now) || now - l.idle > 5000) { l.close(); this.all.delete(p); this.changed(p); }
    for (const p of S) if (p !== this.me && !this.all.has(p)) { const l = new Line(this, p), e = this.early.get(p); this.all.set(p, l); this.early.delete(p); this.stats.calls++; if (e && now - e.t < 20e3) l.take(e.m); else if (l.first || soon?.has(p)) l.call(); else { l.timer = SYS.later(() => { if (!l.T) l.call(); }, 2500); l.timer?.unref?.(); } }
  }
  // Somebody calls who is not (yet) in a game with this page: it is kept for a moment, but nobody answers
  // age = ms since it was written: who has called that long ago does not wait for an answer any more
  signal(peer, m, age = 0) { if (!m || m.t === 'offer' && age > LONG - 4000 || typeof m.t !== 'string' || typeof m.a !== 'string' || m.a.length > 12 || m.d !== undefined && (typeof m.d !== 'string' || m.d.length > 12000) || m.c !== undefined && !Array.isArray(m.c)) return; const l = this.all.get(peer); if (l) { SYS.stop(l.timer); l.take(m); if (!l.T) l.later(); return; } if (m.t === 'offer') { this.early.set(peer, { m, t: SYS.now() }); if (this.early.size > 60) this.early.delete(this.early.keys().next().value); } }
  wake(peer) { for (const [p, l] of this.all) if (!peer || p === peer) l.again(); }
  end(peer) { const l = this.all.get(peer); if (l) { l.close(); this.all.delete(peer); } this.early.delete(peer); }
  stop() { for (const l of this.all.values()) l.close(); this.all.clear(); }
}
