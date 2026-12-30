// An AudioContext for node: it keeps the time and ends its sources, but nothing is heard. With it the whole engine runs behind the real simulation without a browser (tools/test/audio.test.mjs, group dry).
//   const M = mute({ root, late })      stands in for AudioContext, AudioBuffer, fetch (files below root) and decoding (noise with the right takes, `late` ms after it was asked for); M.end() takes it all away again
//   M.ctx.at(seconds)                   moves the clock and ends what is over      M.started = [time, name of the recording or '' for a row of shots, endless]
// Every time or value that is not a number throws, as in a browser.
import fs from 'node:fs';
import path from 'node:path';
const PARAMS = ['gain', 'pan', 'frequency', 'Q', 'detune', 'delayTime', 'threshold', 'knee', 'ratio', 'attack', 'release', 'playbackRate', 'offset'], RAMPS = ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime'], KINDS = ['Gain', 'BiquadFilter', 'StereoPanner', 'Convolver', 'DynamicsCompressor', 'WaveShaper', 'ChannelSplitter', 'ChannelMerger', 'Delay', 'ConstantSource', 'BufferSource', 'Analyser'];
const num = (v, what) => { if (!Number.isFinite(v)) throw new TypeError(`${what} is ${v}`); return v; };

class Buffer_ {
  constructor(o) { this.length = Math.max(1, num(o.length, 'length') | 0); this.numberOfChannels = o.numberOfChannels || 1; this.sampleRate = num(o.sampleRate, 'rate'); this.duration = this.length / this.sampleRate; this.data = Array.from({ length: this.numberOfChannels }, () => new Float32Array(this.length)); }
  getChannelData(c) { return this.data[c]; } copyToChannel(x, c, at = 0) { this.data[c].set(x, at); }
}
class Param { #v = 1; get value() { return this.#v; } set value(v) { this.#v = num(v, 'value'); } cancelScheduledValues() { return this; } cancelAndHoldAtTime() { return this; } setValueCurveAtTime() { return this; } }
for (const k of RAMPS) Param.prototype[k] = function (v, t) { num(t, k + ' time'); this.value = v; return this; };

export function mute({ root, late = 0 }) {
  const G = globalThis, names = ['AudioContext', 'AudioBuffer', 'fetch', 'window', 'addEventListener', 'removeEventListener', 'document'], old = names.map(k => [k, Object.getOwnPropertyDescriptor(G, k)]), live = new Set(), started = [], set = (k, v) => Object.defineProperty(G, k, { value: v, configurable: true, writable: true });
  class Node_ {
    constructor(c) { this.c = c; for (const p of PARAMS) this[p] = new Param(); } connect(n) { return n; } disconnect() {} getFloatTimeDomainData(x) { x.fill(.05); }
    start(t = 0, at = 0) { this.end = this.loop ? 1e12 : Math.max(this.c.currentTime, num(t, 'start')) + (this.buffer ? (this.buffer.duration - num(at, 'offset')) / this.playbackRate.value : 0); live.add(this); started.push([Math.max(this.c.currentTime, t), this.buffer?.id || '', !!this.loop]); } stop(t = 0) { this.end = Math.min(this.end ?? 1e12, Math.max(this.c.currentTime, num(t, 'stop'))); }
  }
  class Context { constructor() { Object.assign(this, { currentTime: 0, sampleRate: 48000, state: 'running', baseLatency: .01, destination: new Node_(this) }); } async resume() {} async suspend() {} close() {} addEventListener() {} createBuffer(c, n, r) { return new Buffer_({ length: n, numberOfChannels: c, sampleRate: r }); } at(t) { this.currentTime = t; for (const n of live) if (n.end <= t) { live.delete(n); n.onended?.(); } } }
  for (const k of KINDS) Context.prototype['create' + k] = function () { return new Node_(this); };
  const T = JSON.parse(fs.readFileSync(path.join(root, 'assets/audio/sfx.json'), 'utf8')).sounds, asked = [];
  // Stand-in for a file: every take is a click that dies away, loops and voices are soft noise
  const decode = async (d, rate) => { if (late) await new Promise(r => setTimeout(r, late)); const id = path.basename(d.file, '.mp3'), P = T[id], n = P ? Math.max(...P.takes.map(t => t[0] + t[1])) + .1 : 6, b = new Buffer_({ length: Math.min(n, 40) * rate, numberOfChannels: 2, sampleRate: rate }); for (const y of b.data) if (!P || P.loop) for (let i = 0; i < y.length; i++) y[i] = (Math.random() - .5) * .2; else for (const [a, l] of P.takes) for (let k = Math.round(a * rate), i = k, e = Math.min(y.length, k + Math.round(l * rate)); i < e; i++) y[i] = Math.exp((k - i) / rate * 8) * (Math.random() * 2 - 1); b.id = id; return b; };
  set('AudioContext', Context); set('AudioBuffer', Buffer_); set('window', G); set('addEventListener', () => {}); set('removeEventListener', () => {}); set('document', { hidden: false, addEventListener() {}, removeEventListener() {} });
  set('fetch', async f => { asked.push(f); const p = path.join(root, f); return fs.existsSync(p) ? { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')), arrayBuffer: async () => ({ file: p }) } : { ok: false, status: 404 }; });
  return { ctx: new Context(), started, asked, decode, end() { for (const [k, d] of old) if (d) Object.defineProperty(G, k, d); else delete G[k]; } };
}
