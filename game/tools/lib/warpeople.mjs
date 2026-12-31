// Players of the online world with the real page of the game and real lines, for tests: browsers that know nothing of each other, over notice boards of our own. All by mouse and keyboard.
//   const Q = await war(); const A = await Q.come('Ada', 0) (name of three letters or more, army, and a script for his page if he needs one)        A.press(selector, what, text), A.type(selector, text), A.tab('hall'), A.v('V => V.me'), A.reads('text'), A.until(f, ms, what, arg), A.pic('name')        Q.ok(true, 'what'), Q.must(...)        Q.boards[0].core.seen = all that has come to the first board: { text }        await Q.end(error)        OUT=folder saves pictures
import { ok as mark, done } from '../test/modebench.mjs'; import { open } from '../test/roomgame.mjs'; import { serve } from './relay.mjs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function war({ boards = 4, ...size } = {}) { // size = { width, height } of the windows
  const T0 = Date.now(), ok = (y, s) => { mark(y, s); console.log(`    ${((Date.now() - T0) / 1000).toFixed(0).padStart(4)} s  ${y ? '' : 'FAILED '}${s}`); return !!y; }, must = (y, s) => { if (!ok(y, s)) throw new Error('the rest makes no sense without it'); };
  const R = await Promise.all(Array.from({ length: boards }, (_, i) => serve({ name: 'r' + i, delay: 40 + i * 15 }))), T = await open({ pages: 0, room: false, ...size }), more = `&stun=&world=test&meet=${encodeURIComponent(R.map(r => r.url).join(','))}`, V = '__app.net.witness.V';
  const page = async (name, init) => { // init = script that runs in the page before everything else
    const P = await T.other(more, '', init); P.name = name; P.v = (f, a) => P.js(new Function('a', `const V = ${V}; return (${f})(V, a);`), a);
    // the button that a selector means and that carries this text, pressed with the mouse where nothing lies over it
    P.press = async (sel, what, text = '', ms = 25e3) => { await P.page.bringToFront(); const t = Date.now(); let q = null; while (!q && Date.now() - t < ms) { q = await P.js(([s, text]) => { for (const e of document.querySelectorAll(s)) { if (e.disabled || text && !e.innerText.toLowerCase().includes(text.toLowerCase())) continue; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); if (b.width < 5 || b.height < 5) continue; const x = b.left + b.width / 2, y = b.top + b.height / 2, h = document.elementFromPoint(x, y); if (h && (h === e || e.contains(h))) return [x, y]; } return null; }, [sel, text]).catch(() => null); if (!q) await sleep(120); } if (!q) throw new Error(`${name}: nothing to press for ${what} (${sel} "${text}"), the page says: ${(await P.text()).slice(0, 400)}`); await P.page.mouse.move(q[0], q[1], { steps: 3 }); await sleep(200); await P.page.mouse.click(q[0], q[1], { delay: 30 }); await sleep(300); };
    P.type = async (sel, s) => { await P.page.bringToFront(); await P.js(s => { const e = document.querySelector(s); if (!e) throw new Error('no field ' + s); e.focus(); e.select?.(); }, sel); await P.page.keyboard.type(s); };
    P.tab = async text => { await P.press('.on-tabs .f', 'the page ' + text, text); await sleep(500); };
    P.reads = (s, ms = 45e3) => P.until(s => document.body.innerText.toLowerCase().replace(/\s+/g, ' ').includes(s.toLowerCase()), ms, `${name} reads "${s}"`, s); return P;
  };
  const come = async (name, army, init) => {
    const P = await page(name, init); await P.click('enter the war'); await P.press('.on-ent .dlg-b .go', 'go online'); await sleep(400); await P.type('.on-en input', name); await P.press(`.on-ea[data-o="${army}"]`, 'his army'); await P.press('.on-ent .dlg-b .go', 'to the front');
    must(await P.until(() => { const V = __app.net.witness.V; return V.m.born && V.line.state === 'on'; }, 120e3, name + ' in the war'), `${name} is in the war`); return P;
  };
  const end = async e => {
    if (e) { if (!/makes no sense/.test(e)) ok(false, String(e?.stack || e).split('\n').slice(0, 3).join(' | ')); for (const P of T.P) { await P.pic('failed_' + P.name).catch(() => {}); console.log(`    ${P.name}: ` + await P.js(() => { const V = __app.net.witness?.V, R = __app.net.room; return JSON.stringify({ step: V?.step, line: V?.line, ally: V?.me?.ally, page: __app.sh.stack.at(-1)?.name, room: R && { code: R.code, phase: R.phase, front: R.front, arms: R.arms, lock: R.lock, guests: R.guests, seats: R.setup.teams.map(T => [T.faction, T.seats.map(q => q.who + (q.name ? ':' + q.name : ''))]) }, letters: V?.letters, toasts: [...document.querySelectorAll('.tst')].map(e => e.textContent), says: document.body.innerText.replace(/\s+/g, ' ').slice(0, 500), diary: (__app.net.diary || []).slice(-10) }); }).catch(x => String(x).slice(0, 200))); } }
    for (const P of T.P) if (P.errors.length) ok(false, `${P.name}: ${P.errors.length} complaints, ${P.errors.slice(0, 3).join(' || ')}`);
    await T.close(); for (const r of R) r.stop(); done(); setTimeout(() => process.exit(process.exitCode || 0), 300);
  };
  return { T, ok, must, page, come, end, sleep, boards: R };
}
