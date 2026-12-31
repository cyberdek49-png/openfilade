// Design system of every OpenFilade screen: colours, type, spacing, scale and the shared building blocks (panel, button, key cap, tab, card, bar, scroll area).
// HOW TO USE IT
//   installStyle()                 once at boot (safe to call again); adds the fonts, the tokens and the shared classes below
//   addCss('menu', `...css...`)    own rules of one screen, added once under that name
//   addCss('cards', CSS, '.hud')   the same, but the rules hold only inside .hud: battle and menus stand in one page and share some short class names
//   setScale(1.2)                  interface size .8 .. 1.4 from the settings; uiPx(n) = n units in CSS pixels right now (for canvases)
//   LENGTHS: 1rem = 10 design pixels of a 1920 x 1080 screen, so 1.2rem is "12 px at Full HD". Use rem for everything except hairlines (1px). Never size text in px. Sentences and values: nothing below 1.15rem. Capital-only labels of the HUD: font-size:var(--t1) (small: names of teams, tags) or var(--t2) (buttons, chips); both stop shrinking at 9 px.
//   ROOM: every screen must work from 1400 x 800 design units upward (that is what 1280 x 720, 1024 x 600 and a 140 % interface leave). 1920 x 1080 gives exactly 1920 x 1080 units, larger screens give more (2560 x 1440: about 2060 x 1160).
//   CANVAS / 3-D code takes colours from COL (css strings) or HEX (numbers for three.js), fonts from FONT(size, weight), player colours from pcol(player.color), the colour of an army from SIDE.west / .east / .rebel.
// LOOK: near-black glass, corners rounded by 4 to 6 units, a hairline border of light grey, no gradients, no bevels, nothing textured. Build cards have the upper right corner cut off.
//   Type is Inter: labels are small capitals-only words, semibold, widely spaced, grey; values stand beside or above them, larger, medium weight, white. Digits always have the same width.
//   The chosen thing of a group (stance, drill, filter) has a pale amber border and amber text (.on). What is merely open (tab) is white with a white line under it.
// Colour always means something: every side has the colour of its army, on the field, in the panels and on the maps alike (blue West, orange East, green Rebels; sideHex in render/warmap.js decides it, and when both sides are the same army one's own is blue and the enemy red), amber chosen, orange losing / not affordable / warning, green allowed or done, cyan planned, pale yellow refused.
// Things appear at once (at most .15 s fade), nothing bounces.
export const COL = {
  ink: '#0d0c0b', pan: 'rgba(14,13,11,.66)', pan2: 'rgba(11,10,9,.84)', btn: 'rgba(14,13,11,.52)', btn2: 'rgba(0,0,0,.34)', card: '#0b0c0e', cell: 'rgba(58,58,54,.62)', line: 'rgba(222,222,212,.13)', line2: 'rgba(222,222,212,.26)', line3: 'rgba(232,232,224,.52)',
  txt: '#f1f1ee', lab: '#a6a8ac', dim: '#7b7d82', off: '#5b5c60', cream: '#ecd9b4', bar: '#f4f4f1', act: '#e2b872', actbg: 'rgba(74,57,28,.46)',
  own: '#5aa9f7', own2: '#2b66b8', foe: '#ee6a56', foe2: '#a8382a', amb: '#f2a03d', ok: '#62d680', ok2: '#2f8a4c', plan: '#43c3e6', no: '#ead77e', hurt: '#ff7b55', med: '#7fd0b0', neut: '#c9c9c4',
};
export const HEX = Object.fromEntries(Object.entries(COL).filter(([, v]) => v[0] === '#').map(([k, v]) => [k, parseInt(v.slice(1), 16)]));
export const SIDE = { west: '#5aa9f7', east: '#f2894c', rebel: '#62d680' };
// The same colour as a ground for white letters. k = how far on the way there; pale() goes the other way, towards white
const DEEP = { [SIDE.west]: '#2b66b8', [SIDE.east]: '#b4541d', [SIDE.rebel]: '#2a7d45' }, two = (a, b, k) => '#' + [1, 3, 5].map(i => { const p = parseInt(a.slice(i, i + 2), 16), q = parseInt(b.slice(i, i + 2), 16); return Math.round(p + (q - p) * k).toString(16).padStart(2, '0'); }).join('');
export const deep = (c, k = 1) => two(c, c === COL.own ? COL.own2 : c === COL.foe ? COL.foe2 : DEEP[c] || two(c, '#000000', .42), k), pale = (c, k = .47) => two(c, '#ffffff', k);
// Player colours: players[i].color is an index into this list (or already a css colour)
export const PCOL = ['#5aa9f7', '#ee6a56', '#f2c443', '#5fc470', '#ece7da', '#b487ee', '#f28d3a', '#3fc6bf'];
export const pcol = c => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : PCOL[Math.abs(c | 0) % PCOL.length]; // the number comes from another computer and lands in a style: nothing but a colour gets through
// More people than colours (more than eight): then a whole side has one colour (sideColour in modes-def.js decides which), and the k-th of its people wears a shade of it. mate = for the viewer's own side: duller, so that he himself stays the brightest.
// The tables were searched so that the first ten of a side differ clearly and no shade of one side comes near one of another: [lightness, share of the colour, turn of the hue -1..1]. A palette for colour blindness only shades a little (setShade), otherwise its sides would run into each other.
const WEAR = [[.72, 1, 0], [.92, .62, -1], [.52, .62, 1], [.64, .62, 1], [.8, .62, 1], [.84, 1.12, -1], [.6, 1.12, -1], [.72, .62, 1], [.68, .8, .5], [.76, .8, .5], [.88, .8, 0], [.56, 1.12, .5], [.76, 1.12, -1], [.6, 1, 1], [.64, 1, 0], [.84, .8, .5], [.8, 1, -1], [.52, 1, -1], [.68, 1.12, -1], [.6, .62, 0]];
const MATE = [[.6, .6, 0], [.5, .4, 1], [.68, .4, 1], [.65, .95, 1], [.53, .8, -1], [.56, .95, 1], [.65, .6, -1], [.56, .4, -.5], [.68, .95, -1], [.62, .95, -.5], [.5, .8, .5], [.62, .4, 1], [.68, .8, .5], [.59, .8, .5], [.53, .6, 1], [.68, .6, 0], [.56, .95, -.5], [.65, .4, 0], [.65, .8, -.5], [.59, .4, .5]];
const TURN = h => h > 3.6 ? [28, 30] : h < .8 ? [26, 6] : h < 1.25 ? [14, 14] : h < 2 ? [6, 16] : [14, 26], shades = new Map(); let much = 1; // how far a hue may turn towards its neighbours: blue, red, orange, yellow, green
export const setShade = v => { much = v; shades.clear(); };
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
const lch = h => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b), A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s; return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)]; };
const css = (L, C, h) => { for (let c = C; ; c -= .004) { const a = Math.max(0, c) * Math.cos(h), b = Math.max(0, c) * Math.sin(h), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3, q = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => gam(Math.max(0, v))); if (c <= 0 || q.every(v => v < 1.002)) return '#' + q.map(v => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join(''); } };
export function shade(c0, k = 0, mate = false) { // c0: number of a colour, or '#rrggbb'
  const own = pcol(c0), id = own + mate; let L = shades.get(id); if (!L) {
    const [l0, C, h] = lch(own), at = ([l, s, t]) => much < 1 ? [l0 + (l - .72) * much, C * (1 - (1 - Math.min(1, s)) * much * 2), h] : [l, C * s, h + t * TURN((h + 6.2832) % 6.2832)[t < 0 ? 0 : 1] * Math.PI / 180], near = q => Math.hypot(q[0] - l0, q[1] * Math.cos(q[2]) - C * Math.cos(h), q[1] * Math.sin(q[2]) - C * Math.sin(h)) < .05;
    if (mate) L = MATE.map(q => css(...at(q))); else { const A = WEAR.slice(1).map(at); L = [own, ...A.filter(q => !near(q)).map(q => css(...q)), ...A.filter(near).map(q => css(...q))]; } shades.set(id, L); } // the first wears the colour itself, and what comes close to it is worn last
  return L[k % 20];
}
export const crowded = teams => teams.reduce((n, T) => n + (T.seats || T.players).length, 0) > 8;
// The k-th person of side i before and after a battle (setup, lobby, loading, report): his colour, in a crowd his shade of it. During a battle: Hud.playerColor
export const wear = (teams, i, k = 0) => { const c = (teams[i].seats || teams[i].players)[k]?.color ?? i; return crowded(teams) ? shade(c, k) : pcol(c); };
export const FAMILY = '"Inter OF","Inter","Helvetica Neue",Arial,system-ui,sans-serif';
export const FONT = (size, weight = 600) => `${weight} ${size}px ${FAMILY}`;

