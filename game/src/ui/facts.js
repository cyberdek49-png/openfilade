// What the unit tables mean in plain words: "three rockets from the front, one from behind", "two hits put a man down". Pure functions over src/sim/data, no DOM, used by the field manual and checked by its test.
// The rules behind the numbers: a man has 100 points and a hit in the body does W.dmg (combat.js wound); a hull loses what DAMAGE.points() of the simulation says for that side; a building loses pen + 35 % of the blast, 55 % of that under a solid roof (combat.js explode).
import { SQUADS, VEHICLES, STRUCTURES, STRIKES, ROLES, FACTIONS, cardsFor } from '../sim/data/units.js';
import { WEAPONS } from '../sim/data/weapons.js';
import { TRENCH } from '../sim/earth.js';
import { ARMOUR } from '../sim/vehicle/unit.js';
import { DAMAGE } from '../sim/vehicle/damage.js';
import { CAPTURE, BLEED_S, MEN_MIN, MEN_HQ } from '../sim/rules.js';
import { BLEED, REVIVE, REVIVE_MEDIC } from '../sim/medical.js';

export const ANGLES = [0, 1, 2], TANK = { def: VEHICLES.leopard2, soft: 0 }, W = id => WEAPONS[id]; // angles: front, side, rear
const own = (x, k, f) => x[k + 's']?.[f] ?? x[k]; // some cards have another price or another condition for one army: costs, needs
export const softOf = v => v.soft ? 1 + v.soft * 3.2 : 1;
const hits = (hp, points) => points > 0 ? Math.max(1, Math.ceil(hp / points - 1e-9)) : 0;
// how many hits of a weapon a vehicle takes from the front, the side and the rear
export const hullHits = (v, w) => ANGLES.map(k => hits(v.hp, DAMAGE.points({ def: v, soft: v.soft || 0 }, w.pen || 0, w.kind, k)));
export const wallHits = (s, w) => hits(s.hp, ((w.pen || 0) + (w.blast?.[0] || 0) * .35) * (s.roof ? .55 : 1));
export const manHits = w => w.dmg ? hits(100, w.dmg) : 0;
export const costOf = (k, f) => Math.round(own(SQUADS[k] || VEHICLES[k] || STRUCTURES[k] || STRIKES[k], 'cost', f) * (SQUADS[k] ? FACTIONS[f].disc : 1));

// One weapon: reach in metres, hits per man or deadly and dangerous radius, hits on a tank [front, side, rear] or null when it cannot hurt one, seconds between two shots (0 = automatic fire)
export function weapon(id) {
  const w = W(id), blast = w.blast && w.kind !== 'gun' ? w.blast : null, auto = w.kind === 'gun' && w.burst[1] > 1 || w.kind === 'cannon', cut = w.kind === 'cannon' ? Math.max(0, w.pen - ARMOUR.tank) : w.pen || 0;
  return { id, name: w.name, reach: w.range || 0, men: w.rangeMen || 0, min: w.min || 0, air: !!w.air, only: !!w.noground, man: w.noground ? 0 : manHits(w), dead: !w.noground && blast && blast[0] >= 100 ? blast[1] : 0, hurt: !w.noground && blast && blast[0] >= 30 && w.kind !== 'cannon' ? blast[2] : 0, tank: !w.noground && w.kind !== 'cannon' && w.pen >= 14 ? hullHits(TANK.def, w) : null, light: w.kind === 'cannon' && !w.noground && cut < 8, every: auto || w.kind === 'grenade' || w.kind === 'charge' ? 0 : Math.round(Math.max(w.mag > 1 ? 60 / w.rpm : w.reload || 60 / (w.rpm || 60), .5) * 10) / 10, rpm: auto ? w.rpm : 0, salvo: w.mag > 1 && w.kind === 'lob' ? w.mag : 0, ammo: w.ammo || 0, setup: w.setup || 0, pack: w.pack || 0, lock: w.lock || 0 }; }
const count = l => [...l.reduce((m, i) => m.set(i, (m.get(i) || 0) + 1), new Map())];

