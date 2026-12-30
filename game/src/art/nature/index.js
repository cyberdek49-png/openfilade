// All plants of the map by the ids of src/sim/statics.js, with the colours they wear in each season.
import { CELL } from './cells.js';
import { leafy, birch, dead } from './trees.js';
import { spruce, pine, palm } from './conifers.js';
import { bush, hedge, shrubDry, reeds, stump, log } from './low.js';
import { STATICS } from '../../sim/statics.js';
export { stump, log, CELL };

const C = CELL, two = (a, b) => [a, b];
// Shapes. n = number of variants; f(i, bare) builds variant i.
const SHAPE = {
  maple: { n: 6, f: (i, b) => leafy(100 + i, { H: 10 + (i % 3) * .4, base: 2.3 + (i % 2) * .4, R: 4.35 + (i % 3) * .2, prof: ['egg', 'round', 'egg', 'broad', 'round', 'egg'][i], r0: .27, clumps: 46, per: 8, rc: 1.10, s: 1.35, limbs: 5 + i % 2, slots: [0, 0, 0, 1], bare: b, tw: 1.55 }) },
  oak: { n: 5, f: (i, b) => leafy(120 + i, { H: 10.2, base: 2.2, R: 5.0 + (i % 2) * .3, prof: ['broad', 'umbrella', 'broad', 'round', 'umbrella'][i], r0: .36, clumps: 48, per: 8, rc: 1.20, s: 1.4, limbs: 6, lop: .13, slots: [0, 0, 1], bare: b, tw: 1.6, rise: .30, wob: .07 }) },
  fruit: { n: 3, f: (i, b) => leafy(140 + i, { H: 4.4, base: 1.25, R: 2.1, prof: ['round', 'broad', 'umbrella'][i], r0: .13, clumps: 19, per: 8, rc: .62, s: .95, limbs: 4, fork: .30, core: 7, slots: [0, 0, 1], bare: b, tw: 1.0, tip: .014, tipB: .013, roots: 3 }) },
  poplar: { n: 4, f: (i, b) => leafy(150 + i, { H: 14.5, base: 1.1, R: 1.55 + (i % 2) * .2, prof: 'column', r0: .25, clumps: 44, per: 7, rc: .62, s: 1.15, limbs: 4, fork: .95, top: .13, nodes: 10, rise: 1.6, bow: -.05, slots: [0, 0, 1], bare: b, tw: 1.25, lean: .03, wob: .02, per2: 2 }) },
  olive: { n: 4, f: (i, b) => leafy(160 + i, { H: 4.9, base: 1.15, R: 2.55, prof: ['round', 'broad', 'umbrella', 'round'][i], r0: .21, clumps: 25, per: 8, rc: .70, s: 1.22, limbs: 5, fork: .22, lop: .20, slots: [0, 0, 1], bare: b, tw: 1.0, tip: .015, lean: .18, wob: .14 }) },
  birch: { n: 6, f: (i, b) => birch(180 + i, { H: 10.8, base: 2.6, R: 2.65 + (i % 3) * .2, r0: .17, stems: [1, 2, 1, 1, 2, 3][i], clumps: b ? 46 : 40, per: 3, top: 4, s: 1.05, bare: b }) },
  dead: { n: 4, f: i => dead(200 + i, { H: 7.2, R: 2.5, r0: .24, limbs: 6 + i % 3, fine: 14, tw: i % 2 ? .9 : 0 }) },
  spruce: { n: 5, f: (i, b) => spruce(220 + i, { H: 12.4, base: b ? [1.5, 2.6, .9, 3.2, 1.8][i] : [.35, .8, .3, 1.3, .5][i], R: (b ? 2.0 : 2.35) + (i % 3) * .22, r0: .19, whorls: 19 + i % 2, per: 9, mixB: b ? .14 : .35, snow: b ? .80 : 0 }) },
  pine: { n: 4, f: i => pine(240 + i, { H: 13.4, R: 3.0 + (i % 2) * .3, base: [.56, .62, .50, .58][i], r0: .23, clumps: 20 + i % 2 * 3, per: 10, rc: .92, s: 1.12 }) },
  palm: { n: 6, f: i => palm(260 + i, { h: [7.2, 6.2, 7.8, 4.4, 6.8, 1.0][i], r0: [.118, .122, .115, .128, .120, .15][i], L: [2.35, 2.45, 2.3, 2.5, 2.4, 2.0][i], fronds: [74, 68, 76, 70, 72, 40][i], lean: [.06, .12, .04, .08, .16, .02][i], dates: [5, 4, 6, 0, 5, 0][i], dry: [8, 9, 7, 6, 10, 3][i] }) },
  bush: { n: 5, f: (i, b) => bush(280 + i, { H: 1.75 + (i % 3) * .22, R: 1.05 + (i % 2) * .15, n: 62, s: .72, k: [1, 2, 3, 1, 2][i], bare: b && i > 2 }) },
  hedge: { n: 4, f: (i, b) => hedge(300 + i, { H: 1.95, W: .74, n: 78, s: .74, stems: 3, bare: b && i > 2, rods: 6 }) },
  // leafy round bush, dome of dry twigs, pale tumbleweed
  shrub_dry: { n: 5, f: i => [() => bush(322, { H: .92, R: .74, n: 44, s: .46, k: 1, stems: 3, mixB: 0 }), () => shrubDry(323, { H: .80, R: .66, n: 11, slot: 1 }), () => bush(324, { H: .74, R: .62, n: 38, s: .42, k: 2, stems: 3, mixB: 0 }), () => shrubDry(325, { H: .58, R: .46, n: 10, slot: 2 }), () => shrubDry(326, { H: .68, R: .60, n: 9, slot: 1 })][i]() },
  reeds: { n: 4, f: i => reeds(330 + i, { H: 2.0 - (i % 3) * .15, R: .80 + (i % 2) * .15, n: 15 }) },
};
// Colours. Every look: [share, leaf A, leaf B, leaf C]. A leaf is [cell, colour]: the colour is what the whole crown shows on screen on average, sun and shaded side together;
// the renderer works out the surface colour from the light of the theme. Bark: [0 common | 1 birch, tint rgb].
const L = (n, hex) => [C[n], hex], BK = (l, r, g = r, b = r) => [l, r, g, b];
const GREY = BK(0, 1.12, 1.08, 1.05), BROWN = BK(0, 1.0, .91, .84), PALE = BK(0, 1.28, 1.20, 1.12), DARK = BK(0, .90, .85, .82), WHITE = BK(1, 1.0), RED = BK(0, 1.20, 1.06, .93), HEART = BK(0, 2.0, 1.45, .62), NEEDLE = BK(0, .84, .98, .58), PTR = BK(0, .72, .63, .53), SAND = BK(0, 1.42, 1.32, 1.18), COLD = BK(0, .80, .92, 1.10);
const orange = [L('maple_orange', '#a6732a'), L('maple_red', '#9a6223')], gold = [L('maple_orange', '#a8812e'), L('oak_gold', '#98702a')], green = [L('leaf_green', '#5f6630'), L('leaf_green', '#525a2a')], deep = [L('leaf_green', '#454d25'), L('leaf_green', '#3b431f')];
const LOOK = {
  autumn: {
    maple: [[.50, ...orange], [.10, L('maple_red', '#93481d'), L('maple_orange', '#96601f')], [.16, ...gold], [.24, ...green]], oak: [[.28, L('oak_gold', '#94702b'), L('oak_brown', '#825826')], [.18, L('oak_brown', '#875724'), L('oak_gold', '#8a6828')], [.36, ...green], [.18, ...deep]],
    fruit: [[.4, L('leaf_olive', '#8c7a30'), L('oak_gold', '#9a742c')], [.6, L('leaf_green', '#646a32'), L('leaf_olive', '#6d6b2e')]], poplar: [[.5, L('leaf_olive', '#9a812f'), L('oak_gold', '#a07a2c')], [.5, L('leaf_green', '#545c2b'), L('leaf_olive', '#67662d')]], birch: [[.78, L('birch_yellow', '#9b7a36'), L('leaf_small', '#a1843c'), L('birch_bare', '#8b8378')], [.22, L('birch_yellow', '#8a7434'), L('leaf_small', '#8a7a38'), L('birch_green', '#6f7034')]],
    bush: [[.55, L('bush_autumn', '#a0752f'), L('bush_autumn', '#93642a')], [.20, L('bush_autumn', '#84502a'), L('bush_autumn', '#93642a')], [.25, L('bush_green', '#5e6330'), L('bush_green', '#50562a')]], hedge: [[.7, L('bush_autumn', '#957030'), L('bush_autumn', '#a07c36')], [.3, L('bush_autumn', '#84602b'), L('bush_green', '#6b6a32')]],
  },
  summer: {
    maple: [[.6, L('leaf_green', '#58692c'), L('leaf_green', '#4c5c27')], [.4, L('leaf_green', '#506229'), L('leaf_green', '#617331')]], oak: [[.55, L('leaf_green', '#4a5a27'), L('leaf_green', '#415022')], [.45, L('leaf_green', '#435124'), L('leaf_green', '#39471f')]], fruit: [[1, L('leaf_green', '#617130'), L('leaf_green', '#54642a')]], poplar: [[1, L('leaf_green', '#4f602b'), L('leaf_olive', '#5d692d')]], birch: [[1, L('birch_green', '#657633'), L('leaf_small', '#6d7e3a'), L('birch_green', '#5a6a2f')]],
    bush: [[.7, L('bush_green', '#52622b'), L('bush_green', '#475625')], [.3, L('bush_green', '#647036'), L('bush_green', '#56642d')]], hedge: [[1, L('bush_green', '#50602b'), L('bush_green', '#455424')]],
    pine: [[.6, L('pine', '#4a5a30'), L('pine', '#3f4e29')], [.4, L('pine', '#43522b'), L('pine', '#384624')]], spruce: [[.6, L('spruce', '#3e4d29'), L('spruce', '#48582f'), L('spruce_tree', '#3f4e2a')], [.4, L('spruce', '#354322'), L('spruce', '#404f29'), L('spruce_tree', '#374523')]],
    reeds: [[1, L('reeds', '#6e7a38'), L('reeds', '#7d8042')]], shrub_dry: [[.6, L('bush_green', '#6a6f36'), L('bush_dry', '#8c7a50'), L('bush_dry', '#a08a60')], [.4, L('leaf_small', '#767a3c'), L('bush_dry', '#97825a'), L('bush_dry', '#ad9a6e')]],
  },
  winter: {
    birch: [[1, L('birch_bare', '#c4bfbd'), L('twig_fine', '#cfcccb'), L('birch_bare', '#b5b1b0')]], maple: [[.42, L('bare_branch_snow', '#d6d3d0'), L('twig_fine', '#c8c5c3')], [.33, L('twig_fine', '#d3c8bf'), L('bare_branch_snow', '#d9cec6')], [.25, L('twig_fine', '#b2b4b9'), L('bare_branch', '#85807f')]], bush: [[.45, L('bush_autumn', '#6e6156'), L('bush_autumn', '#5e554e')], [.30, L('bush_green', '#4d524b'), L('bush_green', '#434842')], [.25, L('bush_autumn', '#7c6a55'), L('bush_autumn', '#665a50')]], hedge: [[.75, L('bush_autumn', '#70624f'), L('bush_autumn', '#5e5347')], [.25, L('bush_green', '#53554a'), L('bush_autumn', '#665a4c')]],
    pine: [[.6, L('pine', '#3f4629'), L('pine', '#353c23')], [.4, L('pine', '#383f24'), L('pine', '#2f351e')]],
    spruce: [[.6, L('spruce', '#43523a'), L('spruce_snow', '#6b7a5f'), L('spruce_tree_snow', '#9a9d95'), L('snow_lump', '#e2dedb')], [.4, L('spruce', '#3b4a35'), L('spruce_snow', '#627057'), L('spruce_tree_snow', '#92958e'), L('snow_lump', '#e2dedb')]],
  },
  desert: { bush: [[.6, L('bush_green', '#6f7038'), L('olive_branch', '#6b6b40')], [.4, L('olive_branch', '#5f6138'), L('bush_green', '#5f6432')]], hedge: [[1, L('bush_green', '#666a35'), L('olive_branch', '#62643a')]],
    shrub_dry: [[.5, L('leaf_small', '#85764a'), L('bush_dry', '#a48c62'), L('bush_dry', '#c2ab84')], [.5, L('olive_branch', '#776d42'), L('bush_dry', '#957e56'), L('bush_dry', '#b9a27a')]], reeds: [[1, L('reeds', '#8f8540'), L('reeds', '#7d7a3a')]] },
};
const COMMON = {
  spruce: [[.6, L('spruce', '#454a22'), L('spruce', '#4f5527'), L('spruce_tree', '#464b23')], [.4, L('spruce', '#3b401e'), L('spruce', '#474c24'), L('spruce_tree', '#3d421f')]], pine: [[.6, L('pine', '#4e5429'), L('pine', '#424822')], [.4, L('pine', '#474d25'), L('pine', '#3c421f')]], palm: [[.7, L('palm_frond', '#646226'), L('frond_dry', '#b29146')], [.3, L('palm_frond', '#595a23'), L('frond_dry', '#a68540')]], olive: [[.65, L('bush_green', '#524c2a'), L('olive_branch', '#59522e')], [.35, L('bush_green', '#575030'), L('olive_branch', '#625a38')]],
  dead: [[1, L('bare_branch', '#7d7266'), L('bare_branch', '#6c6259')]], shrub_dry: [[.6, L('bush_autumn', '#8c6c3c'), L('bush_dry', '#8c7750'), L('bush_dry', '#a08a60')], [.4, L('bush_dry', '#8a7a4e'), L('bush_dry', '#97825a'), L('bush_dry', '#ad9a6e')]], reeds: [[1, L('reeds', '#8f7a40'), L('reeds', '#7f6e39')]],
};
const BARK = { birch: [WHITE, BK(1, .55, .52, .52), WHITE], pine: [GREY, RED, RED], palm: [PTR, PTR, HEART], olive: [PALE, PALE, PALE], dead: [PALE, GREY, GREY], spruce: [BROWN, BROWN, NEEDLE] };
// In winter the broad-leaved trees are bare: the frosted tree of the map is `dead`, drawn as a maple, oak or poplar without leaves.
const WT = i => leafy(400 + i, { H: [9.4, 10.2, 8.6, 9.8, 10.6, 9.0, 9.6, 8.2][i], base: [2.6, 2.2, 1.9, 3.0, 2.4, 1.7, 2.8, 1.8][i], R: [2.7, 3.6, 3.2, 2.5, 3.9, 3.6, 3.1, 2.9][i], prof: ['cone', 'round', 'umbrella', 'slim', 'broad', 'round', 'egg', 'broad'][i], r0: [.19, .25, .20, .18, .27, .23, .21, .18][i], clumps: [44, 52, 44, 42, 56, 50, 48, 40][i], rc: 1, s: 1, limbs: [4, 5, 5, 3, 6, 5, 5, 5][i], fork: [.72, .5, .42, .8, .42, .40, .55, .42][i], rise: [.45, .5, .4, .8, .36, .4, .5, .4][i], bare: true, tw: 2.0, per2: 2, along: .8, fine: 1.0 });

