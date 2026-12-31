// After a battle of the online world: who has signed it, whether it counts, and what it has brought. A block on the end screen that goes on changing while the pages of the others answer (battle.js; the rules are in src/world/witness.js and front.js).
//   afterBattle(sh) -> { el, dispose } | null       null = nothing of the online world was in this battle, the end screen stays as it is
//   who(sh, i, late) -> { tag, army, mark, rank: name of it, face: his emblem as HTML of our own } | null: the i-th player of the running battle in the online world; late = the entry of w.roll.late, when somebody else has taken the seat over
//   unsigned(sh) -> '' or a sentence for the HUD: somebody's game signs nothing. Asked once, in the third minute (hud.js, signs). Names in it are safe to be put into HTML
import { h, fill } from '../kit.js';
import { esc } from '../dom.js';
import { t, num, has } from '../text.js';
import { series } from '../lang.js';
import { rankOf } from '../../world/rank.js';
import { EDGE } from './frontdraw.js';
import { FrontMap, gripOf } from './frontmap.js';
import { ARMY, made } from './war.js';
import { badge } from './emblem.js';
import { bdi, keyed, rankName, rich } from './parts.js';

const plus = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '\u00b1') + num(Math.abs(n)), names = L => h('span', L.filter(Boolean).flatMap((n, i) => [i ? ', ' : null, bdi(n)]));

// Who the i-th player of the running battle is in the online world, or null (no battle that counts, or he has no name there). For the table of players; looked up again every ten seconds
const faces = new WeakMap(); export function who(sh, i, late) { const V = made(sh), W = V?.battle?.opt?.war, r = late ? late.who : W?.who?.[i]; if (!W || !r) return null; if (late) i += '.' + r[0]; let M = faces.get(W); if (!M || Date.now() - M.t > 1e4) faces.set(W, M = Object.assign(new Map(), { t: Date.now() })); if (!M.has(i)) { const p = V.W.person(r[0], V.now()); M.set(i, p ? { tag: p.ally?.tag || '', army: p.army, mark: p.mark || '', rank: p.battles > 0 && p.rank ? rankName(p.rank.id) : '', face: p.emblem ? badge(p.emblem, 'sml').outerHTML : '' } : null); } return M.get(i); }
export function unsigned(sh) { const Z = made(sh)?.battle?.state(), L = Z && !Z.why ? Z.names.filter(Boolean) : []; return L.length ? t(Z.front >= 0 ? 'on.e.hud' : 'on.e.hud0', { n: series(L.map(esc)) }) : ''; }

// What the battle that loads is about, or null when it lies on no front: { title, roles: for each side the key of 'attack' or 'defence', say: what it moves }
export function before(sh, opt) {
  const q = opt?.setup?.sector; if (!opt?.net || !(q?.id >= 0) || opt.teams?.length !== 2) return null; const V = made(sh), F = V?.front, S = F?.season === q.season ? F.sectors[q.id] : null, A = opt.teams.map(T => ARMY.indexOf(T.faction)), own = S && A.includes(S.own) ? S.own : A[1] /* a lobby puts the owner there */, n = Math.max(2, opt.teams.flatMap(T => T.players).filter(p => p.net).length), g = S ? gripOf(S) : 0, m = S && F.day >= 0 ? V.worth(q.id, n, A.find(a => a !== own)) : 0;
  return { title: t('on.b.title', { s: q.name || S?.name || '' }), roles: A.map(a => (a === own ? 'on.b.hold' : 'on.b.attack')), say: !S ? '' : F.day < 0 ? '' : m ? t(S.hot ? 'on.b.stake2' : 'on.b.stake', { s: S.name, g, n, m: num(Math.round(m)) }) + ' ' + t('on.b.stake.at') : t('on.b.worth0') + '.' };
}

