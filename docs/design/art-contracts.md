# Art contracts
Everything visible is made from code with `src/art/kit.js` (class `Model`) and the material layers in `src/art/mats.js`. No model files, no downloads for geometry.
Everything is seen by an orthographic isometric camera: pitch 35.26 degrees (true isometric: sides are seen as much as roofs), yaw 45 + n*90, up to 115-140 px per metre at the nearest zoom (the screen is then only 14-17 m wide: a tank fills half of it, a soldier is 150-180 px tall), 8-25 px per metre at the usual zooms.
So silhouettes, proportions, big colour areas, contact shadows and medium-size detail (hatches, stowage, wheels, window frames, roof ridges) matter; at the nearest zoom details down to 1-2 cm are seen (faces, hands, straps, bolts, hinges), so close-ups must hold up; below that nothing matters.

## Conventions
- Metres. X = forward (front of a vehicle/soldier), Y = up, Z = right. Origin on the ground at the centre of the footprint. True real-world dimensions.
- Real proportions first: write down length, width, height, wheel count and diameter, gun length from your knowledge of the real machine, then model to them.
- Kit: `m.mat(M.metal_paint, '#5a5f45')` picks layer + tint; `PAINT` is the vehicle's camouflage slot, `CLOTH` the soldier's uniform slot. Primitives: box, hexa, hex8, poly, extrude (side profile), slab (top outline), cyl, lathe, sphere, tube, loft, face, quadN; transforms move/rotX/rotY/rotZ/scale with save()/restore()/group(fn); mirror(fn) does both sides.
- Bevel every hard edge (0.01-0.06 m): it catches the sun and is what separates this from "programmer boxes". No single plain boxes left visible: break up large faces with panels, hatches, handles, bolts rows, stowage, tools, tarps, spare track links, mud guards.
- Moving things: wheels use `pivot('wheel', x, radius, z)` before drawing the wheel (rolls about its axle; y must equal the wheel radius), front wheels `pivot('steer', ...)`, belts `pivot('track', 0,0, +-1)` with layer M.track and texture running along the belt, rotors `pivot('rotorY'|'rotorZ'|'rotorX', x,y,z)`; `pivot('none')` afterwards.
- Colour: tints are sRGB, multiplied with near-neutral layers. Keep materials dusty and slightly desaturated, never toy-like or pure black/white.
- Pure functions: same arguments -> same model. Use `rng(seed)` from kit.js for variation, never Math.random.
- Look at your work constantly: `node tools/view.mjs <module> <id> --out <png>` renders with the game's own renderer (see its header for options: --views, --light winter|desert|dusk, --paint, --burn, --turret, --elev). It takes a few seconds. Read the png, compare with photographs of the real thing, fix, repeat.

## Vehicles: `src/art/vehicles/<file>.js`
```js
export const VEHICLES = {
  leopard2: () => ({
    parts: { hull: Model, turret: Model, gun: Model },        // each part has its own origin = its mount point / rotation axis
    mounts: { turret: [x, y, z], gun: [x, y, z] },            // turret in hull space, gun (trunnion) in turret space
    parents: { gun: 'turret' },                               // default: gun->turret if there is one, everything else->hull
    muzzles: { main: { part: 'gun', at: [x, y, z] }, coax: {...}, roof: {...} },
    exhaust: [[x, y, z]], smokes: [[x, y, z, yawDeg]],        // hull/turret space points for effects: say part if not hull: {part, at, yaw}
    seats: [[x, y, z, yawDeg]],                               // riders sitting on top / in the bed (hip point), if real soldiers ride there
    crewed: [[x, y, z]],                                      // half-visible gunner/commander positions
    dims: { l, w, h, clear },                                 // hull length/width/height
  }),
};
```
Turret/gun rotate about their part origin: turret about Y, gun about Z (elevation up = positive). Recoil slides the gun along X. Budget 3k-9k triangles per vehicle in total; helicopters may use up to 11k.
Also export `WRECKS` variations only if the generic burnt look (`--burn 1`) is not enough.

## Buildings, soldiers, nature, effects: see the brief of each task; they follow the same kit, conventions and viewer.
