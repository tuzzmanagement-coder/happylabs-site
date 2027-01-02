// The Kestrel 220: every part is real geometry with its own id. A state texture says which ids are fitted,
// how many of a panel's rivets are in, and when it landed, so the whole aircraft stays a handful of draw calls.
import { THREE, V, PI, TAU, cl, mix, ss, rng, M, IN, U, Q, patch, prep, box, cyl, pipe, lathe, bar, mat4, Batch, greeble, greebleRing, scene, wearTex, brushN } from './core.js';

export const TOTAL = 734000, R = 1.95, YC = 3.75, SP = .0197;      // SP = rivet pitch in metres
export const STAGES = [
  { n: 'Nose gear', d: 'Old Town', hero: 'wheel', say: 'A nose wheel, used as a tyre swing' },
  { n: 'Nose frame', d: 'Old Town', say: 'Frames and stringers, stacked in back yards' },
  { n: 'Nose skin', d: 'Main Street', hero: 'radome', say: 'The nose cone, in the square as a planter' },
  { n: 'Cockpit', d: 'Main Street', hero: 'yoke', say: 'A control yoke, outside the diner' },
  { n: 'Fuselage frames', d: 'Scrapyard', say: 'Frames under the crushed cars' },
  { n: 'Fuselage skin', d: 'Farm', hero: 'door', say: 'The cabin door, on the chicken shed' },
  { n: 'Wing structure', d: 'Scrapyard', hero: 'gear', say: 'The main landing gear, holding up a sign' },
  { n: 'Wing skin', d: 'Harbour', say: 'Wing panels in shipping containers' },
  { n: 'Tail', d: 'Pine Ridge', hero: 'fin', say: 'The tail fin, standing in the pines' },
  { n: 'Cabin', d: 'Main Street', say: 'Airline seats in the barber shop' },
  { n: 'Engines', d: 'Harbour', hero: 'engine', say: 'Two engines, sealed since 1979' }
];
// ---------- shape ----------
export function sec(z) { if (z > 11.5) { const t = cl((18.5 - z) / 7, 0, 1); return { r: R * Math.pow(1 - Math.pow(1 - t, 2.15), .6), y: -.58 * Math.pow(1 - t, 2.1) }; } if (z < -8) { const s = cl((-8 - z) / 11.6, 0, 1.08), r = R * (1 - .86 * Math.pow(s, 1.55)); return { r, y: (R - r) * .74 }; } return { r: R, y: 0 }; }
const skinP = (z, a, k = 0) => { const s = sec(z), r = s.r + k; return V(Math.sin(a) * r, YC + s.y + Math.cos(a) * r, z); };
const foil = (x, t) => (x = cl(x, 0, 1), 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4));
// generic lifting surface: p(u across span 0..1, c chord 0..1, side +1/-1)
function surf(o) { return (u, c, sd, k = 0) => { const ch = mix(o.c0, o.c1, u), x = mix(o.x0, o.x1, u), z = mix(o.z0, o.z1, u) - c * ch, th = (foil(c, mix(o.t0, o.t1, u)) + .0015) * ch * sd + (o.cam || 0) * ch * 4 * c * (1 - c) + k * sd, y = mix(o.y0, o.y1, u); return o.fin ? V(th, x, z) : V(x * o.s, y + th, z); }; }
const WING = s => surf({ s, x0: 1.55, x1: 17.1, c0: 6.6, c1: 1.5, z0: 3.9, z1: -4.1, y0: 2.55, y1: 4.0, t0: .135, t1: .1, cam: .018 }), STAB = s => surf({ s, x0: .55, x1: 6.3, c0: 3.1, c1: 1.15, z0: -15.3, z1: -18, y0: 5.2, y1: 5.65, t0: .09, t1: .08 }), FIN = surf({ fin: 1, s: 1, x0: 5.2, x1: 11.4, c0: 5.1, c1: 1.9, z0: -13.2, z1: -18, y0: 0, y1: 0, t0: .09, t1: .08 });
export const ENG = s => V(5.45 * s, 1.72, 4.1); const nac = (t) => { const r = .66 + .46 * Math.pow(Math.sin(PI * cl(.16 + t * .66, 0, 1)), .7); return r; };   // nacelle radius along its length

