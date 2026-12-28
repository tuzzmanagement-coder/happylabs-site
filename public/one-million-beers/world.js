// Renderer, lighting, warehouse shell and props
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export { THREE, BGU, RoundedBoxGeometry };
// one invalid pixel (NaN or infinity) gets smeared into a black box by the glow and the floor mirror, so nothing invalid may leave a material
THREE.ShaderChunk.opaque_fragment += '\n{ uvec3 bad = floatBitsToUint(gl_FragColor.rgb) & uvec3(0x7f800000u); if (bad.r == 0x7f800000u || bad.g == 0x7f800000u || bad.b == 0x7f800000u) gl_FragColor.rgb = vec3(0.0); gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 400.0); }';
const Guard = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; bool bad(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return b.r==0x7f800000u||b.g==0x7f800000u||b.b==0x7f800000u; } void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(tDiffuse,p,0); if(bad(c.rgb)){ c=texelFetch(tDiffuse,p+ivec2(p.x>1?-2:2,0),0); if(bad(c.rgb)) c.rgb=vec3(0.); } gl_FragColor=vec4(clamp(c.rgb,0.,400.),1.); }' };
export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
export const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020203);
scene.fog = new THREE.FogExp2(0x0a0b0d, 0.012);
export const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.02, 90); scene.add(camera);
export const world = new THREE.Group(); scene.add(world);
export const HX = 21, ZF = 20, ZB = -17.5, HT = 12;
export const DOOR = { z0: 7, z1: 15, h: 5.2 };
export const U = { amb: { value: 0.05 }, time: { value: 0 }, door: { value: 0 }, hall: { value: 0 } };
export const M = {}, A = {};

const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
export const loadGLB = u => gltf.loadAsync(u);
async function pbr(name, rep = 1) {
  const g = await loadGLB('assets/' + name + '.glb'); let m; g.scene.traverse(o => { if (o.isMesh) m = o.material; });
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) { m[k].wrapS = m[k].wrapT = THREE.RepeatWrapping; m[k].repeat.set(rep, rep); m[k].anisotropy = 8; }
  m.side = THREE.FrontSide; return m;
}
export function tuned(m, o) { const c = m.clone(); if (o.rep) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (c[k]) { c[k] = c[k].clone(); c[k].repeat.set(...[].concat(o.rep, o.rep).slice(0, 2)); } delete o.rep; c.setValues(o); return c; }
export function cv(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); f(g, w, h); return c; }
export function tex(c, srgb = true, rep) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
export function normalFrom(c, k = 2) { const S = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, S, H).data, n = new Uint8Array(S * H * 4), h = (x, y) => d[(((y + H) % H) * S + (x + S) % S) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) { const dx = (h(x - 1, y) - h(x + 1, y)) * k, dy = (h(x, y - 1) - h(x, y + 1)) * k, l = Math.hypot(dx, dy, 1), o = ((H - 1 - y) * S + x) * 4; n[o] = (dx / l * .5 + .5) * 255; n[o + 1] = (-dy / l * .5 + .5) * 255; n[o + 2] = (1 / l * .5 + .5) * 255; n[o + 3] = 255; }
  const t = new THREE.DataTexture(n, S, H); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
export const rbox = (w, h, d, r = 0.01, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; }
export function merge(list) { return BGU.mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }), false); }
export function mesh(g, m, p, o = {}) { const x = new THREE.Mesh(g, m); x.castShadow = o.cast !== false; x.receiveShadow = o.recv !== false; if (o.pos) x.position.set(...o.pos); if (o.rot) x.rotation.set(...o.rot); (p || world).add(x); return x; }
// planar world-scale uv for box walls
function wallUV(g, w, h, s) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / s, u.getY(i) * h / s); return g; }

