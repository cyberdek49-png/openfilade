// The war map for the web site: one small page that stands without the game (site/front.html and site/front.js). It uses the game's own map, the game's own rules and the game's own words, only the languages and everything else stay out: about 100 KB instead of 800.
//   await buildFront(out)      writes <out>/front.html, <out>/front.js      out also needs play/assets/fonts/inter.woff2 and play/assets/ui/filade-block.woff2 (tools/site.mjs puts them there, tools/frontpic.mjs too)
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { TEXT, clock, num } from '../../src/ui/text.js';
import '../../src/ui/text-menu.js';
import '../../src/ui/online/words.js';

const HERE = fileURLToPath(new URL('../../', import.meta.url)), WANT = /^(on\.(n|a|t|how|ago|season|starts|day|left|sector|than|same|over|news|month|grip|behind|hot|of|f|s|war|army)\b|val\.(type|theme|time|size)\.|month\.|fac\.(west|east|rebel)(\.tag)?$|num\.)/;
const words = () => `export const TEXT = ${JSON.stringify(Object.fromEntries(Object.entries(TEXT).filter(([k]) => WANT.test(k))))};
export const t = (k, v) => { const s = TEXT[k]; return s === undefined ? k : v ? s.replace(/\\{(\\w+)\\}/g, (_, n) => v[n] ?? '') : s; }, has = k => TEXT[k] !== undefined, num = ${num}, clock = ${clock};
export const addText = () => {}, setLanguage = () => {}, tie = s => s;
export const lang = () => 'en', low = s => s.toLowerCase(), series = a => a.filter(q => q || q === 0).join(', ');
export const ARMY = ['west', 'east', 'rebel'], DAY = 86400;
// only so that everything can be put together: nothing of it is left in the page
export const LANGS = { en: 'English' }, setLang = () => {}, missing = () => [], extra = () => [], nameOfKind = s => s, nameOfWeapon = w => w.name, nameOfRole = s => s, orderName = s => s, taskName = s => s, goodFor = () => '', MENU = {};`;

export async function buildFront(out) {
  const stand = { name: 'stand-ins', setup(b) {
    b.onResolve({ filter: /(^|\/)(text|text-menu|lang)\.js$/ }, a => a.importer.startsWith(HERE) && !a.importer.includes('node_modules') ? { path: 'words', namespace: 'stand' } : null);
    b.onResolve({ filter: /^\.\/war\.js$/ }, a => a.importer.endsWith('online/frontmap.js') ? { path: 'words', namespace: 'stand' } : null); b.onLoad({ filter: /.*/, namespace: 'stand' }, () => ({ contents: words(), loader: 'js' }));
  } };
  const r = await build({ entryPoints: [HERE + 'site/front.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'none', outfile: path.join(out, 'front.js'), plugins: [stand], metafile: true, logLevel: 'error', banner: { js: '/* OpenFilade, GPL-3.0-or-later, source: https://github.com/cyberdek49-png/openfilade . Contains @noble/secp256k1, MIT, (c) 2019 Paul Miller */' } });
  fs.copyFileSync(HERE + 'site/front.html', path.join(out, 'front.html')); return r.metafile;
}
