// The sound files: fetches, decodes, measures and keeps them, builds the bursts of automatic weapons, and forgets what was not used for long. Nothing in here makes a sound.
//   bank.get('rifle_west')      entry { v: [{ b: AudioBuffer, g: gain that brings it to the loudness of map.js, lead, dur, k: width }] } or null; null = being fetched now, playable next time
//   await bank.load(ids, (done, all) => ...)      loads a list, a few files at a time, in the order of the list
//   bank.burst('rifle_west', 700, 1, 6)           recorded shots laid out at the exact rate of fire
//   await bank.line('west/inf_move_3')            one voice recording
//   await bank.echoes((name, buffer, gain) => ...)  recorded echoes of the land (assets/audio/echo)
// Two forms of files are understood: packed files listed in sfx.json { rate, sounds: { id: { file, takes: [[start, length], ...], loop, loopStart, loopEnd } } } (seconds; the number of recordings comes from there), and without that list one file per recording (sfx/rifle_west_1.mp3 ...). One or two channels, any rate.
// A missing file is silent; all missing names are reported in one console warning.
import { SOUNDS } from './map.js';
import { bring } from '../depot.js';

const PAR = 5, MB = 1e6; // files on their way at once
const K1 = [1681.974450955533, 3.999843853973347, .7071752369554196], K2 = [38.13547087602444, .5003270373238773];
const idle = () => new Promise(r => globalThis.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 90 }) : setTimeout(r, 8)); // a page that never has a quiet moment gets on all the same

// Loudness after ITU-R BS.1770 (K-weighting) of one or two channels, as a generator: it pauses after every second of sound, so a running game does not stumble.
// { lufs: loudest 0.4 s, or the average for loops, peak, top: middle of that loudest moment in seconds, lead: seconds before the sound really starts, stop: second after which there is nothing left, k: energy of the difference between the sides against their middle }
function* meter(X, fs, average) {
  let K = Math.tan(Math.PI * K1[0] / fs), Q = K1[2], Vh = 10 ** (K1[1] / 20), Vb = Vh ** .4996667741545416, a0 = 1 + K / Q + K * K;
  const b0 = (Vh + Vb * K / Q + K * K) / a0, b1 = 2 * (K * K - Vh) / a0, b2 = (Vh - Vb * K / Q + K * K) / a0, a1 = 2 * (K * K - 1) / a0, a2 = (1 - K / Q + K * K) / a0; K = Math.tan(Math.PI * K2[0] / fs); Q = K2[1]; a0 = 1 + K / Q + K * K; const c1 = 2 * (K * K - 1) / a0, c2 = (1 - K / Q + K * K) / a0;
  const hop = Math.max(1, Math.round(fs * .05)), n = X[0].length, m = Math.ceil(n / hop), E = new Float64Array(m), top_ = new Float32Array(m), S = X.map(() => [0, 0, 0, 0]); let pk = 0, mm = 0, ss = 0;
  for (let h = 0; h < m; h++) {
    const i0 = h * hop, i1 = Math.min(n, i0 + hop); let e = 0, q = 0; for (let c = 0; c < X.length; c++) { const x = X[c], z = S[c]; let [z1, z2, w1, w2] = z; for (let i = i0; i < i1; i++) { const s = x[i], a = s < 0 ? -s : s; if (a > q) q = a; const y = b0 * s + z1; z1 = b1 * s - a1 * y + z2; z2 = b2 * s - a2 * y; const v = y + w1; w1 = -2 * y - c1 * v + w2; w2 = y - c2 * v; e += v * v; } z[0] = z1; z[1] = z2; z[2] = w1; z[3] = w2; }
    if (X[1]) { const l = X[0], r = X[1]; for (let i = i0; i < i1; i += 2) { const p = l[i] + r[i], d = l[i] - r[i]; mm += p * p; ss += d * d; } } E[h] = e; top_[h] = q; if (q > pk) pk = q; if (h % 20 === 19) yield;
  }
  let best = 0, top = 0; if (average) { for (const v of E) best += v; best /= n || 1; } else { let r = 0; for (let i = 0; i < m; i++) { r += E[i] - (i > 7 ? E[i - 8] : 0); if (r > best) { best = r; top = Math.max(0, i - 3.5) * .05; } } best /= hop * 8; }
  let lead = 0; const th = pk * .06; while (lead < n && !X.some(x => Math.abs(x[lead]) >= th)) lead++; let z = m - 1; while (z > 0 && top_[z] < pk * .0008) z--; // 62 dB under the peak is the end
  return { lufs: -.691 + 10 * Math.log10(best + 1e-12), peak: pk, top, lead: lead / fs > .085 ? 0 : Math.max(0, lead / fs - .0015), stop: Math.min(n, (z + 1) * hop) / fs, k: X[1] ? ss / (mm + 1e-12) : undefined }; // a slow swell belongs to the sound, only a short gap is skipped
}
export function measure(x, fs, average) { const it = meter(Array.isArray(x) ? x : [x], fs, average); for (;;) { const r = it.next(); if (r.done) return r.value; } }
const channels = b => Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, c) => b.getChannelData(c));
// Value between samples, four-point curve (keeps the treble that a straight line would lose)
const at4 = (x, p) => { const i = p | 0, f = p - i, a = x[i - 1] || 0, b = x[i] || 0, c = x[i + 1] || 0, d = x[i + 2] || 0, u = .5 * (c - a), v = a - 2.5 * b + 2 * c - .5 * d, w = .5 * (d - a) + 1.5 * (b - c); return ((w * f + v) * f + u) * f + b; };
const bytes = b => b.length * b.numberOfChannels * 4;

