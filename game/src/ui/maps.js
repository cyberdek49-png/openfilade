// Choosing the ground of a battle, for every mode against the computer.
//   maps   the list: a new map from the generator, the maps the player made himself, the prepared ones. The survey sheet on the right shows the entry under the highlight
//   gen    the generator: the sheet is drawn again after every change, exactly as the battle will have it, because it comes from the generator of the battle. Mode 'editor' = the ground for a map that will be changed by hand
// Both keep what is chosen in the setup of the mode (shell.keepSetup) and lead on to the page of the sides.
import { series } from './lang.js';
import { h, pick, btn, fill, put, entry, copyText } from './kit.js';
import { page } from './shell.js';
import { start } from './menu.js';
import { t, has } from './text.js';
import { pcol } from './style.js';
import { PaperMap } from './papermap.js';
import * as M from './modes-def.js';
import { openEditor } from './editor.js';

// model = the finished sheet: then the caption counts the villages that are really on it. Small ground has no room for ten
const villages = (m, model) => model ? model.towns.filter(q => !['city', 'industrial'].includes(q.k)).length : m.towns;
export const factLine = (m, model) => { const f = model ? model.flags.length : M.flagsOf(m); return series([M.valText('theme', m.theme), M.valText('size', m.size).split(/[,，] */)[1], (n => n ? t(n > 1 ? 'map.vn' : 'map.v1', { n }) : t('map.v0'))(villages(m, model)), t(f > 1 ? 'map.fn' : 'map.f1', { n: f })].map(q => String(q || '').replace(/ /g, '\u00a0')) /* a number stays with its word */); };
export const ownMaps = async sh => (await sh.library.list('map').catch(() => [])).filter(e => e.opt?.map?.edits);
const sheet = (sh, s) => new PaperMap({ maker: sh.maker, sides: () => s().teams.map((T, i) => pcol(T.seats.find(q => q.who !== 'open' && q.who !== 'closed')?.color ?? M.sideColour(s(), i))), label: t('setup.map') }), busy = () => ({ texts: { working: t('map.working'), failed: t('map.failed') } });

