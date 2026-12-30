// Material registry. Every surface in the game picks one of these layers; the renderer stores them in two texture arrays
// (albedo RGB + height in A). `m` = size of one texture repeat in metres. `r` = default roughness, `k` = default metalness.
// Colour is multiplied by the vertex colour, so layers marked "tint" are kept near neutral light grey and get their colour from the model.

export const GROUND_SIZE = 1024, SOLID_SIZE = 512;

export const GROUND = [
  // id                 repeat(m)  roughness
  ['grass_autumn',      9,  0.95],   // warm yellow-green long meadow grass, visible blades/clumps
  ['grass_green',       9,  0.95],   // fresher green grass
  ['grass_dry',         9,  0.95],   // straw-yellow dry grass
  ['forest_floor',      7,  0.95],   // fallen orange/brown leaves, twigs
  ['field_furrow',      8,  0.95],   // ploughed dark earth, rows along U
  ['field_crop',        8,  0.95],   // stubble / crop rows along U
  ['dirt',              6,  0.95],   // packed brown earth, small stones
  ['mud',               6,  0.80],   // dark churned wet mud
  ['gravel',            5,  0.95],   // country road gravel
  ['asphalt',           6,  0.90],   // worn grey asphalt, patches, cracks
  ['concrete_slab',     6,  0.90],   // big concrete ground slabs with seams
  ['snow',              9,  0.75],   // clean snow, soft wind relief
  ['snow_patchy',       9,  0.90],   // snow with grass/dirt showing through
  ['snow_trampled',     6,  0.85],   // dirty trampled/driven snow
  ['sand',              9,  0.95],   // desert sand, fine
  ['sand_ripple',      10,  0.95],   // wind-rippled sand
  ['rock',              8,  0.90],   // grey rock
  ['scorch',            6,  1.00],   // burnt black earth, ash
  ['snow_furrow',       8,  0.90],   // snowed-in field: broken dark dashes of earth and stubble in rows along U
  ['rock_slab',         8,  0.90],   // mountain side: big slanted slabs of pinkish grey-brown rock, blue-grey shade parts
  ['rock_desert',       8,  0.92],   // layered orange-brown sandstone, beds along U
  ['gravel_wash',       6,  0.92],   // dry river bed: washed cobbles in pale sand
  ['flagstone',         6,  0.88],   // old town square: worn grey-beige flags
  ['old_floor',         6,  0.88],   // worn dark stone slabs of the mountain halls
  ['soil',              4,  0.95],   // freshly dug earth: crumbs and rounded clods of 1 to 15 cm, rootlets; its height is real, so clods can lie on other ground
  ['grass_blades',    1.8,  0.95],   // single blades for the view from close by, laid over the meadows by terrain.js; colourless
];

