# Buildings: data shared by simulation and art
A building is a grid of cells (3.6 m x 3.6 m, storeys of 3.0 m). Constants: `src/sim/bconst.js`. Local axes: u along the building's length (cells i = 0..cw-1), v along its depth (j = 0..cd-1), storeys s = 0..ns-1 from the ground up.
World position: building has `x, y` (ground centre), `dir` (radians), `z0` ground-floor level. Local origin for the mesh = centre of the footprint at ground-floor level: X = (u - cw*3.6/2), Z = (v - cd*3.6/2), Y up. The front (street side, main door) is v = cd (positive Z side).

## Plan object: produced by `src/sim/bplan.js`  `makePlan(type, opts, rng) -> plan`   (pure, deterministic, no Math.random/trig, runs in Node)
```js
{ type, cw, cd, ns, basement: bool,
  room: Uint8Array(cw*cd*ns),              // c = i + cw*(j + cd*s); 0 = no cell here (outside), else room number
  use:  Uint8Array(cw*cd*ns),              // what the room is, for furniture: 0 empty,1 living,2 bed,3 kitchen,4 bath,5 hall,6 stairs,7 shop,8 office,9 store,10 workshop,11 classroom,12 nave,13 stable
  wu: Uint8Array((cw+1)*cd*ns),            // panels on lines u = i*3.6 : index i + (cw+1)*(j + cd*s), between cell (i-1,j) and (i,j)
  wv: Uint8Array(cw*(cd+1)*ns),            // panels on lines v = j*3.6 : index i + cw*(j + (cd+1)*s), between cell (i,j-1) and (i,j)
  stairs: [{i, j, s, dir}],                // stair flight filling cell (i,j) from storey s to s+1, climbing toward dir (0:+u 1:+v 2:-u 3:-v); the slab above that cell is open
  roof: { kind: 'hip'|'gable'|'half'|'flat'|'shed'|'barrel'|'sawtooth'|'dome'|'spire', pitch, over, axis: 'u'|'v' },
  style: {...} }                           // colours, materials and decoration for the mesh only (free form)
```
Panel values: P_NONE open, P_WALL, P_WIN, P_DOOR, P_BIGWIN, P_GATE outside walls; P_PART, P_PDOOR partitions; P_RAIL balcony/roof railing. Every room must be reachable from an outside door through doors/stairs. Window panels are firing posts, so every facade needs some.

## Damage state (owned by the simulation, all zero when new)
`dwu, dwv`: Uint8Array like wu/wv (D_OK, D_HOLED, D_BREACH, D_GONE) · `dc`: Uint8Array per cell (C_OK, C_HURT, C_DOWN: slab and contents fell down) · `dr`: Uint8Array(cw*cd) roof piece over each column (C_OK, C_HURT, C_DOWN) · `rub`: Uint8Array(cw*cd) rubble height in decimetres lying in the ground cell.
A cell that is C_DOWN takes the panels, slabs and roof above it down as well (the simulation takes care of consistency: nothing floats).

## Mesh: `src/art/buildings/civil.js`  `buildingMesh(plan, damage, {seed, season, lod}) -> { model: Model, ends: Int32Array(ns+1) }`
Triangles are ordered by storey: `ends[s]` = number of indices for storeys 0..s (floor slab, walls, windows, furniture of that storey), `ends[ns]` = everything including the roof. The game shows "floor view" by drawing only `ends[f]` indices, so interiors must look right from above: floor finish, partitions, wallpaper colours, simple furniture, stairs.
