// Renderer, textures, materials and the greeble kit shared by every other file
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
export { THREE, mergeGeometries };

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2;
export const cl = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const TOUCH = matchMedia('(pointer:coarse)').matches || !!window.__TOUCH;
export function rng(s) { return () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0), ((s ^ s >>> 14) >>> 0) / 4294967296); }
const R0 = rng(77);

// ---------- quality ----------
let q0 = null; try { q0 = localStorage.getItem('elr_q'); } catch (e) { }
export const Q = { name: window.__Q || q0 || (TOUCH ? 'low' : 'high') };
export const QS = { low: { pr: .8, sm: 1024, vol: 10, ao: 6, msaa: 0, refl: 0, grass: 2500, pom: 0 }, high: { pr: 1.25, sm: 2048, vol: 22, ao: 10, msaa: 4, refl: .5, grass: 14000, pom: 14 }, ultra: { pr: 2, sm: 4096, vol: 40, ao: 16, msaa: 4, refl: .75, grass: 26000, pom: 28 } };
export const q = () => QS[Q.name] || QS.high;

export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, .04, 1400); camera.rotation.order = 'YXZ'; scene.add(camera);
export const U = { t: { value: 0 }, game: { value: 0 }, paint: { value: 60 }, wind: { value: 1 }, sunD: { value: new THREE.Vector3(-.74, .5, .45).normalize() }, sunC: { value: new THREE.Color(1, .65, .35) }, fogC: { value: new THREE.Color(.69, .46, .31) }, fogD: { value: .0021 }, amb: { value: new THREE.Color(.41, .47, .55) }, night: { value: 0 }, wet: { value: 0 }, rain: { value: 0 }, cut: { value: 0 }, fan: { value: new THREE.Vector4(0, 0, 0, 0) }, flap: { value: 0 }, surf: { value: new THREE.Vector3() } };