export const L = {};
function lights() {
  const lamp = L.lamp = new THREE.SpotLight(0xffd3a4, 85, 16, 1.02, 0.75, 2); lamp.position.set(0, 3.25, 12); lamp.target.position.set(0, 0, 11.4); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.near = 0.3; lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.01; lamp.shadow.radius = 4; scene.add(lamp, lamp.target);
  const sun = L.sun = new THREE.DirectionalLight(0xffdfb0, 0); sun.position.set(-34, 15, 21); sun.target.position.set(0, 0, 4.5); sun.castShadow = true; const s = sun.shadow.camera; s.left = -30; s.right = 24; s.top = 22; s.bottom = -14; s.near = 4; s.far = 75; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const hall = L.hall = new THREE.DirectionalLight(0xe6efff, 0); hall.position.set(3, 11.4, 12); hall.target.position.set(0, 0, -3); hall.castShadow = true; const c = hall.shadow.camera; c.left = -23; c.right = 23; c.top = 24; c.bottom = -12; c.near = 0.2; c.far = 34; hall.shadow.mapSize.set(2048, 2048); hall.shadow.bias = -0.0006; hall.shadow.normalBias = 0.03; hall.shadow.radius = 5; scene.add(hall, hall.target);
  const fill = L.fill = new THREE.PointLight(0xffdcb4, 9, 13, 1.7); fill.position.set(0, 2.75, 1.7); scene.add(fill);
}
function dirtFloor() {
  const m = M.floor = tuned(A.cfloor, { rep: [16, 16], roughness: 1, envMapIntensity: 0.35, color: 0xaab0b4 });
  const grime = tex(cv(1024, 1024, (g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); const R = Math.random; for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * w, r = 20 + R() * 150, q = g.createRadialGradient(x, y, 0, x, y, r), v = R() < .5 ? '255,255,255' : '0,0,0'; q.addColorStop(0, `rgba(${v},${.05 + R() * .1})`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.lineCap = 'round'; for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(0,0,0,${.05 + R() * .12})`; g.lineWidth = 3 + R() * 7; g.beginPath(); let x = R() * w, y = R() * w; g.moveTo(x, y); g.bezierCurveTo(x + R() * 300 - 150, y + R() * 300 - 150, x + R() * 500 - 250, y + R() * 300 - 150, x + R() * 700 - 350, y + R() * 700 - 350); g.stroke(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${R() * .3})`; g.beginPath(); g.ellipse(R() * w, R() * w, 2 + R() * 9, 2 + R() * 7, R() * 3, 0, 7); g.fill(); } }), false);
  m.onBeforeCompile = s => { s.uniforms.tMir = MIR.tex; s.uniforms.mMir = MIR.mat; s.uniforms.uMir = MIR.k; s.uniforms.tGr = { value: grime };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mMir; varying vec4 vMir; varying vec2 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvMir = mMir * vec4(position,1.0); vW = (modelMatrix*vec4(position,1.0)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMir, tGr; uniform float uMir; varying vec4 vMir; varying vec2 vW;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gr = texture2D(tGr, vW / 40.0 + .5).r; float gr2 = texture2D(tGr, vW.yx / 13.0).r; diffuseColor.rgb *= mix(.55, 1.35, gr) * mix(.75, 1.2, gr2);
        vec2 jw = abs(fract(vW / 5.0 + .5) - .5) * 5.0; float jt = smoothstep(.012, .03, min(jw.x, jw.y)); diffuseColor.rgb *= mix(.35, 1.0, jt);
        float yl = step(abs(vW.y - .55), .05) * step(abs(vW.x), 17.6); yl *= smoothstep(.36, .5, gr2 + gr * .35); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.5,.05), yl * .85);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * mix(.35, .85, gr2) , .12, 1.0);')
      .replace('#include <opaque_fragment>', `{ vec2 muv = vMir.xy / vMir.w + normal.xy * .006; float nv = saturate(dot(normalize(vNormal), normalize(vViewPosition))); float fr = .035 + .75 * pow(1.0 - nv, 4.0); float ld = roughnessFactor * 6.0;
        vec3 rf = textureLod(tMir, muv, ld).rgb * .5 + textureLod(tMir, muv + vec2(0.0, .004 * ld), ld + 1.0).rgb * .5; outgoingLight += rf * fr * uMir * jt * (1.0 - roughnessFactor * .55); }
        #include <opaque_fragment>`); };
  const f = mesh(new THREE.PlaneGeometry(HX * 2, ZF - ZB), m, world, { cast: false, rot: [-Math.PI / 2, 0, 0], pos: [0, 0, (ZF + ZB) / 2] }); L.floor = f;
}
// mirror for the polished floor
export const MIR = { tex: { value: null }, mat: { value: null }, k: { value: 0 }, r: null, hide: [] };
function setupMirror(scale) {
  if (MIR.r) { MIR.r.dispose(); MIR.r = null; } if (!scale) { MIR.k.value = 0; if (!MIR.tex.value) MIR.tex.value = tex(cv(2, 2, () => { })); if (!MIR.mat.value) MIR.mat.value = new THREE.Matrix4(); return; }
  const w = Math.round(innerWidth * scale), h = Math.round(innerHeight * scale), r = MIR.r = new Reflector(new THREE.PlaneGeometry(HX * 2, ZF - ZB), { textureWidth: w, textureHeight: h, clipBias: 0.001, multisample: 0 });
  const t = r.getRenderTarget(); t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; r.rotation.x = -Math.PI / 2; r.position.set(0, 0, (ZF + ZB) / 2); r.updateMatrixWorld(true);
  MIR.tex.value = t.texture; MIR.mat.value = r.material.uniforms.textureMatrix.value; MIR.k.value = 1;
}
function renderMirror() { if (!MIR.r) return; const vis = MIR.hide.map(o => o.visible); MIR.hide.forEach(o => o.visible = false); L.floor.visible = false; MIR.r.onBeforeRender(renderer, scene, camera); L.floor.visible = true; MIR.hide.forEach((o, i) => o.visible = vis[i]); }