const vast = id => M.SIZES[M.MAPS[id].size] > 2000;
export function mapsScreen(sh, mode = 'skirmish') {
  let s = sh.setupOf(mode), shown = '', own = [], live = true; const P = start(sh, { id: 'maps', path: t('menu.' + mode), title: t('maps.title'), back: '85.5vh' }), map = sheet(sh, () => s), name = h('h2.su-place'), facts = h('p.su-facts'), list = h('div.mp-list.scr'), ids = Object.keys(M.MAPS).filter(id => !vast(id) || mode === 'skirmish' || mode === 'sandbox') /* two kilometres are for armies, not for a handful of squads */;
  // what an entry would make out of the setup, without touching it
  const mine = id => own.find(e => e.id === id)?.opt.map, of = id => { const q = structuredClone(s); if (mine(id)) M.setOwn(q, mine(id)); else if (id) M.setFixed(q, id); else if (q.fixed || q.map.edits) { q.fixed = ''; delete q.map.edits; q.map.seed = sh.lastSeed ||= M.newSeed(); } return q.map; };
  const show = id => { const m = of(id), k = M.mapKey(m); if (k === shown) return; shown = k; name.textContent = mine(id) ? M.placeOf(m) : id ? M.mapName(id) : t('maps.gen'); const say = q => { facts.textContent = id ? factLine(m, q) : series([M.placeOf(m), factLine(m, q)]); }; map.onmodel = say; say(); map.show(M.mapOpt({ ...m, sides: s.teams.length }), busy()); };
  const go = id => { if (id) { if (mine(id)) M.setOwn(s, mine(id)); else M.setFixed(s, id); sh.keepSetup(s); sh.open('side', mode); } else { s.map = of(''); s.fixed = ''; sh.keepSetup(s); sh.open('gen', mode); } };
  const draw = () => { const last = t('maps.last'), key = M.mapKey(s.map), O = own.map(e => { const on = key === M.mapKey({ ...s.map, ...e.opt.map }), q = entry({ id: e.id, title: e.name, text: factLine(e.opt.map), tag: t(on ? 'maps.last' : 'ed.mine'), go: () => go(e.id), first: on }); q.map = e.id; return q; }), E = id => { const e = entry({ id: id || 'gen', title: id ? M.mapName(id) : t('maps.gen'), text: id ? (has(`fmap.${id}.d`) ? t(`fmap.${id}.d`) : factLine(of(id))) : t('maps.gen.d'), tag: s.fixed === id && !s.map.edits && sh.knows(mode) ? last : id && M.MAPS[id].size !== 'medium' ? M.valText('size', M.MAPS[id].size).split(/[,，] */)[0] : '', go: () => go(id), first: s.fixed === id && !s.map.edits }); e.map = id; return e; }, L = ids.map(E); fill(list, E(''), O, L); const was = [...list.children].find(e => e.dataset.first !== undefined && e.map); show(was?.map || s.fixed); };
  const load = async () => { own = await ownMaps(sh); if (live && own.length) { const c = list.querySelector('.ent.cur')?.map; draw(); if (c !== undefined) { const f = [...list.children].find(e => e.map === c); if (f) sh.focus.set(f, sh.focus.keysUsed); } } };
  const mo = new MutationObserver(() => { const c = list.querySelector('.ent.cur'); if (c) show(c.map); }); mo.observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });
  put(P.el, list, h('aside.mp-map', map.el, name, facts)); draw();
  const ahead = () => sh.maker.ahead(ids.filter(id => !vast(id)).map(id => M.mapOpt({ ...of(id), sides: s.teams.length }))); // the fixed grounds, so that a look at the next one costs no waiting; the very large ones take seconds each and wait until somebody looks at them
  return { el: P.el, title: t('menu.' + mode), show: () => { s = sh.setupOf(mode); map.resize(); draw(); load(); ahead(); }, hide: () => sh.maker.ahead([]), dispose: () => { live = false; sh.maker.ahead([]); mo.disconnect(); map.dispose(); } };
}
// The same list as a small window, for places that have no room for a page of their own (lobby). done({ own: map }) or done({ fixed: id }). more = maps from elsewhere: [{ title, text, tag, map: async () => map options | null }]
export async function pickMap(sh, done, more = []) { const own = await ownMaps(sh); return sh.dialog('pickm', (b, close) => { const E = (title, text, go, tag, first) => entry({ title, text, tag, first, go: () => { close(true); done(go); } }); put(b, h('h2', t('maps.title')), h('div.pk-l.scr', own.map(e => E(e.name, factLine(e.opt.map), { own: e.opt.map }, t('ed.mine'))), more.map(q => entry({ title: q.title, text: q.text, tag: q.tag, go: async () => { close(true); const own = await q.map(); if (own) done({ own }); else sh.toast(t('map.failed'), 'no'); } })), Object.keys(M.MAPS).map((id, i) => E(M.mapName(id), has(`fmap.${id}.d`) ? t(`fmap.${id}.d`) : '', { fixed: id }, '', !i))), h('div.dlg-b', btn(t('cancel'), () => close(null)))); }); }

