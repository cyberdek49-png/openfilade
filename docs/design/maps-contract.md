# Maps: what the generators deliver and how to use it
`generateMap(opt, { makePlan })` (src/sim/mapgen.js) gives one plain object. The same options give the same map on every machine. All lengths in metres, x to the east, y to the south, h up, angles from +x toward +y.

## 1. Options
| option | values |
|---|---|
| `type` | `village` (3 villages) · `large` (7) · `xlarge` (10) · `farms` · `rivers` · `city` · `oldtown` (terracotta town at the foot of rock mountains) · `ruins` (desert, mountains with halls). **Without a type the older generator makes the map** (title screen, old saves, `green_river`), so these maps never change |
| `theme` | `autumn` `summer` `winter` for all types but `ruins`; `desert` for all types but `oldtown` |
| `size` | `small` 614.4 · `medium` 864 · `large` 1152 · `xlarge` 1440 · `huge` 2304 · `giant` 2880 (the last two need `v: 3`) |
| `towns` `rivers` `woods` `hills` `city` | 0..10 · 0..2 · 0..3 · 0..3 · `none` `city` `industrial` |
| `flags` `sides` `starts` | 1..10, from 1440 m on up to 15 (0 = what suits size and sides, `flagsFor`) · 2..4 · `facing` `corners` |
| `time` `storm` | `day` `dusk` · true = sandstorms (desert only) |
| `edits` | changes by hand, see the head of src/sim/mapedit.js |
| `v` | version of the generator, nothing = 1 |

**Old saves need their old map.** A save, a recording and a list of maps keep only these options, so what a version of the generator made out of them it has to make for ever, byte for byte. Whoever changes anything on a map (a field, a static, a house, the order of random draws) puts it behind the next number, `if ((o.v ?? 1) > 2)`, and raises `MAP_V` in src/sim/mapgen.js. `DEFAULT_MAP` and `FIXED_MAPS` never contain a `v`. New battles get `MAP_V` from `newSetup`, `mapOpt` (src/ui/modes-def.js) and from the sectors of a new war (src/ui/campaign.js); a map drawn by hand keeps the version it was drawn on. `node tools/test/maps.test.mjs old` compares eight maps without `v` with check sums of the release of 30 Dec 2026; if it fails, the change has to go behind a number, never write new sums. 2 = asphalt (`roadK` 3 and `roads[].kind` 3, nothing else) on the main street of every settlement and on the roads from one to the next in autumn, summer and winter; lanes stay gravel, ways between the fields tracks, the desert as it is. 3 = large battlefields with a plan of their own (section 9), snowmen round the statue of a town park, names that no place should have are drawn again.

`FIXED_MAPS` are ready-made sets of these options (Clock Hill, White Quarry, Mill Ponds, Broken Gate, Green River ...), `VAST_MAPS` eight more of 2304 and 2880 m with 9 and 13 flags for up to forty (the menu shows them in skirmish and sandbox), `SIZES THEMES DEFAULT_MAP` as before.

## 2. The map object
Grids. `N` tiles of .6 m, `N2 = N/2` surface cells of 1.2 m, `C = N/4` navigation cells of 2.4 m. Index = row * width + column.

| field | what |
|---|---|
| `H` Float32 (C+1)² | height of the ground people stand on. **Inside a hall this is the floor of the hall**, not the mountain |
| `surf` Uint8 N2² | ground (src/sim/surf.js). `roadD` distance to the road: 128 = its edge, 20 steps per metre, smaller = on it. `roadK` 1 track 2 gravel 3 asphalt |
| `fang` Uint8 C² | direction of the furrows and crop rows, 0..255 = 0..π. Rows run ALONG this angle. `fdir` is the same in eight steps for old code |
| `water` Uint8 N2² | depth in decimetres, 0 = dry. `waterLevel` -1.05: every river and lake has this one surface |
| `block` Uint8 N2² or null | rock too steep for 1 men, 2 tracks, 4 wheels (bits). null = no rock on this map |
| `roof` Uint8 N2² or null | rock overhead: clear height over the floor in decimetres (80 halls, 60 corridors), 0 = open sky |
| `top` Float32 (C+1)² or null | upper surface of the ground everywhere, i.e. `H` with the mountains closed over their halls |

