// What the player has selected. Plain logic, no drawing: the overlay and the HUD read it, the mouse and the unit tiles change it.
//   sel.list            selected squads, vehicles and structures (entities, in order of selection); only living ones, cleaned every frame by sel.prune()
//   sel.set(x, add)     x = entity, id or a list of them; add = keep what is selected.  sel.toggle(x)  sel.drop(x)  sel.clear()  sel.has(x)      These always mean whole squads
//   sel.lead            the unit whose card is shown; Tab walks through the kinds: sel.next(+1 | -1).  sel.type = active kind or null (all), sel.active = units of that kind
//   SINGLE MEN          a click on a man picks him alone, a box picks the men inside it, also out of several squads:
//   sel.men             ids of the men picked one by one; their squads are in the list too. A squad of which every man is picked counts as whole and leaves no ids here
//   sel.pick(men, add, others)    men = soldiers, others = vehicles and whole squads that come along.  sel.toggleMan(man)
//   sel.part(squad)     the picked men of a squad, or null when the whole squad is meant.  sel.menOf(squad)  sel.count = men and vehicles altogether
//   sel.man(id, add)    a bar on the squad card: picks this man, again = the whole squad
//   Orders for a part of a squad split these men off first (input.js: give)
//   sel.b, sel.fl       chosen house and storey (undefined = everywhere);  sel.look = a foreign unit the player only looks at
//   sel.groups[n]       ids of control group n (0..9): sel.store(n), sel.join(n), sel.recall(n) -> entities;  sel.groupOf(entity) -> n or -1
//   sel.same(kind, fn)  all own units of one kind that pass fn;  sel.idle(kind)  the next one without work
// Every change raises sel.ver and calls game.emit('select', sel).
export const typeOf = e => !e ? '' : e.isSquad ? 'squad' : e.isVeh ? 'veh' : e.role ? 'man' : 'str';
export const alive = e => !!e && !e.dead && !e.gone && (!e.isSquad || e.men.length > 0);

export class Selection {
  constructor(game) { this.game = game; this.list = []; this.men = new Set(); this.of = new Map(); this.type = null; this.b = -1; this.fl = undefined; this.look = null; this.groups = Array.from({ length: 10 }, () => []); this.ver = 0; this.last = -1; }
  ent(x) { return typeof x === 'number' ? this.game.w.byId.get(x) : x?.sq && x.role ? x.sq : x; } // a soldier stands for his squad
  mine(e) { const g = this.game, P = g.w.players; return !!e && (e.pl === g.me || P[g.me] && e.team === P[g.me].team && !!P[e.pl]?.share && P[e.pl] !== P[g.me]); }
  tell() { this.ver++; this.game.emit?.('select', this); }
  changed() { if (this.type && !this.list.some(e => e.kind === this.type)) this.type = null; if (this.men.size) { const L = this.list; for (const id of this.men) { const m = this.game.w.byId.get(id); if (!m?.sq || !L.includes(m.sq)) this.men.delete(id); } for (const q of L) if (q.isSquad && q.men.every(m => m.state || this.men.has(m.id))) this.whole(q); } this.tell(); }
  whole(q) { for (const m of q.men) this.men.delete(m.id); }
  one(m) { this.men.add(m.id); this.of.set(m.id, m.sq); } // of = the squad he belonged to when he was picked

  // --- single men ----------------------------------------------------------------------------------------------------
  part(q) { if (!this.men.size || !q?.isSquad) return null; const L = q.men.filter(m => this.men.has(m.id)); return L.length ? L : null; }
  menOf(q) { return this.part(q) || q.men; }
  get count() { let n = 0; for (const e of this.list) n += e.isSquad ? this.menOf(e).filter(m => !m.state).length : 1; return n; }
  pick(men, add = false, others = []) {
    const M = men.filter(m => m?.sq && m.state < 2 && this.mine(m.sq)), O = others.map(e => this.ent(e)).filter(e => alive(e) && this.mine(e)), keep = add ? this.list.slice() : []; if (!add) { this.men.clear(); this.look = null; this.b = -1; this.fl = undefined; } const full = new Set(keep.filter(q => q.isSquad && !this.part(q)));
    for (const e of O) { if (!keep.includes(e)) keep.push(e); if (e.isSquad) { this.whole(e); full.add(e); } } for (const m of M) { if (!keep.includes(m.sq)) keep.push(m.sq); if (!full.has(m.sq)) this.one(m); } this.list = keep; this.changed(); return keep;
  }
  // Shift + click on a man: joins the selection or leaves it
  toggleMan(m) { const q = m.sq; if (!q || !this.mine(q)) return; if (!this.list.includes(q)) { this.pick([m], true); return; } const P = this.part(q) || q.men.filter(o => !o.state), rest = P.filter(o => o !== m); if (rest.length === P.length) this.one(m); else { this.whole(q); if (!rest.length) { this.drop(q); return; } for (const o of rest) this.one(o); } this.changed(); }
  man(id, add = false) { const m = this.game.w.byId.get(id); if (!m?.sq) return; if (!this.list.includes(m.sq)) this.set(m.sq); const P = this.part(m.sq); if (!add) { const only = P?.length === 1 && P[0] === m; this.whole(m.sq); if (!only) this.one(m); } else if (this.men.has(id)) this.men.delete(id); else this.one(m); if (this.type !== m.sq.kind && this.types.length > 1) this.type = m.sq.kind; this.changed(); }