// ---------- canvas textures ----------
export function cv(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
export function tex(c, srgb = true, rep) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.repeat.set(rep[0], rep[1]); return t; }
export function normalFrom(c, k = 2) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data, o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'), im = g.createImageData(w, h), d = im.data, H = (x, y) => s[(((y + h) % h) * w + (x + w) % w) * 4];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (H(x - 1, y) - H(x + 1, y)) / 255 * k, dy = (H(x, y + 1) - H(x, y - 1)) / 255 * k, l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4; d[i] = (dx * l * .5 + .5) * 255; d[i + 1] = (dy * l * .5 + .5) * 255; d[i + 2] = (l * .5 + .5) * 255; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return tex(o, false);
}
// tiling value noise, a few octaves
export function noiseField(n, oct, seed, base = 4) {
  const r = rng(seed), out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) { const f = base << o, g = Float32Array.from({ length: f * f }, r); tot += amp; for (let y = 0; y < n; y++) { const fy = y / n * f, y0 = fy | 0, ty = ss(0, 1, fy - y0), y1 = (y0 + 1) % f; for (let x = 0; x < n; x++) { const fx = x / n * f, x0 = fx | 0, tx = ss(0, 1, fx - x0), x1 = (x0 + 1) % f; out[y * n + x] += amp * mix(mix(g[y0 * f + x0], g[y0 * f + x1], tx), mix(g[y1 * f + x0], g[y1 * f + x1], tx), ty); } } amp *= .5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
// one shared "wear" texture: R blotches, G scratches, B fine grain, A streaks
const N0 = noiseField(512, 6, 11), N1 = noiseField(512, 4, 23, 32), N2 = noiseField(512, 3, 5, 3);
export const wearTex = (() => {
  const sc = cv(512, 512, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { const x = R0() * w, y = R0() * w, a = R0() * TAU, l = 6 + R0() ** 3 * 150; g.strokeStyle = `rgba(255,255,255,${.1 + R0() * .6})`; g.lineWidth = .4 + R0() * .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }).getContext('2d').getImageData(0, 0, 512, 512).data;
  const d = new Uint8Array(512 * 512 * 4); for (let i = 0; i < 512 * 512; i++) { const x = i % 512, y = i >> 9; d[i * 4] = cl((N0[i] - .25) * 2, 0, 1) * 255; d[i * 4 + 1] = sc[i * 4]; d[i * 4 + 2] = N1[i] * 255; d[i * 4 + 3] = cl((N2[i] - .3) * 2.4, 0, 1) * 255; }
  const t = new THREE.DataTexture(d, 512, 512); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
export const fieldCanvas = (f, n, map) => cv(n, n, (g) => { const im = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const c = map(f[i], i % n, i / n | 0); im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
export const noiseA = N0, noiseB = N1;
// fine directional brushing for machined metal
const brushC = cv(512, 512, (g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 5200; i++) { const v = R0() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.fillRect(R0() * w - 80, R0() * w, 60 + R0() * 400, R0() < .8 ? 1 : 2); } });
export const brushN = normalFrom(brushC, .5), brushR = tex(brushC, false);

// ---------- files ----------
const tl = new THREE.TextureLoader(); export const loads = { n: 0, d: 0 };
const url = p => new URL(p, import.meta.url).href;
function T(n, srgb) { loads.n++; const t = tl.load(url('assets/' + n + '.webp'), () => loads.d++, undefined, () => loads.d++); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
export function loadGLB(p) { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l.loadAsync(url(p)); }

// ---------- material patches ----------
// wear: world-space grime and roughness breakup. pom: parallax occlusion relief from the height (AO) channel.
const WV = `varying vec3 vWp; varying vec3 vWn;`;
export function patch(m, o = {}) {
  m.userData.p = o; const key = JSON.stringify([o.wear, o.scr, !!o.pom, o.tag, o.local]);
  m.customProgramCacheKey = () => key + Q.name; const prev = o.more;
  m.onBeforeCompile = s => {
    s.uniforms.wearT = { value: wearTex }; s.uniforms.uT = U.t; if (o.uniforms) Object.assign(s.uniforms, o.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + WV + (o.vhead || '')).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp=vec4(transformed,1.); vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
        ${o.local ? '' : 'wp=instanceMatrix*wp;'} wn=mat3(instanceMatrix)*wn;
      #endif
      vWp=${o.local ? 'transformed' : '(modelMatrix*wp).xyz'}; vWn=${o.local ? 'objectNormal' : 'normalize(mat3(modelMatrix)*wn)'}; }`);
    if (o.vert) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vert);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WV + ` uniform sampler2D wearT; uniform float uT; vec4 gW;
      vec4 tri(float k){ vec3 b=pow(abs(vWn)+1e-4,vec3(4.)); b/=b.x+b.y+b.z; return texture2D(wearT,vWp.zy*k)*b.x+texture2D(wearT,vWp.xz*k)*b.y+texture2D(wearT,vWp.xy*k)*b.z; }` + (o.fhead || ''));
    if (o.pom && q().pom) {
      f = f.replace('void main() {', `vec2 pomUv(vec2 uv){ vec3 N=normalize(vNormal); vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 T=q1.yzx*0.; vec3 q1p=cross(q1,N),q0p=cross(N,q0); T=q1p*s0.x+q0p*s1.x; vec3 B=q1p*s0.y+q0p*s1.y; float det=max(dot(T,T),dot(B,B)); float sc=det==0.?0.:1./sqrt(det); vec3 v=normalize(vViewPosition);
          float dist=length(vViewPosition); float fade=1.-smoothstep(9.,16.,dist); if(fade<=0.) return uv; vec3 tv=vec3(dot(v,T)*sc,dot(v,B)*sc,dot(v,N)); tv.z=max(tv.z,.18); float L=${(o.pom).toFixed(4)}*fade*length(s0)/max(length(q0),1e-6);
          const int N_=${q().pom}; vec2 dl=-tv.xy/tv.z*L/float(N_); float h=1.,st=1./float(N_); vec2 u=uv; float s=textureGrad(aoMap,u,s0,s1).r,ps=s; for(int i=0;i<N_;i++){ if(s>=h) break; ps=s; h-=st; u+=dl; s=textureGrad(aoMap,u,s0,s1).r; } float a=s-h,b=(h+st)-ps; return u-dl*clamp(a/max(a+b,1e-4),0.,1.); }
        void main() { vec2 pUv=pomUv(vMapUv);
        #define vMapUv pUv
        #define vNormalMapUv pUv
        #define vAoMapUv pUv
        #define vRoughnessMapUv pUv`);
    }
    f = f.replace('#include <color_fragment>', `#include <color_fragment>\n gW=tri(${(o.scale || .35).toFixed(3)}); ${o.wear ? `{ float g=smoothstep(.35,.85,gW.r*.75+gW.a*.35); diffuseColor.rgb*=mix(1.,.45,g*${o.wear.toFixed(3)}); }` : ''} ${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(gW.r-.5)*${((o.wear || .2) * .5).toFixed(3)}+gW.b*.06-.03+gW.g*${(o.scr || 0).toFixed(3)},.03,1.); ${o.rough || ''}`);
    if (o.metal) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + o.metal);
    if (o.normal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emis) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis);
    if (o.start) f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + o.start);
    s.fragmentShader = f; m.userData.sh = s; if (prev) prev(s);
  }; return m;
}
const ph = p => new THREE.MeshPhysicalMaterial(p), st = p => new THREE.MeshStandardMaterial(p);
const pbr = (n, rep, o = {}, po = {}) => { const a = T(n + '_0', true), b = T(n + '_1'), c = T(n + '_2');[a, b, c].forEach(t => t.repeat.set(rep[0], rep[1])); return patch(st({ map: a, normalMap: b, aoMap: c, roughnessMap: c, vertexColors: true, ...o }), { wear: .25, ...po }); };
// painted steel whose paint is worn back to bare metal along scratches
const painted = (p, o = {}) => patch(ph({ vertexColors: true, roughness: .42, metalness: 0, clearcoat: .35, clearcoatRoughness: .3, ...p }), { wear: .5, scr: .1, scale: .7, tag: 'paint', fhead: 'float gCh;', color: 'gCh=smoothstep(.80,.9,gW.r*.5+gW.b*.45+gW.g*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.32,.31),gCh);', metal: 'metalnessFactor=max(metalnessFactor,gCh*.9);', rough: 'roughnessFactor=mix(roughnessFactor,.38,gCh);', ...o });
export const M = {
  // anisotropic bare metals: highlights stretch across the grain
  steel: patch(ph({ color: 0xb9bcc0, metalness: 1, roughness: .34, anisotropy: .78, normalMap: brushN, normalScale: new THREE.Vector2(.22, .22), vertexColors: true }), { wear: .35, scr: .12, scale: .9 }),
  titan: patch(ph({ color: 0x9c9fa8, metalness: 1, roughness: .27, anisotropy: .85, normalMap: brushN, normalScale: new THREE.Vector2(.18, .18), vertexColors: true }), { wear: .2, scr: .1, scale: 1.3, tag: 'ti' }),
  dark: patch(ph({ color: 0x3c3e43, metalness: .9, roughness: .46, anisotropy: .4, vertexColors: true }), { wear: .5, scr: .15, scale: 1.1 }),
  chrome: patch(ph({ color: 0xe8eaee, metalness: 1, roughness: .07, anisotropy: .5, vertexColors: true }), { wear: .1, scr: .05 }),
  brass: patch(ph({ color: 0xc79a4a, metalness: 1, roughness: .3, anisotropy: .6, vertexColors: true }), { wear: .4 }),
  paint: painted({}), rust: patch(st({ color: 0xffffff, roughness: .85, metalness: .25, vertexColors: true }), { wear: .7, scale: .5, tag: 'rust', color: 'diffuseColor.rgb=mix(diffuseColor.rgb*.8,vec3(.30,.115,.045)*(0.6+gW.b*.9),smoothstep(.50,.86,gW.r+gW.b*.3-.1)*.85);' }),
  rubber: patch(st({ color: 0x17171a, roughness: .86, vertexColors: true }), { wear: .3, scr: .1, scale: 1.6 }),
  plastic: patch(st({ color: 0xffffff, roughness: .5, vertexColors: true }), { wear: .2, scale: 1 }),
  primer: patch(ph({ color: 0x8f9d4f, roughness: .55, metalness: .1, vertexColors: true }), { wear: .28, scr: .15, scale: 1.2, tag: 'prim' }),
  glass: ph({ color: 0x0c1216, roughness: .04, metalness: 0, clearcoat: 1, transparent: true, opacity: .42, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
  clear: ph({ color: 0x8fa09c, roughness: .03, metalness: 0, transparent: true, opacity: .1, side: THREE.DoubleSide, depthWrite: false }),
  pane: patch(ph({ color: 0x0b1014, roughness: .05, metalness: .1, clearcoat: 1, envMapIntensity: 1.5 }), { wear: 0, tag: 'pane', uniforms: { uN: U.night }, fhead: 'uniform float uN;', emis: '{ vec3 c_=floor(vWp/vec3(2.6,2.8,2.6)+.5); float h_=fract(sin(dot(c_,vec3(12.9,78.2,37.7)))*43758.5); float y_=fract(vWp.y*.36); totalEmissiveRadiance+=vec3(1.,.55,.2)*uN*step(.38,h_)*(.45+.5*h_)*(.75+.4*gW.r)*1.5; }' }),
  lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.6) }), red: new THREE.MeshBasicMaterial({ color: new THREE.Color(7, .5, .2) }), green: new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 5, 1.2) }),
  brick: pbr('brickr', [.62, .62], {}, { pom: .035, wear: .3 }), brickw: pbr('brickw', [.42, .42], {}, { pom: .03, wear: .35 }), conc: pbr('concw', [.3, .3], {}, { pom: .02, wear: .45 }), stone: pbr('stone', [.5, .5]), wood: pbr('wood', [.5, .5], {}, { wear: .5 }), oak: pbr('oak', [.5, .5], {}, { wear: .4 }), plaster: pbr('plaster', [.3, .3], {}, { wear: .5 }), leather: pbr('leather', [2, 2], {}, { wear: .2 }), soil: pbr('concf', [.3, .3]),
  tile: patch(st({ color: 0xffffff, roughness: .8, vertexColors: true }), { wear: .6, scale: .6 })
};
M.hay = patch(new THREE.MeshStandardMaterial({ color: 0xc9a75c, roughness: .95, map: (() => { const t = brushR.clone(); t.repeat.set(1, 2.5); t.needsUpdate = true; return t; })(), normalMap: (() => { const t = brushN.clone(); t.repeat.set(1, 2.5); return t; })(), normalScale: new THREE.Vector2(2.4, 2.4), vertexColors: true }), { wear: .5, scale: .8, tag: 'hay' });
// same materials, but lit by the hangar's own captured light
export const IN = {}; for (const k in M) { const m = M[k].clone(); if (M[k].userData.p) { patch(m, M[k].userData.p); } IN[k] = m; }
IN.lamp = M.lamp; IN.red = M.red; IN.green = M.green;