// The sheet with its name, facts and code, and the rows that change it. s() = the setup, done() is called after every change. Also used by the lobby.
export function mapPanel(sh, { s, extra, done, locked }) {
  const map = sheet(sh, s), name = h('h2.su-place'), facts = h('p.su-facts'), code = h('input.f', { type: 'text', spellcheck: 'false', autocomplete: 'off', maxlength: '20', 'aria-label': t('map.code'), 'data-help': t('map.code.h') }), rows = h('div.su-mrows'); let last = ''; map.onmodel = q => { facts.textContent = factLine(s().map, q); };
  const useCode = () => { const q = s(), m = M.readCode(code.value); if (!m) { if (code.value !== M.mapCode(q.map)) { code.classList.add('bad'); sh.toast(t('map.badcode'), 'no'); } return; } code.classList.remove('bad'); if (M.mapCode(m) === M.mapCode(q.map)) return; const n = m.sides; delete m.sides; Object.assign(q.map, m); q.fixed = M.fixedOf(q.map); const L = M.MODE_LAYOUTS[q.mode].find(l => M.LAYOUTS[l].length === n); if (n !== q.teams.length && L) M.setLayout(q, L); sh.sound('ui_confirm'); code.blur(); done(true); };
  code.addEventListener('enter', useCode); code.addEventListener('change', () => { if (M.readCode(code.value)) useCode(); }); code.addEventListener('blur', () => { if (!M.readCode(code.value)) { code.value = M.mapCode(s().map); code.classList.remove('bad'); } }); code.addEventListener('input', () => { code.classList.remove('bad'); if (code.value.replace(/[^0-9a-z]/gi, '').length === 12 && M.readCode(code.value)) useCode(); }); code.addEventListener('focus', () => code.select()); code.addEventListener('paste', () => setTimeout(useCode, 0));
  const copy = btn(t('copy'), async () => { code.value = M.mapCode(s().map); code.classList.remove('bad'); sh.toast(await copyText(M.mapCode(s().map)) ? t('copied') : M.mapCode(s().map), 'ok'); }, 'soft', { 'data-help': t('map.code.h') });
  const fresh = btn(t('map.new'), () => { M.randomMap(s()); done(true); }, '', { 'data-help': t('map.new.h') }), mix = btn(t('map.mix'), () => { M.randomMap(s(), true); done(true); }, '', { 'data-help': t('map.mix.h') });
  const draw = () => {
    const q = s(), m = q.map, hand = !!m.edits; m.sides = q.teams.length; name.textContent = M.placeOf(m); if (M.mapKey(m) !== last) facts.textContent = factLine(m); codes.hidden = hand; if (document.activeElement !== code) { code.value = M.mapCode(m); code.classList.remove('bad'); } code.disabled = fresh.disabled = mix.disabled = !!locked?.();
    rows.style.setProperty('--n', String(12 + (extra ? 1 : 0))); fill(rows, extra?.() || null, (hand ? ['time', m.theme === 'desert' && 'storm'] : ['type', 'size', 'theme', 'time', 'towns', 'city', 'rivers', 'hills', 'woods', 'flags', 'starts', m.theme === 'desert' && 'storm']).filter(Boolean).map(id => pick({ label: t('row.map.' + id), help: t('row.map.' + id + '.h'), values: M.MAPROWS[id].values, off: !!locked?.(), get: () => m[id], set: v => { M.setMap(q, id, v); done(false); }, text: v => M.valText(id, v) })));
    const k = M.mapKey(m); if (k !== last) { last = k; map.show(M.mapOpt(m), busy()); } else map.paint(); };
  const codes = h('div.su-code', code, copy); return { map, name, facts, code: codes, rows, fresh, mix, draw, dispose: () => map.dispose() };
}

