// Computer players of a match, for the page, the tests and the server alike.
//   const G = makeGenerals(world);  ...  every tick: world.step([...commands of people, ...thinkAll(world, G)])
// A computer player is players[].ai = { general | style, difficulty | level (percent), supply } (match options, ui/modes-def.js). general: gambit | echelon | dem | fox | siege | random; 'idle' = nobody thinks for him.
// ai.supply is the factor on his income and part of the match options, so that every machine of a network game counts the same: prepare(opt) fills it in where it is missing.
import { General, strict, PARTS } from './general.js';
import { survey } from './know.js';
import { STYLES, STYLE_IDS, ALIAS, PLAN_TEXT, skill } from './styles.js';
import { clamp } from '../sim/gmath.js'; import { fault } from '../sim/fault.js';
export { General, STYLES, STYLE_IDS, PLAN_TEXT, PARTS, survey, strict, skill };
const OLD = [50, 100, 150, 200]; // levels 0..3 of early save files

// What kind of general? null = nobody thinks for this player
export function kind(ai) { if (!ai) return null; const style = ai.general ?? ai.style ?? 'gambit'; let level = ai.difficulty ?? ai.level ?? 100; if (style === 'idle' || style === 'none' || level < 0 || ai.difficulty === 0) return null; if (ai.difficulty === undefined && level <= 3) level = OLD[level | 0]; level = clamp(Math.round(level), 25, 400); return { style: ALIAS[style] || style, level, supply: ai.supply ?? clamp(level / 100, .25, 4) }; }
// Fills in the income factor of all computer players of a match description
export function prepare(opt) { for (const T of opt.teams || []) for (const p of T.players || []) { const k = kind(p.ai); if (k && p.ai.supply === undefined) p.ai.supply = k.supply; } return opt; }
export function makeGenerals(w) { const L = []; let land = null; for (const P of w.players) { const k = kind(P.ai); if (!k || w.game.drives?.(P.i)) continue; // some modes move the units themselves (sim/modes/)
    if (P.ai.supply === undefined) P.ai.supply = k.supply; land ||= survey(w); L.push(new General(w, P.i, { style: k.style, level: k.level, seed: w.opt?.seed ?? 1, land })); } return L; }
// What a general is up to is told to the other generals of his side (team.js), as people do over the radio
export function tell(w, L, cmds) { for (const c of cmds) { if (c.c !== 'plan') continue; const team = w.players[c.p].team; for (const g of L) if (g.p !== c.p && g.team === team) g.heard?.(w, { t: 'plan', pl: c.p, team, k: c.k, pts: c.pts, units: c.units, f: c.f }); } }
// They think before the step of the world. A general whose turn breaks loses this turn, on every computer the same one; without that the step would never come, and the battle would stand still for everybody
export function thinkAll(w, L) { const out = []; for (const g of L) try { for (const c of g.think(w)) out.push(c); } catch (e) { fault(w, e, null, 'general ' + g.p); } if (L.length > 1) try { tell(w, L, out); } catch (e) { fault(w, e, null, 'the generals talking'); } return out; }
