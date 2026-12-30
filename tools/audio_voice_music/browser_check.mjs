// Listens to the finished files the way the game does, in a real browser.
//   node tools/audio_voice_music/browser_check.mjs voices     every packed line: where it really starts and ends after decodeAudioData, and how quiet both cuts are
//   node tools/audio_voice_music/browser_check.mjs loops      the join of every looping piece in <audio loop>
import { startServer } from '../lib/server.mjs';
import { openPage } from '../lib/browser.mjs';
const what = process.argv[2] || 'voices', only = process.argv[3], { srv, url } = await startServer(0);
const { browser, page } = await openPage(url + '/tools/audio_voice_music/blank.html', { width: 200, height: 100 });

if (what === 'voices') {
  const r = await page.evaluate(async only => {
    const T = await (await fetch('/assets/audio/voice.json')).json(), F = {}, out = []; for (const k in T.sounds) (F[T.sounds[k].file] ||= []).push(k);
    for (const f in F) {
      if (only && !f.includes(only)) continue; const b = await new OfflineAudioContext(1, 1, T.rate).decodeAudioData(await (await fetch('/assets/audio/' + f)).arrayBuffer()), x = b.getChannelData(0), fs = b.sampleRate, o = { f, dur: b.duration, ch: b.numberOfChannels, n: 0, lead: [], tail: [], cut: [] };
      for (const k of F[f]) for (const [i, [at, len]] of T.sounds[k].takes.entries()) {
        const a = Math.max(0, Math.floor((at - .01) * fs)), y = x.subarray(a, a + Math.ceil((len + .07) * fs)); let pk = 0, w = Math.round(.004 * fs), i0 = 0, i1 = y.length - 1; for (const v of y) pk = Math.max(pk, Math.abs(v)); const th = pk * .0025; // 52 dB under the peak
        while (Math.abs(y[i0]) < th) i0++; while (Math.abs(y[i1]) < th) i1--; const top = (p, q) => { let m = 0; for (let j = p; j < q; j++) m = Math.max(m, Math.abs(y[j])); return 20 * Math.log10(m / pk + 1e-6); };
        o.n++; o.lead.push(i0 / fs * 1000); o.tail.push((y.length - 1 - i1) / fs * 1000); o.cut.push([Math.max(top(0, w), top(y.length - w, y.length)), k + '_' + (i + 1)]);
      } out.push({ f, dur: +o.dur.toFixed(2), ch: o.ch, n: o.n, leadMs: [Math.min(...o.lead), Math.max(...o.lead)].map(Math.round), tailMs: [Math.min(...o.tail), Math.max(...o.tail)].map(Math.round), loudestCut: o.cut.sort((a, b) => b[0] - a[0])[0].map(v => typeof v === 'number' ? +v.toFixed(1) : v) });
    } return out;
  }, only); for (const o of r) console.log(JSON.stringify(o));
} else {
  const r = await page.evaluate(async only => {
    const M = await (await fetch('/assets/audio/music/manifest.json')).json(), out = [];
    for (const m of M.filter(m => m.loop && (!only || new RegExp(only).test(m.id)))) {
      const c = new AudioContext({ sampleRate: 48000 }), el = new Audio('/assets/audio/music/' + m.file); el.loop = true; el.preload = 'auto'; await new Promise((ok, no) => { el.oncanplaythrough = ok; el.onerror = no; });
      const s = c.createMediaElementSource(el), p = c.createScriptProcessor(4096, 2, 2), rec = []; p.onaudioprocess = e => rec.push(e.inputBuffer.getChannelData(0).slice()); s.connect(p); p.connect(c.destination); await c.resume();
      el.currentTime = el.duration - 2; await new Promise(ok => { el.onseeked = ok; }); await el.play(); await new Promise(ok => setTimeout(ok, 4500)); el.pause(); await c.close();
      const n = rec.reduce((a, b) => a + b.length, 0), x = new Float32Array(n); let q = 0; for (const b of rec) { x.set(b, q); q += b.length; } out.push({ id: m.id, dur: el.duration, x: Array.from(x, v => Math.round(v * 1e4)) });
    } return out;
  }, only);
  for (const o of r) {
    const x = o.x.map(v => v / 1e4), h = 240, E = []; for (let i = 0; i + h <= x.length; i += h) { let e = 0; for (let j = 0; j < h; j++) e += x[i + j] ** 2; E.push(10 * Math.log10(e / h + 1e-10)); }
    const a = E.findIndex(v => v > -70) + 40, z = E.length - 40, mid = [...E.slice(a, z)].sort((p, q) => p - q), med = mid[mid.length >> 1]; let gap = 0, run = 0, at = 0; for (let i = a; i < z; i++) { run = E[i] < -85 ? run + 1 : 0; if (run > gap) { gap = run; at = i; } }
    let j = 0, jt = 0; for (let i = a * h; i < z * h; i++) { const d = Math.abs(x[i + 1] - x[i]); if (d > j) { j = d; jt = i; } } const D = []; for (let i = a * h; i < z * h; i += 7) D.push(Math.abs(x[i + 1] - x[i])); D.sort((p, q) => p - q);
    console.log(JSON.stringify({ id: o.id, dur: o.dur, level: +med.toFixed(1), lowest5ms: +mid[0].toFixed(1), silentMs: gap * 5, atSec: +(at * h / 48000).toFixed(2), biggestStep: +j.toFixed(4), usualStep: +D[Math.floor(D.length * .999)].toFixed(4) }), '\n   ', E.slice(Math.max(a, at - 14), at + 12).map(v => v.toFixed(0)).join(' '));
  }
}
await browser.close(); srv.close();
