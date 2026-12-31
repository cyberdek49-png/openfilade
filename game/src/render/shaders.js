// Shared GLSL: lighting, shadows, noise. Every opaque surface in the game goes through shade().
export const COMMON = /* glsl */`
precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 uSunDir, uSunCol, uSkyCol, uGndCol, uViewDir, uCamPos, uDust, uSnowCol;
uniform float uPersp, uTime, uSnow, uWet, uCloud, uExposure;
uniform float uHeat;          // 1 = thermal picture (thermal.js): everything writes how warm it is instead of its colour, r = warmth, g = head and shoulders of a living enemy
vec4 warmFx(vec4 o){ float l = max(o.r, max(o.g, o.b)), h = clamp(max(o.r - 1.25 * o.b - 0.9 * o.a, (l - 4.0) * 0.8), 0.0, 1.3), a = o.a * mix(0.5, 1.0, min(h, 1.0)); return vec4(a * 0.20 + h, 0.0, 0.0, a); } // effects (premultiplied): fire is hot, smoke and dust are cold and hide only half as much
uniform vec4 uMap;            // map width, height (m), 1/width, 1/height
uniform mat4 uShadowM; uniform vec4 uShadowP; // texel (uv), depth bias, normal offset (m), strength
uniform sampler2D uNoise;     // tiling RGBA noise, 256 px
uniform vec2 uWind;
`;

