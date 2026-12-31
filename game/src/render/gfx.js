// Renderer core: shared uniforms, materials, sun shadows, HDR target, ambient occlusion, bloom, grading.
import * as THREE from 'three';
import { SOLID, M, TEAM } from '../art/mats.js';
import { COMMON, LIGHT, SOLID_VERT, SOLID_FRAG, SOLID_DEPTH_FRAG } from './shaders.js';
import { lighter } from './pace.js';
import { Post } from './post.js';

export const LAYER_SHADOW = 1;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), DARK = new THREE.Vector3(1e-5, 1e-5, 1e-5); // never 0: the effects divide by the light of the sun

// Relief depth (m) used for normal mapping, per material; and how well snow sticks to it.
// Grain for the view from close by, laid over a layer where its texels get wider than a pixel: [layer, strength]
const STONE = ['grain_stone', 1], PAINT = ['grain_paint', 1], GRAIN = { plaster: STONE, plaster_cracked: STONE, stucco_old: STONE, mud_plaster: STONE, peeling_green: STONE, peeling_blue: STONE, panel: STONE, panel_stained: STONE, panel_cracked: STONE, concrete: STONE, concrete_broken: STONE, rubble: STONE, brick_red: STONE, brick_white: STONE, stone_wall: STONE, sandstone_block: STONE, roof_slate: STONE, roof_tile: STONE, terracotta_tiles: STONE, roof_terrace: STONE, roof_bitumen: STONE, floor_tile: STONE, checker_tiles: STONE, roof_metal: PAINT, corrugated: PAINT, roof_patched: PAINT, metal_paint: PAINT, camo_west: PAINT, camo_east: PAINT, camo_rebel: PAINT, camo_desert: PAINT, camo_winter: PAINT, carpaint: ['grain_paint', .6], spoil: ['spoil', .8], trench_wall: ['grain_stone', .8] };
const RELIEF = { grain_stone: .0045, grain_paint: .0020, plaster: .012, plaster_cracked: .03, panel: .02, concrete: .012, concrete_broken: .06, brick_red: .02, brick_white: .02, wood_paint: .015, wood_old: .02, wood_new: .012, roof_slate: .06, roof_tile: .06, roof_metal: .03, roof_bitumen: .02,
  corrugated: .05, metal_paint: .004, metal_bare: .004, metal_rust: .012, rubber: .012, track: .04, canvas: .012, sandbag: .11, burlap: .02, hesco: .03, camo_west: .006, camo_east: .006, camo_rebel: .008, camo_desert: .006, camo_winter: .006,
  cloth_west: .008, cloth_east: .008, cloth_rebel: .008, cloth_snow: .008, gear: .01, skin: .002, spoil: .10, trench_wall: .10, duckboard: .05, rubble: .12, bark: .04, bark_birch: .015, hay: .06, floor_wood: .008, floor_tile: .005,
  panel_stained: .02, panel_cracked: .03, stone_wall: .05, roof_patched: .02, roof_snow: .10, roof_terrace: .015, mud_plaster: .04, sandstone_block: .05, terracotta_tiles: .06, stucco_old: .02, copper_green: .015, checker_tiles: .006, peeling_green: .012, peeling_blue: .012, plywood_warm: .01 };
const NOSNOW = new Set(['glass', 'glass_lit', 'track', 'rubber', 'skin', 'cloth_west', 'cloth_east', 'cloth_rebel', 'cloth_snow', 'gear', 'duckboard', 'wallpaper', 'floor_wood', 'floor_tile', 'roof_snow', 'checker_tiles', 'peeling_green', 'peeling_blue', 'plywood_warm']);

