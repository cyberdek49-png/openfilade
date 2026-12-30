"""Objective 'ears': speech recogniser, speech quality, sound tagger, speaker identity, pitch."""
import os, re, warnings
import numpy as np
from scipy.signal import resample_poly
from math import gcd

warnings.filterwarnings('ignore')
ROOT = os.environ.get('OPENFILADE_TTS', os.path.expanduser('~/.cache/openfilade-tts'))
MODELS = os.environ.get('OPENFILADE_ASR', os.path.join(ROOT, 'x'))
_c = {}


def _opts(ort):
    so = ort.SessionOptions()
    so.intra_op_num_threads = 1
    so.log_severity_level = 3
    so.enable_cpu_mem_arena = False                   # keeps the process small; the lines all have different lengths
    so.enable_mem_pattern = False
    return so


def rs(x, a, b):
    if a == b:
        return np.asarray(x, 'f4')
    g = gcd(int(a), int(b))
    return resample_poly(x, int(b) // g, int(a) // g).astype('f4')


def asr(x, sr, pad=0.35):
    """returns (text, mean token log-prob)"""
    if 'asr' not in _c:
        import sherpa_onnx
        m = os.path.join(MODELS, 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8') + '/'
        _c['asr'] = sherpa_onnx.OfflineRecognizer.from_transducer(encoder=m + 'encoder.int8.onnx', decoder=m + 'decoder.int8.onnx', joiner=m + 'joiner.int8.onnx',
                                                                  tokens=m + 'tokens.txt', num_threads=1, model_type='nemo_transducer')
    r = _c['asr']
    y = rs(x, sr, 16000)
    n = np.zeros(int(pad * 16000), 'f4')
    y = np.concatenate([n, y, n])
    s = r.create_stream()
    s.accept_waveform(16000, y)
    r.decode_stream(s)
    lp = getattr(s.result, 'ys_log_probs', None)
    return s.result.text.strip(), (float(np.mean(lp)) if lp is not None and len(lp) else 0.0)


def mos(x, sr):
    """DNSMOS P.835 (signal, background, overall) on one 9 s window filled by repeating the line"""
    if 'mos' not in _c:
        import onnxruntime as ort, speechmos
        so = _opts(ort)
        _c['mos'] = ort.InferenceSession(os.path.join(os.path.dirname(speechmos.__file__), 'dnsmos_models', 'sig_bak_ovr.onnx'), so, providers=['CPUExecutionProvider'])
    y = rs(x, sr, 16000)
    y = np.resize(y / max(1e-6, np.abs(y).max()) * .5, 144160).astype('f4')
    s, b, o = map(float, _c['mos'].run(None, {'input_1': y[None]})[0][0])
    return dict(ovrl_mos=-.06766283 * o * o + 1.11546468 * o + .04602535, sig_mos=-.08397278 * s * s + 1.22083953 * s + .0052439, bak_mos=-.13166888 * b * b + 1.60915514 * b - .39604546)


def tags(x, sr, k=527):
    if 'tag' not in _c:
        import sherpa_onnx
        m = os.path.join(MODELS, 'sherpa-onnx-ced-base-audio-tagging-2024-04-19') + '/'
        _c['tag'] = sherpa_onnx.AudioTagging(sherpa_onnx.AudioTaggingConfig(model=sherpa_onnx.AudioTaggingModelConfig(ced=m + 'model.int8.onnx', num_threads=1, provider='cpu'),
                                                                            labels=m + 'class_labels_indices.csv', top_k=k))
    t = _c['tag']
    s = t.create_stream()
    s.accept_waveform(16000, rs(x, sr, 16000))
    return {e.name: e.prob for e in t.compute(s)}


def spk(x, sr):
    if 'spk' not in _c:
        import sherpa_onnx
        _c['spk'] = sherpa_onnx.SpeakerEmbeddingExtractor(sherpa_onnx.SpeakerEmbeddingExtractorConfig(model=os.path.join(ROOT, 'x/spk/wespeaker_resnet34.onnx'), num_threads=1))
    e = _c['spk']
    s = e.create_stream()
    s.accept_waveform(16000, rs(x, sr, 16000))
    s.input_finished()
    v = np.array(e.compute(s), 'f4')
    return v / (np.linalg.norm(v) + 1e-9)


def f0(x, sr):
    import pyworld as pw
    y = np.asarray(rs(x, sr, 16000), 'f8')
    f, t = pw.harvest(y, 16000, f0_floor=60, f0_ceil=600)
    v = f[f > 0]
    if len(v) < 5:
        return dict(med=0, lo=0, hi=0, voiced=0)
    return dict(med=float(np.median(v)), lo=float(np.percentile(v, 5)), hi=float(np.percentile(v, 95)), voiced=float((f > 0).mean()))


def tilt(x, sr):
    """alpha ratio: energy 1-5 kHz over 50 Hz-1 kHz in dB (rises with vocal effort)"""
    y = rs(x, sr, 16000)
    P = np.abs(np.fft.rfft(y)) ** 2
    f = np.fft.rfftfreq(len(y), 1 / 16000)
    return float(10 * np.log10(P[(f >= 1000) & (f < 5000)].sum() / (P[(f >= 50) & (f < 1000)].sum() + 1e-12)))


_NUM = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten', '100': 'hundred'}


def norm(t):
    t = t.lower().replace('’', "'")
    t = re.sub(r'(\d+)', lambda m: ' ' + _NUM.get(m.group(1), m.group(1)) + ' ', t)
    t = re.sub(r"[^a-z0-9' ]+", ' ', t)
    return t.split()


def wer(ref, hyp):
    r, h = norm(ref) if isinstance(ref, str) else ref, norm(hyp) if isinstance(hyp, str) else hyp
    d = list(range(len(h) + 1))
    for i, a in enumerate(r, 1):
        p, d[0] = d[0], i
        for j, b in enumerate(h, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a != b))
    return d[-1] / max(1, len(r))


# --------------------------------------------------------------- emotion and accent probes
_EMO = {'HAPPY': 25001, 'SAD': 25002, 'ANGRY': 25003, 'NEUTRAL': 25004, 'FEARFUL': 25005, 'DISGUSTED': 25006, 'SURPRISED': 25007}


def emotion(x, sr):
    """probabilities of SenseVoice's emotion classes (used only to steer the synthesis)"""
    import kaldi_native_fbank as knf
    import onnxruntime as ort
    if 'sv' not in _c:
        so = _opts(ort)
        s = ort.InferenceSession(os.path.join(ROOT, 'x/sensevoice/model.int8.onnx'), so, providers=['CPUExecutionProvider'])
        md = s.get_modelmeta().custom_metadata_map
        _c['sv'] = (s, np.array(md['neg_mean'].split(','), 'f4'), np.array(md['inv_stddev'].split(','), 'f4'))
    s, nm, iv = _c['sv']
    o = knf.FbankOptions()
    o.frame_opts.samp_freq = 16000; o.frame_opts.dither = 0; o.frame_opts.window_type = 'hamming'; o.frame_opts.snip_edges = False; o.mel_opts.num_bins = 80
    fb = knf.OnlineFbank(o)
    y = rs(x, sr, 16000); y = y / (np.abs(y).max() + 1e-9) * 0.7
    fb.accept_waveform(16000, (y * 32768).tolist()); fb.input_finished()
    f = np.stack([fb.get_frame(i) for i in range(fb.num_frames_ready)])
    f = np.concatenate([np.repeat(f[:1], 3, 0), f])
    T = int(np.ceil((len(f) - 3) / 6))
    f = np.concatenate([f, np.repeat(f[-1:], 12, 0)])
    l = np.stack([f[i * 6:i * 6 + 7].ravel() for i in range(T)])
    l = (l + nm) * iv
    lg = s.run(None, {'x': l[None].astype('f4'), 'x_length': np.array([T], 'i4'), 'language': np.array([4], 'i4'), 'text_norm': np.array([15], 'i4')})[0][0]
    e = lg[1][list(_EMO.values())]
    e = np.exp(e - e.max()); e /= e.sum()
    return dict(zip(_EMO, map(float, e)))


def lang(x, sr):
    """Whisper-tiny language probabilities; accented English leaks into the accent's language"""
    import onnxruntime as ort, librosa
    if 'wh' not in _c:
        so = _opts(ort)
        d = os.path.join(ROOT, 'x/whisper/')
        e, dd = (ort.InferenceSession(d + f'tiny-{n}.int8.onnx', so, providers=['CPUExecutionProvider']) for n in ('encoder', 'decoder'))
        md = e.get_modelmeta().custom_metadata_map
        _c['wh'] = (e, dd, md, librosa.filters.mel(sr=16000, n_fft=400, n_mels=80))
    e, dd, md, mf = _c['wh']
    y = rs(x, sr, 16000)
    y = np.pad(y, (0, max(0, 480000 - len(y))))[:480000]
    S = np.abs(librosa.stft(y, n_fft=400, hop_length=160, window='hann'))[:, :-1] ** 2
    m = np.log10(np.maximum(mf @ S, 1e-10)); m = np.maximum(m, m.max() - 8); m = (m + 4) / 4
    ck, cv = e.run(None, {e.get_inputs()[0].name: m[None].astype('f4')})
    nl, nc, ns = int(md['n_text_layer']), int(md['n_text_ctx']), int(md['n_text_state'])
    z = np.zeros((nl, 1, nc, ns), 'f4')
    inp = {i.name: v for i, v in zip(dd.get_inputs(), [np.array([[int(md['sot'])]], 'i8'), z, z, ck, cv, np.array([0], 'i8')])}
    lg = dd.run(None, inp)[0][0, 0]
    t = [int(q) for q in md['all_language_tokens'].split(',')]; c = md['all_language_codes'].split(',')
    p = lg[t]; p = np.exp(p - p.max()); p /= p.sum()
    return dict(zip(c, map(float, p)))
