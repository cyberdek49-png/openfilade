// Start of the page: graphics, sound, menus, and the way from a menu to a battle and back.
// Test tools read window.__ready and window.__game (the running battle, or null).
import { Gfx } from './render/gfx.js';
import { loadTextures } from './render/textures.js';
import { Shell } from './ui/shell.js';
import { Audio } from './audio/engine.js';
import { settings, store } from './ui/settings.js';
import { Pace, EASE, TOP } from './render/pace.js';
import { t } from './ui/text.js';
import { Game } from './game.js';
import { TitleScene } from './title.js';
import { Playback } from './net/replay.js';
import { makeNet, invited } from './net/way.js';
import { canInvite, foul, inviteTo } from './ui/lobby.js';
import { BUILD } from './sim/stamp.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev', DEV = VERSION === 'dev', Q = new URLSearchParams(location.search), $ = id => document.getElementById(id), stage = $('stage'), canvas = $('view'), marks = $('marks'), base = document.baseURI.replace(/[^/]*$/, '');
let G = null, T = null, last = 0, sum = 0, faults = 0, busy = false, next = null, holder = null, asked = { fps: 60 };

const dead = (title, text) => { $('boot').hidden = false; $('boot').classList.add('bad'); $('boot').innerHTML = ''; const h = document.createElement('h1'), p = document.createElement('p'); h.textContent = title; p.textContent = text; $('boot').append(h, p); };

async function boot() {
  await settings.ready?.catch?.(() => {}); const audio = new Audio(); audio.applySettings(settings); let gfx = null; const v = settings.video(); try { gfx = new Gfx(canvas, { quality: v.quality, preserve: Q.has('shot'), pixelRatio: ratio() }); } catch (e) { console.error(e); dead('OpenFilade needs WebGL 2', 'This browser or graphics driver does not offer it. Switch on hardware acceleration in the browser settings, or try a current Chrome, Edge, Firefox or Safari.'); return; }
  const net = makeNet({ version: DEV ? VERSION : VERSION + '+' + BUILD /* two builds with one number cannot play together either */, name: () => settings.get('name') }), page = { gfx, canvas, marks, ui: $('ui'), audio, settings, base, restart, quit, lobby, invites, replay, rewind };
  const sh = page.shell = new Shell($('shell'), { audio, version: VERSION, assets: base + 'assets/', worker: DEV ? undefined : base + 'mapworker.js', net, onStart: (opt, how) => begin(opt, how), onLoad: e => resume(e), onReplay: e => replay(e) }); await sh.ready; Object.assign(app, { page, sh, gfx, audio, net });
  gfx.loading = loadTextures(gfx, base + 'assets/tex/', { leaves: false }).then(() => { gfx.loaded = true; }); picture(true); settings.on((k, val) => { if (k && ['quality', 'scale', 'shadows', 'effects', 'grass', 'aa', 'flash', 'tilt', 'weather', 'fill'].includes(k)) picture(); void val; });
  addEventListener('resize', size); size(); document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden && G && !G.net && !G.paused && !G.ended && !sh.isOpen) G.menu(); if (document.hidden) G?.guard(); }); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); app.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { app.lost = false; regain(); }); canvas.addEventListener('contextmenu', e => e.preventDefault());
  sh.battle = () => (G?.net && G.w && !G.ended ? { w: G.w, me: G.me } : null); /* a battle with others goes on under every page that is opened over it, and the page says so */ if (net) net.engaged = () => busy || !!G && !G.ended; /* whoever calls this player then hears that he fights (net/ring.js) */ net?.on?.('start', o => begin(o.opt, { me: o.me, session: o.session, state: o.state, again: o.again, late: o.late })); net?.on?.('foul', e => foul(sh, e, { open: () => G?.menu(), leave: () => quit(G, { to: 'multi' }) })); net?.on?.('left', e => { if (e?.session && G?.how.session === e.session) { quit(G, { to: 'multi' }); sh.toast(t('net.left.' + e.why), 'no'); } }); const auto = Q.get('play'); if (auto) begin(JSON.parse(auto)); else { sh.home(Q.get('s') || (invited() ? 'multi' : undefined), Q.get('a') || invited() || undefined); const lies = Promise.race([sh.bd.first, new Promise(r => setTimeout(r, 4000))]); lies.then(() => new Promise(r => { requestAnimationFrame(() => setTimeout(r, 120)); setTimeout(r, 400); })).then(backdrop); /* the still first: building the scene keeps this thread busy */ if ((await handed)?.battle) sh.toast(t('upd.battle'), 'ok'); if ($('boot').classList.contains('on')) await lies; /* the cover shows the same still: it goes when that lies below it */ } $('boot').classList.add('gone'); setTimeout(() => { $('boot').hidden = true; }, 500); window.__ready = true; setTimeout(() => net.warm?.(), 1500); requestAnimationFrame(loop);
}
// A published page is renewed under the player's hands when a new version comes out: the battle is kept, and the new page says where it lies
const hot = window.claude?.hot, handed = new Promise(ok => { if (!hot) return ok(null); setTimeout(() => ok(hot.data || null), 1500); try { hot.snapshot?.(() => { const on = !!(G && G.canSave && !G.ended); if (on) G.guard(20); return { battle: on }; }); if (hot.ready) hot.ready(ok); } catch { ok(null); } });
const app = window.__app = {}, ratio = () => Math.min(2, devicePixelRatio || 1);
function picture(first) { const v = settings.video(), g = app.gfx, fresh = g.configure({ quality: v.quality, scale: v.scale, shadows: v.shadows, msaa: v.msaa, grass: v.grass }); if (first) return; const V = G?.view || T?.view; if (!V) return; V.apply(); if (fresh) V.remake?.(); if (V.foliage) V.foliage.setQuality(v.quality); G?.resize(); }
function size() { const g = app.gfx; if (!g) return; g.pixelRatio = ratio(); if (G?.cam) G.resize(); else g.resize(innerWidth, innerHeight); }