function corrugated() {
  const c = cv(512, 512, (g, w) => { for (let x = 0; x < w; x++) { const v = 128 + 100 * Math.sin(x / w * Math.PI * 2 * 8); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, 0, 1, w); } });
  const a = cv(512, 512, (g, w) => { g.fillStyle = '#7d8286'; g.fillRect(0, 0, w, w); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < .3 ? '90,50,25' : '20,22,24'},${Math.random() * .09})`; const x = Math.random() * w; g.fillRect(x, Math.random() * w, 1 + Math.random() * 8, 30 + Math.random() * 300); } });
  return new THREE.MeshStandardMaterial({ map: tex(a, true, [1, 1]), normalMap: normalFrom(c, 5), roughness: 0.55, metalness: 0.75 });
}
function shell() {
  const W = HX * 2, D = ZF - ZB, zc = (ZF + ZB) / 2, brick = M.brick = tuned(A.brick, { color: 0xb8a79c }), conc = M.conc = tuned(A.cwall, { color: 0xa9a7a2 });
  const wall = (w, h, x, y, z, ry, mat = brick, s = 2.2) => mesh(wallUV(new THREE.PlaneGeometry(w, h), w, h, s), Object.assign(mat, { shadowSide: THREE.DoubleSide }), world, { pos: [x, y, z], rot: [0, ry, 0] });
  const b = 1.3; // concrete plinth height
  wall(W, HT - b, 0, b + (HT - b) / 2, ZB, 0); wall(W, HT - b, 0, b + (HT - b) / 2, ZF, Math.PI); wall(D, HT - b, HX, b + (HT - b) / 2, zc, -Math.PI / 2);
  wall(W, b, 0, b / 2, ZB, 0, conc, 3); wall(W, b, 0, b / 2, ZF, Math.PI, conc, 3); wall(D, b, HX, b / 2, zc, -Math.PI / 2, conc, 3);
  // left wall with the roller door opening
  const L1 = DOOR.z0 - ZB, L2 = ZF - DOOR.z1, dw = DOOR.z1 - DOOR.z0;
  wall(L1, HT, -HX, HT / 2, ZB + L1 / 2, Math.PI / 2); wall(L2, HT, -HX, HT / 2, ZF - L2 / 2, Math.PI / 2); wall(dw, HT - DOOR.h, -HX, DOOR.h + (HT - DOOR.h) / 2, (DOOR.z0 + DOOR.z1) / 2, Math.PI / 2);
  // structure
  M.steel = new THREE.MeshStandardMaterial({ color: 0x4d5358, roughness: 0.5, metalness: 0.8 }); M.dsteel = new THREE.MeshStandardMaterial({ color: 0x1d2023, roughness: 0.45, metalness: 0.85 }); M.chrome = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, roughness: 0.12, metalness: 1 }); M.brushed = new THREE.MeshStandardMaterial({ color: 0xaeb4b8, roughness: 0.3, metalness: 1 });
  M.brass = new THREE.MeshStandardMaterial({ color: 0xc79a45, roughness: 0.25, metalness: 1 }); M.orange = new THREE.MeshPhysicalMaterial({ color: 0xe06510, roughness: 0.38, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.25 }); M.yellow = new THREE.MeshPhysicalMaterial({ color: 0xe0a008, roughness: 0.4, clearcoat: 0.5 }); M.rubber = new THREE.MeshStandardMaterial({ color: 0x131313, roughness: 0.85 }); M.red = new THREE.MeshPhysicalMaterial({ color: 0x9c1a12, roughness: 0.35, clearcoat: 0.8 });
  M.wood = tuned(A.timber, { color: 0xc09a6a, rep: [2, 2] }); M.planks = A.planks; M.leather = A.leather; M.linen = A.linen;
  const gs = [], beam = (x, z, side) => { gs.push(at(rbox(.32, HT, .04, .004, 1), x, HT / 2, z - .16), at(rbox(.32, HT, .04, .004, 1), x, HT / 2, z + .16), at(rbox(.04, HT, .32, .004, 1), x, HT / 2, z), at(rbox(.6, .05, .6, .004, 1), x, .025, z)); };
  for (let z = ZB + 3; z < ZF; z += 6.3) { if (z < DOOR.z0 - .3 || z > DOOR.z1 + .3) beam(-HX + .25, z); beam(HX - .25, z);
    for (const y of [HT - .15, HT - 1.35]) gs.push(at(rbox(W - .4, .16, .16, .01, 1), 0, y, z)); for (let i = 0; i < 20; i++) { const x = -HX + 1 + i * 2.0; gs.push(at(rbox(.09, 1.65, .09, .005, 1), x + .5, HT - .75, z, 0, 0, i % 2 ? .62 : -.62)); } }
  for (let x = -HX + 3; x < HX; x += 5.1) gs.push(at(rbox(.1, .14, D, .005, 1), x, HT - .04, zc));
  mesh(merge(gs), M.steel, world, { cast: false });
  // door frame
  const fr = []; for (const z of [DOOR.z0, DOOR.z1]) fr.push(at(rbox(.3, DOOR.h + .2, .22, .01), -HX + .12, DOOR.h / 2, z)); fr.push(at(rbox(.5, .55, dw + .5, .03), -HX + .22, DOOR.h + .25, (DOOR.z0 + DOOR.z1) / 2)); mesh(merge(fr), M.dsteel);
  const roofM = M.corr = corrugated(); roofM.map.repeat.set(10, 9); roofM.normalMap.repeat.set(10, 9); roofM.shadowSide = THREE.DoubleSide;
  mesh(new THREE.PlaneGeometry(W, D), roofM, world, { cast: false, pos: [0, HT + .02, zc], rot: [Math.PI / 2, 0, 0] });
  mesh(new THREE.PlaneGeometry(D + 40, 40), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), world, { pos: [-HX - .1, HT + 20, zc], rot: [0, Math.PI / 2, 0], recv: false }); // keeps the sun out above the wall
  // skylights
  M.sky = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }); L.skyl = []; for (const x of [-12, -4, 4, 12]) mesh(new THREE.PlaneGeometry(1.5, D - 6), M.sky, world, { pos: [x, HT - .01, zc], rot: [Math.PI / 2, 0, 0], cast: false });
  // roller door
  const sl = cv(256, 256, (g, w) => { for (let y = 0; y < w; y++) { const v = 128 + 110 * Math.pow(Math.abs(Math.sin(y / w * Math.PI * 4)), .5); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1); } }), dm = new THREE.MeshStandardMaterial({ color: 0x8d9297, roughness: .42, metalness: .8, normalMap: normalFrom(sl, 6), side: THREE.DoubleSide }); dm.normalMap.repeat.set(4, 12);
  L.door = mesh(new THREE.BoxGeometry(.05, DOOR.h, dw), dm, world, { pos: [-HX + .02, DOOR.h / 2, (DOOR.z0 + DOOR.z1) / 2] });
  // outside
  const sky = tex(cv(64, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#9cc4ea'); q.addColorStop(.55, '#f6e3c4'); q.addColorStop(.62, '#c9b79a'); q.addColorStop(.64, '#6d6a62'); q.addColorStop(1, '#8d877a'); g.fillStyle = q; g.fillRect(0, 0, w, h); }));
  L.out = mesh(new THREE.PlaneGeometry(40, 22), new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(3.2, 3.0, 2.7), fog: false }), world, { pos: [-HX - 7, 4, 11], rot: [0, Math.PI / 2, 0], cast: false });
  // mural for whoever clears the stack
  const mu = tex(cv(2048, 700, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.font = '700 420px Rajdhani, Impact, sans-serif'; g.fillStyle = '#e8dcc0'; g.fillText('CHEERS', w / 2, 430); g.font = '700 110px Rajdhani, sans-serif'; g.fillText('B. 1974', w / 2, 610); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .5})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 14, 1 + Math.random() * 5); } }));
  mesh(new THREE.PlaneGeometry(20, 6.8), new THREE.MeshStandardMaterial({ map: mu, transparent: true, roughness: .9 }), world, { pos: [0, 5.2, ZB + .03], cast: false });
  // high bay lamps
  const hb = [], dg = []; L.bayPos = []; for (const z of [-11, -3, 5, 13]) for (const x of [-15, -8, 0, 8, 15]) { L.bayPos.push([x, z]); hb.push(at(new THREE.CylinderGeometry(.16, .42, .34, 24, 1, true), x, 10.1, z), at(new THREE.CylinderGeometry(.13, .16, .3, 16), x, 10.4, z), at(new THREE.CylinderGeometry(.012, .012, 1.3, 6), x, 11.2, z)); dg.push(at(new THREE.CircleGeometry(.38, 24), x, 9.95, z, Math.PI / 2)); }
  mesh(merge(hb), Object.assign(M.dsteel.clone(), { side: THREE.DoubleSide }), world, { cast: false }); M.bay = new THREE.MeshBasicMaterial({ color: 0x000000 }); mesh(merge(dg), M.bay, world, { cast: false });
  // pipes and conduit
  const pp = []; for (const [y, r] of [[8.2, .11], [7.8, .07], [7.55, .05]]) pp.push(at(new THREE.CylinderGeometry(r, r, D, 14), HX - .35, y, zc, Math.PI / 2)); mesh(merge(pp), M.red, world, { cast: false });
}
const shaftV = 'varying vec3 vP; varying vec2 vU; void main(){ vU=uv; vP=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }';
function volumes() {
  const n3 = 'float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}';
  // sun shaft: layered sheets along the light direction
  const d = L.sun.target.position.clone().sub(L.sun.position).normalize(), len = 24, g = [], N = 14;
  for (let i = 0; i < N; i++) { const k = i / (N - 1), z = DOOR.z0 + .2 + k * (DOOR.z1 - DOOR.z0 - .4), p = new THREE.BufferGeometry(), q = [[-HX, .02, z], [-HX, DOOR.h, z]].map(a => new THREE.Vector3(...a)), e = q.map(a => a.clone().addScaledVector(d, len)); p.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...q[0].toArray(), ...e[0].toArray(), ...e[1].toArray(), ...q[0].toArray(), ...e[1].toArray(), ...q[1].toArray()]), 3)); p.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2)); p.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(18), 3)); g.push(p); }
  L.shaft = mesh(merge(g), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: U.time, k: U.door }, vertexShader: shaftV, fragmentShader: `varying vec3 vP; varying vec2 vU; uniform float t,k; ${n3} void main(){ if(vP.y<0.0||vP.y>5.3*1.0) discard; float a=pow(max(1.0-vU.x,0.),1.6)*smoothstep(0.,.06,vU.y)*(1.-smoothstep(.9,1.,vU.y))*smoothstep(0.,.4,vP.y); a*=.55+.6*ns(vP*.7+vec3(t*.05,-t*.03,t*.02)); a*=smoothstep(.3,2.2,distance(cameraPosition,vP)); gl_FragColor=vec4(vec3(1.0,.82,.58)*a*k*.042,1.0); }` }), world, { cast: false, recv: false }); L.shaft.renderOrder = 5;
  const cone = new THREE.CylinderGeometry(.16, 2.6, 3.0, 40, 1, true); L.cone = mesh(cone, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: U.time, k: U.hall }, vertexShader: 'varying vec3 vP,vN; varying vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vP,vN; varying vec2 vU; uniform float t,k; ${n3} void main(){ vec3 v=normalize(cameraPosition-vP); float a=pow(abs(dot(v,normalize(vN))),1.7)*vU.y*vU.y*(.6+.5*ns(vP*1.6+vec3(0,-t*.08,t*.04))); gl_FragColor=vec4(vec3(1.0,.66,.32)*a*.13*(1.0-k*.6),1.0); }` }), world, { cast: false, recv: false, pos: [0, 1.6, 12] }); L.cone.renderOrder = 5;
  const n = 1500, pa = new Float32Array(n * 3), sd = new Float32Array(n); for (let i = 0; i < n; i++) { if (i < 450) { const r = Math.sqrt(Math.random()) * 2.4, a = Math.random() * 6.28; pa.set([Math.cos(a) * r, Math.random() * 3, 12 + Math.sin(a) * r], i * 3); } else pa.set([-HX + Math.random() * 30, Math.random() * 7, 1 + Math.random() * 15], i * 3); sd[i] = Math.random(); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pa, 3)); dg.setAttribute('s', new THREE.BufferAttribute(sd, 1));
  const dp = L.dust = new THREE.Points(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.time, k: U.door, px: { value: 1 } }, vertexShader: 'attribute float s; uniform float t,k,px; varying float a; void main(){ vec3 p=position; p.x+=sin(t*.11+s*40.)*.5; p.y+=sin(t*.09+s*70.)*.35; p.z+=cos(t*.1+s*90.)*.5; vec4 m=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*m; float d=-m.z; gl_PointSize=clamp(px*(.006+.01*s)*900./d,1.,14.); float lampd=(1.-smoothstep(.6,2.4,length(p.xz-vec2(0.,12.)))); a=(lampd*.5+k*.42)*(.35+.65*sin(t*.7+s*200.))*smoothstep(.25,1.2,d)*(1.-smoothstep(5.,16.,d)); }', fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.8,.55)*max(a,0.)*(1.-smoothstep(.0,.5,r))*.55,1.0); }' })); dp.frustumCulled = false; scene.add(dp);
}
export const OBST = []; // {x,z,hx,hz}
async function props() {
  const [lamp, stool, table, shelf, frame] = await Promise.all(['lamp', 'stool', 'table', 'shelf', 'frame'].map(n => loadGLB('assets/' + n + '.glb')));
  const put = (g, x, y, z, ry, s = 1) => { const o = g.scene.clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); world.add(o); o.updateMatrixWorld(true); return o; };
  const lm = put(lamp, 0, 0, 12, 0); const bb = new THREE.Box3().setFromObject(lm); lm.position.y = 3.35 - bb.min.y; L.lampObj = lm; lm.traverse(m => { if (m.isMesh) m.castShadow = false; }); const h2 = bb.max.y - bb.min.y; mesh(new THREE.CylinderGeometry(.012, .012, HT - 3.35 - h2, 8), M.rubber, world, { pos: [0, 3.35 + h2 + (HT - 3.35 - h2) / 2, 12], cast: false });
  L.bulb = mesh(new THREE.SphereGeometry(.055, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.5, 2.4) }), world, { pos: [0, 3.42, 12], cast: false });
  mesh(new THREE.SphereGeometry(.05, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5, 2.4) }), world, { pos: [0, 2.8, 1.7], cast: false }); mesh(merge([at(new THREE.CylinderGeometry(.03, .035, .08, 16), 0, 2.88, 1.7), at(new THREE.CylinderGeometry(.007, .007, 7.7, 6), 0, 6.75, 1.7)]), M.rubber, world, { cast: false });
  put(stool, 1.35, 0, 12.5, .6); OBST.push({ x: 1.35, z: 12.5, hx: .2, hz: .2 }); L.stoolTop = new THREE.Box3().setFromObject(world.children[world.children.length - 1]).max.y;
  const tb = put(table, 0, 0, 11, 0); L.tableTop = new THREE.Box3().setFromObject(tb).max.y; const ts = new THREE.Box3().setFromObject(tb).getSize(new THREE.Vector3()); OBST.push({ x: 0, z: 11, hx: ts.x / 2, hz: ts.z / 2 });
  put(shelf, -12, 0, ZF - .5, Math.PI); put(shelf, -10.7, 0, ZF - .5, Math.PI); OBST.push({ x: -11.3, z: ZF - .5, hx: 1.4, hz: .4 }); const fr = put(frame, -1, 2.1, ZF - .06, Math.PI, 1.6);
}
export async function build(step) {
  const ex = new EXRLoader(), pm = new THREE.PMREMGenerator(renderer);
  const [bk, cw, cf, tm, pl, le, li, e1] = await Promise.all([pbr('brick'), pbr('concrete_wall'), pbr('concrete_floor'), pbr('timber'), pbr('planks'), pbr('leather'), pbr('linen'), ex.loadAsync('assets/warehouse.exr')]);
  Object.assign(A, { brick: bk, cwall: cw, cfloor: cf, timber: tm, planks: pl, leather: le, linen: li }); step && await step(25);
  e1.mapping = THREE.EquirectangularReflectionMapping; scene.environment = pm.fromEquirectangular(e1).texture; scene.environmentIntensity = 0.05; scene.environmentRotation.y = 1.2;
  setupMirror(0); lights(); dirtFloor(); shell(); await props(); volumes();
}
// ---- light stages: 0 lamp only, 1 door open, 2 hall lights, driven by eased values
export const LS = { door: 0, hall: 0, doorT: 0, hallT: 0, happy: 0 };
export function updateLights(dt, t) {
  U.time.value = t; const step = (v, g, s) => v < g ? Math.min(g, v + dt * s) : Math.max(g, v - dt * s);
  LS.door = step(LS.door, LS.doorT, .16); LS.hall = step(LS.hall, LS.hallT, .35); LS.happy = step(LS.happy, LS.happyT || 0, .8);
  const d = LS.door * LS.door * (3 - 2 * LS.door), fl = LS.hall > 0 && LS.hall < 1 ? (Math.sin(t * 47) > -.2 ? 1 : .25) : 1, h = LS.hall * fl;
  L.door.scale.y = Math.max(.02, 1 - d * .97); L.door.position.y = DOOR.h - DOOR.h * L.door.scale.y / 2; L.door.material.normalMap.repeat.y = 12 * L.door.scale.y;
  L.sun.intensity = 7.5 * d; U.door.value = d; U.hall.value = Math.max(d * .4, h); L.hall.intensity = 2.3 * h * (1 - LS.happy * .55); L.fill.intensity = 9 * (1 - .5 * h) + 5 * LS.happy; L.fill.color.setHex(LS.happy > .5 ? 0xff7a1a : 0xffdcb4);
  scene.environmentIntensity = +.05 + .17 * d + .36 * h; U.amb.value = .045 + .2 * d + .42 * h; const b = 5 * h; M.bay.color.setRGB(b, b * .97, b * .9 * (1 - LS.happy * .5)); M.sky.color.setRGB(.9 * h, 1.05 * h, 1.3 * h); L.lamp.intensity = 85 * (1 - .35 * h) * (1 + Math.sin(t * 9.3) * .008); scene.fog.color.setRGB(.012 + .05 * d + .03 * h, .012 + .045 * d + .032 * h, .013 + .035 * d + .036 * h); scene.fog.density = .013 - .004 * h; L.shaft.visible = d > .01; L.out.visible = d > .005;
}
// ---- post
export let composer = null; let grade, bloom; export const Q = { q: 'high' };
export const GR = { buzz: { value: 0 }, flash: { value: 0 } };
const Grade = { uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uB: GR.buzz, uF: GR.flash }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT,uB,uF; varying vec2 vUv; void main(){ vec2 d=vUv-.5; float r=length(d*vec2(1.,.8)); vec2 o=d*(.0012+.006*uB)*r*2.; vec2 w=vec2(sin(vUv.y*5.+uT*1.3),cos(vUv.x*4.+uT))*.0025*uB;
  vec3 c=vec3(texture2D(tDiffuse,vUv+w+o).r,texture2D(tDiffuse,vUv+w).g,texture2D(tDiffuse,vUv+w-o).b); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.1+.15*uB); c*=mix(vec3(.97,1.,1.05),vec3(1.05,1.,.94),smoothstep(.02,.6,l)); c+=vec3(.9,.42,.08)*uB*.035*smoothstep(.2,.8,r); c*=mix(.42,1.,(1.-smoothstep(.25,.95,r))); c+=uF*vec3(1.,.75,.3)*.12;
  float n=fract(sin(dot(vUv*vec2(1277.,911.)+fract(uT)*vec2(3.1,7.7),vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.018*(1.-min(l,1.)); gl_FragColor=vec4(max(c,0.),1.); }` };
export const PH = !!window.__TOUCH || matchMedia('(pointer:coarse)').matches; export let resK = 1;
export function setRes(k) { resK = k; const pr = basePR * k; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight); } let basePR = 1;
export function setupQuality(q) {
  Q.q = q; const low = q === 'low', ul = q === 'ultra', dpr = devicePixelRatio || 1, pr = (basePR = PH ? Math.min(dpr, low ? 1.4 : ul ? 2.2 : 1.8) : low ? .75 : ul ? Math.min(2, Math.max(1, dpr)) : Math.min(1.35, dpr)) * resK; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false);
  for (const [l, a, b, c] of [[L.sun, 1024, 2048, 4096], [L.hall, 1024, 2048, 4096], [L.lamp, 512, 1024, 2048]]) { l.shadow.mapSize.setScalar(PH ? (ul ? b : a) : low ? a : ul ? c : b); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } }
  setupMirror(low ? 0 : PH ? (ul ? .5 : .35) : ul ? .75 : .5); if (composer) composer.dispose(); const w = innerWidth, h = innerHeight;
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 })); composer.addPass(new RenderPass(scene, camera)); if (!window.__NOGUARD) composer.addPass(new ShaderPass(Guard));
  if (ul && !PH) { const ao = new GTAOPass(scene, camera, w, h); ao.blendIntensity = .9; ao.updateGtaoMaterial({ radius: .35, distanceExponent: 1.4, thickness: .6, scale: 1.1 }); composer.addPass(ao); }
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), low ? .2 : .3, .5, 1.25); composer.addPass(bloom); composer.addPass(new OutputPass()); grade = new ShaderPass(Grade); grade.uniforms.uB = GR.buzz; grade.uniforms.uF = GR.flash; composer.addPass(grade);
  if (!low && !PH) composer.addPass(new SMAAPass(w * pr, h * pr)); composer.setPixelRatio(pr); composer.setSize(w, h); L.dust.material.uniforms.px.value = pr * h / 900; renderer.shadowMap.needsUpdate = true;
}
let sT = 0; export function dirtyShadows() { sT = 0; }
export function render(dt, t) { sT -= dt; if (sT <= 0) { sT = PH ? .3 : Q.q === 'low' ? .25 : Q.q === 'ultra' ? .04 : .09; renderer.shadowMap.needsUpdate = true; } renderMirror(); grade.uniforms.uT.value = t % 100; composer.render(dt); }
let rsT = 0; addEventListener('resize', () => { if (!composer) return; clearTimeout(rsT); rsT = setTimeout(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); setupQuality(Q.q); }, 160); });
