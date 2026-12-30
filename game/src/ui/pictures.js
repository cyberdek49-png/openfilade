// Picture slots of the menus. A slot is filled by putting <name>.webp (or .jpg, .png) into assets/ui/ and adding one line to assets/ui/index.json: { "title": "title.webp" }. Empty slots are drawn by code, nothing is ever requested that is not in the list.
// Slots:  title        1920 x 1080 or larger, battlefield from our own renderer; the left third gets covered by the menu, so the action belongs into the right two thirds
//         side_west, side_east, side_rebel   640 x 800, one army each, subject in the middle, dark edges
//         load_autumn, load_summer, load_winter, load_desert   1920 x 1080, for the loading screen
//         mode_skirmish, mode_front, mode_squads, mode_sd, mode_defend, mode_sandbox, mode_tutorial, mode_multi   1280 x 720, shown behind the menu while that entry is chosen
//         desk         2400 x 1350, the empty table of the Frontlines page
// A build that puts everything into one file calls setPictures({ title: 'data:...' }) before the shell starts.
import { assetUrl } from './style.js';
let list = null, wait = null;
export function setPictures(o) { list = { ...(list || {}), ...o }; }
export function loadPictures() { if (list) return Promise.resolve(list); return wait ||= fetch(assetUrl('ui/index.json')).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(o => { list = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /^(data:|blob:|https?:|\/)/.test(v) ? v : assetUrl('ui/' + v)])); return list; }); }
export const picture = name => list?.[name] || null;
export const loadImage = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const f = () => ok(i); i.decode ? i.decode().then(f, f) : f(); }; i.onerror = no; i.src = url; });
