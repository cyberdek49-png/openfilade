// Puts the web site together: node tools/site.mjs <built game> <folder with the films and stills> <out> [world.json]
//   <out>/index.html      the landing page (site/index.html)
//   <out>/front.html, front.js      the war map as a window in it (site/front.html, site/front.js, put together by tools/lib/frontpage.mjs)
//   <out>/media/…         films and stills. They are not in the main branch, they are large; the branch gh-pages has them
//   <out>/play/…          the built game (dist/)
//   <out>/play/world.json      how the war stood when the site was put together (only with a fourth argument). The game and the window take it when the branch of the referee cannot be had, src/world/home.js
//   <out>/.nojekyll       GitHub Pages serves the files as they are
// The pages also get what only a public web site needs (tools/lib/dress.mjs): a rule that nothing foreign may run in them and, in play/, the second server for pictures and sounds from site/depot.json. NODEPOT=1 leaves that server out.
// Every file the landing page names must be there and none may be larger than GitHub takes (100 MB).
import fs from 'node:fs';
import path from 'node:path';
import { buildFront } from './lib/frontpage.mjs';
import { dress, guard } from './lib/dress.mjs';

const [game = 'dist', media, out, world] = process.argv.slice(2);
if (!media || !out) { console.log('node tools/site.mjs <built game> <media folder> <out folder> [world.json]'); process.exit(2); }
const page = fs.readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
if (!fs.existsSync(path.join(game, 'game.js'))) { console.log('no built game in ' + game + ': npm run build'); process.exit(2); }

fs.mkdirSync(out, { recursive: true });
for (const d of ['play', 'media']) if (path.resolve(out, d) !== path.resolve(media)) fs.rmSync(path.join(out, d), { recursive: true, force: true });
fs.cpSync(game, path.join(out, 'play'), { recursive: true });
fs.copyFileSync(new URL('../SOURCE.txt', import.meta.url), path.join(out, 'play', 'SOURCE.txt')); // says where the source is
if (world) fs.copyFileSync(world, path.join(out, 'play', 'world.json'));
if (path.resolve(out, 'media') !== path.resolve(media)) fs.cpSync(media, path.join(out, 'media'), { recursive: true });
fs.rmSync(path.join(out, 'front.js'), { force: true }); fs.rmSync(path.join(out, 'front.html'), { force: true }); await buildFront(out); fs.writeFileSync(path.join(out, 'index.html'), guard(page)); fs.writeFileSync(path.join(out, '.nojekyll'), '');
{ const f = path.join(out, 'front.html'); fs.writeFileSync(f, guard(fs.readFileSync(f, 'utf8'))); }
{ const f = path.join(out, 'play', 'index.html'), D = new URL('../site/depot.json', import.meta.url), J = !process.env.NODEPOT && fs.existsSync(D) ? JSON.parse(fs.readFileSync(D, 'utf8')) : null, { html, not } = dress(fs.readFileSync(f, 'utf8'), game, J); fs.writeFileSync(f, html); console.log(J ? `pictures and sounds from ${J.at}, ${not.length} of them from here because they are different by now` : 'pictures and sounds from here, no depot'); }

const page2 = page + fs.readFileSync(path.join(out, 'front.html'), 'utf8'), named = new Set([...page2.matchAll(/(?:src|href|poster|data-src|data-av1|data-small)="((?:media|play)\/[^"#?]*)"/g)].map(m => m[1])); for (const m of page2.matchAll(/url\((play\/[^)]+)\)/g)) named.add(m[1]); for (const m of page.matchAll(/\['(still\d+)'/g)) { named.add(`media/${m[1]}.webp`); named.add(`media/${m[1]}_s.webp`); }
let bad = 0, sum = 0, n = 0;
for (const f of named) if (!fs.existsSync(path.join(out, f.endsWith('/') ? f + 'index.html' : f))) { bad++; console.log('missing: ' + f); }
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '.git') walk(p); continue; } const s = fs.statSync(p).size; sum += s; n++; if (s > 100e6) { bad++; console.log('too large for GitHub: ' + p); } } })(out);
console.log(`${n} files, ${(sum / 1e6).toFixed(0)} MB, ${named.size} files named by the page, ${bad} faults`); process.exit(bad ? 1 : 0);
