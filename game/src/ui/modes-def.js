// Every game mode as data: what the player can set, what the rules say, and the World options that come out. No DOM in here, so tests, the lobby and the simulation side can use it too.
//
// WHAT COMES OUT:  buildOpt(setup) -> opt for new World(opt, ...) and for Shell.onStart(opt)
//   opt = { map, seed, teams: [{ faction, players: [{ name, color, faction, ai: null | { general, difficulty, supply } }] }], rules,   <- only these four change the battle
//           mode, me, speed, title, place, code, setup }                                                                             <- for the page: menu entry, index of the local player (-1 = he only watches, every seat is played by the computer), game speed, headline, name of the area, map code, everything needed to open the setup screen again
//   ai.general gambit | echelon | dem | fox | siege (GENERALS, shown under our own names 'gen.<id>'; "random" is already drawn here), idle = stands where it is put and only shoots back.  ai.difficulty 25 .. 400 percent, 100 = normal;  ai.supply = difficulty / 100, its income factor
//   map = options of mapgen.js plus  type  village | large (seven villages) | xlarge (ten) | farms | rivers | city | ruins  (MAP_TYPES: every type also sets size, towns, rivers ..., so a generator that does not know it yet still makes the nearest thing)  and  storm  true: now and then a sandstorm rolls over a desert
//         edits = changes made in the map editor (sim/mapedit.js): such an own map has a name instead of a code (code is '')
//   rules = { mode, tickets, start, supply, cap, fog, minimap, friendly,  limit, endless,  [mode]: {...} }
//     mode      conquest | legacy | front | squads | sd | defend | sandbox | tutorial
//     tickets   150 .. 800 per side (conquest, front). start = supply at the start, supply = income factor, cap = army limit per player in men, 0 = none, minimap research | always | never, friendly = own shells hurt own men
//     limit     minutes, 0 = none. When it is over the side with more tickets (then: more flags) wins.   endless true = nobody wins (sandbox, tutorial)
//   PARAMETERS OF THE MODES, always in rules[rules.mode]. "kit" = one list of card ids (SQUADS, VEHICLES) per team; the players of a team share it in turn, every unit stands ready at its start zone.
//     conquest, legacy   none. legacy: no tickets, a side is out when its last base is gone.
//     squads  { goal: 'hold' | 'wipe', hold, kit: [[..], [..]], relief, gap }
//               No bases, no buying. hold = seconds one side must have held the middle flag in total; wipe = last side standing. relief = how many times the lost cards of the kit come again, `gap` s after half of a side's men are down.
//     sd      { attacker, sites, rounds, time, plant, fuse, defuse, swap, kit }
//               attacker = team that carries the charge in round 1. Targets are the `sites` flags next to the defender. A fit man inside a target circle for `plant` s sets the charge, it goes off after `fuse` s, a defender there for `defuse` s stops it.
//               Round won by the attacker: charge gone off, or no defender left. By the defender: `time` s over with no charge set, charge stopped, or no attacker left and no charge set. Best of `rounds`; swap = the sides change jobs at half time. Kits are complete again in every round.
//     defend  { team, hold, front, first, gap, late, fob: 'none' | 'near' | 'far', script: [{ n, say, units: [[card, count], ..] }], more }
//               `team` owns the headquarters and builds as usual, the other side has no base and no supply: it only gets the waves of `script` at the map edge (from `front` directions, 1 .. 3). Up to four commanders defend together, the script is already scaled for them.
//               Wave 1 comes after `first` s (0 = at once) or when a defender sends { c: 'startnow' }, the next one `gap` s after 80 % of the last one are gone, at the latest after `late` s; startnow also cuts these pauses short. fob = a forward base stands ready beside the headquarters or in front of it.
//               Lost when enemy infantry has stood alone within 30 m of the headquarters for `hold` s or it is destroyed. Won after the last wave. more = growth factor: after the script the last four waves repeat, stronger each time (0 = the script is all).
//     front   { attacker, tickets: [a, b], start: [a, b], reserve: [[{ kind, vet, name }], [..]], fort: [0..3, 0..3], general, difficulty, hq: { men, r, time }, day, sector, name }
//               One battle of a Frontlines campaign (campaign.js). Tickets are the morale each side brings along, reserve = units that arrive with their rank, fort = how well a side is dug in at the start. A headquarters falls when `men` enemies within `r` m and nobody of its own stood there for `time` s.
//     sandbox { free, instant, place, tech, god, enemy: 'none' | 'idle' | 'ai' }   free = nothing costs supply, instant = no building or training time, place = cmd { c:'spawn', kind, x, y, team } is allowed, tech = every card is open, god = own units cannot die
//     tutorial{ lesson }   id out of LESSONS
import { SQUADS, VEHICLES, FACTIONS } from '../sim/data/units.js';
import { nameOf } from '../sim/data/names.js';
import { FIXED_MAPS, VAST_MAPS, DEFAULT_MAP, SIZES, THEMES, MAP_V, flagsFor, seatsOf } from '../sim/mapgen.js';
import { cleanEdits } from '../sim/mapedit.js';
import { rng32, placeNames, hashStr } from './places.js';
import { local } from './placewords.js';
import { t, has, addText } from './text.js';
import './text-menu.js';

export const MODES = ['skirmish', 'front', 'squads', 'sd', 'defend', 'sandbox', 'tutorial'];
export const SIDES = ['west', 'east', 'rebel'];
export const GENERALS = ['gambit', 'echelon', 'dem', 'fox', 'siege', 'random'], DIFFICULTY = [25, 50, 75, 100, 125, 150, 200, 300, 400];
export const LAYOUTS = { '1v1': [1, 1], '1v2': [1, 2], '2v1': [2, 1], '2v2': [2, 2], '2v3': [2, 3], '3v2': [3, 2], '3v1': [3, 1], '4v1': [4, 1], '3v3': [3, 3], '4v4': [4, 4], '1v1v1': [1, 1, 1], '2v2v2': [2, 2, 2], '1v1v1v1': [1, 1, 1, 1], '5v5': [5, 5], '6v6': [6, 6], '8v8': [8, 8], '10v10': [10, 10], '15v15': [15, 15], '20v20': [20, 20], '4v4v4': [4, 4, 4], '5v5v5': [5, 5, 5], '7v7v7': [7, 7, 7], '10v10v10': [10, 10, 10], '2v2v2v2': [2, 2, 2, 2], '5v5v5v5': [5, 5, 5, 5], '10v10v10v10': [10, 10, 10, 10] };
// The large ones: offered against the computer, and in a lobby only where the lines carry that many people. MOST = seats of one side, of all sides together
export const BIG_LAYOUTS = { skirmish: ['5v5', '6v6', '8v8', '10v10', '15v15', '20v20', '4v4v4', '5v5v5', '7v7v7', '10v10v10', '2v2v2v2', '5v5v5v5', '10v10v10v10'], front: ['5v5', '6v6', '8v8', '10v10', '15v15', '20v20'] }, MOST = { side: 20, all: 40 };
export const LESSONS = ['view', 'orders', 'cover', 'base', 'trench', 'armour'];
export { SIZES, THEMES };
// Prepared maps: those of the generator and more kinds of ground. Every one is only a set of options, so its code can be typed in like any other
export const MAPS = { ...FIXED_MAPS,
  two_bridges: { name: 'Two Bridges', seed: 1733, type: 'rivers', size: 'medium', theme: 'summer', towns: 3, rivers: 2, woods: 2, hills: 1, city: 'none' },
  hedge_farms: { name: 'Hedge Farms', seed: 92, type: 'farms', size: 'medium', theme: 'summer', towns: 1, rivers: 0, woods: 1, hills: 1, city: 'none' },
  stone_halls: { name: 'Stone Halls', seed: 2801, type: 'ruins', size: 'medium', theme: 'desert', towns: 3, rivers: 1, woods: 1, hills: 3, city: 'none', storm: true },
  seven_bells: { name: 'Seven Bells', seed: 5120, type: 'large', size: 'large', theme: 'autumn', towns: 7, rivers: 1, woods: 2, hills: 1, city: 'none' },
  long_front: { name: 'The Long Front', seed: 8846, type: 'xlarge', size: 'xlarge', theme: 'summer', towns: 10, rivers: 1, woods: 2, hills: 1, city: 'none' }, ...VAST_MAPS,
};
addText(Object.fromEntries(Object.entries(MAPS).map(([id, m]) => ['fmap.' + id, m.name]))); // so that a translation can name them too

