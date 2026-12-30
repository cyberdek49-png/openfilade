// Music: menu, loading, victory, defeat; pieces cross-fade. During the battle there is none, unless the player wants it.
//   play('menu')          menu | desk | loading | calm | battle | victory | defeat, or null = fade out;  { fade, wait } seconds, or: interface sound if the piece is missing     (from outside: audio.music('menu'))
//   quiet(true)           player setting: low music under the battle, calm while nothing happens, tense when much is going on
// A piece is decoded as a whole (up to 55 MB) and thrown away after it has faded out. Only so can it repeat without a gap: the pieces marked `loop` in music/manifest.json end exactly where they begin.
const PIECES = { menu: ['menu'], trial: ['menu'], desk: ['calm_1', 'calm_2'], loading: ['menu'], calm: ['calm_1', 'calm_2'], battle: ['battle_1', 'battle_2', 'battle_3'], victory: ['victory'], defeat: ['defeat'] }; // trial: some seconds for the volume bar in the settings; the menu piece goes on while the battle loads and stops when it starts
const LEVEL = { menu: -21, trial: -21, desk: -24, loading: -22, calm: -34, battle: -33, victory: -19, defeat: -20 }; // LUFS; under the battle music stays well below the guns
const FILE = -16; // loudness the music files are mastered to
const LOOPS = new Set(['menu', 'desk', 'loading']), FS = 48000;

export class Music {
  constructor(au) { this.au = au; this.mood = null; this.now = null; this.want = null; this.under = false; this.gone = new Set(); this.next = {}; this.box = new Map(); this.t = 0; this.rest = 0; }
  // --- files ---
  list() { return this.tab ||= fetch(this.au.bank.base + 'music/manifest.json').then(r => r.ok ? r.json() : []).catch(() => []).then(L => new Map((L.pieces || L).map(e => [e.id, e]))); }
  // The decoded piece: { b: buffer, a, z: where it begins and ends in seconds, loop }
  get(id) {
    let p = this.box.get(id); if (p) return p; const B = this.au.bank; p = this.list().then(async T => {
      const e = T.get(id); if (T.size && !e) throw new Error('not in the list'); const b = await B.decode(await B.bytesOf('music/' + (e?.file || id + '.mp3')), FS), x = b.getChannelData(0), y = b.getChannelData(b.numberOfChannels - 1), fs = b.sampleRate; let top = 0, i = 0; for (let k = 0; k < fs * .5 && k < x.length; k++) top = Math.max(top, Math.abs(x[k]), Math.abs(y[k]));
      while (i < fs * .06 && Math.abs(x[i]) < top * .03 && Math.abs(y[i]) < top * .03) i++; const a = i < fs * .06 ? Math.max(0, i / fs - .001) : 0; return { b, a, z: Math.min(b.duration, a + (e?.dur || b.duration)), loop: e ? !!e.loop : LOOPS.has(id) }; // some browsers put up to 50 ms of silence in front of an mp3
    }); this.box.set(id, p); p.catch(() => { this.gone.add(id); this.box.delete(id); B.miss('music/' + id); }); return p;
  }
  // --- playing ---
  // Sound may not be allowed yet (no click so far): the wish is kept, the piece is fetched, and it starts with the first click
  wake() { const w = this.want; if (w) { this.want = null; this.mood = null; this.play(w[0], w[1]); } }
  pick(mood) { const L = (PIECES[mood] || []).filter(i => !this.gone.has(i)); if (!L.length) return null; const i = this.next[mood] = ((this.next[mood] ?? Math.floor(this.au.rnd() * L.length) - 1) + 1) % L.length; return L[i]; }
  play(mood, o = {}) {
    const { fade = 1.6 } = o; if (!this.au.mix) { this.mood = mood; this.want = mood ? [mood, o] : null; const id = mood && (o.id ||= this.pick(mood)); if (id) this.get(id).catch(() => {}); return; }
    if (mood === this.mood && this.now) return; const old = this.now; if (mood && old && PIECES[mood]?.includes(old.id)) { this.mood = old.mood = mood; this.level(old, fade); return; } this.mood = mood; if (old) this.drop(old, fade); this.now = null; if (!mood) return;
    const id = o.id || this.pick(mood); if (id) this.start(id, mood, o); else if (o.or) this.au.ui(o.or);
  }
  start(id, mood, { fade = 1.6, wait = 0, or }) {
    const { ctx, mix } = this.au, g = ctx.createGain(), end = ctx.createGain(), o = this.now = { id, mood, g, src: null, dead: false }, t0 = ctx.currentTime + wait; g.gain.value = 0; end.connect(g); g.connect(mix.bus.music);
    o.p = this.get(id).then(v => {
      if (o.dead) return; const s = o.src = ctx.createBufferSource(), t = Math.max(t0, ctx.currentTime + .02), dur = v.z - v.a, once = !v.loop || !LOOPS.has(mood); s.buffer = v.b; s.connect(end); if (once) { s.start(t, v.a, dur); if (v.loop) end.gain.setTargetAtTime(0, t + dur - 7, 1.8); } else { s.loop = true; s.loopStart = v.a; s.loopEnd = v.z; s.start(t, v.a); } this.level(o, fade, t); // an endless piece that plays only once fades out before its end
      s.onended = () => { g.disconnect(); if (this.now !== o) return; this.now = null; this.box.delete(id); if (this.under) this.rest = 25 + this.au.rnd() * 40; }; // a pause between two pieces under the battle
    }, () => { if (this.now === o) this.now = null; if (or && !o.dead) this.au.ui(or); });
  }
  level(o, fade, t = this.au.ctx.currentTime) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(10 ** ((LEVEL[o.mood] - FILE) / 20), t, Math.max(.02, fade / 3)); }
  drop(o, fade) { const t = this.au.ctx.currentTime; o.dead = true; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, Math.max(.02, fade / 3)); if (o.src) try { o.src.stop(t + fade * 2.2); } catch { /* already over */ } this.box.delete(o.id); }
  quiet(on) { this.under = on; if (!on && (this.mood === 'calm' || this.mood === 'battle')) this.play(null, { fade: 3 }); }
  // Chooses the mood under the battle; the menu piece ends when the battle begins
  update(dt) {
    const a = this.au, run = a.game && a.w && !a.over; if (!run) return; if (LOOPS.has(this.mood)) { if (a.w.tick > 2) this.play(null, { fade: 3 }); return; } if (!this.under || a.paused) return; if ((this.t -= dt) > 0) return; this.t = 2; if (this.rest > 0) { this.rest -= 2; return; }
    const hot = a.near + a.war * .5, mood = this.mood === 'battle' ? (hot < .12 ? 'calm' : 'battle') : hot > .5 ? 'battle' : 'calm'; this.play(mood, { fade: 5 });
  }
}
