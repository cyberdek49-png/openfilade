// Languages of the whole page. English is the table that all files fill with addText() while they load; a translation is one more table with the same keys (lang-de.js, lang-zh.js). A key that a translation does not have stays English.
//   LANGS            id -> name in its own language
//   setLang('de')    every t() answers in that language from now on. The shell redraws its own screens; what is already on the page elsewhere (the HUD) must be built again: settings.on('lang', ...)
//   missing('de')    keys without a translation, extra('de') keys that no longer exist (both for the test)
import { TEXT, tie } from './text.js';
import de from './lang-de.js';
import zh from './lang-zh.js';
import deOn from './online/lang-de.js';
import zhOn from './online/lang-zh.js';

export const LANGS = { en: 'English', de: 'Deutsch', zh: '简体中文' };
// A table is plain text with one line per key, see lang-de.js
const read = text => { const T = {}; let g = ''; for (const l of text.split('\n')) { if (!l) continue; if (l[0] === '#') { g = l.slice(1); continue; } const i = l.indexOf('|'), k = l.slice(0, i); T[k ? g + '.' + k : g] = tie(l.slice(i + 1)); } return T; };
const TAB = { de: read(de + deOn), zh: read(zh + zhOn) }, TAG = { en: 'en', de: 'de', zh: 'zh-Hans' }, EN = {}; let cur = 'en';
export const lang = () => cur;
// Keys that were added while another language was on are English too: they are not in its table
function keep() { const T = TAB[cur] || {}; for (const k in TEXT) if (!(k in EN) && !(k in T)) EN[k] = TEXT[k]; }
export function setLang(id) {
  if (!LANGS[id]) id = 'en'; if (cur === 'en') Object.assign(EN, TEXT); else keep(); for (const k in TEXT) if (!(k in EN)) delete TEXT[k];
  Object.assign(TEXT, EN, TAB[id]); cur = id; const d = globalThis.document?.documentElement; if (d) { d.lang = TAG[id]; } return id;
}
// Names of units and buildings come from the data tables, so a translation has them as extra keys: name.<id>, short.<id> (a shorter name for the build card), desc.<id>, role.<id>, weapon.<id>; num.sep = sign between thousands. The radio lines are in src/audio/lines.js: say.<side>.<key>, written by tools/audio_voice_music/subtitles.py
const own = k => /^(name|short|desc|role|weapon|num|say)\./.test(k);
// A name inside a sentence: small in English, unchanged in German, where nouns keep their capital
export const low = s => cur === 'en' ? s.toLowerCase() : s;
// Several facts in one line; Chinese has a comma of its own (key num.list)
export const series = a => a.filter(q => q || q === 0).join(TEXT['num.list'] || ', ');
// Whole sentences behind each other: Chinese has no gap after its full stop
export const sentences = L => L.filter(Boolean).join(cur === 'zh' ? '' : ' ');
export const missing = id => { if (cur === 'en') Object.assign(EN, TEXT); return Object.keys(EN).filter(k => !(k in TAB[id])); }, extra = id => { if (cur === 'en') Object.assign(EN, TEXT); return Object.keys(TAB[id]).filter(k => !(k in EN) && !own(k)); };
