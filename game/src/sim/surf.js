// Ground surfaces. inf / whl / trk = speed factor for soldiers on foot, wheels, tracks; dig = digging speed factor; dust 0..1.
export const SURF = [
  { id: 'meadow',   inf: .95, whl: .62, trk: .85, dig: 1.0, dust: .25 },
  { id: 'lawn',     inf: 1.0, whl: .70, trk: .88, dig: 1.0, dust: .15 },
  { id: 'dry',      inf: .95, whl: .66, trk: .88, dig: 1.0, dust: .45 },
  { id: 'forest',   inf: .82, whl: .42, trk: .62, dig: .75, dust: .10 },
  { id: 'furrow',   inf: .80, whl: .48, trk: .78, dig: 1.25, dust: .55 },
  { id: 'crop',     inf: .85, whl: .58, trk: .84, dig: 1.0, dust: .40 },
  { id: 'dirt',     inf: 1.0, whl: .85, trk: .95, dig: 1.0, dust: .85 },
  { id: 'mud',      inf: .72, whl: .40, trk: .72, dig: .9, dust: 0 },
  { id: 'gravel',   inf: 1.0, whl: .95, trk: 1.0, dig: .6, dust: .7 },
  { id: 'asphalt',  inf: 1.05, whl: 1.15, trk: 1.05, dig: .25, dust: .12 },
  { id: 'concrete', inf: 1.05, whl: 1.10, trk: 1.05, dig: .2, dust: .15 },
  { id: 'sand',     inf: .86, whl: .62, trk: .86, dig: 1.2, dust: 1.0 },
  { id: 'rock',     inf: .80, whl: .45, trk: .60, dig: .2, dust: .2 },
  { id: 'bed',      inf: .55, whl: .30, trk: .50, dig: .5, dust: 0 },
  { id: 'wheat',    inf: .78, whl: .55, trk: .82, dig: 1.0, dust: .4 },
  { id: 'yard',     inf: 1.0, whl: .85, trk: .95, dig: .8, dust: .5 },
];
export const S = Object.fromEntries(SURF.map((s, i) => [s.id.toUpperCase(), i]));
// Surface id of a 1.2 m cell with the roads on top of it (map.surf only holds the ground beside them)
export const surfId = (map, k) => map.roadD[k] < 128 ? [S.DIRT, S.DIRT, S.GRAVEL, S.ASPHALT, S.DIRT /* a track that lorries have worn, economy.js */][map.roadK[k]] : map.surf[k];