// One variable file per alphabet. The shapes with feet of I and 1 (features cv08 and tnum) keep "11 MINES" readable at small sizes.
const face = ext => `@font-face{font-family:"Inter OF";font-weight:400 800;font-display:block;src:url("${ASSETS}fonts/inter${ext ? '-ext' : ''}.woff2") format("woff2");unicode-range:${ext ? 'U+0100-0130,U+0132-0151,U+0154-02BA,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20BF' : 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2199,U+2212,U+2215,U+221E,U+2248,U+2260,U+2264-2265,U+25B2,U+25B6,U+25BC,U+25C0,U+2713,U+2717'}}`;
let ASSETS = 'assets/';
export const assetUrl = p => ASSETS + p;

const base = () => `
:root{${Object.entries(COL).map(([k, v]) => `--${k}:${v}`).join(';')};--side:${SIDE.west};--gap:.7rem;--cut:1rem;--caps:.11em;--r:.5rem;--t1:max(1rem,9px);--t2:max(1.08rem,9.6px);--t3:max(1.15rem,9px);--t4:max(1.2rem,9px)}
html{font-size:10px}
.of,.of *{box-sizing:border-box}
.of{font:500 1.3rem/1.35 ${FAMILY};color:var(--txt);font-variant-numeric:tabular-nums;font-feature-settings:"cv08";-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.of button{font:inherit;color:inherit;letter-spacing:inherit;background:none;border:0;padding:0;margin:0;text-align:inherit;cursor:pointer;border-radius:0}
.of input,.of textarea{font:inherit;color:var(--txt);background:rgba(8,8,7,.6);border:1px solid var(--line2);border-radius:.4rem;padding:.6rem .8rem;outline:none;user-select:text;-webkit-user-select:text}
.of input:focus,.of textarea:focus{border-color:var(--act)}
.of button:focus-visible,.of [tabindex]:focus-visible{outline:1px solid var(--act);outline-offset:1px}
.of svg{display:block;fill:currentColor}
/* text levels */
.of-cap{font-size:1.15rem;font-weight:600;letter-spacing:var(--caps);text-transform:uppercase;color:var(--lab);font-feature-settings:"cv08","case"}
.of-tiny{font-size:1.15rem;font-weight:500;color:var(--dim)}
.of-body{font-size:1.3rem;font-weight:450;color:#cfcfca;line-height:1.42}
.of-name{font-size:1.6rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase;line-height:1.15}
.of-num{font-size:1.5rem;font-weight:550;letter-spacing:0;line-height:1}
.of-dim{color:var(--dim)}.of-lab{color:var(--lab)}.of-own{color:var(--own)}.of-foe{color:var(--foe)}.of-amb{color:var(--amb)}.of-ok{color:var(--ok)}.of-act{color:var(--act)}
.of-cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
/* panels: .of-pan see-through (squad card, order bar), .of-pan2 dense (resources, build cards, tooltips). The hairline is brightest at the upper left corner. */
:where(.of-pan,.of-pan2){position:relative}
.of-pan,.of-pan2{border-radius:var(--r);background:var(--pan)}
.of-pan2{background:var(--pan2)}
.of-pan::before,.of-pan2::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;background:linear-gradient(135deg,rgba(236,236,228,.5),rgba(228,228,218,.17) 9rem,rgba(228,228,218,.13));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);pointer-events:none}
.of-sep{height:1px;background:var(--line)}
/* buttons: dark glass with a hairline, .soft inside a panel, .on = chosen (amber), .go = the one main action of a screen, .off or disabled = not possible now */
.of-btn{position:relative;display:inline-flex;align-items:center;gap:.8rem;min-height:2.75rem;padding:0 1.1rem!important;background:var(--btn)!important;border:1px solid var(--line2)!important;border-radius:var(--r)!important;color:#e6e6e2;font-weight:600!important;font-size:1.2rem!important;letter-spacing:var(--caps)!important;text-transform:uppercase;white-space:nowrap}
.of-btn.soft{background:var(--btn2)!important;border-color:rgba(222,222,212,.17)!important}
.of-btn:hover{background:rgba(66,65,60,.66)!important;border-color:var(--line3)!important;color:#fff}
.of-btn:active{background:rgba(92,90,82,.72)!important}
.of-btn.on{color:var(--act);border-color:var(--act)!important;background:var(--actbg)!important}.of-btn.on:hover{color:#f6d79c;background:rgba(98,76,38,.6)!important}
.of-btn.go{background:var(--act)!important;border-color:var(--act)!important;color:#1b150b;font-weight:700!important}.of-btn.go:hover{background:#f2ce8d!important;color:#000}
.of-btn[disabled],.of-btn.off{color:var(--off);cursor:default;background:rgba(14,13,11,.36)!important;border-color:var(--line)!important}
/* key cap */
.of-key{display:inline-flex;align-items:center;justify-content:center;min-width:1.75rem;height:1.75rem;padding:0 .4rem;font-size:1.15rem;font-weight:600;letter-spacing:0;line-height:1;color:#cfd0d2;background:rgba(8,8,8,.42);border:1px solid var(--line2);border-radius:.35rem;text-transform:uppercase;white-space:nowrap}
/* setting or fact row: grey label left, white value right */
.of-row{position:relative;display:flex;align-items:baseline;justify-content:space-between;gap:1.2rem;padding:.35rem 0;font-size:1.3rem}
.of-row>:first-child{color:var(--lab)}.of-row>:last-child{font-weight:600;color:var(--txt);text-align:right}
.of-row.hot{cursor:pointer;padding-left:.9rem;padding-right:.9rem;border-radius:.4rem}.of-row.hot:hover{background:rgba(120,118,108,.24)}.of-row.hot:hover>*{color:#fff}
/* tabs: one icon or word each, the open one white with a white line inside its lower edge */
.of-tabs{display:flex;gap:.8rem}
.of-tab{position:relative;flex:1;display:flex!important;align-items:center;justify-content:center;height:3.9rem;background:var(--pan2)!important;border:1px solid rgba(222,222,212,.16)!important;border-radius:.4rem!important;color:#8f9299!important}
.of-tab:hover{color:#e4e4e2!important;border-color:var(--line2)!important;background:rgba(44,43,40,.86)!important}
.of-tab.on{color:#fff!important;border-color:rgba(226,226,218,.46)!important;background:rgba(21,21,20,.9)!important}.of-tab.on::after{content:"";position:absolute;left:16%;right:16%;bottom:0;height:.22rem;background:#f1f1ee}
/* card with the cut corner; .hot raises, .on = armed (amber), .poor = not affordable, .lock = locked */
.of-card{position:relative;display:block;background:var(--card)!important;clip-path:polygon(.2rem 0,calc(100% - var(--cut)) 0,100% var(--cut),100% calc(100% - .2rem),calc(100% - .2rem) 100%,.2rem 100%,0 calc(100% - .2rem),0 .2rem)}
/* thin bar: <i class="of-bar"><b style="width:40%"></b></i>; .side has the colour of the army (set --side on a parent) */
.of-bar{display:block;position:relative;height:.28rem;background:rgba(255,255,255,.15);overflow:hidden}.of-bar>b{display:block;position:absolute;inset:0 auto 0 0;background:var(--bar)}
.of-bar.side>b{background:var(--side)}.of-bar.own>b{background:var(--own)}.of-bar.foe>b{background:var(--foe)}.of-bar.amb>b{background:var(--amb)}.of-bar.act>b{background:var(--act)}.of-bar.ok>b{background:var(--ok)}.of-bar.plan>b{background:var(--plan)}.of-bar.hurt>b{background:var(--hurt)}
/* scroll area */
.of-scroll{overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:rgba(222,222,212,.35) transparent;overscroll-behavior:contain}
.of-hide{display:none!important}
@media (prefers-reduced-motion:reduce){.of *{animation-duration:.01s!important;transition-duration:.01s!important}}
`;

