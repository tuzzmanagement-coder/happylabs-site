// One million bottles: exact count, three levels of detail
import { THREE, renderer, scene, world, camera, U, M, rbox, at, merge, mesh, cv, tex, dirtyShadows } from './world.js';
import { TOTAL, PER_CRATE, CRATES_PER_PALLET, PALLETS, PAL, PAL_BASE, PAL_H, COLS, COL_W, ROW_D, CR_L, CR_W, CR_H, BEERS, beerType } from './data.js';
const NC = PALLETS * CRATES_PER_PALLET;

// ---- bottle profile (metres), a 330 ml longneck
const PF = [[0, .004], [.014, .003], [.0262, 0], [.0296, .0022], [.0305, .007], [.0305, .05], [.0305, .1], [.0305, .126], [.0301, .136], [.0284, .146], [.0246, .1565], [.0200, .167], [.0168, .178], [.0149, .192], [.0140, .206], [.0136, .2145], [.0150, .2162], [.0154, .219], [.0150, .2218], [.0134, .2235], [.0132, .2285], [.0128, .2305]];
const SP = new THREE.CatmullRomCurve3(PF.slice(2).map(p => new THREE.Vector3(p[0], p[1], 0)), false, 'catmullrom', .2);
export function profile(n) { const o = [new THREE.Vector2(0, .004), new THREE.Vector2(.015, .003)]; for (let i = 0; i <= n; i++) { const p = SP.getPoint(i / n); o.push(new THREE.Vector2(p.x, p.y)); } return o; }
export const radiusAt = y => { let b = PF[2]; for (let i = 3; i < PF.length; i++) { if (PF[i][1] >= y) { const a = PF[i - 1], k = (y - a[1]) / (PF[i][1] - a[1]); return a[0] + (PF[i][0] - a[0]) * k; } b = PF[i]; } return b[0]; };
export function sleeve(y0, y1, seg, n = 1, off = .00025) { const p = []; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; p.push(new THREE.Vector2(radiusAt(y) + off, y)); } return new THREE.LatheGeometry(p, seg); }
export function capGeo(seg) { const p = [[.0128, .2205], [.0163, .2212], [.0165, .2222], [.0158, .2262], [.0149, .2305], [.0136, .2322], [.008, .2328], [0, .2329]].map(a => new THREE.Vector2(...a)), g = new THREE.LatheGeometry(p, seg); if (seg > 40) { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = THREE.MathUtils.clamp((.2285 - y) / .007, 0, 1); if (k > 0) { const a = Math.atan2(q.getZ(i), q.getX(i)), f = 1 + .055 * k * Math.cos(a * 21); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } } g.computeVertexNormals(); } return g; }
// ---- labels (invented brands)
export const labelCanvas = (b, w = 1024, h = 512) => cv(w, h, g => {
  const S = w / 1024; g.scale(S, h / 512); g.fillStyle = b.c2; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '90,60,20'},${Math.random() * .05})`; g.fillRect(Math.random() * 1024, Math.random() * 512, 1 + Math.random() * 3, 1); }
  for (const x of [256, 768]) { g.save(); g.translate(x, 0); g.fillStyle = b.c1; g.beginPath(); g.ellipse(0, 240, 205, 190, 0, 0, 7); g.fill(); g.strokeStyle = b.c2; g.lineWidth = 5; g.beginPath(); g.ellipse(0, 240, 188, 173, 0, 0, 7); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 240, 178, 163, 0, 0, 7); g.stroke();
    g.fillStyle = b.c2; g.textAlign = 'center'; const [a, ...r] = b.n.split(' '), t2 = r.join(' '); g.font = '700 86px Georgia, serif'; let s = Math.min(1, 320 / g.measureText(a).width); g.save(); g.translate(0, 215); g.scale(s, 1); g.fillText(a, 0, 0); g.restore(); g.font = 'italic 700 54px Georgia, serif'; s = Math.min(1, 280 / g.measureText(t2).width); g.save(); g.translate(0, 285); g.scale(s, 1); g.fillText(t2, 0, 0); g.restore();
    g.font = '700 21px Rajdhani, sans-serif'; g.fillText(b.sub, 0, 330); g.font = '40px serif'; g.fillText('★ ★ ★', 0, 128); g.restore(); }
  g.fillStyle = b.c1; g.fillRect(0, 0, 1024, 20); g.fillRect(0, 462, 1024, 50); g.fillStyle = '#c9a24a'; g.fillRect(0, 24, 1024, 5); g.fillRect(0, 453, 1024, 5); g.fillStyle = b.c2; g.font = '700 24px Rajdhani, sans-serif'; g.textAlign = 'center'; for (const x of [256, 768]) g.fillText('330 ML   •   5.0% VOL   •   ENJOY SLOWLY', x, 495);
});
export const LABELS = [];
export const GLOW = [[1.0, .43, .06], [.12, .62, .13], [1.0, .38, .05], [.2, .055, .015], [.42, .5, .07]].map(a => new THREE.Color(...a));
// ---- shared "full bottle" glass: dark core, bright beer at the edges, sharp reflections
function glassMat(type) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .07, metalness: 0, envMapIntensity: 1.6 }); m.userData.t = type;
  m.onBeforeCompile = s => { s.uniforms.uAmb = U.amb; s.uniforms.gC = { value: BEERS.map(b => new THREE.Color(b.glass)) }; s.uniforms.bC = { value: GLOW };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT; varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vY = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAmb; uniform vec3 gC[5]; uniform vec3 bC[5]; varying float vT; varying float vY;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nint ti = int(vT + .5); vec3 gc = gC[ti], bc = bC[ti]; diffuseColor.rgb = mix(gc, bc, .25) * .3;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0); float fl = (1.0 - smoothstep(.19, .198, vY)); vec3 tr = mix(gc * .7, bc * .4, fl); totalEmissiveRadiance += tr * (.25 + 1.5 * pow(1.0 - nv, 1.6) + .5 * smoothstep(.75, 1.0, nv)) * uAmb;'); };
  return m;
}
const typed = (mat, body) => { mat.onBeforeCompile = body; return mat; };
export function bottleMats() {
  const n = 5, lab = tex(cv(1024, 512 * n, g => BEERS.forEach((b, i) => { g.drawImage(LABELS[i], 0, 512 * i); }))); lab.anisotropy = 8;
  const vt = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;').replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(vMapUv.x, (4.0 - aT + vMapUv.y) / 5.0);\n#endif'); };
  const capC = BEERS.map(b => new THREE.Color(b.cap));
  return { glass: glassMat(), label: typed(new THREE.MeshStandardMaterial({ map: lab, roughness: .62 }), vt),
    cap: typed(new THREE.MeshStandardMaterial({ roughness: .28, metalness: .85 }), s => { s.uniforms.cC = { value: capC }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cC[5]; varying float vT;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = cC[int(vT + .5)];'); }) };
}
// ---- crate model
function crateGeo() {
  const l = CR_L - .006, w = CR_W - .006, h = CR_H - .008, t = .011, g = [], b = (a, c, d, x, y, z, r = .003) => g.push(at(rbox(a, c, d, r, 1), x, y, z));
  b(w, .012, l, 0, .006, 0); // floor
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b(.034, h, .034, sx * (w / 2 - .017), h / 2, sz * (l / 2 - .017), .008);
  for (const s of [-1, 1]) { b(t, .06, l - .05, s * (w / 2 - t / 2 - .002), .038, 0); b(w - .05, .06, t, 0, .038, s * (l / 2 - t / 2 - .002)); b(t + .006, .034, l - .02, s * (w / 2 - t / 2 - .001), h - .017, 0, .006); b(w - .02, .034, t + .006, 0, h - .017, s * (l / 2 - t / 2 - .001), .006); b(t, .012, l - .05, s * (w / 2 - t / 2 - .002), .145, 0); b(w - .05, .012, t, 0, .145, s * (l / 2 - t / 2 - .002)); }
  for (let i = 1; i < 5; i++) b(w - .02, .085, .003, 0, .055, -l / 2 + l * i / 5, .001); for (let i = 1; i < 4; i++) b(.003, .085, l - .02, -w / 2 + w * i / 4, .055, 0, .001);
  return merge(g);
}
export const CELL = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) CELL.push([(c - 1.5) * .0715, .014, (2 - r) * .0768]);
const CRATE_COL = [0xa8641c, 0x1d4f86, 0x1f5a34, 0x3a3a3c, 0x6d1734];
// crate index -> position. Order inside a pallet: top layer first, front row first
const XO = [2, 1, 3, 0, 4];
export function cratePos(ci, o) { const p = PAL[(ci / CRATES_PER_PALLET) | 0], k = ci % CRATES_PER_PALLET, ly = 4 - ((k / 10) | 0), m = k % 10; const j = ((ci * 7919) % 13 - 6) * .0004; return o.set(p.x + (XO[m % 5] - 2) * CR_W + j, p.y + PAL_BASE + ly * CR_H, p.z + (m < 5 ? .5 : -.5) * CR_L + j * 1.5); }
export function bottlePos(i, o) { i = Math.min(TOTAL - 1, i); const c = CELL[i % PER_CRATE]; cratePos((i / PER_CRATE) | 0, o); o.x += c[0]; o.y += c[1]; o.z += c[2]; return o; }
export const typeOf = i => beerType(Math.min(PALLETS - 1, (i / 1000) | 0));

export const PHONE = !!window.__TOUCH || matchMedia('(pointer:coarse)').matches;
const CAP = 26000, slot = new Uint16Array(NC); let impT, lastShell = -1, shellT = 0;
export const S = { cur: 0, done: 0, near: 200, R: 3.6 };
export let imp, crateG; let near, nb, woods, hidden = new Set(), lastP = new THREE.Vector3(1e9, 0, 0), lastCur = -1, lastDone = -1; const _m = new THREE.Matrix4(), _z = new THREE.Matrix4().makeScale(0, 0, 0), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
const colStart = {}; PAL.forEach((p, i) => { const k = p.row * COLS + p.col; if (colStart[k] == null) colStart[k] = i; }); const colH = {}; PAL.forEach(p => { const k = p.row * COLS + p.col; colH[k] = Math.max(colH[k] || 0, p.lv + 1); });
// remaining crate layers standing in a column
function layers(r, c, ahead = 0) { const k = r * COLS + c; if (colStart[k] == null) return 0; const c0 = colStart[k] * 50, gone = Math.max(0, S.cur + ahead - c0); return Math.max(0, colH[k] * 5 - Math.floor(gone / 10)); }

function bake(crG, crates, mats) { // photograph the real crate from three sides into an atlas: colour, then normals + roughness
  const LO = PHONE ? 2 : 1, W = 1920 / LO, H = 2000 / LO, mk = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: true }), rc = mk(), rn = mk(), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2), mode = { value: 0 }, face = { value: 0 };
  const sm = (part, map) => new THREE.ShaderMaterial({ side: THREE.FrontSide, uniforms: { mode, face, col: { value: new THREE.Color() }, bc: { value: new THREE.Color() }, map: { value: map || null }, dim: { value: new THREE.Vector3(CR_W / 2, CR_H, CR_L / 2) } }, vertexShader: 'varying vec3 vP,vN; varying vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float mode,face; uniform vec3 col,bc,dim; uniform sampler2D map; varying vec3 vP,vN; varying vec2 vU; void main(){ vec3 n=normalize(vN); float dt=max(0.,dim.y-vP.y), dz=dim.z-vP.z, dx=dim.x-vP.x; float d=face<.5?dt:(face<1.5?min(dt*1.2,dz):min(dt*1.2,dx)); float d2=face<.5?dt:(face<1.5?dz:dx); float ao=mix(.16,1.,exp(-max(d2,0.)*(face<.5?13.:26.)));
      vec3 c=col; float r=.5; ${part === 'glass' ? 'float nv=min(1.,abs(n.z)); c=col*.45+bc*(.1+.5*pow(1.-nv,1.3)); r=.1;' : part === 'label' ? 'c=texture2D(map,vU).rgb*.7; r=.6;' : part === 'cap' ? 'r=.32;' : 'c*=.85+.3*fract(sin(dot(floor(vP.xy*900.),vec2(12.9,78.2)))*437.); r=.48;'}
      gl_FragColor = mode<.5 ? vec4(c*ao,1.) : vec4(n*.5+.5, r + (1.-ao)*.35); }` });
  const mc = sm('crate'), mg = sm('glass'), mp = sm('cap'), mls = LABELS.map(c => { const t = tex(c); return sm('label', t); });
  const cr = new THREE.Mesh(crG, mc); sc.add(cr); const gs = [new THREE.LatheGeometry(profile(26), 28), sleeve(.036, .108, 28), capGeo(28)], bs = CELL.map(c => { const g = new THREE.Group(); g.position.set(...c); g.rotation.y = 1.571 + Math.sin(c[0] * 900 + c[2] * 700) * .5; g.add(new THREE.Mesh(gs[0], mg), new THREE.Mesh(gs[1], mls[0]), new THREE.Mesh(gs[2], mp)); sc.add(g); return g; });
  // back-fill so gaps read as dark interior
  const bf = new THREE.Mesh(new THREE.BoxGeometry(CR_W * .9, CR_H * .5, CR_L * .9), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { mode }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform float mode; void main(){ gl_FragColor = mode<.5?vec4(.006,.005,.004,1.):vec4(.5,.5,1.,.9); }' })); bf.position.y = CR_H * .3; sc.add(bf);
  const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
  for (const [rt, m] of [[rc, 0], [rn, 1]]) { mode.value = m; renderer.setRenderTarget(rt); renderer.setClearColor(m ? 0x8080ff : 0x050403, 1); renderer.clear();
    BEERS.forEach((b, ty) => { mc.uniforms.col.value.setHex(CRATE_COL[ty]); mg.uniforms.col.value.setHex(b.glass); mg.uniforms.bc.value.copy(GLOW[ty]); mg.uniforms.col.value.lerp(GLOW[ty], .3); mp.uniforms.col.value.setHex(b.cap); bs.forEach(g => g.children[1].material = mls[ty]);
      [[CR_W, CR_L], [CR_W, CR_H], [CR_L, CR_H]].forEach(([w, h], f) => { face.value = f; cam.left = -w / 2; cam.right = w / 2; cam.top = h / 2; cam.bottom = -h / 2; cam.near = 0; cam.far = 2; if (f === 0) { cam.position.set(0, 1, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); } else if (f === 1) { cam.position.set(0, CR_H / 2, 1); cam.up.set(0, 1, 0); cam.lookAt(0, CR_H / 2, 0); } else { cam.position.set(1, CR_H / 2, 0); cam.up.set(0, 1, 0); cam.lookAt(0, CR_H / 2, 0); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        rt.viewport.set(f * 640 / LO, ty * 400 / LO, 640 / LO, 400 / LO); rt.scissor.set(f * 640 / LO, ty * 400 / LO, 640 / LO, 400 / LO); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); }); });
    rt.scissorTest = false; rt.viewport.set(0, 0, W, H); }
  renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(0, 1); return [rc.texture, rn.texture];
}
export function buildStack() {
  BEERS.forEach(b => LABELS.push(labelCanvas(b))); crateG = crateGeo(); const crG = crateG, mats = bottleMats(), [tc, tn] = bake(crG);
  const g = new THREE.BoxGeometry(CR_W, CR_H, CR_L); g.translate(0, CR_H / 2, 0); // px,nx,py,ny,pz,nz
  const uv = g.attributes.uv, fc = [2, 2, 0, 0, 1, 1]; for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i, e = .004; uv.setXY(k, (fc[f] + e + uv.getX(k) * (1 - 2 * e)) / 3, e + uv.getY(k) * (1 - 2 * e)); }
  impT = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1); impT.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', impT);
  const m = new THREE.MeshStandardMaterial({ map: tc, normalMap: tn, roughness: 1, metalness: 0, envMapIntensity: 1.3 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vR; varying float vSd;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y = (aT + vMapUv.y) / 5.0; vNormalMapUv.y = (aT + vNormalMapUv.y) / 5.0; vR = fract(sin(dot(floor(instanceMatrix[3].xyz * 20.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); vSd = abs(normal.x);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR; varying float vSd;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (.8 + .4 * vR) * mix(1.25, .3, step(.5, vSd));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = texture2D(normalMap, vNormalMapUv).a + .4 * step(.5, vSd);'); };
  imp = new THREE.InstancedMesh(g, m, CAP); imp.castShadow = imp.receiveShadow = true; imp.frustumCulled = false; imp.count = 0; imp.instanceMatrix.setUsage(THREE.DynamicDrawUsage); world.add(imp);
  // wooden pallets
  const pg = []; for (const z of [-.33, 0, .33]) { pg.push(at(new THREE.BoxGeometry(1.5, .022, .11), 0, .011, z)); for (const x of [-.68, 0, .68]) pg.push(at(new THREE.BoxGeometry(.12, .085, .1), x, .064, z)); } for (let i = 0; i < 9; i++) pg.push(at(new THREE.BoxGeometry(.125, .022, .8), -.68 + i * .17, .128, 0)); const wg = merge(pg); { const p = wg.attributes.position, u = wg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * 1.1, (p.getZ(i) + p.getY(i)) * 1.1); }
  woods = new THREE.InstancedMesh(wg, M.wood, PALLETS); woods.frustumCulled = false; woods.castShadow = woods.receiveShadow = true; for (let s = 0; s < PALLETS; s++) { const p = PAL[PALLETS - 1 - s]; _m.makeTranslation(p.x, p.y, p.z); woods.setMatrixAt(s, _m); } world.add(woods);
  // close-up detail
  const MAXC = 260, MAXB = MAXC * PER_CRATE; near = new THREE.InstancedMesh(crG, new THREE.MeshPhysicalMaterial({ roughness: .42, clearcoat: .25, clearcoatRoughness: .4 }), MAXC); near.castShadow = near.receiveShadow = true; near.frustumCulled = false; near.setColorAt(0, new THREE.Color()); world.add(near);
  const bg = [new THREE.LatheGeometry(profile(20), 18), sleeve(.036, .108, 18), capGeo(18)], bT = new THREE.InstancedBufferAttribute(new Float32Array(MAXB), 1); nb = [mats.glass, mats.label, mats.cap].map((mt, i) => { bg[i].setAttribute('aT', bT); const x = new THREE.InstancedMesh(bg[i], mt, MAXB); x.frustumCulled = false; x.receiveShadow = true; x.castShadow = false; world.add(x); return x; }); nb.forEach(x => x.instanceMatrix = nb[0].instanceMatrix); nb.t = bT; near.count = 0; nb.forEach(x => x.count = 0);
  buildFly(mats); return mats;
}
const hide = (ci, on) => { const s = slot[ci] - 1; if (s < 0) return; if (on) imp.setMatrixAt(s, _z); else { cratePos(ci, _v); _m.makeTranslation(_v.x, _v.y, _v.z); imp.setMatrixAt(s, _m); } imp.instanceMatrix.addUpdateRange(s * 16, 16); imp.instanceMatrix.needsUpdate = true; };
// rebuild the visible shell: everything buried inside the pile is skipped
const LA = 220; // crates of head start, so nothing is missing between rebuilds
function shell() { const cur = S.cur, partial = S.done % PER_CRATE ? cur : -1, A = imp.instanceMatrix.array, T = impT.array, ly = new Int8Array(COLS * 14); let n = 0; slot.fill(0); for (let r = 0; r < 14; r++) for (let c = 0; c < COLS; c++) ly[r * COLS + c] = layers(r, c, LA);
  for (const k in colStart) { const H = colH[k] * 5, c0 = colStart[k] * 50, p = PAL[colStart[k]], r = p.row, q = p.col, F = r ? ly[(r - 1) * COLS + q] : 0, B = r < 13 ? ly[(r + 1) * COLS + q] : 0, Lh = q ? ly[r * COLS + q - 1] : 0, Rh = q < COLS - 1 ? ly[r * COLS + q + 1] : 0;
    for (let i = Math.max(0, cur - c0); i < H * 10; i++) { const ci = c0 + i; if (ci === partial) continue; const yi = H - 1 - ((i / 10) | 0), m = i % 10, x = XO[m % 5]; if (!(i < 10 || ci - 10 < cur + LA || (m < 5 ? F <= yi : B <= yi || ci - 5 < cur + LA) || (x === 0 && Lh <= yi) || (x === 4 && Rh <= yi))) continue; if (n >= CAP) break; cratePos(ci, _v); const o = n * 16; if (hidden.has(ci)) A.fill(0, o, o + 16); else { A.fill(0, o, o + 16); A[o] = A[o + 5] = A[o + 10] = A[o + 15] = 1; A[o + 12] = _v.x; A[o + 13] = _v.y; A[o + 14] = _v.z; } T[n] = beerType((ci / 50) | 0); slot[ci] = ++n; } }
  imp.count = n; imp.instanceMatrix.clearUpdateRanges(); imp.instanceMatrix.addUpdateRange(0, n * 16); imp.instanceMatrix.needsUpdate = true; impT.clearUpdateRanges(); impT.addUpdateRange(0, n); impT.needsUpdate = true; lastShell = cur * 2 + (partial >= 0 ? 1 : 0); shellT = performance.now(); }
export const shellCount = () => imp.count;
const cc = CRATE_COL.map(c => new THREE.Color(c)), yq = new THREE.Quaternion(), YA = new THREE.Vector3(0, 1, 0);
export function updateStack(done, force) {
  done = Math.min(TOTAL, Math.floor(done)); S.done = done; S.cur = (done / PER_CRATE) | 0; const moved = lastP.distanceToSquared(camera.position) > .3; const sk = S.cur * 2 + (done % PER_CRATE ? 1 : 0), due = sk !== lastShell && (force || performance.now() - shellT > 110); if (!force && done === lastDone && !moved && !due) return;
  if (S.cur !== lastCur || force) { if (S.cur - lastCur < 300) for (let c = Math.max(0, lastCur); c < S.cur; c++) hide(c, true); else force = true; woods.count = PALLETS - ((done / 1000) | 0); lastCur = S.cur; dirtyShadows(); }
  lastDone = done; lastP.copy(camera.position); const c = camera.position, pick = [];
  if (done % PER_CRATE) pick.push([-1, S.cur, 1]);
  const R = S.R; for (const k in colStart) { const p0 = PAL[colStart[k]]; const dx = Math.max(0, Math.abs(p0.x - c.x) - .75), dz = Math.max(0, Math.abs(p0.z - c.z) - .4); if (dx * dx + dz * dz > R * R) continue; const H = colH[k] * 5, c0 = colStart[k] * 50, r = p0.row, q = p0.col, fH = r ? layers(r - 1, q) : 0, lH = q ? layers(r, q - 1) : 0, rH = q < COLS - 1 ? layers(r, q + 1) : 0;
    for (let i = Math.max(0, S.cur - c0); i < H * 10; i++) { const ci = c0 + i; if (ci === S.cur && done % PER_CRATE) continue; const yi = H - 1 - ((i / 10) | 0), m = i % 10, top = i < 10 || ci - 10 < S.cur, front = m < 5 && fH <= yi, side = (XO[m % 5] === 0 && lH <= yi) || (XO[m % 5] === 4 && rH <= yi); if (!top && !front && !side) continue; cratePos(ci, _v); const d = _v.distanceToSquared(c); if (d < R * R) pick.push([d, ci, top ? 1 : 0]); } }
  pick.sort((a, b) => a[0] - b[0]); if (pick.length > S.near) pick.length = S.near;
  const now = new Set(pick.map(p => p[1])); for (const h of hidden) if (!now.has(h) && h >= S.cur) hide(h, false); for (const h of now) if (!hidden.has(h)) hide(h, true); hidden = now;
  if (due || force) shell();
  let n = 0; pick.forEach(([d, ci, full], i) => { cratePos(ci, _v); near.setMatrixAt(i, _m.makeTranslation(_v.x, _v.y, _v.z)); const ty = beerType((ci / 50) | 0); near.setColorAt(i, cc[ty]); const from = ci === S.cur ? done % PER_CRATE : 0, to = full ? 20 : 12; for (let b = from; b < to; b++) { const e = CELL[b]; yq.setFromAxisAngle(YA, 1.571 + Math.sin(ci * 3.7 + b * 5.1) * .7); nb[0].setMatrixAt(n, _m.compose(new THREE.Vector3(_v.x + e[0], _v.y + e[1], _v.z + e[2]), yq, _s)); nb.t.array[n++] = ty; } });
  near.count = pick.length; near.instanceMatrix.needsUpdate = true; near.instanceColor.needsUpdate = true; nb.forEach(x => x.count = n); nb[0].instanceMatrix.needsUpdate = true; nb.t.needsUpdate = true;
}
// where does the view ray meet the stack? returns distance or null
export function aimStack(o, d, max) { const c0 = S.cur; if (S.done >= TOTAL) return null; for (let s = .15; s < max; s += .12) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y < 0) return null; const c = Math.round(x / COL_W + (COLS - 1) / 2), r = Math.round((-1.65 - z) / ROW_D); if (r < 0 || r > 13 || c < 0 || c >= COLS) continue; if (Math.abs(x - (c - (COLS - 1) / 2) * COL_W) > .84 || Math.abs(z - (-1.65 - r * ROW_D)) > .42) continue; const H = layers(r, c); if (H && y < Math.ceil(H / 5) * PAL_BASE + H * CR_H + .02) return s; } return null; }
export function stackBlocks(x, z) { const c = Math.round(x / COL_W + (COLS - 1) / 2), r = Math.round((-1.65 - z) / ROW_D); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const a = c + i, b = r + j; if (a < 0 || a >= COLS || b < 0 || b > 13 || !layers(b, a)) continue; if (Math.abs(x - (a - (COLS - 1) / 2) * COL_W) < 1.05 && Math.abs(z - (-1.65 - b * ROW_D)) < .7) return true; } return false; }