export function generatorScreen(sh, mode = 'skirmish') {
  let s = sh.setupOf(mode); const ed = mode === 'editor', hand = btn(t('ed.byhand'), () => openEditor(sh, { map: { ...s.map, sides: s.teams.length }, mode }), '', { 'data-help': t('ed.byhand.h') }), next = ed ? btn(t('ed.openin'), () => { sh.keepSetup(s); openEditor(sh, { map: { ...s.map, sides: s.teams.length } }, { replace: true, sure: true }); }, 'go', { 'data-first': '' }) : btn(t('next'), () => { sh.keepSetup(s); sh.open('side', mode); }, 'go', { 'data-first': '' });
  const P = page(sh, { id: 'gen', path: ed ? [t('menu.editor')] : [t('menu.single'), t('menu.' + mode)], title: t(ed ? 'ed.new' : 'maps.gen'), sub: t(ed ? 'ed.new.d' : 'maps.gen.d'), foot: [next, ed ? null : hand] });
  const at = () => { const c = sh.focus.cur; return c && Q.rows.contains(c) ? [...Q.rows.children].indexOf(c) : -1; }, Q = mapPanel(sh, { s: () => s, extra: ed ? () => pick({ label: t('ed.sides'), help: t('ed.sides.h'), values: M.MODE_LAYOUTS.editor, get: () => M.layoutOf(s), set: v => { M.setLayout(s, v); after(); }, text: v => t('ed.nsides', { n: M.LAYOUTS[v].length }) }) : null, done: () => after() }), after = () => { const i = at(); sh.keepSetup(s); Q.draw(); if (i >= 0) sh.focus.set(Q.rows.children[Math.min(i, Q.rows.children.length - 1)], sh.focus.keysUsed); old(); }, old = () => { const g = s.fixed === 'green_river'; hand.disabled = g; hand.dataset.help = t(g ? 'ed.byhand.old' : 'ed.byhand.h'); };
  put(P.body, h('div.gn-p2', Q.map.el, h('div.gn-r', Q.name, Q.facts, Q.rows, h('div.gn-b', Q.fresh, Q.mix), Q.code))); Q.draw(); old();
  return { el: P.el, title: t(ed ? 'ed.new' : 'maps.gen'), show: () => { s = sh.setupOf(mode); if (s.map.edits) { delete s.map.edits; sh.keepSetup(s); } Q.map.resize(); Q.draw(); old(); }, dispose: Q.dispose };
}

export const MAPS_CSS = `
.mp-list{position:absolute;left:4.3vw;top:29.8vh;width:52.5vw;max-height:54.6vh;display:grid;grid-template-columns:1fr 1fr;gap:0 3vw;align-content:start}.mp-list .ent{min-height:6.5vh;padding-top:.35vh!important;padding-bottom:.25vh!important}.mp-list .ent-d{margin-top:.2vh;padding-bottom:.5vh}
.mp-map{position:absolute;right:4.5vw;top:14.2vh;width:min(33vw,62vh)}.mp-map .pmap{width:100%!important;height:auto!important;aspect-ratio:1}.mp-map .su-place{margin-top:1.8rem!important}.mp-map .su-facts{margin-top:.5rem!important}
.pg-gen{inset:5vh 0!important;left:max(3vw,calc(50vw - 65vh))!important;right:max(3vw,calc(50vw - 65vh))!important;padding:3rem 3.4rem 2rem!important;background:rgba(11,11,12,.86);border:1px solid var(--line2);border-radius:.6rem}
.pg-gen .pg-body{container-type:size}.gn-p2{height:100%;display:grid;grid-template-columns:min(60cqw,100cqh) minmax(34rem,1fr);gap:3.6rem}.gn-p2 .pmap{width:min(100%,100cqh)!important;height:auto!important}.gn-r{display:flex;flex-direction:column;min-height:0}.gn-r .su-mrows{flex:1;min-height:0;grid-template-columns:1fr;grid-template-rows:repeat(var(--n,12),minmax(2.6rem,5.4rem));grid-auto-rows:minmax(2.6rem,5.4rem);margin:1.2rem -1rem 1.2rem;overflow:auto;scrollbar-width:thin}.gn-r .mrow{min-height:0}.gn-b{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-top:auto}.gn-b .of-btn{min-height:3.4rem;justify-content:center}.gn-r .su-code{flex-direction:row;margin-top:1rem}.gn-r .su-code .of-btn{min-height:3.4rem}
.pickm{width:92rem;max-width:calc(100% - 4rem)!important}.pk-l{max-height:min(56rem,64vh);display:grid;grid-template-columns:1fr 1fr;gap:0 2.4rem;margin:1rem -1rem 0;align-content:start}.pk-l .ent{min-height:0;padding:1rem!important}.pk-l .ent-d{border:0;padding:0}
.su-place{font:400 2.4rem/1.15 var(--block)!important;letter-spacing:.02em;overflow-wrap:anywhere}.su-facts{color:var(--lab);font-size:1.4rem;word-break:keep-all}
`;
