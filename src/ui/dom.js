// Small DOM helpers of the interface: build once, afterwards touch only what really changed (every setter keeps the last value on the element, so calling it each frame costs nothing).
//   const b = el('div', 'tb-num', parent, 'html');   txt(b, 'new text');  htm(b, markup);  cls(b, 'on', cond);  sty(b, 'width', '40%');  att(b, 'title', s);  show(b, cond);  btn('soft', parent, html, onClick)
export function el(tag, cn, parent, html) { const e = document.createElement(tag); if (cn) e.className = cn; if (html !== undefined) e.innerHTML = html; if (parent) parent.append(e); return e; }
export const txt = (e, s) => { if (e._t !== s) { e._t = s; e.textContent = s; } };
export const htm = (e, s) => { if (e._h !== s) { e._h = s; e.innerHTML = s; return true; } return false; };
export const cls = (e, n, on) => { const c = e._c || (e._c = {}); on = !!on; if (c[n] !== on) { c[n] = on; e.classList.toggle(n, on); } };
/* p as it is written in CSS: 'max-width', not 'maxWidth' */ export const sty = (e, p, v) => { const c = e._s || (e._s = {}); if (c[p] !== v) { c[p] = v; e.style.setProperty(p, v); } };
export const att = (e, p, v) => { const c = e._a || (e._a = {}); if (c[p] !== v) { c[p] = v; e.setAttribute(p, v); } };
export const show = (e, on) => cls(e, 'of-hide', !on);
export const btn = (cn, parent, html, fn) => { const b = el('button', cn, parent, html); b.type = 'button'; b.tabIndex = -1; if (fn) b.addEventListener('click', fn); return b; };
export const pct = k => (Math.max(0, Math.min(1, k)) * 100).toFixed(1) + '%';
// Makes a line fit into its box when it is built: every class of C in turn takes away some width (letter spacing, size, the least important word) until nothing is cut or sticks out. of = the parts that would be cut, when that is not the line itself
export const fit = (e, C, ...of) => { const over = () => [e, ...of].some(q => q.scrollWidth > q.clientWidth); for (const c of C) { if (!e.clientWidth || !over()) return; e.classList.add(c); } };
// markup for user text (names, chat)
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
