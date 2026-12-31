# Change it

OpenFilade is plain JavaScript. While you work on it there is no build step: change a file, reload the page, there it is. Every step on this page was carried out on a fresh copy of the repository, except the download of Playwright's own browser in step 5.

## Run it from source

You need [Node.js](https://nodejs.org) 20 or newer, a browser and a text editor.

```bash
git clone --depth 1 https://github.com/cyberdek49-png/openfilade
cd openfilade/game
npm install
npm run dev
```

`--depth 1` leaves out the web site with its films, a quarter of a gigabyte. All paths on this page start in the folder `game`. Open http://localhost:8080. For trying things out take **Sandbox** in the menu: everything is free, everything is ready at once, and you can place any unit of any side where you point.

## 1. A Leopard that does 50 (two minutes)

Open `src/sim/data/units.js` and find the line that begins with `V('leopard2'`:

```js
V('leopard2', 'Leopard 2A7V', ['west'], 610, { need: 'research', men: 4, t: 40, v: 5.6, dims: [3.85, 1.87, 2.7], …
```

Make `v: 5.6` into `v: 16` and reload the page. `v` is metres a second: 18 km/h across a field become 50.

The other numbers in that line: `610` is the price in supply, `t: 40` the seconds in the factory, `sight: 130` how many metres it sees, `boom` how badly it blows up, `guns` what it carries. What the guns do is in `src/sim/data/weapons.js`; the first lines of that file explain every number. Squads, prices of buildings and air strikes are in `units.js` as well.

## 2. A general of your own (ten minutes)

A computer general is a row of weights: how long he waits, how strong he wants to be before he attacks, whether he comes straight on or round the side, how much he digs. What each weight means stands at the top of `src/ai/styles.js`. Here is one who does not wait.

`src/ai/styles.js`, a new line in `STYLES`:

```js
berserk: { name: 'Berserk', army: .7, open: 1.6, mass: .5, ratio: .8, wait: 8, mid: 2, side: .4, both: .2, flank: .1, wide: .5, raid: .5, care: .4, keep: .05, dig: 0, wire: 0, mines: 0, nest: .1, arty: .3, air: .5, drone: .3, armour: 1.6, inf: 1.3, sf: .4, pair: 0, nerve: 1.9, base: .5, silo: 0, bio: 'Attacks. Then he attacks again.' },
```

The same file, what he buys first, a new line in `OPENING`:

```js
berserk: 'barracks,rifle,lorry,rifle,rifle,lorry,factory,IFV,rifle,IFV,lorry,at,rifle'.split(','),
```

Now let him fight. This runs the whole battle without a picture, many times faster than real time, and prints who holds which flag:

```bash
node tools/watch_ai.mjs --size small --seed 3 --a west:berserk:100 --b east:gambit:100 --min 15 --quiet
```

The war is over within a quarter of an hour, and he has won it. With `--seed 4` he has lost every flag by then. So there is something to do: for you, and for our Gambit, who should not lose to four lines of text.

To meet him yourself, add `'berserk'` to `GENERALS` in `src/ui/modes-def.js`, somewhere in front of `'random'`, and give him words in `src/ui/text-menu.js`, next to `'gen.gambit'`:

```js
'gen.berserk': 'Berserk', 'gen.berserk.how': 'attacks, then attacks again', 'gen.berserk.t': 'Forward', 'gen.berserk.d': 'No trenches, no waiting, no plan B.',
```

He now sits in the menu among the others: Skirmish, a map, **Seats**. How the generals think, file by file, with everything that was measured: [design/ai-notes.md](design/ai-notes.md).

## 3. A bigger bang

`src/render/battle.js` has a table `BOOM`: which effect a weapon makes and how large. Look for `l55`, the gun of the Leopard:

```js
l55: ['expl_tank_he', 1]
```

Write `['expl_bomb', 1]` and every tank shell looks like a bomb from an aircraft. That is only the picture; what it does to people and walls is `blast` in `weapons.js`: damage, radius of full damage, outer radius.

The effects themselves are functions in `src/render/fx/effects.js`. Each one puts smoke, fire, dust, stones and light together from the building blocks in `parts.js`.

## 4. A map

In the menu under **Map editor** you change hills, roads, woods and houses by hand. In the code a map is one line, in `FIXED_MAPS` in `src/sim/mapgen.js`:

```js
my_valley: { name: 'My Valley', seed: 7, type: 'village', size: 'medium', theme: 'winter', towns: 4, rivers: 1, woods: 3, hills: 2, city: 'none' },
```

Another `seed` gives another land with the same character. The kinds of land are built in `src/sim/mapgen_*.js`.

## 5. A model

There are no model files. A tank is a function that puts plates, barrels, wheels and hatches together, see `leopard2()` in `src/art/vehicles/west.js`; houses are in `src/art/buildings/`, trees in `src/art/nature/`, soldiers in `src/art/soldiers/`. You look at your work with the game's own light:

```bash
npm install --no-save playwright && npx playwright install chromium
node tools/view.mjs art/vehicles/west.js leopard2 --out tank.png
```

`--light winter`, `--views turn,side,top` and `--burn 1` show it in snow, from all sides and burnt out. The rules for models are in [design/art-contracts.md](design/art-contracts.md).

## 6. A language

Copy `src/ui/lang-de.js` to, say, `lang-fr.js` and translate the part behind each `|`. Lines you leave out stay English. Then tell `src/ui/lang.js` about it: one `import`, one entry each in `LANGS`, `TAB` and `TAG`.

## Two rules that hold everything together

**The battle has to come out the same on every computer.** Online battles send only the orders, and recordings store only the orders. So nothing in `src/sim` and `src/ai` may use `Math.random`, `Date`, or `Math.sin` and its relatives: take chance from `w.rng` and angles from `src/sim/gmath.js`.

**Only commands change the world.** A click, a general, a friend on the other side of the world and a recording all send the same thing: `{ c: 'order', o: 'move', ids: [...], x, y }`. Picture, sound and menus only read.

The rest is in [design/architecture.md](design/architecture.md).

## Tests

```bash
node tools/test/run.mjs orders vehicles
npm test
```

The first line runs two test files, the second all of them. With a Leopard that does 50 three checks complain: that is what they are for. Those that open a page (`input`, `hud`, `menu`, `lessons`, `page`) need Playwright, see above.

## Your version online

Everything online works in your version as well: put `dist/` on any web space, and whoever opens it is in the hall. Give it a world of its own first, otherwise your players sit in one hall with ours and cannot join their games. In `src/net/kinds.js`:

```js
const OWN = 'mymod'
```

For a try without changing anything, put `?world=mymod` behind the address of the game, in two different browsers. They see each other and nobody else.

### A war of your own

Your version can have its own war map, with its own seasons, ranks and alliances, counted by GitHub in your fork, for nothing.

1. Give it a name with `OWN`, as above.
2. In `src/world/home.js` add a line with this name and the address of your repository:
   ```js
   export const HOMES = { ..., mymod: 'https://raw.githubusercontent.com/you/openfilade/world/world.json' }
   ```
   Behind it stands `LISTS`, the same for your block list: `mymod: 'https://raw.githubusercontent.com/you/openfilade/main/game/assets/block.json'`. With it you put somebody out without a new release, see [OWNER.md](OWNER.md).
3. Push it and switch the workflows on under *Actions*: GitHub leaves them off in a fork. *War map* then counts the battles four times a day and writes the branch `world` by itself. *Run workflow* does it at once.

| I want to change … | Look here |
|---|---|
| how far a victory moves the front, how long a season has hot sectors | `src/world/front.js` |
| what a battle is worth, the sixteen ranks | `src/world/rank.js` |
| the country: names, towns, how large the ground of a sector is | `src/world/land.js` |
| who is put out | `assets/block.json` |

Every page and the job count with the same files, so change them before a season begins, not in the middle of one. Afterwards run `node tools/test/run.mjs world world_attack world_referee`: they play a month with honest people and with cheats.

### Many visitors

GitHub Pages asks for no more than 100 GB a month, and the pictures and sounds of the game are most of what a visitor fetches. On our page they therefore come from [jsDelivr](https://www.jsdelivr.com), a free network for open source, and one by one from the page itself when it does not answer (`src/depot.js`). If you change nothing in `assets/`, your page can use the same ones: `node tools/site.mjs dist <folder with films> <where to>` builds the whole web page with what `site/depot.json` says, and every file of yours that differs comes from your own page. For a depot of your own:

```bash
npm run build
node tools/depot.mjs make dist depot
```

Push what is in `depot` as a branch of your repository, then write down which commit it was, all forty digits:

```bash
node tools/depot.mjs note dist <commit>
```

Keep in mind that a file jsDelivr has once handed out may stay there for good, even if you delete it. Films do not belong there, its rules say so.

## Pass your version on

```bash
npm run build
```

`dist/` now holds the finished game as plain files. Put them on any web space, GitHub Pages or itch.io included. The licence asks for one thing in return: whoever gets your version gets its source as well, under the same licence.
