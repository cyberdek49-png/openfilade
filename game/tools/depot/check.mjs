// Runs on GitHub in the branch "files" (check.yml): asks jsDelivr for every file of this commit and compares it with the file here. The first request also brings a file onto its servers, so the first players need not wait for it.
//   node check.mjs <owner/repository> <commit>      writes CHECK.md, ends with 1 when a file is missing or different
import { createHash } from 'node:crypto'; import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [repo, commit] = process.argv.slice(2), at = `https://cdn.jsdelivr.net/gh/${repo}@${commit}/`, L = [], go = d => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = d + '/' + e.name; if (e.isDirectory()) go(p); else L.push(p); } }, sha = b => createHash('sha256').update(b).digest('hex'), wait = ms => new Promise(r => setTimeout(r, ms)); go('assets');
async function pass(L) {
  const wrong = [], ms = []; let sum = 0, i = 0; const T0 = performance.now();
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < L.length) { const p = L[i++], t = performance.now(); let why = ''; try { const r = await fetch(at + p, { signal: AbortSignal.timeout(60e3) }), b = Buffer.from(await r.arrayBuffer()), type = r.headers.get('content-type') || '', open = r.headers.get('access-control-allow-origin'); sum += b.length; ms.push([Math.round(performance.now() - t), p]); if (r.status !== 200) why = `${r.status} ${String(b).slice(0, 160)}`; else if (sha(b) !== sha(readFileSync(p))) why = 'other content'; else if (!/^(image|audio)\//.test(type)) why = 'sent as ' + type; else if (open !== '*') why = 'not for other pages: ' + open; } catch (e) { why = String(e.cause?.code || e.message); } if (why) wrong.push([p, why]); } }));
  ms.sort((a, b) => a[0] - b[0]); return { wrong, line: `${L.length} files, ${(sum / 1e6).toFixed(1)} MB in ${((performance.now() - T0) / 1000).toFixed(1)} s, six at once. Half of them took less than ${ms[ms.length >> 1]?.[0]} ms, the slowest ${ms.at(-1)?.[0]} ms.` };
}
const one = await pass(L); let last = one; for (let k = 0; k < 2 && last.wrong.length; k++) { await wait(20e3); const again = await pass(last.wrong.map(w => w[0])); last = again; } const two = last.wrong.length ? null : await pass(L), bad = last.wrong;
writeFileSync('CHECK.md', `# Do these files arrive through jsDelivr?

${bad.length ? `**No.** ${bad.length} of ${L.length} files are missing or different.` : `**Yes.** All ${L.length} files arrive exactly as they lie here.`}

Checked ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, commit \`${commit}\`.

- First round: ${one.line}${one.wrong.length ? ` ${one.wrong.length} had to be asked for again.` : ''}
${two ? `- Second round: ${two.line}\n` : ''}${bad.length ? '\n```\n' + bad.slice(0, 40).map(b => b.join(': ')).join('\n') + '\n```\n' : ''}`); console.log(readFileSync('CHECK.md', 'utf8')); process.exit(bad.length ? 1 : 0);
