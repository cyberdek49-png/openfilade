// Sheets of paper for the pages about people: the field book of a player, the roll of the season, the charter of an alliance. Same paper as the orders in the headquarters.
//   paper(e, { w, h, seed, folds })  puts paper under an element, once      rankSign(5) -> a small sign for each of the sixteen ranks      SHEET_CSS
import { num } from '../text.js';
import { h } from '../kit.js';
import { paperTexture } from '../papermap.js';

const made = new Map();
export function paper(e, { w = 1200, h: H = 900, seed = 5, folds = [], tint = '#e7ddc5' } = {}) { const k = [w, H, seed, folds, tint].join(); try { if (!made.has(k)) { if (made.size > 5) made.delete(made.keys().next().value); made.set(k, `url(${paperTexture(w, H, { tint, seed, folds }).toDataURL('image/jpeg', .86)})`); } e.style.backgroundImage = made.get(k); } catch { /* then it is a plain sheet */ } return e; }

// Sixteen signs out of four kinds with one to four strokes: bars, angles, lozenges, stars. They are told apart at the size of a letter
const star = (x, y, r) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .44 : r; return (x + Math.cos(a) * q).toFixed(2) + ' ' + (y + Math.sin(a) * q).toFixed(2); }).join('L')}z"/>`, gem = (x, y, r) => `<path d="M${x} ${y - r}l${r * .84} ${r}-${r * .84} ${r}-${r * .84}-${r}z"/>`;
const SPOT = [[[12, 12, 9.4]], [[6.4, 12, 6.2], [17.6, 12, 6.2]], [[12, 6.6, 5.4], [5.9, 17, 5.4], [18.1, 17, 5.4]], [[12, 5, 4.7], [4.9, 12, 4.7], [19.1, 12, 4.7], [12, 19, 4.7]]], FOUR = [[6.4, 6.6, 5.4], [17.6, 6.6, 5.4], [6.4, 17.8, 5.4], [17.6, 17.8, 5.4]];
export function rankSign(i, cls = '') {
  const k = Math.max(0, Math.min(15, i | 0)), n = k % 4 + 1, kind = k >> 2, at = d => Array.from({ length: n }, (_, j) => (j - (n - 1) / 2) * d), solid = L => `<g fill="currentColor" stroke="none">${L.join('')}</g>`;
  const s = kind === 0 ? at(5.4).map(y => `<path d="M3 ${12 + y}h18"/>`).join('') : kind === 1 ? at(4.9).map(y => `<path d="M3 ${15 + y}L12 ${8.6 + y}l9 6.400"/>`).join('') : solid((kind === 3 && n === 4 ? FOUR : SPOT[n - 1]).map(([x, y, r]) => (kind === 2 ? gem : star)(x, y, r)));
  return h('span.rk' + (cls ? '.' + cls : ''), { html: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round">${s}</svg>` });
}

// The printed form that waits for its first entries: numbered lines, as many as there is room for
export const form = (n, cls = '') => h('ol.sh-n' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => h('li', h('i', num(i + 1)))));

export const SHEET_CSS = `
.sh-n{flex:1 1 0;min-height:0;list-style:none;margin:0;padding:0;overflow:hidden}.sh-n[hidden]{display:none!important}.sh-n li{height:3.7rem;padding:0 1.2rem;border-bottom:1px solid rgba(74,56,30,.17);display:flex;align-items:center}.sh-n i{font:400 1.7rem/1 var(--block);font-style:normal;color:rgba(74,56,30,.38)}
.sh-p [data-more]::after{background:#4a3a22;border-color:#4a3a22;color:#f3ead4}
.sh-p{position:relative;color:#2b2317;background:#e7ddc5 center/100% 100%;box-shadow:0 2.200rem 5rem rgba(0,0,0,.6),0 .3rem .8rem rgba(0,0,0,.42);border-radius:.2rem;--ink2:#55482f;--rule:rgba(74,56,30,.3);--dim:#6b5d45;--lab:#574a34;--line:rgba(74,56,30,.3);--act:#7c3d12;--c0:#1d4f8c;--c1:#9a3017;--c2:#22591f}.sh-p [data-o="0"]{--ac:var(--c0)}.sh-p [data-o="1"]{--ac:var(--c1)}.sh-p [data-o="2"]{--ac:var(--c2)}
.sh-p h1,.sh-p h2{color:#241c11}.sh-p .on-cap,.sh-p .sh-c{display:flex;justify-content:space-between;gap:1.6rem;font:400 1.35rem/1.3 "OF Typed","Courier New",STFangsong,FangSong,monospace;letter-spacing:.06em;text-transform:uppercase;color:var(--ink2)}.sh-p .on-none{color:var(--ink2)}.sh-p .on-mk{color:#4f432c}
.sh-t{font-family:"OF Typed","Courier New",STFangsong,FangSong,monospace}.sh-w{font-family:"OF Pencil","Segoe Print","Bradley Hand",KaiTi,STKaiti,cursive;color:#3d3426}
.sh-p .f.cur{background:rgba(74,50,20,.13);color:#241c11}.sh-p .sh-l{padding:.1rem .5rem!important;margin:-.1rem -.5rem;color:#7c3d12!important;font-weight:600;border-radius:.2rem;text-align:left}.sh-p .on-ago{color:inherit}
.rk{display:inline-flex;flex:none;line-height:0}.rk svg{width:2.2rem;height:2.2rem}.rk.big svg{width:3.6rem;height:3.6rem}
.sh-g{display:block;height:.5rem;background:rgba(74,56,30,.2);border-radius:.1rem;overflow:hidden}.sh-g b{display:block;height:100%;background:#54432a}
.ow-sheet{background:radial-gradient(120rem 80rem at 34% 40%,rgba(70,50,30,.32),transparent 70%),linear-gradient(rgba(10,9,8,.5),rgba(10,9,8,.42) 40%,rgba(10,9,8,.66))}
.sd-c{display:flex;flex-direction:column;min-height:0;min-width:0;padding:1.6rem 1.8rem 1.5rem;background:rgba(14,13,12,.84);border:1px solid var(--line);border-radius:.8rem}.sd-b{display:grid;gap:.7rem;margin-top:1rem}.sd-b .of-btn{width:100%;justify-content:flex-start}.sd-c .on-cap+.on-none{padding-top:.7rem}.sd-c>.on-cap:not(:first-child){margin-top:1.6rem;padding-top:1.4rem;border-top:1px solid var(--line)}
`;
