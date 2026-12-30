# Computer opponents: how the generals work, what was measured, what is missing

Code: `src/ai/`. Tests: `tools/test/ai.test.mjs`. To watch a match as text: `node tools/watch_ai.mjs`. To measure the war minute by minute: `node tools/ai_table.mjs`.

## 1. What a general is

One `General` per computer player. The page, the tests and the server all do the same:

```js
import { prepare, makeGenerals, thinkAll } from './ai/index.js';
const w = new World(prepare(opt), ...), G = makeGenerals(w);
w.step([...commandsOfPeople, ...thinkAll(w, G)]);   // every tick
```

`think(world)` returns commands `{p, c, ...}`, the same ones a human's mouse makes. A general changes nothing in the world himself.

| File | What it does |
| --- | --- |
| `general.js` | the tick, notes about own units, the queue of orders (a general has two hands: only so many orders a minute), plans, giving up |
| `know.js` | the land on a coarse grid (24 m), memory of the enemy, danger per cell, ways that avoid danger |
| `base.js` | supply, buildings, production: a list of wishes with priorities, the dearest is bought first or saved for |
| `war.js` | which flag or base matters, task forces, attacks, garrisons, counter-attacks, raids, wounded squads |
| `works.js` | nests, wire, mines, trenches, bunkers, tunnels |
| `fire.js` | mortars and guns, strikes, drones, helicopters, the silo |
| `aides.js` | support units, carriers, repairs, medevac, where special forces jump |
| `styles.js` | the characters, the difficulty, the opening lists, the sentences of the plans |

The work is spread over the twenty ticks of a second: memory twice a second, supply once, strategy every three seconds, one task force per free tick.

An attack runs through these stages: `gather` (out of sight, about 128 m from the target) - `prep` (guns, smoke, a look with a drone) - `move` (one group pins from the front, the other goes round) - `storm` - then `hold`, or `back` when it costs too much. After a failure the place is remembered as expensive, and the next attempt takes another side.

## 2. Fair play

- Every enemy goes through `world.knows(team, e)`. What was seen is kept with place and time and fades. Hidden things are never read: `world.enemyBase()`, the count of men in a flag circle, who sits in a house nobody sees, the enemy's supply, men or research.
- Public, so used by everybody: the starting points, flags and who owns them, tickets, terrain and roads, supply crates that come down (the game tells both sides).
- Difficulty changes income, reaction time, orders a minute and the quality of decisions. It never changes how well soldiers shoot.
- Test: two worlds that differ only in enemy units nobody can see must give the same commands (`ai.test.mjs fair`).

## 3. Difficulty and characters

| Percent | Orders a minute | Reaction | Wrong estimates | Uses combined arms | Income | Most lorries | Start supply spent at once | First attack gathers | Largest attack | Pause after an attack | First armoured vehicle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 25 | 14 | 7 s | 55 % | 15 % | x 0.25 | 4 | 80 % | 4:10 | about 2 squads | 2:30 | after 6:40 |
| 50 | 28 | 4.5 s | 32 % | 50 % | x 0.5 | 5 | 90 % | 2:30 | about 5 squads | 1:00 | after 4:00 |
| 100 | 62 | 2.2 s | 14 % | 90 % | x 1 | 7 | all | 0:45 | no limit | none | at once |
| 200 | 110 | 1.2 s | 6 % | 95 % | x 2 | 13 | all | 0:45 | no limit | none | at once |
| 400 | 190 | 0.6 s | 0 | 100 % | x 4 | 24 | all | 0:45 | no limit | none | at once |

The last five columns exist for newcomers. A weak general spends the rest of his start supply in the course of twelve minutes, keeps too many people at home, leaves alone what needs more than his largest attack (so at 25 % he only storms a base he has just seen to be weak), and at 25 % he does not touch flags that are as near to the other side as to him for four minutes. All values lie on curves (`skill()` in `styles.js`), so 40 % or 75 % is something in between.

He gives up when it is hopeless: three times his men on the other side (seen, or reckoned up from what everybody knows: start strength, flags held, own kills) while the others hold all flags or all but one, ninety seconds in a row and not before a moment between minute 15 and 18 that differs from battle to battle. Earlier only when his last base has fallen and he has hardly a man and no supply left. So a won battle ends by itself.