export const QUALITY = {
  low:    { shadow: 1536, msaa: 0, ao: 0, bloom: 1, soft: false, scale: 0.8, aniso: 2, grass: 0 },
  medium: { shadow: 2048, msaa: 2, ao: 6, bloom: 1, soft: false, scale: 1, aniso: 4, grass: 0.5 },
  high:   { shadow: 3072, msaa: 4, ao: 10, bloom: 1, soft: true, scale: 1, aniso: 8, grass: 1 },
  ultra:  { shadow: 4096, msaa: 4, ao: 16, bloom: 1, soft: true, scale: 1, aniso: 16, grass: 1.5 },
};

// What every solid thing has in common. Put together once: a material that joined them for itself carried 25 KB of text of its own
const SOLID_V = COMMON + SOLID_VERT + 'void main(){ solidVertex(); }', SOLID_F = COMMON + 'uniform float uObjDirt, uLit;\n' + LIGHT + SOLID_FRAG, SOLID_D = COMMON + SOLID_DEPTH_FRAG, GRAINS = Array.from({ length: 80 }, (_, i) => { const d = GRAIN[SOLID[i]?.[0]]; return `vec3(${(d ? M[d[0]] : 0).toFixed(1)},${(d ? d[1] : 0).toFixed(2)},${(d ? d[0] === SOLID[i][0] ? 3.7 : SOLID[i][1] / SOLID[M[d[0]]][1] : 1).toFixed(3)})`; }).join();

