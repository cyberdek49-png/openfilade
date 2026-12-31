// One running battle on the page: the world and its clock, the source of commands, picture, HUD, pointer, sound, pause, speed and the end.
//   const G = new Game(page, opt, how)      page = { gfx, canvas, marks (2-D canvas), ui (element of the HUD), audio, shell, settings, base }
//     how = { me, session, state (bytes of sim/save.js), replay (recording), rec: false (do not record) or the recording so far of a battle that goes on, label, view (camera), speed, team (whose eyes a spectator had chosen), campaign }
//   await G.load(L)       L = the loading screen of ui/loading.js      G.start()      G.leave()
//   game.send(cmd)        order of the player at this machine; it is carried out with the next step of the world, for everybody at once
// Where orders come from is hidden behind a session, so that a battle against the computer, over the network or from a recording runs through the same code:
//   session = { live (may this player give orders), send(cmd), take(world) -> [commands] of the next step or null while they are not here yet, update(dt), close(), net: { ping, wait, lost, pausedBy } | null, pause?(on), rate?: fixed speed, apply: set here, for orders while the battle stands still, after?(world): called after every step }   see net/session.js
import { makeWorld } from './sim/setup.js';
import { newer } from './sim/mapgen.js';
import { wake } from './sim/ready.js';
import { makeGenerals } from './ai/index.js';
import { Local, tidy } from './net/session.js';
import { load as loadState, save as saveState, remember } from './sim/save.js';
import { View } from './render/view.js';
import { Ghosts } from './render/ghosts.js';
import { warm } from './render/warm.js';
import { Camera } from './ui/camera.js';
import { Selection } from './ui/selection-model.js';
import { Input } from './ui/input.js';
import { Overlay } from './ui/overlay.js';
import { Hud } from './ui/hud.js';
import { t } from './ui/text.js';
import { lang } from './ui/lang.js';
import { squeeze, swell } from './net/pack.js';
import { BUILD } from './sim/stamp.js';

export const SPEEDS = [.5, 1, 1.5, 2, 3, 5], STEP = .05;
const painted = () => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = () => ok(); requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(ok, 60); });

export class Game {
  constructor(page, opt, how = {}) {
    this.page = page; this.opt = opt; this.how = how; const { gfx, canvas, settings, audio, shell, base } = page; Object.assign(this, { gfx, canvas, settings, audio, shell, base }); this.me = how.me ?? opt.me ?? 0; this.session = how.session || new Local(); this.session.apply = c => this.now(c); this.replay = !!how.replay; this.alpha = 1; this.speed = how.speed || opt.speed || 1; this.paused = false; this.mode = null; this.hover = null; this.under = false; this.ls = {}; this.acc = 0; this.running = false; this.done = false; this.ended = 0; this.t = 0; const R = how.rec; this.rec = R === false || how.replay ? null : R ? R.cmds || R : []; /* the recording of a battle that begins in the middle needs the state it begins with */ this.from = !R && how.state || R?.start || null; this.stamp = !R || !R.cmds || R.build === BUILD ? BUILD : ''; /* a battle begun in another build is played back exactly by none */ if (R?.marks) this.session.marks = R.marks; this.log = []; this.stall = 0; this.bases = [];
  }
  get live() { return this.session.live && !this.done && this.me >= 0; }
  get net() { return this.session.net || null; }
  get canSave() { return !this.net && !this.how.replay && !this.w?.over; }

  // --- events of the page: 'tick' (events of a world step), 'select', 'subtitle', 'speed', 'pause', 'under' -----------------------------------------
  on(n, f) { (this.ls[n] ||= []).push(f); return () => { this.ls[n] = this.ls[n].filter(g => g !== f); }; }
  emit(n, d) { for (const f of this.ls[n] || []) f(d); }
  send(c) { if (!this.live) return false; const q = tidy({ ...c, p: this.me }); if (this.paused && !this.net) this.now(q); else this.session.send(q); return true; }
  // Orders given while the battle stands still are carried out at once, as the first of the step to come: what is placed, recruited and ordered then shows immediately and can still be changed
  now(c) { const w = this.w; this.rec?.push([w.tick + 1, c, 1]); const L = w.now(c); this.told = (this.told || 0) + L.length; this.tell(L); }
  tell(ev) { this.view.tick(ev); this.ui.tick(ev); this.input.onEvents(ev); this.overlay.onEvents(ev); if (!this.session.ahead) this.audio?.tick?.(ev, this.w); /* a recording that runs ahead does so in silence */ this.emit('tick', ev); }

