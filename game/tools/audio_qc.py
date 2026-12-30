#!/usr/bin/env python3
"""Checks every sound effect against the quality rules of the project (docs/design/audio-bible.md): real stereo, full bandwidth, no clipping, no late starts, no cut tails, no gliding "pew" tones, enough different takes, seamless loops.

    python3 -I tools/audio_qc.py                    all sounds of assets/audio/sfx.json: one line per sound, then PASS or FAIL per rule
    python3 -I tools/audio_qc.py 'rifle|expl' -v    only these ids, one line per take
    python3 -I tools/audio_qc.py --json out.json    all measurements as JSON
Needs Python 3, numpy and ffmpeg (to decode MP3). Exit status 1 when a rule fails."""
import sys, os, re, json, subprocess, argparse
import numpy as np

ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/..')
lin = lambda d: 10.0 ** (d / 20.0)
db = lambda v: 20 * np.log10(np.maximum(np.abs(v), 1e-12))

# ---- what kind of sound is it ----------------------------------------------------------------------------------------
NEAR = r'^(rifle|carbine|mg_|hmg|marksman|sniper|pistol|autocannon|heli_gun|gatling|tank_cannon|howitzer|mortar|rpg|atgm|manpads|rocket_salvo|smoke_launcher|expl_(?!far|nuke))'       # shots and blasts close by: treble up to 14 kHz
HEAVY = r'^(autocannon|heli_gun|gatling|tank_cannon|howitzer|mortar_fire|rocket_salvo|scud|expl_|nuke_shock|far_cannon|collapse_(big|tower|floor)|hmg)'                                  # weight below 140 Hz
DARK = r'^(expl_far|far_|expl_nuke|nuke_shock|collapse_|napalm|engine_|tracks|heli_|jet_|hydraulics|turret|amb_|sandstorm|nuke_siren|oneway|scud|expl_(thermo|scud|bomb)|parachute|body_fall|crate|dig|step_|march_)'      # the air has taken the treble, or the thing has none
SWELL = r'^(jet_flyby|shell_incoming|parachute|rope_throw|grenade_throw|napalm|nuke_siren|sting_|expl_far|far_|expl_thermo|truck_brake|bandage|pain|death|wounded|scud|smoke_pop|flare_pop|ui_pause|ui_resume|ui_radio|ui_sell|ui_tab|supply_in|flag_|ticket_|tree_fall|collapse_|debris|dig|reload|bolt|hatch|build_complete|expl_nuke|nuke_shock|glass|wood_break|tracer|step_|body_fall)'          # builds up: may take longer to its loudest moment, but must begin at once
TONAL = r'^(sting_|nuke_siren|pain|death|wounded|flag_taken|ui_alert)'                                                                                                                  # voices, music, the siren: have a pitch by nature
CLOSE = r'^(ui_|wood_|glass_|step_|bandage|reload|bolt|rope|dig|build_|pain|death|wounded|body_fall|crate|hatch|parachute|grenade_throw|flag_|ticket|supply|bullet_|tracer|expl_nuke|napalm|far_|scud|howitzer|autocannon|collapse|debris|tree|wall)'          # small or very large and distant sources: the picture may be narrow
SMALL = r'^(rifle_|carbine|mg_shot|hmg_shot|marksman|sniper|pistol)'                                                                                                                      # small arms close by: hard attack, chest, open ground behind
MIN = {'rifle_west': 6, 'rifle_east': 6, 'rifle_rebel': 6, 'carbine': 6, 'mg_shot': 6, 'hmg_shot': 6, 'marksman': 6, 'sniper': 6, 'pistol': 6, 'autocannon25': 5, 'autocannon35': 5, 'heli_gun30': 5, 'tank_cannon': 5, 'howitzer_fire': 5, 'mortar_fire': 5, 'gatling_brrt': 3,
       'bullet_dirt': 5, 'bullet_wall': 5, 'bullet_metal': 5, 'bullet_wood': 5, 'bullet_snap': 5, 'ricochet': 5, 'step_grass': 6, 'step_hard': 6, 'pain': 8, 'death': 8, 'wounded_cry': 6, 'expl_grenade': 4, 'expl_mortar': 4, 'expl_rocket': 4, 'expl_tank_he': 4, 'expl_howitzer': 4, 'expl_airburst': 4, 'expl_mine': 4, 'expl_drone': 4, 'expl_vehicle': 4, 'expl_bomb': 4, 'expl_far': 4}