export class Gfx {
  constructor(canvas, { quality = 'high', preserve = false, pixelRatio = Math.min(2, globalThis.devicePixelRatio || 1) } = {}) {
    this.canvas = canvas; this.q = { ...QUALITY[quality] }; this.quality = quality;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: preserve, powerPreference: 'high-performance', depth: false, stencil: false });
    canvas.addEventListener?.('webglcontextrestored', () => { this.loaded = false; this.loading = this.sheets = this._leaf = null; }); /* a card that was lost comes back empty, and the big pictures do not stay in the memory of the computer (textures.js): whoever needs them next fetches them again */
    r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.pixelRatio = pixelRatio; this.scene = new THREE.Scene(); this.fxScene = new THREE.Scene(); this.uiScene = new THREE.Scene();
    for (const s of [this.scene, this.fxScene, this.uiScene]) s.matrixWorldAutoUpdate = true;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
    this.view = { x: 0, y: 0, z: 0, span: 60, yaw: 45, pitch: 35.264 }; // span = metres visible from the top to the bottom of the screen
    this.casters = new Set(); this.sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000); this.sunCam.layers.set(LAYER_SHADOW);
    this.initUniforms(); this.initShadow(); this.post = new Post(this); this.resize();
  }
  initUniforms() {
    const lay = Array.from({ length: 80 }, (_, i) => { const s = SOLID[i]; return s ? new THREE.Vector4(s[2], s[3], RELIEF[s[0]] || 0, NOSNOW.has(s[0]) ? 0 : 1) : new THREE.Vector4(1, 0, 0, 0); });
    const u = (v) => ({ value: v });
    this.U = {
      uSunDir: u(new THREE.Vector3(0.5, 0.7, -0.4).normalize()), uSunCol: u(new THREE.Vector3(3, 2.8, 2.4)), uSkyCol: u(new THREE.Vector3(.6, .75, 1)), uGndCol: u(new THREE.Vector3(.35, .32, .26)),
      uViewDir: u(new THREE.Vector3(0, 1, 0)), uHeat: u(0), uCamPos: u(new THREE.Vector3()), uDust: u(new THREE.Vector3(.28, .22, .14)), uSnowCol: u(new THREE.Vector3(.78, .81, .87)), uPersp: u(0), uTime: u(0), uSnow: u(0), uWet: u(0), uCloud: u(0.35), uExposure: u(1),
      uMap: u(new THREE.Vector4(100, 100, .01, .01)), uShadowM: u(new THREE.Matrix4()), uShadowP: u(new THREE.Vector4(1 / 2048, .0005, .05, 1)), uShadow: u(null), uNoise: u(null), uWind: u(new THREE.Vector2(.88, -.47)),
      uSolid: u(null), uGround: u(null), uLay: u(lay), uRg: u(new Float32Array(32).fill(1)), uLit: u(0), uPxM: u(20), uTeams: u(TEAM.map(c => new THREE.Vector3(...c))),
      // written by render/fx: short-lived lights of explosions and fires (position, 1/radius^2; colour), and the shadow that smoke casts
      uFxN: u(0), uFxP: u(Array.from({ length: 8 }, () => new THREE.Vector4())), uFxC: u(Array.from({ length: 8 }, () => new THREE.Vector3())), uSmokeSh: u(null),
    };
    const wh = this.U.uSmokeSh.value = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); wh.needsUpdate = true;
    // tiling smooth noise, 4 independent channels
    const n = 256, d = new Uint8Array(n * n * 4); let s = 1234567;
    const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    for (let c = 0; c < 4; c++) {
      const acc = new Float32Array(n * n); let amp = 1, tot = 0;
      for (let f = c === 3 ? 32 : 4; f <= 128; f *= 2) {
        const g = new Float32Array(f * f).map(rnd);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * f, Y = y / n * f, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, u1 = a * a * (3 - 2 * a), v1 = b * b * (3 - 2 * b), G = (p, q) => g[(p % f) + (q % f) * f]; acc[y * n + x] += amp * ((G(i, j) * (1 - u1) + G(i + 1, j) * u1) * (1 - v1) + (G(i, j + 1) * (1 - u1) + G(i + 1, j + 1) * u1) * v1); }
        tot += amp; amp *= 0.55;
      }
      let lo = 9, hi = -9; for (const v of acc) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      for (let i = 0; i < n * n; i++) d[i * 4 + c] = clamp((acc[i] - lo) / (hi - lo), 0, 1) * 255;
    }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.U.uNoise.value = t;
  }
  initShadow() {
    this.shadowRT?.dispose(); const n = Math.min(this.q.shadow, this.renderer.capabilities.maxTextureSize);
    const dt = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(n, n, { depthTexture: dt, format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.U.uShadow.value = dt; this.shadowN = n;
  }
  // Size in CSS pixels. The picture gets whole pixels of the screen and stands on the page in exactly their size: at 125 or 150 % scaling it would otherwise be stretched by a part of a pixel and soft everywhere
  resize(w, h) {
    const c = this.canvas, y = c.style || {}, R = this.pixelRatio; if (w === undefined) { y.width = y.height = ''; w = c.clientWidth || c.width; h = c.clientHeight || c.height; } const up = n => Math.max(2, Math.ceil(n * R - .01)), W = up(w), H = up(h); /* rounded up: the browser reports whole CSS pixels, and one pixel too few would leave a dark line at the rim */
    this.w = W / R; this.h = H / R; this.renderer.setPixelRatio(R); this.renderer.setSize((W + .01) / R, (H + .01) / R, false); /* three.js cuts off fractions */ y.width = this.w + 'px'; y.height = this.h + 'px';
    this.post.resize(Math.round(W * this.q.scale), Math.round(H * this.q.scale));
  }
  setQuality(name) { this.configure({ quality: name }); }
  // Values of the settings page (ui/settings.js video()). Rebuilds only what changes; true = materials have to be made again (antialiasing, soft shadows)
  configure({ quality = this.quality, scale = 1, shadows = 'high', msaa, grass } = {}) {
    const B = QUALITY[quality] || QUALITY.high, o = this.q, q = { ...B, scale: B.scale * scale, shadow: shadows === 'off' ? 256 : shadows === 'low' ? Math.min(B.shadow, 1536) : shadows === 'medium' ? Math.min(B.shadow, 2048) : B.shadow, noShadow: shadows === 'off', msaa: msaa ?? B.msaa, grass: grass === undefined ? B.grass : grass * (B.grass || .25) }; this.quality = quality; this.full = q; return this.take(lighter(q, this.eased || 0), o);
  }
  // Machines that cannot keep up get a lighter picture while they play (pace.js decides): n = 0 everything that is set .. TOP. Changes nothing that would need new materials, so there is no hitch
  ease(n) { if (n === (this.eased || 0)) return; this.eased = n; this.take(lighter(this.full || this.q, n), this.q); }
  // Soft shadows and the smooth edges of nets are written into the shaders themselves: after configure() said true everything that is there gets them anew. more: materials that stand in no scene yet. Plants do it themselves (foliage.js)
  remake(more = []) {
    const { soft, msaa } = this.q, L = new Set(more); for (const s of [this.scene, this.fxScene, this.uiScene]) s.traverse(o => { for (const m of [o.material].flat()) L.add(m); });
    for (const m of L) if (m?.lit) { const d = m.defines; if (soft) d.SOFT_SHADOW = 1; else delete d.SOFT_SHADOW; if (d.CUT) { if (msaa) d.A2C = 1; else delete d.A2C; m.alphaToCoverage = msaa > 0; } m.needsUpdate = true; }
  }
  take(q, o) { this.q = q; this.still = null; if (q.shadow !== o.shadow) this.initShadow(); if (q.msaa !== o.msaa) this.post.rebuild(); this.resize(this.w, this.h); return q.msaa > 0 !== o.msaa > 0 || q.soft !== o.soft; }

  // --- materials ---------------------------------------------------------------------------------------------------
  // Solid model material. inst: instanced with iP/iQ/iT; pivot: moving wheels/rotors; skin: animated soldiers; cut: alpha-tested nets. share: whoever asks for the same gets the same one; it stays until the battle is over (sweep), so nobody disposes it himself
  solid({ inst = false, pivot = false, skin = null, cut = false, dirt = 0.0, snow = 1, double = false, paint = M.camo_west, share = false } = {}) {
    const key = share && [inst, pivot, cut, dirt, snow, double, paint].join(), L = this.shared ||= new Map(), old = key && L.get(key); if (old && this.mats.has(old)) return old;
    const defines = { GLASS_LIT: M.glass_lit.toFixed(1), GLASS: M.glass.toFixed(1), TRACK: M.track.toFixed(1), RUBBER: M.rubber.toFixed(1), PLASTIC: M.plastic.toFixed(1), GRAIN: GRAINS }; if (inst) defines.INST = 1; if (pivot) defines.PIVOT = 1; if (skin) defines.SKIN = 1; if (cut) { defines.CUT = 1; if (this.q.msaa) defines.A2C = 1; } if (this.q.soft) defines.SOFT_SHADOW = 1;
    const uniforms = { ...this.U, uObjP: { value: new THREE.Vector4(paint, 0, 0, snow) }, uObjDirt: { value: dirt }, uTeam: { value: new THREE.Vector3(...TEAM[4]) } }; if (skin) uniforms.uAnim = { value: skin };
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines, uniforms, vertexShader: SOLID_V, fragmentShader: SOLID_F, side: double || cut ? THREE.DoubleSide : THREE.FrontSide });
    m.lit = 1; if (cut && this.q.msaa) m.alphaToCoverage = true;
    m.depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines, uniforms, vertexShader: SOLID_V, fragmentShader: SOLID_D, side: double || cut ? THREE.DoubleSide : THREE.FrontSide });
    if (key) L.set(key, m); return this.keep(m);
  }
  // Any other lit surface: own vertex/fragment code with the shared helpers in scope.
  custom({ vertex, fragment, depthFragment = null, defines = {}, uniforms = {}, side = THREE.FrontSide, transparent = false, depthWrite = true, blending, premultipliedAlpha = false, polygonOffset = 0, light = true, a2c = false }) {
    const d = { ...defines }; if (this.q.soft) d.SOFT_SHADOW = 1; const un = { ...this.U, ...uniforms };
    const o = { glslVersion: THREE.GLSL3, defines: d, uniforms: un, side, transparent, depthWrite, premultipliedAlpha }; if (blending !== undefined) o.blending = blending;
    if (polygonOffset) { o.polygonOffset = true; o.polygonOffsetFactor = polygonOffset; o.polygonOffsetUnits = polygonOffset; }
    const m = new THREE.ShaderMaterial({ ...o, vertexShader: COMMON + vertex, fragmentShader: COMMON + (light ? LIGHT : '') + fragment }); if (light) m.lit = 1; if (a2c && this.q.msaa) m.alphaToCoverage = true;
    if (depthFragment) m.depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, defines: d, uniforms: un, side, vertexShader: COMMON + vertex, fragmentShader: COMMON + depthFragment });
    return this.keep(m);
  }
  // three.js never lets go of a material that was not disposed, nor of anything its pictures and numbers lead to, in the end the whole battle. So each one is written down here, and what nobody gave back goes with sweep() when the battle is over. Who makes a material himself hands it to keep()
  keep(m) { const L = this.mats ||= new Set(); L.add(m); m.addEventListener('dispose', () => L.delete(m)); return m; }
  sweep(more = []) { for (const m of [...this.mats || [], ...more]) { m.depth?.dispose(); m.dispose(); } this.renderer.renderLists.dispose(); /* the things of the last picture */ }
  // Mesh that casts shadows (its material must have .depth).
  cast(mesh) { mesh.layers.enable(LAYER_SHADOW); this.casters.add(mesh); return mesh; }
  uncast(mesh) { this.casters.delete(mesh); }
  geometry(model) {
    const a = model.arrays ? model.arrays() : model, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(a.col, 4, true)); g.setAttribute('aLay', new THREE.BufferAttribute(a.lay, 1, false));
    if (a.piv) g.setAttribute('aPiv', new THREE.BufferAttribute(a.piv, 4)); if (a.bone) g.setAttribute('aBone', new THREE.BufferAttribute(a.bone, 3));
    g.setIndex(new THREE.BufferAttribute(a.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  // Instanced batch of one model part. Write matrices with setMatrixAt and set iP/iQ/iT, then .commit(count).
  batch(model, capacity, opts = {}) {
    const g = this.geometry(model), a = model.arrays ? model : model, mat = opts.material || this.solid({ inst: true, pivot: !!g.attributes.aPiv, ...opts }), mesh = new THREE.InstancedMesh(g, mat, capacity);
    for (const n of ['iP', 'iQ', 'iT']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4).fill(n === 'iT' ? 1 : 0), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); } // iT = 1: no tint, opaque
    if (opts.skin) { const b = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAn', b); }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.cap = capacity;
    mesh.commit = n => { mesh.count = n; mesh.visible = n > 0; if (!n) return; for (const at of [mesh.instanceMatrix, g.attributes.iP, g.attributes.iQ, g.attributes.iT, g.attributes.iAn]) if (at) { at.clearUpdateRanges(); at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; } };
    if (opts.shadow !== false) this.cast(mesh); return mesh;
  }

  // --- camera ------------------------------------------------------------------------------------------------------
  // Isometric camera looking at a ground point. yaw 45 + n*90 degrees.
  setView(v) { Object.assign(this.view, v); this.updateCamera(); }
  updateCamera() {
    const v = this.view, asp = this.w / this.h, c = this.camera, p = v.pitch * Math.PI / 180, a = v.yaw * Math.PI / 180;
    const dir = new THREE.Vector3(Math.cos(a) * Math.cos(p), Math.sin(p), Math.sin(a) * Math.cos(p)); this.viewDir = dir;
    if (this.fpv) return; // first-person camera set from outside
    c.top = v.span / 2; c.bottom = -v.span / 2; c.right = v.span / 2 * asp; c.left = -c.right; c.near = 1; c.far = 2600;
    c.position.set(v.x + dir.x * 1300, v.y + dir.y * 1300, v.z + dir.z * 1300); c.up.set(0, 1, 0); c.lookAt(v.x, v.y, v.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
    this.U.uViewDir.value.copy(dir); this.U.uCamPos.value.copy(c.position); this.U.uPersp.value = 0; this.U.uPxM.value = this.h * this.pixelRatio / v.span;
  }
  get activeCamera() { return this.fpv || this.camera; }
  // Fire, smoke and dust, drawn over everything else. In the thermal picture no light falls on them: warm is what burns by itself, not a thin rim of dust in the evening sun (shaders.js warmFx)
  effects(cam) {
    const U = this.U, L = [U.uSunCol, U.uSkyCol, U.uGndCol], was = L.map(u => u.value), n = U.uFxN.value; if (U.uHeat.value > .5) { for (const u of L) u.value = DARK; U.uFxN.value = 0; }
    try { this.renderer.render(this.fxScene, cam); } finally { L.forEach((u, i) => u.value = was[i]); U.uFxN.value = n; }
  }
  // Screen pixel -> point on the horizontal plane at height y.
  pick(sx, sy, y = 0) {
    const c = this.camera, nx = sx / this.w * 2 - 1, ny = 1 - sy / this.h * 2, o = new THREE.Vector3(nx, ny, -1).unproject(c), d = this.viewDir; const t = (o.y - y) / d.y; return { x: o.x - d.x * t, z: o.z - d.z * t };
  }
  project(x, y, z, out = {}) { const p = (this._pv ||= new THREE.Vector3()).set(x, y, z).project(this.camera); out.x = (p.x * .5 + .5) * this.w; out.y = (.5 - p.y * .5) * this.h; return out; }

  // --- light -------------------------------------------------------------------------------------------------------
  // el/az in degrees, colours linear HDR.
  setLight({ az = 215, el = 42, sun = [3.4, 3.0, 2.45], sky = [.62, .74, .98], ground = [.30, .27, .21], cloud = .35, exposure = 1, lit = 0, snow, dust, wet } = {}) {
    const U = this.U, e = el * Math.PI / 180, a = az * Math.PI / 180; U.uSunDir.value.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    U.uSunCol.value.set(...sun); U.uSkyCol.value.set(...sky); U.uGndCol.value.set(...ground); U.uCloud.value = cloud; U.uExposure.value = exposure; U.uLit.value = lit;
    if (snow !== undefined) U.uSnow.value = snow; if (dust) U.uDust.value.set(...dust); if (wet !== undefined) U.uWet.value = wet;
  }
  // What the screen shows, seen from the sun: middle and half size of the box across (x) and along (y) the light. Rays through 7 x 7 points of the screen look for the ground (landAt: height at x, z); the box holds everything from 4 m below it to `tall` metres above it. As small as possible, so that shadows are sharp.
  shadowBox(v, hw, hh, xAx, yAx) {
    const e = this.viewDir, h = Math.hypot(e.x, e.z), c = e.x / h, s = e.z / h, ax = e.dot(xAx) / e.y, ay = e.dot(yAx) / e.y, tall = Math.min(34, Math.max(18, v.span * .7)); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const p = hw * i / 3, q = hh * j / 3, x = v.x + s * p + c * q, z = v.z - c * p + s * q, m = x * xAx.x + v.y * xAx.y + z * xAx.z, n = x * yAx.x + v.y * yAx.y + z * yAx.z; let g = 63, t = -63;
      while (g > -63 && (t = this.landAt(x + e.x * g / e.y, z + e.z * g / e.y) - v.y) <= g) g -= 3; g = Math.min(g + 3, t);
      for (const y of [g - 4, g + tall]) { x0 = Math.min(x0, m + ax * y); x1 = Math.max(x1, m + ax * y); y0 = Math.min(y0, n + ay * y); y1 = Math.max(y1, n + ay * y); }
    }
    const B = this.sunBox ||= [0, 0], fit = (k, d) => { d = d / 2 + .5 + v.span * .01; if (d > B[k] || d < B[k] * .86) B[k] = Math.pow(1.06, Math.ceil(Math.log(d) / Math.log(1.06))); return B[k]; }; // keeps its size while the view only slides along, otherwise edges would shimmer
    return [(x0 + x1) / 2, (y0 + y1) / 2, fit(0, x1 - x0), fit(1, y1 - y0)];
  }
  renderShadow() {
    const B = this.fpv && this.fpvBox, v = this.fpv ? { x: B ? B.x : this.fpv.position.x, y: 0, z: B ? B.z : this.fpv.position.z, span: 260 } : this.view, asp = this.w / this.h, L = this.U.uSunDir.value, s = this.sunCam, p = (this.view.pitch) * Math.PI / 180;
    // ground footprint of the screen, seen from the sun
    const hw = v.span * asp / 2, hh = v.span / 2 / Math.sin(p), tall = 34; let ext = this.fpv ? B ? B.ext : 160 /* fpvBox: a camera high up needs its shadows where it looks (dronecam.js) */ : Math.hypot(hw, hh) + tall / Math.tan(Math.max(.25, Math.asin(L.y))) * .5 + 4;
    ext = Math.pow(1.06, Math.ceil(Math.log(ext) / Math.log(1.06)));
    const look = new THREE.Vector3(v.x, v.y, v.z), zAx = L.clone(), xAx = new THREE.Vector3(0, 1, 0).cross(zAx).normalize(), yAx = zAx.clone().cross(xAx), [mx, my, ex, ey] = this.fpv?.lit ? this.fpv.lit(xAx, yAx) /* scopecam.js: the ground in the lens */ : this.fpv || !this.landAt ? [look.dot(xAx), look.dot(yAx), ext, ext] : this.shadowBox(v, hw, hh, xAx, yAx), tx = 2 * ex / this.shadowN, ty = 2 * ey / this.shadowN, tm = Math.max(tx, ty);
    s.left = -ex; s.right = ex; s.bottom = -ey; s.top = ey; s.near = 1; s.far = 2000;
    const a = Math.round(mx / tx) * tx, b = Math.round(my / ty) * ty, c = look.dot(zAx);
    look.set(0, 0, 0).addScaledVector(xAx, a).addScaledVector(yAx, b).addScaledVector(zAx, c);
    s.position.copy(look).addScaledVector(L, 1000); s.up.set(0, 1, 0); s.lookAt(look); s.updateProjectionMatrix(); s.updateMatrixWorld();
    this.U.uShadowM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(s.projectionMatrix).multiply(s.matrixWorldInverse);
    const w = this.U.uShadowP.value; w.x = 1 / this.shadowN * (this.q.soft ? 1.1 : 1); w.y = (0.04 + tm * 1.6) / (s.far - s.near); w.z = 0.02 + tm * 0.9;
    const r = this.renderer, swapped = [];
    r.setRenderTarget(this.shadowRT); r.setClearColor(0xffffff, 1); if (this.q.noShadow) { if (!this.empty) { r.clear(true, true, false); this.empty = true; } return; } this.empty = false;
    for (const m of this.casters) { const mat = m.material; if (mat.depth && m.visible) { swapped.push(m, mat); m.material = mat.depth; } }
    r.clear(true, true, false);
    const st = this.U.uShadow.value; this.U.uShadow.value = null; r.render(this.scene, s); this.U.uShadow.value = st;
    for (let i = 0; i < swapped.length; i += 2) swapped[i].material = swapped[i + 1];
  }
  render(dt = 0.016) {
    this.U.uTime.value += dt; this.renderer.info.reset(); this.updateCamera(); const v = this.view, k = this.q.still && !this.fpv ? v.x + ' ' + v.z + ' ' + v.span + ' ' + v.yaw : ''; if (k && k === this.still) this.still = ''; /* a picture that stands still gets new shadows every other time */ else { this.renderShadow(); this.still = k; } this.onShadow?.(); this.post.render(dt);
  }
}