// --- the living picture behind the menus. The canvas of the game itself moves behind them, so nothing is loaded twice --------------------------------------
async function backdrop() {
  if (T || G || Q.has('still') || settings.get('quality') === 'low' || settings.get('smooth') && pace.level >= TOP && !fixed) return; const { page, sh } = app, me = T = app.title = new TitleScene(page); try { await me.load(); if (T !== me || G) { me.dispose(); return; } me.resize(innerWidth, innerHeight); me.wake(); holder ||= document.createElement('div'); holder.style.cssText = 'position:absolute;inset:0'; holder.append(canvas); me.on = true; sh.bd.set(holder, o => { asked = o; }); if (sh.isOpen) sh.bd.start(); last = 0; /* the time this took is no part of the scene */ } catch (e) { if (!me.gone) console.warn('start picture', e); if (T === me) T = null; }
}
function curtainDown() { const me = T; T = null; stage.prepend(canvas); app.sh.setBackdrop(null); holder = null; return me?.dispose(); } // done when the scene is gone, also if it was still loading

// --- battles ------------------------------------------------------------------------------------------------------------------------------------------------------
async function begin(opt, how = {}) {
  if (busy) { if (how.session?.net) next = [opt, how]; return; } busy = true; const { page, sh } = app, L = sh.loading(opt); let g = null; try { G?.leave(); G = null; const gone = curtainDown(); if (how.session?.other) L.note?.(t('watch.tape'), t('lib.other')); else if (how.again) L.note?.(t('net.drift.t'), t('net.drift')); else if (how.session?.net && how.me < 0) L.note?.(t('net.watch.t'), t('net.watch')); else if (how.late) L.note?.(t('net.late.t'), t('net.late')); await L.stage('ground', 0); await gone; g = new Game(page, opt, how); await g.load(L); if (how.session?.gone) throw new Error('net.left.' + how.session.gone); G = window.__game = g; await L.done(); sh.close(); last = 0; g.start(); pace.pause(4); if (settings.get('smooth') && !fixed && !g.opt.bench) eased(pace.level); else if (g.opt.bench) eased(0); if (g.net) { awake(); others(g); } how.onStart?.(g); } catch (e) { console.error(e); try { g?.leave(); } catch { /* half built */ } G = window.__game = null; const online = how.session?.net, now = app.net?.session; if (online && (!now || now === how.session)) app.net?.leave(); /* a clean state may have come in the meantime: that battle is not this one */ if (!next) L.fail(e, online ? null : () => begin(opt, how)); } finally { busy = false; } if (next) { const n = next; next = null; begin(...n); }
}
// A battle over the network begins when everybody has it on the screen: until then a card shows how far the others are
function others(g) {
  const { net, sh } = app, w = g.w, t0 = w.tick, all = () => net.room?.guests || []; if (!all().some(o => o.id !== net.id && o.state === 'load') || t0) return; sh.waiting({ guests: all, onLeave: () => quit(g) }); const iv = setInterval(() => { const on = G === g && w.tick === t0 && g.net; if (on && all().some(o => o.state === 'load')) return; clearInterval(iv); if (G === g && sh.isOpen) sh.close(); }, 200);
}
const fresh = o => ({ ...o, map: { ...o.map }, teams: o.teams.map(T => ({ ...T, players: T.players.map(p => ({ ...p, ai: p.ai && { ...p.ai } })) })), rules: { ...o.rules } });
function restart(g) { const { opt, how } = g; begin(fresh(opt), { me: how.me, campaign: how.campaign }); }
function quit(g, { to, result } = {}) { g.leave(); G = window.__game = null; app.net?.leave?.(); app.sh.home(to, result); app.audio.music('menu'); backdrop(); }
// After a battle with people: a function that leads back into the lobby it came from, with everybody who comes along
function lobby(g) { const { net, sh, audio } = app; return net?.room && g.how.session && g.how.session === net.session ? () => { g.leave(); G = window.__game = null; net.back(); sh.home('multi'); sh.open('lobby'); audio.music('menu'); backdrop(); } : undefined; }
const invites = () => canInvite(app.net) ? () => inviteTo(app.sh) : undefined; // friends may look on, or come back into a battle they have lost
function resume(e) { const d = e.data; begin(e.opt, { me: d.me, state: d.state, view: d.view, speed: d.speed, rec: d.rec || undefined, campaign: d.campaign && app.sh.campaignOf(d.campaign) }); }
function replay(e) { const session = new Playback(e.data, { every: 2400 }); begin(fresh(e.opt), { me: -1, session, replay: e.data, state: session.state, label: e.name }); }
const eyes = g => ({ speed: g.speed, team: g.team, view: g.eyes() });
// Back to an earlier place of a recording: the battle is set up again from the last state that was kept before it (every two minutes) and runs on to that place
function rewind(g, tick) { begin(g.opt, { ...g.how, state: g.session.back(tick), ...eyes(g) }); }
function regain() { if (busy || !app.sh) { setTimeout(regain, 400); return; } /* a battle or the page itself is just being loaded */ if (!G) { Promise.resolve(curtainDown()).then(backdrop); return; } const g = G; let state = null; try { state = g.state(); } catch (e) { console.error(e); } if (state) begin(g.opt, { ...g.how, state, session: g.how.session, rec: g.rec ? g.recording() : false, ...eyes(g) }); }