Functions, valid from -120 to size + 120: `hAt(x, y)` ground, `topAt(x, y)` upper surface, `surfAt(x, y)`. `roofAt(x, y)` in metres, 0 = open sky.

Lists: `roads[{pts, w, kind}]` · `rivers[{pts, w, fords, ford}]` · `lakes[{x, y, ..}]` (a map can have lakes without a river) · `wadis[{pts}]` dry river beds · `bridges[{x, y, dir, len, w, z, kind}]` · `buildings` · `statics` · `lines` (power lines) · `starts[{x, y, ex, ey}]` (ex, ey = where the supply road leaves the map) · `trenches[{t: 'fire' | 'comm' | 'sap', pts}]` old positions, dug before the battle begins · `fair` (0 = both ways equally long).

`towns[{x, y, r, kind, name, dir, fx, fy}]` kind `village town city old industrial`; fx, fy = middle of the square. `flags[{id, name: 'A', x, y, r, kind, title, dug?}]` kind `square works farm strong quarry bridge hall castle ruins oasis`, **title = name of the place** ("Selmfeld", "Hill 155", "Hall of Nuri"). `dug` = there are positions already, the trench module digs no ring round it.

Snowmen (src/sim/mapgen_snow.js): every map with `theme: 'winter'`, also the classic ones, has two to five things `snowman` at the end of `statics`: one at an outpost (inside the ring of a flag outside the villages, a strongpoint if there is one), one on a village square, the others in front gardens, looking to the street. They have dice of their own, so nothing else on a map moves. `soft: 1` in statics.js means: bullets go into it as into the ground, and a shell or a tank leaves the model `snowman_broken` (a heap of snow) in its place.

## 3. The land beyond the edge
`map.margin = { m: 120, C, N2, H, surf, fdir, fang, water, roadD, roadK, statics, roads, rivers, buildings: [] }`: the same grids, but over the whole square from -120 to size + 120 (cell 0 lies at -120). Heights, fields, roads and rivers simply go on, trees and hedges out there are in `margin.statics`. Nobody can go there: grid, way finding and orders end at 0..size.

The picture: `Terrain.wide` (src/render/terrain.js) draws ground, roads and water from these grids (they contain the playable part), view.js hands both lists of statics to plants and props (`withRim`: numbers below `statics.n` are those of the map, higher ones stand outside and are unknown to the grid), grass goes on too, and post.js lets everything sink into rolling fog (`params.edge` = from 30 to 106 m past the edge, height of its floor, thickness). A map without `margin` (tests) ends in fog after 32 m.

Junctions are only a picture. `roadD` and `roadK` know one road per cell, with the hard corners and ends of the lines; `roadPicture(map)` (src/render/roads.js, 40 to 200 ms) makes one distance per kind out of `margin.roads` (or `roads`): corners rounded with 5.5 to 6.5 m as far as nothing stands there, the smaller road runs in under the larger one, gravel thins out into the ruts of a track, asphalt ends with a straight edge on an apron of gravel. terrain.js draws them over each other from `tRoad` (r track, g gravel, b asphalt: 128 + 20 × metres from the edge, linear) and takes wheels, ruts, cracks and patches from `tLine` (nearest: distance to the middle line with its side, direction / π, half width × 32, kind). `terrain.roadD` is the smallest of the three; view.js gives it to the plants, so that no grass stands on a rounded corner. Old saves get the same junctions.