export function afterBattle(sh) {
  const V = made(sh), first = V?.battle?.state(); if (!first || first.why === 'none' && V.step !== 'in') return null;
  const map = h('div.af-m', { hidden: true }), title = h('h2'), say = h('p.af-s'), dots = h('div.af-d', { 'aria-hidden': 'true' }), grip = h('div.af-g'), nums = h('div.af-n'), notes = h('ul.af-h'), el = h('aside.af', { 'aria-live': 'polite' }, h('div.af-c', t('on.e.t')), map, title, say, dots, grip, nums, notes); let F = null, wide = null;
  // what is said about it as long as there is no result: [sentence, does it count]
  const word = Z => Z.why ? [t(has('on.e.' + Z.why) ? 'on.e.' + Z.why : 'on.e.why'), 'no'] : Z.short ? [t('on.e.short'), 'no'] : Z.fail === 'unsigned' ? [rich('on.e.unsigned', { n: names(Z.names) }), 'no'] : Z.fail ? [t('on.e.fail'), 'no'] : Z.brief ? [t('on.e.brief'), 'no'] : Z.done ? [t('on.e.told'), 'ok'] : [t('on.e.signed', { n: Z.signed, m: Z.of }), ''];
  // Somebody who came into the running battle: he helped out for less than three quarters of it (points for his time, neither won nor lost), or he was there nearly from the beginning
  const later = B => B.came >= 0 ? t(!B.guest ? 'on.e.came' : B.points > 0 ? 'on.e.guest' : 'on.e.guest0', { n: Math.max(1, B.came) }) : '';
  const draw = () => {
    const Z = V.battle.state(); if (!Z) return; const B = Z.brought, f = B?.front, id = f ? f.sector : Z.why ? -1 : Z.front, S = id >= 0 ? V.front.sectors[id] : null, [text, tone] = B ? [f ? f.fell ? t('on.e.now.' + ARMY[f.army]) : f.by ? t(f.by < 0 ? 'on.e.less' : 'on.e.more', { n: num(Math.max(1, Math.round(Math.abs(f.by)))) }) : t('on.e.still') : S && !B.guest ? t(B.won ? 'on.e.stays' : 'on.e.draw') : later(B), 'ok'] : word(Z);
    el.dataset.s = tone; keyed(title, [id, f?.fell].join(), () => { title.textContent = S ? f?.fell ? t('on.e.fell', { s: S.name }) : S.name : ''; }); fill(say, text); keyed(dots, B || Z.why || Z.short || Z.fail ? '' : [Z.signed, Z.of].join(), () => fill(dots, B || Z.done || Z.of > 40 ? null : Array.from({ length: Z.of }, (_, i) => h('i' + (i < Z.signed ? '.on' : '')))));
    // the piece of the front around the sector: at first as it was, then as it is now
    if (S) { map.hidden = false; if (!F) { F = new FrontMap({ small: true, view: { x: S.x + EDGE, y: S.y + EDGE, z: 3 } }); map.append(F.el); (wide = new ResizeObserver(() => F.size())).observe(map); } if (F.is !== id) { F.is = id; Object.assign(F.view, { x: S.x + EDGE, y: S.y + EDGE }); } F.show(V.front, { army: V.army(), now: V.now() }); F.pick(id); }
    keyed(grip, f && !f.fell && S ? [f.by, S.grip].join() : '', () => { if (!f || f.fell || !S || !f.by) { fill(grip); return; } const now = gripOf(S), was = Math.min(100, Math.max(1, Math.round(S.grip - f.by))), a = Math.min(now, was), b = Math.max(now, was); fill(grip, h('i', { 'data-o': String(S.own) }, h('b', { style: { width: a + '%' } }), h('u' + (now > was ? '.up' : ''), { style: { left: a + '%', width: b - a + '%' } })), h('span', t('on.e.grip', { a: was, b: now }))); });
    const me = V.me; keyed(nums, B ? [B.points, B.rating, me?.points].join() : '', () => { if (!B) { fill(nums); return; } const R = me?.rank, up = R && rankOf(Math.max(0, me.points - B.points)).i < R.i; fill(nums, h('div', h('b', plus(B.points)), h('small', t('on.b.q.p'))), h('div', h('b' + (B.rating < 0 ? '.less' : ''), plus(B.rating)), h('small', t('on.b.q.r'))), R ? h('div.af-r' + (up ? '.up' : ''), h('b', rankName(R.id)), h('small', up ? t('on.e.rank') : R.next ? t('on.e.next', { n: num(R.next - me.points) }) : t('on.e.top')), h('i', h('u', { style: { width: Math.round(R.part * 100) + '%' } }))) : null); });
    keyed(notes, B ? [B.weight, B.part, B.humans, B.fresh, B.came, B.guest].join() : '', () => fill(notes, B ? [B.came >= 0 && (f || S && !B.guest) ? h('li', later(B)) : null, B.part < 1 ? h('li', t('on.e.part', { n: Math.round(B.part * 100) })) : null, B.weight < 1 ? h('li', t('on.e.half')) : null, !B.humans ? h('li', t('on.e.bots')) : B.fresh < .99 ? h('li', t('on.e.again', { n: Math.round(B.fresh * 100) })) : null] : null));
  };
  const off = V.on(D => { if (['battle', 'front', 'me', 'ranks'].some(k => D.has(k))) draw(); }); draw();
  return { el, dispose: () => { off(); wide?.disconnect(); F?.dispose(); } };
}

