// All ways to play. A mode is a table of functions (w = world, G = w.game, state in G.m), every one of them optional:
//   init(w, G) when the world is made, start(w, G) when everything stands, step(w, G) every tick, lost(w, G, team) -> reason why this side is beaten or '', timeUp(w, G), manLost, baseLost, head(w, G, team) headline for the top bar
//   bare(w, G, team) no base at the start, bar(w, G, player, kind, x, y) why nothing may be built there, keeps(w, G, structure) cannot be taken by standing in it, drives(w, G, player) the mode moves this player's units
//   noflags = flags are not captured and bring no men, always = the end is checked although rules.endless is set, cmds = commands { name(w, G, c, P) }
import { conquest, legacy } from './conquest.js';
import { squads } from './squads.js';
import { sd } from './sd.js';
import { defend } from './defend.js';
import { front } from './front.js';
import { sandbox } from './sandbox.js';
import { tutorial } from './tutorial.js';
export const MODES = { conquest, legacy, squads, sd, defend, front, sandbox, tutorial };