Cliffs are drawn finer than the grid. Where the ground falls more than 45 degrees nobody can stand (`map.block`), so the picture may leave `H` there: src/render/cliffs.js draws every such cell in 4 x 4 pieces with a torn crest and foot (up to 0.9 m, always into the cliff, never into ground somebody could stand on), ledges and folds. The cells beside it are filled up to the torn edge and stay in their own plane, on average 2 cm and at most half a metre off `hAt`. Next to gates, houses, bridges, trenches and water, and where a mountain is cut open, everything keeps to the grid. `terrain.cliff` (null without cliffs) has `kind(i, j)`, `on(i, j)`, `tris(i, j, out)`, `hold(rect, bit, test)` and `bald(cover)`, which keeps grass and small stones off steep cells. `terrain.scree` = loose stones along foot and crest; view.js adds them to the things beyond the edge (`withRim`), the simulation does not know them. It costs 0.1 to 0.5 s while loading; old saves get the same cliffs.

## 4. Mountains with halls
**In the simulation a hall is ordinary ground**: `H` holds its flat floor, statics (columns, crates) and soldiers stand on it, way finding, sight, bullets and trenches need no special case. Three things are added:
- `block` closes the rock for men, tracks and wheels. src/sim/grid.js puts it into the tile flags (F_INF F_VEH F_WHL); the rock between two rooms is simply high ground, so sight and bullets end at it.
- `roof` closes the sky. `grid.lid(x, y, z)`: 0 open sky, 1 in a hall below its ceiling, 2 in the rock or on top of it. A line of sight or a bullet between 1 and 2 is blocked; an explosion only reaches things on its own side.
- `grid.strike(shot)` tells where a lobbed shell, bomb or missile meets the mountain (0 = free way). Combat cuts the flight there, so everything that comes from outside explodes on the rock.

Drones are free bodies: they fly in through the gates. Helicopters, parachutes and supply drops stay out (`air.lidded`).

```js
map.halls = [{ id, name, x, y, dir, floor, h: 8,          // floor = height of the floor (the same in all rooms)
  rooms: [{ x, y, dir, hx, hy, h: 8, kind: 'main' | 'side' | 'deep' }],   // rectangles, half sizes, turned by dir
  ways:  [{ a: [x, y], b: [x, y], w: 9.6, h: 6, gate? }],  // corridors, straight, wide enough for two tanks
  gates: [{ x, y, dir, w: 9.6, h: 6 }],                    // mouths, dir = way out
  flag }]                                                  // id of the flag inside or -1
```

The picture (src/render/mountain.js, made by view.js when `map.halls` is not empty):
1. **Closed.** The ground mesh shows `H`, so a hall is a pit; a skin made from `top` closes it (same shader, own picture of surfaces). Ground directly under the closed skin is not drawn (`terrain.hall.lid`), it lies at the same height and would show through as brown strips. In front of the gates a curtain of rock hangs down to the lintel.
2. **Open** within .4 s while anybody the player sees is inside (`roofAt > 0`, below the ceiling). The skin fades; rock between the eye and a floor is cut down to the line of sight (`Mountain.cutFor`, for the present direction of the camera), rock behind a room ends just under the top of its wall; cut rock is nearly black; plants, herbs, stones and grass on cut rock are hidden. `gfx.landAt` follows `Mountain.height`, so that the box of the shadows also holds the floor behind cut rock. The shadow map always keeps the closed mountain, so no sun falls in.
3. **Masonry** (src/render/halls.js, parts `hall_*` of art/props.js): `plan(hall)` lines every room and corridor with walls (niches, half pillars), piers at the corners and arches at the mouths of the corridors. Walls that look to the camera stand 6 m high, the others are cut down to the knee, seen from a drone all of them stand. `rects(map)` = the floors as turned rectangles, also for the ground shader (`uHall`), which draws the floor only inside them.
4. **Gates.** A portal of hewn blocks at every `gates[]`: 9.6 m clear, 6 m high.
5. **Light.** Fire bowls in the corners of the rooms burn while the hall is open or a drone is near.
6. `Mountain.height(x, y)` = what the pointer hits: skin, cut rock or floor (`cam.surface` in ui/camera.js). `rock.halls[i].e` 0..1 = how far it is open, `.force = true | false` for tests.
7. Seen from a drone (`gfx.fpv`) the mountain stays closed and the halls have ceilings.
8. Statics `column`, `column_broken`, `column_base` stand in the halls and among the ruins.