// --- rows of the setup screen: values the player steps through. f = how a value is written (see valText)
const R = (values, def, f = '', show) => ({ values, def, f, show });
export const ROWS = {
  goal: R(['conquest', 'legacy'], 'conquest'), tickets: R([150, 200, 300, 400, 600, 800], 400, 'n', s => s.p.goal !== 'legacy'), start: R([400, 840, 1500, 3000, 6000, 9000], 840, 'n'), supply: R([.5, .75, 1, 1.5, 2, 3], 1, 'pct'), cap: R([0, 35, 50, 75, 100, 150], 0),
  fog: R([true, false], true), minimap: R(['research', 'always', 'never'], 'research'), friendly: R([true, false], true), limit: R([0, 15, 30, 45, 60, 90], 0, 'min0'), speed: R([.5, 1, 1.5, 2, 3], 1, 'x'),
  'squads.goal': R(['hold', 'wipe'], 'hold'), 'squads.hold': R([60, 120, 180, 300], 180, 'sec', s => s.p['squads.goal'] === 'hold'), 'squads.budget': R([800, 1200, 1800, 2600, 4000], 1200, 'n'), 'squads.relief': R([0, 1, 2, 3], 1), 'squads.gap': R([60, 90, 150, 240], 90, 'sec', s => s.p['squads.relief'] > 0),
  'sd.role': R(['attack', 'defend'], 'attack'), 'sd.rounds': R([1, 3, 5, 7, 9], 5), 'sd.time': R([180, 240, 300, 420, 600], 300, 'sec'), 'sd.sites': R([1, 2], 2), 'sd.plant': R([5, 8, 12], 8, 'sec'), 'sd.fuse': R([40, 60, 90], 60, 'sec'), 'sd.defuse': R([6, 10, 15], 10, 'sec'), 'sd.swap': R([true, false], true, '', s => s.p['sd.rounds'] > 1), 'sd.budget': R([800, 1200, 1800, 2600], 1200, 'n'),
  'front.role': R(['attack', 'defend'], 'attack'), 'front.reserve': R([0, 1500, 3000, 5000], 3000, 'n'), 'front.fort': R([0, 1, 2, 3], 2),
  'defend.waves': R([5, 8, 10, 15, 20, 0], 10), 'defend.strength': R(DIFFICULTY, 100, 'diff'), 'defend.front': R([1, 2, 3], 1), 'defend.first': R([0, 60, 120, 180, 300, 480, 600], 180, 'sec'), 'defend.fob': R(['none', 'near', 'far'], 'near'), 'defend.gap': R([20, 45, 75, 120], 45, 'sec'), 'defend.hold': R([30, 60, 120], 60, 'sec'), 'defend.air': R([true, false], true),
  'sandbox.free': R([true, false], true), 'sandbox.instant': R([true, false], true), 'sandbox.tech': R([true, false], true), 'sandbox.place': R([true, false], true), 'sandbox.god': R([false, true], false), 'sandbox.enemy': R(['none', 'idle', 'ai'], 'idle'),
};
// Rows of the map panel
// Kinds of ground. A type is a starting point: every row below it can still be changed, and a change that contradicts the type turns it back into a plain village map (fitType)
export const MAP_TYPES = {
  village: { size: 'medium', towns: 3, rivers: 0, woods: 2, hills: 1, city: 'none', flags: 3 }, large: { size: 'large', towns: 7, rivers: 1, woods: 2, hills: 1, city: 'none', flags: 7 }, xlarge: { size: 'xlarge', towns: 10, rivers: 1, woods: 2, hills: 1, city: 'none', flags: 10 },
  farms: { size: 'medium', towns: 1, rivers: 0, woods: 1, hills: 1, city: 'none', flags: 3 }, rivers: { size: 'medium', towns: 3, rivers: 2, woods: 2, hills: 1, city: 'none', flags: 3 }, city: { size: 'medium', towns: 1, rivers: 0, woods: 1, hills: 0, city: 'city', flags: 3 }, oldtown: { size: 'medium', towns: 3, rivers: 1, woods: 2, hills: 2, city: 'none', flags: 3 }, ruins: { size: 'medium', theme: 'desert', towns: 3, rivers: 1, woods: 1, hills: 3, city: 'none', flags: 3, storm: true },
};
const KEEPS = { large: m => m.towns > 5, xlarge: m => SIZES[m.size] >= 1440 && m.towns > 7, farms: m => m.towns < 3 && m.city === 'none', rivers: m => m.rivers > 0, city: m => m.city !== 'none', oldtown: m => m.theme !== 'desert' && m.city === 'none' && m.towns > 0, ruins: m => m.theme === 'desert' };
export const MAPROWS = { type: R(Object.keys(MAP_TYPES), 'village'), fixed: R(['', ...Object.keys(MAPS)], ''), size: R(['small', 'medium', 'large', 'xlarge', 'huge', 'giant'], 'medium'), theme: R(THEMES, 'autumn'), time: R(['day', 'dusk'], 'day'), storm: R([false, true], false), towns: R([0, 1, 2, 3, 4, 5, 7, 10], 3), city: R(['none', 'city', 'industrial'], 'none'), rivers: R([0, 1, 2], 0), hills: R([0, 1, 2, 3], 1), woods: R([0, 1, 2, 3], 2), starts: R(['facing', 'corners'], 'facing'), flags: R([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13, 15], 3) };
// What goes to the generator: a size it does not have a name for yet is given in metres, the storm only exists in a desert
// v: a new battle takes the newest version of the generator, a map changed by hand stays on the ground it was drawn on; saves and recordings bring their own options and never come through here
// old: the map came as a code of an older release, it stays on the ground that code has always meant
export const mapOpt = ({ old, ...m }) => ({ ...m, v: m.edits ? m.v ?? 1 : old || MAP_V, size: SIZES[m.size] ? m.size : m.size === 'xlarge' ? 1440 : m.size || 'medium', storm: !!m.storm && m.theme === 'desert' });
// Which rows a mode shows, in groups with a small heading (texts 'grp.<id>')
export const MODE_ROWS = {
  skirmish: [['goal', ['goal', 'tickets', 'limit']], ['eco', ['start', 'supply', 'cap']], ['rule', ['fog', 'minimap', 'friendly', 'speed']]],
  squads: [['goal', ['squads.goal', 'squads.hold', 'squads.budget']], ['relief', ['squads.relief', 'squads.gap', 'limit']], ['rule', ['fog', 'friendly', 'speed']]],
  sd: [['goal', ['sd.role', 'sd.rounds', 'sd.time', 'sd.swap']], ['charge', ['sd.sites', 'sd.plant', 'sd.fuse', 'sd.defuse']], ['rule', ['sd.budget', 'fog', 'friendly', 'speed']]],
  front: [['goal', ['front.role', 'tickets', 'limit']], ['eco', ['start', 'front.reserve', 'front.fort', 'supply', 'cap']], ['rule', ['fog', 'minimap', 'friendly', 'speed']]],
  defend: [['goal', ['defend.waves', 'defend.strength', 'defend.front', 'defend.air']], ['time', ['defend.first', 'defend.gap', 'defend.hold']], ['eco', ['defend.fob', 'start', 'supply', 'cap']], ['rule', ['fog', 'minimap', 'friendly', 'speed']]],
  sandbox: [['free', ['sandbox.free', 'sandbox.instant', 'sandbox.tech', 'sandbox.place', 'sandbox.god']], ['goal', ['sandbox.enemy']], ['rule', ['fog', 'minimap', 'friendly', 'cap', 'speed']]],
  tutorial: [],
};
export const MODE_LAYOUTS = { skirmish: ['1v1', '1v2', '2v1', '2v2', '2v3', '3v2', '3v3', '4v4', '1v1v1', '2v2v2', '1v1v1v1'], squads: ['1v1', '2v2', '3v3', '1v1v1', '1v1v1v1'], sd: ['1v1', '2v2', '3v3', '4v4'], front: ['1v1', '1v2', '2v1', '2v2', '3v3', '4v4'], defend: ['1v1', '2v1', '3v1', '4v1'], sandbox: ['1v1', '1v1v1', '2v2'], tutorial: ['1v1'], editor: ['1v1', '1v1v1', '1v1v1v1'] };
// Layouts that fit the ground: an own map has starts for a certain number of sides
export const layoutsOf = s => MODE_LAYOUTS[s.mode].filter(l => !s.map.edits || LAYOUTS[l].length <= s.map.edits.sides);
// Ready-made choices. p = rows, map = map options
export const PRESETS = {
  skirmish: { standard: {}, quick: { p: { tickets: 150, start: 6000 }, map: { size: 'small', flags: 3 } }, long: { p: { tickets: 800 }, map: { type: 'large' } }, rich: { p: { tickets: 600, start: 9000, supply: 3, minimap: 'always' } }, lean: { p: { tickets: 300, start: 840, supply: 1 } } },
  squads: { standard: {}, duel: { p: { 'squads.goal': 'wipe', 'squads.budget': 800, 'squads.relief': 0 } }, company: { p: { 'squads.budget': 4000, 'squads.relief': 2, 'squads.hold': 300 } } },
  sd: { standard: {}, sudden: { p: { 'sd.rounds': 1, 'sd.time': 420 } }, series: { p: { 'sd.rounds': 9, 'sd.time': 240 } } },
  front: { standard: {}, clash: { p: { tickets: 150, start: 3000, 'front.reserve': 1500, limit: 30 } }, fortress: { p: { 'front.fort': 3, 'front.reserve': 5000, tickets: 400 } } },
  defend: { standard: {}, siege: { p: { 'defend.waves': 15, 'defend.strength': 150, 'defend.front': 3, 'defend.first': 300, start: 3000 } }, storm: { p: { 'defend.waves': 5, 'defend.strength': 200, 'defend.gap': 20, 'defend.first': 60, start: 3000 } }, endless: { p: { 'defend.waves': 0 } } },
  sandbox: { standard: {}, battle: { p: { 'sandbox.enemy': 'ai', 'sandbox.instant': false } }, range: { p: { 'sandbox.enemy': 'idle', 'sandbox.god': true }, map: { towns: 1, woods: 0, hills: 0 } } },
};
// What a mode starts with where it differs from the rows. skirmish: the smallest start and income at which the war fills up as it should: guns, drones and tanks by the tenth minute, some eighty to a hundred men a side by the fifteenth (measured: docs/design/ai-notes.md)
const START_P = { skirmish: { start: 3000, supply: 2 }, front: { start: 9000, tickets: 300, limit: 60 }, squads: { minimap: 'always' }, sd: { minimap: 'always' }, defend: { start: 1500, minimap: 'always' }, sandbox: { minimap: 'always' } };
const START_MAP = { squads: { size: 'small', flags: 1, towns: 2 }, sd: { size: 'small', flags: 2, towns: 2, city: 'city' }, defend: { towns: 2, flags: 1 }, sandbox: { flags: 3 }, tutorial: { size: 'small', seed: 7, towns: 1, flags: 1 }, skirmish: { seed: 118, rivers: 1 } }; // skirmish: the first map a new player sees is a hand-picked one