// ---------- part store ----------
export const P = { parts: [], skins: [], stage: STAGES.map(() => []), hero: {} };
const acc = {}; let W = 64; const skinG = { p: [], n: [], uv: [], id: [], dim: [], win: [] };
const c0 = new THREE.Color();
// place(stage, {mat: [[geo,colour],...]}, extra): adds one physical part made of one or more materials
function part(stage, name, list, o = {}) {
  const id = P.parts.length + 1, bb = new THREE.Box3(), rec = { id, stage, name, riv: 0, fill: 0, on: false, w: o.w || 1, n: V(0, 1, 0), hero: o.hero };
  for (let [k, g, col] of list) { g = prep(g, col); if (window.__T && isNaN(g.attributes.position.array.reduce((a, b) => a + b, 0))) console.warn('NaN', name, k); const a = acc[k] ||= { position: [], normal: [], uv: [], color: [], id: [] }; for (const t of ['position', 'normal', 'uv', 'color']) a[t].push(g.attributes[t].array); const n = g.attributes.position.count; a.id.push(new Float32Array(n).fill(id)); g.computeBoundingBox(); bb.union(g.boundingBox); }
  rec.c = o.c || bb.getCenter(V()); rec.s = bb.getSize(V()).length() / 2; rec.n.copy(rec.c).sub(V(0, YC, rec.c.z)); if (rec.n.lengthSq() < .01) rec.n.set(0, 1, 0); rec.n.normalize(); P.parts.push(rec); P.stage[stage].push(rec); if (o.hero) P.hero[o.hero] = (P.hero[o.hero] || []).concat(rec); return rec;
}
// skin panel: f(u,v) -> point, with u along the grain
function skin(stage, name, f, nu, nv, o = {}) {
  const id = P.parts.length + 1, g = skinG, pt = [], e = 1e-3; let w = 0, h = 0;
  const m0 = f(.5, .5), out = o.out || V(m0.x, m0.y - YC - sec(m0.z).y, 0), sg = f(.51, .5).sub(f(.49, .5)).cross(f(.5, .51).sub(f(.5, .49))).dot(out) < 0 ? -1 : 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a = f(Math.min(1, u + e), v).sub(f(Math.max(0, u - e), v)), b = f(u, Math.min(1, v + e)).sub(f(u, Math.max(0, v - e))); pt.push([p, a.cross(b).normalize().multiplyScalar(sg), u, v]); }
  w = f(0, .5).distanceTo(f(1, .5)); h = f(.5, 0).distanceTo(f(.5, 1)); const A = (i, j) => pt[j * (nu + 1) + i], push = q => { g.p.push(q[0].x, q[0].y, q[0].z); g.n.push(q[1].x, q[1].y, q[1].z); g.uv.push(q[2], q[3]); g.id.push(id); g.dim.push(w, h); g.win.push(o.win || 0); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = A(i, j), b = A(i + 1, j), c = A(i + 1, j + 1), d = A(i, j + 1); (sg > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]).forEach(push); }
  // rivet lattice; the shader counts in exactly the same order
  const na = Math.max(2, Math.floor((w - .05) / SP)), rows = Math.max(2, Math.round(h / .115) + 1), nb = Math.max(1, Math.floor((h - .07) / SP));
  const mid = pt[((nv >> 1)) * (nu + 1) + (nu >> 1)]; const rec = { id, stage, name, f, skin: true, riv: na * rows + nb * 4, fill: 0, on: false, w: 1, c: f(.5, .5), n: mid[1].clone(), s: Math.hypot(w, h) / 2, dimW: w, dimH: h };
  P.parts.push(rec); P.stage[stage].push(rec); P.skins.push(rec); return rec;
}
// ---------- build ----------
function arcC(z, a0, a1, dep, wd) { // C-section frame segment with lightening holes suggested by stepped web
  const n = 9, pos = [], ix = [], uv = [], pr = [[0, -wd / 2], [0, wd / 2], [-.012, wd / 2], [-.012, .006], [-dep, .006], [-dep, wd * .35], [-dep - .006, wd * .35], [-dep - .006, -.004], [-.012, -.004], [-.012, -wd / 2]];
  for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n); pr.forEach(([r, dz], k) => { const p = skinP(z + dz, a, r - .012); pos.push(p.x, p.y, p.z); uv.push(k * .03, i * .2); }); } const m = pr.length; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * m + k, b = i * m + (k + 1) % m; ix.push(a, a + m, b, b, a + m, b + m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
function rib(f, u, th = .014) { const sh = new THREE.Shape(), n = 16, pts = []; const o = f(u, 0, 1), xa = f(u, .5, 1); const L = (c, s) => { const p = f(u, c, s, -.012); return [p.z - o.z, p.y]; }; for (let i = 0; i <= n; i++) pts.push(L(.06 + .9 * i / n, 1)); for (let i = n; i >= 0; i--) pts.push(L(.06 + .9 * i / n, -1)); sh.setFromPoints(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const c of [.18, .31, .44, .57, .69]) { const a = L(c, 1), b = L(c, -1), r = Math.abs(a[1] - b[1]) * .3; if (r > .03) { const h = new THREE.Path(); h.absarc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r, 0, TAU, true); sh.holes.push(h); } } const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 14 }); g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, 1, 0), V(1, 0, 0))); g.translate(xa.x - th / 2, 0, o.z); g.computeVertexNormals(); return g; }
function wheel(r, w, x, y, z) { const t = [], rr = r * .56, N = 26; for (let i = 0; i <= N; i++) { const a = -PI / 2 + PI * i / N; let q = Math.pow(Math.max(0, Math.cos(a)), .45), px = rr + (r - rr) * q, py = Math.sin(a) * w / 2; const k = Math.abs(py) / (w / 2); if (k < .7) for (const gk of [0, .3, .58]) if (Math.abs(k - gk) < .045) px -= r * .022; t.push([px, py]); } const tyre = lathe(t, 64), hub = lathe([[0, -w * .2], [rr * .3, -w * .2], [rr * .34, -w * .08], [rr * .8, -w * .12], [rr * .84, -w * .42], [rr * 1.02, -w * .44], [rr * 1.02, w * .44], [rr * .84, w * .42], [rr * .8, w * .12], [rr * .34, w * .08], [rr * .3, w * .28], [0, w * .28]], 40), list = [['rubber', tyre], ['steel', hub, 0xd8dade]]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; for (const sd of [-1, 1]) list.push(['dark', cyl(r * .03, .03, 6).translate(Math.cos(a) * rr * .58, sd * w * .12, Math.sin(a) * rr * .58)]); } return list.map(([k, g, c]) => [k, g.rotateZ(PI / 2).translate(x, y, z), c]); }
const bolts = (n, r, x, y, z, ax = 'y') => { const l = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, g = cyl(.011, .02, 6); g.translate(Math.cos(a) * r, 0, Math.sin(a) * r); if (ax === 'x') g.rotateZ(PI / 2); if (ax === 'z') g.rotateX(PI / 2); g.translate(x, y, z); l.push(['steel', g]); } return l; };
// wraps greeble() so its output becomes part geometry
function gree(fn) { const B = new Batch(M); fn(B); const l = []; for (const k in B.b) for (const g of B.b[k]) { l.push([['green', 'red', 'lamp'].includes(k) ? 'brass' : k, g, null]); } return l; }