  async load(L) {
    const st = (id, k, part) => { this.part = part; this.session.load?.(k); return L.stage(id, k); }, timer = setInterval(() => { if (!this.part) return; const k = this.k0 + (this.k1 - this.k0) * this.part(); L.progress?.(k); this.session.load?.(k); }, 120); try {
      await st('ground', 0); await painted(); const F = await this.field(L), w = this.w = makeWorld(this.opt, { ready: F && wake(F) }); remember(w); if (this.how.state?.then) { this.k0 = .30; this.k1 = .34; await st('state', .30, () => this.session.got || 0); this.how.state = await this.how.state; if (this.from) this.from = this.how.state; } /* a battle that others are fighting already is still on its way */ if (this.how.state) { this.session.gens = makeGenerals(w); loadState(await swell(this.how.state), w, { gens: this.session.gens }); } this.team = this.me >= 0 ? w.players[this.me].team : this.how.team ?? -1; await st('houses', .34);
      const V = this.view = new View(this), S = this.startAt(); this.cam = new Camera(this.gfx, w.map, this.settings.cam); this.resize(); const plan = { models: ['houses', .34, .42], ground: ['picture', .42, .48], picture: ['picture', .48, .58], ways: ['sides', .58, .68], sides: ['models', .68, .9], light: ['light', .9, .95] };
      this.audioP = this.audio?.load?.(w).catch(e => console.warn('sound', e)); await V.load((id, _, part) => { const p = plan[id] || [id, .5, .9]; this.k0 = p[1]; this.k1 = p[2]; return st(p[0], p[1], part); }, { at: S }); await st('sound', .95); this.controls(S); await Promise.race([this.audioP, new Promise(ok => setTimeout(ok, 6000))]); this.audio?.attach?.(this); this.step(true); this.part = null; this.shaders = await warm(this, k => L.progress?.(.95 + .05 * k)).catch(e => console.warn('shaders', e.message)); this.frame(.016); L.progress?.(1);
    } finally { clearInterval(timer); } return this;
  }
  // Ground, tiles and ways made in the map worker while the page stays awake; null = none to be had, the world makes them itself. this.works: what the picture of the ground is made of (render/landworks.js)
  async field(L) { const o = { ...this.opt.map, sides: Math.max(2, this.opt.teams.length) }, d = this.opt.mapData || !newer(o) ? null : await this.shell?.maker?.battle?.(o, (n, k) => { this.session.load?.(k * .3); L.stage(n, k * .3); }); this.works = d?.works || null; await L.stage('sides', .3); return d?.field || null; }
  startAt() { const w = this.w, b = w.str.find(s => s.pl === this.me && s.def.base) || w.str.find(s => s.team === this.team && s.def.base) || w.sol.find(s => s.pl === this.me) || w.map.starts?.[Math.max(0, this.team)]; return b ? { x: b.x, y: b.y } : { x: w.map.size / 2, y: w.map.size / 2 }; }
  controls(S) {
    this.sel = new Selection(this); this.input = new Input(this, this.canvas); this.ghosts = new Ghosts(this.gfx, this); this.overlay = new Overlay(this, this.page.marks); this.page.ui.replaceChildren(); this.page.ui.hidden = false; this.ui = new Hud(this, this.page.ui); this.tongue = lang(); const s = this.how.view; this.cam.set(s || { x: S.x, y: S.y, span: this.me < 0 ? 120 : 62, yaw: this.towards(S) }); this.lookBack(s); this.resize();
  }
  // What the player had arranged for himself: where he looks, control groups, stored views. Goes into every save and comes back with it
  eyes() { const v = this.cam; return { x: v.x, y: v.y, span: v.span, yaw: v.yaw, groups: this.sel.keepGroups(), views: { ...v.views }, ruins: this.view?.ruinsOf?.() || [] }; }
  lookBack(s) { if (s?.groups) this.sel.setGroups(s.groups); if (s?.views) Object.assign(this.cam.views, s.views); }
  towards(S) { void S; return 45; }
  resize() { const W = innerWidth, H = innerHeight, F = this.settings.frame?.(W, H) || { x: 0, y: 0, w: W, h: H }, dpr = Math.min(3, devicePixelRatio || 1); this.box = F; this.gfx.resize(F.w, F.h); this.cam?.resize(F.w, F.h); this.overlay?.resize(F.w, F.h, dpr); this.input?.resized?.(); }