export const SOLID = [
  // id                 repeat(m)  r     k
  ['plaster',           3.6, 0.92, 0],  // tint. exterior plaster, slight stains
  ['plaster_cracked',   3.6, 0.92, 0],  // tint. peeling, long black cracks, some bare brick
  ['panel',             3.6, 0.90, 0],  // prefab concrete facade panel 3.6 m wide, dark seams on tile border, rain streaks
  ['concrete',          3.0, 0.90, 0],  // tint. cast concrete
  ['concrete_broken',   3.0, 0.95, 0],  // fractured concrete with rebar hints, for broken edges
  ['brick_red',         2.4, 0.92, 0],
  ['brick_white',       2.4, 0.92, 0],  // tint. silicate brick
  ['wood_paint',        2.4, 0.85, 0],  // tint. painted vertical boards, chipped
  ['wood_old',          2.4, 0.92, 0],  // weathered grey-brown boards
  ['wood_new',          2.4, 0.85, 0],  // fresh sawn timber (trench revetment, crates)
  ['roof_slate',        3.0, 0.90, 0],  // tint. wavy asbestos-cement sheets
  ['roof_tile',         3.0, 0.88, 0],  // tint. clay tiles
  ['roof_metal',        3.0, 0.60, 0.3],// tint. standing-seam sheet metal
  ['roof_bitumen',      6.0, 0.95, 0],  // flat roof felt, patches, moss
  ['corrugated',        2.4, 0.65, 0.5],// tint. corrugated steel, some rust
  ['metal_paint',       2.0, 0.62, 0.2],// tint. painted steel, scuffs (vehicles without camo, equipment)
  ['metal_bare',        2.0, 0.45, 0.8],// gun metal / worn steel
  ['metal_rust',        2.0, 0.90, 0.3],
  ['rubber',            1.0, 0.90, 0],
  ['track',             1.2, 0.75, 0.5],// tank track links, repeat along U
  ['glass',             2.0, 0.15, 0.2],// dark dirty window glass
  ['glass_lit',         2.0, 0.30, 0],  // warm lit window
  ['canvas',            2.4, 0.95, 0],  // tint. tent / truck tarp
  ['sandbag',           1.6, 0.98, 0],  // stacked burlap bags, rows along U
  ['burlap',            1.0, 0.98, 0],  // tint. single bag cloth
  ['hesco',             1.2, 0.95, 0],  // wire mesh gabion with beige liner
  ['camo_west',         5.0, 0.80, 0.1],// NATO 3-tone vehicle camo: green, brown, black, dust
  ['camo_east',         5.0, 0.80, 0.1],// Russian green vehicle paint, slight variation, dust
  ['camo_rebel',        5.0, 0.82, 0.1],// faded sand/olive hand-painted
  ['camo_desert',       5.0, 0.82, 0.1],// desert tan
  ['camo_winter',       5.0, 0.82, 0.1],// whitewash over green, scraped
  ['cloth_west',        0.8, 0.95, 0],  // woodland/multicam style uniform cloth
  ['cloth_east',        0.8, 0.95, 0],  // digital green style uniform cloth
  ['cloth_rebel',       0.8, 0.95, 0],  // tint. plain/mixed cloth
  ['cloth_snow',        0.8, 0.95, 0],  // white over-suit
  ['gear',              0.6, 0.90, 0],  // tint. webbing, pouches, helmet cover
  ['skin',              0.5, 0.75, 0],
  ['spoil',             3.0, 1.00, 0],  // fresh dug loose earth, clods
  ['trench_wall',       3.0, 1.00, 0],  // vertical cut earth, strata, roots
  ['duckboard',         1.6, 0.92, 0],  // muddy planks across, repeat along U
  ['net',               2.4, 1.00, 0],  // camouflage net, garnish strips (A = coverage for alpha test)
  ['rubble',            3.0, 0.98, 0],  // broken brick/concrete debris
  ['bark',              1.6, 0.95, 0],
  ['bark_birch',        1.6, 0.90, 0],
  ['hay',               1.6, 1.00, 0],
  ['wallpaper',         2.4, 0.92, 0],  // tint. faded interior wallpaper
  ['floor_wood',        2.4, 0.85, 0],  // interior floorboards
  ['floor_tile',        2.4, 0.80, 0],  // interior tiles
  ['plastic',           1.0, 0.55, 0],  // tint. smooth
  ['carpaint',          4.0, 0.35, 0.3],// tint. civilian car paint, slight dirt
  ['solar',             2.0, 0.30, 0.2],// dark tech panel / screens
  ['panel_stained',     3.6, 0.90, 0],  // facade panel with heavy damp stains and soot
  ['panel_cracked',     3.6, 0.90, 0],  // facade panel with black cracks from the joints
  ['stone_wall',        2.4, 0.96, 0],  // tan field-stone courses with mud mortar (yard walls)
  ['roof_patched',      3.0, 0.80, 0.1],  // hall roof of small overlapping mended sheets, courses along U
  ['roof_snow',         3.0, 0.95, 0],  // cushions of drifted snow on a roof
  ['roof_terrace',      3.0, 0.92, 0],  // flat desert roof: grey, beige and brown cement tiles
  ['mud_plaster',       3.0, 0.96, 0],  // cream render over mud brick, washed off along the foot of the wall (v 0)
  ['sandstone_block',   3.0, 0.94, 0],  // tan hewn blocks of city walls and castles
  ['terracotta_tiles',  2.4, 0.88, 0],  // roman roof tiles, rows down the slope (V)
  ['stucco_old',        3.0, 0.94, 0],  // Mediterranean render with stains and brick patches
  ['copper_green',      2.4, 0.70, 0.2],  // verdigris copper sheet with standing seams along V
  ['checker_tiles',     2.4, 0.72, 0],  // worn pale and mauve-grey floor squares
  ['peeling_green',     3.0, 0.90, 0],  // grey-green wall paint flaking off, mossy foot
  ['peeling_blue',      3.0, 0.90, 0],  // blue-grey wall paint with white bare patches
  ['plywood_warm',      2.4, 0.85, 0],  // warm plywood sheets of tunnel walls
  ['grain_stone',       1.2, 0.90, 0],  // no material of its own: neutral mineral grain, laid over plaster, concrete, stone, tiles and felt in the view from close by
  ['grain_paint',       1.2, 0.60, 0],  // the same for painted steel: lacquer, hair scratches, chips, dust
];

// Leaf cards etc.: one RGBA atlas, FOLIAGE_COLS x rows cells of FOLIAGE_CELL px (alpha-tested, edges bled).
export const FOLIAGE_CELL = 512, FOLIAGE_COLS = 6;
export const FOLIAGE = [
  'maple_orange', 'maple_red', 'oak_gold', 'oak_brown', 'leaf_green', 'leaf_olive',
  'birch_yellow', 'birch_green', 'pine', 'spruce', 'spruce_snow', 'bare_branch',
  'bare_branch_snow', 'bush_green', 'bush_autumn', 'bush_dry', 'grass_tuft_green', 'grass_tuft_dry',
  'reeds', 'wheat', 'weeds', 'flowers', 'palm_frond', 'olive_branch',
];

export const G = Object.fromEntries(GROUND.map((g, i) => [g[0], i]));
export const M = Object.fromEntries(SOLID.map((g, i) => [g[0], i]));
export const F = Object.fromEntries(FOLIAGE.map((g, i) => [g, i]));
// Special slots replaced per instance: PAINT -> the vehicle's camo layer, CLOTH -> the soldier's uniform layer,
// ACCENT -> clean painted panel in the colour of the side (vehicles: iT.rgb, single meshes: uTeam, soldiers: iAn.w as a side number).
export const PAINT = 100, CLOTH = 101, ACCENT = 102;
// Colours of the sides as they appear on vehicles, armbands and helmets (sRGB 0..1): West, East, Rebels, fourth player, neutral.
export const TEAM = [[.247, .498, .816], [.910, .333, .165], [.220, .753, .376], [.851, .702, .271], [.62, .62, .60]];
