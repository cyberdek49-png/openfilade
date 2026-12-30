# OpenFilade

A free, open-source real-time strategy game about modern ground war: isometric 3D, single soldiers who take cover, freely dug trenches, houses you storm room by room, combined arms, artillery, aircraft, drones, radio traffic. It runs in the browser on WebGL 2; nothing has to be installed.

## Play from source

```
npm install
npm run dev          # http://localhost:8080
```

Finished build (plain files for any web server): `npm run build`, result in `dist/`.

A current Chrome, Edge or Firefox and a real graphics card are recommended. Graphics are set for sharp pictures at 2560 x 1440; under Options > Picture there are lower levels.

## Multiplayer

Online games run through a small relay that you start yourself. It serves the game and connects the players:

```
npm run build
npm run relay        # http://<your address>:8080, port: node server/relay.mjs --port 9000
```

Everybody opens that address and finds the game under Multiplayer. A copy of the game on a page that forbids network connections (such as a published artifact page) can only be played alone.

## How to play in one minute

- Left mouse button selects (drag for a frame), right mouse button orders: ground = move, enemy = attack, house = go in, vehicle = get on.
- Build a barracks first, then infantry and a supply lorry. Lorries bring supply; hold the flags to get more men and to win.
- The cards at the right build and recruit. Trenches are drawn with the mouse.
- A squad under fire goes to ground. Pin the enemy first, then send the assault: the drill row (flank, pincer, line, smoke, house, trench) does the hard part.
- All keys can be seen and changed under Options > Keys. The tutorial explains everything step by step.

## Not in yet

- A formation for a plain march, blind fire out of cover, a thermal scope, tanks covered with branches, prisoners who change sides.
- The computer generals do not escort their supply lorries.
- No lesson for research, medics, artillery and air strikes yet; the wiki in the game explains them.
- The mushroom cloud of the missile silo is the weakest effect.

## What is where

| Folder | Content |
|---|---|
| `src/sim` | the battle: fixed 20 ticks per second, no drawing, the same result on every computer |
| `src/ai` | the computer generals |
| `src/render`, `src/art` | WebGL picture, models (all built in code) |
| `src/audio` | sound engine |
| `src/ui` | menus, HUD, input |
| `src/net`, `server` | multiplayer (lockstep), replays |
| `tools` | dev server, build, tests, texture, explosion and sound workshops |
| `docs/design` | how everything fits together |

Tests: `npm test` (all) or `node tools/test/run.mjs drills nav` (only these).

## Licence

GPL-3.0-or-later. Everything used from others is listed in `CREDITS.md`. Contributions are welcome under the same licence.