No bases, towers or guns that fire in a high arc in a hall: build.js and artillery.js refuse.

For the general (AI): halls are normal targets with 2 to 4 rooms and 2 or 3 ways in. Do not aim artillery, bombs or missiles at a place with `map.roofAt(x, y) > 0`; send men, tanks, FPV drones. Own mortars and howitzers must not stand under a roof.

For the sound: `roofAt > 0` and below the ceiling = room 'hall' (audio/engine.js has it).

## 5. Sandstorm: `w.storm` (src/sim/storm.js)
```js
w.storm = { on: 0|1, here: 0|1, n, dir, v, front, x, y, depth, h, k, next }
```
`on` from the warning until the last dust has gone. `dir` = where the wall moves to, `v` m/s, `front` = place of the front along dir, measured from the middle of the map, `x, y` = middle of the front line, `depth` metres of dust behind it, `h` height of the wall, `k` strength 0..1. A point lies `b = front - ((X - size/2) * cos(dir) + (Y - size/2) * sin(dir))` metres behind the front (b < 0: the storm has not reached it).

`densityAt(x, y)` 0..1 is deterministic and cheap (about 1 µs): uneven front, gusts that travel with the wall, thin in the lee of houses and cliffs, nearly nothing in a hall. Events `{t: 'storm', k: 'warn' | 'on' | 'off', x, y, dir}`: warning 25 s before the front reaches the map. Effects: sight radius of everybody x (1 - .75 density), sight lines fade, spread x (1 + density), drones and parachutes drift. `w.storm.begin(dir)` starts one at once (sandbox, tests).

The picture: `Sand` in src/render/weather.js marches through the dust as a volume (a wall of towers and lobes in front, a brown veil with gusts behind it, thinner in the lee of houses) and post.js lays it over the scene after fire and smoke and before the signs of the interface (`gfx.veil`). It also drives the puffs and streaks of fx/war.js (`fx.storm`) and bends the plants (`foliage.setWind`). Dust covers unseen ground as well: the wall is seen from everywhere.

## 6. For the menus and the maps on paper
- Names: `towns[].name`, `flags[].title`. Classic maps have no name in `towns` and no title: fall back to the own list.
- Rock: `block & 1` cells. Halls: `halls[].rooms`, dashed. Lakes: `water` cells, not only `rivers`.
- The preview must use the type too in its cache key.

## 7. Builders that the map editor uses (src/sim/mapedit.js)
Keep these exports and their arguments: mapgen_kit `Land Router connect Names noise resample round chaikin`; mapgen_town `village houses farm town blocks works TREES`; mapgen_mud `mudtown mudhouses hamlet castle forum oasis`; mapgen_farm `strongpoint open`; mapgen_plan `base bridges stubs Ways`. A settlement first lays its streets and names its gates `[x, y, dx, dy]`; `join` connects gates; the houses come afterwards and keep off everything in `L.occ` (OC.ROAD, BUILD, WATER, BASE, LOT, CITY, ROCK).

Large maps with bases for many players: a start that is moved by hand takes all bases of its side along (`camps` in mapedit.js looks for dry, level ground round the new place and lays the supply roads anew with `settle` of mapgen_big.js). Up to 15 flags. 1500 changes, the most a map can have, take 98 KB as they are and 43 KB packed.

