// Pressure domes: the thin bright skin of a blast wave, a half ellipsoid that is clear in the middle and has a soft bright band near its rim.
// All of them are drawn with one instanced draw call, only while there are any.
//   shells.add({ x, y, z, r: [start, end], h: height / width, life, a: opacity, c: colour, rim: colour of the glowing edge, ease: how suddenly it slows down, delay,
//     wall: 0..1, how much of it is a white cloud instead of a thin skin, tall: its height / width then })
import * as THREE from 'three';
import { COMMON } from '../shaders.js';

const CAP = 12;
const VERT = COMMON + /* glsl */`
in vec4 iA, iB, iC, iD; // centre, radius | height, opacity (+ 1 .. 64: a cloud, the more the farther away the camera is), age 0..1, seed | colour, sharpness of the edge | colour of the rim, glow inside
out vec3 vW, vN, vL; flat out vec4 vB, vC, vD; flat out float vR;
void main(){ vec3 p = position, w = iA.xyz + vec3(p.x, p.y * iB.x, p.z) * iA.w; vL = p; vN = normalize(vec3(p.x, p.y / iB.x, p.z)); vW = w; vB = iB; vC = iC; vD = iD; vR = iA.w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const FRAG = COMMON + /* glsl */`
in vec3 vW, vN, vL; flat in vec4 vB, vC, vD; flat in float vR; out vec4 o; uniform sampler2D tDepth; uniform vec2 uNF;
// 0 where the dome touches a wall, a roof or a tree, 1 a few metres in front of it: without this it would end there with a cut as sharp as a knife
float room(){ ivec2 p = ivec2(gl_FragCoord.xy); float d = max(max(max(texelFetch(tDepth, p + ivec2(1), 0).r, texelFetch(tDepth, p + ivec2(-1, 1), 0).r), max(texelFetch(tDepth, p + ivec2(1, -1), 0).r, texelFetch(tDepth, p - ivec2(1), 0).r)), texelFetch(tDepth, p, 0).r), z = uPersp > 0.5 ? uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)) : mix(uNF.x, uNF.y, d); return smoothstep(0.0, clamp(0.14 * vR, 0.5, 5.0), z + (viewMatrix * vec4(vW, 1.0)).z); }
vec2 three(float k, float s){ vec3 q = vL * vL; return texture(uNoise, vL.xz * k + vB.w * s).rg * q.y + texture(uNoise, vL.xy * k + vB.w * s * 3.0).rg * q.z + texture(uNoise, vL.zy * k + vB.w * s * 7.0).rg * q.x; } // seen from three sides, so that nothing runs together in the top
void main(){
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, N = normalize(vN); float nv = abs(dot(N, V)), rim = pow(1.0 - nv, vC.w), A = fract(vB.y), t = vB.z; vec2 nm = three(1.1, 1.0);
  float a = A * clamp((0.05 + 0.95 * rim) * (0.30 + 1.3 * nm.x), 0.0, 1.0) * mix(0.4, 1.0, smoothstep(0.0, 0.10, vL.y)) * smoothstep(0.0, 0.34, nv) * (1.0 - smoothstep(0.55, 1.0, t) * (0.5 + nm.y));
  vec3 col = vC.rgb * (uSunCol * (0.30 + 0.35 * max(dot(N, uSunDir), 0.0)) + uSkyCol * 0.55), edge = vD.rgb * (rim * (1.0 - t) + vD.w * (1.0 - nv * 0.6)) * a;
  if (vB.y >= 1.0) { // water that the wave squeezes out of the air: a closed white cloud with a blinding heart and a ragged rim, then it gets soft, tears into pale patches and is gone. Close by it opens sooner, so that one sees what happens inside. Its pattern lies over the picture of the dome and not over the skin: there it would run together into rings along the rim
    if (!gl_FrontFacing) discard; vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), h = vec3(vL.x, vL.y * vB.x, vL.z); vec2 p = vec2(dot(h, X), dot(h, Y)) + vB.w * vec2(1.0, 1.7); float W = (floor(vB.y) - 1.0) / 62.0, open = smoothstep(mix(0.03, 0.12, W), mix(0.50, 0.80, W), t);
    float n = 0.48 * texture(uNoise, p * 0.74).r + 0.35 * texture(uNoise, p * 2.28 + 0.3).g + 0.17 * texture(uNoise, p * 6.4 + 0.7).b, l = 0.62 * texture(uNoise, p * 1.08 + 0.2).g + 0.38 * texture(uNoise, p * 2.76 + 0.5).r, in_ = min(1.0 - sqrt(max(1.0 - nv * nv, 0.0)), vL.y * 0.8) /* how far from the rim, in radii */, body = smoothstep(0.0, 1.0, (in_ - mix(0.10, 0.32, open) * smoothstep(0.36, 0.66, n) + 0.012) / mix(0.24, 0.75, open));
    a = (1.0 - exp(-7.0 * pow(1.0 - smoothstep(mix(0.10, 0.30, W), mix(0.72, 1.0, W), t), 1.7) * body * mix(1.0, 0.25 + 1.15 * smoothstep(0.30, 0.78, l), open))) * min(A * 1.1, 1.0); float f = 1.0 - t;
    col = vC.rgb * (dot(uSunCol, vec3(0.30, 0.59, 0.11)) * vec3(1.02, 1.0, 0.98) * (0.05 + 0.34 * max(dot(N, uSunDir), 0.0)) * (0.25 + 1.5 * l) + uSkyCol * vec3(1.06, 0.98, 1.02) * l) + f * f * 2.2 * vec3(1.0, 0.98, 0.93) + f * f * f * f * vec3(6.5, 5.0, 2.1) * pow(nv, 4.0); edge *= 0.3 * smoothstep(0.0, 0.7, a); } // the glow of the rim ends where the cloud ends: beyond it, it would lie there in flat patches with a hard outline
  { float r = room(); a *= r; edge *= r; } if (a < 0.004) discard; a = clamp(a, 0.0, 1.0); o = vec4(col * a + edge, a); if (uHeat > 0.5) o = warmFx(o);
}`;

export class Shells {
  constructor(fx) {
    this.fx = fx; this.list = []; const g = this.geo = new THREE.InstancedBufferGeometry(), S = new THREE.SphereGeometry(1, 72, 20, 0, Math.PI * 2, 0, Math.PI / 2); g.setAttribute('position', S.attributes.position); g.setIndex(S.index); const b = this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP * 16), 16); b.setUsage(THREE.DynamicDrawUsage);['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = 0;
    const m = this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...fx.g.U, tDepth: fx.g.post.S.tDepth, uNF: { value: new THREE.Vector2(1, 2600) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); m.premultipliedAlpha = true;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 40; fx.g.fxScene.add(this.mesh);
  }
  add(o) { if (this.list.length >= CAP) this.list.shift(); const s = { r: [1, 20], h: .7, life: .8, a: .8, c: [.9, .9, .92], rim: [1.6, 1.1, .5], sharp: 2.4, glow: .1, ease: 2.6, delay: 0, wall: 0, ...o, age: 0, seed: this.fx.r() }; s.age = -s.delay; { const q = this.fx.flash ?? 1; s.a *= q; s.glow *= q; s.wall *= q; s.rim = s.rim.map(v => v * q); } if (s.a > 0) this.list.push(s); return s; }
  update(dt) { const L = this.list; let m = 0; for (const s of L) { s.age += dt; if (s.age < s.life) L[m++] = s; } L.length = m; }
  prepare() {
    const L = this.list, A = this.buf.array, away = this.fx.far(), side = !!this.fx.g.fpv; let n = 0; for (const s of L) { if (s.age < 0) continue; const T = .03 * Math.sqrt(s.r[1]), e = side ? .5 * Math.max(0, 1 - s.age / (1.5 * T)) ** 1.5 : 1; if (e <= 0) continue; /* from eye level a white dome looks like glass: only its thin rim, and only while the wave is young */ const t = s.age / s.life, k = (1 - Math.exp(-s.ease * t)) / (1 - Math.exp(-s.ease)), o = n++ * 16; A[o] = s.x; A[o + 1] = s.y; A[o + 2] = s.z; A[o + 3] = s.r[0] + (s.r[1] - s.r[0]) * k; { const w = s.wall && !side ? 1 : 0; A[o + 4] = s.h + ((s.tall || s.h) - s.h) * w; A[o + 5] = Math.min(s.a * e, .999) + (w ? 1 + Math.round(away * 62) : 0); } A[o + 6] = t; A[o + 7] = s.seed; A[o + 8] = s.c[0]; A[o + 9] = s.c[1]; A[o + 10] = s.c[2]; A[o + 11] = side ? Math.max(4, s.sharp * 2) : s.sharp; A[o + 12] = s.rim[0] * e; A[o + 13] = s.rim[1] * e; A[o + 14] = s.rim[2] * e; A[o + 15] = side ? 0 : s.glow; }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) { const c = this.fx.g.activeCamera; this.mat.uniforms.uNF.value.set(c.near, c.far); this.buf.needsUpdate = true; }
  }
  clear() { this.list.length = 0; this.mesh.visible = false; }
}
