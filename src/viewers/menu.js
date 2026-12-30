// Demo and test page of all screens outside the battle: tools/menu.html?s=setup&a=skirmish. Everything the finished game brings along is played by stand-ins here (sound log, battle, network).
import { Shell } from '../ui/shell.js';
import { MockNet } from './mock-net.js';
import { settings } from '../ui/settings.js';
const q = new URLSearchParams(location.search), log = window.__log = [];
const root = document.getElementById('shell'); window.__settings = settings;
const version = await fetch('/package.json').then(r => r.json()).then(p => p.version).catch(() => 'dev'); // the one place where the number of the game stands; the build puts it into main.js from there too
const sh = window.__shell = new Shell(root, { net: q.has('net') ? new MockNet({ version, state: q.get('net') || 'on' }) : null, version, assets: '/assets/', audio: { ui: id => log.push(id), music: m => log.push('music:' + m) }, onStart: opt => { log.push('start'); window.__opt = opt; }, onLoad: e => { log.push('load'); window.__entry = e; }, onReplay: e => { log.push('replay'); window.__entry = e; } });
sh.ready.then(() => { sh.home(q.get('s') || undefined, q.get('a') || undefined); window.__ready = true; });