## 8. Files
mapgen.js options and the classic generator · mapgen_kit.js land, lines, router, roads, rivers, lakes, names · mapgen_plan.js places, road net, crossings, bridges, fair starts · mapgen_land.js fields, woods, banks · mapgen_farm.js green maps · mapgen_town.js villages, farms, town, city, works · mapgen_old.js old town · mapgen_rock.js mountains and halls · mapgen_mud.js desert settlements, castles, ruins, oasis · mapgen_ruins.js desert maps · mapgen_snow.js snowmen of the winter maps · mapgen_lanes.js flags and bases of the large maps · mapgen_big.js, mapgen_bigsand.js the large maps · mapgen_sites.js dairy, depot, sawmill, chapel, station, railway · mapgen_picks.js tested battlefields · ready.js maps made in a worker. Picture: src/render/terrain.js ground, roads, water · roads.js junctions · cliffs.js cliffs and loose stones · mountain.js, halls.js rock and masonry.
Tests: `node tools/test/maps.test.mjs <type> [seed] [count]` (`old` = maps of old saves, `three` = checksums of version 3, final since 31 Dec 2026: whatever changes one of these maps is version 4, `named` = the ready-made maps as the menu starts them), `node tools/test/halls.test.mjs`, `node tools/test/cliffs.test.mjs [seeds]` (the drawn cliffs, without a picture). `vast` and `byhand` = the large battlefields, as they come and changed by hand; `node tools/test/ready.test.mjs`, `node tools/test/mapspick.test.mjs`. Pictures from above: `node tools/mapshot.mjs out.png '<options>' [px per m] ['[x0,y0,x1,y1]']`.

## 9. Large battlefields (`v: 3`, 1440 m and more)
One plan for all of them, mapgen_lanes.js. It is laid out so that turning the map by one side (180, 120 or 90 degrees) gives the same plan again; only then every place is moved a little and the ground is built round it.

| | xlarge | huge | giant |
|---|---|---|---|
| bases a side with 2 sides / 3 or 4 sides (`seatsOf`) | 10 / 5 | 20 / 10 | 20 / 10 |
| flags (`flagsFor(size, sides, players of a side)`) | 5 | 7 or 9 | 9 to 15 |
| first flag from any base, at least | 190 m | 310 m | 330 m |
| bases of two enemies, at least | 520 m | 760 m | 970 m |

- **Flags stand in lanes.** With two sides in columns across the map: the middle column is the front, the outer ones belong to a side. With three and four sides in rings. So everybody has a flag straight ahead and the front is one line.
- **`starts[i].seats = [{ x, y, ex, ey }, ..]`**: one plot for every player of the side, in two rows along its edge or corner, level ground of 42 m radius without things, each with a supply road of its own; roads of neighbours join. The middle ones come first, so a side that is not full stands together. `starts[i].x, y, ex, ey` is the first of them. Smaller maps and all maps of older versions have no `seats`.
- The town, villages of different size, single farms, works, dairy, fuel depot, sawmill, chapel, quarry, strongpoints, a railway with a station and level crossings (`rail_track` and `rail_cross` lie in the ground and stop nobody; at a river the line has a gap, its bridge is gone); in the desert walled towns, hamlets, castles, ruins, oases, table mountains, dune seas, wadis and a river with palms. No empty square of more than about 360 m.
- What the plan promises is measured afterwards with the real ways (`fair`): when a side is worse off than another by too much, the generator moves the plots and, up to three times, begins again with other dice.

**Is a map fair?** `node tools/mapcheck.mjs table <size> <sides> <first seed> <count>` measures any map with the ways of the simulation: way to the nearest flag and to all of them, longest side / shortest, for men and tracks; ground and cover round the bases, flags each side reaches first, seconds until the first men can meet. `LIMIT` holds what counts as fair. `pick(rng, { size, type, theme }, used)` in src/sim/mapgen_picks.js hands out map options that have been measured and passed (those of 1152 m at 1440 m as well, because a sector grows to that when five or more a side come); no seed is in there twice, so no two of them share the names of their places; its rows are never changed, because a season of the front that has begun has to find the same ground again.

**Made in a worker.** src/ui/mapworker.js makes the paper map and, with `field()` of src/sim/ready.js, ground, tiles and ways of the battle in one go; the page only takes the number fields over (`new World(opt, { ready })`). Version 1 is made in the page as before.

**Names.** Every invented place has an English name in the data ("Hanke farm", "Hill 212"). What a player reads goes through `local(name)` of src/ui/placewords.js, which gives the German or Chinese form; the map stays the same for everybody.