# ---- reading ---------------------------------------------------------------------------------------------------------
BR = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
def header(path):
    """(channels, sample rate, kbit/s) from the first MP3 frame"""
    b = open(path, 'rb').read(200000); i = 0
    while i < len(b) - 4:
        if b[i] == 0xFF and b[i + 1] & 0xE0 == 0xE0 and (b[i + 1] >> 1) & 3 == 1 and b[i + 2] >> 4 not in (0, 15) and (b[i + 2] >> 2) & 3 != 3:
            v1 = (b[i + 1] >> 3) & 3 == 3; r = [44100, 48000, 32000][(b[i + 2] >> 2) & 3] // (1 if v1 else 2 if (b[i + 1] >> 3) & 3 == 2 else 4); return 1 if b[i + 3] >> 6 == 3 else 2, r, BR[b[i + 2] >> 4] if v1 else BR[b[i + 2] >> 4] // 2
        i += 1
    return 0, 0, 0
def decode(path, rate): r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(rate), '-'], capture_output=True); return np.frombuffer(r.stdout, '<f4').astype(np.float64).reshape(-1, 2)

# ---- measuring -------------------------------------------------------------------------------------------------------
def fast(n):
    """next length that the FFT likes (only the factors 2, 3 and 5): other lengths need several times the memory and time"""
    b = 1 << int(np.ceil(np.log2(max(n, 2)))); k = 1
    for f in (1, 3, 5, 9, 15, 25, 27, 45, 75): q = f * (1 << max(0, int(np.ceil(np.log2(n / f))))); b = q if n <= q < b else b
    return b