const bare = []; // these eight are shared by all broad-leaved kinds of the winter map

// Everything the renderer needs for one species and theme: { variants: [Plant], looks: [{ share, slots }] }
export function species(id, theme) {
  const winter = theme === 'winter', S = SHAPE[id]; let variants;
  if (winter && (id === 'dead' || id === 'maple' || id === 'oak')) variants = Array.from({ length: 8 }, (_, i) => ({ ...(bare[i] ??= WT(i)) })).concat(id === 'dead' ? [SHAPE.dead.f(0), SHAPE.dead.f(1)] : []); else variants = Array.from({ length: S.n }, (_, i) => S.f(i, winter));
  const raw = winter && ['dead', 'maple', 'oak', 'fruit', 'poplar', 'olive'].includes(id) ? LOOK.winter.maple : LOOK[theme]?.[id] ?? COMMON[id] ?? LOOK.autumn[id], bark = winter && id !== 'birch' && id !== 'pine' && id !== 'spruce' ? [COLD, COLD, COLD] : [...BARK[id] ?? [id === 'oak' ? DARK : GREY, SAND, GREY]];
  if (winter && id === 'spruce') bark[0] = bark[1] = COLD; const looks = raw.map(([share, a, b, c, d]) => ({ share, slots: [a, b ?? a, c ?? b ?? a, d ?? a, a, bark[0], bark[1], bark[2]] })); return { id, h: STATICS.find(s => s.id === id).h, variants, looks };
}
export const PLANTS = Object.keys(SHAPE);