- **Gambit** (default): fast on the flags, holds in front, comes round the side, hunts bases and lorries.
- **Echelon**: squads in pairs with a vehicle, always returns for a lost flag.
- **Anvil** (`dem`): wide flanks, wire and mines, counter-attacks.
- **Fox**: small groups, drones, special forces, lorries. Leaves before you arrive.
- **Siege**: digs forward, guns do the work, shells the target twice as long before he moves.
- **Random**: one of the five for the whole match.

Every number of a character is varied by up to 8 % per match, so no two battles are against quite the same man.

## 4. Supply, men and the standard skirmish

What the simulation gives (`sim/economy.js`, `sim/air.js`; income measured in battles without a picture, factor 1):

- A supply lorry costs 135 and one man. It brings about 33 supply a minute to the headquarters and 43 to 47 to a base near a flag. A round trip takes about 126 s and longer with the distance, so a lorry pays for itself after three to four minutes.
- A side gets 3 men a minute for its base and 4 for every flag. In the first version there were only 3 per flag and nothing for the base: whoever lost his flags got no soldiers at all and could never come back.
- Supply also comes down by parachute, the first time between minute 4:00 and 5:30. All generals fetch it, with at most two squads as long as no enemy is there.

With the old start (840 supply, factor 1) the war stayed thin whatever the generals did: 2500 supply spent by minute 8, 5000 by minute 15. That is five squads and one armoured vehicle. These settings were tried, two equal generals (gambit 100 %), the same medium map, both sides at minute 15 (second row: minute 16). The generals themselves got better between the rows, so read them as a guide, not as a clean experiment:

| Start / factor / men per flag + base | Men (with crews) | Squads | Armour | Dead | Spent | First IFV / tank | What was missing |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 840 / 1 / 3 + 0 | 43 and 49 | 7 and 7 | 0 and 0 | 14 and 16 | 5043 and 5300 | none | everything heavy |
| 1500 / 1.5 / 4 + 0 | 45 and 50 | 7 and 9 | 2 and 2 | 29 and 27 | 5563 and 6941 | 5:17 / none | guns, tanks |
| 1500 / 2 / 5 + 0 | 63 and 46 | 9 and 8 | 2 and 2 | 42 and 46 | 7669 and 6662 | not noted / 9:36 | guns, drones |
| 1500 / 2 / 4 + 3 | 81 and 46 | 16 and 9 | 2 and 2 | 53 and 60 | 7518 and 6578 | 5:01 / 11:37 | guns, drones, helicopters before minute 16 |
| 3000 / 1.5 / 4 + 3 | 29 and 99 | 4 and 18 | 1 and 1 | 72 and 49 | 7115 and 10423 | not noted | one side collapsed |
| **3000 / 2 / 4 + 3** | 64 and 86 | 14 and 16 | 1 and 1 | 67 and 55 | 10571 and 12435 | 3:26 / 8:15 | nothing: mortars 9:04, helipad 13:15 |

So the standard skirmish starts with 3000 supply, income factor 2, 4 men a minute per flag and 3 for the base (`ui/modes-def.js`, `sim/rules.js`). It is the smallest setting that brings guns and tanks by minute 10. "Lean" (840, factor 1) is still there as a preset.

### The first match of a newcomer, and the ladder above it

The page's own skirmish (`menu` in the bench: medium village map, start 3000, factor 2, West against Echelon). "Stand-in" is a Gambit at 40 or 60 % skill with a full player's income. It is a crude substitute for a person, not a measurement of real people. Every line is one battle and can be replayed: `118:2` is map 118 with battle seed 2.

The generals are the ones in the project (30 December, 03:21 UTC). After these battles only the shopping list of the rebels was changed (round 20), and no rebels take part in them:

| Battle | Echelon | Against | First shots at the player | First attack gathers | Tickets at 10:00 | At 15:00 | Men at 15:00 | Dead at the end | End |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 118:1 | 25 % | 40 % | 6:02 | 4:10 | 398 : 367 | 387 : 272 | 131 : 10 | 12 : 60 | player wins at 16:15, Echelon gives up, 387 : 241 |
| 201:1 | 25 % | 40 % | 5:44 | 4:10 | 396 : 328 | 382 : 267 | 90 : 1 | 18 : 65 | player wins at 15:18, 382 : 240 |
| 321:1 | 25 % | 40 % | 4:33 | 6:37 | 400 : 357 | 400 : 290 | 105 : 21 | 2 : 44 | player wins at 17:40, Echelon gives up, 398 : 245 |
| 118:1 | 50 % | 40 % | 1:51 | 5:37 | 357 : 391 | 325 : 363 | 67 : 62 | 55 : 109 | player wins at 24:25, Echelon gives up, 299 : 233 |
| 118:1 | 75 % | 60 % | 1:49 | 3:25 | 352 : 395 | stopped | stopped | 30 : 9 | stopped at 13:00 to make room for the tests; at 12:00 Echelon led 337 : 391 with 78 men against 52 |

- **25 %** (what a newcomer gets on the setup page): the first shots fall between minute 4 and 6. He gathers one attack, two squads and a machine gun, loses it, and from about minute 10 on he only holds what he has. The battles are decided between minute 10 and 14. The end comes when he gives up, or a little earlier when his last base falls. The stand-in lost 2 to 18 men and Echelon 44 to 65, so for somebody who knows the game this is too easy. As a first battle it is meant to be like this.
- **50 %**: he takes two of the three flags by minute 6 and keeps them for twelve minutes, has 86 men against 48 at minute 11, attacks a base at 13:04 and leads by up to 40 tickets (316 : 356 at 16:00). The stand-in beats off that attack, takes the middle back between 17:00 and 18:00 and wins at 24:25. First shots at 1:51. That is the first step of the ladder where one can lose.
- **75 %**: takes two flags by minute 5, storms a base at 9:52, sends his first jet at 10:19 and was ahead when the battle was stopped at minute 13. The same battle an hour earlier had no winner after 28 minutes (236 : 232, men 122 : 42), so for a player on the level of the 60 % stand-in it is an even match.
- One battle per step is a hint, not a proof. An hour earlier, before rounds 17 to 19, the same comparison gave: 25 % six of six won by the stand-in (three maps, two battle seeds each, all at 16:25 because all of them gave up at the first moment allowed; that moment now differs from battle to battle), 50 % won at 22:00 with 344 : 187, 75 % against the 60 % stand-in without a winner after 28 minutes at 236 : 232.
- **100 %** against a good player: Gambit at 100 % with full income beat Echelon at 100 % three times out of three (118:1 at 21:15 with 271 : 180, 201:1 at 17:55 with 342 : 240, 321:1 at 20:15 with 345 : 167; state of about 01:00). It was meant to be about half. So 100 % is no wall, Echelon may even be a bit weak there.

## 5. The war minute by minute, before and after

Two generals, both Gambit at 100 %, no person. "Before" is the first version (29 December, 21:45 UTC, start 840, income factor 1), "after" is start 3000 and factor 2. Every cell reads `West:East before → West:East after`.

The battle with the generals and rules of today (30 December, 03:21 UTC):

**medium 5** (before: not over at 16:00, 3 flags, tickets 378:339; after: not over at 16:00, 3 flags, tickets 367:228)

