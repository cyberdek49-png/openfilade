// The wait before a battle: the battlefield is drawn as a survey sheet while it is really being built, with the name of the step, honest progress, both sides, the rules in short and a piece of advice.
//   const ld = sh.loading(opt);  await ld.stage('ground');  ...build...  await ld.stage('houses');  ...  await ld.done();   then the battle is visible
//   stage(id, share)   id out of STAGES (any other text is shown as it is). share 0..1 = how much of everything is done when this step begins; without it the table below counts. Resolves after the words are on the screen, so call it before a long piece of work.
//   note(title, text)   one sentence about this battle in the place of the advice
//   progress(p)        0..1, in between      done()  fills the line, fades out, closes the shell, resolves      fail(error, again)  says what went wrong and offers a way back; again = what the button for another try does, null = no such button
import { series } from './lang.js';
import { numbers } from './facts.js';
import { h, btn, fill, put, emblem } from './kit.js';
import { t, has } from './text.js';
import { pcol, wear, crowded } from './style.js';
import { PaperMap } from './papermap.js';
import { picture } from './pictures.js';
import { factsOf, rulesText, aiText } from './modes-def.js';
import { settings } from './settings.js';
import { before } from './online/after.js';

export const STAGES = { ground: 0, houses: .16, ways: .34, sides: .46, models: .54, light: .7, picture: .8, sound: .92 };
export const TIPS = 32;
const painted = () => new Promise(ok => { let done = false; const f = () => { if (!done) { done = true; ok(); } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 120); });
let lastTip = Math.floor(Math.random() * TIPS);

