// Pressure domes: the thin bright skin of a blast wave, a half ellipsoid that is clear in the middle and has a soft bright band near its rim.
// All of them are drawn with one instanced draw call, only while there are any.
//   shells.add({ x, y, z, r: [start, end], h: height / width, life, a: opacity, c: colour, rim: colour of the glowing edge, ease: how suddenly it slows down, delay,
//     wall: 0..1, how solid it is in the picture from afar, tall: its height / width there; close by, inside it, it always stays the thin skin })
import * as THREE from 'three';
import { COMMON } from '../shaders.js';

const CAP = 12;
const VERT = COMMON + /* glsl */`
in vec4 iA, iB, iC, iD; // centre, radius | height, opacity, age 0..1, seed | colour, sharpness of the edge | colour of the rim, glow inside
out vec3 vW, vN, vL; flat out vec4 vB, vC, vD;
void main(){ vec3 p = position, w = iA.xyz + vec3(p.x, p.y * iB.x, p.z) * iA.w; vL = p; vN = normalize(vec3(p.x, p.y / iB.x, p.z)); vW = w; vB = iB; vC = iC; vD = iD; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
const FRAG = COMMON + /* glsl */`
in vec3 vW, vN, vL; flat in vec4 vB, vC, vD; out vec4 o;
void main(){
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir, N = normalize(vN); float nv = abs(dot(N, V)), rim = pow(1.0 - nv, vC.w), foot = smoothstep(0.0, 0.10, vL.y);
  float n = texture(uNoise, vec2(atan(vL.z, vL.x) * 0.8 + vB.w, vL.y * 0.35 + vB.w * 3.0)).r, m = texture(uNoise, vec2(atan(vL.z, vL.x) * 2.6, vL.y * 0.9 + vB.w * 7.0)).g;
  float wall = clamp(vB.y - 1.0, 0.0, 1.0), a = min(vB.y, 1.0) * mix(clamp((0.05 + 0.95 * rim) * (0.30 + 1.3 * n), 0.0, 1.0) * mix(0.4, 1.0, foot) * smoothstep(0.0, 0.34, nv), smoothstep(0.0, 0.12, nv) * (1.0 - smoothstep(0.62, 0.86, vB.z + 0.5 * (texture(uNoise, vW.xz * 0.011 + vB.w).r - 0.5))), wall); a *= 1.0 - smoothstep(0.55, 1.0, vB.z) * mix(0.5 + m, 1.0, wall);
  if (a < 0.004) discard; a = clamp(a, 0.0, 1.0);
  vec3 col = vC.rgb * (uSunCol * (0.30 + 0.35 * max(dot(N, uSunDir), 0.0)) + uSkyCol * 0.55) + wall * (1.0 - vB.z) * vec3(2.6, 2.3, 1.9) /* the flash inside lights it up: white in the evening too */, edge = vD.rgb * (rim * (1.0 - vB.z) + vD.w * (1.0 - nv * 0.6));
  o = vec4(col * a + edge * a, a);
}`;

export class Shells {
  constructor(fx) {
    this.fx = fx; this.list = []; const g = this.geo = new THREE.InstancedBufferGeometry(), S = new THREE.SphereGeometry(1, 72, 20, 0, Math.PI * 2, 0, Math.PI / 2); g.setAttribute('position', S.attributes.position); g.setIndex(S.index); const b = this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP * 16), 16); b.setUsage(THREE.DynamicDrawUsage);['iA', 'iB', 'iC', 'iD'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = 0;
    const m = this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: fx.g.U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); m.premultipliedAlpha = true;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 40; fx.g.fxScene.add(this.mesh);
  }
  add(o) { if (this.list.length >= CAP) this.list.shift(); const s = { r: [1, 20], h: .7, life: .8, a: .8, c: [.9, .9, .92], rim: [1.6, 1.1, .5], sharp: 2.4, glow: .1, ease: 2.6, delay: 0, wall: 0, ...o, age: 0, seed: this.fx.r() }; s.age = -s.delay; { const q = this.fx.flash ?? 1; s.a *= q; s.glow *= q; s.wall *= q; s.rim = s.rim.map(v => v * q); } if (s.a > 0) this.list.push(s); return s; }
  update(dt) { const L = this.list; let m = 0; for (const s of L) { s.age += dt; if (s.age < s.life) L[m++] = s; } L.length = m; }
  prepare() {
    const L = this.list, A = this.buf.array, away = this.fx.far(); let n = 0; for (const s of L) { if (s.age < 0) continue; const t = s.age / s.life, k = (1 - Math.exp(-s.ease * t)) / (1 - Math.exp(-s.ease)), o = n++ * 16; A[o] = s.x; A[o + 1] = s.y; A[o + 2] = s.z; A[o + 3] = s.r[0] + (s.r[1] - s.r[0]) * k; { const w = s.wall * away; A[o + 4] = s.h + ((s.tall || s.h) - s.h) * w; A[o + 5] = s.a + (1 - s.a) * w + w; } A[o + 6] = t; A[o + 7] = s.seed; A[o + 8] = s.c[0]; A[o + 9] = s.c[1]; A[o + 10] = s.c[2]; A[o + 11] = s.sharp; A[o + 12] = s.rim[0]; A[o + 13] = s.rim[1]; A[o + 14] = s.rim[2]; A[o + 15] = s.glow; }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) this.buf.needsUpdate = true;
  }
  clear() { this.list.length = 0; this.mesh.visible = false; }
}
