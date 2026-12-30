// The war of Frontlines, for everything outside of the menus. There is one set of rules, ui/campaign.js: sectors, armies whose men keep names and ranks, supply, morale, days, the enemy's plans; the map table (ui/desk.js) shows and plays it, a battle of it is sim/modes/front.js. This file passes all of that on and adds a commander for our own side:
//   adviser(war, { bold: 0..1, keep: supply he does not touch }) -> { kind, s, take }     what a sensible commander would do today. He also hires and digs. Then: order(war, adviser(war)), and battleOf() and report(), or decide()
//   play(war, { most: days, each(war) }) -> war     a whole war without a battle on the screen: tests, and how long wars last
import { SQUADS } from './data/units.js';
import * as C from '../ui/campaign.js';
export * from '../ui/campaign.js';

const MIX = ['rifle', 'mg', 'at', 'rifle', 'recon', 'mortar', 'atgm', 'engineer'];
export function adviser(war, { bold = .5, keep = 1500 } = {}) {
  const S = war.sectors, U = war.units[0], T = C.threat(war), sure = T && T.sure > 0 && S[T.to].own === 0, cheap = C.kindsFor(war, 0).filter(k => !SQUADS[k] && C.price(war, 0, k) < 700); for (let k = 0; k < 6 && U.length < 20 && war.supply[0] > keep + 2400; k++) C.recruit(war, k % 2 && cheap.length ? cheap[(war.day + k) % cheap.length] : MIX[(war.day + k) % MIX.length]);
  if (sure && war.supply[0] > keep + 2500) C.fortify(war, T.to); const have = C.TAKE.filter(v => v <= war.supply[0]), take = have.filter(v => v <= Math.min(3000, war.supply[0] - 300)).at(-1) || have.at(-1) || 0;
  // the best target counts chance, ground and the way to the enemy's headquarters; what he may do meanwhile counts against it
  const best = C.targets(war).map(s => { const p = C.chance(war, { kind: 'attack', s, take }); return { s, p, v: p * (1 + S[s].value / 900 + (S[s].hq ? 1.2 : 0)) }; }).sort((a, b) => b.v - a.v)[0], fear = sure && T.sure > 1 ? 1 - C.chance(war, { kind: 'hold', s: T.to }) + (S[T.to].hq ? .6 : 0) : 0;
  if (best && best.p > .72 - bold * .5 && best.p + .1 > fear) return { kind: 'attack', s: best.s, take }; return { kind: 'hold', s: T ? T.to : C.front(war, 0)[0] ?? 0, take };
}
export function play(war, { most = 80, each, ...o } = {}) { while (war.step !== 'over' && war.day < most) { if (war.step === 'plan') C.order(war, adviser(war, o)); if (war.step === 'battle') C.decide(war); each?.(war); C.next(war); } return war; }
