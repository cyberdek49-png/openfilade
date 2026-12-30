// Shared constants of the building grid (simulation and art use the same numbers).
export const CELL = 3.6;        // footprint cell, metres
export const STOREY = 3.0;      // storey height including the floor slab
export const WALL_T = 0.30, PART_T = 0.14; // outer wall / partition thickness
// Panel types on cell edges
export const P_NONE = 0, P_WALL = 1, P_WIN = 2, P_DOOR = 3, P_BIGWIN = 4, P_GATE = 5, P_PART = 6, P_PDOOR = 7, P_RAIL = 8;
// Openings, centred on the panel: [width, sill height, head height] in metres above the storey floor
export const OPEN = { [P_WIN]: [1.4, 0.9, 2.2], [P_DOOR]: [1.1, 0, 2.1], [P_BIGWIN]: [2.6, 0.4, 2.45], [P_GATE]: [3.0, 0, 2.7], [P_PDOOR]: [1.0, 0, 2.05], [P_NONE]: [3.6, 0, 3.0], [P_RAIL]: [3.6, 1.0, 3.0] };
// Damage of a panel: intact, holed (glass gone, pockmarks, cracks), breached (a man can climb through), gone
export const D_OK = 0, D_HOLED = 1, D_BREACH = 2, D_GONE = 3;
// Damage of a cell (floor slab + contents) and of a roof piece: intact, damaged, collapsed
export const C_OK = 0, C_HURT = 1, C_DOWN = 2;