// --- a setup: what the screen edits, what is remembered, what the lobby sends around ---------------------------------------
//   { v, mode, p: { row: value }, map: {...}, fixed: '' | id, teams: [{ faction, seats: [{ who: 'me' | 'ai' | 'net' | 'open', name, color, faction, general, diff, ready }] }], kits: [[..], [..]], lesson }
export const newSeed = () => 1 + Math.floor(Math.random() * 999998);
const seat = (who, color, o = {}) => ({ who, name: '', color, faction: '', general: 'echelon', diff: 100, ...o });
// The first opponent leaves a newcomer time to look around: he gathers two or three squads after four minutes at the earliest, the first shots fall between minute 4 and 6, and when he is hopelessly behind he gives up after minute 16 (measured in battles of the computer against itself, docs/design/ai-notes.md)
const START_DIFF = { skirmish: 25, front: 50 };
export function newSetup(mode = 'skirmish', { seed = 0, name = '' } = {}) {
  const p = {}; for (const [k, r] of Object.entries(ROWS)) p[k] = r.def; Object.assign(p, START_P[mode]);
  const s = { v: 1, mode, p, map: { v: MAP_V, type: 'village', storm: false, ...DEFAULT_MAP, ...START_MAP[mode], seed: (mode === 'tutorial' && START_MAP.tutorial.seed) || seed || START_MAP[mode]?.seed || newSeed() }, fixed: '', teams: [{ faction: 'west', seats: [seat('me', 0, { name })] }, { faction: 'east', seats: [seat('ai', 1, { diff: START_DIFF[mode] || 100 })] }], kits: [[], []], lesson: LESSONS[0] };
  if (mode === 'squads' || mode === 'sd') autoKits(s); return s;
}
// Loading an old or damaged setup must never break the screen: unknown values fall back to the defaults. net: it comes from another player (lobby), then seats belong to people with an id
export function repair(o, mode, net) {
  if (net && !MODES.includes(mode)) mode = 'skirmish'; const s = newSetup(mode), WHO = net ? ['net', 'ai', 'open', 'closed'] : ['me', 'ai', 'open']; if (!o || typeof o !== 'object' || o.v !== 1 || o.mode !== mode) return s;
  for (const [k, r] of Object.entries(ROWS)) if (r.values.includes(o.p?.[k])) s.p[k] = o.p[k]; Object.assign(s.map, cleanMap(o.map));
  if (o.fixed && MAPS[o.fixed]) setFixed(s, o.fixed); else if (Object.hasOwn(SIZES, o.was)) s.was = o.was; if (LESSONS.includes(o.lesson)) s.lesson = o.lesson;
  if (Array.isArray(o.teams) && o.teams.length >= 2 && o.teams.length <= 4) { let me = 0; const T = o.teams.map((T, i) => ({ faction: SIDES.includes(T?.faction) ? T.faction : SIDES[i % 3], seats: (Array.isArray(T?.seats) ? T.seats : []).slice(0, net || BIG_LAYOUTS[mode] ? MOST.side : 4).map(q => { const who = WHO.includes(q?.who) ? q.who : 'ai'; if (who === 'me') me++; return seat(who, Number.isInteger(q?.color) ? q.color & 7 : 0, { ...(who === 'net' && { id: String(q.id || '') }), name: who === 'me' || who === 'net' ? String(q.name || '').slice(0, 20) : '', faction: SIDES.includes(q?.faction) ? q.faction : '', general: GENERALS.includes(q?.general) ? q.general : 'echelon', diff: DIFFICULTY.includes(q?.diff) ? q.diff : 100 }); }) })); for (let n = T.reduce((a, q) => a + q.seats.length, 0); n > MOST.all; n--) T.reduce((a, q) => q.seats.length > a.seats.length ? q : a).seats.pop(); if ((net || me === 1) && T.every(q => q.seats.length)) { s.teams = T; s.kits = T.map((_, i) => cleanKit(o.kits?.[i], T[i].faction)); } }
  if (s.map.edits && !layoutsOf(s).includes(layoutOf(s))) delete s.map.edits; s.map.sides = s.teams.length; if (!net) colours(s); if ((mode === 'squads' || mode === 'sd') && s.kits.some(k => !k.length)) autoKits(s); return s;
}
// Map options from outside (a store, a file, another player): only what is known and possible
export function cleanMap(m) { const o = {}; if (!m || typeof m !== 'object') return o; if (m.old === 2) o.old = 2; for (const [k, r] of Object.entries(MAPROWS)) if (k !== 'fixed' && r.values.includes(m[k])) o[k] = m[k]; if (Number.isInteger(m.seed) && m.seed > 0 && m.seed < 1e6) o.seed = m.seed; const e = m.edits && cleanEdits(m.edits, SIZES[m.size] || 1440); if (e) { o.edits = e; o.v = Number.isInteger(m.v) && m.v > 0 && m.v <= MAP_V ? m.v : 1; } return o; }
export function applyPreset(s, id) { const P = PRESETS[s.mode]?.[id]; if (!P) return s; const d = newSetup(s.mode, { seed: s.map.seed }); s.p = { ...d.p, speed: s.p.speed, ...P.p }; const { theme, time } = s.map; setFixed(s, ''); s.map = { ...d.map, theme, time, ...MAP_TYPES[P.map?.type], ...P.map, sides: s.teams.length }; delete s.was; const n0 = flagsBySize(s); fitSize(s); fitFlags(s, n0); if (s.mode === 'squads' || s.mode === 'sd') autoKits(s); return s; }
export const presetOf = s => Object.keys(PRESETS[s.mode] || {}).find(id => { const d = newSetup(s.mode, { seed: 1 }), P = PRESETS[s.mode][id], q = { ...d.p, speed: s.p.speed, ...P.p }, m = { ...d.map, ...MAP_TYPES[P.map?.type], ...P.map }; return !s.fixed && Object.keys(q).every(k => q[k] === s.p[k]) && ['type', 'size', 'flags', 'towns', 'woods', 'hills', 'city', 'rivers', 'starts'].every(k => m[k] === s.map[k] || s.was && (k === 'flags' || k === 'size' && m[k] === s.was)); }) || '';
// A named map brings its own ground; time of day, number of flags and start zones stay free
export function setFixed(s, id) { s.fixed = MAPS[id] ? id : ''; if (s.fixed) { delete s.was; delete s.map.edits; delete s.map.old; const { name, flags, ...m } = MAPS[id]; s.map = { ...s.map, storm: false, ...m, type: m.type || (m.city === 'city' ? 'city' : m.rivers ? 'rivers' : 'village') }; if (s.mode === 'skirmish') s.map.flags = flags || MAP_TYPES[s.map.type].flags; } }
// Large ground needs more flags: as long as the player has not chosen a number himself it follows size, sides and the number of players. sizeFor = the smallest ground that has a base for every one of them
const manyOf = s => Math.max(...s.teams.map(T => T.seats.filter(q => q.who !== 'open' && q.who !== 'closed').length)), fitFlags = (s, n) => { if (s.map.flags === n && !s.map.edits && !s.fixed) s.map.flags = flagsBySize(s); };
export const flagsBySize = s => flagsFor(SIZES[s.map.size] || SIZES.medium, s.teams.length, manyOf(s)), sizeFor = teams => Object.keys(SIZES).find(k => seatsOf(SIZES[k], teams.length) >= Math.max(...teams.map(T => T.seats.length))) || 'giant';
const fitType = m => { if (KEEPS[m.type] && !KEEPS[m.type](m)) m.type = 'village'; };
export function setMap(s, k, v) { if (k === 'fixed') return setFixed(s, v); const n0 = flagsBySize(s); s.map[k] = v; if (k === 'size') { delete s.was; fitFlags(s, n0); } if (!['time', 'storm'].includes(k)) delete s.map.old; if (k === 'type') { Object.assign(s.map, MAP_TYPES[v]); if (v !== 'ruins' && s.map.storm) s.map.storm = s.map.theme === 'desert'; } else fitType(s.map); if (!['time', 'flags', 'starts', 'storm'].includes(k)) s.fixed = ''; if (!['time', 'storm'].includes(k)) delete s.map.edits; }
// A map of the player: everything on it was laid out by hand on the ground of these options, so they come as they are. The sides follow when the map has not enough starts
export function setOwn(s, map) { const m = cleanMap(map); if (!m.edits) return false; s.fixed = ''; s.map = { ...newSetup('editor', { seed: 1 }).map, ...m }; const L = layoutsOf(s); if (!L.includes(layoutOf(s))) setLayout(s, L.at(-1) || '1v1'); s.map.sides = s.teams.length; return true; }
export function randomMap(s, all) { s.fixed = ''; delete s.map.edits; delete s.map.old; s.map.seed = newSeed(); if (all) { const P = (k, a) => s.map[k] = a[(Math.random() * a.length) | 0]; P('type', ['village', 'village', 'village', 'large', 'farms', 'rivers', 'city', 'oldtown', 'ruins']); Object.assign(s.map, MAP_TYPES[s.map.type]); if (s.map.type !== 'ruins') P('theme', s.map.type === 'oldtown' ? THEMES.filter(q => q !== 'desert') : THEMES); P('time', ['day', 'day', 'day', 'dusk']); P('woods', [0, 1, 2, 2, 3]); P('hills', [0, 1, 1, 2, 3]); if (s.map.type === 'village') { P('towns', [1, 2, 2, 3, 3, 4, 5]); P('rivers', [0, 0, 1, 1, 2]); P('city', ['none', 'none', 'none', 'none', 'industrial']); } if (s.map.theme === 'desert') { s.map.woods = Math.min(1, s.map.woods); s.map.rivers = Math.min(1, s.map.rivers); if (s.map.type === 'rivers') s.map.type = 'village'; } s.map.storm = s.map.theme === 'desert' && Math.random() < .6; fitType(s.map); } }
export const layoutOf = s => Object.keys(LAYOUTS).find(k => LAYOUTS[k].length === s.teams.length && LAYOUTS[k].every((n, i) => s.teams[i].seats.length === n)) || s.teams.map(T => T.seats.length).join('v');
export function setLayout(s, id, who = 'ai') { const L = LAYOUTS[id]; if (!L) return; const n0 = flagsBySize(s), old = s.teams, mine = old.flatMap(T => T.seats).find(q => q.who === 'me'); s.teams = L.map((n, i) => ({ faction: old[i]?.faction || SIDES[i % 3], seats: Array.from({ length: n }, (_, k) => old[i]?.seats[k] || seat(who, -1)) })); if (mine && !s.teams.some(T => T.seats.includes(mine))) s.teams[0].seats[0] = mine; s.kits = s.teams.map((T, i) => s.kits?.[i] || []); s.map.sides = s.teams.length; colours(s); if (s.mode === 'squads' || s.mode === 'sd') autoKits(s, true); fitSize(s); fitFlags(s, n0); }
// Too small for so many bases: the next size that has room for them; s.was keeps what the player had chosen, and it comes back as soon as it is large enough again. A named map and one made by hand stay as they are
const fitSize = s => { const L = s.teams.map(T => T.seats.length), n = Math.max(...L), many = n > 4 || L.reduce((a, b) => a + b, 0) > 8, room = k => !many || seatsOf(SIZES[k] || SIZES.medium, L.length) >= n; if (s.fixed || s.map.edits) return; if (s.was && room(s.was)) { s.map.size = s.was; delete s.was; } else if (!room(s.map.size)) { s.was ||= s.map.size; s.map.size = sizeFor(s.teams); } };
// Is there room for one more on side i? Against the computer: up to twenty a side and forty in all, where the ground may grow with them
export const roomFor = (s, i) => { const n = s.teams[i].seats.length, all = s.teams.reduce((a, T) => a + T.seats.length, 0); return s.mode === 'skirmish' ? n < (s.fixed || s.map.edits ? Math.max(4, seatsOf(SIZES[s.map.size] || SIZES.medium, s.teams.length)) : s.teams.length > 2 ? MOST.side / 2 : MOST.side) && all < MOST.all : s.mode === 'defend' && !i && n < 4; };
export function addSeat(s, i, who = 'ai', most = 4) { if (s.teams[i].seats.length >= most) return false; const n0 = flagsBySize(s); s.teams[i].seats.push(seat(who, -1)); fitSize(s); fitFlags(s, n0); colours(s); return true; }
export function dropSeat(s, i, k) { if (s.teams[i].seats.length < 2 || s.teams[i].seats[k].who === 'me') return false; const n0 = flagsBySize(s); s.teams[i].seats.splice(k, 1); fitSize(s); fitFlags(s, n0); colours(s); return true; }
// Every seat gets its own colour, friends related ones: blue, teal, violet, white on our side, red, orange, yellow, green over there. Colours chosen by hand stay, a new seat (-1) or a double one gets the next of its side
const RELATED = [[0, 7, 5, 4], [1, 6, 2, 3], [2, 4, 3, 5], [3, 4, 5, 7]], ARMYCOL = { west: [0, 7, 5, 4], east: [1, 6, 2, 5], rebel: [3, 2, 7, 4] };
// the colours of a side, its own one first. In a battle for a sector of the front (s.sector) every army keeps the colour it has on the map
const family = (s, i) => s.sector && ARMYCOL[s.teams[i]?.faction] || RELATED[i % 4]; export const sideColour = (s, i) => family(s, i)[0];
export function colours(s) {
  if (s.teams.reduce((n, T) => n + T.seats.length, 0) > 8) { s.teams.forEach((T, i) => { for (const q of T.seats) q.color = sideColour(s, i); }); return; } // more people than colours: everybody wears the colour of his side
  const used = new Set(), L = s.teams.flatMap((T, i) => T.seats.map((q, k) => [q, i, k])).sort((a, b) => a[2] - b[2] || a[1] - b[1]); for (const [q] of L) if (q.color >= 0 && !used.has(q.color)) used.add(q.color); else q.color = -1;
  for (const [q, i] of L) if (q.color < 0) { q.color = [...family(s, i), 0, 1, 2, 3, 4, 5, 6, 7].find(c => !used.has(c)) ?? 0; used.add(q.color); }
}
export function nextColour(s, q, d = 1) { const used = new Set(s.teams.flatMap(T => T.seats).filter(a => a !== q).map(a => a.color)); for (let k = 1; k < 9; k++) { const c = (q.color + d * k + 16) % 8; if (!used.has(c)) { q.color = c; return; } } }

