// The lines of the online world as war.js wants them, over the connection the game has anyway (net/room.js, way 'free'). This file only translates and opens nothing of its own.
// net.world = W tells the connection whose keys and whose people count: then everything that comes in goes through W.take, and what this page says of itself is made by W.make.
//   L.state 'off' | 'connecting' | 'on' | 'failed'     L.why '' | 'none' | 'offline' | 'refused' | 'quiet' | 'dead'     L.boards [{ host, on, ms, why }]     L.on('state' | 'boards', f)     await L.open({ hall })     L.go(hall)     L.at('war' | 'hall' | '')     await L.say(what, data) -> { ok, why, taken }, taken = for a line of the hall: Promise({ ok, why, id }), has any board got it?     L.close()
export class NetLines {
  constructor({ net, world }) { this.net = net; this.world = world; this.offs = []; }
  get state() { const s = this.net.state; return s === 'none' ? 'failed' : s; }
  get why() { const n = this.net; return n.state === 'none' ? 'none' : n.state !== 'failed' ? '' : globalThis.navigator?.onLine === false ? 'offline' : ['blocked', 'refused'].includes(n.why) ? 'refused' : n.why === 'quiet' ? 'quiet' : 'dead'; }
  get boards() { return this.net.boards || []; }
  // The notice boards of the open line: B.skew = how many ms the clock of this computer is behind, B.sure = somebody has said so, B.clock(ms) says it. null = no line
  get board() { return this.net.space?.room?.board || null; }
  on(k, f) { const off = this.net.on(k, f); this.offs.push(off); return off; }
  async open({ hall } = {}) { const n = this.net; if (n.world !== this.world) n.world = this.world; if (n.state === 'off' || n.state === 'failed') n.connect(); if (hall && n.hall?.name !== hall) n.go?.(hall); }
  // What the others are told he does: 'front' at the map, 'hall', nothing when he is somewhere else in the game. The connection goes to sleep by itself when nobody needs it
  at(page) { this.net.visit?.(page === 'war' ? 'front' : page || false); }
  go(hall) { return this.net.go?.(hall) !== false; }
  close() { for (const f of this.offs.splice(0)) f?.(); this.at(''); }
  async say(what, data) { if (what === 'line') { const why = await this.net.speak(data.x); return { ok: !why, why: why === 'server' ? 'offline' : why || '', taken: why ? null : this.net.space?.room?.taken }; } return this.net.publish ? this.net.publish(what, data) : { ok: false, why: 'offline' }; }
}