export function squad(k, f) {
  const s = SQUADS[k], R = s.roles.map(r => ROLES[r]), sum = p => R.reduce((n, r) => n + (r[p] || 0), 0), arms = count(R.flatMap(r => r.w[f]));
  return { kind: 'squad', id: k, side: f, cost: costOf(k, f), men: s.roles.length, time: s.t, sight: Math.max(...R.map(r => r.sight)), need: s.need || null, from: s.from || 'barracks', drop: !!s.drop, vet: s.vet || 0, auto: !!s.auto, roles: count(s.roles), arms: arms.map(([id, n]) => ({ n, ...weapon(id) })).sort((a, b) => b.reach - a.reach), nades: sum('nades'), smokes: sum('smokes'), drones: sum('drones'), c4: sum('c4'), up: Object.entries(s.up || {}).map(([b, [i, r]]) => ({ by: b === 'med' ? 'medic' : b, role: r })), stealth: Math.min(...R.map(r => r.stealth || 1)) < .6 }; }
export function vehicle(k, f) {
  const v = VEHICLES[k], heli = v.cls === 'heli', rpg = W('rpg7'), mp = W('stinger'), ar = ARMOUR[v.cls2] ?? 0;
  return { kind: 'vehicle', id: k, side: f, cost: v.cost, men: v.men, time: v.t, sight: v.sight, speed: Math.round(v.v * 3.6), seats: v.seats || 0, need: v.need || null, from: v.from || (v.side.includes('rebel') && v.side.length === 1 ? null : 'factory'), auto: !!v.auto, arms: v.guns.map(g => ({ n: 1, ...weapon(g[0]) })), smoke: v.smoke || 0, flares: v.flares || 0, unique: !!v.unique, wounded: v.wounded || 0, towed: !!v.towed, tows: !!v.tow, jams: v.jam || 0, resup: v.resup || 0, heli, track: v.cls === 'trk', bridge: !!v.bridge,
    rockets: heli ? null : hullHits(v, rpg), shells: heli ? null : hullHits(v, W('l55')), missiles: heli ? hits(v.hp, mp.pen) : hullHits(v, W('kornet'))[0], bullets: v.soft ? 'soft' : heli ? 'heli' : ar > 2.2 ? 'none' : 'heavy', bomb: v.bomb ? weapon(v.bomb) : null }; }
const LISTS = () => [[SQUADS, 0], [VEHICLES, 0], [STRUCTURES, 0], [STRIKES, 0]];
// Everything that waits for this building, for one army
export const unlocks = (k, f) => LISTS().flatMap(([L]) => Object.values(L)).filter(x => !x.hidden && (own(x, 'need', f) === k || x.from === k) && (!x.side || x.side.includes(f))).map(x => x.id);
export function structure(k, f) {
  const s = STRUCTURES[k]; return { kind: 'structure', id: k, side: f, cost: costOf(k, f), line: !!s.line, time: s.t, sight: s.sight || 0, need: own(s, 'need', f) || null, arm: s.arm || 0, unique: !!s.unique, posts: s.posts || 0, beds: s.beds || 0, crates: s.crates || 0, small: !!s.small, roof: !!s.roof, under: !!s.under, gun: s.gun ? weapon(s.gun) : null, base: s.tab === 'base', rockets: wallHits(s, W('rpg7')), shells: wallHits(s, W('l55')), charges: wallHits(s, W('c4')), unlocks: s.tab === 'base' ? unlocks(k, f) : [] }; }
export function trench(k) { const q = TRENCH[k]; return { kind: 'trench', id: k, cost: q.cost || 0, depth: q.d, width: q.w, time: q.time, men: q.men || 0, step: !!q.step }; }
export function strike(k, f) { const s = STRIKES[k]; return { kind: 'strike', id: k, side: f, cost: costOf(k, f), delay: s.delay, line: s.line || 0, r: s.r || 0, ring: s.ring || 0, need: own(s, 'need', f) || null }; }

