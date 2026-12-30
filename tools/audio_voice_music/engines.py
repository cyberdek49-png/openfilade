"""Text-to-speech engines for the OpenFilade radio voices.

Kokoro 82M (Apache-2.0) is driven at phoneme level through onnxruntime so that
accents, voice blends and exact word timing can be controlled; Pocket TTS
(CC-BY-4.0) is used through sherpa-onnx with a reference voice; Piper voices are
driven through onnxruntime with ids taken from the voice's own config.
Models live in $OPENFILADE_TTS (see fetch_models.sh).
"""
import json, os, re
import numpy as np
import onnxruntime as ort

ROOT = os.environ.get('OPENFILADE_TTS', os.path.expanduser('~/.cache/openfilade-tts'))
MODELS = os.path.join(ROOT, 'x')


def _session(path):
    so = ort.SessionOptions()
    so.intra_op_num_threads = 1
    so.inter_op_num_threads = 1
    so.log_severity_level = 3
    so.enable_cpu_mem_arena = False                   # lines differ in length; the arena would keep the largest block of every size
    so.enable_mem_pattern = False
    return ort.InferenceSession(path, so, providers=['CPUExecutionProvider'])


# ------------------------------------------------------------------ English G2P
# Words whose dictionary form is the citation form; radio speech uses weak forms.
WEAK = {
    'us': {'the': 'ðə', 'a': 'ɐ', 'an': 'ən', 'to': 'tə', 'of': 'əv', 'and': 'ænd', 'for': 'fɔɹ', 'our': 'ˌWəɹ', 'on': 'ɔn',
           'at': 'æt', 'are': 'ɑɹ', 'is': 'ɪz', 'we': 'wi', 'us': 'ʌs', 'i': 'ˌI', "i'm": 'ˌIm', "i'll": 'ˌIl', "i've": 'ˌIv',
           "we'll": 'wil', "we've": 'wiv', "they're": 'ðɛɹ', 'them': 'ðɛm', 'that': 'ðæt', 'this': 'ðˈɪs', 'from': 'fɹʌm', 'with': 'wɪð',
           'in': 'ɪn', 'it': 'ɪt', 'he': 'hi', "he's": 'hiz', 'you': 'ju', 'your': 'jʊɹ', 'be': 'bi', 'as': 'æz', 'go': 'ɡˈO', 'or': 'ɔɹ',
           'has': 'hæz', 'have': 'hæv', 'been': 'bɪn', 'some': 'sˌʌm', 'my': 'mI', 'me': 'mi'},
    'gb': {'the': 'ðə', 'a': 'ɐ', 'an': 'ən', 'to': 'tə', 'of': 'əv', 'and': 'and', 'for': 'fɔː', 'our': 'ˌWə', 'on': 'ɒn',
           'at': 'at', 'are': 'ɑː', 'is': 'ɪz', 'we': 'wiː', 'us': 'ʌs', 'i': 'ˌI', "i'm": 'ˌIm', "i'll": 'ˌIl', "i've": 'ˌIv',
           "we'll": 'wiːl', "we've": 'wiːv', "they're": 'ðɛː', 'them': 'ðɛm', 'that': 'ðat', 'this': 'ðˈɪs', 'from': 'fɹɒm', 'with': 'wɪð',
           'in': 'ɪn', 'it': 'ɪt', 'he': 'hiː', "he's": 'hiːz', 'you': 'juː', 'your': 'jɔː', 'be': 'biː', 'as': 'az', 'go': 'ɡˈQ', 'or': 'ɔː',
           'has': 'haz', 'have': 'hav', 'been': 'biːn', 'some': 'sˌʌm', 'my': 'mI', 'me': 'miː'},
}
VOWELS = 'AIOQWYaeiouæɑɒɔəɚɛɜɪʊʌɐᵻᵊ'
EXTRA = {'us': {'arrived': 'əɹˈIvd', 'backblast': 'bˈækblˌæst', 'borrowed': 'bˈɑɹOd', 'delivered': 'dəlˈɪvəɹd', 'deliveries': 'dəlˈɪvəɹiz', 'destroyed': 'dəstɹˈYd', 'detected': 'dətˈɛktᵻd', 'figured': 'fˈɪɡjəɹd',
                'launched': 'lˈɔnʧt', 'located': 'lˈOkˌAɾᵻd', 'requested': 'ɹəkwˈɛstᵻd', 'secured': 'səkjˈʊɹd', "that'll": 'ðˈæɾᵊl', 'zeroed': 'zˈɪɹOd'},
         'gb': {'passed': 'pˈɑːst', 'backblast': 'bˈakblɑːst', 'flies': 'flˈIz', 'homemade': 'hˌQmmˈAd', "that'll": 'ðˈatᵊl'}}