// --- battle groups (Squads, Search & Destroy): a list of cards inside a budget ---------------------------------------------
export const kitCards = f => [...Object.keys(SQUADS).filter(k => !SQUADS[k].hidden && !['medevac', 'support'].includes(k)), ...Object.keys(VEHICLES).filter(k => { const v = VEHICLES[k]; return v.side.includes(f) && ['tank', 'ifv', 'apc', 'car', 'aa'].includes(v.cls2) || k === 'ambulance'; })];
export const cardCost = (k, f) => Math.round((SQUADS[k] || VEHICLES[k]).cost * (SQUADS[k] ? FACTIONS[f].disc : 1)); // rebel infantry is half price, as in the shop
export const kitCost = (kit, f) => kit.reduce((a, k) => a + cardCost(k, f), 0);
const cleanKit = (kit, f) => { const ok = new Set(kitCards(f)); return (Array.isArray(kit) ? kit : []).filter(k => ok.has(k)).slice(0, 16); };
const WISH = { west: ['rifle', 'mg', 'at', 'rifle', 'recon', 'stryker', 'mg', 'at', 'bradley', 'rifle', 'sniper', 'leopard2'], east: ['rifle', 'mg', 'at', 'rifle', 'recon', 'btr80', 'mg', 'at', 'bmp3', 'rifle', 'sniper', 't90'], rebel: ['rifle', 'mg', 'at', 'rifle', 'technical', 'rifle', 'mg', 'at', 'recon', 'technical', 'rifle', 't72', 'mortar'] };
export function autoKit(f, budget) { const out = []; let left = budget; for (let n = 0; n < 3; n++) for (const k of WISH[f]) { const c = cardCost(k, f); if (c <= left && out.length < 12) { out.push(k); left -= c; } } return out; }
export function autoKits(s, keep) { const b = s.p[s.mode + '.budget']; s.kits = s.teams.map((T, i) => keep && s.kits[i]?.length && kitCost(s.kits[i], T.faction) <= b && cleanKit(s.kits[i], T.faction).length === s.kits[i].length ? s.kits[i] : autoKit(T.faction, b)); }

