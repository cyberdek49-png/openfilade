// The computer opponents as people: what each of them likes to do, how good he is at a given difficulty, and the sentences his plans are described with (after-action report, watch log).
//
// STYLES[id] = weights around 1:
//   open    how much of the first minutes goes into flags instead of buildings      mass    strength he wants to have together before he attacks
//   ratio   superiority he asks for before he attacks (known enemy = 1)             wait    seconds he is willing to wait at the gathering point
//   mid, side, both   how often an attack comes straight ahead, round one side, from both sides at once    wide    how far round (1 = 65 degrees, 1.5 = nearly from behind)    flank   the same taste for a single squad (drills)
//   hush    no shells before an attack round the side     fake    noise at another place meanwhile
//   care    how early his lorries get an escort
//   raid    appetite for lorries, diggers and lonely buildings                      keep    share of the army that stays on flags and at bases
//   dig, wire, mines, nest   field works at places he holds                         arty, air, drone, armour, inf, sf   taste in weapons
//   pair    squads work in twos with a vehicle                                      nerve   how much loss a force bears before it goes back (1 = half)
//   base    how eagerly he builds further bases                                     silo    late missile
//   army    how many squads he wants to have before he spends on further lorries and buildings
export const STYLES = {
  gambit: { name: 'Gambit', army: 1, open: 1.35, mass: 1.15, ratio: 1.5, wait: 38, mid: .3, side: 1.7, both: .4, flank: .8, wide: 1, raid: 1, care: 1, keep: .2, dig: .7, wire: .6, mines: .35, nest: .7, arty: .8, air: .9, drone: .8, armour: 1.1, inf: 1, sf: .8, pair: 0, nerve: 1, base: 1.1, silo: .5, bio: 'Opens on the flags, holds you in front and comes round the side. Hunts bases and lorries.' },
  echelon: { name: 'Echelon', army: 1, open: 1.1, mass: 1.05, ratio: 1.5, wait: 42, mid: 1, side: 1, both: 1, flank: .6, wide: .8, raid: .3, care: 1.3, keep: .25, dig: .8, wire: .7, mines: .3, nest: .8, arty: .9, air: .8, drone: .7, armour: 1.35, inf: 1.05, sf: .5, pair: 1, nerve: 1, base: 1, silo: .5, bio: 'Squads in pairs with a vehicle, one step after the other. Always comes back for a lost flag.' },
  dem: { name: 'Anvil', army: 1, open: 1, mass: 1.2, ratio: 1.5, wait: 50, mid: .1, side: 1.7, both: .8, hush: 1, fake: 1, flank: .95, wide: 1.5, raid: .4, care: 1.1, keep: .32, dig: 1.3, wire: 1.6, mines: 1.8, nest: 1.3, arty: 1, air: .7, drone: .8, armour: .9, inf: 1.1, sf: .7, pair: 0, nerve: .9, base: .9, silo: .7, bio: 'Lets you run into wire and mines, then hits from far out on the flank.' },
  fox: { name: 'Fox', army: .9, open: 1.15, mass: .7, ratio: 1.8, wait: 26, mid: .3, side: 1.4, both: .5, flank: 1, wide: 1.3, raid: 1.6, care: .8, keep: .17, dig: .45, wire: .4, mines: .6, nest: .5, arty: .6, air: 1.2, drone: 1.8, armour: .7, inf: .9, sf: 1.9, pair: 0, nerve: .7, base: 1.15, silo: .3, bio: 'Small fast groups, drones and special forces. Is gone before you arrive.' },
  siege: { name: 'Siege', army: .85, open: .9, mass: 1.4, ratio: 1.7, wait: 70, mid: 1.6, side: .4, both: .3, flank: .35, wide: .7, raid: .15, care: 1.2, keep: .34, dig: 1.7, wire: 1.3, mines: .8, nest: 1.5, arty: 2.1, air: .7, drone: .7, armour: .85, inf: 1, sf: .3, pair: 0, nerve: 1.1, base: .9, silo: 1.2, bio: 'Digs himself forward and lets the guns do the work.' },
};
export const STYLE_IDS = Object.keys(STYLES);
// First purchases, one after the other; afterwards the list of wishes in base.js decides. IFV, TANK and CAR stand for the vehicle of the own side (Rebels: technicals). On maps over 700 m the forward base comes first and the barracks are built there.
// Three lorries fill the headquarters. The forward base comes in the second minute, as long as nobody shoots at the digger. Then the army: four or five squads and the first armoured vehicle in eight minutes is what the supply allows (measured: docs/design/ai-notes.md)
export const OPENING = {
  gambit: 'barracks,lorry,lorry,rifle,fob,lorry,mg,rifle,factory,IFV,medic,lorry,at,rifle,lorry'.split(','),
  echelon: 'barracks,lorry,lorry,rifle,lorry,factory,fob,IFV,mg,rifle,medic,lorry,at,lorry,rifle'.split(','),
  dem: 'barracks,lorry,lorry,mg,fob,lorry,rifle,at,factory,IFV,medic,lorry,rifle,mg,lorry'.split(','),
  fox: 'barracks,lorry,lorry,rifle,lorry,factory,CAR,fob,at,CAR,medic,lorry,rifle,IFV,lorry'.split(','),
  siege: 'barracks,lorry,lorry,fob,lorry,mg,rifle,lorry,mortar,medic,factory,IFV,at,rifle,lorry'.split(','),
};
// Other names under which menus and old settings may ask for a character
export const ALIAS = { adaptive: 'gambit', classic: 'gambit', thrust: 'gambit', broad: 'echelon', anvil: 'dem', raid: 'fox', default: 'gambit' };

