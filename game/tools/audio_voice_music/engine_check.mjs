// Runs the voice table through the engine's own code (src/audio/bank.js) without a browser: every line of every side is asked for, as voices.js does it.
//   node tools/audio_voice_music/engine_check.mjs [side]
import { readFile } from 'node:fs/promises'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), only = process.argv[2], asked = [], warned = []; console.warn = (...a) => warned.push(a.join(' '));
class Buf { constructor({ length, numberOfChannels = 1, sampleRate }) { this.length = length; this.numberOfChannels = numberOfChannels; this.sampleRate = sampleRate; this.duration = length / sampleRate; this.d = Array.from({ length: numberOfChannels }, () => new Float32Array(length)); } getChannelData(c) { return this.d[c]; } copyToChannel(x, c) { this.d[c].set(x); } }
globalThis.AudioBuffer = Buf;
globalThis.fetch = async u => { const f = String(u).replace(/^.*assets\/audio\//, ROOT + 'assets/audio/'); asked.push(f); try { const b = await readFile(f); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => Uint8Array.from(b).buffer }; } catch { return { ok: false, status: 404, json: async () => null, arrayBuffer: async () => { throw new Error('404'); } }; } };
globalThis.OfflineAudioContext = class { constructor(c, n, rate) { this.rate = rate; } decodeAudioData(a) { const x = execFileSync('ffmpeg', ['-v', 'error', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', String(this.rate), '-'], { input: Buffer.from(a), maxBuffer: 1 << 28 }), y = new Float32Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)), b = new Buf({ length: y.length, sampleRate: this.rate }); b.d[0] = y; return Promise.resolve(b); } };
const { Bank } = await import(ROOT + 'src/audio/bank.js'), { LINES } = await import(ROOT + 'src/audio/lines.js'), T = JSON.parse(await readFile(ROOT + 'assets/audio/voice.json')).sounds;
for (const side in LINES) {
  if (only && only !== side) continue; const bank = new Bank(null, 'assets/audio/'); bank.keepLines = 1e12; let heard = 0, empty = 0, none = 0; const odd = [];
  for (const key in LINES[side]) for (let n = 1; n <= LINES[side][key].length; n++) {
    const e = await bank.line(`${side}/${key}_${n}`), t = T[`${side}/${key}`]?.takes[n - 1]; if (!e) { none++; if (t?.[1]) odd.push(`${key}_${n} is in the table but does not play`); continue; }
    if (![e.g, e.lead || 0, e.dur].every(Number.isFinite)) odd.push(`${key}_${n} ${e.g} ${e.lead} ${e.dur}`); let pk = 0; for (const v of e.b.d[0]) pk = Math.max(pk, Math.abs(v)); if (pk > .02) heard++; else { empty++; if (t?.[1]) odd.push(`${key}_${n} is silent`); }
  } console.log(`${side}: ${heard} lines play, ${empty} placeholders are silent, ${none} not in the table; decoded ${(bank.lineBytes / 1e6).toFixed(0)} MB${odd.length ? '\n  ODD ' + odd.join('\n  ') : ''}`);
}
const lost = asked.filter(f => !/voice\.json$/.test(f)).filter((f, i, a) => a.indexOf(f) === i), bad = []; for (const f of lost) await readFile(f).catch(() => bad.push(f)); console.log(`${lost.length} voice files asked for, ${bad.length} of them missing`, bad.join(' ')); await new Promise(r => setTimeout(r, 1500)); if (warned.length) console.log('console:', warned.join('\n').slice(0, 900));