  // --- clock -------------------------------------------------------------------------------------------------------------------------------------------
  start() { this.running = true; this.acc = 0; }
  step(first = false) {
    const w = this.w, L = first ? [] : this.session.take(w); if (!L) return false; if (this.rec && L.length) for (const c of L) this.rec.push([w.tick + 1, c]); const ev = first ? w.ev : w.step(L), n = this.told || 0, t0 = performance.now(); this.told = 0; if (!first) this.session.after?.(w); /* who signs what happens in it: ui/online/battle.js */ this.tell(n ? ev.slice(n) : ev); /* the step begins with what was already told in the pause */ void t0; if (w.over && !this.ended) this.finish(); return true;
  }
  // ms = how long the steps of one picture may take
  advance(dt, ms = 60) {
    if (this.running && this.net) { this.session.update(dt); const p = !!this.net?.pausedBy; if (p !== this.paused) this.pause(p); } /* somebody has stopped the battle for all */ if (!this.running || this.paused) { this.alpha = this.paused ? this.alpha : 1; return; } if (!this.net) this.session.update(dt); const v = this.session.rate || this.speed, run = this.session.ahead; this.acc += Math.min(dt, .25) * v; let n = 0; const t0 = performance.now(), most = Math.max(3, Math.ceil(v * 3)); while (this.acc >= STEP && n < most) { if (!this.step()) { this.stall += dt; this.acc = Math.min(this.acc, STEP); break; } this.stall = 0; this.acc -= STEP; n++; if (run && !this.session.ahead) { this.acc = 0; break; } /* here is the place that was asked for */ if (performance.now() - t0 > ms) { this.acc = Math.min(this.acc, STEP); break; } } if (this.acc > STEP * 4) this.acc = STEP; this.alpha = Math.min(1, this.acc / STEP); if (n) this.stepMs = (this.stepMs || 0) * .9 + (performance.now() - t0) / n * .1;
  }
  // Another language was chosen in the options: the display is built again with the new words as soon as no page lies over the battle. Selection, groups and camera belong to the game and stay, hud.take keeps the open tab, the radio log and the rest
  anew() { const o = this.ui; this.tongue = lang(); this.ui = new Hud(this, this.page.ui); o.dispose(); this.ui.take(o); }
  frame(dt) {
    if (this.tongue !== lang() && !this.shell?.isOpen) this.anew();
    this.t += dt; const g = this.ghosts; this.input.update(dt); this.advance(dt); this.audio?.update?.(dt); this.view.frame(dt); g.update(dt); if (!g.covers) this.gfx.render(dt); g.after(dt); this.overlay.draw(dt); this.ui.update(dt); if (this.ended === 1 && this.t - this.endT > 2.6) this.curtain(); this.guarded ??= this.w.tick; if (this.w.tick - this.guarded > 4800) this.guard();
  }