| Minute | Men | Fighting squads | Armour | Dead | Flags | Supply spent | Of it lorries / soldiers / armour / field works, % |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 12:12 → 26:26 | 1:1 → 3:3 | 0:0 → 0:0 | 0:0 → 0:0 | 0:0 → 0:0 | 785:785 → 2712:2712 | 52/0/0/0; 52/0/0/0 → 20/17/0/0; 15/17/0/0 |
| 4 | 21:21 → 47:48 | 2:2 → 6:7 | 0:0 → 1:1 | 0:0 → 0:4 | 1:1 → 1:0 | 1319:1319 → 3784:3566 | 51/21/0/0; 51/21/0/0 → 21/31/11/0; 23/38/12/0 |
| 6 | 17:18 → 60:48 | 2:2 → 9:7 | 0:0 → 2:2 | 4:3 → 1:9 | 1:1 → 1:1 | 2198:2141 → 4860:4624 | 37/13/0/2; 50/13/0/0 → 17/35/17/1; 18/33/18/0 |
| 8 | 34:17 → 63:48 | 5:2 → 10:8 | 0:0 → 2:1 | 4:9 → 12:17 | 2:1 → 1:2 | 2734:2465 → 6296:5931 | 40/32/0/6; 49/19/0/8 → 13/32/23/0; 14/29/14/0 |
| 10 | 34:28 → 69:37 | 5:4 → 11:7 | 0:0 → 3:1 | 4:10 → 17:32 | 2:1 → 2:1 | 3139:3548 → 6820:6864 | 39/28/0/7; 34/25/0/8 → 12/35/27/0; 12/25/22/0 |
| 12 | 37:32 → 77:38 | 6:5 → 12:7 | 0:0 → 3:0 | 10:15 → 24:57 | 2:1 → 2:1 | 4216:4074 → 9292:7809 | 32/28/0/7; 33/28/0/8 → 9/30/20/0; 10/31/19/1 |
| 14 | 38:44 → 87:12 | 6:6 → 13:3 | 0:0 → 2:0 | 14:16 → 26:94 | 2:1 → 2:1 | 4721:5279 → 10509:8242 | 31/29/0/7; 31/27/0/7 → 9/29/18/1; 10/33/18/0 |
| 16 | 44:50 → 111:18 | 7:7 → 16:3 | 0:0 → 2:0 | 22:16 → 26:110 | 2:1 → 2:1 | 5905:6156 → 11497:8952 | 34/31/0/7; 26/26/0/7 → 8/33/16/1; 9/38/17/0 |

Helipads 6:23 and 6:38, first infantry fighting vehicles 3:37 and 3:58, first tanks 7:27 and 9:52, first jet 8:19, first helicopter 11:23. West wins the fight for the middle and East cannot replace his losses.

The second battle was measured in an older state (29 December, 23:34 UTC, same start and factor, before the rounds 13 to 19), because there was no time to repeat it:

**medium 6** (before: not over at 16:00, 3 flags, tickets 274:375; after: not over at 16:00, 3 flags, tickets 303:258)

| Minute | Men | Fighting squads | Armour | Dead | Flags | Supply spent | Of it lorries / soldiers / armour / field works, % |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2 | 12:12 → 26:26 | 1:1 → 3:3 | 0:0 → 0:0 | 0:0 → 0:0 | 0:0 → 0:0 | 785:785 → 2712:2712 | 52/0/0/0; 52/0/0/0 → 15/17/0/0; 15/17/0/0 |
| 4 | 16:21 → 48:47 | 2:2 → 7:6 | 0:0 → 1:1 | 5:0 → 4:0 | 0:1 → 0:1 | 1319:1319 → 3566:3784 | 51/21/0/0; 51/21/0/0 → 23/38/12/0; 21/31/11/0 |
| 6 | 20:21 → 48:65 | 3:2 → 7:9 | 0:0 → 3:2 | 6:0 → 9:3 | 0:1 → 1:2 | 2085:2185 → 5377:5110 | 45/22/0/4; 37/13/0/8 → 15/29/23/1; 16/36/16/0 |
| 8 | 22:26 → 58:52 | 4:3 → 9:10 | 0:0 → 5:1 | 8:0 → 11:28 | 1:2 → 2:1 | 2692:2474 → 6636:5862 | 40/23/0/5; 38/19/0/7 → 12/30/32/2; 14/38/14/0 |
| 10 | 30:38 → 43:47 | 5:5 → 7:8 | 0:0 → 5:1 | 9:0 → 32:54 | 1:2 → 2:1 | 3226:3321 → 7917:6838 | 42/27/0/5; 33/27/0/8 → 15/25/34/2; 12/42/12/0 |
| 12 | 33:47 → 56:62 | 5:6 → 10:12 | 0:0 → 4:3 | 12:0 → 42:56 | 1:2 → 2:1 | 3924:4151 → 8918:8836 | 34/23/0/7; 26/28/0/8 → 14/30/30/3; 9/40/22/0 |
| 14 | 34:52 → 78:72 | 5:7 → 14:15 | 0:0 → 3:3 | 20:0 → 55:65 | 1:2 → 2:1 | 4680:4898 → 10569:10244 | 29/25/0/6; 25/28/0/7 → 11/34/26/2; 8/41/19/0 |
| 16 | 38:52 → 76:53 | 5:7 → 16:13 | 0:0 → 0:3 | 21:0 → 84:103 | 1:2 → 2:1 | 5323:5385 → 12495:11268 | 25/25/0/6; 33/25/0/8 → 10/33/22/2; 8/43/23/1 |