let scale = 1, factor = 1, auto = true; const subs = new Set();
// Interface size for a window: at Full HD exactly 1. Above it grows more slowly than the screen, so that big screens show more battlefield; below it shrinks more slowly than the window, so that text stays readable without covering the field; never larger than what fits the smallest layout (1400 x 800 units).
export function fit(w, h, s = scale) { const b = Math.min(w / 1920, h / 1080), f = Math.pow(b, b >= 1 ? .75 : .52); return Math.max(.5, Math.min(f * s, w / 1400, h / 800)); }
function apply() { if (!auto) return; const f = fit(innerWidth, innerHeight); if (Math.abs(f - factor) < .001 && document.documentElement.style.fontSize) return; factor = f; document.documentElement.style.fontSize = (10 * f).toFixed(3) + 'px'; for (const fn of subs) fn(f); }
export function setScale(s) { scale = Math.min(1.4, Math.max(.8, +s || 1)); apply(); }
export const uiPx = n => n * factor;                 // design pixels -> css pixels
export const uiFactor = () => factor;
export function onScale(fn) { subs.add(fn); return () => subs.delete(fn); }

const done = new Set();
// The condition goes to the end of every selector, in front of ::before and the like. :where() adds no weight, so which of two rules wins stays as it was
const inside = (css, root) => css.replace(/\/\*[^]*?\*\//g, '').replace(/(^|[{}])\s*([^{}@]+)\{/g, (m, a, s) => /^(\d|from\b|to\b)/.test(s) ? m : a + s.split(/,(?![^(]*\))/).map(q => { q = q.trim(); const i = q.indexOf('::'); return (i < 0 ? q : q.slice(0, i)) + `:where(${root},${root} *)` + (i < 0 ? '' : q.slice(i)); }).join(',') + '{');
export function addCss(id, css, root) { if (done.has(id)) return; done.add(id); const s = document.createElement('style'); s.dataset.of = id; s.textContent = root ? inside(css, root) : css; document.head.append(s); }
export function installStyle({ assets } = {}) { if (assets !== undefined) ASSETS = assets; if (!done.has('base')) { addCss('font', face(0) + face(1)); addCss('base', base()); addEventListener('resize', apply); } apply(); }
