// Factions, squads, vehicles, structures. cost = supply, men = manpower, t = seconds to train or assemble.
import { even } from './weapons.js';
export const SIDES = ['west', 'east', 'rebel'];
export const FACTIONS = {
  west: { id: 'west', name: 'West', adj: 'Western', paint: 'camo_west', voice: 'west', men: 34, disc: 1, spread: 1, jam: 1200 },
  east: { id: 'east', name: 'East', adj: 'Eastern', paint: 'camo_east', voice: 'east', men: 40, disc: 1, spread: 1.06, jam: 1500 },
  rebel: { id: 'rebel', name: 'Rebels', adj: 'Rebel', paint: 'camo_rebel', voice: 'rebel', men: 45, disc: .5, spread: 1.5, jam: 240 },
};
// What each role carries, per faction: [main weapon, second weapon]. rk = sight range in metres.
const W3 = (w, e, r) => ({ west: w, east: e, rebel: r });
export const ROLES = {
  rifle:    { name: 'Rifleman', sight: 78, w: W3(['m4'], ['ak74'], ['akm']), nades: 2, smokes: 1 },
  leader:   { name: 'Squad leader', sight: 84, w: W3(['m4'], ['ak74'], ['akm']), nades: 2, smokes: 2 },
  support:  { name: 'Ammo bearer', sight: 74, w: W3(['m4'], ['ak74'], ['akm']), nades: 1, smokes: 1, crate: 1 },
  mg:       { name: 'Machine gunner', sight: 112, w: W3(['m240'], ['pkm'], ['pkm']), nades: 0, smokes: 0 },
  saw:      { name: 'Automatic rifleman', sight: 86, w: W3(['m249'], ['pkm'], ['pkm']), nades: 1, smokes: 0 },
  at:       { name: 'Rocket gunner', sight: 80, w: W3(['m4', 'at4'], ['ak74', 'rpg7'], ['akm', 'rpg7']), nades: 1, smokes: 0 },
  medic:    { name: 'Medic', sight: 70, w: W3(['carbine'], ['carbine'], ['carbine']), nades: 0, smokes: 3, heal: 1 },
  marksman: { name: 'Marksman', sight: 122, w: W3(['dmr'], ['svd'], ['svd']), nades: 0, smokes: 1 },
  sniper:   { name: 'Sniper', sight: 150, w: W3(['sniper'], ['sniper'], ['svd']), nades: 0, smokes: 1, stealth: .45 },
  spotter:  { name: 'Spotter', sight: 160, w: W3(['m4'], ['ak74'], ['akm']), nades: 1, smokes: 2, stealth: .5 },
  engineer: { name: 'Engineer', sight: 70, w: W3(['carbine'], ['carbine'], ['carbine']), nades: 1, smokes: 1, repair: 1, c4: 2 },
  manpads:  { name: 'Anti-air gunner', sight: 110, w: W3(['carbine', 'stinger'], ['carbine', 'igla'], ['akm', 'igla']), nades: 0, smokes: 0 },
  mortar:   { name: 'Mortar gunner', sight: 76, w: W3(['carbine', 'mortar'], ['carbine', 'mortar'], ['akm', 'mortar']), nades: 0, smokes: 0, crew: 1 },
  loader:   { name: 'Loader', sight: 72, w: W3(['carbine'], ['carbine'], ['akm']), nades: 0, smokes: 1, crate: 1 },
  atgm:     { name: 'Missile gunner', sight: 150, w: W3(['carbine', 'javelin'], ['carbine', 'kornet'], ['akm', 'kornet']), nades: 0, smokes: 0, crew: 1 },
  drone:    { name: 'Drone operator', sight: 80, w: W3(['m4'], ['ak74'], ['akm']), nades: 1, smokes: 1, drones: 4 },
  gunner:   { name: 'Gunner', sight: 118, w: W3(['m4'], ['ak74'], ['akm']), nades: 1, smokes: 0 }, // the heavy gun itself belongs to the post he stands on
  observer: { name: 'Observer', sight: 150, w: W3(['m4'], ['ak74'], ['akm']), nades: 1, smokes: 1 },
  runner:   { name: 'Runner', sight: 70, w: W3(['m4'], ['ak74'], ['akm']), nades: 1, smokes: 1, crate: 1 },
  crew:     { name: 'Crewman', sight: 60, w: W3(['pistol'], ['pistol'], ['akm']), nades: 0, smokes: 0 },
};
const SQ = (id, name, cost, t, roles, o = {}) => ({ id, name, cost, men: roles.length, t, roles, ...o });
export const SQUADS = Object.fromEntries([
  SQ('rifle', 'Rifle Squad', 275, 41, ['leader', 'rifle', 'rifle', 'at', 'support', 'rifle', 'rifle', 'rifle', 'rifle'], { up: { med: [6, 'medic'], research: [7, 'marksman'] }, desc: 'Backbone of the army. Takes and holds ground, storms trenches and houses. A medic joins once you own a Medic Tent, a marksman with a Research Centre.' }),
  SQ('mg', 'MG Team', 190, 34, ['mg', 'support', 'mg', 'support', 'rifle'], { desc: 'Two machine guns. Pins whatever it can see. Slow to set up, deadly from windows and trenches.' }),
  SQ('at', 'AT Team', 145, 20, ['at', 'at', 'rifle'], { desc: 'Two rocket gunners. Four hits kill a tank from the front, one or two from behind.' }),
  SQ('recon', 'Recon Team', 420, 32, ['marksman', 'drone', 'rifle', 'rifle'], { desc: 'Sees far. A scout drone finds targets for your guns, four FPV drones attack them: let them fly on their own or steer them yourself.' }),
  SQ('engineer', 'Engineers', 440, 34, ['engineer', 'engineer', 'engineer', 'engineer', 'rifle', 'rifle'], { desc: 'Repair vehicles and buildings, lay mines and wire, blow walls open.' }),
  SQ('manpads', 'MANPADS Team', 400, 24, ['manpads', 'rifle'], { desc: 'Shoulder-fired missiles against helicopters and jets.' }),
  SQ('mortar', 'Mortar Section', 440, 36, ['mortar', 'loader', 'mortar', 'loader'], { desc: 'Two tubes. High-explosive or smoke on any spot within 250 m. Loaders fetch new rounds.' }),
  SQ('sniper', 'Sniper Pair', 600, 30, ['sniper', 'spotter'], { need: 'research', desc: 'One shot, one casualty, up to 280 m. Hard to spot while still.' }),
  SQ('atgm', 'ATGM Team', 700, 40, ['atgm', 'loader', 'rifle'], { need: 'research', desc: 'Guided missiles. A hit is almost always a kill, 330 m reach.' }),
  SQ('support', 'Support Squad', 60, 12, ['support', 'support', 'support'], { desc: 'Cheap hands: carry ammunition to mortars, outposts and squads at the front.' }),
  SQ('sf', 'Special Forces', 735, 8, ['leader', 'saw', 'sniper', 'at', 'drone'], { need: 'research', drop: 1, vet: 3, desc: 'Fully trained veterans. They parachute exactly where you point.' }),
  SQ('medevac', 'Medevac', 42, 8, ['medic'], { need: 'medic', auto: 'medevac', from: 'medic', desc: 'Goes out on his own to fetch the wounded within 170 m of the tent.' }),
  SQ('hqguard', 'HQ Guard', 0, 0, ['mg', 'at', 'manpads'], { hidden: 1 }), SQ('outpostcrew', 'Outpost Crew', 0, 0, ['gunner', 'gunner', 'observer'], { hidden: 1 }), SQ('runner', 'Runner', 30, 6, ['runner'], { hidden: 1, auto: 'runner', from: 'outpost', desc: 'Fetches two crates at a time from the base for the outpost.' }), SQ('crew', 'Vehicle Crew', 0, 0, ['crew', 'crew', 'crew'], { hidden: 1 }),
  SQ('opgunner', 'Gunner', 26, 7, ['gunner'], { hidden: 1, from: 'outpost', post: 2, desc: 'Takes one of the two heavy machine guns of the outpost.' }), SQ('opwatch', 'Observer', 26, 7, ['observer'], { hidden: 1, from: 'outpost', post: 1, desc: 'Watches the ground in front of the outpost with his binoculars. Takes a gun when its gunner falls.' }), SQ('opmedic', 'Medic', 42, 8, ['medic'], { hidden: 1, from: 'outpost', post: 1, desc: 'Stays in the outpost and treats everybody who is hit in it or close by.' }), // post = how many of them an outpost has, sim/outpost.js
].map(s => [s.id, s]));