Small 3 and 4 and large 7 and 8 were measured only in the first version. Compared with what was asked for: 5 to 7 fighting squads at minute 8 is reached (10 and 8, 9 and 10), infantry fighting vehicles come early enough, 40 to 80 dead a side by minute 15 is reached by the weaker side only in the first battle and by both in the second. 90 to 130 men a side at minute 15 was reached by one side of the first battle (107) and by nobody in the second (78 and 72 at minute 14).

## 6. Rounds of improvement

Every round: play, read the log, find the silliest thing, fix it, play again. All figures come from stored match logs; where a figure was not measured the cell says so. One match per cell unless noted, so small differences mean nothing.

| Round | What the log showed | What was changed | Before | After |
| --- | --- | --- | --- | --- |
| 1 | Lorries stood in a jam at their own gate | gates and yards kept free, lorries spread over the bases | 1412 and 1400 supply spent by minute 12, income about 40 a minute | 3171 and 3332, income 204 and 272 |
| 2 | One side stopped attacking, squads walked to flags one at a time | task forces with a gathering point, garrisons only as large as needed | small 3: 3 and 0 attacks, over at 29:35 | 5 and 0 attacks, over at 28:15 (the loser still never attacked) |
| 3 | Too thin: 32 to 49 % of the supply of the first 8 minutes went into lorries, about 30 wire orders a side | at most a quarter for lorries, one field work per digger, armour before the third base | small 3: first armoured vehicle 11:06, first attack 12:01 | 6:10 and 2:13 |
| 4 | Single squads against held flags, vehicles alone in front | never fewer than two infantry squads, a minimum strength for every place the enemy holds | medium 5: 7 of 12 attacks with fewer than two infantry squads, smallest force 9 | 0 of 7, smallest force 23 |
| 5 | The enemy was stronger than he believed (sum over all storms: believed 23, really 110) | memory keeps the size a squad had at first sight, plus an estimate for people nobody has seen | 23 / 110 and 22 / 72 | 29 / 26, but later 74 / 209, 54 / 105, 29 / 122, 10 / 124: **not solved** |
| 6 | Squads trickled into the storm one behind the other | together or not at all: jump-off line, two squads with the same drill on one target | not measured on its own | not measured on its own |
| 7 | The winner stood about while the loser recovered | `rout`: an enemy without flags is attacked at his bases with smaller garrisons and more groups; the last men are hunted | see section 5 | see section 5 |
| 8 | Most of the dead had bled to death: squads marched off to the tent and left their wounded | a squad stays with its wounded while nobody shoots, neighbours are sent to help, stretcher teams are bought first | menu 7: 54 of 62 and 38 of 57 dead bled | 51 of 75 and 14 of 32: better for one side only |
| 9 | Attacks gathered and never left: the walk takes 2 to 4 minutes, but every force was dissolved after exactly 3:00; in a wide line the outer squads never counted as "arrived" | the time follows the longest way, the radius grows with the number of squads, whoever is shot at on the way attacks what is in the way, less superiority is asked for when he is clearly stronger than all he has seen | menu 5 and 11 against the 40 % stand-in (26 min each): 19 attacks dissolved after 3:00, 11 and 13 drills begun | menu 11: none dissolved, 49 and 73 drills begun |
| 10 | The tent (14 beds) was nearly always empty: beaten squads walked there under fire over 100 to 340 m and nobody arrived; a retreat over several points was given as `move` | under fire they run (`retreat`, also between the points), into the tent only when it is quiet; squads that lie there completely are no longer ordered about | died on the way to the tent: 78 and 117 (menu 11) | 16 and 8 (menu 11); all dead together did not fall: 105 and 181 before, 133 and 112 after |
| 11 | The first aircraft came after minute 13 | research at 5:00, helipad next, then a jet for 900 instead of the helicopter for 1552 | first helicopter 10:46 to 14:27; when the first jet flew was not recorded then | menu 5: helipad 7:01, first jet strike 10:45, helicopters 12:47 and 13:01. Minute 8 to 9 was not reached |
| 12 | A barracks came two minutes late in some battles: the place was asked for with other digits than the command then carried, and was refused | the question uses exactly the numbers of the command; a refused place is marked and the next one tried at once | menu 118, battle 118: barracks begun at 2:43 | 0:34 |
| 13 | A newcomer had the enemy at his flags after two minutes, and at 100 % two squads were wiped out by minute 5 | "first", "meek", "purse", "push" and "heavy" in `skill()`: a weak general gathers late, spends his start supply slowly, attacks with few, gets armour late | first shots 2:01 (menu 118, Echelon 25 %) | 6:02, 5:44 and 4:33 (Echelon 25 %, menu 118, 201, 321) |
| 14 | A won battle did not end: one side had 143 men and the other 26, and it went on | he gives up when he is outnumbered three to one and the others hold all flags or all but one, for ninety seconds, not before minute 15 | no end within 20 minutes | ends at 16:15 (gave up), 15:18 (last base fell) and 17:40 (gave up), same three battles |
| 15 | First jets 9:53 to 14:45: the diggers finished other buildings before laboratory and helipad, and a jet that was paid for waited for a perfect target | those two sites come first for whoever wants to fly; after twenty seconds without a target the jet takes a building it can reach | menu 118, 201, 321 battle 1: 9:53, 14:45, 12:35 (West), 10:31, 11:29, 11:59 (East) | medium 5: helipads 6:23 and 6:38, first jet 8:19 (East); West bought the AH-64 instead, 11:23 |
| 16 | The easy general lost his army in ten minutes: his first attack marched straight past the middle flag of the other side, two squads stormed headquarters, lone squads followed into a gathering place that was already lost (menu 118:1: 45 dead against 6 by minute 12, 37 of the first 40 bled to death where they fell) | nobody marches past a flag the enemy holds, targets behind such a flag count less, a force that is beaten while it gathers goes home and gets no reinforcements, a crate next to an enemy flag needs two squads; weak generals wait between attacks and leave alone what is too strong for them | menu 118:1 over at 15:50, 201:1 at 13:30 | 16:15 and 15:18; 118:1: 12 dead of the other side instead of 6 |
| 17 | A general with three squads left still saved for jets and helicopters (menu 118:1, Echelon 75 % against the 60 % stand-in: 19 men against 97 at minute 19) | with fewer than half the squads he should have by then, soldiers come before aircraft and tanks | 19 men at minute 19 | not shown: the repeat was stopped at minute 13 to make room for the tests |
| 18 | After a failed attack the next one went to the far end of the map: three squads were on the road to flag C from 12:52 to 18:40 and never fought (same battle, the stand-in) | he waits until the near flag may be tried again; targets behind another enemy flag count even less | almost six minutes of marching for nothing | not measured on its own |
| 19 | Single squads walked one after the other into a flag that had meanwhile fallen to the enemy, as long as the order "take it" was open (menu 321:1, Echelon 25 %) | once people have fallen in front of a flag the enemy holds, nobody follows; the rest goes back and the next try is a prepared attack | no attack at all, 60 dead by minute 13 | one attack (gathered 6:37, stormed 8:16), 42 dead by minute 13 |
| 20 | A rebel general sat on 2300 supply for two minutes: his units are cheap, so he runs out of men first, and what needs no men was only allowed from minute 7 on (medium 6, Echelon 100 % as rebels: 2344 at 5:30, 2285 at 7:00) | with more than 700 in stock he buys the radar truck, an outpost and land drones as soon as minute 3:20 | 3346 spent by 5:30, about 1400 lying about on average | 5144 spent by 5:30, at most 650 lying about at every half minute after 3:30 |

