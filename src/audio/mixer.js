// The mixing desk: channel strips, buses, echo of the place, ducking and the output limiter. It knows nothing about the game and makes no sound of its own.
//   strips (treble filter -> gain -> width -> left/right -> bus, plus a send to the echo)   at most STRIPS sources at once, the quietest one gives way with a short fade
//   buses   guns booms far near loops, echo -> effects volume \   (2.5 dB up: a battle is as loud as in the reference, -16 to -17 LUFS)
//           amb -> ambience volume                             > world (closed while paused) \
//           radio, ui, music                                   ------------------------------ > bass and rest compressed apart -> limiter -> soft clip (never above -1.2 dBFS) -> master volume
// Everything is stereo from the file to the loudspeaker: the whole picture of a recording is moved left or right (equal power), its width is kept close by and narrowed with the distance.
// Levels, width and echo follow the "Mix reference" table in docs/design/audio-bible.md.
const dB = v => 10 ** (v / 20), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const STRIPS = 44, LIVE = 40; // sources through strips: LIVE sounding, the rest is spare for the 28 ms fade-out of sounds that gave way. Interface and radio add at most 4.
const CAP = { gun: 17, boom: 16, hit: 8, foley: 8, loop: 14, amb: 5, shout: 3 }; // how many of the strips one kind of sound may take
// Compressor settings: [threshold, knee, ratio, attack, release, level the browser adds by itself (dB, measured in tools/test/audio.test.mjs) and that is taken away again]
// Bass has its own compressor: a bomb must not press down the rifles and the wind every time it rolls (pumping).
export const GLUE = [-18, 14, 2, .012, .26, 3.11], BASS = [-14, 12, 2.6, .02, .3, 2.92], LIMIT = [-3.6, 2, 18, .0015, .11, 1.7], SPLIT = 120;
const CEIL = dB(-1.2);
export const LANDS = ['field', 'forest', 'town'], ROOMS = ['tunnel', 'hall']; // echoes in assets/audio/echo: the land around the view, and closed places a sound can be in