// Vehicles. cls: trk | whl | heli. hp and armour: explosive points x1 front, x1.5 side, x3 rear; soft = every hit counts x4.2, weak = extra factor for direct hits of one kind of weapon, small arms hurt it. v = top speed m/s on good ground, acc m/s2, tr = turn rate rad/s, seats = passengers.
// guns: [weapon, part it turns with ('turret' | 'roof' | 'hull'), muzzle name, turn rate rad/s]. dims: half length, half width, height.
const V = (id, name, side, cost, o) => ({ id, name, side, cost, slots: 2, men: 3, t: 20, hp: 300, sight: 118, v: 5.4, acc: 1.8, tr: .75, cls: 'trk', seats: 0, guns: [], smoke: 0, ...o });
export const VEHICLES = Object.fromEntries([
  V('leopard2', 'Leopard 2A7V', ['west'], 610, { need: 'research', men: 4, t: 40, v: 5.6, dims: [3.85, 1.87, 2.7], smoke: 2, sight: 130, boom: .75, guns: [['l55', 'turret', 'main', .8], ['coax_w', 'turret', 'coax', .8], ['roof50', 'roof', 'roof', 1.8]], cls2: 'tank', desc: 'Main battle tank. Lead with the front plate: it takes four rockets or three shells there, the rear hardly any.' }),
  V('bradley', 'M2A3 Bradley', ['west'], 421, { t: 31, v: 5.8, seats: 6, dims: [3.27, 1.65, 2.9], smoke: 2, hp: 240, weak: { shell: 1.2 }, boom: .5, guns: [['bushmaster', 'turret', 'main', 1.1], ['coax_w', 'turret', 'coax', 1.1], ['tow', 'turret', 'tow', 1.1]], cls2: 'ifv', desc: 'Carries six men, 25 mm cannon, TOW missiles.' }),
  V('stryker', 'M1130 Stryker', ['west'], 215, { men: 2, t: 20, cls: 'whl', v: 9.2, acc: 2.4, tr: .7, seats: 9, dims: [3.47, 1.36, 2.6], smoke: 1, hp: 190, guns: [['roof50', 'roof', 'roof', 1.8]], cls2: 'apc', desc: 'Fast eight-wheeled carrier for nine men.' }),
  V('mrap_west', 'MRAP', ['west'], 220, { men: 2, t: 16, cls: 'whl', v: 10, acc: 2.6, tr: .85, seats: 6, dims: [3.1, 1.25, 2.9], hp: 130, guns: [['roof50', 'roof', 'roof', 2.2]], cls2: 'car', desc: 'Armoured truck. Shrugs off mines and rifle fire.' }),
  V('howitzer', 'M119 Howitzer', ['west'], 405, { need: 'research', men: 5, slots: 1, t: 24, towed: 1, v: 6, acc: 1.4, tr: .6, cls: 'whl', dims: [2.6, 1.0, 1.7], hp: 90, soft: 1, sight: 70, guns: [['m119', 'hull', 'main', .25]], cls2: 'art', desc: 'Towed gun, 476 m reach, air-burst shells. Seven seconds to set up.' }),
  V('gepard', 'Flakpanzer Gepard', ['west'], 400, { need: 'research', t: 26, v: 5.8, dims: [3.84, 1.7, 3.0], hp: 240, boom: .4, sight: 150, guns: [['gepard35', 'turret', 'main', 1.7]], cls2: 'aa', desc: 'Radar-guided twin guns. Shoots down helicopters, drones, rockets and shells.' }),
  V('ah64', 'AH-64 Attack Helicopter', ['west'], 1552, { need: 'helipad', from: 'helipad', men: 2, t: 22, cls: 'heli', v: 24, acc: 6, tr: 1.3, dims: [6, 2.6, 3.9], hp: 330, sight: 190, flares: 3, guns: [['m230', 'nose', 'main', 2.2], ['hellfire', 'hull', 'missile', 9], ['hydra', 'hull', 'rocket', 9]], cls2: 'heli', desc: 'Hunts armour from a hover. Keep it away from missiles.' }),
  V('uh60', 'UH-60 Transport', ['west'], 1287, { need: 'helipad', from: 'helipad', men: 2, t: 20, cls: 'heli', v: 25, acc: 6, tr: 1.3, seats: 12, dims: [6.5, 1.3, 3.8], hp: 300, sight: 150, flares: 3, guns: [['m240', 'gunR', 'door', 2.2], ['m240', 'gunL', 'door', 2.2]], cls2: 'heli', desc: 'Lifts twelve men and lets them rope down anywhere. Two door gunners cover them.' }),
  V('t90', 'T-90M', ['east'], 672, { need: 'research', t: 40, v: 5.6, dims: [3.43, 1.89, 2.3], smoke: 2, sight: 126, boom: .9, guns: [['d125', 'turret', 'main', .75], ['coax_e', 'turret', 'coax', .75], ['kord', 'roof', 'roof', 1.8]], cls2: 'tank', desc: 'Main battle tank with reactive armour. Its carousel blows up spectacularly.' }),
  V('bmp3', 'BMP-3', ['east'], 421, { t: 31, v: 6, seats: 6, dims: [3.57, 1.65, 2.4], smoke: 2, hp: 230, weak: { shell: 2.3 }, boom: .7, guns: [['a100', 'turret', 'main', 1.0], ['a30', 'turret', 'second', 1.0], ['coax_e', 'turret', 'coax', 1.0], ['konkurs', 'turret', 'tow', 1.0]], cls2: 'ifv', desc: 'Carries six men, 100 mm and 30 mm guns, missiles.' }),
  V('btr80', 'BTR-80', ['east'], 215, { men: 2, t: 20, cls: 'whl', v: 9.2, acc: 2.4, tr: .7, seats: 8, dims: [3.82, 1.45, 2.4], smoke: 1, hp: 180, guns: [['kpvt', 'turret', 'main', 1.4], ['coax_e', 'turret', 'coax', 1.4]], cls2: 'apc', desc: 'Eight wheels, eight men, a 14.5 mm gun.' }),
  V('mrap_east', 'Armoured Truck', ['east'], 205, { men: 2, t: 16, cls: 'whl', v: 10, acc: 2.6, tr: .85, seats: 6, dims: [3.1, 1.25, 2.7], hp: 125, guns: [['kord', 'roof', 'roof', 2.2]], cls2: 'car', desc: 'Armoured truck. Shrugs off mines and rifle fire.' }),
  V('grad', 'BM-21 Grad', ['east'], 658, { need: 'research', t: 28, cls: 'whl', v: 8, acc: 1.8, tr: .55, dims: [3.68, 1.25, 3.0], hp: 110, soft: 1, sight: 70, boom: .9, guns: [['grad', 'turret', 'main', .35]], cls2: 'art', desc: 'Thirty rockets in fifteen seconds. Saturates a whole circle.' }),
  V('tos', 'TOS-1A', ['east'], 1960, { need: 'research', t: 44, v: 5.2, dims: [3.43, 1.89, 3.1], sight: 90, boom: 1, guns: [['tos', 'turret', 'main', .4]], cls2: 'art', desc: 'Thermobaric rockets, 50 to 260 m. Pick every impact point yourself.' }),
  V('kub', 'Kub SAM', ['east'], 400, { need: 'research', t: 26, v: 5.4, dims: [3.4, 1.52, 3.2], hp: 170, sight: 170, boom: .8, guns: [['kub', 'turret', 'main', .9]], cls2: 'aa', desc: 'Radar-guided missiles against aircraft, 520 m reach.' }),
  V('hind', 'Mi-24 Hind', ['east'], 1480, { need: 'helipad', from: 'helipad', men: 2, t: 24, cls: 'heli', v: 24, acc: 5.4, tr: 1.15, seats: 8, dims: [7, 2.6, 4.2], hp: 375, sight: 170, flares: 3, guns: [['yakb', 'nose', 'main', 2.0], ['ataka', 'hull', 'missile', 9], ['s8', 'hull', 'rocket', 9]], cls2: 'heli', desc: 'Flying armoured car: gunship and transport in one.' }),
  V('ka52', 'Ka-52', ['east'], 1552, { need: 'helipad', from: 'helipad', men: 2, t: 22, cls: 'heli', v: 25, acc: 6, tr: 1.5, dims: [6.7, 2.6, 4.2], hp: 330, sight: 190, flares: 3, guns: [['m230', 'nose', 'main', 1.8], ['ataka', 'hull', 'missile', 9], ['s8', 'hull', 'rocket', 9]], cls2: 'heli', desc: 'Agile attack helicopter with coaxial rotors.' }),
  V('technical', 'Technical', ['rebel'], 191, { men: 2, slots: 1, t: 12, cls: 'whl', v: 11, acc: 3.2, tr: 1.0, seats: 3, dims: [2.65, .95, 2.4], hp: 90, soft: .4, guns: [['dshk', 'bed', 'main', 2.0]], cls2: 'car', desc: 'Pick-up with a heavy machine gun. Fast, cheap, fragile.' }),
  V('rebel4x4', 'Raider 4x4', ['rebel'], 110, { men: 1, slots: 1, t: 9, cls: 'whl', v: 12, acc: 3.4, tr: 1.1, seats: 5, dims: [2.3, .9, 1.8], hp: 80, soft: .4, guns: [], cls2: 'car', desc: 'Moves five men in a hurry.' }),
  V('t72', 'T-72', ['rebel'], 640, { need: 'radar_truck', t: 38, v: 5.2, dims: [3.43, 1.8, 2.3], smoke: 1, sight: 118, boom: .95, guns: [['d125', 'turret', 'main', .6], ['coax_e', 'turret', 'coax', .6], ['kord', 'roof', 'roof', 1.6]], cls2: 'tank', desc: 'Captured main battle tank.' }),
  V('katyusha', 'Rocket Truck', ['rebel'], 186, { slots: 1, men: 2, t: 16, cls: 'whl', v: 9, acc: 2.2, tr: .7, dims: [2.9, 1.1, 2.8], hp: 80, soft: 1, sight: 66, boom: .7, guns: [['katyusha', 'turret', 'main', .5]], cls2: 'art', desc: 'Seven rockets off the back of a truck.' }),
  V('scud', 'Scud Launcher', ['rebel'], 2200, { need: 'radar_truck', men: 3, t: 50, cls: 'whl', v: 6.5, acc: 1.2, tr: .4, dims: [5.6, 1.5, 3.4], hp: 160, soft: .5, sight: 66, boom: 1, guns: [['scud', 'turret', 'main', .1]], cls2: 'art', desc: 'One missile levels a city block. Forty seconds from parking to launch, ten crates to reload.' }),
  V('landdrone', 'Land Drone', ['rebel'], 270, { men: 0, slots: 1, t: 12, cls: 'whl', v: 7, acc: 3, tr: 1.6, dims: [.8, .5, .7], hp: 60, sight: 50, stealth: .5, guns: [], cls2: 'drone', bomb: 'landdrone', desc: 'Remote-controlled bomb on wheels. Drives under tanks and into houses.' }),
  V('radar_truck', 'Radar Truck', ['rebel'], 285, { men: 2, t: 16, cls: 'whl', v: 8, acc: 1.8, tr: .6, dims: [3.4, 1.25, 3.4], hp: 100, soft: 1, sight: 200, unique: 1, guns: [], cls2: 'util', desc: 'Opens the line to outside help: tanks, Scud and the minimap. Protect it.' }),
  V('digger', 'Digger', ['west', 'east', 'rebel'], 320, { men: 1, slots: 1, t: 36, v: 5, acc: 1.6, tr: .9, dims: [2.5, 1.35, 2.9], hp: 120, soft: .5, sight: 66, guns: [], dig: 1, cls2: 'util', desc: 'Digs trenches and raises every building. Lose it and you stop growing.' }),
  V('lorry', 'Supply Lorry', ['west', 'east', 'rebel'], 135, { men: 1, slots: 1, t: 8, cls: 'whl', v: 9.5, acc: 2, tr: .6, dims: [3.5, 1.22, 2.9], hp: 95, soft: 1, sight: 46, auto: 'supply', guns: [], cls2: 'util', desc: 'Drives between the map edge and its base for the rest of the battle. Longer road, bigger load. Three per base.' }),
  V('ammo', 'Ammo Truck', ['west', 'east', 'rebel'], 308, { men: 1, slots: 1, t: 10, cls: 'whl', v: 9, acc: 2, tr: .6, dims: [3.5, 1.22, 2.8], hp: 115, soft: 1, weak: { rocket: .2 }, sight: 46, boom: 1, guns: [], resup: 26, cls2: 'util', desc: 'Refills every squad, gun and vehicle around it. Explodes when hit.' }),
  V('ambulance', 'Ambulance', ['west', 'east', 'rebel'], 210, { from: 'medic', need: 'medic', men: 2, slots: 1, t: 5, cls: 'whl', v: 9.5, acc: 2.4, tr: .8, dims: [2.9, 1.2, 2.6], hp: 110, soft: .6, smoke: 2, sight: 50, wounded: 4, guns: [], cls2: 'util', desc: 'Collects up to four wounded and takes them to the tent.' }),
  V('bridgelayer', 'Bridge Tank', ['west', 'east', 'rebel'], 240, { men: 2, t: 20, v: 5, dims: [5, 1.9, 3.2], hp: 260, sight: 66, guns: [], bridge: 1, cls2: 'util', desc: 'Lays an assault bridge over rivers and tank trenches.' }),
  V('utility', 'Utility Vehicle', ['west', 'east', 'rebel'], 227, { men: 1, slots: 1, t: 12, cls: 'whl', v: 10.5, acc: 2.8, tr: .9, dims: [2.4, 1.05, 1.9], hp: 90, soft: .7, sight: 90, seats: 3, tow: 1, jam: 60, guns: [], cls2: 'util', desc: 'Tows guns, jams drones, carries three.' }),
].map(v => [v.id, v]));