def kweight(x, fs):
    """K-weighting (ITU-R BS.1770) in the frequency domain"""
    n = fast(len(x) + fs // 5); z = np.exp(-2j * np.pi * np.fft.rfftfreq(n)); H = 1
    f0, G, Q = 1681.974450955533, 3.999843853973347, .7071752369554196; K = np.tan(np.pi * f0 / fs); V = 10 ** (G / 20); B = V ** .4996667741545416; a0 = 1 + K / Q + K * K
    H = ((V + B * K / Q + K * K) + 2 * (K * K - V) * z + (V - B * K / Q + K * K) * z * z) / (a0 + 2 * (K * K - 1) * z + (1 - K / Q + K * K) * z * z)
    f0, Q = 38.13547087602444, .5003270373238773; K = np.tan(np.pi * f0 / fs); H = H * (1 - 2 * z + z * z) * (1) / ((1 + K / Q + K * K) + 2 * (K * K - 1) * z + (1 - K / Q + K * K) * z * z) * (1 + K / Q + K * K) / 1.0
    return np.fft.irfft(np.fft.rfft(x, n, axis=0) * H[:, None], n, axis=0)
def loudness(x, fs, average=False):
    p = (kweight(x, fs) ** 2).sum(1); w = int(.4 * fs); p = np.pad(p, (0, max(0, w - len(p)))); c = np.concatenate([[0], np.cumsum(p)]); b = (c[w:] - c[:-w])[::fs // 20] / w; return float(-.691 + 10 * np.log10((b.mean() if average else b.max()) + 1e-12))
def truepeak(x):
    """highest value between the samples (four times oversampled), looked for only where the samples come near their peak"""
    B = 32768; V = 1024; pk = np.abs(x).max(); o = float(pk)
    for c in range(2):
        for i in range(0, len(x), B):
            if np.abs(x[i:i + B, c]).max() < pk * .6: continue
            b = x[max(0, i - V):i + B + V, c]; b = np.pad(b, (0, B + 2 * V - len(b))); n = fast(len(b)); X = np.fft.rfft(b, n); Y = np.zeros(2 * n + 1, complex); Y[:len(X)] = X; y = np.abs(np.fft.irfft(Y, 4 * n)) * 4; k = min(i, V) * 4; o = max(o, float(y[k:k + 4 * min(B, len(x) - i)].max()))
    return o
def spectrum(m, fs, w=4096):
    m = np.pad(m, (0, max(0, w - len(m)))); W = np.hanning(w); S = np.zeros(w // 2 + 1)
    for i in range(0, max(1, len(m) - w + 1), w // 2): S += np.abs(np.fft.rfft(m[i:i + w] * W)) ** 2
    return np.fft.rfftfreq(w, 1 / fs), S + 1e-20
def tone(m, on, fs):
    """one dominating partial: share of the frames of the first 0.35 s in which a single line holds more than 55 % of the energy, and how far (octaves) such a line glides steadily in one direction"""
    h = 1024; T = []; P = []; E = []
    for i in range(on, min(on + int(.35 * fs), len(m) - h), 256): s = np.abs(np.fft.rfft(m[i:i + h] * np.hanning(h))) ** 2; s[:4] = 0; j = int(s.argmax()); T.append(j * fs / h); E.append(float(s.sum())); P.append(float(s[max(0, j - 2):j + 3].sum() / (s.sum() + 1e-20)))
    T, P, E = np.array(T), np.array(P), np.array(E)
    if len(T) < 7: return 0.0, 0.0
    good = (T > 350) & (P > .55); g = 0.0; k = 0; P = np.where(E > E.max() * 10 ** -3.5, P, 0)                # longest run of a strong line (above 38 %) that moves by less than a third per frame
    while k < len(T):
        e = k
        while e + 1 < len(T) and P[e + 1] > .38 and P[k] > .38 and T[k] > 350 and abs(np.log2(T[e + 1] / T[e])) < .35: e += 1
        if e - k >= 7: q = np.log2(T[k:e + 1]); d = np.diff(q); up = d[d > 0].sum(); dn = -d[d < 0].sum(); g = max(g, abs(q[-1] - q[0]) if abs(up - dn) > .7 * (up + dn) and T[k:e + 1].max() > 700 else 0.0)     # (below 700 Hz it is only noise that gets darker)
        k = e + 1
    return float(good.mean()), float(g)
def flatness(m, on, fs):
    """spectral flatness of the first 150 ms, 200 Hz to 12 kHz, after taking the slope of the spectrum out: 0 dB = noise, below -14 dB = clear tones"""
    s = m[on:on + int(.15 * fs)]; n = 8192; S = np.abs(np.fft.rfft(np.pad(s * np.hanning(2 * len(s))[len(s):], (0, max(0, n - len(s))))[:n])) ** 2 + 1e-18; f = np.fft.rfftfreq(n, 1 / fs); e = np.geomspace(200, 12000, 19); o = []
    for a, b in zip(e[:-1], e[1:]): q = S[(f >= a) & (f < b)]; o.append((10 * np.log10(np.exp(np.log(q).mean()) / q.mean()) + 2.5, q.sum()))
    w = np.sqrt([v for _, v in o]); return float(np.average([v for v, _ in o], weights=w))
def whistles(x, fs):
    """highest steady line above 700 Hz in the average spectrum of a loop, in dB above its surroundings"""
    m = x.mean(1); N = 16384
    if len(m) < N: return 0.0, 0.0
    W = np.hanning(N); D = 10 * np.log10(np.mean([np.abs(np.fft.rfft(m[i:i + N] * W)) ** 2 for i in range(0, len(m) - N + 1, N // 2)], 0) + 1e-15); q = np.fft.rfftfreq(N, 1 / fs); b = (0.0, 0.0)
    for i in range(int(700 * N / fs), int(15000 * N / fs)):
        if D[i] == D[max(0, i - 12):i + 13].max(): v = D[i] - np.median(D[int(i / 1.12):int(i * 1.12)]); b = max(b, (float(v), float(q[i])))
    return b
def measure(x, fs, loop=None, walk=False):
    m = x.mean(1); n = len(x); pk = float(np.abs(x).max()) + 1e-12; a = np.abs(x).max(1); on = int(np.argmax(np.abs(m) > .12 * np.abs(m).max())); F, S = spectrum(m[:6 * fs], fs); D = 10 * np.log10(S / S.max()); r = {}
    r['dur'] = round(n / fs, 3); r['tp'] = round(float(db(truepeak(x))), 2); r['lufs'] = round(loudness(x, fs, bool(loop)), 1); r['centroid'] = int((F * S).sum() / S.sum()); r['bw40'] = int(F[np.where(D > -40)[0].max()]); r['bw55'] = int(F[np.where(D > -55)[0].max()]); r['low'] = round(float(S[F < 140].sum() / S.sum()), 3)
    F2, S2 = spectrum(m[max(0, on - 240):on + int(.08 * fs)], fs, 2048); D2 = 10 * np.log10(S2 / S2.max()); r['bwhit'] = int(F2[np.where(D2 > -55)[0].max()])
    t0 = on + int(.12 * fs); t0 = t0 if n - t0 > .06 * fs else on + int(.03 * fs); t = x[t0:t0 + fs] if not loop else x; ok = len(t) > 480 and t[:, 0].std() > 1e-6 and t[:, 1].std() > 1e-6; r['corr'] = round(float(np.corrcoef(t[:, 0], t[:, 1])[0, 1]), 2) if ok else 1.0
    s = x[:, 0] - x[:, 1]; r['side'] = round(float(db(np.sqrt((s ** 2).mean()) / (np.sqrt(((x[:, 0] + x[:, 1]) ** 2).mean()) + 1e-12))), 1); c = np.corrcoef(x[:, 0], x[:, 1])[0, 1]; r['fold'] = round(float(10 * np.log10((1 + c) / 2 + 1e-9)), 1)      # level lost when both channels are added
    r['att'] = round(on / fs * 1000, 1); r['begin'] = round(int(np.argmax(a > .008 * pk)) / fs * 1000, 1); r['first'] = round(float(a[:2].max() / pk), 4); r['end'] = round(float(a[-int(.005 * fs):].max()), 4); r['endrel'] = round(float(db(a[-int(.005 * fs):].max() / pk)), 1); r['dc'] = round(float(np.abs(x.mean(0)).max()), 5)
    r['rise'] = round((int(np.argmax(a > .89 * pk)) - int(np.argmax(a > .1 * pk))) / fs * 1000, 2); r['chest'] = round(float(S[F < 200].sum() / S.sum()), 3); h = fs // 100; e = np.sqrt((x[:len(x) // h * h].reshape(-1, h, 2) ** 2).mean((1, 2))); e = db(np.convolve(e, [.5, .5], 'same')); r['tail'] = round(max(0.0, (np.where(e > db(pk) - 60)[0].max() + 1) * h / fs - on / fs), 2)
    r['noise'] = round(float(np.percentile(e, 5)), 1); y = m if loop else m[int(on + .55 * (n - on)):int(on + .9 * (n - on))]; nf = fast(max(len(y), 2)); X = np.abs(np.fft.rfft(y * np.hanning(len(y)), nf)) ** 2 if len(y) > 200 else np.zeros(2); q = np.fft.rfftfreq(nf, 1 / fs)[:len(X)]; r['hiss'] = round(float(10 * np.log10(X[(q > 4000) & (q < 12000)].sum() / (max(len(y), 1) * nf) * 5.33 + 1e-14) - db(pk)), 1)
    r['pew'], r['glide'] = (round(v, 2) for v in tone(m, on, fs)); r['flat'] = round(flatness(m, on, fs), 1)
    if loop:
        i, j = (int(round(v * fs)) for v in loop); y = m[i:j]; w = int(.03 * fs); z = np.concatenate([y[-4 * w:], y[:4 * w]]); d = np.abs(np.diff(z, 2)); h = len(d) // 2; k = int((.55 if walk else .12) * fs); lv = lambda v: 10 * np.log10((v ** 2).mean() + 1e-12)
        r['click'] = round(float(d[h - 60:h + 60].max() / (np.percentile(np.abs(np.diff(y, 2)), 99.9) + 1e-9)), 2); r['step'] = round(float(lv(y[:k]) - lv(y[-k:])), 1); r['whistle'], r['whistleHz'] = (round(v, 1) for v in whistles(x, fs))
    return r
def alike(X, fs):
    """largest similarity of two takes (normalised cross-correlation of the first 80 ms, 1 = the same recording twice)"""
    n = int(.08 * fs); V = []
    for x in X: m = x.mean(1); on = int(np.argmax(np.abs(m) > .12 * np.abs(m).max())); s = np.pad(m[max(0, on - 48):][:n], (0, n))[:2 * n]; V.append(np.fft.rfft(s / (np.sqrt((s ** 2).sum()) + 1e-12)))
    return max((float(np.fft.irfft(V[i] * np.conj(V[j])).max()) for i in range(len(V)) for j in range(i)), default=0.0)

# ---- the rules -------------------------------------------------------------------------------------------------------
RULES = ['stereo', 'rate', 'bitrate', 'peak', 'dc', 'start', 'end', 'width', 'mono sum', 'bandwidth', 'weight', 'no pew', 'variety', 'loop', 'length']
def rules(id, e, f, R, like):
    """rule -> list of complaints"""
    k = e.get('kind', ''); L = bool(e.get('loop')); ch, sr, br = f; o = {r: [] for r in RULES}; is_ = lambda p: re.search(p, id) is not None; swell = is_(SWELL) or L
    if ch != 2: o['stereo'].append('one channel')
    if sr < 44100: o['rate'].append(f'{sr} Hz')
    if br < 160: o['bitrate'].append(f'{br} kbit/s')
    if len(R) < MIN.get(id, 1): o['variety'].append(f'{len(R)} takes, {MIN[id]} wanted')
    if like > .985: o['variety'].append(f'two takes are the same recording ({like:.3f})')
    lo, hi = (-.05, .93) if is_(CLOSE) else (.05, .85)
    if L or k == 'ambience': lo, hi = 0, .9
    for i, r in enumerate(R):
        t = f'take {i + 1}: ' if len(R) > 1 else ''; a = lambda rule, s: o[rule].append(t + s)
        if r['side'] < -42: a('stereo', f"both channels equal ({r['side']} dB)")
        if r['tp'] > -.95: a('peak', f"{r['tp']} dBTP")
        if r['dc'] > .003: a('dc', f"{r['dc']}")
        if not L:
            if r['begin'] > 12: a('start', f"{r['begin']} ms of silence")
            if r['att'] > 12 and not swell: a('start', f"hit after {r['att']} ms")
            if r['first'] > .12: a('start', f"starts with a jump ({r['first']})")
            if r['end'] > .012 or r['endrel'] > -38: a('end', f"{r['end']} ({r['endrel']} dB)")
        if not lo <= r['corr'] <= hi: a('width', f"tail correlation {r['corr']}")
        if r['fold'] < -4.5: a('mono sum', f"{r['fold']} dB")
        b = 4000 if is_(DARK) else 9000
        if r['bw55'] < b: a('bandwidth', f"{r['bw55']} Hz")
        if is_(NEAR) and not is_(DARK) and r['bwhit'] < 13000: a('bandwidth', f"hit only up to {r['bwhit']} Hz")
        if is_(HEAVY) and r['low'] < .10: a('weight', f"{100 * r['low']:.0f} % below 140 Hz")
        if not is_(TONAL) and (r['pew'] > .3 or r['glide'] > .5): a('no pew', f"tone {r['pew']}, glide {r['glide']} octaves")
        if not is_(TONAL) and not L and r['flat'] < -13: a('no pew', f"flatness {r['flat']} dB")
        if L:
            if r['click'] > 1.6 or abs(r['step']) > 2.5: a('loop', f"join: click {r['click']}, step {r['step']} dB")
            if r['whistle'] > 12 and not is_(r'siren|hydraulics|turret|amb_(night|forest|field)'): a('loop', f"steady whistle {r['whistleHz']:.0f} Hz +{r['whistle']} dB")
        if is_(SMALL):
            if r['rise'] > 2: a('start', f"attack {r['rise']} ms")
            if r['chest'] < .12: a('weight', f"{100 * r['chest']:.0f} % below 200 Hz")
            if r['tail'] < .8: a('length', f"tail {r['tail']} s")
        if L and r['dur'] < (15 if k == 'ambience' else 3): a('length', f"{r['dur']} s")
        if is_(r'^expl_') and r['dur'] < 1.5: a('length', f"{r['dur']} s")
    return o

def main():
    A = argparse.ArgumentParser(); A.add_argument('ids', nargs='?', default='.'); A.add_argument('--audio', default=ROOT + '/assets/audio'); A.add_argument('--json'); A.add_argument('-v', action='store_true'); a = A.parse_args(); ix = json.load(open(a.audio + '/sfx.json'))['sounds']; out = {}; bad = {r: {} for r in RULES}; n = 0; size = 0
    print(f"{'sound':16s} tk {'seconds':>11s} {'LUFS':>6s} {'dBTP':>5s} {'S/M':>5s} {'corr':>10s} {'noise':>6s} {'hiss':>5s} {'tail':>5s} {'rise':>5s} <200 {'-40dB':>5s} {'-55dB':>5s} {'att':>5s} pew  flat | result    (S/M side/mid dB, corr L/R in the tail, noise quietest 5 % dBFS, hiss 4-12 kHz late in the sound dB re. peak, tail s to -60 dB, rise 10-89 % ms, <200 share of energy %)")
    for id in ix:
        if not re.search(a.ids, id): continue
        e = ix[id]; p = a.audio + '/' + e['file']; f = header(p); x = decode(p, f[1] or 48000); fs = f[1] or 48000; T = e['takes']; X = [x[int(round(s * fs)):int(round((s + d) * fs))] for s, d in T]; R = [measure(y, fs, (e['loopStart'], e['loopEnd']) if e.get('loop') else None, id.startswith('march')) for y in X]; like = alike(X, fs) if len(X) > 1 and not e.get('loop') else 0.0
        q = rules(id, e, f, R, like); out[id] = dict(file=e['file'], channels=f[0], rate=f[1], kbps=f[2], alike=round(like, 3), takes=R, fails={k: v for k, v in q.items() if v}); n += len(R); size += os.path.getsize(p); g = lambda k, fn: fn(r[k] for r in R)
        for k, v in q.items():
            if v: bad[k][id] = v
        F = '; '.join(f'{k}: {v[0]}' + (f' (+{len(v) - 1})' if len(v) > 1 else '') for k, v in q.items() if v)
        print(f"{id:16s} {len(R):2d} {g('dur', min):5.2f}-{g('dur', max):5.2f} {np.mean([r['lufs'] for r in R]):6.1f} {g('tp', max):5.1f} {np.mean([r['side'] for r in R]):5.1f} {g('corr', min):4.2f}..{g('corr', max):4.2f} {g('noise', max):6.1f} {g('hiss', max):5.1f} {g('tail', min):5.2f} {g('rise', max):5.2f} {100 * np.mean([r['chest'] for r in R]):3.0f}  {g('bw40', min):5d} {g('bw55', min):5d} {g('att', max):5.1f} {g('pew', max):4.2f} {g('flat', min):5.1f} | {'FAIL ' + F if F else 'PASS'}")
        if a.v:
            for i, r in enumerate(R): print(f'      {i + 1}: ' + ' '.join(f'{k}={v}' for k, v in r.items()))
    print(f'\n{len(out)} sounds, {n} takes, {size / 1e6:.1f} MB'); fail = 0
    for r in RULES: b = bad[r]; fail += len(b); print(f"{'PASS' if not b else 'FAIL'}  {r:10s} {'all' if not b else str(len(b)) + ' sounds: ' + ', '.join(b)}")
    if a.json: json.dump(out, open(a.json, 'w'), indent=1)
    sys.exit(1 if fail else 0)
if __name__ == '__main__': main()
