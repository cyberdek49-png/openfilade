// Mouse pointers of the battlefield, drawn as SVG: every pointer says what a click would do here. cursorCss('attack') -> value for style.cursor.
// All share one drawing style: cream line on a dark edge, so they stay readable on snow, sand, grass and night. Colour carries the same meaning as everywhere: red enemy, green allowed help, pale yellow refused.
import { uiFactor } from './style.js';
const CREAM = '#fbf5e2', INK = '#14110c', RED = '#ff8064', NO = '#f0dc7c', OK = '#a5e8bf', CYAN = '#63d2f2';
// two passes: the same path thick and dark, then thin and light
const st = (d, c = CREAM, w = 2, o = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.4}" stroke-linecap="square" stroke-linejoin="miter" opacity=".82"${o}/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter"${o}/>`;
const fl = (d, c = CREAM) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="miter" paint-order="stroke"/>`;
const ring = (r, c, w = 2, dash = '') => `<circle cx="16" cy="16" r="${r}" fill="none" stroke="${INK}" stroke-width="${w + 2.4}" opacity=".82"${dash}/><circle cx="16" cy="16" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"${dash}/>`;
const dot = (c = CREAM, r = 1.7) => `<circle cx="16" cy="16" r="${r}" fill="${c}" stroke="${INK}" stroke-width="1.2"/>`;
// The plain pointer is dark with a light rim: it stands out on snow as well as on a dark roof
const ARROW = '<path d="M4 2.6 L4 21.4 L8.5 17.3 L11.4 24 L14.7 22.6 L11.8 16 L17.9 15.6 Z" fill="#0b0a09" stroke="#ffffff" stroke-width="1.9" stroke-linejoin="miter" paint-order="stroke"/>';
// The same pointer with its tip in the middle of a larger picture, for signs that stand around the spot
const TIP = '<g transform="translate(18 19.4)">' + ARROW + '</g>';
// name: [hot spot x, y, drawing, fallback of the browser, size if not 32]
const SET = {
  normal: [4, 3, ARROW, 'default'],
  select: [4, 3, ARROW + st('M20.5 21 L20.5 17.5 L24 17.5 M28 17.5 L31 17.5 L31 21 M31 25.5 L31 29 L27.5 29 M24 29 L20.5 29 L20.5 25.5', CREAM, 1.5), 'pointer'],
  // four chevrons closing in on the spot
  move: [16, 16, st('M11.5 7.5 L16 12 L20.5 7.5 M11.5 24.5 L16 20 L20.5 24.5 M7.5 11.5 L12 16 L7.5 20.5 M24.5 11.5 L20 16 L24.5 20.5', CREAM, 2), 'crosshair'],
  run: [16, 16, st('M11.5 5 L16 9.5 L20.5 5 M11.5 9.5 L16 14 L20.5 9.5 M11.5 27 L16 22.5 L20.5 27 M11.5 22.5 L16 18 L20.5 22.5', CREAM, 1.8) + dot(), 'crosshair'],
  attack: [16, 16, ring(9, RED, 2) + st('M16 2.5 L16 9 M16 23 L16 29.5 M2.5 16 L9 16 M23 16 L29.5 16', RED, 2) + dot(RED), 'crosshair'],
  // > < : in through the door
  enter: [22, 22, st('M7 14.5 L13.5 22 L7 29.5 M37 14.5 L30.5 22 L37 29.5', CREAM, 2.4) + TIP, 'pointer', 46],
  mount: [22, 22, st('M7 14.5 L13.5 22 L7 29.5 M37 14.5 L30.5 22 L37 29.5', OK, 2.4) + TIP, 'pointer', 46],
  dig: [6, 25, fl('M4.2 27.8 L4.6 20.6 L9.8 15.4 L16.6 22.2 L11.4 27.4 Z') + st('M13.5 18.5 L24.5 7.5 M21.5 4.8 L27.2 10.5', CREAM, 2.4), 'crosshair'],
  repair: [16, 16, fl('M6.2 27.6 a3.1 3.1 0 0 1 -4 -4.2 L13 14 a7.4 7.4 0 0 1 9.6 -9.6 L18.2 8.8 L19.2 12.6 L23 13.6 L27.4 9.2 A7.4 7.4 0 0 1 17.8 18.8 Z', OK), 'pointer'],
  help: [16, 16, fl('M12.6 5 h6.8 v7.6 h7.6 v6.8 h-7.6 v7.6 h-6.8 v-7.6 h-7.6 v-6.8 h7.6 Z', OK), 'pointer'],
  forbidden: [16, 16, ring(10, NO, 2.4) + st('M9.4 22.6 L22.6 9.4', NO, 2.4), 'not-allowed'],
  target: [16, 16, ring(11, CREAM, 1.8, ' stroke-dasharray="5.6 5.92" stroke-dashoffset="2.8"') + st('M16 8.5 L16 12.5 M16 19.5 L16 23.5 M8.5 16 L12.5 16 M19.5 16 L23.5 16', CREAM, 1.8) + dot(), 'crosshair'],
  // one man led by hand: a dot, the strokes round it are drawn by manhud.js as wide as he shoots
  aim: [16, 16, dot(CREAM, 2.1), 'crosshair'],
  smoke: [16, 16, ring(11, CREAM, 1.8, ' stroke-dasharray="5.6 5.92" stroke-dashoffset="2.8"') + fl('M9.5 20.5 a3.4 3.4 0 0 1 .8 -6.7 a4.6 4.6 0 0 1 8.7 -1.6 a3.9 3.9 0 0 1 4.6 5.4 a2.2 2.2 0 0 1 -1.2 2.9 Z'), 'crosshair'],
  place: [16, 16, st('M16 5 L16 12 M16 20 L16 27 M5 16 L12 16 M20 16 L27 16', CYAN, 1.8) + dot(CYAN, 1.3), 'crosshair'],
  ping: [16, 16, ring(10.5, CYAN, 2) + st('M16 9.5 L16 17', CREAM, 2.4) + `<circle cx="16" cy="21.6" r="1.8" fill="${CREAM}" stroke="${INK}"/>`, 'crosshair'],
  rally: [8, 28, st('M8 27 L8 4.5', CREAM, 2.2) + fl('M9.4 4.4 L25.5 9.2 L9.4 14.6 Z', OK), 'crosshair'],
  grab: [16, 16, st('M16 4.5 L16 27.5 M4.5 16 L27.5 16 M12.4 8 L16 4.4 L19.6 8 M12.4 24 L16 27.6 L19.6 24 M8 12.4 L4.4 16 L8 19.6 M24 12.4 L27.6 16 L24 19.6', CREAM, 1.8), 'grabbing'],
  // sledgehammer: this comes down
  pull: [6, 7, fl('M2.8 6.2 L9.4 2.6 L14.8 12.4 L8.2 16 Z') + st('M12.4 10.4 L27 27', CREAM, 2.8), 'crosshair'],
  none: [0, 0, '', 'none'],
};
export const CURSORS = Object.keys(SET);
export const cursorSvg = (n, k = 1) => { const s = SET[n][4] || 32, z = Math.round(s * k); return `<svg xmlns="http://www.w3.org/2000/svg" width="${z}" height="${z}" viewBox="0 0 ${s} ${s}">${SET[n][2]}</svg>`; };
const cache = {};
// The pointers grow with the interface (1440 lines: a third larger), in steps of an eighth, and are drawn anew in every size
export const cursorCss = n => { const k = Math.min(2.5, Math.max(1, Math.round(uiFactor() * 8) / 8)); return cache[n + k] ||= n === 'none' || !SET[n] ? SET[n]?.[3] || 'default' : `url("data:image/svg+xml,${encodeURIComponent(cursorSvg(n, k)).replace(/'/g, '%27')}") ${Math.round(SET[n][0] * k)} ${Math.round(SET[n][1] * k)}, ${SET[n][3]}`; };