// --- Defend: the waves ------------------------------------------------------------------------------------------------------
const LIGHT = { west: 'mrap_west', east: 'mrap_east', rebel: 'technical' }, CARRY = { west: 'bradley', east: 'bmp3', rebel: 'technical' }, TANK = { west: 'leopard2', east: 't90', rebel: 't72' }, GUN = { west: 'howitzer', east: 'grad', rebel: 'katyusha' }, HEAVY = { west: 'howitzer', east: 'tos', rebel: 'scud' }, HELI = { west: 'ah64', east: 'hind', rebel: 'landdrone' };
const WAVE = [['probe', { rifle: 1 }], ['mixed', { rifle: .6, light: .4 }], ['armour', { tank: .55, rifle: .3, mortar: .15 }], ['storm', { rifle: .7, mg: .15, at: .15 }], ['guns', { gun: .35, rifle: .4, carry: .25 }], ['drones', { recon: .35, rifle: .4, light: .25 }], ['air', { heli: .5, rifle: .35, at: .15 }], ['iron', { tank: .7, carry: .3 }], ['heavy', { heavy: .4, rifle: .35, mg: .1, tank: .15 }], ['all', { tank: .35, carry: .2, rifle: .3, heli: .15 }]];
export function waveScript(n, f, strength = 1, air = true) {
  const kind = k => ({ light: LIGHT, carry: CARRY, tank: TANK, gun: GUN, heavy: HEAVY, heli: HELI })[k]?.[f] || k, out = [];
  for (let i = 0; i < n; i++) { let [say, mix] = WAVE[i % WAVE.length]; if (say === 'air' && !air) [say, mix] = WAVE[3]; const B = strength * (330 + 210 * i + 13 * i * i), u = {}; for (const [k, q] of Object.entries(mix)) { if (k === 'heli' && !air) continue; const id = kind(k), c = cardCost(id, f), m = Math.round(B * q / c); if (m > 0) u[id] = (u[id] || 0) + m; } if (!Object.keys(u).length) u.rifle = 1; out.push({ n: i + 1, say, units: Object.entries(u) }); }
  return out;
}