// --- pictures ---------------------------------------------------------------------------------------------------------------------------------------------------------
function loop(now) {
  requestAnimationFrame(loop); pace.screen((now - tick0) / 1000); tick0 = now; if (app.lost || window.__hold) return; const cap = G ? settings.get('fps') : asked.fps; if (!last) last = now; const dt = (now - last) / 1000; if (cap && G && dt < 1 / cap - .002 || !G && (!cap || dt < 1 / Math.min(cap, 60) - .002)) { if (!G && !cap) last = now; return; } last = now; sum += dt;
  const t0 = performance.now(); try { if (G) G.frame(Math.min(dt, .25)); else if (T?.on && !busy) T.frame(Math.min(dt, .1)); faults = 0; if (G || T?.on && !busy) watch(dt, (performance.now() - t0) / 1000); } catch (e) { if (faults++ < 3) console.error(e); if (faults === 60 && G) { console.error('gave up drawing'); app.sh.toast?.(t('err.draw'), 'no'); } }
}
// Computers that cannot keep up get a lighter picture while they play, and the full one back as soon as there is room (render/pace.js). Test pages (?still, ?shot, ?full) always draw everything
let tick0 = 0; const pace = new Pace({ level: store.get('openfilade.ease', 0) }), fixed = Q.has('still') || Q.has('shot') || Q.has('full'), RANK = { low: 0, medium: 1, high: 2 };
app.pace = pace; function eased(n) { app.gfx?.ease(n); const V = G?.view || T?.view, a = settings.get('effects'), b = EASE[n]?.fx || 'high'; if (V?.fx) V.fx.quality = RANK[b] < RANK[a] ? b : a; }
function watch(dt, cpu) {
  if (fixed || document.hidden || window.__manual || G?.opt?.bench) return; if (!settings.get('smooth')) { if (app.gfx.eased) { pace.level = 0; eased(0); } return; }
  pace.cap = G ? settings.get('fps') : asked.fps || 60; const n = pace.add(dt, cpu); if (n >= 0) { eased(n); store.set('openfilade.ease', n); } else if (T && !G && pace.level >= TOP && pace.fps < pace.rate * .35) curtainDown(); // not even that: the menus keep their still picture
}
addEventListener('visibilitychange', () => pace.pause(2));
// A hidden tab gets no pictures, but in a network battle the others wait for this machine
// (its own timers sleep, those of a worker do not)
let beat = 0, waker = null; const pulse = () => { const n = performance.now(), dt = Math.min(1.2, (n - beat) / 1000); if (document.hidden && G?.net) { if (dt < .2) return; for (let k = dt; k > .01; k -= .25) G.advance(Math.min(.25, k), 150); } beat = n; }; setInterval(pulse, 250);
function awake() { if (waker) return; try { waker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),250)']))); waker.onmessage = pulse; waker.onerror = e => e.preventDefault(); } catch { waker = {}; } }
addEventListener('beforeunload', e => { if (G && !G.ended && !G.how.replay && G.w?.tick > 1200 && !Q.has('shot')) { e.preventDefault(); e.returnValue = ''; } });
boot().catch(e => { console.error(e); dead('OpenFilade could not start', String(e?.message || e)); });