  // --- basic -------------------------------------------------------------------------------------------------------
  set(x, add = false) { const L = (Array.isArray(x) ? x : x === null || x === undefined ? [] : [x]).map(e => this.ent(e)).filter(e => alive(e) && this.mine(e)), out = add ? this.list.slice() : []; if (!add) { this.men.clear(); this.look = null; this.b = -1; this.fl = undefined; } for (const e of L) { if (e.isSquad) this.whole(e); if (!out.includes(e)) out.push(e); } this.list = out; this.changed(); return out; }
  toggle(x) { const e = this.ent(x); if (this.list.includes(e) && !this.part(e)) this.drop(e); else this.set(e, true); }
  drop(x) { const e = this.ent(x), i = this.list.indexOf(e); if (i >= 0) { this.list = this.list.filter(o => o !== e); this.changed(); } }
  has(x) { return this.list.includes(this.ent(x)); }
  clear() { if (!this.list.length && this.b < 0 && !this.look && !this.men.size) return false; this.list = []; this.men.clear(); this.look = null; this.b = -1; this.fl = undefined; this.type = null; this.changed(); return true; }
  // A house: keeps the squads selected, because the next click usually sends them in
  house(b, fl) { this.b = b; this.fl = fl; this.look = null; this.tell(); }
  // Somebody else's unit: only its card
  view(e) { this.set([]); this.look = e; this.tell(); }
  prune() {
    const w = this.game.w; let ch = false; const ok = e => alive(e) && w.byId.get(e.id) === e; if (this.list.some(e => !ok(e))) { this.list = this.list.filter(ok); ch = true; } if (this.look && !(ok(this.look) && this.known(this.look))) { this.look = null; ch = true; }
    // a picked man who falls leaves the selection; when he was the last one his squad does not take his place
    if (this.men.size) { for (const id of [...this.men]) { const m = w.byId.get(id); if (m && m.state < 2) continue; const q = this.of.get(id); this.men.delete(id); ch = true; if (q && !this.part(q)) this.list = this.list.filter(o => o !== q); } } else if (this.of.size) this.of.clear();
    if (this.b >= 0 && w.grid.buildings[this.b]?.dead) { this.b = -1; this.fl = undefined; ch = true; } if (w.tick % 20 === 0) for (const g of this.groups) for (let i = g.length; i--;) if (!alive(w.byId.get(g[i]))) g.splice(i, 1); if (ch) this.changed();
  }
  // Is a foreign unit in sight? A squad is, as long as one of its men is
  known(e) { const g = this.game, w = g.w, t = g.team ?? w.players[g.me]?.team ?? 0; return e.isSquad ? e.team === t || e.men.some(m => w.knows(t, m)) : w.knows(t, e); }
  get squads() { return this.list.filter(e => e.isSquad); }
  get vehicles() { return this.list.filter(e => e.isVeh); }
  get structures() { return this.list.filter(e => typeOf(e) === 'str'); }
  get units() { return this.list.filter(e => e.isSquad || e.isVeh); }
  get ids() { return this.list.map(e => e.id); }

  // --- kinds inside a mixed selection --------------------------------------------------------------------------------
  get types() { const o = []; for (const e of this.list) if (!o.includes(e.kind)) o.push(e.kind); return o; }
  get active() { return this.type ? this.list.filter(e => e.kind === this.type) : this.list; }
  get lead() { return this.active[0] || null; }
  next(d = 1) { const T = this.types; if (T.length < 2) return false; const i = this.type ? T.indexOf(this.type) : d > 0 ? -1 : T.length; const j = i + d; this.type = j < 0 || j >= T.length ? null : T[j]; this.changed(); return true; }

  // --- groups ------------------------------------------------------------------------------------------------------
  store(n) { if (!this.list.length) return false; for (const g of this.groups) for (const e of this.list) { const i = g.indexOf(e.id); if (i >= 0) g.splice(i, 1); } this.groups[n] = this.ids; this.ver++; this.game.emit?.('group', n); return true; } // a unit belongs to one group, its number is on the badge
  join(n) { const L = this.groups[n].slice(); this.set(L.concat(this.ids), false); return this.store(n); }
  recall(n) { const L = this.groups[n].map(i => this.game.w.byId.get(i)).filter(alive); if (L.length) this.set(L); return L; }
  keepGroups() { return this.groups.map(L => L.slice()); } // for a save: the numbers of the units stay the same in the loaded battle
  setGroups(G) { if (Array.isArray(G)) for (let i = 0; i < 10; i++) this.groups[i] = (G[i] || []).slice(); this.ver++; }
  groupOf(e) { for (let i = 0; i < 10; i++) if (this.groups[i].includes(e.id)) return i; return -1; }

  // --- searches ----------------------------------------------------------------------------------------------------
  army(all = false) { const w = this.game.w, me = this.game.me; return [...w.squads.filter(q => q.pl === me && alive(q)), ...w.veh.filter(v => v.pl === me && alive(v) && (all || !v.def.auto && v.def.cls2 !== 'util'))]; }
  same(kind, fn = () => true) { return this.army(true).concat(this.game.w.str.filter(s => s.pl === this.game.me && alive(s))).filter(e => e.kind === kind && fn(e)); }
  // Next unit without an order: squads that are not fighting, or idle vehicles of one kind (the digger)
  idle(kind = null) { const w = this.game.w, L = this.army(true).filter(e => (kind ? e.kind === kind : e.isSquad && !e.def.auto) && !e.order && !e.queue?.length && !e.moving && !e.work && !e.job && (e.contact ?? -9999) < w.tick - 200).sort((a, b) => a.id - b.id); if (!L.length) return null; const e = L.find(o => o.id > this.last) || L[0]; this.last = e.id; this.set(e); return e; }
}
