// Puts the web site together: node tools/site.mjs <built game> <folder with the films and stills> <out>
//   <out>/index.html      the landing page (site/index.html)
//   <out>/media/…         films and stills. They are not in the main branch, they are large; the branch gh-pages has them
//   <out>/play/…          the built game (dist/)
//   <out>/.nojekyll       GitHub Pages serves the files as they are
// Every file the landing page names must be there and none may be larger than GitHub takes (100 MB).
import fs from 'node:fs';
import path from 'node:path';

const [game = 'dist', media, out] = process.argv.slice(2);
if (!media || !out) { console.log('node tools/site.mjs <built game> <media folder> <out folder>'); process.exit(2); }
const page = fs.readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
if (!fs.existsSync(path.join(game, 'game.js'))) { console.log('no built game in ' + game + ': npm run build'); process.exit(2); }

fs.mkdirSync(out, { recursive: true });
for (const d of ['play', 'media']) if (path.resolve(out, d) !== path.resolve(media)) fs.rmSync(path.join(out, d), { recursive: true, force: true });
fs.cpSync(game, path.join(out, 'play'), { recursive: true });
fs.copyFileSync(new URL('../SOURCE.txt', import.meta.url), path.join(out, 'play', 'SOURCE.txt')); // says where the source is
if (path.resolve(out, 'media') !== path.resolve(media)) fs.cpSync(media, path.join(out, 'media'), { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), page); fs.writeFileSync(path.join(out, '.nojekyll'), '');

const named = new Set([...page.matchAll(/(?:src|href|poster|data-src)="((?:media|play)\/[^"#?]*)"/g)].map(m => m[1])); for (const m of page.matchAll(/url\((play\/[^)]+)\)/g)) named.add(m[1]); for (const m of page.matchAll(/\['(still\d+)'/g)) { named.add(`media/${m[1]}.webp`); named.add(`media/${m[1]}_s.webp`); }
let bad = 0, sum = 0, n = 0;
for (const f of named) if (!fs.existsSync(path.join(out, f.endsWith('/') ? f + 'index.html' : f))) { bad++; console.log('missing: ' + f); }
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '.git') walk(p); continue; } const s = fs.statSync(p).size; sum += s; n++; if (s > 100e6) { bad++; console.log('too large for GitHub: ' + p); } } })(out);
console.log(`${n} files, ${(sum / 1e6).toFixed(0)} MB, ${named.size} files named by the page, ${bad} faults`); process.exit(bad ? 1 : 0);
