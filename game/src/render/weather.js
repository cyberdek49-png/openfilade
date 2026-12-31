// What falls or drifts in the air. Winter: snow in two sorts, many small sharp flakes and a few big soft ones close to the camera. Autumn: single leaves. Desert: fine dust in the light. Lies over the picture but moves with the ground when the view is pushed.
//   const W = new Weather(gfx, theme); W.amount = 0..1.5; every frame: W.update(dt)
import * as THREE from 'three';
const KIND = {
  winter: { n: 900, v: [.16, .34], big: .035, s: [1.5, 3.1], soft: [9, 21], col: [1.05, 1.06, 1.1], a: .85, sway: .02, roll: 0 },
  autumn: { n: 20, v: [.035, .075], big: 0, s: [4.2, 7.4], soft: [8, 16], col: [1, 1, 1], a: 1, sway: .05, roll: 1 }, // colour comes from LEAF
  summer: { n: 46, v: [-.012, .012], big: 0, s: [1.1, 1.8], soft: [8, 16], col: [1.3, 1.2, .9], a: .4, sway: .03, roll: 0 },
  desert: { n: 170, v: [-.01, .02], big: .05, s: [1, 1.7], soft: [16, 40], col: [1.05, .82, .55], a: .3, sway: .03, roll: 0 },
};
const VERT = /* glsl */`
in vec4 aR; in float aK; uniform vec4 uV; uniform vec2 uOff, uSway; uniform float uT, uH, uBig, uAmt, uRoll; uniform vec4 uS; out vec2 vP; flat out vec2 vK; flat out vec3 vL;
void main(){ float big = step(aR.z, uBig), z = mix(0.55 + 0.45 * aR.w, 1.5 + aR.w, big), sp = mix(uV.x, uV.y, aR.w) * mix(1.0, 1.9, big), t = uT + aR.x * 40.0;
  vec2 p = aR.xy + vec2(uV.z * (0.6 + 0.8 * aR.w) * mix(1.0, 1.8, big) * uT + sin(t * (0.5 + aR.w) + aR.y * 20.0) * uV.w, -sp * uT) - uOff * z; p = fract(p) * 1.12 - 0.06;
  float size = mix(mix(uS.x, uS.y, aR.w), mix(uS.z, uS.w, fract(aR.w * 7.3)), big) * uH / 1080.0; vec2 q = position.xy; vK = vec2(big, step(aK, uAmt));
  vL = vec3(0.0); if (uRoll > 0.5) { float a = t * (0.35 + aR.w * 0.7) + aR.y * 6.3 + sin(t * 1.3) * 0.9, b = t * (1.5 + aR.w * 1.8) + aR.x * 9.0, k = cos(b); q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (q * vec2(1.0, (k < 0.0 ? -1.0 : 1.0) * max(abs(k), 0.17))); vL = vec3(0.5 + 0.5 * k * cos(a + 0.9), fract(aR.w * 17.3 + aR.z * 5.1), k); } // a leaf turns in the picture and tips over its long axis
  vP = position.xy; vec2 px = vec2(uSway.x, 1.0) / uH; gl_Position = vec4((p * 2.0 - 1.0) + q * size * 2.0 * px, 0.0, 1.0); if (vK.y < 0.5) gl_Position = vec4(3.0); }`;
const LEAF = /* glsl */`
vec4 leaf(vec2 p, vec3 L){ // blade with a pointed tip and a toothed edge, stalk, lighter middle rib, one half in the light; u runs from the stalk (-1) to the tip (1)
  float u = (p.x + 0.12) / 0.88, v = p.y, w = 0.70 * pow(max(0.0, 1.0 - u * u), 0.78) * (1.0 - 0.24 * u) * (1.0 + 0.09 * sin(u * 21.0)), e = abs(v) - w, aa = max(fwidth(v), 0.02), blade = (1.0 - smoothstep(-aa, aa * 0.5, e)) * step(abs(u), 1.0), stalk = (1.0 - smoothstep(0.035, 0.035 + aa, abs(v))) * step(p.x, -0.75), rib = 1.0 - smoothstep(0.03, 0.03 + aa, abs(v));
  vec3 c = L.y < 0.40 ? mix(vec3(0.86, 0.55, 0.10), vec3(0.78, 0.38, 0.06), L.y * 2.5) : L.y < 0.75 ? mix(vec3(0.62, 0.24, 0.05), vec3(0.40, 0.17, 0.07), (L.y - 0.40) * 2.8) : mix(vec3(0.60, 0.52, 0.13), vec3(0.82, 0.62, 0.16), (L.y - 0.75) * 4.0); c *= 0.86 + 0.28 * rib; c *= v * L.z > 0.0 ? 1.10 : 0.80;
  vec3 light = uSunCol * (0.07 + 0.25 * L.x) + uSkyCol * 0.32 + (L.z < 0.0 ? uSunCol * vec3(0.10, 0.075, 0.02) : vec3(0.0)); return vec4(c * light, max(blade, stalk)); }`;
