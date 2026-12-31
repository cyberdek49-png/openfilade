// The second server for pictures and sounds of the public web site (src/depot.js). jsDelivr gives out the files of public repositories, games included, without a limit on traffic: https://www.jsdelivr.com/terms . GitHub Pages wants to stay below 100 GB a month.
//   node tools/depot.mjs make <built game> <folder>      puts pictures and sounds into a folder, with the names of their authors. The folder becomes the next commit of the branch "files"; there a job asks jsDelivr for all of them (tools/depot/)
//   node tools/depot.mjs note <built game> <commit>      writes site/depot.json: the address with that commit and a fingerprint of every file
//   node tools/depot.mjs diff <built game>               names the files that are different by now. The web site takes them from itself until make and note are done again, so nothing breaks when somebody forgets
// The address names one commit, so what lies there never changes and browsers keep it for a year.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path';
import { changed, prints } from './lib/dress.mjs';
const [what, game = 'dist', to] = process.argv.slice(2), FILE = new URL('../site/depot.json', import.meta.url), HOME = /github\.com\/([\w.-]+\/[\w.-]+?)(\.git)?$/.exec(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).repository?.url || '')?.[1];
if (!['make', 'note', 'diff'].includes(what) || !existsSync(join(game, 'game.js')) || what !== 'diff' && !to) { console.log('node tools/depot.mjs make <built game> <folder> | note <built game> <commit> | diff <built game>'); process.exit(2); }
const L = prints(game), n = Object.keys(L).length;
if (what === 'make') {
  rmSync(join(to, 'assets'), { recursive: true, force: true }); for (const p in L) { mkdirSync(dirname(join(to, p)), { recursive: true }); cpSync(join(game, p), join(to, p)); } for (const f of ['LICENSE.txt', 'CREDITS.txt']) cpSync(join(game, f), join(to, f)); mkdirSync(join(to, '.github/workflows'), { recursive: true }); cpSync(new URL('./depot/check.yml', import.meta.url), join(to, '.github/workflows/check.yml')); cpSync(new URL('./depot/check.mjs', import.meta.url), join(to, 'check.mjs'));
  writeFileSync(join(to, 'README.md'), `# Pictures and sounds of OpenFilade

Nothing to work on here. These are copies from \`game/assets\` of the main branch, so that thousands of players can load them from a network that is made for it ([jsDelivr](https://www.jsdelivr.com/)) and not all from GitHub's web pages.

The authors of the recordings and textures are named in [CREDITS.txt](CREDITS.txt), the licence is in [LICENSE.txt](LICENSE.txt). How it works: \`game/tools/depot.mjs\` and \`game/src/depot.js\`. Whether they arrive: [CHECK.md](CHECK.md).
`); console.log(`${n} files in ${to}`);
} else if (what === 'note') {
  if (!/^[0-9a-f]{40}$/.test(to)) { console.log('the commit in full, please: 40 signs'); process.exit(2); } if (!HOME) { console.log('package.json names no repository on GitHub'); process.exit(2); }
  writeFileSync(FILE, JSON.stringify({ at: `https://cdn.jsdelivr.net/gh/${HOME}@${to}/`, files: L }, null, 1) + '\n'); console.log(`site/depot.json: ${n} files, ${HOME}@${to.slice(0, 7)}`);
} else { const D = existsSync(FILE) ? changed(game, JSON.parse(readFileSync(FILE, 'utf8'))) : Object.keys(L); for (const p of D) console.log(p); console.log(`${D.length} of ${n} files are different from those in the depot`); }
