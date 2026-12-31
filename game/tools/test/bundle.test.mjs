// The program is put together without a single warning. What esbuild warns about is a fault more often than not: two functions of a class with one name, of which the second silently takes the place of the first, a comparison that is never true, a name that nobody exports.
import { build } from 'esbuild'; import { readFileSync } from 'node:fs'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { ok, done } from './modebench.mjs';
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), IN = [...readFileSync(join(ROOT, 'tools/build.mjs'), 'utf8').matchAll(/entryPoints: \[join\(ROOT, '([^']+)'\)\]/g)].map(m => m[1]);
ok(IN.length >= 4, `the build has ${IN.length} beginnings: ${IN.join(', ')}`);
for (const f of IN) { const { warnings: W } = await build({ entryPoints: [join(ROOT, f)], bundle: true, write: false, format: 'esm', target: 'es2022', define: { __VERSION__: '"test"', __BUILD__: '"test"' }, loader: { '.glsl': 'text' }, logLevel: 'silent' }); ok(!W.length, `${f}: ${W.length ? W.map(w => `${w.location?.file}:${w.location?.line} ${w.text}`).join(' | ') : 'no warning'}`); }
done();