// ---- flying bottles
const FN = 260, fl = []; let fm, fT, fi = 0;
function buildFly(mats) { const g = [new THREE.LatheGeometry(profile(16), 14), sleeve(.036, .108, 14), capGeo(14)]; fT = new THREE.InstancedBufferAttribute(new Float32Array(FN), 1); fm = [mats.glass, mats.label, mats.cap].map((m, i) => { g[i].setAttribute('aT', fT); const x = new THREE.InstancedMesh(g[i], m, FN); x.frustumCulled = false; x.castShadow = i === 0; for (let k = 0; k < FN; k++) x.setMatrixAt(k, _z); scene.add(x); return x; }); for (let k = 0; k < FN; k++) fl.push({ on: false, a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, d: 1, h: 1, r: new THREE.Vector3(), e: 0 }); }
export function fly(a, b, type, dur = .7, arc = 1, end = 0, delay = 0, cb = null, cap = true) { const f = fl[fi]; fi = (fi + 1) % FN; f.on = true; f.a.copy(a); f.b.copy(b); f.t = -delay; f.d = dur; f.h = arc; f.end = end; f.cb = cb; f.cap = cap; f.sp = 4 + Math.random() * 9; f.r.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); fT.setX(fl.indexOf(f), type); fT.needsUpdate = true; return f; }
const _e = new THREE.Vector3(), _sc = new THREE.Vector3();
export function updateFly(dt) { let any = false; fl.forEach((f, k) => { if (!f.on) return; any = true; f.t += dt; if (f.t < 0) return; const u = Math.min(1, f.t / f.d), e = u * u * (3 - 2 * u); if (u >= 1) { f.on = false; fm.forEach(x => x.setMatrixAt(k, _z)); f.cb && f.cb(); return; } _e.lerpVectors(f.a, f.b, e); _e.y += Math.sin(Math.PI * e) * f.h; _q.setFromAxisAngle(f.r, f.sp * f.t); const s = 1 + (f.end ? (f.end - 1) * e * e : 0); _m.compose(_e, _q, _sc.setScalar(s)); fm[0].setMatrixAt(k, _m); fm[1].setMatrixAt(k, _m); fm[2].setMatrixAt(k, f.cap ? _m : _z); }); if (any) fm.forEach(x => x.instanceMatrix.needsUpdate = true); }
