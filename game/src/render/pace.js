// KEEPS THE PICTURE FLUID on machines that cannot draw everything. It watches how long the pictures take and asks for a lighter or a fuller picture, one step at a time.
//   const p = new Pace({ level, cap }); const n = p.add(dt, cpu)   once per picture: dt = seconds since the last one, cpu = seconds the game itself worked on it
//   p.screen(dt)   every beat of the browser, also in the menus: how often this screen can show a picture at all
//   n is the new level (0 = everything the player has set .. TOP = the lightest) or -1 when nothing changes. What a level takes away stands in EASE; gfx.ease(n) carries it out.
// Rules: below 48 pictures a second (or 80 % of the frame limit, or of what the screen shows) it gets lighter after two seconds, in one step as far as COST says it has to go.
// After 25 steady seconds it gets fuller again, one level at a time; a step up that has to be taken back is tried again after one minute, then two, four ..
// If a step gained nothing it tries once with less than half the work. When that gains nothing either, the picture is not what takes the time (a browser that saves power,
// a slow processor): everything comes back and it rests for three minutes, the next time six (below 19 pictures a second nothing is given back: there every bit counts). Nobody shall look at a poorer picture for nothing.
// Sharpness goes last: up to level 3 every pixel of the screen is drawn.
export const EASE = [
  {},
  { shadow: 2048, ao: 6 },
  { shadow: 2048, ao: 6, grass: .5, still: true },
  { shadow: 1536, ao: 0, grass: .3, msaa: 2, still: true },
  { shadow: 1536, ao: 0, grass: .2, msaa: 2, still: true, scale: .88, fx: 'medium' },
  { shadow: 1536, ao: 0, grass: 0, msaa: 2, still: true, scale: .78, fx: 'medium' },
  { shadow: 1024, ao: 0, grass: 0, msaa: 2, still: true, scale: .67, fx: 'low' },
];
export const TOP = EASE.length - 1;
// A quality with the level n on top of it. Never better than what the player has set
export function lighter(q, n) { const e = EASE[n]; if (!n || !e) return { ...q }; const low = k => e[k] === undefined ? q[k] : Math.min(q[k], e[k]); return { ...q, shadow: low('shadow'), ao: low('ao'), grass: low('grass'), msaa: low('msaa'), scale: q.scale * (e.scale || 1), still: !!e.still }; }

export const COST = [1, .84, .72, .52, .43, .35, .27]; // share of the work that is left on every level, estimated for 1440p

const LOOK = 2, STEADY = 25;
export class Pace {
  constructor({ level = 0, cap = 0 } = {}) { this.level = Math.max(0, Math.min(TOP, level | 0)); this.cap = cap; this.best = 1 / 60; this.t = this.good = this.shut = this.b = this.bn = 0; this.rest = 180; this.calm = 4; this.barred = {}; this.wait = {}; this.from = this.up = null; this.clear(); }
  clear() { this.n = this.sum = this.work = 0; }
  // the pictures after a change of scene (start, load, tab switch) say nothing
  pause(s = 3) { this.calm = Math.max(this.calm, s); this.good = 0; this.clear(); }
  screen(dt) { if (!(dt > 0) || dt > .1) { this.b = this.bn = 0; return; } this.b += dt; if (++this.bn < 40) return; const v = Math.max(1 / 240, this.b / this.bn); this.best = this.known ? Math.min(this.best, v) : v; this.known = true; this.b = this.bn = 0; }
  get rate() { return Math.min(this.cap || 60, 60, 1 / this.best); }
  set(n, why) { const was = this.level; this.level = Math.max(0, Math.min(TOP, n)); this.good = 0; this.calm = 1; this.clear(); this.why = why; return this.level === was ? -1 : this.level; }
  add(dt, cpu = 0) {
    if (!(dt > 0) || dt > .4 && (this.long = (this.long || 0) + 1) < 5) { this.pause(1); return -1; } if (dt <= .4) this.long = 0; else this.calm = 0; /* one long pause is a hiccup, one after the other is a computer that draws without a graphics card */ this.t += dt; if ((this.calm -= dt) > 0) return -1;
    this.n++; this.sum += dt; this.work += cpu; if (this.sum < LOOK) return -1;
    const fps = this.fps = this.n / this.sum, busy = this.busy = this.work / this.sum, L = this.level, goal = this.rate * .8; this.clear();
    if (fps < goal) {
      this.good = 0; if (this.up && this.t - this.up.t < 20) { const n = this.up.n; this.wait[n] = (this.wait[n] || 30) * 2; this.barred[n] = this.t + this.wait[n]; this.from = null; } this.up = null; if (this.t < this.shut) return -1;
      const f = this.from; if (f && fps >= 19 && fps < f.fps * 1.06) { if (!f.probe && L < TOP) { f.probe = true; return this.set(Math.max(L + 1, 4), 'probe'); } this.from = null; this.shut = this.t + this.rest; this.rest *= 2; return this.set(f.n, 'no gain'); }
      if (L >= TOP) return -1; if (busy > .8) { this.shut = this.t + 20; return -1; } // the rules of the battle are what takes the time
      let n = L + 1; while (n < TOP && COST[n] / COST[L] > fps / (goal * 1.12)) n++; this.from = { n: L, fps }; return this.set(n, 'slow');
    }
    this.from = null; if (fps < this.rate * .95 || busy > .5) { this.good = 0; return -1; }
    if ((this.good += LOOK) < STEADY || !L || (this.barred[L - 1] || 0) > this.t) return -1; this.up = { n: L - 1, t: this.t }; return this.set(L - 1, 'steady');
  }
}
