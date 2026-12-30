"""Accents at phoneme level for Kokoro (input: the dictionary phonemes of engines.G2P).

slavic(): trilled r, velar h, w>v, th>z/s (thr>tr), tense vowels, full vowels instead of schwa,
          -ing with a hard end, voiced final fricatives and unstressed final d devoiced.
german(): uvular r, w>v, th>z/s, short open vowels, final devoicing.
Both stop short of merging words that must stay apart on the radio (man/men, leg/lack)."""
import re

DIPH = {'A': 'ej', 'I': 'aj', 'W': 'au', 'O': 'o', 'Q': 'o', 'Y': 'oj'}
LAX = {'ɪ': 'i', 'ᵻ': 'i', 'ʊ': 'u', 'ʌ': 'a', 'ɐ': 'a', 'ɑ': 'a', 'ɒ': 'o', 'ɔ': 'o', 'ɜ': 'ɛ', 'ᵊ': 'ɛ'}


def _split(ph):
    for w in ph.split(' '):
        m = re.match(r'^(.*?)([.,!?…—;:]*)$', w)
        yield m.group(1), m.group(2)


def slavic(ph, ae='a', ing='iŋ', w='v', diph=False):
    out = []
    for b, p in _split(ph):
        b = b.replace('θɹ', 'tɹ').replace('ː', '').replace('ɾ', 't')
        b = b.replace('ɜɹ', 'oɹ').replace('ɚ', 'əɹ')
        b = re.sub('ɪŋ$', ing, b)
        # schwa: a before the stress, e after it
        i = b.find('ˈ')
        if b in ('ðə', 'ɐ', 'ən'):
            out.append(b.replace('ð', 'z') + p)
            continue
        b = re.sub('ə(?=ɹz?$)', 'ᵊ', b) if len(b) > 4 else b            # -er(s) stays short
        b = ''.join(('a' if (k < i or k == 0) else 'ɛ') if c == 'ə' else c for k, c in enumerate(b)).replace('ᵊɹ', 'əɹ')
        b = b.replace('ɹ', 'r').replace('w', w).replace('h', 'x').replace('ð', 'z').replace('θ', 's').replace('æ', ae)
        b = ''.join(LAX.get(c, DIPH.get(c, c) if diph else {'Q': 'O'}.get(c, c)) for c in b)
        if len(b) > 2:
            if b[-1] == 'v':
                b = b[:-1] + 'f'
            elif b[-1] == 'z' and b[-2] in 'aeiouɛ':
                b = b[:-1] + 's'
            elif b[-1] == 'd' and b[-2] in 'iɛ' and 'ˈ' in b[:-3]:
                b = b[:-1] + 't'
        out.append(b + p)
    return ' '.join(out)


def german(ph):
    out = []
    for b, p in _split(ph):
        b = b.replace('w', 'v').replace('ð', 'z').replace('θ', 's').replace('æ', 'ɛ').replace('ʌ', 'a').replace('ɐ', 'ə')
        b = re.sub('ɹ(?=[ˈˌ]?[AIOQWYaeiouæɑɒɔəɛɜɪʊʌ])', 'ʁ', b).replace('ɹ', '')
        b = b.replace('Q', 'oː').replace('A', 'eː').replace('ʤ', 'ʧ')
        if len(b) > 2 and b[-1] in 'dzvʒ':
            b = b[:-1] + {'d': 't', 'z': 's', 'v': 'f', 'ʒ': 'ʃ'}[b[-1]]
        out.append(b + p)
    return ' '.join(out)