export function loadingScreen(sh, opt = {}) {
  const F = factsOf(opt), front = before(sh, opt), pic = picture('load_' + (opt.map?.theme || 'autumn')), what = h('span.ld-w', t('load.ground')), num = h('span.ld-p', '0 %'), line = h('i', h('b')), tip = h('p.ld-tip'), over_ = h('b', t('load.tip')), box = h('div.ld-foot', h('div.ld-tips', over_, tip), h('div.ld-row', what, num), h('div.ld-line', line));
  const map = new PaperMap({ maker: sh.maker, slow: 1.4, sides: () => (opt.teams || []).map(T => pcol(T.players[0].color)), label: F.place }), many = crowded(opt.teams || []), who = (T, i) => T.players.map((p, k) => h('span', h('i', { style: { background: wear(opt.teams, i, k) } }), p.name, p.ai && !many ? h('small', aiText(p.ai, opt.mode)) : null)), sides = (opt.teams || []).map((T, i) => [i && !many ? h('span.ld-vs', t('load.vs')) : null, h('div.ld-side', emblem(T.faction), h('div', h('b', t('fac.' + T.faction), front ? h('em', t(front.roles[i])) : null), many ? h('div.ld-n', who(T, i)) : who(T, i)))]);
  const el = h(settings.get('calm') ? 'section.ld.calm' : 'section.ld', pic ? h('div.ld-pic', { style: { backgroundImage: `url("${pic}")` } }) : null, h('div.ld-map', map.el), h('div.ld-l', h('div.pg-path', h('span', F.mode)), h('h1' + (front ? '.ld-fr' : ''), front?.title || F.place), h('p.ld-facts', series([F.theme, F.size, F.time])), front?.say ? h('p.ld-say', front.say) : null, h('div.ld-sides' + (many ? '.many' : ''), sides), opt.setup && !many ? h('ul.ld-rules', rulesText(opt.setup).slice(0, 4).map(q => h('li', q))) : null, F.code ? h('div.ld-code', t('map.code'), h('b', F.code)) : null), box);
  let said = false; const next = () => { if (said) return; lastTip = (lastTip + 1) % TIPS; tip.classList.remove('in'); void tip.offsetWidth; tip.textContent = t('tip.' + lastTip, numbers(opt.rules)); tip.classList.add('in'); }; next(); const timer = setInterval(next, 7000); el.addEventListener('click', e => { if (!e.target.closest('button')) next(); });
  if (opt.map) map.show(opt.map, { wait: 0, texts: { working: '', failed: '' } }); let p = 0, over = false;
  const set = v => { p = Math.max(p, Math.min(1, v)); num.textContent = Math.floor(p * 100) + ' %'; line.firstChild.style.transform = `scaleX(${p})`; };
  const api = {
    async stage(id, share) { if (over) return; what.textContent = has('load.' + id) ? t('load.' + id) : id; set(share ?? STAGES[id] ?? p); await painted(); },
    progress(v) { if (!over) set(v); },
    note(title, text) { said = true; over_.textContent = title; tip.textContent = text; },
    async done() { if (over) return; over = true; set(1); await painted(); el.classList.add('gone'); await new Promise(ok => setTimeout(ok, settings.get('calm') ? 60 : 420)); if (el.isConnected) sh.close(); },
    fail(e, again = () => sh.start(opt)) { if (over) return; over = true; clearInterval(timer); sh.sound('ui_deny'); fill(box, h('div.ld-bad', h('h2', t('load.failed')), h('p', t(has(e?.message) ? e.message : 'load.failed.t')), has(e?.message) ? null : h('code', String(e?.message || e || '').slice(0, 300)), h('div.dlg-b', again && btn(t('load.again'), again, 'go', { 'data-first': '' }), btn(t('pau.quit'), () => sh.home(), again ? undefined : 'go')))); },
  };
  return { el, api, shade: 'dark', title: F.place, music: null, back: () => true, show: () => map.resize(), dispose: () => { clearInterval(timer); map.dispose(); } };
}
export const LOAD_CSS = `
.ld{position:absolute;inset:0;overflow:hidden;background:#0a0b0c;transition:opacity .4s}.ld.gone{opacity:0}.ld.gone .ld-l,.ld.gone .ld-foot{visibility:hidden}/* white letters never lie over the pale map of the battle while the page fades */.ld-pic{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.5}.ld-pic::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0a0b0c 16%,rgba(10,11,12,.35) 60%,rgba(10,11,12,.55)),linear-gradient(0deg,#0a0b0c 6%,transparent 40%)}
.ld-map{position:absolute;right:7vw;top:50%;width:min(76vh,48vw);transform:translateY(-53%) rotate(-1.6deg)}.ld-map .pmap{width:100%!important;height:auto!important;aspect-ratio:1}.ld-map .pmap canvas{filter:drop-shadow(0 2.4rem 4rem rgba(0,0,0,.7)) brightness(.86)}
.ld-l{position:absolute;left:5.4vw;top:9.5vh;width:min(60rem,38vw)}.ld h1{font:400 4.4rem/1.06 var(--block);letter-spacing:.03em;margin:1.2rem 0 1rem;color:#ebe8e0}.ld h1.ld-fr{font-size:3.5rem}.ld-facts{font-size:1.5rem;color:var(--lab)}.ld-say{margin-top:1.4rem;font-size:1.6rem;line-height:1.45;color:var(--txt)}.ld-side b em{margin-left:.9rem;font-style:normal;font-weight:400;font-size:1.4rem;color:var(--lab)}
.ld-sides{display:grid;gap:1.1rem;margin:3.4rem 0 3rem}.ld-side{display:flex;gap:1.5rem;align-items:flex-start}.ld-side .emb svg{width:3.6rem;height:3.6rem}.ld-side b{display:block;font-size:1.7rem;font-weight:600}.ld-side span:not(.emb){display:flex;align-items:center;gap:.8rem;font-size:1.4rem;color:var(--lab);line-height:1.55}.ld-side i{width:1rem;height:1rem;border-radius:.2rem}.ld-side small{flex:1;min-width:0;color:var(--lab);font-size:1.3rem;line-height:1.35}.ld-vs{padding-left:5.1rem;color:var(--dim);font-size:1.25rem}
.ld-sides.many{gap:min(1.6rem,1.7vh);margin:2.2rem 0 1.4rem}.many~.ld-code{margin-top:0}.many .ld-side>div{flex:1;min-width:0}.many .ld-side b{margin-bottom:.3rem}.ld-n{columns:3;column-gap:1.6rem}.many .ld-side .ld-n span{display:block;font-size:min(1.35rem,1.9vh);line-height:1.52;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ld-n i{display:inline-block;margin-right:.7rem}/* forty names: three columns of names and nothing else */
.ld-rules{list-style:none;margin:0;padding:1.8rem 0 0;border-top:1px solid var(--line);max-width:52rem}.ld-rules li{position:relative;padding-left:1.7rem;margin-bottom:.6rem;font-size:1.35rem;line-height:1.42;color:var(--lab)}.ld-rules li::before{content:"";position:absolute;left:.1rem;top:.62em;width:.5rem;height:.5rem;background:var(--act);transform:rotate(45deg)}
.ld-code{margin-top:1.8rem;font-size:1.25rem;color:var(--dim)}.ld-code b{margin-left:1rem;color:var(--lab);font-weight:600;letter-spacing:.06em}
.ld-foot{position:absolute;left:5.4vw;right:5.4vw;bottom:4.2vh}.ld-tips{width:min(60rem,38vw);margin-bottom:2.4rem}/* as wide as the column above it, the map sheet lies beside it */.ld-tips b{display:block;margin-bottom:.5rem;font-size:1.15rem;font-weight:600;letter-spacing:.11em;text-transform:uppercase;color:var(--act)}.ld-tip{font-size:1.5rem;line-height:1.4;color:var(--txt)}.ld-tip.in{animation:ld-tip .4s}@keyframes ld-tip{from{opacity:.55}}/* never from nothing: while the battle is built the page can stand still for seconds, and the sentence would be missing */
.ld-row{display:flex;justify-content:space-between;font-size:1.3rem;font-weight:500;margin-bottom:.8rem}.ld-w{color:var(--lab)}.ld-p{font-weight:600}.ld-line{position:relative;overflow:hidden;height:.2rem;background:rgba(255,255,255,.12)}/* a small light that never stops: it is moved by the part of the browser that draws, so it goes on while the page itself is busy */.ld-line::after{content:"";position:absolute;inset:0 auto 0 0;width:14%;background:linear-gradient(90deg,transparent,var(--act),transparent);animation:ld-run 2.2s linear infinite;will-change:transform}@keyframes ld-run{from{transform:translateX(-100%)}to{transform:translateX(715%)}}.ld.calm .ld-line::after{width:100%;background:var(--act);animation:ld-sigh 2.4s ease-in-out infinite alternate;will-change:opacity}@keyframes ld-sigh{from{opacity:.1}to{opacity:.55}}.ld-line i,.ld-line b{display:block;height:100%}.ld-line b{background:#eceae4;transform:scaleX(0);transform-origin:0 0;transition:transform .5s cubic-bezier(.2,.7,.3,1)}
.ld-bad h2{font-size:2rem;font-weight:600;margin-bottom:.6rem}.ld-bad p{color:var(--lab);font-size:1.45rem}.ld-bad code{display:block;margin-top:1rem;color:var(--foe);font:500 1.3rem/1.5 ui-monospace,Consolas,monospace;user-select:text;-webkit-user-select:text}
`;