  // --- wishes of the interface ------------------------------------------------------------------------------------------------------------------------------
  ask(n, d) {
    if (n === 'pause') { if (this.net) this.session.pause?.(!this.net.pausedBy); else this.pause(!this.paused); }
    else if (n === 'speed') { if (this.net) return; const i = SPEEDS.findIndex(v => v >= this.speed - .01), k = d?.v === undefined ? 0 : d.v; let j = i + k; if (j >= SPEEDS.length) j = d.step && k > 0 ? 1 : SPEEDS.length - 1; this.speed = SPEEDS[Math.max(0, j)]; this.emit('speed', this.speed); this.audio?.ui?.('ui_click'); }
    else if (n === 'menu') this.menu(); else if (n === 'tips') { this.hold(() => this.shell.open('manual', { over: true, page: d?.page || 'tips' })); } else if (n === 'home') this.page.quit?.(this, { to: d?.to }); else if (n === 'save') { if (this.canSave) this.keep(t('sav.quick')).then(() => this.ui.toast(t('pau.saved'), 'ok'), () => this.ui.toast(t('pau.save.bad'), 'no')); } else if (n === 'watch') this.watch(d.id); else if (n === 'seek' && this.replay && this.ended !== 1) { if (this.paused) this.pause(false); if (!this.session.jump(d)) this.page.rewind?.(this, d); } // to another place of the recording
  }
  pause(on) { this.paused = on; this.emit('pause', on); this.audio?.ui?.(on ? 'ui_pause' : 'ui_resume'); }
  hold(open) { const was = this.paused; if (!this.net) this.pause(true); open(); const tick = setInterval(() => { if (!this.shell.isOpen) { clearInterval(tick); if (!this.net && !was && this.w) this.pause(false); } }, 150); }
  menu() {
    if (this.shell.isOpen || this.ended) return; const was = this.paused; if (!this.net) { this.paused = true; this.emit('pause', true); } const P = this.page;
    this.shell.pause({ w: this.w, me: this.me, opt: this.opt, speed: this.speed, net: !!this.net, onInvite: this.net ? P.invites?.() : undefined, canSave: this.canSave, onResume: () => { if (!this.net) { this.paused = was; this.emit('pause', was); } }, onSave: this.canSave ? name => this.keep(name) : undefined, onRestart: this.net || this.how.replay ? undefined : () => P.restart(this), onSurrender: this.live && this.team >= 0 ? () => { this.paused = false; this.send({ c: 'surrender' }); } : undefined, onVote: this.net && this.live && this.team >= 0 ? v => this.send({ c: 'vote', v }) : undefined, onQuit: () => P.quit(this) });
  }
  watch(id) { const s = this.w.byId.get(id); if (!s) return; this.cam.follow(() => { const q = this.w.byId.get(id); return q && q.state !== 2 && !q.gone && !q.dead ? [q.x, q.y] : null; }); if (this.cam.span > 40) this.cam.fly(s.x, s.y, { span: 26 }); }
  setUnder(on) { if (this.under === !!on) return; this.under = !!on; this.view.setUnder(this.under); this.setMode?.(null); this.emit('under', this.under); }
  // state of the battle as bytes, for saves and for players who join again
  state() { return saveState(this.w, { gens: this.session.gens || [] }); }
  async keep(name, auto = false) { const state = this.state(), tick = this.w.tick, view = this.eyes(), rec = this.rec && structuredClone(this.recording()); return this.shell.library.put({ kind: 'save', name, opt: this.opt, tick, result: null, auto, data: { state: await squeeze(state), me: this.me, speed: this.speed, view, rec, campaign: this.how.campaign?.id } }); }
  // The game keeps a running battle by itself: every four minutes, and when the page goes into the background. A closed or renewed page costs nobody the war
  async guard(ticks = 200) { if (!this.canSave || !this.live || this.ended || this.guarding || this.w.tick - this.guarded < ticks) return; this.guarded = this.w.tick; this.guarding = true; try { await this.keep(t('sav.auto'), true); } catch (e) { console.warn('automatic save', e); } finally { this.guarding = false; } }
  recording() { return { build: this.stamp, cmds: this.rec, ticks: this.w.tick, me: this.me, team: this.team, end: this.w.over ? { team: this.w.over.team, tick: this.w.over.tick } : null, marks: this.session.marks || [], ...(this.from ? { start: this.from } : {}) }; }

  // --- the end -------------------------------------------------------------------------------------------------------------------------------------------------
  finish() { this.ended = 1; this.endT = this.t; this.setMode?.(null); this.sel.set?.([]); const o = this.w.over; if (o.team >= 0) this.w.air?.finale?.(o.team); if (this.rec) this.saveReplay(true).catch(() => {}); }
  async saveReplay(auto = false) { if (this.saved) return this.saved; const w = this.w, o = w.over; return this.saved = this.shell.library.put({ kind: 'replay', auto, name: `${this.opt.place || ''} ${new Date().toLocaleDateString()}`.trim(), opt: this.opt, tick: w.tick, result: { won: o ? this.team < 0 || o.team < 0 ? null : o.team === this.team : null, tickets: w.teams.map(T => Math.round(T.tickets)) }, data: this.recording() }); }
  curtain() {
    this.ended = 2; this.page.ui.classList.add('gone'); const P = this.page, C = this.how.campaign; this.done = true; this.shell.end({ w: this.w, me: this.me, opt: this.opt, stats: this.w.stats, campaign: C && { label: C.label, onNext: () => { P.quit(this, { to: 'campaign', result: C.finish?.(this.w) }); } }, onAgain: P.lobby?.(this) || this.net || this.how.replay ? undefined : () => P.restart(this), onLobby: P.lobby?.(this), onQuit: () => P.quit(this), onStay: () => { this.page.ui.classList.remove('gone'); this.done = true; }, onReplay: this.rec ? () => P.replay({ opt: this.opt, data: this.recording() }) : undefined, onSaveReplay: this.rec ? () => this.saveReplay() : undefined });
  }
  leave() { this.running = false; this.session.close?.(); this.audio?.leave?.(); for (const k of ['input', 'ui', 'ghosts', 'overlay', 'view']) try { this[k]?.dispose?.(); } catch (e) { console.warn('leave ' + k, e); } this.page.ui.replaceChildren(); this.page.ui.hidden = true; this.page.ui.classList.remove('gone'); const m = this.page.marks; m.getContext('2d').clearRect(0, 0, m.width, m.height); this.gfx.post.fogTex = null; this.w = null; this.ls = {}; }

  // --- for the test tools ------------------------------------------------------------------------------------------------------------------------------------------
  screenOf(x, y, h) { return this.cam.project(x, y, h ?? this.w.map.hAt(x, y)); }
  setCamera(v) { this.cam.set(v); }
}
