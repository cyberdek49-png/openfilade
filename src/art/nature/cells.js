// Layout of assets/tex/foliage.webp (made by tools/textures/foliage.py): colour cells of 512 px in 6 columns, below them normal cells of 256 px in 12 columns.
// Cells are either face-on sprays, or grow from their lower edge (twigs, boughs, fronds, grass), or hang from the upper edge (birch).
import { FOLIAGE } from '../mats.js';
export const CELLS = [...FOLIAGE, 'maize', 'snow_lump', 'twig_fine', 'frond_dry', 'leaf_small', 'litter', 'birch_bare', 'spruce_tree', 'spruce_tree_snow', 'stalks', 'frost_tuft', 'sedge', 'grass_tall', 'thistle', 'nettle', 'bare_patch', 'hay_row', 'rut', 'maize_b', 'maize_green', 'maize_green_b', 'sunflower'];
export const CELL = Object.fromEntries(CELLS.map((n, i) => [n, i]));
export const CELL_PX = 512, CELL_COLS = 6, NORMAL_PX = 256, NORMAL_COLS = 12;
