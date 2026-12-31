// The people of the online world with the real page of the game and real lines: three browsers that know nothing of each other enter the war over notice boards of our own. One founds an alliance, one asks to be let in and is, one is of another army and is told so. Then they talk in the hall, the roll knows them, somebody is made an officer, somebody leaves, and a name goes from one browser into another as a file. All by mouse and keyboard.
//   node tools/test/allies_free.test.mjs        OUT=folder saves pictures
import { war } from '../lib/warpeople.mjs';
const { T, ok, must, page, come, end, sleep, boards } = await war(), ally = P => P.v('V => V.me?.ally?.name || ""');
let why; try {
  const A = await come('Ada', 0);
  await A.tab('alliances'); must(await A.until(() => __app.sh.stack.at(-1).name === 'allies', 10e3), 'the page of the alliances is open'); await A.pic('1_none');
  await A.type('.al-new .al-n input', 'Mole Union'); ok(await A.js(() => document.querySelector('.al-new .al-t').value) === 'MUN', 'letters are proposed'); await A.type('.al-new .al-t', 'mole'); await A.pic('2_found'); await A.press('.al-new .on-go', 'found it');
  must(await A.until(() => __app.net.witness.V.me?.ally?.tag === 'MOLE', 30e3, 'he is in it'), 'the alliance stands and its founder is in it'); await sleep(600); await A.pic('3_charter'); ok(await A.v('V => V.W.alliance(V.me.ally.id, V.now()).role') === 'head', 'he is its head');
  await A.press('.al-d .al-o', 'the door: on request', 'on request'); ok(await A.until(() => { const V = __app.net.witness.V; return V.W.alliance(V.me.ally.id, V.now())?.door === 'ask'; }, 20e3), 'the door is open on request only');

  const B = await come('Bodo', 0); await B.tab('alliances'); must(await B.reads('Mole Union'), 'a stranger sees the alliance on his page'); await B.press('.al-l .hl-p', 'the alliance', 'Mole Union'); await B.press('.al-s .sd-b .f', 'ask to be let in', 'ask'); await B.type('.ofs-top input', 'three of us dig every evening'); await B.pic('4_ask'); await B.press('.ofs-top .dlg-b .go', 'send it');
  ok(await B.until(() => { const V = __app.net.witness.V; return V.W.alliances('')[0] && V.W.alliance(V.W.alliances('')[0].id, V.now())?.role === 'asked'; }, 20e3), 'his letter is on its way'); must(await A.until(() => __app.net.witness.V.letters.some(l => l.k === 'apply' && /dig every evening/.test(l.text)), 45e3, 'the letter'), 'the head reads his letter'); await sleep(500); await A.pic('5_letter'); await A.press('.al-q .f', 'yes', 'take in'); must(await B.until(() => __app.net.witness.V.me?.ally?.tag === 'MOLE', 60e3, 'he is in it'), 'taken in: his own page has written it into his book by itself'); await sleep(600); await B.pic('6_in'); ok(await A.until(() => { const V = __app.net.witness.V; return V.W.alliance(V.me.ally.id, V.now())?.members.length === 2; }, 45e3), 'the head counts two');

  // somebody of another army
  const C = await come('Cyra', 1); await C.tab('alliances'); ok(await C.reads('Mole Union'), 'somebody of another army sees it too'); await C.press('.al-l .hl-p', 'the alliance', 'Mole Union'); ok(await C.reads('another uniform', 8e3), 'and is told that it fights for another army'); await C.pic('7_other_army');

  // the hall
  await A.tab('hall'); await B.tab('hall'); await sleep(1500); await A.type('.tk input', 'who digs with me tonight'); await A.page.keyboard.press('Enter'); ok(await B.reads('who digs with me tonight', 30e3), 'what is said in the hall is read by the other'); ok(await B.js(() => [...document.querySelectorAll('.tk-p')].some(e => /digs with me/.test(e.innerText) && /MOLE/.test(e.innerText))), 'with the letters of the alliance before the name'); await B.pic('8_hall');

  // the hall of their own: what is said there is sealed, and nobody else has a door to it
  if (await A.v('V => !!V.talk')) {
    const box = '.hl-m .tk:not([hidden]) input'; await A.press('.hl-v .f', 'the hall of the alliance', 'only us'); must(await A.until(() => __app.net.witness.V.talk?.can, 30e3, 'the list'), 'the hall of the alliance is open for its head'); await B.tab('alliances'); await A.type(box, 'bridge at nine, bring shovels'); await A.page.keyboard.press('Enter'); ok(await A.reads('bring shovels', 6e3), 'he reads his own line at once');
    ok(await B.until(() => { const e = document.querySelector('.on-tabs [data-id=hall] .on-n'); return e && !e.hidden && e.textContent === '1'; }, 45e3), 'the other one sees on another page that one line is new'); await B.pic('8_bell'); await B.tab('hall'); await B.press('.hl-v .f', 'the hall of the alliance', 'only us'); ok(await B.reads('bring shovels', 20e3), 'and reads it'); await B.pic('8_us');
    await B.type(box, 'two shovels and a spade are here'); await B.page.keyboard.press('Enter'); ok(await A.reads('two shovels and a spade', 45e3), 'the answer comes back'); await A.pic('8_us_answer'); await B.tab('alliances'); await sleep(800); ok(await B.js(() => document.querySelector('.on-tabs [data-id=hall] .on-n').hidden), 'nothing is new for him any more');
    await C.tab('hall'); await sleep(600); ok(await C.js(() => { const e = document.querySelector('.hl-v'), V = __app.net.witness.V; return (!e || e.hidden) && !V.talk; }), 'a stranger has no such door'); const all = boards.flatMap(r => r.core.seen.map(m => m.text)); ok(all.some(x => x.includes('who digs with me tonight')) && !all.some(x => x.includes('shovels')), 'the boards have read every word of the public hall and not one of this');
    await A.press('.hl-v .f', 'the hall of everybody', 'everybody');
  }

  // an officer, and a new motto
  await A.tab('alliances'); await A.press('.al-f', 'his man', 'Bodo'); await A.press('.ofs-top .f', 'make him an officer', 'officer'); ok(await B.until(() => { const V = __app.net.witness.V; return V.W.alliance(V.me.ally.id, V.now())?.role === 'officer'; }, 45e3), 'made an officer, his own page knows it'); await sleep(1200); await A.js(() => { while (__app.sh.dialogs.length) __app.sh.dialogs.at(-1).close(null); });
  // the book
  await B.press('.on-me', 'his own page'); await sleep(900); ok(await B.until(() => __app.sh.stack.at(-1).name === 'me' && /Mole Union/.test(document.body.innerText), 10e3), 'his book names the alliance'); await B.press('.bk-go .f', 'change the entry'); await B.type('.ofs-top input[maxlength="60"]', 'First the spade, then the gun'); await B.press('.ofs-top .dlg-b .go', 'write it down'); ok(await B.v('V => V.me.motto') === 'First the spade, then the gun' && await ally(B) === 'Mole Union', 'a new motto, and the alliance is still there'); await B.pic('9_book'); ok(await A.until(k => __app.net.witness.V.W.person(k, Date.now() / 1000)?.motto === 'First the spade, then the gun', 45e3, 'the motto', await B.v('V => V.keys.me')), 'the other page reads the new motto');

  // the key as a file, opened in another browser
  const key = await B.v('V => V.keys.me'), wait = B.page.waitForEvent('download', { timeout: 30e3 }); await B.press('.bk-s .f', 'save the key', 'save as a file'); for (let i = 0; i < 40 && !await B.js(() => __app.sh.dialogs.length); i++) await sleep(100); if (await B.js(() => __app.sh.dialogs.length)) await B.press('.ofs-top .dlg-b .go, .ofs-top .go', 'without a password'); const file = await (await wait).path(); must(!!file, 'the key lies on the disk as a file');
  const D = await page('D'); await D.click('enter the war'); const { readFileSync } = await import('node:fs'), r = await D.js(async s => { const V = __app.net.witness.V, r = await V.loadMe(s, ''); return { ok: r.ok, why: r.why, me: V.keys.me, name: V.me?.name }; }, readFileSync(file, 'utf8')); ok(r.ok && r.me === key && r.name === 'Bodo', `another browser is Bodo now (${JSON.stringify(r).slice(0, 120)})`); await D.page.close(); T.P.pop();

  // and out again
  await B.press('.on-back', 'back'); await B.tab('alliances'); await B.press('.al-b .f', 'leave'); await B.press('.ofs-top .f', 'yes, leave', 'leave'); ok(await B.until(() => !__app.net.witness.V.me?.ally, 20e3), 'he has left'); ok(await A.until(() => { const V = __app.net.witness.V; return V.W.alliance(V.me.ally.id, V.now())?.members.length === 1; }, 45e3), 'the head counts one again');

  // the head asks him back: one press on his name, a letter, one press by him
  await A.press('.al-s .f, .al-b .f', 'invite somebody', 'invite somebody'); must(await A.reads('belong to no alliance', 10e3), 'who is here and belongs to nobody'); await A.press('.ofs-top .hl-p', 'the man who has left', 'Bodo'); ok(await B.reads('has a place for you', 60e3), 'his page tells him that there is a place for him'); await sleep(500); await B.pic('9_invited'); await B.press('.al-s .f', 'go in', 'go in'); ok(await B.until(() => __app.net.witness.V.me?.ally?.tag === 'MOLE', 30e3), 'he is in it again'); ok(await A.until(() => { const V = __app.net.witness.V; return V.W.alliance(V.me.ally.id, V.now())?.members.length === 2; }, 45e3), 'and the head counts two');
} catch (e) { why = e || 'broken'; }
await end(why);