const FRAG = LEAF + `in vec2 vP; flat in vec2 vK; flat in vec3 vL; uniform vec4 uC; uniform float uRoll; out vec4 o; void main(){ if (uRoll > 0.5) { o = leaf(vP, vL); if (o.a < 0.02) discard; o.a *= uC.a; return; } float r = length(vP); if (r > 1.0) discard; float a = vK.x > 0.5 ? (1.0 - smoothstep(0.1, 1.0, r)) * 0.24 : 1.0 - smoothstep(0.35, 1.0, r); o = vec4(uC.rgb * mix(uSunCol * 0.22 + uSkyCol * 0.35, uSkyCol * 0.55 + uSunCol * 0.12, vK.x), a * uC.a); }`;

export class Weather {
  constructor(gfx, theme) {
    this.g = gfx; const K = this.k = KIND[theme] || KIND.summer, n = K.n; this.amount = 1; let s = 1234567; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, G = this.geo = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); G.setIndex([0, 1, 2, 0, 2, 3]);
    G.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(r), 4)); G.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i / n), 1)); G.instanceCount = n; this.u = { uV: { value: new THREE.Vector4(K.v[0], K.v[1], .05, K.sway) }, uOff: { value: new THREE.Vector2() }, uSway: { value: new THREE.Vector2(.6, 0) }, uT: { value: 0 }, uH: { value: 1080 }, uBig: { value: K.big }, uAmt: { value: 1 }, uRoll: { value: K.roll }, uS: { value: new THREE.Vector4(K.s[0], K.s[1], K.soft[0], K.soft[1]) }, uC: { value: new THREE.Vector4(...K.col, K.a) } };
    const m = this.mesh = new THREE.Mesh(G, gfx.custom({ vertex: VERT, fragment: FRAG, uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.material.depthTest = false; m.frustumCulled = false; m.renderOrder = 50; gfx.fxScene.add(m); this.ox = this.oy = 0; this.last = null;
  }
  update(dt) {
    const g = this.g, v = g.view, u = this.u, a = v.yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), H = v.span, W = H * g.w / g.h, x = (v.x * s - v.z * c), y = -(v.x * c + v.z * s) * Math.sin(v.pitch * Math.PI / 180); if (this.last && this.last[2] === v.span && this.last[3] === v.yaw) { this.ox += (x - this.last[0]) / W; this.oy += (y - this.last[1]) / H; } this.last = [x, y, v.span, v.yaw];
    u.uOff.value.set(this.ox % 1000, this.oy % 1000); u.uSway.value.set(g.h / g.w, 0); u.uT.value += dt; u.uH.value = g.h * g.pixelRatio; const w = g.U.uWind.value; u.uV.value.z = .02 + (w.x * s - w.y * c) * .05 * (this.k.roll ? 2 : 1); const far = Math.max(0, Math.min(1, (190 - H) / 90)); u.uAmt.value = this.amount * far * (g.fpv ? .4 : 1); this.mesh.visible = u.uAmt.value > .01 && g.U.uHeat.value < .5;
  }
  dispose() { this.mesh.removeFromParent(); this.geo.dispose(); this.mesh.material.dispose(); }
}