export class Mixer {
  constructor(ctx) {
    this.ctx = ctx; this.vol = {}; this.stolen = 0; this.dropped = 0; this.started = 0; this.most = 0; const g = (to, v = 1) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }, f = (type, hz, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; if (to) n.connect(to); return n; };
    this.out = g(ctx.destination); const clip = ctx.createWaveShaper(); clip.curve = softClip(); clip.connect(this.out); const post = g(clip, .5); // the curve covers twice full scale
    this.limit = squeeze(ctx, LIMIT, post); this.glue = squeeze(ctx, GLUE, this.limit); this.bass = squeeze(ctx, BASS, this.limit); this.sum = g(null); // two filters in a row on each side of the split: both halves add up flat again
    const lo = f('lowpass', SPLIT, -3.01, f('lowpass', SPLIT, -3.01, this.bass)), hi = f('highpass', SPLIT, -3.01, f('highpass', SPLIT, -3.01, this.glue)); this.sum.connect(lo); this.sum.connect(hi);
    this.world = g(this.sum); this.ear = ctx.createAnalyser(); this.ear.fftSize = 8192; this.wave = new Float32Array(8192); this.world.connect(this.ear); this.mist = f('lowpass', 20000, -3, this.world); // closes when the game is paused
    this.vol.sfx = g(g(this.mist, dB(2.5))); this.vol.amb = g(this.mist); this.vol.voice = g(this.sum); this.vol.ui = g(this.sum); this.vol.music = g(this.sum); this.wet = g(this.vol.sfx);
    this.hiss = f('highshelf', 5000, 1, this.vol.sfx); this.bus = { guns: g(this.hiss), near: g(this.vol.sfx), loops: g(g(this.vol.sfx, dB(-1.5))), amb: g(this.vol.amb), radio: g(this.vol.voice), ui: g(this.vol.ui), music: g(this.vol.music) };
    this.hiss.gain.value = -2.5; // near gunfire is sharper than in the reference, and minutes of it would tire the ear
    // Blasts carry their weight under 60 Hz, and heavy fire far away is almost only bass in the reference: these two buses lift the low end. The broad dip round 120 Hz moves the weight of near blasts down there without making them louder or muddy (not deeper: little loudspeakers begin at about 80 Hz). `weight` lets the test page try other values
    const low = f('lowshelf', 60, 1, g(this.vol.sfx, dB(-1))), deep = f('lowshelf', 64, 1, this.vol.sfx), dip = f('peaking', 120, .7, low); low.gain.value = 10; deep.gain.value = 7; dip.gain.value = -4; this.weight = { low, deep, dip }; this.bus.booms = g(dip); this.bus.far = g(deep); this.dk = {}; for (const k in this.bus) this.dk[k] = { v: 1, end: -1 };
    // Shouts recorded in the open that are heard over the radio: narrow band and a little overdrive
    const sh = ctx.createWaveShaper(); sh.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 3) * .42); sh.connect(this.bus.radio); this.squawk = f('highpass', 420, 1, f('lowpass', 3100, 1, sh));
    // Echo: `land` goes to the country around the view (blended), the closed rooms have an entrance of their own. The impulse responses come later (echo()), until then it is simply dry.
    this.land = g(null); this.room = { tunnel: g(null), hall: g(null) }; this.mixOf = { field: 1, forest: 0, town: 0 }; this.conv = {};
    this.strips = Array.from({ length: STRIPS }, () => new Strip(this));
  }
  get now() { return this.ctx.currentTime; }
  // How loud the battle is just now (dB, the last sixth of a second, as it goes into the compressors)
  rms() { const x = this.wave; this.ear.getFloatTimeDomainData(x); let s = 0; for (let i = 0; i < x.length; i += 2) s += x[i] * x[i]; return 10 * Math.log10(s / x.length * 2 + 1e-10); }
  // Installs one recorded echo. gain brings the file to power gain 1, so the send of a strip is the level of its echo.
  echo(name, buf, gain) { if (this.conv[name]) return; const c = this.ctx.createConvolver(), i = this.ctx.createGain(), o = this.ctx.createGain(); c.normalize = false; c.buffer = buf; o.gain.value = gain; i.gain.value = name in this.room ? 1 : this.mixOf[name]; (this.room[name] || this.land).connect(i); i.connect(c); c.connect(o); o.connect(this.wet); this.conv[name] = i.gain; }
  // Country around the view: shares of wood and houses 0..1. The weights end exactly at 0, then the browser stops working on that echo.
  place(wood, town) { const M = this.mixOf, t = this.now; M.town = clamp(town, 0, 1); M.forest = clamp(wood, 0, 1) * (1 - M.town); M.field = 1 - M.town - M.forest; for (const k of LANDS) { const p = this.conv[k], v = M[k] = M[k] < .015 ? 0 : Math.sqrt(M[k]); if (!p) continue; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + 1.2); } }

  // A strip for a new sound of this kind, or null when everything that plays matters more. score = loudness at the ear plus importance, in dB
  take(cat, score) {
    const now = this.ctx.currentTime; let free = null, live = 0, mine = 0, low = null, lv = 1e9, lowM = null, lm = 1e9;
    for (const s of this.strips) { if (s.end + .02 < now) { if (s.cat) s.clear(); free ||= s; continue; } if (s.dying) continue; live++; const v = s.worth(now); if (v < lv) { lv = v; low = s; } if (s.cat === cat) { mine++; if (v < lm) { lm = v; lowM = s; } } }
    const full = mine >= (CAP[cat] || 8); if (full || live >= LIVE || !free) { const v = full ? lowM : low, w = full ? lm : lv; if (!v || w + 2 > score || !free) { this.dropped++; return null; } v.kill(); this.stolen++; } else live++; if (live > this.most) this.most = live;
    this.started++; free.cat = cat; free.score = score; free.born = free.from = now; free.end = now + .5; return free;
  }
  count(cat) { const now = this.now; let n = 0; for (const s of this.strips) if (s.cat && s.end > now && (!cat || s.cat === cat)) n++; return n; }

  // Something loud pushes a bus down for a moment (dB down, seconds held, seconds to come back). A smaller push never lifts a bigger one.
  duck(name, down, hold = .1, back = .6, at = 0) { const b = this.bus[name], d = this.dk[name], t = Math.max(at, this.now), v = dB(-down); if (down < .3 || t < d.end && v >= d.v) return; d.v = v; d.end = t + hold; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(v, t, .012); b.gain.setTargetAtTime(1, t + hold, back / 3); }
  // Volumes 0..1 (1 = as mixed); master sits behind the limiter, so turning it down never changes the mix
  volumes(v, tc = .03) { const t = this.now; for (const k of ['sfx', 'amb', 'voice', 'ui', 'music']) if (v[k] !== undefined) this.vol[k].gain.setTargetAtTime(v[k], t, tc); if (v.master !== undefined) { this.master = v.master; this.out.gain.setTargetAtTime(v.master, t, tc); } }
  // Pause: the battle sinks into a dull murmur and is gone within a third of a second, and comes back the same way
  gate(open) { const t = this.now; this.world.gain.cancelScheduledValues(t); this.world.gain.setTargetAtTime(open ? 1 : 0, t, open ? .09 : .11); this.mist.frequency.cancelScheduledValues(t); this.mist.frequency.setTargetAtTime(open ? 20000 : 260, t, open ? .07 : .05); }
  hush() { for (const s of this.strips) if (s.cat && !s.dying) s.kill(.03); }
}
export function squeeze(ctx, [th, kn, ra, at, re, mk], to) { const c = ctx.createDynamicsCompressor(), u = ctx.createGain(); c.threshold.value = th; c.knee.value = kn; c.ratio.value = ra; c.attack.value = at; c.release.value = re; u.gain.value = dB(-mk); c.connect(u); u.connect(to); return c; }

