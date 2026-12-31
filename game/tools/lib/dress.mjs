// What only the pages on the public web site get, written into their head by tools/site.mjs:
//   - a rule for the browser (Content-Security-Policy): nothing runs that is not one of our own files. A name or a line of chat that smuggles in a script would stay a dead piece of text even if we had forgotten to disarm it
//   - the address of the second server for pictures and sounds (src/depot.js), with the files that are different there by now
import { createHash } from 'node:crypto'; import { readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const sha = (b, how = 'hex') => createHash('sha256').update(b).digest(how);

// { 'assets/tex/a.webp': 'sixteen signs' } of all pictures and sounds of a built game
export function prints(game) { const L = {}, go = d => { for (const e of readdirSync(join(game, d), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const p = d + '/' + e.name; if (e.isDirectory()) go(p); else if (/\.(webp|mp3)$/.test(e.name)) L[p] = sha(readFileSync(join(game, p))).slice(0, 16); } }; go('assets'); return L; }
export const changed = (game, J) => Object.entries(prints(game)).filter(([p, h]) => J.files[p] !== h).map(([p]) => p);

const RAW = 'https://raw.githubusercontent.com', put = (html, tags) => { const at = /<meta charset="utf-8">\n?/i.exec(html); if (!at) throw new Error('no <meta charset="utf-8"> in the page'); const i = at.index + at[0].length; return html.slice(0, i) + tags.join('\n') + '\n' + html.slice(i); };
// The scripts inside the page are allowed by their fingerprint, so this has to be the last thing that changes the page
export function guard(html, { connect = [], more = '' } = {}) {
  html = html.replace(/\r\n?/g, '\n'); // git on Windows writes other line ends. A browser takes them back before it computes the fingerprint, so we do the same
  const own = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${sha(m[1], 'base64')}'`);
  return put(html, [`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src ${["'self'", ...own].join(' ')}; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src ${["'self' data: blob:", RAW, ...connect].join(' ')}; object-src 'none'; base-uri 'none'; form-action 'none'${more}">`]);
}
// The page of the game. J = site/depot.json or null
export function dress(html, game, J) {
  const not = J ? changed(game, J) : [], from = J && new URL(J.at).origin; if (J) html = put(html, [`<link rel="preconnect" href="${from}" crossorigin>`, `<meta name="depot" content="${J.at}"${not.length ? ` data-not="${not.join(' ')}"` : ''}>`]); html = put(html, ['<meta name="film" content="../#trailer">']) /* the card for telephones in index.html offers the trailer of the page above */;
  return { html: guard(html, { connect: ['wss:' /* the boards where players meet; anybody may name others */, ...J ? [from] : []] }), not };
}