class G2P:
    """Dictionary look-up in the phoneme alphabet Kokoro was trained on."""

    def __init__(self, extra=None):
        self.lex = {}
        for tag, f in (('us', 'lexicon-us-en.txt'), ('gb', 'lexicon-gb-en.txt')):
            d = {}
            with open(os.path.join(MODELS, 'kokoro-multi-lang-v1_0', f), encoding='utf8') as fh:
                for line in fh:
                    p = line.rstrip('\n').split(' ')
                    d.setdefault(p[0], ''.join(p[1:]))
            self.lex[tag] = d
        self.extra = {a: dict(EXTRA.get(a, {}), **(extra or {}).get(a, {})) for a in ('us', 'gb', 'any')}

    def word(self, w, acc):
        k = w.lower()
        if acc == 'east':                             # rhotic, but with British rounded o: how eastern Europeans learn it
            f = {'to': 'tu', 'of': 'ɒv', 'from': 'fɹɒm', 'the': 'ðə', 'a': 'ɐ'}.get(k)
            if f:
                return f
            u, b = self.word(w, 'us'), self.word(w, 'gb')
            nb = b.count('ɒ')
            for _ in range(nb):
                u = re.sub('[ɑɔ](?!ɹ)', 'ɒ', u, count=1)
            return u
        x = self.extra.get(acc, {}).get(k) or self.extra.get('any', {}).get(k)
        if x:
            return x
        if k in WEAK[acc]:
            return WEAK[acc][k]
        if k in self.lex[acc]:
            return self.lex[acc][k]
        for suf, add in (("'s", 'z'), ('s', 'z')):
            if k.endswith(suf) and k[:-len(suf)] in self.lex[acc]:
                b = self.lex[acc][k[:-len(suf)]]
                return b + ('s' if b[-1] in 'ptkfθ' else 'ᵻz' if b[-1] in 'szʃʒʧʤ' else add)
        raise KeyError(f'no pronunciation for {w!r} ({acc})')

    def __call__(self, text, acc='us'):
        out = []
        toks = re.findall(r"[A-Za-z']+|[.,!?;:…—-]", text.replace('...', '…'))
        for i, t in enumerate(toks):
            if re.match(r"[A-Za-z']", t):
                p = self.word(t, acc)
                if t.lower() == 'the' and i + 1 < len(toks) and re.match("[A-Za-z']", toks[i + 1]):
                    n = self.word(toks[i + 1], acc).lstrip('ˈˌ')
                    if n and n[0] in VOWELS:
                        p = 'ði'
                out.append((' ' if out and out[-1] != '' else '') + p)
            elif t == '-':
                continue
            elif t == '—':
                out.append(' —')
            else:
                out.append(t)
        return ''.join(out).strip()


# ------------------------------------------------------------------ Kokoro
class Kokoro:
    SR = 24000
    HOP = 600

    def __init__(self):
        d = os.path.join(MODELS, 'kokoro-multi-lang-v1_0')
        p = os.path.join(MODELS, 'kokoro-split', 'names.json')        # written on first use: the two halves carry no speaker names
        self.s = None
        if type(self) is Kokoro or not os.path.exists(p):
            self.s = _session(os.path.join(d, 'model.onnx'))
            self.names = self.s.get_modelmeta().custom_metadata_map['speaker_names'].split(',')
            if os.path.isdir(os.path.dirname(p)):
                json.dump(self.names, open(p, 'w'))
        else:
            self.names = json.load(open(p))
        self.v = np.fromfile(os.path.join(d, 'voices.bin'), dtype='<f4').reshape(-1, 510, 256)
        if len(self.names) < len(self.v):
            self.names += ['em_santa'] * (len(self.v) - len(self.names))
        self.tok = {}
        with open(os.path.join(d, 'tokens.txt'), encoding='utf8') as fh:
            for line in fh:
                line = line.rstrip('\n')
                i = line.rindex(' ')
                self.tok[line[:i]] = int(line[i + 1:])

    def style(self, blend, row):
        """blend: 'am_michael' or {'am_michael': .6, 'am_onyx': .4}; the first half of the
        vector is timbre, the second half prosody, so they can be mixed separately with
        keys like 'am_onyx:t' and 'am_puck:p'."""
        if isinstance(blend, str):
            blend = {blend: 1.0}
        out = np.zeros(256, 'f4')
        for part, sl in (('t', slice(0, 128)), ('p', slice(128, 256))):
            sel = {k.split(':')[0]: w for k, w in blend.items() if ':' not in k or k.endswith(':' + part)}
            tot = sum(sel.values())
            for k, w in sel.items():
                out[sl] += self.v[self.names.index(k), row, sl] * (w / tot)
        return out

    def ids(self, ph):
        return [self.tok[c] for c in ph if c in self.tok]

    def say(self, ph, blend, speed=1.0, row=None):
        """returns audio, per-phoneme (start, end) sample positions, phonemes kept"""
        kept = [c for c in ph if c in self.tok]
        ids = [0] + [self.tok[c] for c in kept] + [0]
        r = min(509, max(0, len(kept) - 1 if row is None else row))
        a, d = self.s.run(None, {'tokens': np.array([ids], 'i8'), 'style': self.style(blend, r)[None], 'speed': np.array([speed], 'f4')})
        e = np.cumsum(d) * self.HOP
        st = np.concatenate([[0], e[:-1]])
        return a.astype('f4'), list(zip(st[1:-1], e[1:-1])), kept