// Numbers for sentences in tips, sketches and the wiki: t('tip.0', numbers()) stays true when a table changes. All whole numbers. rules = those of a battle: with many people flags bring and cost more (modes-def.js, scaleOf)
export function numbers(rules) {
  const [tf, ts, tr] = hullHits(TANK.def, W('rpg7')), R = Math.round, V = VEHICLES, S = STRUCTURES, m = W('mortar'), h = W('m119'), mp = SQUADS.manpads;
  return { tf, ts, tr, sf: hullHits(TANK.def, W('l55'))[0], hold: CAPTURE, bleed: R(rules?.bleed ?? BLEED_S), menmin: R(rules?.men ?? MEN_MIN), menhq: R(rules?.menhq ?? MEN_HQ), wound: R(BLEED), mate: R(REVIVE), medic: REVIVE_MEDIC, mortar: m.range, mortarmin: m.min, howitzer: h.range, setup: h.setup, pack: h.pack, atgm: W('kornet').range, sam: W('stinger').range, kub: W('kub').range, beds: S.medic.beds, seats: V.ambulance.wounded, lorry: V.lorry.cost, ammo: V.ammo.cost, resup: V.ammo.resup, jam: V.utility.jam, arm: R((S.silo?.arm || 180) / 60), gun: W('l55').range, gunmen: W('l55').rangeMen || W('l55').range, heli: hits(V.ah64.hp, W('stinger').pen), manpads: mp.cost, helix: Math.round(V.ah64.cost / mp.cost), wide: S.fob.cost, hq: 25 }; }

// id as in the card lists of units.js: 't:fire' trench, 's:jdam' strike, else squad, vehicle or structure
export function factsFor(id, f) { const k = id[1] === ':' ? id.slice(2) : id; return id[0] === 't' && id[1] === ':' ? trench(k) : id[0] === 's' && id[1] === ':' ? strike(k, f) : SQUADS[k] ? squad(k, f) : VEHICLES[k] ? vehicle(k, f) : structure(k, f); }
export const CHAPTERS = { infantry: f => cardsFor(f, 'inf').filter(k => SQUADS[k]), vehicles: f => cardsFor(f, 'veh').filter(k => VEHICLES[k]), support: f => cardsFor(f, 'veh').filter(k => k[1] === ':'), buildings: f => cardsFor(f, 'base'), defences: f => cardsFor(f, 'def') };

// Side by side: one row per question, one value per army. v = number for the bar (more = better unless low), text comes from the page
const cheapest = (f, test) => Object.values(VEHICLES).filter(v => v.side.includes(f) && test(v)).sort((a, b) => a.cost - b.cost)[0] || null, FS = ['west', 'east', 'rebel'];
const rifle = f => ROLES.rifle.w[f][0], only = f => [...cardsFor(f, 'veh'), ...cardsFor(f, 'def')].filter(id => { const k = id.replace(/^[st]:/, ''), s = (VEHICLES[k] || STRUCTURES[k] || STRIKES[k])?.side; return s && s.length === 1; });
export function armies() {
  const E = fn => Object.fromEntries(FS.map(f => [f, fn(f)])), far = f => Object.values(VEHICLES).filter(v => v.side.includes(f) && v.cls2 === 'art').map(v => ({ id: v.id, reach: W(v.guns[0][0]).range })).sort((a, b) => b.reach - a.reach);
  return { men: E(f => FACTIONS[f].men), spread: E(f => Math.round(W(rifle(f)).acc * FACTIONS[f].spread * 60 / 10)), jam: E(f => FACTIONS[f].jam), rifle: E(f => costOf('rifle', f)), tank: E(f => cheapest(f, v => v.cls2 === 'tank')), carrier: E(f => cheapest(f, v => v.seats > 5)), art: E(far), heli: E(f => Object.values(VEHICLES).filter(v => v.side.includes(f) && v.cls === 'heli').map(v => v.id)), aa: E(f => cheapest(f, v => v.cls2 === 'aa')), map: { west: 'research', east: 'research', rebel: 'radar_truck' }, strikes: E(f => Object.values(STRIKES).filter(s => s.side.includes(f) && !s.hidden).map(s => s.id)), only: E(only) }; }