// ---------- geometry ----------
const ctmp = new THREE.Color();
export function prep(g, col) { const keep = col === null && g.attributes.color ? g.attributes.color : null; g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.morphAttributes = {}; if (keep) { g.setAttribute('color', keep); return g; } const n = g.attributes.position.count, c = new Float32Array(n * 3); ctmp.set(col ?? 0xffffff); for (let i = 0; i < n; i++) { c[i * 3] = ctmp.r; c[i * 3 + 1] = ctmp.g; c[i * 3 + 2] = ctmp.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
// softened box in 44 triangles: 24 corner points, with normals that blend across each narrow edge
const CI = (() => { const id = (x, y, z, f) => ((x > 0 ? 4 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 1 : 0)) * 3 + f, t = [], S2 = [-1, 1], tri = (a, b, c, n) => t.push([a, b, c, n]); const quad = (a, b, c, d, n) => { tri(a, b, c, n); tri(a, c, d, n); };
  for (const s of S2) { quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0), [s, 0, 0]); quad(id(-1, s, -1, 1), id(-1, s, 1, 1), id(1, s, 1, 1), id(1, s, -1, 1), [0, s, 0]); quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2), [0, 0, s]); }
  for (const a of S2) for (const b of S2) { quad(id(-1, a, b, 1), id(1, a, b, 1), id(1, a, b, 2), id(-1, a, b, 2), [0, a, b]); quad(id(a, -1, b, 0), id(a, 1, b, 0), id(a, 1, b, 2), id(a, -1, b, 2), [a, 0, b]); quad(id(a, b, -1, 0), id(a, b, 1, 0), id(a, b, 1, 1), id(a, b, -1, 1), [a, b, 0]); for (const d of S2) tri(id(a, b, d, 0), id(a, b, d, 1), id(a, b, d, 2), [a, b, d]); } return t; })();