Round 19 also explains a failure of the test at 03:04: Gambit 100 % had no flag at all in nine minutes against Anvil 100 % (small 5). Replayed with the code of that time he sends squad after squad to the middle and all three flags are lost by 5:00. With the present code he goes back after the first try and holds the two outer flags by 5:52.

## 7. Interfaces: what the generals use, what is missing

- **Plans**: `{c: 'plan', k, pts, units, v}` in `sim/world.js` becomes the event `{t: 'plan', pl, team, k, pts, units, v}`. The after-action report and the sandbox take the sentences from `PLAN_TEXT` in `ai/styles.js` (translated in `ui/lang-*.js`).
- **Options**: `ai.supply` must be the same on every client, therefore `prepare(opt)` before `new World`. Without it a general gets level / 100.
- **Saving**: a general is a class instance with plain fields. `General`, `Rng` and the land grid must stay in the registry of `sim/save.js`.
- **Squads in vehicles**: `v.skip`, `drives()` and the tent order `heal {s}` are used as they are.
- **`aid`**: not used. It threw when the chosen man could not get to the wounded one (`sim/medic/beds.js`, repaired on 30 December). Neighbours walk there instead, the men do the rest.
- Would help: a reason in the event when an order `assault` ends without result; a note `stalled` for squads whose drill stops; which base a lorry could be moved to.
- The modes "defend" and "front" keep supply factor 1 although lorry trips became poorer. Their numbers were not measured here.
- `DEFAULT_RULES` in `sim/world.js` still says 840 supply and factor 1. Only the skirmish of the page uses 3000 and 2.
- The headquarters (2600 points) was shot down by one single BMP-3 from about 200 m in less than a minute. That is a question for the balance of buildings.