export const LIGHT = /* glsl */`
uniform highp sampler2DShadow uShadow;
uniform sampler2D uSmokeSh; uniform int uFxN; uniform vec4 uFxP[8]; uniform vec3 uFxC[8]; // effects: smoke shadow, short-lived lights
const float PI = 3.14159265;
// light left behind smoke. uSmokeSh, seen from the sun: r = optical depth, g = the same times its distance, a = where the smoke begins
float smokeAt(vec3 p){ vec4 q = texture(uSmokeSh, p.xy); if (q.r < 0.004) return 1.0; return 0.05 + 0.95 * exp(-0.5 * q.r * clamp(((p.z * 1999.0 - 999.0) / 256.0 - q.a) / max(2.0 * (q.g / q.r - q.a), 0.002), 0.0, 1.0)); }
float tap(vec2 p, vec2 o, float z, float t, vec2 g){ return texture(uShadow, vec3(p + o * t, z + dot(o, g))); }
float shadowAt(vec3 wp, vec3 n){
  vec3 p = (uShadowM * vec4(wp + n * uShadowP.z, 1.0)).xyz;
  if (p.x <= 0.0 || p.y <= 0.0 || p.x >= 1.0 || p.y >= 1.0 || p.z >= 1.0) return 1.0;
  float z = p.z - uShadowP.y, t = uShadowP.x, s = 0.0;
  // how the surface itself falls away in the shadow picture: each sample is compared with the height it has there, otherwise flat ground under a low sun shadows itself in fine ribs
  mat3 A = mat3(uShadowM), At = transpose(A); vec3 q = A * n, k = vec3(dot(At[0], At[0]), dot(At[1], At[1]), dot(At[2], At[2])); vec2 g = q.xy / k.xy * k.z / max(-q.z, 0.12 * sqrt(k.z)) * t;
  s += tap(p.xy, vec2(-0.94, -0.34), z, t, g);
  s += tap(p.xy, vec2(0.34, -0.94), z, t, g);
  s += tap(p.xy, vec2(0.94, 0.34), z, t, g);
  s += tap(p.xy, vec2(-0.34, 0.94), z, t, g);
  #ifdef SOFT_SHADOW
  s += tap(p.xy, vec2(-1.9, 0.8), z, t, g);
  s += tap(p.xy, vec2(-0.8, -1.9), z, t, g);
  s += tap(p.xy, vec2(1.9, -0.8), z, t, g);
  s += tap(p.xy, vec2(0.8, 1.9), z, t, g);
  s *= 0.5;
  #endif
  return mix(1.0, s * 0.25, uShadowP.w) * smokeAt(p);
}
float cloudAt(vec3 wp){
  vec2 q = (wp.xz - uSunDir.xz * (wp.y / max(uSunDir.y, 0.2))) * 0.0019 + uWind * uTime * 0.0021;
  float n = texture(uNoise, q).r * 0.65 + texture(uNoise, q * 2.7 + 0.31).g * 0.35;
  return 1.0 - uCloud * smoothstep(0.47, 0.66, n);
}
// The same surface in the thermal picture: dark grey with its own light and shade; snow is colder than all that looks out of it
vec3 cold(vec3 c){ float l = dot(c, vec3(0.3, 0.59, 0.11)) * uExposure, k = l / (l + 0.55); return vec3(0.07 + 0.25 * mix(k, 1.0 - k, uSnow), 0.0, 0.0); }
// Sun + sky + ground bounce. trans = light passing through leaves/cloth.
vec3 shade(vec3 alb, vec3 N, vec3 V, vec3 wp, float rough, float metal, float ao, float sh, float trans){
  vec3 L = uSunDir; float nl = dot(N, L);
  float d = max(nl, 0.0);
  if (trans > 0.0) d = mix(d, clamp(nl * 0.5 + 0.5, 0.0, 1.0), trans * 0.8);
  sh *= cloudAt(wp); if (trans <= 0.0) sh *= smoothstep(0.015, 0.13, nl); // faces almost parallel to the light: no stripes from the coarse shadow map
  vec3 amb = mix(uGndCol, uSkyCol, clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
  // fill light from the camera side so faces turned away from the sun keep their shape
  amb *= 0.86 + 0.28 * max(dot(N, V), 0.0);
  vec3 dc = alb * (1.0 - metal);
  vec3 col = dc * (uSunCol * d * sh * mix(1.0, ao, 0.35) + amb * ao);
  for (int i = 0; i < uFxN; i++) { vec3 q = uFxP[i].xyz - wp; float r2 = dot(q, q), k = 1.0 - r2 * uFxP[i].w; if (k > 0.0) col += dc * uFxC[i] * (k * k / (1.0 + 12.0 * r2 * uFxP[i].w)) * (0.12 + 0.88 * max(dot(N, q) * inversesqrt(r2 + 1e-4), 0.0)); }
  if (trans > 0.0) { float b = pow(clamp(dot(V, -L) * 0.5 + 0.5, 0.0, 1.0), 2.0) * clamp(-nl, 0.0, 1.0); col += alb * uSunCol * sh * trans * b * 0.6; }
  // specular
  vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.0), nv = max(dot(N, V), 0.05), vh = max(dot(V, H), 0.0);
  float a = rough * rough, a2 = a * a, q = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (PI * q * q), k = (rough + 1.0) * (rough + 1.0) * 0.125;
  float G = 0.25 / ((d * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  vec3 F0 = mix(vec3(0.04), alb, metal), F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0);
  col += uSunCol * d * sh * min(D * G, 24.0) * F;
  vec3 R = reflect(-V, N); vec3 env = mix(uGndCol * 0.8, uSkyCol * 1.25, smoothstep(-0.25, 0.45, R.y));
  vec3 Fa = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0);
  col += env * Fa * ao * (1.0 - rough * 0.65);
  return uHeat > 0.5 ? cold(col) : col;
}
vec3 bumpN(vec3 N, vec3 wp, float h0, float hx, float hy, float k){
  vec3 sx = dFdx(wp), sy = dFdy(wp), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1);
  vec3 g = sign(det) * ((hx - h0) * k * r1 + (hy - h0) * k * r2);
  return normalize(abs(det) * N - g);
}
`;