function soft(w, h, d, r) { const e = [w / 2, h / 2, d / 2], pos = [], nor = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let f = 0; f < 3; f++) { const s = [x, y, z]; for (let i = 0; i < 3; i++) { pos.push(s[i] * (e[i] - (i === f ? 0 : r))); nor.push(i === f ? s[i] : 0); } } const ix = []; for (const [a, b, c, n] of CI) { const p = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], A = p(a), B = p(b), C = p(c), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0) ? ix.push(a, b, c) : ix.push(a, c, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(48), 2)); g.setIndex(ix); return g; }
// box with UVs in metres and softened edges, so edges catch light
export function box(w, h, d, r = 0) {
  const g = r > 0 ? soft(w, h, d, Math.min(r, w / 2.05, h / 2.05, d / 2.05)) : new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); if (a >= b && a >= c) u.setXY(i, p.getZ(i), p.getY(i)); else if (b >= c) u.setXY(i, p.getX(i), p.getZ(i)); else u.setXY(i, p.getX(i), p.getY(i)); } return g;
}
export const cyl = (r, h, n = 16, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, 1, open);
export function pipe(pts, r = .02, n = 8, seg) { const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), false, 'catmullrom', .08); return new THREE.TubeGeometry(c, seg || pts.length * 7, r, n); }
export const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
export const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s));
// bar between two points
export function bar(a, b, w, h = w, r = 0) { const d = b.clone().sub(a), g = box(w, h, d.length(), r); const m = new THREE.Matrix4().lookAt(b, a, Math.abs(d.y) > d.length() * .99 ? V(1, 0, 0) : V(0, 1, 0)); g.applyMatrix4(m); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; }
export class Batch {
  constructor(mats = M, cell = 0) { this.m = mats; this.cell = cell; this.b = {}; this.base = new THREE.Matrix4(); }
  add(k, g, col, m) { g = prep(g, col); if (m) g.applyMatrix4(m); g.applyMatrix4(this.base); let key = k; if (this.cell) { g.computeBoundingBox(); const c = g.boundingBox.getCenter(V()); key += '|' + Math.round(c.x / this.cell) + '|' + Math.round(c.z / this.cell); } (this.b[key] ||= []).push(g); return this; }
  at(x, y, z, ry = 0) { this.base = mat4(x, y, z, 0, ry, 0); return this; }
  flush(parent, cast = true, recv = true) { const out = []; for (const k in this.b) { const g = mergeGeometries(this.b[k]); const n = k.split('|')[0], me = new THREE.Mesh(g, this.m[n]); me.castShadow = cast && !['glass', 'clear', 'lamp', 'red', 'green'].includes(n); me.receiveShadow = recv; me.name = n; parent.add(me); out.push(me); this.b[k].forEach(x => x.dispose()); } this.b = {}; return out; }
}

