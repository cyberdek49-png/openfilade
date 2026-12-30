// HDR scene target -> ambient occlusion -> effects -> sand storm (gfx.veil, weather.js) -> bloom -> grade. Also darkens unseen ground (fog of war) and lets the land beyond the edge of the map sink into rolling fog.
import * as THREE from 'three';

const VS = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

const WORLD = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uInvVP;
vec3 worldAt(vec2 uv){ float d = texture(tDepth, uv).r; vec4 p = uInvVP * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
`;

export class Post {
  constructor(gfx) {
    this.g = gfx; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(tri, null); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad);
    this.fogTex = null; this.params = { bloom: 0.55, bloomFrom: 2.7, /* brighter than sunlit snow or white walls: only fire, flashes and glints glow */ tilt: 0, tiltAt: 0.12, /* blur of the outer edge begins this far from the middle, .5 = the edge itself */ sat: 1.04, contrast: 1.05, vignette: 0.22, fogDark: 0.42, void: [0.60, 0.64, 0.64], edge: [2, 32, 0, 12], /* fog beyond the edge: from .. to in metres, height of its floor, thickness (terrain.js) */ sharpen: 0.35, tint: [1, 1, 1], lift: [0, 0, 0], grey: 0, flash: 0 };
    const m = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'in vec2 vUv; out vec4 o;\n' + frag, uniforms, depthTest: false, depthWrite: false });
    const U = gfx.U, S = this.S = { tDepth: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } };
    this.mAO = m(WORLD + /* glsl */`
      uniform vec2 uPx; uniform vec3 uViewDir; uniform float uPxM, uPersp; uniform vec3 uCamPos;
      void main(){
        vec2 c = vUv - 0.5 * uPx; vec3 p = worldAt(c); vec2 e = uPx * clamp(ceil(uPxM * 0.014), 1.0, 8.0); // c: middle of a pixel. vUv itself lies between two rows, and where the rounding tips over a dark line would run across the screen
        // the slope over about a centimetre and a half: single pixels are finer than the depth buffer
        vec3 r = worldAt(c + vec2(e.x, 0.0)), l = worldAt(c - vec2(e.x, 0.0)), t = worldAt(c + vec2(0.0, e.y)), b = worldAt(c - vec2(0.0, e.y));
        vec3 dx = dot(r - p, r - p) < dot(p - l, p - l) ? r - p : p - l, dy = dot(t - p, t - p) < dot(p - b, p - b) ? t - p : p - b;
        vec3 n = normalize(cross(dx, dy)); vec3 V = uPersp > 0.5 ? normalize(uCamPos - p) : uViewDir; if (dot(n, V) < 0.0) n = -n;
        float R = clamp(26.0 / uPxM, 0.9, 5.0), rpx = clamp(R * uPxM * 0.5, 4.0, 46.0); // radius in metres / half-res pixels
        float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, occ = 0.0;
        for (int i = 0; i < AO_N; i++) {
          float f = (float(i) + 0.5) / float(AO_N), a = a0 + float(i) * 2.399963; vec2 o2 = vec2(cos(a), sin(a)) * rpx * sqrt(f) * uPx * 2.0;
          vec3 v = worldAt((floor((c + o2) / uPx) + 0.5) * uPx) - p; float d = length(v); occ += max(0.0, dot(n, v) / (d + 0.02) - 0.12) * (1.0 - smoothstep(R * 0.6, R * 1.6, d));
        }
        o = vec4(pow(clamp(1.0 - occ * 2.1 / float(AO_N), 0.0, 1.0), 1.25));
      }`, { ...S, uViewDir: U.uViewDir, uPxM: U.uPxM, uPersp: U.uPersp, uCamPos: U.uCamPos });
    this.mAOBlur = m(/* glsl */`uniform sampler2D tA, tDepth; uniform vec2 uPx;
      void main(){ float d0 = texture(tDepth, vUv).r, s = 0.0, w = 0.0; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 u = vUv + (vec2(float(x), float(y)) + 0.5) * uPx * 2.0; float k = exp(-abs(texture(tDepth, u).r - d0) * 5200.0) + 1e-3; s += texture(tA, u).r * k; w += k; } o = vec4(s / w); }`, { tA: { value: null }, tDepth: S.tDepth, uPx: S.uPx });
    // multiplies the scene by the occlusion before effects are drawn over it
    this.mAOApply = m(`uniform sampler2D tA; void main(){ float a = texture(tA, vUv).r; o = vec4(mix(vec3(0.10, 0.09, 0.13), vec3(1.0), a), 1.0); }`, { tA: { value: null } });
    this.mAOApply.blending = THREE.CustomBlending; this.mAOApply.blendSrc = THREE.DstColorFactor; this.mAOApply.blendDst = THREE.ZeroFactor; this.mAOApply.blendSrcAlpha = THREE.ZeroFactor; this.mAOApply.blendDstAlpha = THREE.OneFactor; this.mAOApply.transparent = true;
    this.mDown = m(/* glsl */`uniform sampler2D tA; uniform vec2 uT; uniform float uFirst, uLo;
      vec3 s(vec2 u){ vec3 c = min(texture(tA, u).rgb, vec3(40.0)); if (uFirst > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uLo, uLo * 2.2, l); } return c; }
      void main(){ vec3 c = s(vUv) * 4.0 + s(vUv + uT) + s(vUv - uT) + s(vUv + vec2(uT.x, -uT.y)) + s(vUv + vec2(-uT.x, uT.y)); o = vec4(c / 8.0, 1.0); }`, { tA: { value: null }, uT: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uLo: { value: 2.6 } });
    this.mUp = m(/* glsl */`uniform sampler2D tA; uniform vec2 uT; uniform float uK;
      void main(){ vec3 c = texture(tA, vUv + vec2(-uT.x * 2.0, 0.0)).rgb + texture(tA, vUv + vec2(uT.x * 2.0, 0.0)).rgb + texture(tA, vUv + vec2(0.0, uT.y * 2.0)).rgb + texture(tA, vUv - vec2(0.0, uT.y * 2.0)).rgb + 2.0 * (texture(tA, vUv + uT).rgb + texture(tA, vUv - uT).rgb + texture(tA, vUv + vec2(uT.x, -uT.y)).rgb + texture(tA, vUv + vec2(-uT.x, uT.y)).rgb); o = vec4(c / 12.0 * uK, 1.0); }`, { tA: { value: null }, uT: { value: new THREE.Vector2() }, uK: { value: 1 } });
    this.mUp.blending = THREE.CustomBlending; this.mUp.blendSrc = THREE.OneFactor; this.mUp.blendDst = THREE.OneFactor; this.mUp.transparent = true;
    this.mFinal = m(WORLD + /* glsl */`
      uniform sampler2D tC, tB, tFog, uNoise; uniform vec4 uMap; uniform vec2 uPx; uniform vec3 uVoid, uTint, uLift; uniform float uBloom, uExposure, uSat, uCon, uVig, uFogDark, uFogOn, uSharp, uTilt, uTiltAt, uTime, uGrey, uFlash, uPersp, uStatic, uVeil; uniform sampler2D tVeil; uniform vec4 uEdge; uniform vec3 uViewDir;
      float edgeAt(vec2 p){ vec2 q = abs(p - uMap.xy * 0.5) - uMap.xy * 0.5; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
      // banks of fog: x = how high they stand here, y = light and dark in them
      vec2 bank(vec2 p){ vec2 w = uTime * vec2(0.90, 0.55); vec4 a = texture(uNoise, (p + w) * 0.0052), b = texture(uNoise, (p - w * 1.6) * 0.0141 + a.gb * 0.07); return vec2(smoothstep(0.18, 0.84, a.r * 0.62 + b.g * 0.38), a.b * 0.5 + b.r * 0.5); }
      vec3 aces(vec3 v){ v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v; vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0); }
      void main(){
        vec2 uv = vUv; vec3 c = texture(tC, uv).rgb;
        float tk = uTilt > 0.0 ? smoothstep(uTiltAt, 0.5, abs(uv.y - 0.5)) * uTilt * 5.0 : 0.0; if (tk > 0.3) { float k = tk; vec3 s = c; float w = 1.0; for (int i = 0; i < 16; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 16.0) * k; s += texture(tC, uv + vec2(cos(a), sin(a)) * r * uPx).rgb; w += 1.0; } c = s / w; }
        else if (uSharp > 0.0) { vec3 a = texture(tC, uv + vec2(uPx.x, 0.0)).rgb, b = texture(tC, uv - vec2(uPx.x, 0.0)).rgb, d = texture(tC, uv + vec2(0.0, uPx.y)).rgb, e = texture(tC, uv - vec2(0.0, uPx.y)).rgb; vec3 mn = min(c, min(min(a, b), min(d, e))), mx = max(c, max(max(a, b), max(d, e))); c = clamp(c + (c * 4.0 - a - b - d - e) * uSharp * 0.35, mn * 0.8, mx * 1.2); }
        vec3 wp = worldAt(uv);
        if (uPersp < 0.5) {
          bool none = wp.y < uEdge.z - 60.0; if (none) wp += uViewDir * ((uEdge.z - wp.y) / uViewDir.y); // nothing drawn here: the plane the fog lies on
          float ed = edgeAt(wp.xz), seen = 1.0, rise = max(0.0, wp.y - uEdge.z); // tops of trees look out of the fog
          if (uFogOn > 0.5) {
            // unseen ground: darker, cooler, less colourful; soft irregular border
            vec2 fu = wp.xz * uMap.zw; float n = texture(uNoise, wp.xz * 0.02).r - 0.5; float f = texture(tFog, fu + n * 6.0 * uMap.zw).r; f = smoothstep(0.30, 0.70, f); if (uVeil > 0.5) f = max(f, 0.85 * (1.0 - texture(tVeil, uv).a)); /* a wall of dust is seen from everywhere */ seen = f;
            float g = dot(c, vec3(0.3, 0.55, 0.15)); vec3 un = mix(c, vec3(g) * vec3(0.86, 0.97, 1.12), 0.45) * uFogDark; c = mix(un, c, f);
          }
          if (ed > 0.0) { // the playable ground ends with a soft step in light; further out the land sinks into slow banks of fog, marched from the ground up towards the eye, so that hills and crowns stand out of it
            c = mix(c, mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 0.72) * 0.80, smoothstep(0.0, 2.5, ed)); vec3 lit = uVoid * mix(0.74, 1.0, seen); vec2 n0 = bank(wp.xz); float far = 0.0;
            for (int i = 0; i < 7; i++) { float y = (float(i) + 0.5) / 7.0 * uEdge.w; vec3 s = wp + uViewDir * (y / uViewDir.y); float e = edgeAt(s.xz); vec2 n = i == 0 ? n0 : bank(s.xz); float k = smoothstep(uEdge.x, mix(uEdge.x, uEdge.y, 0.86), e + (n.x - 0.5) * 34.0); if (k <= 0.0) continue; float top = uEdge.w * k * (0.22 + 0.95 * n.x), d = k * smoothstep(top, top * 0.45, y + rise * 0.6); c = mix(c, lit * mix(0.80, 1.10, clamp(y / max(top, 1.0), 0.0, 1.0)) * mix(0.90, 1.10, n.y), 1.0 - exp(-d * uEdge.w * 0.030)); }
            far = smoothstep(mix(uEdge.x, uEdge.y, 0.55), uEdge.y, ed + (n0.x - 0.5) * 22.0 - min(rise * 0.8, 10.0)); c = mix(c, lit * mix(0.92, 1.09, n0.x) * mix(0.94, 1.06, n0.y), none ? 1.0 : far);
          }
        }
        c += texture(tB, uv).rgb * uBloom; c *= uExposure * uTint; c += uFlash;
        c = aces(c * 1.25); c = pow(c, vec3(1.0 / 2.2)); // display transfer
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat * (1.0 - uGrey)); c = clamp((c - 0.5) * uCon + 0.5 + uLift, 0.0, 1.0);
        vec2 z = uv - 0.5; c *= 1.0 - uVig * smoothstep(0.35, 0.85, length(z * vec2(1.0, 0.92)));
        c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * 2.0;
        o = vec4(c, 1.0);
      }`, { ...S, tC: { value: null }, tB: { value: null }, tFog: { value: null }, uNoise: U.uNoise, uMap: U.uMap, uVoid: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3() }, uBloom: { value: 0 }, uExposure: U.uExposure, uSat: { value: 1 }, uCon: { value: 1 }, uVig: { value: 0 }, uFogDark: { value: .4 }, uFogOn: { value: 0 }, uSharp: { value: 0 }, uTilt: { value: 0 }, uTiltAt: { value: .12 }, uTime: U.uTime, uGrey: { value: 0 }, uFlash: { value: 0 }, uPersp: U.uPersp, uStatic: { value: 0 }, uViewDir: U.uViewDir, uEdge: { value: new THREE.Vector4() }, tVeil: { value: null }, uVeil: { value: 0 } });
  }
  rebuild() { this.w = 0; }
  resize(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; const g = this.g, H = THREE.HalfFloatType, rt = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a), Math.max(1, b), { type: H, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    for (const k of ['main', 'ao', 'ao2']) this[k]?.dispose(); this.bl?.forEach(r => r.dispose());
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.main = rt(w, h, { depthBuffer: true, depthTexture: dt, samples: g.q.msaa }); this.dt = dt;
    this.ao = rt(w >> 1, h >> 1, { type: THREE.UnsignedByteType, format: THREE.RedFormat }); this.ao2 = rt(w >> 1, h >> 1, { type: THREE.UnsignedByteType, format: THREE.RedFormat });
    this.bl = []; let a = w >> 1, b = h >> 1; for (let i = 0; i < 5; i++) { this.bl.push(rt(a, b)); a >>= 1; b >>= 1; }
    // copy of the depth for passes that also write to the main target
    this.depthCopy?.dispose(); this.depthCopy = null;
  }
  pass(mat, target) { const r = this.g.renderer; this.quad.material = mat; r.setRenderTarget(target); r.render(this.qs, this.cam); }
  render() {
    const g = this.g, r = g.renderer, cam = g.activeCamera, S = this.S, p = this.params;
    r.setRenderTarget(this.main); r.setClearColor(0x000000, 1); r.clear(true, true, false); r.render(g.scene, cam);
    S.tDepth.value = this.dt; S.uPx.value.set(1 / this.w, 1 / this.h); S.uInvVP.value.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).invert();
    if (g.q.ao) {
      if (this.mAO.defines?.AO_N !== g.q.ao) { this.mAO.defines = { AO_N: g.q.ao }; this.mAO.needsUpdate = true; }
      this.pass(this.mAO, this.ao); this.mAOBlur.uniforms.tA.value = this.ao.texture; this.pass(this.mAOBlur, this.ao2);
      this.mAOApply.uniforms.tA.value = this.ao2.texture; this.pass(this.mAOApply, this.main);
    }
    r.setRenderTarget(this.main); if (g.fxScene.children.length) r.render(g.fxScene, cam); const veil = g.veil?.draw(this) || null; r.setRenderTarget(this.main); if (g.uiScene.children.length) r.render(g.uiScene, cam);
    // bloom
    let src = this.main.texture, sw = this.w, sh = this.h;
    this.bl.forEach((t, i) => { const u = this.mDown.uniforms; u.tA.value = src; u.uT.value.set(1 / sw, 1 / sh); u.uFirst.value = i === 0 ? 1 : 0; u.uLo.value = p.bloomFrom; this.pass(this.mDown, t); src = t.texture; sw = t.width; sh = t.height; });
    for (let i = this.bl.length - 1; i > 0; i--) { const u = this.mUp.uniforms; u.tA.value = this.bl[i].texture; u.uT.value.set(.5 / this.bl[i].width, .5 / this.bl[i].height); u.uK.value = 0.9; this.pass(this.mUp, this.bl[i - 1]); }
    const f = this.mFinal.uniforms; f.tC.value = this.main.texture; f.tB.value = this.bl[0].texture; f.uBloom.value = p.bloom; f.uSat.value = p.sat; f.uCon.value = p.contrast; f.uVig.value = p.vignette; f.uFogDark.value = p.fogDark; f.uFogOn.value = this.fogTex ? 1 : 0; f.tFog.value = this.fogTex; f.uSharp.value = p.sharpen; f.uTilt.value = p.tilt; f.uTiltAt.value = p.tiltAt; f.uGrey.value = p.grey; f.uFlash.value = p.flash; f.uEdge.value.set(...p.edge); f.tVeil.value = veil; f.uVeil.value = veil ? 1 : 0; f.uVoid.value.set(...p.void); f.uTint.value.set(...p.tint); f.uLift.value.set(...p.lift);
    this.pass(this.mFinal, null);
  }
}