// One channel. Several sources may run through it one after the other (repeating burst, then the echo of the last shot).
class Strip {
  constructor(m) {
    const c = m.ctx, g = v => { const n = c.createGain(); n.gain.value = v; return n; }; this.m = m; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = -3; this.g = g(0); this.wide = g(1); this.mid = g(0); this.mid.channelCount = 1; this.mid.channelCountMode = 'explicit'; this.pan = c.createStereoPanner(); this.send = g(0); for (const p of [this.lp.frequency, this.pan.pan]) try { p.automationRate = 'k-rate'; } catch { /* old browser */ } // one new value per 128 samples is smooth enough here; one per sample costs the audio thread three times as much as all the rest
    this.lp.connect(this.g); this.g.connect(this.wide); this.g.connect(this.mid); this.wide.connect(this.pan); this.mid.connect(this.pan); this.g.connect(this.send); this.to = null; this.in = null; this.src = []; this.clear(); // wide = the recording as it is, mid = both sides added up: the blend of the two is the width
  }
  clear() { this.cat = ''; this.id = ''; this.src.length = 0; this.dying = false; this.fade = 0; this.from = 0; this.score = -99; this.gain = 0; this.boost = 1; this.own = null; this.end = -1; }
  // Worth of a sound that plays: a tail counts less every moment (fade = dB per second after `from`), so old echoes give way first
  worth(now) { return this.score - (now > this.from ? (now - this.from) * this.fade : 0); }
  route(bus, echo) { if (this.to !== bus) { this.pan.disconnect(); this.pan.connect(bus); this.to = bus; } if (this.in !== echo) { this.send.disconnect(); this.send.connect(echo); this.in = echo; } }
  // Sets everything at once, only while the strip is silent. w = width 0..1, room = name of a closed place or nothing
  set(bus, gain, pan, lp, send, w = 1, room) { const t = this.m.now; this.route(bus, this.m.room[room] || this.m.land); this.gain = gain; pan = clamp(pan, -1, 1); lp = clamp(lp, 40, 20000); for (const [p, v] of [[this.g.gain, gain], [this.pan.pan, pan], [this.lp.frequency, lp], [this.send.gain, send], [this.wide.gain, w], [this.mid.gain, 1 - w]]) { p.cancelScheduledValues(0); p.setValueAtTime(v, t); } this.vp = pan; this.vl = lp; this.vs = send; this.vw = w; }
  // Glides to new values while it sounds. Changes nobody can hear are skipped.
  glide(gain, pan, lp, send, tc = .05, w) {
    const t = this.m.now; if (this.dying) return; gain *= this.boost; if (Math.abs(gain - this.gain) > this.gain * .03 + 1e-5) { this.g.gain.setTargetAtTime(gain, t, tc); this.gain = gain; } if (Math.abs(pan - this.vp) > .015) { this.pan.pan.setTargetAtTime(clamp(pan, -1, 1), t, tc); this.vp = pan; } if (Math.abs(lp / this.vl - 1) > .06) { this.lp.frequency.setTargetAtTime(clamp(lp, 40, 20000), t, tc); this.vl = lp; }
    if (send !== undefined && Math.abs(send - this.vs) > .02) { this.send.gain.setTargetAtTime(send, t, tc); this.vs = send; } if (w !== undefined && Math.abs(w - this.vw) > .05) { this.wide.gain.setTargetAtTime(w, t, tc); this.mid.gain.setTargetAtTime(1 - w, t, tc); this.vw = w; }
  }
  // Plays a buffer from `at` seconds inside it. loop = [a, z] repeats. env = own little gain in front (needed when two sources share the strip)
  play(buf, t, { rate = 1, at = 0, dur, loop, env } = {}) { const c = this.m.ctx, s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate; if (loop) { s.loop = true; s.loopStart = loop[0]; s.loopEnd = loop[1]; } if (env) { const e = c.createGain(); e.connect(this.lp); s.connect(e); s.env = e; } else s.connect(this.lp); t = Math.max(t, c.currentTime); if (dur) s.start(t, at, dur); else s.start(t, at); this.src.push(s); const end = loop ? 1e9 : t + (dur ?? buf.duration - at) / rate; if (end > this.end || this.src.length === 1) this.end = end; return s; }
  // Fades out and frees the strip
  kill(tc = .004) { if (this.dying) return; const t = this.m.now; this.dying = true; this.g.gain.cancelScheduledValues(t); this.g.gain.setTargetAtTime(0, t, tc); const e = t + tc * 7; for (const s of this.src) { try { s.stop(e); } catch { /* never started */ } } this.end = Math.min(this.end, e); const o = this.own; this.own = null; o?.gone?.(); }
}
// Gain that keeps the loudness when a stereo recording is narrowed and moved to the side: both sides are partly the same signal and would add up. k = energy of the difference between the sides, compared with their middle.
export function level(k, w, pan) { if (k === undefined) return 1; const n = w * w * k, r = (1 - n) / (1 + n), s = Math.sin(Math.min(1, Math.abs(pan)) * Math.PI / 2); return Math.sqrt((1 + k) / (1 + n) / (1 + s * r)); }

// Straight up to 70 % of full scale, then ever flatter up to the ceiling. Input range -2..2 (halved in front of it).
function softClip() { const n = 8193, y = new Float32Array(n), a = .7, r = CEIL - a; for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, v = Math.abs(x); y[i] = Math.sign(x) * (v <= a ? v : a + r * Math.tanh((v - a) / r)); } y[(n - 1) / 2] = 0; return y; }