// ---------- greebling ----------
// Recursively splits a face into plates, then dresses each with boxes, vents, pipes, bolts and dials. Face lies in XY, +Z out.
export function greeble(B, m, w, h, o = {}) {
  const r = rng(o.seed || 1), dep = o.depth || .12, min = o.min || .22, pal = o.pal || [0x8b9096, 0x6c7176, 0xa9a69c, 0x565b60], pk = () => pal[r() * pal.length | 0], paint = o.mat || 'paint';
  const put = (k, g, c, x, y, z, rx = 0, ry = 0, rz = 0) => B.add(k, g.applyMatrix4(mat4(x, y, z, rx, ry, rz)), c, m);
  const plate = (x, y, w, h) => {
    const d = dep * (.15 + r() * .6), t = r(), c = pk(); put(t < .25 ? 'steel' : paint, box(w - .012, h - .012, d, .006), t < .25 ? 0xffffff : c, x, y, d / 2);
    const k = r(), z = d; const s = Math.min(w, h);
    if (s > .09) for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put('steel', cyl(.008, .008, 6), 0xd0d0d0, x + i * (w / 2 - .025), y + j * (h / 2 - .025), z, PI / 2);
    if (k < .22) { const n = Math.max(2, h * .7 / .035 | 0); for (let i = 0; i < n; i++) put('dark', box(w * .7, .014, .018, .003), 0xffffff, x, y - h * .33 + i * (h * .66 / n), z + .006, .5); }
    else if (k < .4) { const q = s * (.22 + r() * .12); put('steel', lathe([[0, 0], [q, 0], [q, .02], [q * .8, .03], [q * .8, .06], [q * .5, .07], [0, .07]], 20), 0xffffff, x, y, z, PI / 2); }
    else if (k < .58) { const n = 1 + r() * 3 | 0; for (let i = 0; i < n; i++) put(paint, box(w * (.15 + r() * .3), h * (.12 + r() * .3), dep * (.2 + r() * .5), .006), pk(), x + (r() - .5) * w * .5, y + (r() - .5) * h * .5, z + dep * .15); }
    else if (k < .72) { for (let i = 0; i < 3; i++) put(r() < .5 ? 'brass' : 'steel', cyl(.012, h * .84, 8), 0xffffff, x - w * .22 + i * w * .2, y, z + .02); put('dark', box(w * .7, .03, .05, .005), 0xffffff, x, y + h * .2, z + .02); put('dark', box(w * .7, .03, .05, .005), 0xffffff, x, y - h * .25, z + .02); }
    else if (k < .8 && o.lights !== false) { put(r() < .6 ? 'green' : 'red', cyl(.009, .012, 10), 0xffffff, x, y, z + .005, PI / 2); put('dark', box(w * .5, .03, .02, .004), 0xffffff, x, y - h * .2, z); }
  };
  const split = (x, y, w, h, n) => { if (n <= 0 || (w < min && h < min) || (r() < .12 && n < 3)) return plate(x, y, w, h); if (w > h ? true : false) { const k = w * (.3 + r() * .4); split(x - w / 2 + k / 2, y, k, h, n - 1); split(x + k / 2, y, w - k, h, n - 1); } else { const k = h * (.3 + r() * .4); split(x, y - h / 2 + k / 2, w, k, n - 1); split(x, y + k / 2, w, h - k, n - 1); } };
  split(0, 0, w, h, o.n || 5);
  for (let i = 0; i < (o.pipes ?? 3); i++) { const z = dep * (.8 + r() * .5), x0 = (r() - .5) * w * .9, x1 = (r() - .5) * w * .9, ym = (r() - .5) * h * .6; B.add(r() < .5 ? 'brass' : 'dark', pipe([V(x0, -h / 2, 0), V(x0, -h / 2 + .06, z), V(x0, ym, z), V(x1, ym, z), V(x1, h / 2 - .06, z), V(x1, h / 2, 0)], .009 + r() * .012, 7), 0xffffff, m); }
}
// greebles wrapped around a cylinder (engine cores, pumps). Axis = Z.
export function greebleRing(B, m, R, len, o = {}) { const n = o.n || 10, r = rng(o.seed || 3); for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU * R / n * .96; greeble(B, m.clone().multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(mat4(0, R, 0, -PI / 2, 0, 0)), w, len, { ...o, seed: (r() * 1e6 | 0) + i, n: o.k || 4, pipes: o.pipes ?? 1 }); } }

