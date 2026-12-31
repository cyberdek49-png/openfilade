// Which parts make up a battle, in the order they are stepped. Used by the page, the server, the tests and the replay reader, so that all of them build exactly the same world.
//   const w = makeWorld(opt)         opt as in ui/modes-def.js buildOpt()
import { World } from './world.js';
import { makePlan } from './bplan.js';
import { Vehicles } from './vehicles.js';
import { Build } from './build.js';
import { Air } from './air.js';
import { Drones } from './drones.js';
import { Artillery } from './artillery.js';
import { Storm } from './storm.js';
import { Drills } from './drills.js';
import { Captives } from './captives.js';
import { Stats } from './stats.js';
import { Hand } from './hand.js';
import { Roll } from './roll.js';
import { prepare } from '../ai/index.js';
export const MODULES = [Vehicles, Build, Air, Drones, Artillery, Storm, Drills, Captives, Stats];
export const makeWorld = (opt, more = {}) => { const w = new World(prepare(opt), { makePlan, modules: MODULES, ...more }); w.mods.push(new Hand(w)); new Roll(w); return w; }; // last of all, so that battles saved before it existed find their parts at the old places (save.js)
