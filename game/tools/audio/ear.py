"""Machine "ear" (optional): the CED audio tagger, 527 AudioSet classes, through sherpa-onnx. The small model chooses between draws, the large one checks every finished take.
Models: https://github.com/k2-fsa/sherpa-onnx/releases/tag/audio-tagging-models (sherpa-onnx-ced-base-audio-tagging-2024-04-19 and sherpa-onnx-ced-tiny-...), unpacked into $OPENFILADE_AUDIO_CACHE/models. Without them the build works too, it just takes the first draw."""
import os, glob, numpy as np
from math import gcd
from scipy.signal import resample_poly
D = os.environ.get('OPENFILADE_AUDIO_CACHE', os.path.expanduser('~/.cache/openfilade-audio')) + '/models/'
M = next(iter(glob.glob(D + '*ced-base*')), ''); Q = next(iter(glob.glob(D + '*ced-tiny*')), '') or M; M = M or Q
if not os.path.exists(M + '/class_labels_indices.csv'): raise ImportError('no tagging model')
import sherpa_onnx
_tg = {}
def tagger(m):
    if m not in _tg: _tg[m] = sherpa_onnx.AudioTagging(sherpa_onnx.AudioTaggingConfig(model=sherpa_onnx.AudioTaggingModelConfig(ced=m + '/model.int8.onnx', num_threads=1, provider='cpu'), labels=m + '/class_labels_indices.csv', top_k=20))
    return _tg[m]
def tag(x, sr, pad=1.0, maxs=10.0, quick=False):
    if x.ndim > 1: x = x.mean(1)
    x = np.asarray(x[:int(maxs * sr)], 'float32')
    if sr != 16000: g = gcd(int(sr), 16000); x = resample_poly(x, 16000 // g, int(sr) // g).astype('float32')
    n = int(pad * 16000); x = np.concatenate([x, np.zeros(max(0, n - len(x)), 'float32')]); t = tagger(Q if quick else M); s = t.create_stream(); s.accept_waveform(16000, (x / (np.abs(x).max() + 1e-9) * .7).astype('float32'))
    return [(e.name, round(float(e.prob), 3)) for e in t.compute(s)]
