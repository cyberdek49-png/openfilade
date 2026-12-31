// Gamepad: the sticks and buttons as they are in this picture. For everything that is steered by hand: drones (pilot.js), and whoever else wants it.
//   const pad = game.input.pad ||= new Pad(game.settings);
//   const P = pad.read(game.t)      null as long as there is none (or it is switched off in the settings), otherwise the same object for everybody who asks in the same picture:
//       lx, ly, rx, ry   sticks, -1..1, right and down positive, dead zone and curve already in it: small movements are fine, the rim is fast
//       lt, rt           triggers 0..1
//       down, hit        Sets of button names: held, pressed just now.   a b x y lb rb lt rt back start ls rs up down left right
//       k                sensitivity of the settings page as a factor, 1 = normal
//   pad.rumble(k, ms)    shakes it, where it can
// Pads that the browser does not know give their axes and buttons in the order of the standard layout as far as they have them.
const { abs, sign, min, max, pow } = Math, NAMES = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'], DEAD = .13;
const curve = v => { const a = min(1, max(0, (abs(v || 0) - DEAD) / (1 - DEAD - .04))); return sign(v) * pow(a, 1.7); };
export class Pad {
  constructor(settings = null) { this.st = settings; this.was = new Set(); this.at = -1; this.P = null; this.seen = 0; }
  // Browsers show a pad only after one of its buttons was pressed, and inside a foreign page some do not allow it at all
  find() { try { const L = [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected !== false && p.axes?.length >= 2 && p.buttons?.length >= 4); return L.sort((a, b) => (b.mapping === 'standard') - (a.mapping === 'standard') || b.timestamp - a.timestamp)[0] || null; } catch { return null; } }
  read(stamp) {
    if (stamp !== undefined && stamp === this.at) return this.P; this.at = stamp; if (this.st?.get?.('pad') === false) { this.was.clear(); return this.P = null; } const p = this.raw = this.find(); if (!p) { this.was.clear(); return this.P = null; } const B = p.buttons, val = i => typeof B[i] === 'object' ? B[i]?.value || (B[i]?.pressed ? 1 : 0) : B[i] || 0, down = new Set(), hit = new Set();
    NAMES.forEach((n, i) => { if (val(i) > (n === 'lt' || n === 'rt' ? .35 : .5)) { down.add(n); if (!this.was.has(n)) hit.add(n); } }); this.was = down; const A = p.axes, O = { lx: curve(A[0]), ly: curve(A[1]), rx: curve(A[2]), ry: curve(A[3]), lt: val(6), rt: val(7), down, hit, k: pow(2, ((this.st?.get?.('padsens') ?? 50) - 50) / 35), name: p.id };
    O.live = hit.size > 0 || down.size > 0 || abs(O.lx) + abs(O.ly) + abs(O.rx) + abs(O.ry) + O.lt + O.rt > .05; if (O.live) this.seen = performance.now(); return this.P = O;
  }
  // Was it touched within the last seconds? Then its buttons are named in the help, not the keys
  get used() { return this.seen > 0 && performance.now() - this.seen < 12000; }
  rumble(k, ms = 180) { try { this.raw?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: min(1, k), weakMagnitude: min(1, k * .7) })?.catch?.(() => {}); } catch { /* not this one */ } }
}
