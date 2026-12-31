// Look of everything outside the battle. Colours, type and buttons come from style.js; here are only layout and the parts the HUD does not have (rows, menu list, pages, dialogs).
import { FAMILY, assetUrl } from './style.js';
export const BASE_CSS = () => `
@font-face{font-family:"Filade Block";src:url("${assetUrl('ui/filade-block.woff2')}") format("woff2");font-display:block}
.ofs{position:absolute;inset:0;overflow:hidden;z-index:50;--act:var(--amber,#e2b872);--rad:var(--r,.5rem);--hair:1px solid var(--line2);--sans:${FAMILY};--block:"Filade Block",${FAMILY};--fmin:min(12px,calc(4px + 1.1112vh));/* the smallest letters: 12 px from a window of 720 lines on, see legible() */--dim:#96989d;color:var(--txt);font-size:1.4rem;line-height:1.42;cursor:default}
.ofs[hidden],.ofs [hidden]{display:none!important}.ofs.over{background:none}/* a whole page over a running battle: dark ground, the battle stays as a faint picture; its display is away (COVER_CSS in shell.js) */.ofs.over .pg{background:linear-gradient(90deg,rgba(9,9,10,.95),rgba(9,9,10,.93) 40%,rgba(9,9,10,.86))}
.ofs h1,.ofs h2,.ofs h3,.ofs p{margin:0;font-weight:inherit}.ofs p,.ofs small,.ofs li{text-wrap:pretty}
.ofs button{cursor:pointer}.ofs button:disabled{cursor:default}
.ofs :focus{outline:none}.ofs button:focus-visible,.ofs [tabindex]:focus-visible{outline:none}
.ofs-scr{position:absolute;inset:0}.ofs kbd{font-family:inherit;letter-spacing:.02em}
.ico{display:inline-flex}.ico svg{width:1.8rem;height:1.8rem}
/* --- pages */
.pg{position:absolute;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr) auto;padding:3.4rem 5.4vw 2.6rem}
.pg.in>*{animation:pgin .2s ease-out both}.pg.out>*{animation:pgout .2s ease-out both}
@keyframes pgin{from{opacity:0;transform:translateX(1.4rem)}}@keyframes pgout{from{opacity:0;transform:translateX(-1.4rem)}}
.pg-path{display:flex;gap:.7rem;font-size:1.15rem;font-weight:500;letter-spacing:.09em;text-transform:uppercase;color:var(--dim)}.pg-path i{font-style:normal;opacity:.8}.pg-path span:last-of-type{color:var(--lab)}.pg-live{position:relative;margin-left:1.4rem;padding-left:1.4rem;font-weight:600;color:var(--txt);font-variant-numeric:tabular-nums}.pg-live::before{content:"";position:absolute;left:0;top:.42em;width:.7rem;height:.7rem;border-radius:50%;background:var(--ok)}
.pg-head h1{font:400 3.3rem/1 var(--block);letter-spacing:.035em;margin:1.1rem 0 .8rem;color:#ebe8e0}
.pg-sub{font-size:1.5rem;color:var(--lab);max-width:78rem}
.pg-body{min-height:0;padding:2rem 0 1.4rem;position:relative}
.pg-foot{display:flex;align-items:center;gap:2.4rem;min-height:4.4rem;border-top:1px solid var(--line);padding-top:1.6rem}
.pg-btn{display:flex;gap:1rem;align-items:center;flex:none}.pg-btn .of-btn{min-height:3.8rem;padding:0 1.9rem!important;font-size:1.35rem!important}
.hlp{flex:1;min-width:0;font-size:1.35rem;color:var(--lab);line-height:1.35}
.pg-keys{display:flex;gap:1.6rem;flex:none;font-size:1.15rem;color:#a3a5aa}.kh{display:inline-flex;gap:.6rem;align-items:center}
/* --- buttons on top of style.js */
.ofs .of-btn{font-size:1.2rem!important}.ofs .of-key,.ofs .of-cap,.ofs .of-tiny{font-size:1.15rem}.ofs .of-row,.ofs .of-body{font-size:1.3rem}
.ofs .of-btn{border-radius:var(--rad)}.ofs .of-btn.cur{color:#fff;background:rgba(255,255,255,.12)!important}.ofs .of-btn.go.cur{background:#f3cd8b!important;color:#000}
.ofs .of-btn.plain{background:none!important;color:var(--lab);box-shadow:none;border-color:transparent}.ofs .of-btn.plain.cur{color:#fff;background:rgba(255,255,255,.07)!important}
.ofs .of-btn.f:disabled,.ofs .of-btn.f:disabled.cur{color:var(--off);background:rgba(14,13,11,.36)!important;border-color:var(--line)!important;cursor:default}/* what cannot be pressed does not light up either */.ofs .of-btn.bad{color:var(--foe)}.ofs .of-btn.bad.cur{background:var(--foe)!important;color:#160806}
/* --- option rows */
.mrow{position:relative;display:flex;align-items:center;width:100%;min-height:2.9rem;padding:.2rem 1rem!important;font-size:1.35rem;color:var(--lab)!important;text-align:left;border-radius:.3rem;transition:background .1s,color .1s}
.mrow .k{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mrow .v{color:var(--txt);font-weight:600;text-align:right;white-space:nowrap}.mrow .ar+.v{min-width:var(--vw,13.4rem);text-align:center}
.mrow .ar{align-self:stretch;display:flex;align-items:center;justify-content:center;width:2.2rem;font-size:1.7rem;color:#938f85;font-weight:600;transition:color .1s;flex:none}.mrow .ar:hover{color:var(--act)!important}
.mrow.cur{background:rgba(255,255,255,.075);color:#fff!important}.mrow.cur .v{color:#fff}.mrow.cur .ar{color:#c9c4b8}.mrow:disabled{color:var(--off)!important}.mrow:disabled .v{color:var(--dim)}
.mrow::before{content:"";position:absolute;left:0;top:.45rem;bottom:.45rem;width:.2rem;border-radius:.1rem;background:var(--act);opacity:0;transition:opacity .1s}.mrow.cur::before{opacity:1}
.mslide{cursor:pointer}.mslide .k{flex:1}.mslide .mbar{margin:0 1.4rem 0 1rem}.mbar{position:relative;flex:0 1 26rem;min-width:7rem;height:1.8rem;display:block;touch-action:none}.mbar::before,.mbar>b{content:"";position:absolute;left:0;top:50%;height:.3rem;margin-top:-.15rem;border-radius:.15rem}.mbar::before{right:0;background:rgba(255,255,255,.14)}.mbar>b{background:#cfcabd}.mslide.cur .mbar>b{background:var(--act)}.mbar>b::after{content:"";position:absolute;right:-.5rem;top:-.4rem;width:1.1rem;height:1.1rem;border-radius:50%;background:inherit}
.grp{display:flex;align-items:center;gap:1rem;margin:1.5rem 0 .5rem;padding-left:1rem;font-size:1.15rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--act)}.grp::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line2),transparent)}.grp:first-child{margin-top:0}
/* --- boxes and tabs */
.bx{background:var(--pan2);border:1px solid var(--line);border-radius:.8rem;padding:1.6rem 1.4rem;min-width:0}
.bx-h{display:flex;align-items:baseline;gap:1rem;padding:0 1rem .9rem;font-size:1.25rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--txt)}.bx-h small{font-size:1.2rem;font-weight:500;letter-spacing:.01em;text-transform:none;color:var(--dim)}
.mtabs{display:flex;gap:.6rem;flex-wrap:wrap}.mtab{position:relative;min-height:3.4rem;padding:0 1.6rem!important;border-radius:var(--rad);border:1px solid var(--line)!important;background:var(--pan)!important;font-size:1.25rem!important;font-weight:600!important;letter-spacing:.08em!important;text-transform:uppercase;color:var(--lab)!important;transition:color .1s,border-color .1s}
.mtab.cur{color:#fff!important;border-color:var(--line2)!important}.mtab.on{color:#fff!important;border-color:rgba(255,255,255,.62)!important}.mtab.on::after{content:"";position:absolute;left:1.1rem;right:1.1rem;bottom:0;height:.2rem;background:#fff}
/* a list that goes on below: its end fades, and a small round arrow stands on it */[data-more]{-webkit-mask-image:linear-gradient(#000 calc(100% - 5rem),rgba(0,0,0,.06)),radial-gradient(circle at 50% calc(100% - 1.5rem),#000 1.28rem,transparent 1.36rem);mask-image:linear-gradient(#000 calc(100% - 5rem),rgba(0,0,0,.06)),radial-gradient(circle at 50% calc(100% - 1.5rem),#000 1.28rem,transparent 1.36rem)}[data-more]::after{content:"↓";position:sticky;bottom:calc(.3rem - var(--pb,0px));z-index:3;box-sizing:border-box;display:block;flex:none;grid-column:1/-1;align-self:center;justify-self:center;width:2.4rem;height:2.4rem;margin:-2.4rem auto 0;border:1px solid var(--line);border-radius:50%;background:#1d1d1f;color:var(--act);font-size:1.3rem;font-weight:600;line-height:2.2rem;letter-spacing:0;text-align:center;pointer-events:none}.rp-tl[data-more]::after,.rp-sc[data-more]::after,.rp-roll[data-more]::after{background:#efe7d6;border-color:rgba(60,48,30,.4);color:#2b2620}.scr,.rp-tl,.rp-sc,.rp-roll{scroll-padding:4.6rem 0}.scr{overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.26) transparent;overscroll-behavior:contain}
/* --- small windows, messages */
.ofs-top:empty{display:none}.dlg-wrap{position:absolute;inset:0;z-index:5;display:grid;place-items:center;background:rgba(5,5,6,.66);animation:fade .14s}
.dlg{min-width:42rem;max-width:62rem;max-height:92%;padding:2.6rem 2.8rem 2.2rem;background:#121213;border:var(--hair);border-radius:.8rem;box-shadow:0 2rem 6rem rgba(0,0,0,.6);animation:dlgin .16s ease-out}@keyframes dlgin{from{opacity:0;transform:translateY(1rem)}}@keyframes fade{from{opacity:0}}
.dlg h2{font-size:1.9rem;font-weight:600;margin-bottom:.8rem}.dlg p{color:var(--lab);font-size:1.45rem;margin-bottom:.4rem}.dlg input{width:100%;margin-top:1.2rem;font-size:1.6rem;padding:1rem 1.2rem;border-radius:var(--rad)}.dlg-i{position:relative}.dlg-i:has(.dlg-n) input{padding-right:7.4rem}.dlg-n{position:absolute;right:1.2rem;bottom:1.15rem;font-size:1.2rem;font-variant-numeric:tabular-nums;color:var(--dim);pointer-events:none}.dlg-n.full{color:var(--act)}.dlg-b{display:flex;gap:1rem;margin-top:2.2rem}.dlg-b .of-btn{min-height:3.6rem;padding:0 2rem!important;font-size:1.3rem!important}
.ofs-toast{position:absolute;left:50%;bottom:9.4rem;transform:translateX(-50%);display:flex;flex-direction:column;gap:.6rem;align-items:center;z-index:9;pointer-events:none}.tst{padding:1rem 1.8rem;background:rgba(18,18,19,.95);border:var(--hair);border-radius:var(--rad);font-size:1.4rem;font-weight:500;animation:pgin .16s;transition:opacity .4s}.tst.go{opacity:0}.tst.no{color:var(--act)}.tst.ok{color:var(--ok)}
.emb{display:inline-flex;color:var(--txt)}.emb svg{width:2.8rem;height:2.8rem}
/* --- paper map */
/* always a square, whatever its column measures and before the first picture lies on it: the sheet hangs in the box and never sets its size */.pmap{position:relative;display:block!important;flex:none;min-width:0;padding:0!important;aspect-ratio:1/1}.pmap canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;filter:drop-shadow(0 .6rem 1.4rem rgba(0,0,0,.55));transition:filter .2s}.pmap.wait canvas{filter:drop-shadow(0 .6rem 1.4rem rgba(0,0,0,.55)) brightness(.76) saturate(.85)}
.pmap-note{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:.7rem 1.4rem;background:rgba(14,14,15,.9);border:var(--hair);border-radius:var(--rad);font-size:1.25rem;font-weight:600;letter-spacing:.1em;text-transform:uppercase;opacity:0;pointer-events:none;transition:opacity .15s;white-space:nowrap}.pmap-note.on{opacity:1}

`;