export function buildPlane() {
  const s0 = 0, r = rng(5), ng = V(0, 0, 13.55);
  // ---- 0 nose gear
  const x = .2, wy = .37; part(0, 'nose wheel', wheel(.37, .22, -x, wy, ng.z), { hero: 'wheel' }); part(0, 'nose wheel, right', wheel(.37, .22, x, wy, ng.z));
  part(0, 'axle', [['titan', cyl(.045, .52, 20).rotateZ(PI / 2).translate(0, wy, ng.z)], ['dark', cyl(.07, .1, 20).rotateZ(PI / 2).translate(0, wy, ng.z)]]);
  part(0, 'oleo piston', [['chrome', cyl(.052, .7, 28).translate(0, .76, ng.z)], ['steel', cyl(.085, .09, 24).translate(0, .46, ng.z)]]);
  part(0, 'outer cylinder', [['paint', lathe([[.07, 0], [.095, 0], [.095, .06], [.08, .08], [.08, .62], [.1, .66], [.1, .78], [.08, .8], [.08, 1.02], [0, 1.02]], 32).translate(0, 1.06, ng.z), 0xdfe3e6], ...bolts(8, .085, 0, 1.1, ng.z)]);
  for (const sd of [-1, 1]) part(0, 'torque link', [['steel', bar(V(sd * .05, 1.08, ng.z - .1), V(sd * .03, .8, ng.z - .3), .03, .05, .008)], ['steel', bar(V(sd * .03, .8, ng.z - .3), V(sd * .05, .5, ng.z - .07), .03, .05, .008)], ['dark', cyl(.022, .14, 12).rotateZ(PI / 2).translate(0, .8, ng.z - .3)]]);
  for (const sd of [-1, 1]) part(0, 'drag brace', [['paint', bar(V(sd * .06, 1.5, ng.z), V(sd * .3, 2.05, ng.z + .95), .05, .07, .012), 0xdfe3e6], ...bolts(4, .03, sd * .3, 2.03, ng.z + .9, 'x')]);
  part(0, 'retraction actuator', [['chrome', bar(V(0, 1.72, ng.z - .04), V(0, 1.93, ng.z - .42), .035, .035, .016)], ['dark', bar(V(0, 1.9, ng.z - .38), V(0, 2.14, ng.z - .85), .075, .075, .03)]]);
  part(0, 'steering unit', [['dark', box(.3, .1, .2, .02).translate(0, 1.62, ng.z)], ['brass', cyl(.03, .36, 14).rotateZ(PI / 2).translate(0, 1.62, ng.z + .12)], ...bolts(6, .07, 0, 1.68, ng.z)]);
  for (const sd of [-1, 1]) part(0, 'taxi light', [['steel', lathe([[0, 0], [.075, .01], [.085, .05], [.085, .07], [0, .07]], 24).rotateX(PI / 2).translate(sd * .15, 1.38, ng.z + .1)], ['glass', lathe([[0, .085], [.05, .08], [.08, .07]], 24).rotateX(PI / 2).translate(sd * .15, 1.38, ng.z + .1)], ['dark', box(.16, .025, .03, .005).translate(sd * .1, 1.38, ng.z + .08)]]);
  for (let i = 0; i < 4; i++) { const a = (i - 1.5) * .05; part(0, 'hydraulic line', [[i % 2 ? 'dark' : 'brass', pipe([V(a, 2.0, ng.z - .1), V(a * 1.6, 1.7, ng.z - .1), V(a * 1.4, 1.2, ng.z - .09), V(a * 2.4, .9, ng.z - .16), V(a * 1.3, .5, ng.z - .09)], .008, 7)]]); }
  part(0, 'gear beam', [['primer', box(.78, .13, .16, .02).translate(0, 2.07, ng.z)], ...bolts(8, .2, 0, 2.0, ng.z)]);
  for (const sd of [-1, 1]) part(0, 'wheel-well wall', gree(B => greeble(B, mat4(sd * .44, 2.27, ng.z + .05, 0, -sd * PI / 2), 2.0, .55, { seed: 8 + sd, depth: .07, pal: [0x97a45a, 0x8a9650, 0xa8ad8a, 0x7b8449], lights: false })), { w: 1 });
  part(0, 'wheel-well roof', gree(B => greeble(B, mat4(0, 2.56, ng.z + .05, PI / 2), .86, 2.0, { seed: 31, depth: .06, pal: [0x97a45a, 0x8a9650, 0xa8ad8a], lights: false })));
  // ---- frames + stringers
  const rings = []; for (let i = 0; i <= 38; i++) rings.push(17.42 - i * .972); const NA = 18, da = TAU / NA;
  const bay = (z, a) => z > 12.45 && z < 14.75 && Math.cos(a) < -.94;
  const hoops = []; for (let i = 0; i < 38; i++) hoops.push(rings[i], (rings[i] + rings[i + 1]) / 2); hoops.push(rings[38]);
  for (const z of hoops) { const st = z > 8.7 ? 1 : 4, big = Math.abs(z - 8.68) < .01; for (let k = 0; k < 6; k++) { const a0 = -PI + .0 + k * TAU / 6, a1 = a0 + TAU / 6; if (z > 12.45 && z < 14.75 && (k === 0 || k === 5)) { const c = .34 * R / sec(z).r; part(st, 'frame segment', [['primer', k ? arcC(z, a0, a1 - c, .09, .05) : arcC(z, a0 + c, a1, .09, .05)]]); } else part(st, 'frame segment', [['primer', arcC(z, a0, a1, .09, .05)]]); } }
  for (let i = 0; i < 38; i++) for (let k = 0; k < NA * 2; k++) { const a = (k + .5) * da / 2, z0 = rings[i], z1 = rings[i + 1]; if (bay((z0 + z1) / 2, a)) continue; const p = skinP(z0 - .01, a, -.03), e = skinP(z1 + .01, a, -.03), g = bar(p, e, .028, .045, 0); part(z1 > 8.5 ? 1 : 4, 'stringer', [[k % 7 ? 'primer' : 'steel', g, k % 7 ? 0xffffff : 0xdadada]]); }
  for (let i = 1; i < 52; i++) { const z = 14.2 - i * .486; if (z > -10) part(z > 8.7 ? 1 : 4, 'floor beam', [['primer', box(3.3, .15, .03).translate(0, YC - .52, z), 0xffffff], ['steel', box(3.3, .02, .07).translate(0, YC - .44, z)], ...[-1, 1].map(s => ['primer', box(.04, .75, .03).translate(s * 1.1, YC - .95, z)])]); }
  // ---- skins
  for (let i = 0; i < 38; i++) for (let k = 0; k < NA; k++) {
    const z0 = rings[i], z1 = rings[i + 1], a0 = (k - .5) * da, a1 = a0 + da, am = (a0 + a1) / 2, zm = (z0 + z1) / 2, st = z1 > 8.5 ? 2 : 5, f = (e => (u, v) => skinP(mix(z0, z1, u), mix(a0, a1, v), e))(.006);
    if (bay(zm, am)) continue; const up = Math.cos(am);
    if (zm > 14.6 && zm < 15.9 && up > .42) { glassPane(2, f, am); continue; }                     // windscreen
    if (i === 6 && k === NA - 4 || i === 6 && k === NA - 5) continue;                              // forward door opening
    const win = zm < 9.6 && zm > -9.5 && (k === 4 || k === NA - 4) ? 1 : 0; skin(st, win ? 'window belt panel' : 'skin panel', f, 3, 3, { win });
  }
  { const z0 = rings[6], z1 = rings[7], a0 = (-5.5) * da, a1 = (-3.5) * da; const f = (u, v) => skinP(mix(z0 - .01, z1 + .01, u), mix(a0 + .005, a1 - .005, v), .01); const gs = patchG(f, 6, 12); part(5, 'cabin door', [['plastic', gs, 0xd9dcde], ['steel', box(.05, .05, .32, .015).applyMatrix4(mat4(-R - .05, YC + .05, (z0 + z1) / 2)), 0xffffff], ['glass', patchG((u, v) => skinP(mix(z0, z1, .38 + u * .24), mix(a0, a1, .72 + v * .1), .018), 3, 3)]], { hero: 'door' }); }
  { const pts = []; for (let i = 0; i <= 22; i++) { const z = 17.42 + 1.08 * Math.pow(i / 22, .7); pts.push(z); } const g = new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const th = Math.acos(cl(p.getY(i), 0, 1)), z = 18.5 - 1.08 * Math.pow(th / (PI / 2), 1.7), a = Math.atan2(p.getX(i), p.getZ(i)), q = skinP(z, a, .006); p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals(); fixN(g, V(0, YC - .4, 16)); part(2, 'radome', [['plastic', g, 0xc4c8ca]], { hero: 'radome' }); }
  { const z = rings[38]; part(5, 'tail cone', [['titan', lathe([[sec(z).r, 0], [sec(z).r * .8, .5], [.14, .95], [.12, .95], [.1, .5]], 28).rotateX(-PI / 2).translate(0, YC + sec(z).y, z)], ['dark', cyl(.11, .2, 20).rotateX(PI / 2).translate(0, YC + sec(z).y, z - .75)]]); }
  // ---- 3 cockpit
  const cz = 14.35, fy = YC - .44;
  for (let i = 0; i < 6; i++) part(3, 'cockpit floor', [['dark', box(2.5 - i * .02, .03, .48, .005).translate(0, fy, 15.1 - i * .5), 0xaaaaaa]]);
  for (let i = 0; i < 5; i++) part(3, 'instrument panel', [...gree(B => greeble(B, mat4((i - 2) * .36, fy + .78, 15.05, -.25, PI), .35, .42, { seed: 50 + i, depth: .03, min: .08, n: 5, pipes: 0, pal: [0x24272b, 0x2e3237, 0x1d2023] })), ['pane', box(.2, .15, .012, .004).applyMatrix4(mat4((i - 2) * .36, fy + .84, 15.0, -.25)), 0xffffff]]);
  part(3, 'glareshield', [['plastic', box(1.95, .05, .5, .02).applyMatrix4(mat4(0, fy + 1.04, 15.18, -.1)), 0x1b1c1e]]);
  part(3, 'centre pedestal', [...gree(B => greeble(B, mat4(0, fy + .5, 14.42, -PI / 2), .36, .8, { seed: 71, depth: .04, min: .07, n: 6, pipes: 0, pal: [0x2b2e33, 0x3a3e44, 0x202226] })), ['dark', box(.36, .5, .8, .02).translate(0, fy + .25, 14.42)], ...[-1, 1].map(s => ['steel', bar(V(s * .04, fy + .5, 14.6), V(s * .04, fy + .72, 14.68), .025, .02, .005)])]);
  for (const s of [-1, 1]) { part(3, 'pilot seat', seat(s * .55, fy, 14.0, 1)); part(3, s < 0 ? 'control yoke' : 'control yoke, right', yoke(s * .55, fy, 14.62), s < 0 ? { hero: 'yoke' } : {}); part(3, 'rudder pedals', [['steel', box(.1, .16, .03, .01).applyMatrix4(mat4(s * .55 - .12, fy + .2, 15.1, -.5))], ['steel', box(.1, .16, .03, .01).applyMatrix4(mat4(s * .55 + .12, fy + .2, 15.1, -.5))]]); }
  for (let i = 0; i < 4; i++) part(3, 'overhead panel', gree(B => greeble(B, mat4((i % 2 - .5) * .42, fy + 1.66, 14.3 - (i >> 1) * .44, PI / 2), .4, .42, { seed: 90 + i, depth: .03, min: .07, n: 6, pipes: 0, pal: [0x33373d, 0x262a2e] })));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) part(3, 'avionics rack', gree(B => greeble(B, mat4(s * 1.35, fy + .7, 13.2 - i * .6, 0, -s * PI / 2), .58, 1.3, { seed: 100 + i * 2 + s, depth: .12, n: 6, min: .12 })));
  part(3, 'cockpit bulkhead', [['plastic', box(1.0, 1.9, .05, .01).translate(-1.0, fy + .95, 11.75), 0xb9bdb9], ['plastic', box(1.0, 1.9, .05, .01).translate(1.0, fy + .95, 11.75), 0xb9bdb9]]);
  // ---- 6 wings
  for (const s of [-1, 1]) {
    const f = WING(s); for (let i = 0; i <= 26; i++) part(6, 'wing rib', [['primer', rib(f, i / 26)]]);
    for (const c of [.14, .38, .64]) for (let i = 0; i < 13; i++) { const u0 = i / 13, u1 = (i + 1) / 13, a = f(u0, c, 1, -.014), b = f(u1, c, 1, -.014), d = f(u0, c, -1, -.014), e = f(u1, c, -1, -.014); part(6, 'spar section', [['primer', quadSlab(a, b, e, d, .022)], ['steel', bar(a, b, .07, .012)], ['steel', bar(d, e, .07, .012)]]); }
    for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) for (const sd of [1, -1]) { const c = .2 + j * .062; part(6, 'wing stringer', [['primer', bar(f(i / 9, c, sd, -.02), f((i + 1) / 9, c, sd, -.02), .02, .035)]]); }
    // main gear
    const gx = 2.95 * s, gz = -.9; part(6, s < 0 ? 'main landing gear' : 'main wheel', wheel(.56, .36, gx - .32, .56, gz), s < 0 ? { hero: 'gear' } : {}); part(6, 'main wheel', wheel(.56, .36, gx + .32, .56, gz)); part(6, 'main gear leg', [['chrome', cyl(.085, .8, 32).translate(gx, 1.05, gz)], ['paint', lathe([[.1, 0], [.15, 0], [.15, .1], [.125, .13], [.125, 1.0], [.16, 1.05], [.16, 1.3], [0, 1.3]], 36).translate(gx, 1.4, gz), 0xdfe3e6], ['titan', cyl(.07, .95, 24).rotateZ(PI / 2).translate(gx, .56, gz)], ...bolts(10, .135, gx, 1.45, gz)]);
    part(6, 'brake pack', [...[-1, 1].map(k => ['dark', cyl(.24, .12, 32).rotateZ(PI / 2).translate(gx + k * .14, .56, gz)]), ...[-1, 1].flatMap(k => bolts(8, .2, gx + k * .07, .56, gz, 'x'))]); part(6, 'side stay', [['paint', bar(V(gx, 1.75, gz), V(gx - s * 1.0, 2.5, gz), .08, .1, .02), 0xdfe3e6], ['chrome', bar(V(gx, 2.0, gz - .05), V(gx - s * .6, 2.55, gz - .4), .05, .05, .02)]]);
    for (const k of [-1, 1]) part(6, 'torque link', [['steel', bar(V(gx + k * .06, 1.45, gz - .13), V(gx + k * .04, 1.05, gz - .42), .04, .07, .01)], ['steel', bar(V(gx + k * .04, 1.05, gz - .42), V(gx + k * .06, .64, gz - .08), .04, .07, .01)]]); for (let i = 0; i < 3; i++) part(6, 'brake line', [['dark', pipe([V(gx + .1 * i - .1, 2.5, gz + .1), V(gx + .05 * i - .05, 1.8, gz + .15), V(gx + .06 * i - .06, 1.1, gz + .16), V(gx + .1 * i - .1, .7, gz + .14)], .011, 7)]]);
    // skins: leading edge to flap line, both faces
    for (const sd of [1, -1]) for (let i = 0; i < 20; i++) for (let j = 0; j < 6; j++) { const u0 = i / 20, u1 = (i + 1) / 20, cs = [0, .1, .26, .43, .6, .78, 1], a = cs[j], b = cs[j + 1]; skin(7, j === 0 ? 'leading edge' : j === 5 ? 'flap panel' : 'wing panel', (u, v) => f(mix(u0, u1, u), mix(a, b, j === 0 ? v * v : v), sd), 2, j === 0 ? 7 : 3, { out: V(0, sd, 0) }); }
    part(7, 'wingtip', [['plastic', (() => { const g = new THREE.BufferGeometry(), pos = [], n = 14; for (let i = 0; i < n; i++) { const A = f(1, i / n, 1), B = f(1, (i + 1) / n, 1), C = f(1, (i + 1) / n, -1), E = f(1, i / n, -1), o = V(s * .28, .5, -.5); const A2 = A.clone().add(o.clone().multiplyScalar(1)).lerp(V(17.5 * s, 4.9, -5.3), .55), B2 = B.clone().add(o).lerp(V(17.5 * s, 4.9, -5.3), .55), C2 = C.clone().add(o).lerp(V(17.5 * s, 4.9, -5.3), .55), E2 = E.clone().add(o).lerp(V(17.5 * s, 4.9, -5.3), .55); for (const q of [A, B, B2, A, B2, A2, E, C2, C, E, E2, C2, A2, B2, C2, A2, C2, E2]) pos.push(q.x, q.y, q.z); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); fixN(g, V(16.9 * s, 4, -4.9)); return g; })(), 0xe8eaec], ['glass', box(.05, .05, .2, .02).translate(17.2 * s, 4.1, -4.2)]]);
    for (let i = 0; i < 4; i++) { const u = .2 + i * .2, p = f(u, .72, -1); part(7, 'flap track fairing', [['plastic', new THREE.SphereGeometry(1, 20, 12).scale(.13, .16, .95).translate(p.x, p.y - .06, p.z - .15), 0xe2e5e7]]); }
  }
  for (let i = 0; i < 5; i++) part(6, 'centre wing box', [['primer', box(3.2, .6, .05, .01).translate(0, 2.5, 3.0 - i * 1.25)], ...bolts(12, .25, 0, 2.5, 3.03 - i * 1.25, 'z')]);
  // ---- 8 tail
  part(8, 'fin frame', [...[.15, .45, .7].map(c => ['primer', quadSlab(FIN(0, c, 1, -.02), FIN(1, c, 1, -.02), FIN(1, c, -1, -.02), FIN(0, c, -1, -.02), .03)]), ...[0, .2, .4, .6, .8, 1].map(u => { const a = FIN(u, .05, 1), b = FIN(u, .96, 1); return ['primer', box(.24 * (1 - u * .6), .05, a.z - b.z).translate(0, a.y, (a.z + b.z) / 2)]; })], { hero: 'fin' });
  for (const sd of [1, -1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const cs = [0, .12, .32, .52, .72, 1], a = cs[j], b = cs[j + 1]; skin(8, 'fin panel', (u, v) => FIN(mix(i / 9, (i + 1) / 9, u), mix(a, b, j ? v : v * v), sd), 2, j ? 3 : 7, { out: V(sd, 0, 0) }); }
  part(8, 'fin cap', [['plastic', new THREE.SphereGeometry(1, 20, 12).scale(.09, .13, .95).translate(0, 11.42, -18.95), 0xe8eaec]]);
  for (const s of [-1, 1]) { const f = STAB(s); for (let i = 0; i <= 8; i++) part(8, 'stabiliser rib', [['primer', rib(f, i / 8, .012)]]); for (const c of [.2, .6]) part(8, 'stabiliser spar', [['primer', quadSlab(f(0, c, 1, -.01), f(1, c, 1, -.01), f(1, c, -1, -.01), f(0, c, -1, -.01), .02)]]); for (const sd of [1, -1]) for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const cs = [0, .14, .42, .7, 1], a = cs[j], b = cs[j + 1]; skin(8, 'stabiliser panel', (u, v) => f(mix(i / 8, (i + 1) / 8, u), mix(a, b, j ? v : v * v), sd), 2, j ? 3 : 6, { out: V(0, sd, 0) }); } }
  // ---- 9 cabin
  for (let i = 0; i < 21; i++) { const z = 9.1 - i * .9; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) part(9, 'seat', seat(s * (.5 + k * .46), fy, z, 0)); for (const s of [-1, 1]) part(9, 'overhead bin', [['plastic', box(.5, .34, .87, .06).applyMatrix4(mat4(s * 1.25, YC + .98, z, 0, 0, s * .45)), 0xe4e5e2], ['steel', box(.02, .03, .14, .006).applyMatrix4(mat4(s * .98, YC + .83, z)), 0xffffff]]); }
  for (let i = 0; i < 22; i++) part(9, 'cabin floor', [['plastic', box(3.2, .025, .86).translate(0, fy + .01, 9.2 - i * .88), 0x3b4450]]);
  for (let i = 0; i < 38; i++) { const z0 = rings[i], z1 = rings[i + 1], zm = (z0 + z1) / 2; if (zm < 9.6 && zm > -9.5) for (const k of [4, -4]) for (const u of [.25, .75]) part(9, 'cabin window', [['glass', patchG((a, b) => skinP(mix(z0, z1, u - .13 + a * .26), (k - .5 + .5) * da + (b - .5) * .36 / R, -.004), 3, 3)], ['plastic', ringW(z0, z1, u, k * da), 0xd8dad8]]); }
  // ---- 10 engines
  for (const s of [-1, 1]) {
    const e = ENG(s), T = g => g.translate(e.x, e.y, e.z), hero = s < 0 ? { hero: 'engine' } : {};
    part(10, 'engine core', [...gree(B => { greebleRing(B, mat4(e.x, e.y, e.z - 1.2), .46, .85, { seed: 5 + s, n: 9, depth: .1, lights: false, pal: [0x8d8f94, 0xa39a86, 0x6d7075, 0x777a5f], pipes: 2 }); greebleRing(B, mat4(e.x, e.y, e.z - 2.05), .38, .8, { seed: 15 + s, n: 8, depth: .09, lights: false, pal: [0x9b8a72, 0x7c7468, 0x8d8f94], pipes: 2 }); }), ['titan', T(cyl(.42, 2.6, 40).rotateX(PI / 2).translate(0, 0, -1.4))]], hero);
    part(10, 'spinner', [['dark', T(lathe([[0, .42], [.06, .4], [.16, .28], [.25, .08], [.27, 0], [0, 0]], 40).rotateX(PI / 2).translate(0, 0, -.28)), 0x777777], ['plastic', T(pipe(Array.from({ length: 26 }, (_, i) => { const a = i / 25 * TAU * 1.1, k = i / 25; return V(Math.cos(a) * (.03 + k * .21), Math.sin(a) * (.03 + k * .21), .125 - k * k * .3); }), .008, 6, 60)), 0xffffff]], { c: e.clone().add(V(0, 0, .2)) });
    for (let i = 0; i < 24; i++) { const g = new THREE.PlaneGeometry(.2, .66, 4, 10), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = (p.getY(j) + .33) / .66, x0 = p.getX(j) * (1.05 + t * .35), tw = .55 + t * .6, cam = (p.getX(j) ** 2) * 2.2; p.setXYZ(j, x0 * Math.cos(tw) + t * t * .05, .25 + t * .66, x0 * Math.sin(tw) - cam - t * t * .08); } g.computeVertexNormals(); const b = g.clone(), ix = b.index.array; for (let j = 0; j < ix.length; j += 3) { const k = ix[j]; ix[j] = ix[j + 1]; ix[j + 1] = k; } b.computeVertexNormals(); b.translate(0, 0, -.006); const mm = new THREE.Matrix4().makeRotationZ(i / 24 * TAU); part(10, 'fan blade', [['titan', T(g.applyMatrix4(mm).translate(0, 0, -.38))], ['titan', T(b.applyMatrix4(mm).translate(0, 0, -.38))]], { c: e.clone().add(V(Math.sin(-i / 24 * TAU) * .6, Math.cos(i / 24 * TAU) * .6, -.3)) }); }
    part(10, 'fan case', [['titan', T(lathe([[.93, -.2], [.93, .45], [.97, .45], [.97, -.2], [.93, -.2]], 56).rotateX(PI / 2).translate(0, 0, -.55)), 0xc9ccd2]]);
    part(10, 'inlet lip', [['chrome', T(lathe([[.93, -.1], [.935, .2], [.96, .38], [1.0, .44], [1.05, .38], [nac(0) + .034, .2], [nac(0) + .022, .1], [nac(0) - .01, -.02]], 64).rotateX(PI / 2)), 0xe6e8ea]]);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) { const a0 = k / 14 * TAU, a1 = (k + 1) / 14 * TAU, t0 = i / 4, t1 = (i + 1) / 4; skin(10, 'nacelle panel', (u, v) => { const t = mix(t0, t1, u), a = mix(a0, a1, v), q = nac(t) + .035; return V(e.x + Math.sin(a) * q, e.y + Math.cos(a) * q, e.z + .1 - t * 2.9); }, 3, 3, { out: V(Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2), 0) }); }
    part(10, 'exhaust nozzle', [['titan', T(lathe([[.56, 0], [.46, -.55], [.44, -.55], [.5, 0]], 48).rotateX(PI / 2).translate(0, 0, -2.65)), 0xa89888]]); part(10, 'exhaust cone', [['titan', T(lathe([[.3, 0], [.22, -.35], [.02, -.85], [0, -.85]], 36).rotateX(PI / 2).translate(0, 0, -2.6)), 0x8b8078]]);
    for (let i = 0; i < 3; i++) part(10, 'engine pylon', [['plastic', box(.3 - i * .03, .62, 1.05, .1).applyMatrix4(mat4(e.x, e.y + 1.2 + i * .1, e.z - .5 - i * .95, .1)), 0xe2e5e7]]);
  }
  finish();
}
function fixN(g, c) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (n.getX(i) * (p.getX(i) - c.x) + n.getY(i) * (p.getY(i) - c.y) + n.getZ(i) * (p.getZ(i) - c.z) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const ix = g.index; if (ix) { const a = ix.array, A = V(), B = V(), C = V(), N = V(); for (let i = 0; i < a.length; i += 3) { A.fromBufferAttribute(p, a[i]); B.fromBufferAttribute(p, a[i + 1]); C.fromBufferAttribute(p, a[i + 2]); N.fromBufferAttribute(n, a[i]); if (B.sub(A).cross(C.sub(A)).dot(N) < 0) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } } } else for (let i = 0; i < p.count; i += 3) { const A = V().fromBufferAttribute(p, i), B = V().fromBufferAttribute(p, i + 1), C = V().fromBufferAttribute(p, i + 2), N = V().fromBufferAttribute(n, i); if (B.clone().sub(A).cross(C.clone().sub(A)).dot(N) < 0) { p.setXYZ(i + 1, C.x, C.y, C.z); p.setXYZ(i + 2, B.x, B.y, B.z); } } }
function patchG(f, nu, nv) { const pos = [], nor = [], uv = [], ix = [], e = 1e-3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), n = f(u + e, v).sub(f(u - e, v)).cross(f(u, v + e).sub(f(u, v - e))).normalize(); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, v); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); fixN(g, V(0, YC, f(.5, .5).z)); return g; }
function glassPane(st, f) { const r = patchG((u, v) => f(.05 + u * .9, .06 + v * .88), 5, 5); const ed = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]].map(([a, b, c, d]) => ['dark', bar(f(a * .96 + .02, b * .96 + .02), f(c * .96 + .02, d * .96 + .02), .05, .035, .008)]); part(st, 'windscreen pane', [['glass', r], ...ed]); }
function ringW(z0, z1, u, a) { const o = [], n = 20; for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), k = .6; o.push(skinP(mix(z0, z1, u) + Math.sign(c) * Math.abs(c) ** k * .125, a + Math.sign(s) * Math.abs(s) ** k * .18 / R, -.004)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(o.slice(0, n), true), 40, .014, 6, true); }
function quadSlab(a, b, c, d, t) { const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize().multiplyScalar(t / 2), P0 = [a, b, c, d].map(p => p.clone().add(n)), P1 = [a, b, c, d].map(p => p.clone().sub(n)), pos = [], q = (w, x, y, z) => [w, x, y, w, y, z].forEach(p => pos.push(p.x, p.y, p.z)); q(...P0); q(P1[3], P1[2], P1[1], P1[0]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(P0[i], P1[i], P1[j], P0[j]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }
function seat(x, y, z, pilot) { const c = pilot ? 0x8a6f52 : 0x36506e, k = pilot ? 'leather' : 'plastic', w = pilot ? .5 : .42; return [[k, box(w, .11, .46, .045).translate(x, y + .44, z), pilot ? 0xffffff : c], [k, box(w, .68, .1, .045).applyMatrix4(mat4(x, y + .8, z - .25, -.16)), pilot ? 0xffffff : c], [k, box(w * .7, .17, .09, .04).applyMatrix4(mat4(x, y + 1.2, z - .32, -.16)), pilot ? 0xffffff : 0x29405c], ...[-1, 1].map(s => ['plastic', box(.045, .035, .36, .012).translate(x + s * w / 2, y + .64, z - .04), 0x9aa0a4]), ...[-1, 1].map(s => ['steel', bar(V(x + s * w * .4, y, z + .14), V(x + s * w * .4, y + .4, z - .1), .03, .03)])]; }
function yoke(x, y, z) { return [['dark', cyl(.03, .7, 16).applyMatrix4(mat4(x, y + .4, z + .12, .1))], ['plastic', pipe([V(x - .17, y + .92, z), V(x - .18, y + .78, z), V(x - .1, y + .72, z), V(x + .1, y + .72, z), V(x + .18, y + .78, z), V(x + .17, y + .92, z)], .02, 10), 0x1a1b1d], ['plastic', box(.16, .1, .06, .02).translate(x, y + .74, z), 0x1a1b1d], ['steel', cyl(.03, .07, 16).rotateX(PI / 2).translate(x, y + .74, z)]]; }

// ---------- GPU side ----------
let data, stTex; const vhead = `attribute float aId; uniform highp sampler2D uSt; uniform float uG; flat varying vec4 vSt; flat varying float vId;`;
const vert = `{ int i_=int(aId+.5); vSt=texelFetch(uSt,ivec2(i_%WW,i_/WW),0); vId=aId; if(vSt.r<0.){ transformed=vec3(0.,-50.,0.); } else { float k_=clamp((uG-vSt.r)/.5,0.,1.); k_=1.-pow(1.-k_,3.); transformed+=(normal*.0+normalize(vec3(transformed.x,transformed.y-3.75,0.)+1e-4))*(1.-k_)*.55; } }`;
export const plane = new THREE.Group(); plane.name = 'plane'; export const gU = { value: 0 }; const sU = { value: null }, ghostU = { lo: { value: 0 }, hi: { value: 0 }, tgt: { value: -1 }, k: { value: 0 } };
export { ghostU }; const depthM = (o = {}) => { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); d.onBeforeCompile = s => { s.uniforms.uSt = sU; s.uniforms.uG = gU; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vhead + (o.win ? 'attribute float aWin; varying vec3 vW0;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.win ? 'vW0=vec3(uv,aWin);' : '') + vert.replaceAll('WW', W) + '').replace('#include <clipping_planes_pars_vertex>', '#include <clipping_planes_pars_vertex>'); if (o.win) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW0;').replace('#include <clipping_planes_fragment>', `if(vW0.z>.5){ vec2 q=vec2(fract(vW0.x*2.)-.5,vW0.y-.5); q=abs(q*vec2(.972*.5,.68)); if(pow(pow(q.x/.112,3.2)+pow(q.y/.165,3.2),.3125)<1.) discard; }`); }; d.customProgramCacheKey = () => 'dp' + (o.win || 0); return d; };
function finish() {
  W = Math.ceil(Math.sqrt(P.parts.length + 2)); data = new Float32Array(W * W * 4).fill(-1); stTex = new THREE.DataTexture(data, W, W, THREE.RGBAFormat, THREE.FloatType); stTex.needsUpdate = true; sU.value = stTex;
  // every part is worth itself plus its bolts and clips, so that the aircraft adds up to exactly 734,000
  const riv = P.skins.reduce((a, b) => a + b.riv, 0), rest = P.parts.filter(p => !p.skin && !p.hero), need = TOTAL - 1 - riv - P.skins.length - P.parts.filter(p => p.hero).length; const base = Math.floor(need / rest.length); let ex = need - base * rest.length; rest.forEach(p => { p.w = base + (ex-- > 0 ? 1 : 0); });
  P.riv = riv; P.stagePcs = P.stage.map(s => s.reduce((a, p) => a + p.w + p.riv, 0));
  const pm = {}, vv = vert.replaceAll('WW', W);
  for (const k in acc) {
    const a = acc[k], g = new THREE.BufferGeometry(), cat = (l, n) => { const t = l.reduce((x, y) => x + y.length, 0), o = new Float32Array(t); let i = 0; for (const y of l) { o.set(y, i); i += y.length; } return new THREE.BufferAttribute(o, n); };
    g.setAttribute('position', cat(a.position, 3)); g.setAttribute('normal', cat(a.normal, 3)); g.setAttribute('uv', cat(a.uv, 2)); g.setAttribute('color', cat(a.color, 3)); g.setAttribute('aId', cat(a.id, 1)); g.boundingSphere = new THREE.Sphere(V(0, 5, 0), 26);
    const m = IN[k].clone(); m.side = THREE.DoubleSide; const po = { ...(M[k].userData.p || { wear: 0 }), vhead, vert: vv, uniforms: { uSt: sU, uG: gU }, tag: 'pl' + k }; if (po.pom) delete po.pom; if (k === 'plastic') po.tag = 'plp'; if (k === 'primer') m.color.set(0x93a054); patch(m, po); const me = new THREE.Mesh(g, m); me.castShadow = k !== 'glass'; me.receiveShadow = true; me.customDepthMaterial = depthM(); me.name = 'pl_' + k; plane.add(me); addGhost(g); acc[k] = null;
  }
  skinMesh(vv); scene.add(plane);
}
function skinMesh(vv) {
  const g = new THREE.BufferGeometry(), A = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', A(skinG.p, 3)); g.setAttribute('normal', A(skinG.n, 3)); g.setAttribute('uv', A(skinG.uv, 2)); g.setAttribute('aId', A(skinG.id, 1)); g.setAttribute('aDim', A(skinG.dim, 2)); g.setAttribute('aWin', A(skinG.win, 1)); g.boundingSphere = new THREE.Sphere(V(0, 5, 0), 26);
  const m = new THREE.MeshPhysicalMaterial({ color: 0xd3d7dc, metalness: 1, roughness: .25, anisotropy: .72, normalMap: brushN, normalScale: new THREE.Vector2(.07, .07), clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide, envMapIntensity: 1.12 });
  patch(m, {
    wear: .12, scr: .05, scale: .8, tag: 'skin', uniforms: { uSt: sU, uG: gU, uPaint: U.paint, brT: { value: brushN } }, vhead: vhead + 'attribute vec2 aDim; attribute float aWin; varying vec2 vPu; flat varying vec2 vDim; flat varying float vWin; varying vec3 vOb;', vert: vv + 'vPu=uv; vDim=aDim; vWin=aWin; vOb=position;',
    fhead: `flat varying vec4 vSt; flat varying float vId; varying vec2 vPu; flat varying vec2 vDim; flat varying float vWin; varying vec3 vOb; uniform float uPaint; float gP,gIn,gRv,gHo,gHot,gSeam; vec2 gD; vec2 gRock;
      float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
      float win(vec2 p){ if(vWin<.5) return 9.; vec2 q=abs(vec2(fract(p.x*2.)-.5,p.y-.5)*vec2(vDim.x*.5,vDim.y)); return pow(pow(q.x/.112,3.2)+pow(q.y/.165,3.2),.3125); }`,
    start: `if(win(vPu)<1.) discard;`,
    color: `{ vec2 P=vPu*vDim; const float SP=${SP}; float na=max(2.,floor((vDim.x-.05)/SP)), rows=max(2.,floor(vDim.y/.115+.5)+1.), nb=max(1.,floor((vDim.y-.07)/SP));
        float px=max(length(fwidth(P))*.7,1e-5); gIn=gl_FrontFacing?0.:1.;
        // family A: rows along the grain
        float dy=(vDim.y-.03)/(rows-1.), r=clamp(floor((P.y-.015)/dy+.5),0.,rows-1.), sx=(vDim.x-.05)/na, i=clamp(floor((P.x-.025)/sx),0.,na-1.); vec2 a=vec2(P.x-.025-(i+.5)*sx,P.y-.015-r*dy); float ia=r*na+i;
        // family B: double columns at both ends
        float c0=P.x<vDim.x*.5?0.:1., cx=mix(P.x,vDim.x-P.x,c0), c1=cx<.0335?0.:1., xx=.022+c1*.023; float sy=(vDim.y-.07)/nb, j=clamp(floor((P.y-.035)/sy),0.,nb-1.); vec2 b=vec2((cx-xx)*(c0<.5?1.:-1.),P.y-.035-(j+.5)*sy); float ib=rows*na+(c0*2.+c1)*nb+j;
        bool B=dot(b,b)<dot(a,a); vec2 d=B?b:a; float idx=B?ib:ia, l=length(d), R_=.0047; if(win(vPu)<1.22) l=1.;
        float on=step(idx+.5,vSt.g), aa=clamp(R_*.9/px,0.,1.); float e=1.-smoothstep(R_-px,R_+px,l); gRv=e*on*aa; gHo=(1.-smoothstep(.0026-px,.0026+px,l))*(1.-on)*clamp(.0026/px,0.,1.);
        float ao=exp(-pow(l/(R_*1.9),2.))*on*aa*(1.-e); gD=l<R_*1.05?d/R_:vec2(0.); gD*=aa*on;
        gHot=vSt.b*smoothstep(vSt.g-70.,vSt.g,idx)*on*e;
        vec2 eg=min(P,vDim-P); gSeam=1.-smoothstep(.0012,.0012+px*1.5+.0015,min(eg.x,eg.y)); gSeam*=clamp(.003/px,0.15,1.);
        float n=h1(vId), n2=h1(vId+7.); diffuseColor.rgb*=mix(.9,1.04,n); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.97,1.,1.04),n2);
        // oil-canning: each sheet bulges a little between its stringers
        gRock=vec2(cos(vPu.x*6.283*1.5+n*6.)*.010,cos(vPu.y*6.283+n2*6.)*.017)*(.4+n);
        float sweep=vOb.z+ (texture2D(wearT,vOb.xy*.2+vOb.z*.07).r-.5)*1.3; gP=smoothstep(uPaint-.12,uPaint+.12,sweep)*(1.-gIn);
        vec3 pc=vec3(.86,.87,.86); float ya=vOb.y-3.75; float eng=step(length(vec2(abs(vOb.x)-5.45,vOb.y-1.72)),1.19)*step(1.,vOb.z); 
        if(abs(vOb.x)<2.2){ float w=ya-.02-.0*vOb.z; float cu=-.55+.62*smoothstep(4.,18.,vOb.z)*0.+ .9*smoothstep(-5.,-19.,vOb.z); float ya2=ya-cu; pc=mix(pc,vec3(.018,.04,.085),smoothstep(-.02,-.0,-ya2)); pc=mix(pc,vec3(.86,.13,.02),smoothstep(.0,.015,ya2+.0)*(1.-smoothstep(.12,.135,ya2)));
          float tl=vOb.y-5.3-( -vOb.z-13.)*.55; if(vOb.y>5.55&&vOb.z<-13.&&abs(vOb.x)<.5){ pc=mix(vec3(.86,.13,.02),vec3(.018,.04,.085),smoothstep(-.01,.01,tl-1.5)); float st=abs(tl-1.1); pc=mix(pc,vec3(.9),1.-smoothstep(.12,.14,st)); } }
        else pc=eng>.5?vec3(.018,.04,.085):vec3(.62,.64,.65);
        diffuseColor.rgb=mix(diffuseColor.rgb,pc*(1.-gW.r*.08),gP); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.345,.115)*(.75+gW.r*.5),gIn);
        diffuseColor.rgb*=1.-ao*.45; diffuseColor.rgb*=1.-gHo*.95; diffuseColor.rgb*=1.-gSeam*.8; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.07,gRv); }`,
    metal: 'metalnessFactor=mix(metalnessFactor,0.,max(gP,gIn*.9)); metalnessFactor*=1.-gHo;', rough: 'roughnessFactor=mix(roughnessFactor+(h1(vId+3.)-.5)*.1,.34,gP); roughnessFactor=mix(roughnessFactor,.55,gIn); roughnessFactor=mix(roughnessFactor,.2,gRv*(1.-gP));',
    normal: `{ vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); vec2 u0=dFdx(vPu*vDim),u1=dFdy(vPu*vDim); vec3 q1=cross(dpy,nonPerturbedNormal),q0=cross(nonPerturbedNormal,dpx); vec3 T_=q1*u0.x+q0*u1.x,B_=q1*u0.y+q0*u1.y; float dt=max(dot(T_,T_),dot(B_,B_)); float sc=dt==0.?0.:inversesqrt(dt); T_*=sc; B_*=sc; float f_=faceDirection; vec2 bd=gD*gRv*.95*f_+gRock*(1.-gIn*.5)*f_; normal=normalize(normal+T_*bd.x+B_*bd.y); }`,
    emis: 'totalEmissiveRadiance+=vec3(5.,1.5,.3)*gHot;',
    more: s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat*=gP; material.anisotropy*=1.-max(gP,gIn);\n material.alphaT=mix(pow2(material.roughness),1.,pow2(material.anisotropy));'); }
  });
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; me.customDepthMaterial = depthM({ win: 1 }); me.name = 'skin'; plane.add(me); addGhost(g, true); P.skinMat = m;
}
// ---------- ghosts: where the next pieces belong ----------
const ghostM = s => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uSt: sU, lo: ghostU.lo, hi: ghostU.hi, tgt: ghostU.tgt, k: ghostU.k, uT: U.t }, vertexShader: `attribute float aId; ${s ? 'attribute vec2 aDim;' : ''} uniform highp sampler2D uSt; uniform float lo,hi,tgt,k; varying vec2 vU; varying vec3 vN,vVw; varying float vA; flat varying vec2 vD; void main(){ int i=int(aId+.5); vec4 s=texelFetch(uSt,ivec2(i%${W},i/${W}),0); vU=uv; vD=${s ? 'aDim' : 'vec2(0.)'}; float isT=step(abs(aId-tgt),.5); vA=isT+.055*step(lo,aId)*step(aId,hi); vec3 p=position; if(s.r>=0.||vA*k<.01) p=vec3(0.,-50.,0.); vec4 m=modelViewMatrix*vec4(p,1.); vVw=-m.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*m; gl_Position.z-=.0004*gl_Position.w; }`, fragmentShader: `uniform float uT,k; varying vec2 vU; varying vec3 vN,vVw; varying float vA; flat varying vec2 vD; void main(){ float f=pow(1.-abs(dot(normalize(vN+1e-5),normalize(vVw))),2.); float e=0.; if(vD.x>0.){ vec2 P=vU*vD, q=min(P,vD-P); e=1.-smoothstep(.006,.014,min(q.x,q.y)); e+=step(.5,fract((P.x+P.y)*7.-uT*.8))*.06; } float b=vA>.5?(.16+f*.5+e*1.1)*(.8+.2*sin(uT*5.)):vA*(f*1.1+e*2.2+.1); gl_FragColor=vec4(vec3(1.,.36,.07)*b*2.6*k,1.); }` });
function addGhost(g, s) { const m = new THREE.Mesh(g, ghostM(s)); m.name = 'ghost'; m.renderOrder = 5; m.layers.set(1); plane.add(m); }

// ---------- state ----------
export const push = () => { stTex.needsUpdate = true; };
export function setPart(p, t) { p.on = t >= 0; data[p.id * 4] = t; data[p.id * 4 + 1] = p.fill; push(); }
export function setFill(p, n, heat = 1) { p.fill = n; data[p.id * 4 + 1] = n; data[p.id * 4 + 2] = heat; push(); }
export function cool(p, k) { data[p.id * 4 + 2] = Math.max(0, data[p.id * 4 + 2] - k); push(); return data[p.id * 4 + 2] > 0; }
export function showAll(on) { for (const p of P.parts) { const o = p.id * 4; data[o] = on ? 0 : p.on ? 0 : -1; data[o + 1] = on ? p.riv : p.fill; data[o + 2] = 0; } push(); }
// a stand-alone copy of a hero part, centred on its own origin, for finding and carrying
export function heroModel(k) {
  const rec = P.hero[k][0], g = new THREE.Group(), c = rec.c; plane.children.forEach(me => { if (me.name === 'ghost' || me.name === 'skin') return; const a = me.geometry.attributes, id = a.aId.array; let i0 = -1, i1 = -1; for (let i = 0; i < id.length; i++) if (id[i] === rec.id) { if (i0 < 0) i0 = i; i1 = i; } if (i0 < 0) return; const q = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'color']) q.setAttribute(n, new THREE.BufferAttribute(a[n].array.slice(i0 * a[n].itemSize, (i1 + 1) * a[n].itemSize), a[n].itemSize)); q.translate(-c.x, -c.y, -c.z); const m = new THREE.Mesh(q, M[me.name.slice(3)]); m.castShadow = true; m.receiveShadow = true; g.add(m); }); return g;
}