## 8. Weaknesses

- **He underestimates.** What he believes to be at a place is about half or less of what is there when he storms it (sums per match: 74 / 209, 54 / 105, 29 / 122, 10 / 124). He attacks with too little and pays for it. An estimate from public facts (start strength, flags held, own kills) was tried for this and was no better than the fixed minimum per place, so it is only used for giving up.
- **The approach march is long.** From the headquarters to the enemy's base it is 550 m, three to four minutes on foot. Carriers are used, but not for most squads.
- **Air power is not always a jet.** At 100 % the first jet flew at 8:19 (medium 5, East). The other side of the same battle bought no jet but a helicopter at 11:23. The 40 % stand-in had his first jet at 10:57 to 11:53. This rests on one battle at 100 %.
- **Many wounded still die.** Most of the dead bleed to death where they fell. Of 30 looked at one by one, 18 had nobody left in their squad who could help.
- **He finishes slowly.** A side is only out when it has neither a base nor men, at 0 tickets, or when its general gives up. Against a person who does not give up the last few men have to be found.
- **The easy general is very easy.** At 25 % he has a quarter of the income and sends at most two squads at a time. He kills 2 to 18 men and loses 44 to 65. Whoever plays as well as the stand-in should take 50 %.
- **Few battles per figure.** The ladder has one battle for each step above 25 %, and all three battles at 25 % use battle seed 1.
- **The rebels were tried least.** After round 20 they were played in the short tests and in one opening of nine minutes, not in a whole battle.
- **The length of the preset "quick clash" is an estimate.** The setup page says 9 to 15 minutes. In the stored battles on medium maps one side had lost 150 tickets between minute 13 and 26; a small map with twice the supply should be faster, but nobody played it to the end.
- **No real beginner was measured.** The stand-in is a general at 40 % skill with a full player's income. Nobody knows how close that is.

An earlier version of this file said that squads hang in drills. That was a fault of the counting: the squad that could be replayed (map 118, battle 1, 8:27) had three men lying wounded. Squads without anybody on his feet are no longer counted (`stuck()` in `tools/lib/ai-bench.mjs`). The older six cases came from battles that cannot be replayed and prove nothing.

## 9. How to measure again

```
node tools/ai_table.mjs medium:5 large:7 --min 16 --fights        # table by minute, attacks, causes of death
node tools/ai_table.mjs menu:118 --a west:gambit:40:1 --b east:echelon:25 --min 25   # the page's own first skirmish
node tools/ai_table.mjs menu:118 --a west:none --b east:echelon:100 --min 20         # against a player who does nothing
node tools/watch_ai.mjs --size medium --seed 5 --b east:siege:100 --min 20            # one match as readable text
node tools/test/ai.test.mjs                                       # short matches, about 38 s of processor time; single parts: units fair open styles one long level
node tools/test/ai.test.mjs full                                  # the same parts with more and longer matches, about 3 minutes of processor time
```

`size:map:battle` fixes everything (without the third number the battle seed is the map seed). `side:character:percent:income` describes a player, `none` is one who does nothing. One match is one sample: with the same map and another battle seed the result moved from 288 : 96 to 267 : 190.
