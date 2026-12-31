// Somebody is out of a battle that goes on: he has given up alone while others of his side fight on, or his whole side is beaten and two others still fight. It is said once, with the way out: from then on he only watches, and leaving costs him nothing more. The menu of the battle (pause.js) says the same as long as it runs.
import { el, btn } from './dom.js';
import { t } from './text.js';

export class Fallen { // looks like the card of somebody who comes in later (relief.js)
  constructor(h) { this.h = h; this.el = null; this.done = false; this.t = 0; }
  close() { this.done = true; this.el?.remove(); this.el = null; }
  update(now) {
    if (now < this.t) return; this.t = now + .3; const h = this.h, w = h.w, P = h.P; if (!P?.out || !h.live || w.over || w.teams.filter(T => !T.out).length < 2) { if (this.el) this.close(); return; } if (this.done || this.el) return;
    const net = !!h.game.net, war = net && h.game.shell?.net?.way === 'free', B = this.el = el('div', 'rel of-pan2 hit', h.top), p = (s, c = '') => el('p', c, B, `<span>${s}</span>`); el('h3', '', B, t(w.teams[P.team].out ? 'out.lost' : 'out.gave')); p(t('out.t')); if (net) p(t('out.free')); p('', 'gap');
    const d = el('div', '', B); btn('of-btn', d, t('out.stay'), () => { h.sound('click'); this.close(); }); btn('of-btn', d, t(war ? 'out.war' : 'out.menu'), () => { h.sound('confirm'); h.game.ask('home', { to: war ? 'war' : undefined }); }); h.sound('tab');
  }
}