export class Bank {
  constructor(ctx, base, rnd = Math.random) {
    this.ctx = ctx; this.base = base; this.rnd = rnd; this.m = new Map(); this.lines = new Map(); this.bursts = new Map(); this.dec = new Map(); this.queue = []; this.busy = 0; this.bytes = 0; this.lineBytes = 0; this.missing = new Set(); this.now = 0; this.files = 0; this.soft = false; this.fs = 48000;
    const gb = globalThis.navigator?.deviceMemory || 8; this.keep = (gb < 4 ? 120 : gb < 8 ? 200 : 260) * MB; this.keepLines = (gb < 4 ? 20 : 64) * MB; // decoded sound that may stay in memory: effects, voices (all lines of one side take about 52 MB)
  }
  // Decoding happens at the rate a sound needs: engines and rumble have no treble, that halves the memory
  decode(data, rate) { let c = this.dec.get(rate); if (!c) { const O = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; try { c = new O(2, 1, rate); } catch { c = this.ctx; } this.dec.set(rate, c); } return new Promise((ok, no) => { const p = c.decodeAudioData(data, ok, no); p?.then?.(ok, no); }); }
  rate(d) { return d.half ? 24000 : d.cat === 'boom' || d.cat === 'loop' || d.cat === 'amb' ? 32000 : this.fs; }
  // Runs jobs with a limit; higher prio first, then in the order they came
  job(fn, prio = 0, id) { return new Promise((ok, no) => { const j = { fn, ok, no, prio, id }, Q = this.queue; let i = Q.length; while (i && Q[i - 1].prio < prio) i--; Q.splice(i, 0, j); this.pump(); }); }
  pump() { while (this.busy < PAR && this.queue.length) { const j = this.queue.shift(); this.busy++; (async () => { if (this.soft && !j.prio) await idle(); return j.fn(); })().then(j.ok, j.no).finally(() => { this.busy--; this.pump(); }); } }
  async bytesOf(path) { const r = await bring(this.base + path); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }
  miss(name, quiet) { if (this.missing.has(name)) return; this.missing.add(name); if (quiet) (this.told ||= new Set()).add(name); clearTimeout(this.wt); this.wt = setTimeout(() => { const L = [...this.missing].filter(k => !this.told?.has(k)); (this.told ||= new Set()); L.forEach(k => this.told.add(k)); if (L.length) console.warn('[audio] missing, stays silent: ' + L.join(' ')); }, 900); }
  // The table of packed files. Without it every recording has its own file.
  table() { return this.tab ||= fetch(this.base + 'sfx.json').then(r => r.ok ? r.json() : null).then(t => { const T = t?.sounds || t || {}; if (t && !t.sounds) for (const k in T) if (T[k].takes) T[k].takes = T[k].takes.map(([a, b]) => [a, b - a]); return this.pack = T; }).catch(() => this.pack = {}); } // a bare table gives start and end instead of start and length