// ---------- hand rig (model: webxr-input-profiles, MIT) ----------
const FN = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], PH = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'], D = PI / 180; let handSrc = null, skinM, gloveM;
export class Hand {
  constructor() { const g = this.g = new THREE.Group(), h = handSrc.clone(true); // rebuild bones by hand: joints are flat in the file
    const bones = {}, src = {}; handSrc.traverse(o => { if (o.isBone) src[o.name] = o; }); h.traverse(o => { if (o.isBone) bones[o.name] = o; }); let sm = null, sms = null; h.traverse(o => { if (o.isSkinnedMesh) sm = o; }); handSrc.traverse(o => { if (o.isSkinnedMesh) sms = o; });
    sm.skeleton = new THREE.Skeleton(sms.skeleton.bones.map(b => bones[b.name]), sms.skeleton.boneInverses); sm.bindMatrix.copy(sms.bindMatrix); sm.bindMatrixInverse.copy(sms.bindMatrixInverse); sm.material = skinM; sm.frustumCulled = false; sm.castShadow = false; sm.receiveShadow = true; this.b = bones; this.r = {}; for (const k in bones) this.r[k] = { p: bones[k].position.clone(), q: bones[k].quaternion.clone() }; g.add(h); this.addArm(g); }
  addArm(g) { const R = [], n = 26, geo = new THREE.CylinderGeometry(1, 1, 1, 40, n, true), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const v = .5 - p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), y = .052 + v * .34, w = mix(.033, .058, Math.pow(v, .8)), wr = Math.sin(v * 46 + Math.sin(a * 3) * 1.4) * .0022 * (1 - v * .5) + Math.sin(a * 5 + v * 20) * .0012; const r = w + wr + (v < .09 ? .004 : 0); p.setXYZ(i, .034 + Math.cos(a) * r * .86, y, .008 + Math.sin(a) * r * 1.05); } const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, gloveM)); const wr = new THREE.CylinderGeometry(.026, .03, .05, 24, 1, false); wr.scale(1, 1, 1.05); wr.translate(.034, .062, .008); g.add(new THREE.Mesh(wr, skinM)); }
  // find a thumb pose that touches a point while staying outside the cylinder being held
  wrap(tip, cx, cy, rad) { let best = [0, 0, 0, 10, 10], bs = 1e9, sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647 - .5; const cost = t => { this.thumb(t); let c = this.b['thumb-tip'].position.distanceTo(tip) * 30; for (const n of ['thumb-tip', 'thumb-phalanx-distal', 'thumb-phalanx-proximal']) { const p = this.b[n].position, d = Math.hypot(p.x - cx, p.y - cy); c += Math.max(0, rad - d) * 90; } return c + (t[0] ** 2 + t[1] ** 2 + t[2] ** 2) * .000045 + ((t[3] - 18) ** 2 + (t[4] - 22) ** 2) * .00025; };
    for (let i = 0; i < 1500; i++) { const w = 90 * Math.pow(.05, i / 1500), t = best.map((v, k) => v + rnd() * w); t[3] = cl(t[3], -5, 55); t[4] = cl(t[4], -5, 70); const c = cost(t); if (c < bs) { bs = c; best = t; } } this.thumb(best); return best; }
  curl(f) { // f: {index:[a,b,c], ..., thumb:[x,y,z...]} degrees
    const D = Math.PI / 180, z = V(0, 0, 1); FN.forEach(n => { const k = n.split('-')[0], c = f[k] || f.all, sp = (f.spread || 0) * { index: 1.2, middle: .3, ring: -.5, pinky: -1.3 }[k]; let q = new THREE.Quaternion(), pos = this.r[n + '-metacarpal'].p.clone(), prev = this.r[n + '-metacarpal'].p; this.b[n + '-metacarpal'].position.copy(pos); [1, 2, 3].forEach(i => { const N = n + '-' + PH[i], r = this.r[N]; pos = pos.clone().add(r.p.clone().sub(prev).applyQuaternion(q)); prev = r.p; if (i === 1) q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), sp * D)); q = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(z, -c[i - 1] * D)); this.b[N].position.copy(pos); this.b[N].quaternion.copy(q).multiply(r.q); }); const T = n + '-tip', r = this.r[T]; this.b[T].position.copy(pos).add(r.p.clone().sub(prev).applyQuaternion(q)); this.b[T].quaternion.copy(q).multiply(r.q); });
    this.thumb(f.thumb || [0, 0, 0, 0, 0]); }
  thumb(t) { const D = Math.PI / 180; let q = new THREE.Quaternion().setFromEuler(new THREE.Euler(t[0] * D, t[1] * D, t[2] * D)), pos = this.r['thumb-metacarpal'].p.clone(), prev = pos.clone(); const mc = this.r['thumb-metacarpal']; this.b['thumb-metacarpal'].quaternion.copy(q).multiply(mc.q); const ax = V(-.35, .55, -.75).normalize(); ['thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].forEach((N, i) => { const r = this.r[N]; pos = pos.clone().add(r.p.clone().sub(prev).applyQuaternion(q)); prev = r.p; if (i < 2) q = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(ax, t[3 + i] * D)); this.b[N].position.copy(pos); this.b[N].quaternion.copy(q).multiply(r.q); }); }
}
export async function loadHand() {
  const g = await loadGLB('assets/hand_r.glb'); handSrc = g.scene; handSrc.updateMatrixWorld(true);
  handSrc.traverse(o => { if (o.isSkinnedMesh) { const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getZ(i) * 9 + p.getX(i) * 4; uv[i * 2 + 1] = p.getY(i) * 9; } o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } });
  const weave = normalFrom(cv(256, 256, (g, w) => { for (let y = 0; y < w; y += 8) for (let x = 0; x < w; x += 8) { const v = ((x + y) / 8) % 2 ? 190 : 90; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x + 4, y + 4, 4, 3, 0, 0, 7); g.fill(); } }), 1.4); weave.repeat.set(5, 5);
  // knitted work glove with a dipped rubber palm and fingertips
  skinM = new THREE.MeshPhysicalMaterial({ color: 0x8d9094, roughness: .9, normalMap: weave, normalScale: new THREE.Vector2(.8, .8), sheen: .4, sheenRoughness: .6, sheenColor: 0x888888, envMapIntensity: .9 });
  skinM.onBeforeCompile = s => { s.uniforms.wearT = { value: wearTex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vOn=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vOn; uniform sampler2D wearT; float gDip;').replace('#include <color_fragment>', '#include <color_fragment>\n float w0=texture2D(wearT,vO.xy*6.).r; gDip=smoothstep(.42,.5,-normalize(vOn).x*.5+.5+(w0-.5)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.12,.025),gDip)*(.5+w0*.7);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.5,gDip);'); };
  const c = cv(256, 256, (g, w) => { g.fillStyle = '#26313f'; g.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 2) for (let x = (y / 2) % 4; x < w; x += 4) { g.fillStyle = R0() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.22)'; g.fillRect(x, y, 2, 1); } }); gloveM = new THREE.MeshPhysicalMaterial({ map: tex(c, true, [3, 4]), roughness: .95, sheen: .6, sheenRoughness: .7, sheenColor: 0x334455 });
}
