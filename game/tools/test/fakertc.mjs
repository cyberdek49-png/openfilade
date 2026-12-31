// A stand-in for RTCPeerConnection, as far as src/net/direct.js needs it: two of them find each other by the words in their descriptions, then their data channels carry everything in order. In virtual time for netlab.mjs.
//   const RTC = fakeRTC({ now, later, rnd, lo, hi })      RTC.cut(a, ms) the line of one page is broken for so long        pc.owner = whose it is: class extends RTC { get owner() { ... } }
import { facts, sdp } from '../../src/net/code.js';
export function fakeRTC({ now, later, rnd = Math.random, lo = 15, hi = 60 } = {}) {
  const all = new Map(), abc = n => Array.from({ length: n }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[Math.floor(rnd() * 64)]).join(''); let port = 40000;
  class Channel {
    constructor(pc, label, id) { Object.assign(this, { pc, label, id, readyState: 'connecting', bufferedAmount: 0, onopen: null, onmessage: null, onclose: null, to: null, last: 0 }); }
    open() { if (this.readyState !== 'connecting') return; this.readyState = 'open'; this.onopen?.({}); }
    send(m) { if (this.readyState !== 'open') throw new Error('not open'); const size = typeof m === 'string' ? m.length : m.byteLength; if (size > 262144) throw new Error('too large'); const d = typeof m === 'string' ? m : m.slice().buffer, o = this.to; this.bufferedAmount += size; const go = () => { if (this.pc.dead || o.pc.dead) return; if (this.pc.cut > now() || o.pc.cut > now()) { later(go, 100); return; } this.bufferedAmount -= size; if (o.readyState === 'open') o.onmessage?.({ data: d }); }; const at = Math.max(this.last, now() + lo + rnd() * (hi - lo)); this.last = at; later(go, at - now()); }
    close() { if (this.readyState === 'closed') return; this.readyState = 'closed'; later(() => this.onclose?.({}), 1); const o = this.to; if (o) later(() => { if (o.readyState !== 'closed') { o.readyState = 'closed'; o.onclose?.({}); } }, Math.max(this.last - now(), 0) + hi); }
  }
  return class RTC {
    static async generateCertificate() { return { print: Uint8Array.from({ length: 32 }, () => Math.floor(rnd() * 256)) }; }
    constructor({ certificates } = {}) { this.print = certificates?.[0]?.print || Uint8Array.from({ length: 32 }, () => Math.floor(rnd() * 256)); this.ufrag = abc(4); this.pwd = abc(24); this.port = port++; this.L = []; this.dead = false; this.cut = 0; this.connectionState = 'new'; this.iceGatheringState = 'new'; this.localDescription = this.remote = this.other = null; this.knocks = 0; all.set(this.ufrag, this); }
    createDataChannel(label, o = {}) { const c = new Channel(this, label, o.negotiated ? o.id : null); this.L.push(c); if (this.connectionState === 'connected') later(() => this.pair(c), lo); return c; }
    pair(c) { const o = this.other; if (!o || c.to || o.dead) return; if (c.id !== null) { const d = o.L.find(d => d.id === c.id); if (!d) return; c.to = d; d.to = c; c.open(); d.open(); return; } const d = new Channel(o, c.label, null); c.to = d; d.to = c; d.readyState = 'open'; o.ondatachannel?.({ channel: d }); c.open(); }
    text(back) { return sdp({ back, print: this.print, ufrag: this.ufrag, pwd: this.pwd, setup: 'active', cands: this.iceGatheringState === 'complete' ? [{ kind: 'host', ip: '192.168.1.9', port: this.port }, { kind: 'srflx', ip: '203.0.113.9', port: this.port }] : [] }); }
    async createOffer() { return { type: 'offer', sdp: this.text(false) }; }
    async createAnswer() { return { type: 'answer', sdp: this.text(true) }; }
    async setLocalDescription(d) { this.localDescription = d; later(() => { this.iceGatheringState = 'complete'; this.localDescription = { type: d.type, sdp: this.text(d.type === 'answer') }; this.onicecandidate?.({ candidate: null }); this.onicegatheringstatechange?.(); }, 700); this.meet(); }
    async setRemoteDescription(d) { this.remote = facts(d.sdp); if (!this.remote.cands.length) throw new Error('no address'); this.meet(); }
    async addIceCandidate() { this.knocks++; }
    // both know each other: the line stands
    meet() { const o = this.remote && all.get(this.remote.ufrag); if (!o || !this.localDescription || o.remote?.ufrag !== this.ufrag || o.remote.pwd !== this.pwd || this.remote.pwd !== o.pwd || this.connectionState !== 'new') return; this.other = o; o.other = this; later(() => { for (const p of [this, o]) { if (p.dead) return; p.connectionState = 'connected'; } for (const p of [this, o]) for (const c of p.L.slice()) p.pair(c); for (const p of [this, o]) p.onconnectionstatechange?.(); }, 200); }
    close() { if (this.dead) return; this.dead = true; this.connectionState = 'closed'; for (const c of this.L) c.readyState = 'closed'; const o = this.other; if (o) later(() => { if (o.dead) return; o.connectionState = 'failed'; for (const c of o.L) if (c.readyState !== 'closed') { c.readyState = 'closed'; c.onclose?.({}); } o.onconnectionstatechange?.(); }, 300); }
  };
}
