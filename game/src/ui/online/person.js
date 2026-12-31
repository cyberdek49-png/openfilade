// The card of one person: who he is, what he has done, and what one can do with him. It comes from everywhere where a name can be pressed: hall, lobby, lists, news.
//   personCard(sh, V, key or person, [{ text, go, bad }])      the buttons above the usual ones belong to the page that opens it (send away, move to the other side)
//   dossier(p, now)  the same facts as a list of [word, value], for the lobby and the page of a player
import { tags } from './war.js';
import { h, btn, fill, html } from '../kit.js';
import { icon } from '../icons.js';
import { deedButton } from './ring.js';
import { t, num } from '../text.js';
import { series } from '../lang.js';
import { badge } from './emblem.js';
import { ago, armyName, bdi, crest, dateOf, rankName } from './parts.js';
import { talkBox } from './talk.js';
import { hourOf, onWall } from './roll.js';

export const share = p => p.battles ? Math.round(p.won / p.battles * 100) : 0;
export const dossier = (p, now) => p.plain ? [] : [['battles', num(p.battles)], ['won', p.battles ? `${num(p.won)} (${share(p)} %)` : '0'], ['points', num(p.points)], ['rating', p.battles ? num(Math.round(p.rating)) : '–'], ['place', p.place > 0 ? num(p.place) : '–'], ['since', p.since ? ago(now, p.since) : '–']];
// name, four letters, alliance, rank in one head
export const head = (p, cls = '') => h('div.pc-h' + (cls ? '.' + cls : ''), badge(p.emblem, 'big'), h('div', h('h2', bdi(p.name), p.mark ? h('i.on-mk', '#' + p.mark) : null), h('p.pc-r', series([p.rank && !p.plain ? rankName(p.rank.id) : null, p.trust >= 0 && !p.plain ? t('on.p.' + p.trust) : null].filter(Boolean))), p.ally || p.army >= 0 ? h('p.pc-a', { 'data-o': String(p.army ?? -1) }, p.army >= 0 ? [crest(p.army), h('span', armyName(p.army))] : null, p.ally ? h('span', h('i.on-tag', bdi(tags.of(p.ally))), bdi(p.ally.name)) : null) : null));

// What two people have written to each other, and room for one more line: sealed for the other one, it waits on the boards until he comes, for 14 days at the most. null where nobody can write: in a version without letters, to oneself, before one is in; hidden towards somebody who is neither a friend nor has fought with one
export const stamp = (at, now) => (onWall(at).toDateString() === onWall(now).toDateString() ? hourOf(at) : dateOf(at, true));
export function letters(sh, V, key) {
  if (!V?.W.mayWrite || !V.W.lines || key === V.keys.me || V.step !== 'in') return null; let was = 0;
  const box = talkBox(sh, { V, max: 200, place: t('on.p.write'), none: '', send: async x => { const r = await V.write(key, x); if (r.ok) draw(); return r.ok ? '' : r.why; } }), seal = h('p.pc-s'), el = h('div.pc-l', box.el, seal); box.input.dataset.quiet = ''; /* the card is opened to look, not to write: the first press belongs to its first button */
  const draw = () => { const now = V.now(), M = V.W.mayWrite(key, now), L = V.W.lines(now, key), no = M.ok || ['born', 'offline'].includes(M.why) ? '' : M.why; el.hidden = no === 'blocked' || no === 'stranger' && !L.length; if (el.hidden) return; el.classList.toggle('none', !L.length); if (L.length !== was) { was = L.length; box.set(L.slice(-40).map(l => ({ ...l, own: l.mine, name: l.mine ? V.me?.name || '' : l.name, when: stamp(l.at, now) }))); } box.shut(!!no); const s = [no ? t('on.say.' + no) : M.sure === false ? t('on.p.unsure') : '', t('on.p.seal')].filter(Boolean).join(' '); if (seal.textContent !== s) seal.textContent = s; if (L.some(l => !l.mine && !l.read) && document.visibilityState !== 'hidden') { V.W.readLines?.(key); V.tell('post'); } };
  const off = V.on(D => { if (D.has('post') || D.has('people') || D.has('line')) draw(); }); V.reading = key; draw(); return { el, close() { off(); if (V.reading === key) V.reading = ''; } };
}