// Off-map support, bought first and then placed.
export const STRIKES = {
  jdam: { id: 'jdam', name: 'Guided Bomb', side: ['west'], cost: 650, need: 'research', delay: 11.4, desc: 'One heavy bomb on a red smoke marker. Levels a house or a base wall.' },
  a10: { id: 'a10', name: 'A-10 Strike', side: ['west'], cost: 900, need: 'helipad', delay: 11.5, line: 110, ring: 30, desc: 'Flies from your helipad. Two guided missiles into a ring, or a run of its big cannon.' },
  su35: { id: 'su35', name: 'Su-35 Strike', side: ['east'], cost: 900, need: 'helipad', delay: 11.5, line: 100, ring: 30, desc: 'Flies from your helipad. Two guided missiles into a ring, or a run of cannon and rockets.' },
  airstrike: { id: 'airstrike', name: 'Air Strike', side: ['west', 'east'], cost: 2000, need: 'research', delay: 13, line: 170, desc: 'A heavy bomber lays a carpet along the line you draw. It can be shot down on its way.' },
  napalm: { id: 'napalm', name: 'Fire Bombs', side: ['west', 'east'], cost: 700, need: 'research', delay: 10, line: 70, desc: 'A strip of fire. Burns woods, trenches and everybody in them.' },
  shahed: { id: 'shahed', name: 'One-Way Drone', side: ['east', 'rebel'], cost: 1700, costs: { rebel: 1900 }, need: 'research', needs: { rebel: 'radar_truck' }, delay: 14, r: 10, desc: 'Flies across the map with a loud engine and dives on one building or column. Can be shot down.' },
  nuke: { id: 'nuke', name: 'Nuclear Strike', side: ['west', 'east', 'rebel'], cost: 0, need: 'silo', delay: 20, r: 110, desc: 'One missile from an armed silo. Everybody hears the sirens.' },
  mines: { id: 'mines', name: 'Mine Drop', side: ['west', 'east'], cost: 380, need: 'research', delay: 9, line: 90, desc: 'Scatters mines from the air along a line.' },
  barrage: { id: 'barrage', name: 'Rocket Barrage', side: ['rebel'], cost: 420, need: 'radar_truck', delay: 8, r: 22, desc: 'Smuggled rockets from outside the map onto one circle.' },
  supply: { id: 'supply', name: 'Supply Drop', side: ['west', 'east', 'rebel'], cost: 0, hidden: 1, delay: 10 },
};
// Structures. size = footprint [along its direction (front to back), across] in m; line = drawn as a stroke, one piece per 3.6 m, price per piece; its direction is the front, the piece runs across it. t = seconds of work for one digger (measured: base 13, barracks 12, tent 14, nest 2.5, bunker 4).
// small = soldiers can build it with shovels, hands = only soldiers can (a digger cannot lay mines). under = below ground (tunnels.js). Prices of the defences are those of the sharp reference picture.
const B = (id, name, cost, hp, size, o) => ({ id, name, cost, hp, size, t: 12, sight: 60, tab: 'base', side: ['west', 'east', 'rebel'], ...o }), D = (id, name, cost, hp, size, o) => B(id, name, cost, hp, size, { tab: 'def', sight: 0, small: 1, ...o });
export const STRUCTURES = Object.fromEntries([
  B('hq', 'Headquarters', 600, 3600, [30, 30], { t: 26, hidden: 1, sight: 95, base: 1, crates: 20, cram: 1, desc: 'Only when yours is lost. Comes with its guard, a gun against rockets and drones, and a supply drop from the air every two minutes.' }),
  B('fob', 'Forward Base', 175, 1440, [22, 22], { t: 13, sight: 80, base: 1, crates: 12, desc: 'Every other building needs one nearby. Unlocks lorries. Refills men and guns around it. The number at the cursor is what each delivery will bring.' }),
  B('barracks', 'Barracks', 170, 700, [16, 11], { t: 12, desc: 'Trains infantry. More barracks train faster and make units cheaper.' }),
  B('factory', 'Factory', 340, 900, [20, 14], { t: 14, side: ['west', 'east'], desc: 'Assembles vehicles. Tanks also need a Research Centre.' }),
  B('research', 'Research Centre', 260, 700, [14, 12], { t: 21, side: ['west', 'east'], desc: 'Switches on the minimap. Unlocks tanks, artillery, air support, snipers and special forces.' }),
  B('helipad', 'Helipad', 300, 600, [18, 18], { t: 16, side: ['west', 'east'], need: 'research', desc: 'Base for helicopters. Repairs and rearms them.' }),
  B('medic', 'Medic Tent', 160, 420, [13, 9], { t: 14, beds: 14, desc: 'Fourteen beds. Half a minute inside makes a man whole again. Trains medevacs and ambulances.' }),
  B('outpost', 'Outpost', 100, 520, [13, 13], { t: 12, sight: 92, crew: 1, crates: 4, desc: 'Sunken fighting position with two heavy machine guns. Digs its own trench to the base.' }),
  B('silo', 'Missile Silo', 4000, 3200, [20, 20], { t: 60, need: 'helipad', needs: { rebel: 'radar_truck' }, sight: 70, arm: 180, unique: 1, desc: 'Three minutes after it is finished one nuclear missile stands ready. The whole map is warned, and the enemy will come for it.' }),
  // defences
  D('wire', 'Barbed Wire', 2, 40, [1.6, 3.6], { t: 1, line: 1, flat: 1, desc: 'Slows men to a crawl. Tracks flatten it.' }),
  D('mines', 'Minefield', 4, 30, [3.6, 3.6], { t: 3, line: 1, flat: 1, hands: 1, stealth: .15, desc: 'Four mines per section, laid by soldiers. Yours ignore your own men, not your shells.' }),
  D('camonet', 'Drone Net', 15, 60, [7.2, 7.2], { t: 4.5, flat: 1, desc: 'Hides what is under it and catches one drone.' }),
  D('twall', 'Concrete Wall', 11, 800, [.7, 3.6], { t: 4, line: 1, small: 0, desc: 'Three metres of concrete. Blocks sight, bullets and vehicles.' }),
  D('hedgehogs', 'Tank Traps', 7, 500, [1.6, 3.6], { t: 1.5, line: 1, desc: 'Steel hedgehogs. Stop everything on wheels and tracks.' }),
  D('mgnest', 'Machine Gun', 34, 240, [5, 5], { t: 2.5, sight: 70, posts: 2, desc: 'Sandbag ring with a heavy machine gun. Best beside a trench. Send men to it.' }),
  D('tower', 'The Tower', 58, 760, [4.8, 4.8], { t: 9, small: 0, sight: 112, posts: 3, roof: 1, desc: 'Concrete watchtower with a machine gun on the roof. Sees over woods and houses, and everybody sees it.' }),
  D('dump', 'Supply Dump', 60, 160, [4.8, 3.6], { t: 4, crates: 8, desc: 'Eight crates of ammunition beside a trench. Squads around it refill by themselves.' }),
  D('bunker', 'Bunker', 72, 900, [7, 6], { t: 4, sight: 70, posts: 4, roof: 1, desc: 'Timber and earth. Place it on a trench or on open ground. Four firing slits.' }),
  D('pillbox', 'Concrete Bunker', 480, 2600, [8, 7], { t: 18, small: 0, sight: 80, posts: 5, roof: 1, desc: 'Reinforced concrete. Laughs at rockets.' }),
  D('dline', 'Defence Line', 3, 40, [1.6, 3.6], { t: 1, line: 1, combo: 1, desc: 'One stroke, a whole position: a zigzag fire trench with a belt of barbed wire in front of it. Price per section.' }),
  D('sandbags', 'Sandbags', 20, 130, [.8, 3.6], { t: 2, line: 1, desc: 'Chest-high wall, drawn as a line. Price per section.' }),
  D('aagun', 'Point-Defence Gun', 420, 420, [6, 5], { t: 16, small: 0, side: ['west', 'east'], need: 'research', sight: 120, gun: 'cram', desc: 'Shreds drones, rockets and helicopters within 170 m.' }),
  D('ied', 'Roadside Bomb', 70, 60, [1.2, 1.2], { t: 4, side: ['rebel'], stealth: .2, sight: 14, desc: 'Buried charge. Goes off under vehicles or when you say so.' }),
  // the underground of the Rebels. The hatch is the only way down; tiles are 2.4 m, dug one after the other
  D('tunnel', 'Tunnel Hatch', 26, 260, [3.6, 3.6], { t: 6, side: ['rebel'], sight: 40, desc: 'Way into the underground. Squads vanish in one hatch and climb out of another.' }),
  D('tile', 'Tunnel', 4, 220, [2.4, 2.4], { t: 5, side: ['rebel'], line: 1, under: 1, desc: 'Dug tile by tile from a hatch, by the men inside or a digger at the hatch. Price per tile.' }),
  D('charge', 'C4 Charge', 16, 40, [2.4, 2.4], { t: 3, side: ['rebel'], under: 1, desc: 'Explosive under the roof of a tunnel. Blows up whatever stands above it.' }),
  D('aidpost', 'Tunnel Aid Post', 120, 420, [7.2, 7.2], { t: 26, side: ['rebel'], under: 1, beds: 8, need: 'medic', desc: 'Eight beds below ground, out of reach of the guns. Medevacs carry the wounded down.' }),
  D('tbarracks', 'Tunnel Barracks', 130, 520, [7.2, 7.2], { t: 26, side: ['rebel'], under: 1, desc: 'Trains infantry below ground. They walk out of the nearest hatch.' }),
].map(b => [b.id, b]));
// Cards in the right-hand panel, in order. Trench tools are free and appear first among the defences. The headquarters stands last: its card is only there while the player has none (cards.js), so no other card moves when it comes.
export const CARDS = {
  base: ['fob', 'barracks', 'factory', 'research', 'helipad', 'medic', 'outpost', 'silo', 'hq'],
  def: ['t:fire', 't:comm', 't:sap', 't:pit', 't:dugout', 'wire', 'mines', 'camonet', 't:tank', 'twall', 'hedgehogs', 'mgnest', 'tower', 'tunnel', 'tile', 'dump', 'charge', 'aidpost', 'tbarracks', 'bunker', 'pillbox', 'dline', 'sandbags', 'aagun', 'ied'],
  inf: ['rifle', 'mg', 'at', 'recon', 'engineer', 'manpads', 'mortar', 'sniper', 'atgm', 'support', 'sf', 'medevac'],
  veh: ['digger', 'lorry', 'ammo', 'ambulance', 'utility', 'bridgelayer', 'mrap_west', 'stryker', 'bradley', 'leopard2', 'gepard', 'howitzer', 'uh60', 'ah64', 'mrap_east', 'btr80', 'bmp3', 't90', 'kub', 'grad', 'tos', 'hind', 'ka52', 'technical', 'rebel4x4', 'radar_truck', 'katyusha', 'landdrone', 't72', 'scud', 's:jdam', 's:a10', 's:su35', 's:airstrike', 's:napalm', 's:mines', 's:shahed', 's:barrage'],
};
export function cardsFor(side, tab) { return CARDS[tab].filter(c => c[1] === ':' ? c[0] === 't' || STRIKES[c.slice(2)].side.includes(side) : tab === 'inf' ? true : tab === 'veh' ? VEHICLES[c].side.includes(side) : STRUCTURES[c].side.includes(side)); }
for (const T of [ROLES, SQUADS, VEHICLES, STRIKES, STRUCTURES]) even(T); // see weapons.js
