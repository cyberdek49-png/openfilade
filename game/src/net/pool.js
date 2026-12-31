// Quick match without a server. Everybody who is searching shows it in the room: q = { s size, m mode, t since when, v version, n name, b whom he follows, g whom he has invited, h call sign of his hub, w word of that game }.
// Everybody looks at the same list, oldest search first. Who finds enough people behind him that fit invites them, lets a hub run in his page and looks for the match there; who is invited follows the oldest search that wants him. The rest (match found, fifteen seconds to say yes, setting up, starting) is the business of that hub, as on a server.
import { SYS, clean } from './wire.js';
const str = (s, n) => typeof s === 'string' && s.length <= n, before = (a, b) => a.t - b.t || (a.peer < b.peer ? -1 : 1);
const read = k => { const q = k.q; if (!q || !['1v1', '2v2'].includes(q.s) || !['skirmish', 'front', 'any'].includes(q.m) || !Number.isFinite(q.t) || !str(q.v, 40)) return null; return { peer: k.peer, s: q.s, m: q.m, t: q.t, v: q.v, b: str(q.b, 60) ? q.b : '', g: Array.isArray(q.g) ? q.g.filter(x => str(x, 60)).slice(0, 4) : [], h: str(q.h, 8) ? q.h : '', w: str(q.w, 12) ? q.w : '' }; };

export class Pool {
  constructor(net, { size, mode }) { this.net = net; this.size = size; this.mode = mode; this.t = SYS.now(); this.b = ''; this.h = ''; this.quiet = 0; this.g = []; this.late = new Map(); this.held = false; this.asked = 0; this.shown = ''; this.dead = false; this.beat(); }
  beat() { if (this.dead) return; this.tick(); this.timer = SYS.later(() => this.beat(), 500); this.timer?.unref?.(); }
  // over = the match has begun, everything stays as it is
  stop(over) { if (this.dead) return; this.dead = true; SYS.stop(this.timer); if (this.net.pool === this) this.net.pool = null; this.net.space?.set({ q: null }); if (!over && this.net.target && !this.net.session) this.net.part(); }
  show() { const S = this.net.space, N = this.net.target?.nest; if (!S?.up || this.dead) return; const q = this.held ? null : { s: this.size, m: this.mode, t: this.t, v: this.net.version, n: clean(this.net.me.name, 20), ...(this.b ? { b: this.b } : {}), ...(this.g.length ? { g: this.g, h: N?.sign, w: N?.w } : {}) }, s = JSON.stringify(q); if (s === this.shown) return; this.shown = s; S.set({ q }); if (this.g.length) S.room.tells?.(this.g); }
  others() { const L = [], v = this.net.version; for (const k of this.net.space.known.values()) { const q = k.q && read(k); if (q && q.v === v && this.net.space.has(k.peer)) L.push(q); } return L.sort(before); }
  tick() {
    const { net } = this, S = net.space; if (this.dead || this.held || !S?.up || !S.me) return; const now = SYS.now(), me = { peer: S.me, s: this.size, m: this.mode, t: this.t }, all = this.others(), L = all.filter(o => o.s === this.size); for (const [p, t] of this.late) if (now > t) this.late.delete(p);
    if (net.quick?.phase === 'search' && net.quick.looking !== all.length + 1) { net.quick.looking = all.length + 1; net.tell('quick'); }
    const host = L.find(o => o.g.includes(me.peer) && o.h && before(o, me) < 0 && !this.late.has(o.peer)); if (host) { this.quiet = 0; if (this.b !== host.peer || this.h !== host.h) this.follow(host); return; }
    // The one who had invited us shows nothing any more. Either he has found his people, and the word of it is still on its way, or he has gone. Only if he shows others now it is clear at once
    if (this.b) { const H = all.find(o => o.peer === this.b); this.quiet ||= now; if (H && !H.g.includes(me.peer) || now - this.quiet > 6000) this.free(); return; }
    // enough people behind me? Those who follow somebody else are taken, those who do not come are left out for a while
    const need = this.size === '2v2' ? 4 : 2, G = []; let mode = this.mode; for (const o of L) { if (G.length + 1 >= need) break; if (before(o, me) < 0 || o.b && o.b !== me.peer || this.late.has(o.peer) || mode !== 'any' && o.m !== 'any' && o.m !== mode) continue; if (mode === 'any') mode = o.m; G.push(o.peer); }
    if (G.length + 1 < need) { if (this.g.length) this.free(); this.show(); return; } if (G.join() !== this.g.join()) { this.g = G; this.asked = now; } if (!net.target) { net.nest(); net.dial(); /* `find` follows by itself (client.js, hi) */ } this.show(); const H = net.target?.nest?.hub; if (H && now - this.asked > 8000) { const here = new Set([...H.all].map(c => c.conn.peer)); for (const p of G) if (!here.has(p)) this.late.set(p, now + 20e3); this.asked = now; }
  }
  follow(o) { this.free(true); this.b = o.peer; this.h = o.h; this.quiet = 0; this.net.target = { w: o.w, peer: o.peer, sign: o.h }; this.show(); this.net.dial().then(ok => { if (!ok && !this.dead && this.b === o.peer && this.h === o.h) { this.late.set(o.peer, SYS.now() + 15e3); this.free(); } }); }
  free(still) { const n = this.net; this.b = this.h = ''; this.g = []; if (n.target) n.part(); if (!still) this.show(); }
  // The line to the hub of this search broke
  loose() { if (!this.dead) this.again('gone'); }
  again(why) { const n = this.net; this.held = false; this.free(true); this.shown = ''; const q = n.quick; if (q && q.phase !== 'search') { n.quick = { phase: 'search', since: this.t, until: 0, size: this.size, mode: this.mode, looking: 1, players: [], map: '' }; n.tell('quick'); n.tell('again', { why }); } }
  // Messages of the hub that mean something else here: true = done with it
  got(m) {
    if (m.t === 'quick') { if (m.q?.phase === 'search') return true; if (m.q && !this.held) { this.held = true; this.shown = ''; this.net.space?.set({ q: null }); } if (!m.q) { this.again('gone'); return true; } return false; }
    if (m.t === 'again') { this.again(m.why); return true; } return false;
  }
}
