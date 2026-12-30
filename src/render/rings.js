// Rings on the ground under selected men and around vehicles. A wall, a tree or a vehicle in front of them hides them, so they lie in the picture and not on top of it.
//   const r = new Rings(gfx);   after gfx.render(): r.begin(); r.add(x, y, h, radius in m, '#5aa9f7', width in px, gap at the far side in radians, alpha) ...; r.draw(cam)          filled by overlay.js rings(r), called by ghosts.js after()
// Every ring is a square on the ground; the distance to the circle is measured in pixels, which keeps the line equally sharp at every zoom. What stands in front is found with the depth of the finished picture; grass, snow heaps and the man himself (up to .7 m) do not count.
import * as THREE from 'three';
const MAX = 640, rgb = new Map(), hex = c => { let v = rgb.get(c); if (v) return v; if (c[0] === '#') { const n = parseInt(c.slice(1), 16); v = [n >> 16, n >> 8 & 255, n & 255]; } else v = (c.match(/[\d.]+/g) || [255, 255, 255]).map(Number); v = v.slice(0, 3).map(q => q / 255); rgb.set(c, v); return v; };
export class Rings {
  constructor(gfx) {
    this.g = gfx; this.n = 0; const G = this.geo = new THREE.InstancedBufferGeometry(), at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); G.setAttribute(n, a); return a; };
    G.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); G.setIndex([0, 2, 1, 0, 3, 2]); this.a = at('iA', 4); this.b = at('iB', 4); this.c = at('iC', 2);
    this.m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { tD: { value: null }, uRes: { value: new THREE.Vector2() }, uK: { value: 10 }, uPr: { value: 1 }, uSpan: { value: 2599 }, uUp: { value: new THREE.Vector2(0, -1) } },
      vertexShader: 'in vec4 iA; in vec4 iB; in vec2 iC; uniform float uK; out vec2 vP; flat out vec4 vB; flat out vec3 vC; void main(){ vP = position.xz * (iA.w + (iC.x + 4.0) * 1.8 / uK); vB = iB; vC = vec3(iA.w, iC); gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + vP.x, iA.z, iA.y + vP.y, 1.0); }',
      fragmentShader: `uniform highp sampler2D tD; uniform vec2 uRes, uUp; uniform float uSpan, uPr; in vec2 vP; flat in vec4 vB; flat in vec3 vC; out vec4 o;
        void main(){ float l = length(vP), d = l - vC.x, q = abs(d) / max(1e-6, length(vec2(dFdx(d), dFdy(d)))), h = vC.y * 0.5, line = clamp(h + 0.5 - q, 0.0, 1.0), rim = clamp(h + 0.75 * uPr + 0.5 - q, 0.0, 1.0) * 0.34 * (1.0 - line), a = line + rim; if (a < 0.004) discard;
          if (vC.z > 0.0) a *= 1.0 - smoothstep(cos(vC.z) - 0.03, cos(vC.z) + 0.03, dot(vP / max(l, 1e-4), uUp)); float e = (gl_FragCoord.z - texture(tD, gl_FragCoord.xy / uRes).r) * uSpan; a *= 1.0 - smoothstep(0.7, 0.95, e); if (a < 0.004) discard; o = vec4(mix(vec3(0.04, 0.03, 0.02), vB.rgb, line / (line + rim)), a * vB.a); }` });
    this.mesh = new THREE.Mesh(G, this.m); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  add(x, y, h, r, col, w, gap = 0, alpha = 1) { if (this.n >= MAX || alpha <= .004) return; const i = this.n++, c = hex(col); this.a.array.set([x, y, h + .03, r], i * 4); this.b.array.set([c[0], c[1], c[2], alpha], i * 4); this.c.array.set([w, gap], i * 2); }
  draw(cam) {
    if (!this.n) return; const g = this.g, r = g.renderer, u = this.m.uniforms, up = cam.heading(0, -1); for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } this.geo.instanceCount = this.n; u.tD.value = g.post.dt; r.getDrawingBufferSize(u.uRes.value); u.uPr.value = g.pixelRatio; u.uK.value = cam.k * g.pixelRatio; u.uSpan.value = g.camera.far - g.camera.near; u.uUp.value.set(Math.cos(up), Math.sin(up)); r.setRenderTarget(null); r.render(this.scene, g.camera);
  }
  dispose() { this.geo.dispose(); this.m.dispose(); }
}
