// Everything the graphics card needs is made ready behind the loading screen: all shaders are handed over at once, so that the driver can build several at the same time, and all pictures are sent to its memory.
// Without this the first burst, the first tank and the first look into the distance would each stop the battle for a moment.
//   const n = await warm(game, k => ...);      after the layers and ghosts.js were made, before the first picture; k = 0..1; n = number of shaders
import * as THREE from 'three';

const isM = m => !!m?.isMaterial, LONG = 45000;

export async function warm(game, told = null) {
  const g = game.gfx, V = game.view, G = game.ghosts, r = g?.renderer; if (!r?.compile || !V) return 0; const was = r.getRenderTarget(), P = g.post, cam = g.activeCamera, done = new Set(), all = [];
  const build = (o, camera = cam) => { try { for (const m of r.compile(o, camera)) { done.add(m); all.push(m); } } catch (e) { console.warn('shader', e.message); } };
  r.setRenderTarget(P.main);
  // 1. what stands in the scenes, whether it is shown now or not. The ground with a shell hole in it is not there before the first shell: a small piece of it far below stands in
  const hole = n => V.trench?.holesMesh?.({ P: [0, -90, 0, 1, -90, 0, 0, -90, 1], Nn: [0, 1, 0, 0, 1, 0, 0, 1, 0], D: [0, 0, 0], I: [0, 1, 2], n }, 'warm'); hole(3);
  for (const c of [G?.nose, G?.scope]) if (c && !c.sky) c.build?.(); const S = [g.scene, g.fxScene, g.uiScene, V.fx?.ss, G?.war?.scene, G?.rings?.scene].filter(Boolean); for (const s of S) build(s);
  // 2. the same things as the sun sees them
  const kept = []; g.scene.traverse(o => { const m = o.material; if (m?.depth) { kept.push(o, m); o.material = m.depth; } }); if (kept.length) build(g.scene, g.sunCam); for (let i = 0; i < kept.length; i += 2) kept[i].material = kept[i + 1]; hole(0);
  // 3. own men behind walls
  const men = V.soldiers?.batches; if (men && G?.contour) for (const b of men.values()) { const m = b.mesh.material; b.mesh.material = G.contour.mask(m); build(b.mesh); b.mesh.material = m; }
  // 4. passes over the whole picture and the pale building at the pointer
  if (g.q.ao && P.mAO.defines?.AO_N !== g.q.ao) { P.mAO.defines = { AO_N: g.q.ao }; P.mAO.needsUpdate = true; } if (!g.q.ao) for (const m of [P.mAO, P.mAOBlur, P.mAOApply]) done.add(m); /* switched off: never drawn, and without a number of samples it is no shader at all */ G?.tint?.(); const loose = new Set(), look = o => { for (const v of Object.values(o || {})) for (const m of Array.isArray(v) ? v : [v]) if (isM(m) && !done.has(m)) loose.add(m); };
  for (const o of [P, G, G?.war, G?.contour, G?.nose, G?.scope, G?.rings, V.sand, V.weather]) look(o); if (loose.size) { const box = new THREE.Scene(), own = new Set(Object.values(P)), quad = G?.pass?.mesh.geometry || P.quad.geometry; /* three.js builds another shader for another set of attributes */ for (const m of loose) box.add(new THREE.Mesh(own.has(m) ? P.quad.geometry : quad, m)); build(box); }
  // 5. pictures
  const seen = new Set(); let t0 = performance.now(); for (const m of all) for (const u of Object.values(m.uniforms || {})) { const t = u?.value; if (!t?.isTexture || t.isRenderTargetTexture || seen.has(t) || !t.image) continue; seen.add(t); try { r.initTexture(t); } catch { } if (performance.now() - t0 > 60) { await new Promise(ok => setTimeout(ok)); t0 = performance.now(); } }
  r.setRenderTarget(was); const L = r.info.programs; for (const from = performance.now(); performance.now() - from < LONG;) { const n = L.filter(p => p.isReady()).length; told?.(n / L.length); if (n === L.length) break; await new Promise(ok => setTimeout(ok, 30)); } return L.length;
}