// Size of every wave: the chosen strength, and three quarters more for every further defender
export const waveFactor = s => s.p['defend.strength'] / 100 * (1 + .75 * (Math.max(1, s.teams[0].seats.filter(q => q.who !== 'open' && q.who !== 'closed').length) - 1));

// --- map code: every map option in twelve characters ------------------------------------------------------------------------
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', F2 = [['seed', 20], ['type', 3, Object.keys(MAP_TYPES)], ['size', 2, ['small', 'medium', 'large', 'xlarge']], ['theme', 2, THEMES], ['time', 1, ['day', 'dusk']], ['storm', 1, [false, true]], ['towns', 4], ['rivers', 2], ['woods', 2], ['hills', 2], ['city', 2, ['none', 'city', 'industrial']], ['starts', 1, ['facing', 'corners']], ['flags', 4], ['sides', 2, [2, 3, 4]]];
// Codes of version 2 are still read and mean generator version 2. Version 3 has room for more sizes: rivers, city and sides share five bits (mix)
const MIX = [0, 1, 2].flatMap(rivers => ['none', 'city', 'industrial'].flatMap(city => [2, 3, 4].map(sides => ({ rivers, city, sides })))), F3 = [...F2.filter(f => !['size', 'rivers', 'city', 'sides'].includes(f[0])), ['size', 3, ['small', 'medium', 'large', 'xlarge', 'huge', 'giant']], ['mix', 5, MIX]], mixOf = m => Math.max(0, MIX.findIndex(q => Object.keys(q).every(k => q[k] === (m[k] ?? DEFAULT_MAP[k]))));
const scramble = (b, c) => { const r = rng32(c * 7919 + 5), a = BigInt(Math.floor(r() * 33554432)), d = BigInt(Math.floor(r() * 33554432)); return b ^ (a << 25n | d); }; // 50 payload bits (2 of them the version), 10 check bits
const check = b => hashStr(b.toString(36)) & 1023;
export function mapCode(m) { const old = (m.old || m.v || MAP_V) < 3; let b = old ? 2n : 3n; for (const [k, n, L] of old ? F2 : F3) { const v = k === 'mix' ? mixOf(m) : L ? Math.max(0, L.indexOf(m[k] ?? DEFAULT_MAP[k] ?? L[0])) : Math.max(0, Math.min((1 << n) - 1, m[k] ?? DEFAULT_MAP[k] ?? 0)); b = b << BigInt(n) | BigInt(v); } const c = check(b); let x = scramble(b, c) << 10n | BigInt(c), s = ''; for (let i = 0; i < 12; i++) { s = ABC[Number(x & 31n)] + s; x >>= 5n; } return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8); }
export function readCode(code) {
  const s = String(code || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); if (s.length !== 12) return null; let x = 0n; for (const ch of s) { const i = ABC.indexOf(ch); if (i < 0) return null; x = x << 5n | BigInt(i); }
  const c = Number(x & 1023n); let b = scramble(x >> 10n, c); if (check(b) !== c) return null; const m = {}, old = b >> 48n === 2n; for (const [k, n, L] of [...(old ? F2 : F3)].reverse()) { const v = Number(b & BigInt((1 << n) - 1)); b >>= BigInt(n); if (L && L[v] === undefined) return null; if (k === 'mix') Object.assign(m, L[v]); else m[k] = L ? L[v] : v; } if (old) m.old = 2; return b === (old ? 2n : 3n) && m.seed > 0 && m.flags > 0 ? m : null;
}
export const fixedOf = m => Object.keys(MAPS).find(id => Object.entries(MAPS[id]).every(([k, v]) => k === 'name' || k === 'storm' || k === 'flags' || m[k] === v)) || '';
// Own maps have no code: what makes two of them the same is the code of the ground and the changes. Tag = what the list of games shows of a map
export const mapKey = m => mapCode(m) + (m.edits ? ':' + hashStr(JSON.stringify([m.edits.sides, m.edits.flags, m.edits.starts, m.edits.ops])).toString(36) : ''), mapTag = m => mapCode(m) + (m.edits ? '*' : ''), flagsOf = m => m.edits?.flags?.length || m.flags;
export const mapName = id => has('fmap.' + id) ? t('fmap.' + id) : MAPS[id].name, placeOf = m => { if (m.edits) return m.edits.name || t('ed.unnamed'); const f = fixedOf(m); return f ? mapName(f) : local(placeNames(m, 1)[0]); };