export const AFTER_CSS = `
.af{position:absolute;right:5.6vw;bottom:calc(max(8.4vh,5.6rem) + 4.5vh);width:40rem;padding:1.4rem 1.6rem 1.5rem;background:rgba(10,10,11,.88);border:1px solid var(--line);border-radius:.6rem;opacity:0;transform:translateY(1rem);transition:opacity .6s .2s,transform .6s .2s}.en.s3 .af{opacity:1;transform:none}
.af-c{font-size:1.15rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#a9a599}.af-m{position:relative;height:18rem;margin-top:1.1rem;overflow:hidden;border-radius:.3rem;background:#cfc3a8}.af-m[hidden]{display:none}
.af h2{margin:1.3rem 0 0!important;font:400 2.1rem/1.2 var(--block);letter-spacing:.03em;text-transform:uppercase;color:#f6f1e4}.af h2:empty,.af-s:empty,.af-d:empty,.af-g:empty,.af-n:empty,.af-h:empty{display:none}.af-s{margin:.7rem 0 0!important;font-size:1.5rem;line-height:1.42;color:#e2dccd}.af h2:not(:empty)+.af-s{margin-top:.2rem!important}.af[data-s=no] .af-s{color:#edc79a}
.af-d{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.9rem}.af-d i{width:1rem;height:.5rem;border-radius:.1rem;background:rgba(255,255,255,.16);transition:background .3s}.af-d i.on{background:var(--ok,#7fbf7a)}
.af-g{display:flex;align-items:center;gap:1.2rem;margin-top:.9rem;font-size:1.3rem;color:var(--lab);white-space:nowrap}.af-g i{position:relative;flex:1;height:.6rem;border-radius:.2rem;overflow:hidden;background:rgba(255,255,255,.13)}.af-g i b,.af-g i u{position:absolute;top:0;bottom:0;left:0}.af-g i[data-o="0"] b{background:#4d8fe0}.af-g i[data-o="1"] b{background:#e0603f}.af-g i[data-o="2"] b{background:#4fae58}.af-g i u{background:repeating-linear-gradient(115deg,#f3ead6 0 .3rem,rgba(243,234,214,.35) .3rem .6rem)}.af-g i u.up{background:#f3ead6}
.af-n{display:flex;gap:2.2rem;margin-top:1.3rem;padding-top:1.2rem;border-top:1px solid var(--line)}.af-n b{display:block;font-size:2.1rem;line-height:1.15;font-weight:600;font-variant-numeric:tabular-nums;color:#f6f1e4;white-space:nowrap}.af-n b.less{color:#e9a08c}.af-n small{display:block;margin-top:.2rem;font-size:1.2rem;color:var(--dim)}.af-r{flex:1;min-width:0}.af-r b{font-size:1.6rem!important;line-height:1.5!important;overflow:hidden;text-overflow:ellipsis}.af-r.up b{color:var(--act)}.af-r i{display:block;height:.25rem;margin-top:.6rem;border-radius:.1rem;background:rgba(255,255,255,.14)}.af-r i u{display:block;height:100%;border-radius:.1rem;background:var(--act)}
.af-h{margin:1rem 0 0!important;padding:0!important;list-style:none}.af-h li{font-size:1.25rem;line-height:1.42;color:var(--dim)}
@media (max-height:640px){.af-m{height:13rem}.af{padding:1.1rem 1.4rem}}
`;
