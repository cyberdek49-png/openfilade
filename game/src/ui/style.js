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
// Colour always means something: blue own, red enemy, amber chosen, orange losing / not affordable / warning, green allowed or done, cyan planned, pale yellow refused. Bars of units have the colour of their army: blue West, orange East, green Rebels.
// Things appear at once (at most .15 s fade), nothing bounces.
export const COL = {
  ink: '#0d0c0b', pan: 'rgba(14,13,11,.66)', pan2: 'rgba(11,10,9,.84)', btn: 'rgba(14,13,11,.52)', btn2: 'rgba(0,0,0,.34)', card: '#0b0c0e', cell: 'rgba(58,58,54,.62)', line: 'rgba(222,222,212,.13)', line2: 'rgba(222,222,212,.26)', line3: 'rgba(232,232,224,.52)',
  txt: '#f1f1ee', lab: '#a6a8ac', dim: '#7b7d82', off: '#5b5c60', cream: '#ecd9b4', bar: '#f4f4f1', act: '#e2b872', actbg: 'rgba(74,57,28,.46)',
  own: '#5aa9f7', own2: '#2b66b8', foe: '#ee6a56', foe2: '#a8382a', amb: '#f2a03d', ok: '#62d680', ok2: '#2f8a4c', plan: '#43c3e6', no: '#ead77e', hurt: '#ff7b55', med: '#7fd0b0', neut: '#c9c9c4',
};
export const HEX = Object.fromEntries(Object.entries(COL).filter(([, v]) => v[0] === '#').map(([k, v]) => [k, parseInt(v.slice(1), 16)]));
export const SIDE = { west: '#5aa9f7', east: '#f2894c', rebel: '#62d680' };
// Player colours: players[i].color is an index into this list (or already a css colour)
export const PCOL = ['#5aa9f7', '#ee6a56', '#f2c443', '#5fc470', '#ece7da', '#b487ee', '#f28d3a', '#3fc6bf'];
export const pcol = c => typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : PCOL[Math.abs(c | 0) % PCOL.length]; // the number comes from another computer and lands in a style: nothing but a colour gets through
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