export function personCard(sh, V, who, own = []) {
  const p0 = typeof who === 'string' ? V?.W.person(who, V.now()) : who; if (!p0) return Promise.resolve(null); const key = p0.key; if (key && !p0.plain) V?.W.see?.('person', key); let post = null;
  const shown = sh.dialog('pers', (b, close) => { post = own.length || p0.plain || !key ? null : letters(sh, V, key);
    const get = () => (key && !p0.plain && V?.W.person(key, V.now())) || p0, draw = () => {
      const p = { ...get(), name: p0.name, twin: true }, me = V && key === V.keys.me, now = V ? V.now() : Date.now() / 1000, D = dossier(p, now), set = (which, yes) => { V.mark(which, key, yes); draw(); };
      fill(b, head(p), own.length || me || !V ? null : deedButton(sh, V, get(), () => close(true)), p.motto ? h('p.pc-m', bdi(p.motto)) : null, D.length ? h('dl.pc-d', D.map(([k, v]) => h('div', h('dt', t('on.p.' + k)), h('dd', v)))) : h('p.on-none', t('on.p.plain')), p.own?.battles > p.battles ? h('p.pc-o', t('on.p.own', { n: num(p.own.battles) })) : null, p.left > 0 ? h('p.pc-o', t(p.left > 1 ? 'on.p.leftn' : 'on.p.left1', { n: p.left })) : null, post?.el,
        own.length ? h('div.pc-b', own.map(o => btn(o.text, () => { close(true); o.go(p); }, o.bad ? 'bad' : ''))) : null,
        me || !key || !V ? null : h('div.pc-b', h('button.of-btn.soft.f' + (p.friend ? '.pc-y' : ''), { 'aria-pressed': String(!!p.friend), 'data-help': t(p.friend ? 'on.p.unfriend' : 'on.p.friend.h'), onclick: () => set('friend', !p.friend) }, p.friend ? html(icon('check')) : null, t(p.friend ? 'on.p.isfriend' : 'on.p.friend')), btn(t(p.muted ? 'on.p.unmute' : 'on.p.mute'), () => set('mute', !p.muted), 'soft', { 'data-help': t('on.p.mute.h') }), btn(t(p.blocked ? 'on.p.unblock' : 'on.p.block'), async () => { if (p.blocked) { set('block', false); return; } close(true); if (await sh.ask({ title: t('on.p.block.t', { name: p.name }), text: t('on.p.block.d'), yes: t('on.p.block'), bad: true })) { V.mark('block', key, true); sh.toast(t('on.p.blocked', { name: p.name })); } }, 'soft'), btn(t('on.p.report'), () => { close(true); report(sh, V, p); }, 'soft')),
        h('div.dlg-b', sh.knowsPage('me') && key && V && !p.plain ? btn(t('on.p.page'), () => { close(true); sh.open('me', key); }) : null, btn(t('close'), () => close(null), '', { 'data-first': '' })));
    }; draw();
  }); Promise.resolve(shown).finally(() => post?.close()); return shown;
}
export const REASONS = ['foul', 'spam', 'name', 'cheat'];
export function report(sh, V, p, line = '') { return sh.dialog('pers', (b, close) => fill(b, h('h2', t('on.r.t', { name: p.name })), h('p', t('on.r.d')), h('div.pc-w', REASONS.map(k => btn(t('on.r.' + k), async () => { close(true); const r = await V.say('report', { who: p.key, why: k, line: String(line).slice(0, 200) }); sh.toast(t(r.ok ? 'on.r.done' : 'on.say.' + (r.why === 'born' ? 'born' : 'offline')), r.ok ? 'ok' : 'no'); }))), h('div.dlg-b', btn(t('cancel'), () => close(null), '', { 'data-first': '' })))); }

export const PERSON_CSS = `
.pers{width:62rem}.pc-h{display:grid;grid-template-columns:auto minmax(0,1fr);gap:1.8rem;align-items:center}.pc-h h2{font-size:2.3rem!important;font-weight:600;line-height:1.15;margin:0!important;overflow-wrap:anywhere}.pc-r{margin:.35rem 0 0!important;font-size:1.4rem;color:var(--lab)}.pc-a{display:flex;align-items:center;gap:.6rem;margin:.55rem 0 0!important;font-size:1.4rem;color:var(--ac)}.pc-a>span+span:not(.on-crest){margin-left:.6rem;color:var(--txt)}.bdg.big svg{width:8rem;height:8rem}.pers [data-o="0"]{--ac:#6fb3f7}.pers [data-o="1"]{--ac:#f2894c}.pers [data-o="2"]{--ac:#62d680}
.pc-m{margin:1.4rem 0 0!important;font-size:1.5rem;font-style:italic;color:#d9d2c2}.pc-d{display:grid;grid-template-columns:repeat(3,1fr);gap:1.2rem 1.6rem;margin:1.6rem 0 0;padding:1.4rem 0;border:solid var(--line);border-width:1px 0}.pc-d dt{font-size:1.2rem;color:var(--dim)}.pc-d dd{margin:.1rem 0 0;font-size:1.6rem;font-weight:600;font-variant-numeric:tabular-nums}.pc-o{margin:.9rem 0 0!important;font-size:1.3rem;color:var(--dim)}.pc-y{display:inline-flex!important;align-items:center;gap:.6rem;color:var(--ok)!important}.pc-y .ic{width:1.6rem;height:1.6rem}.pc-b{display:flex;flex-wrap:wrap;gap:.8rem;margin-top:1.4rem}.pc-l{margin-top:1.4rem}.pc-l[hidden]{display:none}.pc-l .tk-l{max-height:min(16rem,24vh)}.pc-l.none .tk-b{display:none}.pc-s{margin:.6rem 0 0!important;font-size:1.2rem!important;line-height:1.4;color:var(--dim)!important}.pc-w{display:grid;gap:.6rem;margin:1.2rem 0 0}.pc-w .of-btn{justify-content:flex-start}
`;
