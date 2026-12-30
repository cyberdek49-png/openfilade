// Puts a root in front of every selector of a style sheet, so that a class of the menus can never meet a class of the HUD on the same page: scope('.row{..}') -> '.ofs .row{..}'.
// Rules that begin with the root itself, @font-face and @keyframes stay as they are; @media is opened and its rules are treated the same way.
// No sentence of the menus may become smaller than --fmin (shell-css.js), however small the window is: legible('font-size:1.2rem') -> 'font-size:max(1.2rem,var(--fmin))'
export const legible = css => css.replace(/(font-size:|font:[a-z0-9 ]*)(1\.[0-4]\d*rem)/g, '$1max($2,var(--fmin))');
export function scope(css, root = '.ofs') {
  css = css.replace(/\/\*[^]*?\*\//g, ''); let out = '', i = 0; const end = a => { let d = 0; for (let k = a; k < css.length; k++) { if (css[k] === '{') d++; else if (css[k] === '}' && !--d) return k; } return css.length; };
  while (i < css.length) { const a = css.indexOf('{', i); if (a < 0) break; const head = css.slice(i, a).trim(), b = end(a), body = css.slice(a + 1, b); i = b + 1; if (/^@(media|supports|container)/.test(head)) { out += `${head}{${scope(body, root)}}\n`; continue; } if (head[0] === '@') { out += `${head}{${body}}\n`; continue; } out += list(head).map(s => s.startsWith(root) ? s : `${root} ${s}`).join(',') + `{${body}}\n`; }
  return out; }
// commas inside brackets do not separate selectors
const list = s => { const L = []; let d = 0, q = ''; for (const c of s) { if (c === '(') d++; else if (c === ')') d--; if (c === ',' && !d) { L.push(q.trim()); q = ''; } else q += c; } L.push(q.trim()); return L.filter(Boolean); };