// --- texts ------------------------------------------------------------------------------------------------------------------
export const diffText = v => `${v} %, ${t('diff.' + v)}`, genName = g => t('gen.' + g), howText = g => t(`gen.${g}.how`),
  /* a computer player in plain words: aiText(player.ai, mode); short = for the head of a column */ aiText = (a, mode, short) => !a ? '' : mode === 'tutorial' ? t('setup.computer') : a.general === 'idle' || !a.general ? t('ai.idle') : short ? t('ai.short', { n: a.difficulty }) : t('ai.how', { how: howText(mode === 'defend' ? 'echelon' : a.general), n: a.difficulty });
export function valText(id, v) {
  const r = ROWS[id] || MAPROWS[id] || {}, k = `val.${id}.${v}`; if (has(k)) return t(k); if (typeof v === 'boolean') return t(v ? 'val.on' : 'val.off'); switch (r.f) { case 'pct': return Math.round(v * 100) + ' %'; case 'min0': return v ? t('val.min', { n: v }) : t('val.none'); case 'sec': return v < 60 || v % 60 ? (v >= 60 ? Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') : t('val.sec', { n: v })) : t('val.min', { n: v / 60 }); case 'x': return v + '×'; case 'diff': return diffText(v); } return typeof v === 'number' ? String(v) : t(k);
}
// What the mode means with the values chosen right now: three to five plain sentences.
export function rulesText(s) {
  const p = s.p, o = []; const add = (k, v) => o.push(t('rule.' + k, v)), many = () => { const { N } = crowdOf(s), m = menEach(N); if (m) add('many', { n: N, m: p.cap ? Math.min(p.cap, m) : m }); }; switch (s.mode) {
    case 'skirmish': if (p.goal === 'legacy') { add('legacy'); add('legacy2'); } else { add('flags', { n: flagsOf(s.map) }); add('tickets', { n: ticketsOf(s) }); add('out'); } many(); break;
    case 'squads': add('squads'); add(p['squads.goal'] === 'hold' ? 'squadsHold' : 'squadsWipe', { t: valText('squads.hold', p['squads.hold']) }); add(p['squads.relief'] ? 'squadsRelief' : 'squadsNone', { n: t('rule.times.' + p['squads.relief']), t: valText('squads.gap', p['squads.gap']) }); break;
    case 'sd': add(p['sd.sites'] > 1 ? 'sd' : 'sd1', { n: p['sd.sites'] }); add('sdPlant', { p: valText('sd.plant', p['sd.plant']), f: valText('sd.fuse', p['sd.fuse']), d: valText('sd.defuse', p['sd.defuse']) }); add('sdTime', { t: valText('sd.time', p['sd.time']) }); add(p['sd.rounds'] > 1 ? 'sdRounds' : 'sdOne', { n: p['sd.rounds'], w: (p['sd.rounds'] >> 1) + 1 }); break;
    case 'defend': add(p['defend.first'] ? 'defend' : 'defendNow', { t: valText('defend.first', p['defend.first']) }); if (s.teams[0].seats.length > 1) add('defendCo', { n: s.teams[0].seats.length }); add(p['defend.waves'] ? 'defendWin' : 'defendEndless', { n: p['defend.waves'] }); add('defendLose', { t: valText('defend.hold', p['defend.hold']) }); break;
    case 'front': add('front', { n: ticketsOf(s) }); add(p['front.role'] === 'attack' ? 'frontA' : 'frontD'); add('frontHq'); if (p['front.reserve']) add('frontRes'); if (mapOpt(s.map).time === 'dusk' && nightOf(p.limit, 'dusk')) add(p.limit ? 'frontDusk' : 'frontDark', { n: p.limit }); else if (p.limit) add('frontTime', { n: p.limit }); many(); break;
    case 'sandbox': add('sandbox'); add('sandbox2'); add(p['sandbox.enemy'] === 'ai' ? 'sandboxAi' : p['sandbox.enemy'] === 'idle' ? 'sandboxIdle' : 'sandboxNone'); break;
  } if (p.limit && ['skirmish', 'squads'].includes(s.mode)) add('limit', { n: p.limit }); return o;
}
export const facName = f => t('fac.' + f), aiName = (f, n) => { const [a, b] = nameOf(f, n); return t('ai.rank' + n % 4) + ' ' + (f === 'rebel' ? a : b); };
// A battle for a sector of the front is a conquest, on the front, in the lobby and in the report of it
export const titleOf = o => { const m = o.mode || 'skirmish'; return t(m === 'skirmish' && (o.sector || o.setup?.sector) ? 'mode.conquest' : 'menu.' + m); };

// A battle of FRONTLINES that begins at dusk goes on into the night, one that begins by day ends in the evening: from which minute to which the light goes over. NIGHT = false: switched off until its light has been looked at in the real picture
const NIGHT = false;
export const nightOf = (limit, time) => { if (!NIGHT || time !== 'dusk' && !limit) return null; const L = limit || 40; return (time === 'dusk' ? [L * .06, L * .5] : [L * .62, L]).map(v => Math.round(v * 2) / 2); };
// --- battles of many ----------------------------------------------------------------------------------------------------------
// From nine people on nobody leads as many men as in a small battle, so that never more than about 2400 are on their feet and every computer can follow; and tickets, recruits and what missing flags cost grow with the sides, so that the battle lasts and a flag stays worth what it is. All of it goes into the rules of the match (sim/rules.js), so that everybody counts the same and a saved battle keeps it.
// N people in all -> men each of them may lead: 10: 150, 12: 130, 16: 105, 20: 90, 24: 80, 30: 70, 40: 60
export const menEach = N => N < 9 ? 0 : 5 * Math.round((30 + 1200 / N) / 5);
// n on the largest side, flags, sides -> { times: tickets, men: recruits a minute and flag, menhq: a minute with a base, bleed: seconds a ticket and missing flag }, null up to four people a side
export const scaleOf = (n, flags, sides = 2) => { if (n < 5) return null; const all = (2.75 + 6 / n) * n, r = v => Math.round(v * 10) / 10; return { times: Math.min(n * n / 16, n / 2, 2.5 + n / 4, 7.5) * (sides < 3 ? 1 : 1.3 - .15 * sides) /* tried out with generals: ten against ten 46 minutes, twenty against twenty about an hour. With three or four sides it is only over when the last but one is beaten, so everybody starts with fewer */, menhq: r(all * .25), men: r(all * .75 / Math.max(1, flags / sides)), bleed: r(14 * 4 / n) }; };
const people = s => s.teams.map(T => T.seats.filter(q => q.who !== 'open' && q.who !== 'closed' || q.who === 'open' && s.fill).length), crowdOf = s => { const L = people(s); return { N: L.reduce((a, b) => a + b, 0), S: scaleOf(Math.max(...L), flagsOf(s.map), L.length) }; };
export const ticketsOf = s => Math.round(s.p.tickets * (crowdOf(s).S?.times || 1) / 25) * 25;

// --- the result -------------------------------------------------------------------------------------------------------------
export function buildOpt(s, { seed = newSeed(), player = '', watch = false } = {}) {
  const p = s.p, r = rng32(seed), mode = s.mode === 'skirmish' ? p.goal : s.mode, gen = GENERALS.slice(0, -1), named = new Set(), last = a => a.slice(a.indexOf(' ') + 1), call = (f, v) => { let a = aiName(f, v); for (let k = 1; k < 160 && (named.has(a) || k < 60 && named.has(last(a))) /* no two of them with the same family name, as long as there are enough */; k++) a = aiName(f, v + k * 31 + (k >> 5)); named.add(a); named.add(last(a)); return a; }; let me = watch ? -1 : 0, n = 0; // no two computer players of one name
  const teams = s.teams.map((T, i) => ({ faction: T.faction, players: T.seats.filter(q => q.who !== 'open' && q.who !== 'closed').map((q, k) => { const f = q.faction || T.faction, human = !watch && (q.who === 'me' || q.who === 'net'); if (human && q.who === 'me') me = n; n++; return { name: human ? (q.name || player || t('me')) : q.name || call(f, Math.floor(r() * 99999)), color: q.color, faction: f, ai: human ? null : { general: q.general === 'random' ? gen[Math.floor(r() * gen.length)] : q.general, difficulty: q.diff, supply: q.diff / 100 } }; }) })).filter(T => T.players.length);
  const rules = { mode, tickets: p.tickets, start: p.start, supply: p.supply, cap: p.cap, fog: p.fog, minimap: p.minimap, friendly: p.friendly, limit: p.limit };
  const N = teams.reduce((a, T) => a + T.players.length, 0), S = ['skirmish', 'front'].includes(s.mode) ? scaleOf(Math.max(...teams.map(T => T.players.length)), flagsOf(s.map), teams.length) : null; if (menEach(N)) rules.cap = Math.min(p.cap || 1e9, menEach(N)); if (S) { const { times, ...more } = S; Object.assign(rules, more, { tickets: Math.round(p.tickets * times / 25) * 25 }); }
  const g = k => p[s.mode + '.' + k]; switch (s.mode) {
    case 'squads': rules.start = 0; rules.squads = { goal: g('goal'), hold: g('hold'), kit: s.kits.map(k => k.slice()), relief: g('relief'), gap: g('gap') }; break;
    case 'sd': rules.start = 0; rules.limit = 0; rules.sd = { attacker: g('role') === 'attack' ? 0 : 1, sites: g('sites'), rounds: g('rounds'), time: g('time'), plant: g('plant'), fuse: g('fuse'), defuse: g('defuse'), swap: g('rounds') > 1 && g('swap'), kit: s.kits.map(k => k.slice()) }; break;
    case 'front': { const att = g('role') === 'attack' ? 0 : 1, own = (f, b) => autoKit(f, b).map(kind => ({ kind, vet: 0 })), each = (F, n) => teams.flatMap(T => T.players).length && teams.map((T, i) => own(T.faction, F(i) * T.players.length)).map(L => L.slice(0, n)); rules.front = { attacker: att, tickets: teams.map(() => rules.tickets), start: teams.map(T => p.start * T.players.length), army: each(() => 900, 10), reserve: each(() => g('reserve'), 24), fort: teams.map((_, i) => i === att ? 0 : g('fort')), hq: { men: 3, r: 70, time: 180 }, every: 240, first: 180, day: 0, sector: '', name: '' }; break; }
    case 'defend': rules.limit = 0; rules.defend = { team: 0, hold: g('hold'), front: g('front'), first: g('first'), gap: g('gap'), late: 240, fob: g('fob'), script: waveScript(g('waves') || 20, s.teams[1].faction, waveFactor(s), g('air')), more: g('waves') ? 0 : 1.18 }; break;
    case 'sandbox': rules.endless = true; rules.limit = 0; rules.sandbox = { free: g('free'), instant: g('instant'), place: g('place'), tech: g('tech'), god: g('god'), enemy: g('enemy') }; if (g('enemy') !== 'ai') teams.forEach((T, i) => T.players.forEach(q => { if (q.ai) q.ai = { general: 'idle', difficulty: 0, supply: 0 }; })); break;
    case 'tutorial': rules.endless = true; rules.limit = 0; rules.tutorial = { lesson: s.lesson }; break;
  }
  const M_ = { ...s.map, sides: Math.max(2, teams.length) }, map = mapOpt(M_); if (rules.front && nightOf(p.limit, map.time)) rules.front.night = nightOf(p.limit, map.time); return { mode: s.mode, map, seed, teams, rules, me, speed: p.speed, title: titleOf(s), place: placeOf(M_), code: M_.edits ? '' : mapCode(M_), setup: structuredClone(s) };
}
// How a battle went for one player: win, loss, draw, or end for whoever only watched. Whoever has given up while his side fought on has lost it, even if they win it without him
export const moodOf = (S, me) => { const P = S?.players?.[me], w = S?.over?.team ?? -1; return !P ? 'end' : w < 0 ? 'draw' : w === P.team && !P.gave ? 'win' : 'loss'; };
// The same facts one by one, for lists and headlines
export const factsOf = o => { const m = o.map || {}; return { mode: titleOf(o), sides: (o.teams || []).map(T => T.players.length).join(' v '), place: o.place || (m.seed ? placeOf(m) : ''), size: m.size ? valText('size', m.size) : '', theme: m.theme ? valText('theme', m.theme) : '', time: m.time ? valText('time', m.time) : '', code: o.code || (m.seed && !m.edits ? mapCode(m) : '') }; };
// One line for lists: "Skirmish · 2v2 · Golden Fields"
export const describe = o => [titleOf(o), o.teams.map(T => T.players.length).join('v'), o.place || placeOf(o.map)].join(' · ');