// Sandstorm (src/sim/storm.js): the dust as a volume. In front a boiling wall of towers and lobes, light where the sun meets it and dark brown behind, then a brown veil with gusts that run with the wind, thinner in the lee of houses and cliffs. It lies over fire and smoke, but under the signs of the interface.
//   const S = new Sand(gfx, map, w.storm, { fx, foliage });  every frame S.update(dt, alpha);  post.js calls gfx.veil.draw(post) and gets the dust: rgb = light of it, a = how much is still seen through it
const PLAIN = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', DUST = /* glsl */`
uniform highp sampler2D tDepth; uniform sampler2D uNoise, tLee; uniform mat4 uInvVP; uniform vec4 uWall, uDust; uniform vec3 uViewDir, uCamPos, uSunDir, uSunCol, uSkyCol; uniform float uPersp, uTime, uBase, uLeeK; in vec2 vUv; out vec4 o; // uWall: direction, place of the front along it, number of the storm | uDust: depth, height, strength, calm
vec4 N(vec2 p){ return textureLod(uNoise, p, 0.0); }
vec4 M(vec2 p, float l){ return textureLod(uNoise, p, l); }
// noise in space, made of layers of the picture and folded: 0 = crease between two puffs, 1 = round top of a puff
float puff(vec2 p, float z, vec4 ch){ float i = floor(z), f = z - i; f = f * f * (3.0 - 2.0 * f); vec2 o = vec2(0.371, 0.173); return min(1.0, abs(2.0 * dot(mix(M(p + i * o, 4.0), M(p + (i + 1.0) * o, 4.0), f), ch) - 1.0) * 2.1); }
// the boiling wall at l across, y up, b behind the front: x = metres inside the dust, y = 0 in a fold .. 1 on a round top
vec2 field(float l, float y, float b, bool fine){
  float t = uTime, s = uWall.w * 0.137, wx = (M(vec2(l * 0.0041 + 0.2 + s, y * 0.0052 + b * 0.002), 3.0).b - 0.5) * 34.0, wy = (M(vec2(l * 0.0047 + 0.7, b * 0.0047 + 0.1 + s), 3.0).g - 0.5) * 26.0, L = l + wx, Y = y * 1.15 + wy - t * 2.4, Z = b + t * 1.3, hill = M(vec2(l * 0.0043, b * 0.0034) + 0.61 + s, 3.0).g;
  float a1 = puff(vec2(L, Y) * 0.0062, Z * 0.0248, vec4(1.0, 0.0, 0.0, 0.0)), a2 = puff(vec2((L + wx * 0.3) * 0.0151 + 0.3, (Y - t) * 0.0151), Z * 0.0604, vec4(0.0, 1.0, 0.0, 0.0)), a3 = fine ? puff(vec2(L * 0.040 + 0.1, (Y - t * 3.0) * 0.040), Z * 0.16, vec4(0.0, 0.0, 1.0, 0.0)) : 0.4;
  return vec2(min(b - y * 0.42 + max(0.0, 7.0 - y) * 1.3, (uDust.y * (0.45 + 0.75 * hill) - y) * 0.9) + (a1 - 0.42) * 21.0 + (a2 - 0.42) * 10.5 + (a3 - 0.42) * 4.2, a1 * 0.45 + a2 * 0.35 + a3 * 0.2);
}
void main(){
  float d = texture(tDepth, vUv).r; vec4 q = uInvVP * vec4(vec3(vUv, d) * 2.0 - 1.0, 1.0); vec3 p0 = q.xyz / q.w, D = uViewDir; float t1 = 0.0, t0 = 0.0, H = uDust.y, top = H * 1.32;
  if (uPersp > 0.5) { D = uCamPos - p0; t1 = length(D); D /= t1; t0 = max(0.0, t1 - 230.0); } else { if (p0.y < uBase - 90.0) p0 += D * ((uBase - p0.y) / D.y); t1 = max(0.0, (uBase + top - p0.y) / D.y); }
  float g = dot(D.xz, uWall.xy), b0 = uWall.z - dot(p0.xz, uWall.xy), lo = -40.0, hi = uDust.x + 24.0; if (abs(g) > 0.02) { float a = (b0 - lo) / g, b = (b0 - hi) / g; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); } else if (b0 < lo || b0 > hi) t1 = 0.0;
  if (t1 <= t0) { o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float ds = (t1 - t0) / float(STEPS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), T = 1.0; vec3 col = vec3(0.0), sun = vec3(dot(uSunDir.xz, vec2(-uWall.y, uWall.x)), uSunDir.y, -dot(uSunDir.xz, uWall.xy));
  vec3 air = uSkyCol * 0.42 + uSunCol * 0.15, body = vec3(0.60, 0.365, 0.170) * air, deep = vec3(0.13, 0.066, 0.026) * air, crest = vec3(0.95, 0.70, 0.42) * (uSunCol * 0.43 + uSkyCol * 0.25);
  for (int i = 0; i < STEPS; i++) {
    float t = t1 - (float(i) + j) * ds; vec3 p = p0 + D * t; float y = p.y - uBase, b = uWall.z - dot(p.xz, uWall.xy), l = dot(p.xz, vec2(-uWall.y, uWall.x)), yy = max(y, 0.0); if (y > top) continue;
    float rear = 1.0 - smoothstep(uDust.x * 0.6, uDust.x, b), in_ = smoothstep(4.0, 34.0, b) * rear, far = 1.0 - smoothstep(30.0, 78.0, b), wall = 0.0, foot = 0.0; vec2 F = vec2(0.0); if (far > 0.0) { F = field(l, yy, b, true); wall = smoothstep(0.0, 4.5, F.x) * far; }
    if (b < 6.0 && yy < 12.0) foot = smoothstep(-38.0, 2.0, b) * exp(-yy / 3.2) * smoothstep(0.42, 0.80, N(vec2((b + uTime * 17.0) * 0.0052 + 0.4, l * 0.034)).r * 0.55 + N(vec2((b + uTime * 21.0) * 0.013, l * 0.085 + 0.3)).g * 0.45); /* sand that runs ahead over the ground */ if (wall + in_ + foot <= 0.0) continue;
    // behind the wall: gusts, long along the wind
    vec2 w = vec2((b + uTime * 15.0) * 0.0060, l * 0.0210); vec4 g1 = N(w + 0.17), g2 = N(w * vec2(2.7, 2.9) + g1.ba * 0.12 + vec2(uTime * 0.045, 0.0)); float gust = smoothstep(0.30, 0.78, g1.r * 0.58 + g2.g * 0.42), lee = uLeeK > 0.0 ? texture(tLee, p.xz * uLeeK).r * (1.0 - smoothstep(3.0, 15.0, yy)) : 0.0;
    float dens = foot * 0.085 + wall * 0.15 + in_ * (0.0075 + 0.026 * gust) * (exp(-yy / 13.0) + 0.10) * (1.0 - 0.72 * lee); dens *= uDust.z; if (dens < 1e-4) continue;
    vec3 c = foot > 0.0 ? mix(body, crest, 0.45) : mix(body * 0.82, body * 1.22, gust); if (wall > 0.01) { // light: how much more dust lies between here and the sun
      float lit = clamp(0.5 - (field(l + sun.x * 5.0, yy + sun.y * 5.0, b + sun.z * 5.0, false).x - F.x) * 0.085, 0.0, 1.0), k = clamp(0.03 + (lit - 0.36) * 0.95 * mix(0.40, 1.35, F.y) + 0.16 * smoothstep(0.0, H * 0.9, yy), 0.0, 1.0); c = mix(c, k < 0.4 ? mix(deep, body * 0.86, k * 2.5) : mix(body * 0.86, crest, smoothstep(0.4, 1.0, k)), wall / (wall + in_ * 0.35)); }
    float A = 1.0 - exp(-dens * ds); col += T * A * c; T *= 1.0 - A; if (T < 0.015) { T = 0.0; break; }
  }
  o = vec4(col, T);
}`, LAY = /* glsl */`uniform sampler2D tA; uniform vec2 uT; in vec2 vUv; out vec4 o; // spreads the half size picture to full size without crossing the outlines of houses and men
uniform float uHeat; vec4 heat(vec4 s){ if (uHeat < 0.5) return s; s.a = sqrt(s.a); return vec4(0.19 * (1.0 - s.a), 0.0, 0.0, s.a); } // thermal picture: dust is cold and hides half as much
#ifdef FLAT
void main(){ vec4 s = vec4(0.0); float w = 0.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { float k = (x == 0 ? 1.4 : 1.0) * (y == 0 ? 1.4 : 1.0); s += texture(tA, vUv + vec2(float(x), float(y)) * uT) * k; w += k; } o = heat(s / w); }
#else
uniform highp sampler2D tDepth;
void main(){ float d0 = texture(tDepth, vUv).r, w = 0.0; vec4 s = vec4(0.0); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 u = vUv + vec2(float(x), float(y)) * uT; float k = (x == 0 ? 1.4 : 1.0) * (y == 0 ? 1.4 : 1.0) * (exp(-abs(texture(tDepth, u).r - d0) * 1500.0) + 0.02); s += texture(tA, u) * k; w += k; } o = heat(s / w); }
#endif`;
export class Sand {
  constructor(gfx, map, storm, { fx = null, foliage = null } = {}) {
    this.g = gfx; this.map = map; this.s = storm; this.fx = fx; this.plants = foliage; this.gale = 0; this.time = 0; this.n = -1; const U = gfx.U, S = gfx.post.S, m = (f, uniforms, defines = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PLAIN, fragmentShader: f, uniforms, defines, depthTest: false, depthWrite: false });
    const h = []; for (let i = 0; i < map.H.length; i += 97) h.push(map.H[i]); h.sort((a, b) => a - b); // the wind runs over the plain; mountains stand up into the dust
    this.dust = m(DUST, { tDepth: S.tDepth, uInvVP: S.uInvVP, uNoise: U.uNoise, tLee: { value: null }, uWall: { value: new THREE.Vector4() }, uDust: { value: new THREE.Vector4() }, uViewDir: U.uViewDir, uCamPos: U.uCamPos, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uPersp: U.uPersp, uTime: { value: 0 }, uBase: { value: h[h.length * .4 | 0] || 0 }, uLeeK: { value: 0 } }, { STEPS: 20 });
    this.lay = m(LAY, { uHeat: U.uHeat, tA: { value: null }, tDepth: S.tDepth, uT: { value: new THREE.Vector2() } }); this.lay.blending = THREE.CustomBlending; this.lay.blendSrc = THREE.OneFactor; this.lay.blendDst = THREE.SrcAlphaFactor; this.lay.blendSrcAlpha = THREE.ZeroFactor; this.lay.blendDstAlpha = THREE.OneFactor; this.lay.transparent = true; gfx.veil = this;
  }
  lee() { const s = this.s, c = 7.2, n = Math.ceil(this.map.size / c), d = new Uint8Array(n * n); if (s.lee) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = s.lee((i + .5) * c, (j + .5) * c) * 255; this.t?.dispose(); const t = this.t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.dust.uniforms.tLee.value = t; this.dust.uniforms.uLeeK.value = 1 / (n * c); }
  update(dt, alpha = 1) {
    const s = this.s, on = s.on && s.k > .01, u = this.dust.uniforms, v = this.g.view, S = this.map.size; this.time += dt; this.on = false; if (this.plants) { const k = on ? s.densityAt(v.x, v.z) : 0; this.gale += (k - this.gale) * Math.min(1, dt * 1.6); if (this.gale > .004 || this.blown) { this.blown = this.gale > .004; this.plants.setWind(this.blown ? Math.min(1, this.gale * 1.15) : 0, s.dir); } }
    if (!on) { if (this.was) { this.fx?.storm(null); this.was = false; } return; } if (this.n !== s.n) { this.n = s.n; this.lee(); } const c = Math.cos(s.dir), d = Math.sin(s.dir), f = s.front - s.v * .05 * (1 - alpha), x = S / 2 + c * f, y = S / 2 + d * f; this.was = true;
    this.fx?.storm({ x, y, dir: s.dir, front: S * 1.6, depth: s.depth, h: s.h * .62, a: s.k * .8 }); u.uWall.value.set(c, d, c * x + d * y, s.n); u.uDust.value.set(s.depth, s.h, s.k, 0); u.uTime.value = this.time;
    const b = u.uWall.value.z - v.x * c - v.z * d, R = this.g.fpv ? 260 : v.span * Math.hypot(.5 * this.g.w / this.g.h, .87) + s.h * 1.7 + 44; this.on = b > -R && b < s.depth + R;
  }
  draw(post) {
    if (!this.on) return null; const g = this.g, w = Math.max(1, post.w >> 1), h = Math.max(1, post.h >> 1), n = g.q.ao >= 12 ? 26 : g.q.ao >= 8 ? 20 : g.q.msaa ? 14 : 10; if (this.dust.defines.STEPS !== n) { this.dust.defines.STEPS = n; this.dust.needsUpdate = true; }
    if (this.rt?.width !== w || this.rt?.height !== h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
    const flat = !g.q.msaa; /* without samples the depth belongs to the picture that is being drawn and cannot be read */ if (!!this.lay.defines.FLAT !== flat) { this.lay.defines = flat ? { FLAT: 1 } : {}; this.lay.needsUpdate = true; } post.pass(this.dust, this.rt); const u = this.lay.uniforms; u.tA.value = this.rt.texture; u.uT.value.set(1 / w, 1 / h); post.pass(this.lay, post.main); return this.rt.texture;
  }
  dispose() { this.rt?.dispose(); this.t?.dispose(); this.dust.dispose(); this.lay.dispose(); if (this.g.veil === this) this.g.veil = null; }
}