// Vertex transform shared by the colour and the shadow pass of all solid models.
export const SOLID_VERT = /* glsl */`
in vec4 aCol; in float aLay;
#ifdef PIVOT
in vec4 aPiv;
#endif
#ifdef INST
in vec4 iP;   // paint layer, burn 0..1, left belt travel (m), right belt travel (m)
in vec4 iQ;   // distance rolled (m), steering angle, rotor angle, highlight
in vec4 iT;   // accent colour rgb, alpha/dither
#endif
#ifdef SKIN
uniform sampler2D uAnim; in vec3 aBone; in vec4 iAn; // frame A, frame B, blend, unused
mat4 boneM(float b, float f){ int i = int(f), x = (i & 15) * 69 + int(b) * 3, y = i >> 4; /* 16 poses of 23 bones side by side (render/soldiers.js) */ vec4 r0 = texelFetch(uAnim, ivec2(x, y), 0), r1 = texelFetch(uAnim, ivec2(x + 1, y), 0), r2 = texelFetch(uAnim, ivec2(x + 2, y), 0);
  return transpose(mat4(r0, r1, r2, vec4(0.0, 0.0, 0.0, 1.0))); }
mat4 boneB(float b){ mat4 a = boneM(b, floor(iAn.x)) * (1.0 - fract(iAn.x)) + boneM(b, floor(iAn.x) + 1.0) * fract(iAn.x); if (iAn.z > 0.001) a = a * (1.0 - iAn.z) + (boneM(b, floor(iAn.y)) * (1.0 - fract(iAn.y)) + boneM(b, floor(iAn.y) + 1.0) * fract(iAn.y)) * iAn.z; return a; }
#endif
uniform vec4 uObjP; // for single meshes: paint layer, burn, highlight, snow factor
uniform vec3 uTeam, uTeams[5]; // side colour of a single mesh; colours of all sides
out vec3 vW, vN; out vec2 vUv; centroid out vec4 vC; flat out float vL; out vec4 vX; // centroid: at half covered pixels the colour would run far past its corners (white dots on tiny faces). vX: burn, highlight, local height, snow factor
#ifdef INST
flat out vec4 vT;
#endif
#ifdef FOLDS
out vec4 vS; // soldiers: folds of the cloth at this place (or kind of skin), dirt and wear, number of the man 0..1, how dirty he is
#endif
vec3 rotZ2(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
vec3 rotY2(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
vec3 rotX2(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
uniform float uPxM; // pixels per metre
void solidVertex(){
  float nl = length(normal), thin = nl > 0.3 && nl < 0.9 ? (nl - 0.45) * 0.125 : -1.0; // radius of a thin line (kit.js _v)
  vec3 p = position, n = normal; vUv = uv; vL = aLay; vC = vec4(aCol.rgb * 2.0, aCol.a);
  vec4 P = uObjP; vec4 Q = vec4(0.0);
  #ifdef INST
  P = vec4(iP.x, iP.y, iQ.w, uObjP.w * step(-9000.0, iP.z)); Q = iQ; vT = iT; // iP.z = -1e4: it flies, no snow stays on it
  #endif
  #ifdef PIVOT
  int k = int(aPiv.w + 0.5);
  if (k > 0) {
    vec3 c = aPiv.xyz; if (k <= 2 && P.w < 0.99) P.w = 0.0; // no snow stays on a turning wheel
    if (k <= 2) { float a = -Q.x / max(c.y, 0.2); p = rotZ2(p - c, a); n = rotZ2(n, a); if (k == 2) { p = rotY2(p, Q.y); n = rotY2(n, Q.y); } p += c; }
    else if (k == 3) { p = rotY2(p - c, Q.z) + c; n = rotY2(n, Q.z); }
    else if (k == 4) { p = rotZ2(p - c, Q.z * 4.0) + c; n = rotZ2(n, Q.z * 4.0); }
    else if (k == 5) { p = rotX2(p - c, Q.z * 4.0) + c; n = rotX2(n, Q.z * 4.0); }
    #ifdef INST
    else if (k == 6) vUv.x += (c.z > 0.0 ? iP.w : iP.z) / 1.2;
    #endif
  }
  #endif
  #ifdef SKIN
  mat4 B = boneB(aBone.x); if (aBone.z > 0.0) B = B * (1.0 - aBone.z) + boneB(aBone.y) * aBone.z;
  p = (B * vec4(p, 1.0)).xyz; n = mat3(B) * n;
  #ifdef INST
  { float ly = max(p.y, 0.0); p.x += iQ.x * ly; p.z += iQ.y * ly; } // the man leans into his movement
  #ifdef FOLDS
  vS = vec4(fract(aBone.x), fract(aBone.y), iQ.z, uHeat > 0.5 ? smoothstep(1.29, 1.36, position.y) : iP.w); // the bones use the whole numbers only. Thermal picture: 1 = head and shoulders
  #endif
  #endif
  #endif
  bool acc = vL > 101.5; // panel or armband in the colour of the side
  if (acc) {
    #if defined(SKIN) && defined(INST)
    vC.rgb *= uTeams[int(iAn.w + 0.5)];
    #elif defined(INST)
    vC.rgb *= iT.rgb;
    #else
    vC.rgb *= uTeam;
    #endif
    vC.a += 4.0; vL = PLASTIC; // 4 = keep clean, see the fragment shader
    #ifdef FOLDS
    vL = L_TAPE; // bands on soldiers are strips of cloth
    #endif
  }
  #if defined(SKIN) && defined(INST)
  if (vL > 99.5) vC.rgb *= iT.rgb; // uniform colour of this soldier
  #endif
  if (vL > 99.5) vL = vL < 100.5 ? P.x : P.x; // paint and cloth slots take the layer of this vehicle or soldier
  vX = vec4(P.y, uHeat > 0.5 ? position.x : P.z, p.y, P.w); // thermal picture: how far forward on the part, in place of the highlight
  vec4 w = vec4(p, 1.0);
  #ifdef INST
  w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
  #endif
  w = modelMatrix * w; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
  if (thin >= 0.0 && uPersp < 0.5) w.xyz += vN * clamp(0.24 / uPxM - thin, 0.0, 0.03); // wires, ropes, aerials: never thinner than 0.45 pixels, or four samples a pixel miss them here and there and they turn into dots
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const SOLID_FRAG = /* glsl */`
uniform sampler2DArray uSolid; uniform vec4 uLay[80]; // roughness, metalness, relief (m), snow holds
#if !defined(CUT) && !defined(FOLDS)
const vec3 GR[80] = vec3[80](GRAIN); // grain close up: layer, strength, how many times finer
#endif
in vec3 vW, vN; in vec2 vUv; centroid in vec4 vC; flat in float vL; in vec4 vX;
#ifdef INST
flat in vec4 vT;
#endif
#ifdef FOLDS
uniform sampler2DArray uFold; uniform float uPxM; in vec4 vS; // layer 0: creases, hanging folds, threads, blotches; layer 1: the face (relief, dark marks, red, beard), see art/soldiers/detail.js
#endif
out vec4 outColor;
void main(){
  #ifdef INST
  if (vT.a < 0.996 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= vT.a) discard; // fades in and out as a fine grain
  #endif
  vec4 t = texture(uSolid, vec3(vUv, vL));
  #ifdef CUT
  float ca = t.a;
  #ifdef A2C
  ca = clamp((ca - 0.5) / max(fwidth(ca), 0.08) + 0.5, 0.0, 1.0); if (ca < 0.02) discard; // steps between hole and net, as for the leaves
  #else
  if (ca < 0.5) discard;
  #endif
  #endif
  #if !defined(CUT) && !defined(FOLDS)
  vec3 gr = GR[int(vL + 0.5)], fh = vec3(0.0); vec2 gu = vUv * gr.z + 0.31, gx = dFdx(gu), gy = dFdy(gu); float mg = gr.y * smoothstep(0.55, 1.20, gr.z / 512.0 / max(max(length(gx), length(gy)), 1e-6));
  if (mg > 0.01) { vec4 d = textureGrad(uSolid, vec3(gu, gr.x), gx, gy), q = textureLod(uSolid, vec3(gu, gr.x), 6.0); t.rgb *= mix(vec3(1.0), clamp((d.rgb + 0.02) / (q.rgb + 0.02), 0.4, 1.8), mg); fh = vec3(d.a, textureGrad(uSolid, vec3(gu + gx, gr.x), gx, gy).a, textureGrad(uSolid, vec3(gu + gy, gr.x), gx, gy).a) * uLay[int(gr.x + 0.5)].z * mg; }
  #endif
  #ifdef FOLDS
  bool tape = vC.a > 2.0, skin = abs(vL - L_SKIN) < 0.5, hair = skin && vS.x > 0.5, face = skin && !hair && vS.x > 0.06, cloth = tape || abs(vL - L_CLOTH - 1.5) < 1.6, gear = abs(vL - L_GEAR) < 0.5; float fs = fract(vS.x * 2.0), us = tape ? 1.5625 : cloth ? vS.x < 0.5 ? 1.25 : 0.3125 : 0.9375;
  vec2 fu = vUv * us, fx = dFdx(fu), fy = dFdy(fu); if (face) { vec2 q = vec2(2.7778, 2.5); fu = vUv * q + vec2(0.5, -7.675); fx *= q / us; fy *= q / us; if (abs(fu.x - 0.5) > 0.5 || abs(fu.y - 0.5) > 0.5) fu = vec2(0.02, 0.97); }
  if (tape) { vec2 q = vec2(6.0, 1.5); fu = vUv * q + vS.z * 3.7; fx *= q / us; fy *= q / us; } // pulls along the band
  if (hair) { vec2 q = vec2(4.0, 0.45); fu = vUv * q + vS.z * 3.7; fx *= q / us; fy *= q / us; if (fs < 0.62 * texture(uFold, vec3(vUv * vec2(10.0, 1.4), 0.0)).b + 0.05) discard; } // strands that run to the crown, ragged hairline
  if (tape) { float e = min(vS.x * 2.0, 1.0); if (e < texture(uFold, vec3(vUv.x * 9.0, vS.z * 7.0, 0.0)).a * 0.6 - 0.16) discard; } // torn edge
  vec4 fd = textureGrad(uFold, vec3(fu, face ? 1.0 : 0.0), fx, fy); vec3 fk = cloth ? tape ? vec3(0.0, 0.0024, 0.0009) : vec3(0.0140 * fs, 0.0110 * (1.0 - fs), 0.0013) * mix(0.22, 1.0, smoothstep(0.0, 0.12, fs)) : gear ? vec3(0.0, 0.0030, 0.0009) : face ? vec3(0.0085, 0.0, 0.0) : hair ? vec3(0.0, 0.0, 0.0024) : vec3(0.0); float fh = dot(fd.rgb, fk), fn = face ? max(1.0, 0.0045 / max(max(length(fx), length(fy)), 1e-6)) : 1.0; // fn: never compare heights that are nearer than the grain of the picture
  #endif
  vec3 V = uPersp > 0.5 ? normalize(uCamPos - vW) : uViewDir;
  vec3 N = normalize(vN); if (dot(N, V) < 0.0 && !gl_FrontFacing) N = -N;
  vec4 lay = uLay[int(vL + 0.5)];
  float h = t.a;
  #ifndef CUT
  if (lay.z > 0.0) {
    vec2 dx = dFdx(vUv), dy = dFdy(vUv); float foot = max(dot(dx, dx), dot(dy, dy));
    float k = lay.z * (1.0 - smoothstep(0.0002, 0.003, foot));
    if (k > 0.0005) N = bumpN(N, vW, h, texture(uSolid, vec3(vUv + dx, vL)).a, texture(uSolid, vec3(vUv + dy, vL)).a, k);
    #ifndef FOLDS
    if (mg > 0.01) N = bumpN(N, vW, fh.x, fh.y, fh.z, 1.0);
    #endif
  }
  #endif
  vec4 nz = texture(uNoise, vW.xz * 0.043 + vW.y * 0.031);
  vec3 alb = t.rgb * vC.rgb * vC.rgb; float rough = lay.x, metal = lay.y, clean = step(2.0, vC.a), ao = vC.a - 4.0 * clean;
  #ifdef SKIN
  rough = mix(rough, 0.95, clean); // bands on soldiers are cloth
  #endif
  #ifdef FOLDS
  if (fk.x + fk.y + fk.z > 0.0) {
    N = bumpN(N, vW, fh, mix(fh, dot(textureGrad(uFold, vec3(fu + fx * fn, face ? 1.0 : 0.0), fx, fy).rgb, fk), 1.0 / fn), mix(fh, dot(textureGrad(uFold, vec3(fu + fy * fn, face ? 1.0 : 0.0), fx, fy).rgb, fk), 1.0 / fn), 1.0);
    if (!face) { float w = fh / (fk.x + fk.y + fk.z) - 0.42; alb *= 1.0 + w * (gear ? 0.35 : tape ? 0.45 : hair ? 1.35 : 0.95) * (cloth && !tape ? smoothstep(0.0, 0.12, fs) : 1.0); ao *= clamp(1.0 + w * 0.5, 0.0, 1.0); }
  }
  if (tape) { alb = mix(vec3(dot(alb, vec3(0.3, 0.59, 0.11))), alb, 0.86) * (0.80 + 0.30 * fd.b); alb = mix(alb, uDust * 0.7, vS.w * 0.5 * smoothstep(0.45, 0.95, fd.a)); }
  else if (hair) rough = 0.46;
  else if (skin) {
    alb = mix(alb, vec3(dot(alb, vec3(0.4, 0.45, 0.15))), 0.12) * mix(vec3(0.98, 0.97, 0.96), vec3(0.72, 0.65, 0.60), vS.z * vS.z) * (0.86 + 0.28 * texture(uNoise, vUv * 3.1 + vS.z).g); rough = 0.58;
    if (face) { float r = fd.b * 2.0 - 1.0, b = fd.a * smoothstep(0.15, 0.48, vS.x); alb *= vec3(1.0) + r * vec3(0.06, -0.17, -0.20); alb = mix(alb, vec3(0.052, 0.040, 0.031) * (0.6 + 0.9 * vS.z), b * 0.82); alb *= 1.0 - 0.93 * fd.g; rough += 0.3 * b;
      alb = mix(alb, uDust * 0.42, vS.w * 0.55 * smoothstep(0.42, 0.72, texture(uNoise, vUv * 1.9 + vS.z * 5.3).b)); } // dust and sweat
  }
  if (!tape) { // dust and mud: on boots, shins, knees, elbows and seat, in snow white
    float g = vS.w * smoothstep(0.30, 1.0, vS.y * 1.15 + (fd.a - 0.5) * (face ? 0.0 : 0.85) + (nz.b - 0.5) * 0.5 + (vS.z - 0.5) * 0.3) * step(0.02, vS.y); vec3 mud = mix(uDust * (0.31 + 0.46 * fd.a), uSnowCol * 0.85, uSnow * smoothstep(0.55, 0.95, vS.y));
    alb = mix(alb, mud, g); rough = mix(rough, 0.97, g); metal *= 1.0 - g;
  }
  float away = uPersp > 0.5 ? 0.0 : 1.0 - smoothstep(26.0, 64.0, uPxM), dark = dot(alb, vec3(0.3, 0.6, 0.1)); // 1 from high up, 0 near; how dark the cloth is
  if (away > 0.0 && !tape) alb *= mix(1.0, (gear ? mix(1.0, 0.6, smoothstep(0.03, 0.12, dark)) : cloth ? 1.12 : 1.0) * mix(0.55, 1.0, smoothstep(0.30, 0.90, vC.a)), away); // from high up the parts of a man stay apart: light webbing darker than the uniform, deeper shade between the parts
  dark = 1.0 - smoothstep(0.0, 0.08, dark);
  #endif
  alb *= 0.90 + 0.2 * nz.r;
  // dirt thrown up on the lower parts of vehicles and walls
  float dirt = smoothstep(1.05, 0.1, vX.z + (nz.g - 0.5) * 0.7) * uObjDirt * (1.0 - clean); alb = mix(alb, uDust * (0.75 + 0.5 * h), dirt); metal *= 1.0 - dirt; rough = mix(rough, 0.95, dirt);
  // snow lying on upward faces
  if (uSnow * vX.w > 0.0) { // vX.w = 1: on all of them (houses, parked cars). Less: that share of them, in patches with a crisp edge that ride along, the paint shows in between (vehicles in use)
    vec3 n0 = normalize(vN); float hold = uSnow * lay.w * (1.0 - clean), sn;
    if (vX.w > 0.99) sn = smoothstep(0.55, 0.86, n0.y + (h - 0.5) * 0.35 + (nz.b - 0.5) * 0.5);
    else {
      float v = texture(uNoise, vUv * 1.1 + 0.37).g + (texture(uNoise, vUv * 4.7).r - 0.5) * 0.30 + (h - 0.5) * 0.10 - 0.55 * (1.0 - smoothstep(0.50, 0.93, n0.y)), e = v - mix(0.78, 0.30, vX.w);
      sn = clamp(e / max(fwidth(v), 0.012) + 0.5, 0.0, 1.0); alb *= 1.0 - 0.30 * hold * smoothstep(-0.06, 0.0, e) * (1.0 - sn); // wet rim
      N = bumpN(N, vW, sn, sn + dFdx(sn), sn + dFdy(sn), 0.012 * hold); // the snow is a finger thick
    }
    sn *= hold; alb = mix(alb, uSnowCol, sn); rough = mix(rough, 0.85, sn); metal *= 1.0 - sn; N = normalize(mix(N, n0, sn * 0.7));
  }
  // burnt out
  if (vX.x > 0.0) { float b = smoothstep(0.0, 0.35, vX.x * 1.35 - nz.g * 0.35 - (1.0 - h) * 0.0); vec3 ch = mix(vec3(0.030, 0.027, 0.025), vec3(0.16, 0.085, 0.045), smoothstep(0.52, 0.75, nz.b) * 0.7) * (0.55 + 0.9 * h); alb = mix(alb, ch, b * 0.94); rough = mix(rough, 0.95, b); metal *= 1.0 - b; }
  rough = mix(rough, rough * 0.55, uWet * (1.0 - metal)); alb *= 1.0 - 0.3 * uWet;
  #ifdef FOLDS
  if (uHeat > 0.5) { // thermal picture: skin shines, cloth keeps some of it back, webbing and steel most of it; from further off only the warm shape is left. vT: -(1 + how warm), living enemy, glow of the barrel
    float px = 1.0 / max(min(length(dFdx(vW)), length(dFdy(vW))), 1e-5), far = smoothstep(90.0, 18.0, px), live = 0.0, foe = 0.0, hot = 0.0, m = skin ? hair ? 0.74 : 1.0 : cloth ? 0.80 : gear ? mix(0.36, 0.62, far) : mix(0.24, 0.40, far);
    #ifdef INST
    if (vT.r < -0.5) { live = clamp(-vT.r - 1.0, 0.0, 1.0); foe = vT.g; hot = vT.b; }
    #endif
    m *= (0.74 + 0.26 * max(dot(N, V), 0.0)) * mix(0.82, 1.0, ao); outColor = vec4(max(mix(0.19, m, live), hot * smoothstep(0.28, 0.50, vX.y)), foe * vS.w, 0.0, 1.0); return;
  }
  #endif
  float sh = shadowAt(vW, normalize(vN));
  #ifdef FOLDS
  vec3 col = shade(alb, normalize(N + V * max(0.0, 0.34 - dot(N, V))), V, vW, clamp(rough, 0.08, 1.0), metal, ao, sh, 0.0); // no bright dots along edges that are seen from the side
  #else
  vec3 col = shade(alb, N, V, vW, clamp(rough, 0.08, 1.0), metal, ao, sh, 0.0);
  if (uHeat > 0.5) { // thermal picture: glass shows the cold sky; engine and exhaust, belts and wheels, barrels are as warm as they have worked (thermal.js part()), a wreck glows all over
    float w = vL == GLASS ? 0.05 + 0.12 * col.r : vL == GLASS_LIT ? 0.07 + 0.25 * uLit : col.r;
    #ifdef INST
    if (vT.r < -0.5) { float k = -vT.r, e = k - 1.0, d = length(vec2(vX.y - vT.g, (vX.z - vT.b) * 1.3)); if (k < 2.5) w += e * (0.62 * exp(-d * d * 0.7) + 0.16 * exp(-d * d * 0.12) + (vL == TRACK || vL == RUBBER ? 0.34 : 0.03)); else if (k < 4.5) w += (k - 3.0) * 0.72 * smoothstep(0.3, 1.6, vX.y); else w = mix(w, 1.12, min(k - 5.0, 1.0) * (0.42 + 0.58 * smoothstep(0.30, 0.66, nz.g * 0.6 + nz.b * 0.4))); }
    #endif
    outColor = vec4(w, 0.0, 0.0, 1.0);
    #if defined(CUT) && defined(A2C)
    outColor.a = ca;
    #endif
    return;
  }
  #endif
  #ifdef FOLDS
  { float e = 1.0 - max(dot(N, V), 0.0), nl = dot(N, uSunDir); if (skin && !hair) col += alb * vec3(0.50, 0.21, 0.12) * uSunCol * (0.15 * smoothstep(-0.35, 0.05, nl) * smoothstep(0.6, 0.05, nl) * sh); // light that leaves the skin again beside the edge of the shade
    else if (cloth || gear) col += alb * (uSkyCol + uSunCol * 0.22 * sh) * (0.7 * e * e * e); // fuzz of the cloth
    float shady = 1.0 - clamp(nl * sh * 4.0, 0.0, 1.0); col += ao * (alb * (1.0 - metal) * ((skin ? vec3(dot(uDust, vec3(0.35, 0.45, 0.2))) : uDust) * uSunCol * (uSunDir.y * (0.4 - 0.4 * N.y)) + uSkyCol * ((0.7 + 0.9 * away + 0.5 * dark) * shady)) + uSkyCol * (cloth || gear ? dark * shady * (0.012 + 0.030 * away) : 0.0)); } // against the sun a man is no black figure: light from the sunny ground, more of the sky's, and even black cloth throws some back
  #endif
  if (vL == GLASS_LIT) col += t.rgb * vC.rgb * uLit;
  col += vX.y * (vec3(0.10, 0.12, 0.13) + pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.6);
  outColor = vec4(col, 1.0);
  #if defined(CUT) && defined(A2C)
  outColor.a = ca;
  #endif
}
`;

export const SOLID_DEPTH_FRAG = /* glsl */`
in vec2 vUv; flat in float vL; uniform sampler2DArray uSolid; out vec4 outColor;
void main(){
  #ifdef CUT
  if (texture(uSolid, vec3(vUv, vL)).a < 0.5) discard;
  #endif
  outColor = vec4(1.0);
}
`;
