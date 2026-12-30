// Collects every CREDITS.md below assets/ into assets/ui/credits.json, which the credits page of the menus shows. Run it after adding assets; the build calls it too.
//   node tools/ui/credits.mjs          import { credits } from './ui/credits.mjs'; await credits(root)
import { readdir, readFile, writeFile } from 'node:fs/promises'; import { join, dirname, relative } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORDER = ['fonts', 'tex', 'models', 'anim', 'audio', 'music', 'voice', 'fx', 'ui', 'libs'];
export async function credits(root = ROOT, write = true) {
  const out = [], walk = async dir => { for (const e of await readdir(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) await walk(p); else if (e.name === 'CREDITS.md') out.push({ area: relative(join(root, 'assets'), dir).split(/[\\/]/).join('/') || 'all', text: (await readFile(p, 'utf8')).trim() }); } }; await walk(join(root, 'assets'));
  const at = a => { const i = ORDER.indexOf(a.split('/')[0]); return i < 0 ? 99 : i; }; out.sort((a, b) => at(a.area) - at(b.area) || (a.area < b.area ? -1 : 1));
  try { const three = JSON.parse(await readFile(join(root, 'node_modules/three/package.json'), 'utf8')); out.push({ area: 'libs', text: `# Program libraries\n\n| Library | Version | Licence | Source |\n|---|---|---|---|\n| three.js, the drawing of the 3-D picture | ${three.version} | ${three.license} | https://threejs.org |\n\nCopyright © 2010-${new Date().getFullYear()} three.js authors. The licence text lies in the file LICENSE of the library.` }); } catch { /* installed without node_modules: the libraries are named in the README too */ }
  if (write) await writeFile(join(root, 'assets/ui/credits.json'), JSON.stringify(out)); return out; }
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log((await credits()).map(c => `${c.area}  ${c.text.length} characters`).join('\n'));