  // --- effects --------------------------------------------------------------------------------------------------------
  // Asking for a sound that is not there fetches it; the caller may wait for entry.p (see Audio.fire)
  get(id) { const e = this.m.get(id); if (e) { e.use = this.now; return e.ok ? e : null; } if (SOUNDS[id]) this.want(id, 2); return null; }
  has(id) { return !!this.m.get(id)?.ok; }
  want(id, prio = 0) {
    const d = SOUNDS[id]; if (!d) return Promise.resolve(null); let e = this.m.get(id); if (e) { if (prio && !e.full && e.prio < prio) { e.prio = prio; for (const j of this.queue) if (j.id === id) j.prio = prio; this.queue.sort((a, b) => b.prio - a.prio); } return e.p; } e = { id, d, ok: false, v: [], last: -1, use: this.now, bytes: 0, prio }; this.m.set(id, e);
    e.p = this.table().then(async T => {
      const P = T[id]; if (P?.file) { const v = await this.packed(id, d, P, e.prio); if (v?.length) return this.done(e, v); } if (d.opt || !P && Object.keys(T).length > 90) { e.gone = 1; if (!d.opt) this.miss(id); return null; } // a full table names everything there is, so nothing else is asked for; optional sounds exist only when the table names them
      // Single files. The first recording decides: when it is not there, the others are not asked for.
      const names = d.n ? Array.from({ length: d.n }, (_, i) => `${id}_${i + 1}`) : [id], one = name => this.job(async () => { try { return await this.part(await this.decode(await this.bytesOf('sfx/' + name + '.mp3'), this.rate(d)), d); } catch { return null; } }, e.prio, id);
      const v0 = await one(names[0]); if (!v0) { this.miss(id); e.gone = 1; return null; } e.v.push(v0); e.ok = true; const rest = await Promise.all(names.slice(1).map(one)); if (rest.includes(null)) this.miss(id + ' (some variants)'); return this.done(e, [v0, ...rest.filter(Boolean)]);
    }); return e.p;
  }
  done(e, v) { e.v = v; e.ok = true; e.full = 1; for (const o of v) e.bytes += bytes(o.b); this.bytes += e.bytes; this.files += v.length; return e; }
  packed(id, d, P, prio) {
    return this.job(async () => {
      try {
        const f = P.file.replace(/^\/?assets\/audio\//, ''), b = await this.decode(await this.bytesOf(f.includes('/') ? f : 'sfx/' + f), this.rate(d)), T = P.takes || [[0, b.duration]], fs = b.sampleRate, out = []; if (d.loop) return [await this.part(b, d, P.loopEnd ? P : null)];
        for (const [at, len] of T) { const a = Math.max(0, Math.floor((at - .01) * fs)), n = Math.min(b.length - a, Math.ceil((len + .07) * fs)); if (n < fs * .01) continue; const c = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: fs }); for (let k = 0; k < b.numberOfChannels; k++) c.copyToChannel(b.getChannelData(k).subarray(a, a + n), k); out.push(await this.part(c, d)); } return out; // some browsers shift the start of an mp3 by up to 50 ms: a little room on both sides, the real start is found by measuring
      } catch { return null; }
    }, prio, id);
  }
  async part(b, d, hint) {
    const it = meter(channels(b), b.sampleRate, d.loop); let r; for (;;) { r = it.next(); if (r.done) break; if (this.soft) await ((this.m.get(d.id)?.prio || 0) > 0 ? new Promise(r => setTimeout(r)) : idle()); } const m = r.value; if (!d.loop && m.stop < b.duration - .08) b = shorten(b, m.stop + .02);
    const o = { b, lufs: m.lufs, peak: m.peak, top: m.top, k: m.k, lead: d.loop ? 0 : m.lead, g: 10 ** ((d.L - Math.max(m.lufs, -60)) / 20), dur: b.duration }; if (d.loop) Object.assign(o, seam(b, hint)); return o;
  }
  async load(ids, onProgress) { const L = [...new Set(ids)].filter(i => SOUNDS[i]); let n = 0; onProgress?.(0, L.length); await Promise.all(L.map(i => this.want(i).then(() => { n++; onProgress?.(n, L.length); }))); return n; }
  // Another recording than last time
  pick(e) { const n = e.v.length; let i = n < 2 ? 0 : Math.floor(this.rnd() * (n - (e.last >= 0 ? 1 : 0))); if (n > 1 && e.last >= 0 && i >= e.last) i++; e.last = i; return e.v[i]; }

  // --- bursts -----------------------------------------------------------------------------------------------------------
  // N single recorded shots one after the other at the exact rate of fire. Every shot is another take than the one before, with its own small difference in pitch (2 %) and strength (1 dB). The echoes that run over the end also lie at the beginning,
  // so a burst may start at any shot and the row can be repeated for guns that keep firing; Audio.cut() ends it after the right number of shots with the echo of the last one.
  // While a battle runs the row is laid out in small pieces between the pictures; until it is ready the answer is null.
  burst(id, rpm, rate, N) {
    const key = id + rpm + '/' + rate; let a = this.bursts.get(key); if (a) { a.use = this.now; return a.ok ? a : null; } const e = this.get(id); if (!e || !e.full) return null; this.bursts.set(key, a = { e, ok: false, use: this.now, bytes: 0 }); const it = this.lay(a, e, rpm, rate, N); if (!this.soft) { while (!it.next().done); return a; }
    (async () => { for (;;) { await idle(); const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 4); if (r.done) return; } })().catch(() => this.bursts.delete(key)); return null;
  }
  *lay(a, e, rpm, rate, N) {
    const fs = this.fs, step = Math.round(fs * 60 / rpm), P = step / fs, dur = Math.max(...e.v.map(v => v.dur - v.lead)) / rate, T = Math.min(dur, .95), g0 = e.v.reduce((s, v) => s + v.g, 0) / e.v.length, C = e.v.some(v => v.b.numberOfChannels > 1) ? 2 : 1, k = C > 1 ? e.v.reduce((s, v) => s + (v.k || 0), 0) / e.v.length : undefined;
    // Each take three times at slightly different pitch, once and for all; laying them out is only adding
    const cut = []; for (const [i, v] of e.v.entries()) for (let q = 0; q < 3; q++) { const r = rate * (1 + (q - 1) * .014 + (this.rnd() - .5) * .012), s = r * v.b.sampleRate / fs, from = v.lead * v.b.sampleRate, n = Math.max(1, Math.min(Math.round(T * fs), Math.floor((v.b.length - from - 3) / s))), fade = Math.min(n, 600); const Y = []; for (let c = 0; c < C; c++) { const x = v.b.getChannelData(Math.min(c, v.b.numberOfChannels - 1)), y = new Float32Array(n), g = v.g / g0 * (C > v.b.numberOfChannels ? Math.SQRT1_2 : 1); for (let j = 0; j < n; j++) y[j] = at4(x, from + j * s) * g * (n - j < fade ? (n - j) / fade : 1); Y.push(y); yield; } cut.push({ i, y: Y, r, at: v.lead }); }
    Object.assign(a, { P, N, T, g: g0, k, v: [], last: -1, seq: [] }); let sum = 0; const loop = step * N, len = loop + Math.round(T * fs), kinds = N < 8 ? 4 : 3;
    for (let z = 0; z < kinds; z++) {
      const b = new AudioBuffer({ length: len, numberOfChannels: C, sampleRate: fs }), Y = channels(b), seq = []; let prev = -1; for (let s = 0; s < N; s++) {
        let u; do u = cut[Math.floor(this.rnd() * cut.length)]; while (e.v.length > 1 && (u.i === prev || e.v.length > 2 && s === N - 1 && u.i === seq[0]?.i)); prev = u.i; const g = 10 ** ((this.rnd() - .5) * .1), o = s * step; seq.push({ i: u.i, r: u.r, g }); // the row also repeats without the same take twice
        for (let c = 0; c < C; c++) { const x = u.y[c], y = Y[c], n = x.length, w = Math.min(n, len - o); for (let j = 0; j < w; j++) y[o + j] += x[j] * g; for (let j = Math.max(0, loop - o); j < n && o + j - loop < o; j++) y[o + j - loop] += x[j] * g; } yield;
      } a.v.push(b); a.seq.push(seq); sum += bytes(b);
    } a.bytes = sum; this.bytes += sum; a.ok = true;
  }

  // --- voices, echoes ----------------------------------------------------------------------------------------------------
  // Voices: only while there is room, the ones used last stay. name = side/key_n. voice.json lists packed lines like sfx.json: { sounds: { 'west/inf_move': { file, takes: [[start, length], ...] } } }; several keys may share a file, which is then decoded once and cut into all of its lines.
  words() { return this.vtab ||= fetch(this.base + 'voice.json').then(r => r.ok ? r.json() : null).then(t => { const T = t?.sounds || t || {}, F = {}; for (const k in T) (F[T[k].file] ||= []).push(k); this.vfile = F; this.vlist = t ? T : null; return T; }).catch(() => ({})); }
  // Is there a recording of this line (west/inf_move_3), or of any line of this key (west/inf_move)? The table gives a line that is not recorded yet the take [0, 0]. Without a table nobody knows, so the answer is yes
  said(name) { if (!this.vlist) return true; const i = name.lastIndexOf('_'), P = this.vlist[name.slice(0, i)]; return P?.takes?.[name.slice(i + 1) - 1]?.[1] > 0; }
  spoken(key) { return !this.vlist || !!this.vlist[key]?.takes?.some(t => t[1] > 0); }
  line(name) {
    let e = this.lines.get(name); if (e) { e.use = this.now; return e.p; } e = { use: this.now, bytes: 0 }; this.lines.set(name, e);
    return e.p = this.words().then(T => { const [, key, n] = name.match(/^(.*)_(\d+)$/) || [], P = T[key]; if (P) { if (!(P.takes[n - 1]?.[1] > 0)) { e.gone = 1; return null; } return this.group(P.file, T).then(() => e.ok ? e : null, () => { e.gone = 1; this.miss(P.file); return null; }); }
      if (this.vlist || this.mute > 3) { e.gone = 1; if (this.vlist) this.miss('voice ' + key, true); return null; } // not recorded (yet): the text is shown, nothing is fetched, no complaint. Without a table, stop asking when the first lines are not there
      return this.job(async () => { const r = this.keepLine(e, await this.decode(await this.bytesOf('voice/' + name + '.mp3'), 24000)); this.mute = -1e9; return r; }, 1).catch(() => { e.gone = 1; this.mute = (this.mute || 0) + 1; this.miss(this.mute > 3 ? 'all voices' : 'voice/' + name); return null; }); });
  }
  keepLine(e, b) { const m = measure(channels(b), b.sampleRate); if (e.ok) return e; e.bytes = bytes(b); this.lineBytes += e.bytes; e.b = b; e.k = m.k; e.lead = m.lead; e.g = 10 ** (-Math.max(m.lufs, -50) / 20); e.dur = b.duration; e.ok = true; e.use = this.now; this.trimLines(e); return e; }
  group(file, T) { const G = this.groups ||= new Map(); let p = G.get(file); if (p) return p; p = this.job(async () => { const f = file.replace(/^\/?assets\/audio\//, ''), b = await this.decode(await this.bytesOf(f.includes('/') ? f : 'voice/' + f), 24000), fs = b.sampleRate; for (const key of this.vfile[file]) for (const [i, [at, len]] of T[key].takes.entries()) { if (!(len > 0)) continue; const name = key + '_' + (i + 1); let e = this.lines.get(name); if (e?.ok) continue; if (!e) { e = { use: this.now, bytes: 0 }; e.p = Promise.resolve(e); this.lines.set(name, e); } const a = Math.max(0, Math.floor((at - .01) * fs)), n = Math.min(b.length - a, Math.ceil((len + .07) * fs)), c = new AudioBuffer({ length: Math.max(1, n), numberOfChannels: b.numberOfChannels, sampleRate: fs }); for (let k = 0; k < b.numberOfChannels; k++) c.copyToChannel(b.getChannelData(k).subarray(a, a + n), k); this.keepLine(e, c); if (this.soft) await idle(); } }, 1).finally(() => G.delete(file)); G.set(file, p); return p; }
  ready(name) { const e = this.lines.get(name); return e?.ok ? e : null; }
  trimLines(but) { if (this.lineBytes < this.keepLines) return; const L = [...this.lines].filter(([, e]) => e.ok && e !== but && e.use < this.now - 1).sort((a, b) => a[1].use - b[1].use); for (const [k, e] of L) { if (this.lineBytes < this.keepLines * .8) break; this.lineBytes -= e.bytes; this.lines.delete(k); } }
  async echoes(put) { let T; try { T = await (await fetch(this.base + 'echo/echo.json')).json(); } catch { this.miss('echo'); return; } for (const k in T) try { put(k, await this.decode(await this.bytesOf('echo/' + k + '.mp3'), this.ctx?.sampleRate || this.fs), T[k].g); if (this.soft) await idle(); } catch { this.miss('echo/' + k); } }
  // Called every few seconds: over the limit, what was not used for the longest time goes; it comes back when needed
  trim() {
    if (this.bytes < this.keep) return; const L = [...[...this.m.values()].filter(e => e.full && !e.pin), ...[...this.bursts].map(([key, a]) => Object.assign(a, { key }))].filter(e => this.now - e.use > 40).sort((a, b) => a.use - b.use);
    for (const e of L) { if (this.bytes < this.keep * .9) break; this.bytes -= e.bytes; if (e.key) this.bursts.delete(e.key); else { this.files -= e.v.length; this.m.delete(e.id); } }
  }
}
// The same recording without the silence at its end (saves memory and frees its strip earlier), faded over the last 20 ms
function shorten(b, sec) { const n = Math.min(b.length, Math.round(sec * b.sampleRate)), f = Math.min(n, Math.round(.02 * b.sampleRate)), o = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate }); for (let c = 0; c < b.numberOfChannels; c++) { o.copyToChannel(b.getChannelData(c).subarray(0, n), c); const y = o.getChannelData(c); for (let i = 0; i < f; i++) y[n - f + i] *= 1 - (i + 1) / f; } return o; }

// Loop points of an endless recording: from a point 0.1 s after the start to the point near the end where the wave looks the same (best match of a 12 ms piece within the last 0.35 s; the files are made so that such a point exists).
// mp3 leaves a little different noise at both points, so the last 6 ms before the jump are blended into the 6 ms before the landing point. After that the jump cannot click.
// hint = the points the maker of the file meant; they are only the place where the search begins, a decoder may have shifted everything by up to 50 ms.
export function seam(b, hint) {
  const X = channels(b), fs = b.sampleRate, n = b.length, w = Math.round(.012 * fs), a = Math.round((hint?.loopStart || .1) * fs); if (n < fs) return { a: 0, z: b.duration };
  let ea = 1e-9; for (const x of X) for (let i = 0; i < w; i++) ea += x[a + i] * x[a + i]; let best = -2, at = n - w; const lo = hint ? Math.round((hint.loopEnd - .02) * fs) : Math.max(a + Math.round(n * .7), n - Math.round(.35 * fs)), hi = hint ? Math.min(n - w, Math.round((hint.loopEnd + .02) * fs)) : n - w, score = (p, st) => { let c = 0, e = 1e-9; for (const x of X) for (let i = 0; i < w; i += st) { const v = x[p + i]; c += v * x[a + i]; e += v * v; } return c / Math.sqrt(e * ea / st); };
  for (let p = lo; p < hi; p += 2) { const s = score(p, 3); if (s > best) { best = s; at = p; } } let q = at; best = -2; for (let p = Math.max(lo, at - 3); p <= Math.min(n - w - 1, at + 3); p++) { const s = score(p, 1); if (s > best) { best = s; q = p; } }
  const m = Math.round(.006 * fs); for (const y of X) for (let i = 0; i < m; i++) { const k = (i + 1) / m; y[q - m + i] += (y[a - m + i] - y[q - m + i]) * k; } return { a: a / fs, z: q / fs, fit: best };
}