// Straight lines between points: quality of play 0..1 out of the difficulty in percent (25 = 0, 100 = .5, 400 = 1)
const curve = (x, P) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, u] = P[i - 1], [b, v] = P[i]; return u + (v - u) * (x - a) / (b - a); } return P[P.length - 1][1]; };
export function skill(level) {
  const q = curve(level, [[25, 0], [50, .25], [100, .5], [200, .75], [400, 1]]), k = P => curve(q, P);
  return {
    q, apm: k([[0, 14], [.25, 28], [.5, 62], [.75, 110], [1, 190]]),   // orders a minute
    react: k([[0, 7], [.25, 4.5], [.5, 2.2], [.75, 1.2], [1, .6]]),    // seconds until news reaches him
    every: k([[0, 7], [.25, 4.5], [.5, 2.2], [.75, 1.4], [1, .8]]),    // seconds between two looks at one task force
    fronts: k([[0, 1], [.25, 2], [.5, 3], [.75, 4], [1, 6]]),          // task forces with an active mission at the same time
    err: k([[0, .55], [.25, .32], [.5, .14], [.75, .06], [1, 0]]),     // noise in his estimates
    combined: k([[0, .15], [.25, .5], [.5, .9], [1, 1]]),              // chance to use the other arms when it would help
    scout: k([[0, .2], [.25, .5], [.5, .85], [1, 1]]), retreat: k([[0, .5], [.25, .7], [.5, .95], [1, 1]]), smoke: k([[0, .1], [.25, .45], [.5, .85], [1, 1]]),
    lor: k([[0, 4], [.25, 5], [.5, 7], [.75, 13], [1, 24]]),           // most supply lorries at the same time: this decides who has more of everything after ten minutes
    waste: k([[0, .35], [.25, .15], [.5, .03], [1, 0]]),               // share of supply he lets lie about
    first: k([[0, 250], [.15, 190], [.25, 150], [.5, 45], [1, 45]]),   // seconds before he gathers for his first attack: a newcomer gets time to look around, whoever knows the game does not
    meek: k([[0, 240], [.15, 0]]),                                     // seconds in which he leaves flags alone that are as near to the others as to him
    purse: k([[0, .8], [.25, .9], [.5, 1]]),                           // how much of the supply of the start he dares to spend at once; the rest comes in the course of twelve minutes
    push: k([[0, 22], [.25, 44], [.5, 999]]),                          // most strength he puts into one attack (a rifle squad is 9): a beginner keeps too many people at home
    heavy: k([[0, 400], [.25, 240], [.5, 0]]),                         // seconds before his first armoured vehicle
    pause: k([[0, 150], [.25, 60], [.5, 0]]),                          // seconds he needs to think after the start of an attack before he begins the next one
  };
}

// Texts of the plans. {f} = letter of the flag, filled in by whoever shows them. The keys that end in Base are used when the target is a building of the enemy and not a flag.
export const PLAN_TEXT = {
  gatherBase: 'Gather for the attack on their base', scoutBase: 'Have a look at their base first', prepBase: 'Guns on their base, then we go', frontBase: 'Attack their base head on', leftBase: 'Go round the left flank to their base', rightBase: 'Go round the right flank to their base', bothBase: 'From both sides at once to their base', stormBase: 'Assault their base', backBase: 'Too many losses: fall back', weakBase: 'Too many of them at their base: not now', siegeBase: 'Shell their base until nobody shoots back', strikeBase: 'Air support', dronesBase: 'Drones over their lines', digBase: 'Dig in', braceBase: 'They gather in front of our base: hold the line', mateBase: 'Help our ally',
  open: 'Opening: every squad to a flag of its own', take: 'Take flag {f} before the enemy is there', hold: 'Hold flag {f}', brace: 'They gather in front of {f}: hold the line', dig: 'Dig in at flag {f}', gather: 'Gather for the attack on {f}', scout: 'Have a look at {f} first',
  prep: 'Guns on {f}, then we go', front: 'Attack {f} head on', fix: 'Pin them at {f} from the front', left: 'Go round the left flank to {f}', right: 'Go round the right flank to {f}', both: 'From both sides at once to {f}', storm: 'Assault {f}', fake: 'Keep them busy at {f}', look: 'Have a look where you marked it', help: 'On our way to the place you marked',
  back: 'Too many losses at {f}: fall back', again: 'Another way to {f}: this one cost too much', weak: 'Too many of them at {f}: not now', counter: 'Counter-attack at {f}', relief: 'Help the garrison of {f}', mate: 'Help our ally at {f}', base: 'Throw them out of our base', raid: 'Raid behind their lines', lorry: 'Hunt their supply lorries', guard: 'Escort for our lorries',
  siege: 'Shell {f} until nobody shoots back', battery: 'Silence their guns', strike: 'Air support on {f}', drones: 'Drones over {f}', crate: 'Fetch the supplies that came down', fob: 'New forward base', outpost: 'Outpost in front of the base', eco: 'More lorries', armour: 'Tanks for the next push', drop: 'Special forces behind their lines', silo: 'Missile silo', silofoe: 'Destroy their silo, whatever it costs', reserve: 'Reserve stays behind {f}', mines: 'Mines across their road', tunnel: 'Tunnel under the front', giveup: 'It is over',
};