# ------------------------------------------------------------------ Piper
class Piper:
    def __init__(self, name):
        d = os.path.join(MODELS, 'vits-piper-' + name)
        self.cfg = json.load(open(os.path.join(d, name + '.onnx.json'), encoding='utf8'))
        self.s = _session(os.path.join(d, name + '.onnx'))
        self.SR = self.cfg['audio']['sample_rate']
        self.map = self.cfg['phoneme_id_map']
        self.multi = any(i.name == 'sid' for i in self.s.get_inputs())
        self.text = self.cfg.get('phoneme_type') == 'text'
        self.voice = self.cfg['espeak']['voice']
        self.spk = self.cfg.get('speaker_id_map') or {}

    def phon(self, text):
        if self.text:
            import unicodedata
            return unicodedata.normalize('NFD', text.lower()) if any('\u0300' <= c <= '\u036f' for c in self.map) else text.lower()
        return espeak_ipa(text, self.voice)

    def say(self, text=None, ph=None, sid=0, length=1.0, noise=0.667, noise_w=0.8):
        ph = self.phon(text) if ph is None else ph
        ids = [self.map['^'][0]]
        if not self.text:
            ids.append(self.map['_'][0])
        for c in ph:
            if c in self.map:
                ids += self.map[c]
                ids += self.map['_']
        ids += self.map['$']
        feed = {'input': np.array([ids], 'i8'), 'input_lengths': np.array([len(ids)], 'i8'), 'scales': np.array([noise, length, noise_w], 'f4')}
        if self.multi:
            feed['sid'] = np.array([self.spk.get(sid, sid) if isinstance(sid, str) else sid], 'i8')
        return self.s.run(None, feed)[0].ravel().astype('f4')


_ESP = {}


def espeak_ipa(text, voice):
    """IPA from espeak-ng (GPL-3, used as a tool only)."""
    if voice not in _ESP:
        import espeakng_loader
        from phonemizer.backend import EspeakBackend
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        EspeakWrapper.set_library(espeakng_loader.get_library_path())
        EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        _ESP[voice] = EspeakBackend(voice, preserve_punctuation=True, with_stress=True, language_switch='remove-flags')
    return _ESP[voice].phonemize([text], strip=True)[0]


# ------------------------------------------------------------------ Pocket TTS
class Pocket:
    SR = 24000

    def __init__(self, folder='sherpa-onnx-pocket-tts-2026-01-26'):
        import sherpa_onnx
        self.so = sherpa_onnx
        d = os.path.join(MODELS, folder)
        g = lambda n: os.path.join(d, n)
        self.t = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
            pocket=sherpa_onnx.OfflineTtsPocketModelConfig(lm_flow=g('lm_flow.onnx'), lm_main=g('lm_main.onnx'), encoder=g('encoder.onnx'),
                                                           decoder=g('decoder.onnx'), text_conditioner=g('text_conditioner.onnx'),
                                                           vocab_json=g('vocab.json'), token_scores_json=g('token_scores.json')),
            num_threads=1)))

    def say(self, text, ref, ref_sr, steps=4, speed=1.0, **extra):
        c = self.so.GenerationConfig()
        c.reference_audio = np.asarray(ref, 'f4')
        c.reference_sample_rate = int(ref_sr)
        c.num_steps = steps
        c.speed = speed
        c.extra = {k: str(v) for k, v in extra.items()}
        a = self.t.generate(text, c)
        return np.array(a.samples, 'f4')
