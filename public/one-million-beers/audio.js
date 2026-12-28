// All sound is synthesised, so there is nothing to download
export const AU = { ctx: null, sfx: .8, music: .5 };
let N, S, Mu, mach, pour, wat, wat2, dT = 0;
export function initAudio() { if (AU.ctx) { AU.ctx.resume(); return; } try { const c = AU.ctx = new (window.AudioContext || window.webkitAudioContext)(), cp = c.createDynamicsCompressor(); cp.connect(c.destination); S = c.createGain(); S.connect(cp); Mu = c.createGain(); Mu.connect(cp); vols(); N = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = N.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (ty, f, q) => { const s = c.createBufferSource(); s.buffer = N; s.loop = true; const b = c.createBiquadFilter(); b.type = ty; b.frequency.value = f; b.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(S); s.start(); return { g: g.gain, f: b.frequency }; }; loop('lowpass', 130, .4).g.value = .05; mach = loop('lowpass', 210, 1.2); pour = loop('bandpass', 750, .8); wat = loop('bandpass', 1150, .7); wat2 = loop('highpass', 3600, .5); music(); } catch (e) { AU.ctx = null; } }
export function vols() { if (!AU.ctx) return; S.gain.value = AU.sfx; Mu.gain.value = AU.music * .55; }
const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, p), t + Math.max(.004, a)); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(.004, a) + d); };
function hit(ty, f, q, d, v, t0 = 0, to) { const c = AU.ctx, t = c.currentTime + t0, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = N; b.type = ty; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; s.connect(b).connect(g).connect(S); env(g, t, .004, v, d); s.start(t, Math.random() * 1.4, d + .1); }
function tone(f, d, v, ty = 'sine', t0 = 0, to = null, a = .008) { const c = AU.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(g).connect(S); env(g, t, a, v, d); o.start(t); o.stop(t + d + .1); }
function voice(f0, f1, d, v, fm = [700, 1100]) { const c = AU.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + d); fm.forEach((f, i) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6; const q = c.createGain(); q.gain.value = i ? .5 : 1; o.connect(b).connect(q).connect(g); }); g.connect(S); env(g, t, .05, v, d); o.start(t); o.stop(t + d + .1); }
const R = (a, b) => a + Math.random() * (b - a);
export function sfx(n, v = 1) { if (!AU.ctx) return; switch (n) {
  case 'grab': glass(.05 * v); break;
  case 'clink': glass(.07 * v); glass(.04 * v, .05); break;
  case 'cap': hit('highpass', 3800, .6, .35, .13); hit('bandpass', 1900, 2, .05, .3); tone(R(2500, 2900), .12, .07, 'triangle', .02); tone(R(3300, 3900), .1, .04, 'sine', .09); hit('highpass', 6000, .5, .9, .035, .05); break;
  case 'gulp': tone(R(150, 185), .1, .26 * v, 'sine', 0, 88); tone(R(290, 340), .06, .09 * v, 'sine', .05, 520); hit('lowpass', 500, 1, .08, .08 * v); break;
  case 'botgulp': tone(R(210, 300), .08, .1 * v, 'sine', 0, 130); break;
  case 'ahh': voice(172, 128, .55, .16); hit('bandpass', 1500, .7, .5, .035); break;
  case 'burp': voice(R(88, 104), R(62, 72), R(.35, .7), .3, [430, 860]); break;
  case 'hic': voice(210, 420, .09, .25, [600, 1300]); break;
  case 'step': hit('lowpass', R(330, 460), .8, .07, .08); tone(R(75, 90), .05, .03); break;
  case 'coin': tone(R(1900, 2300), .16, .035, 'sine'); tone(R(2900, 3300), .2, .022, 'sine', .03); break;
  case 'ret': glass(.03); hit('lowpass', 700, .7, .08, .05); break;
  case 'drips': [.05, .16, .3, .52, .85].forEach((t, i) => drop(.07 - i * .011, t)); break;
  case 'door': hit('lowpass', 300, .8, 2.6, .22); for (let i = 0; i < 26; i++) hit('bandpass', R(900, 1600), 3, .05, .06, i * .21); tone(52, 5, .14, 'sawtooth', 0, 60); break;
  case 'lights': [0, .38, .72, 1.05].forEach(t => { tone(95, .5, .18, 'sine', t, 60); hit('lowpass', 420, .8, .28, .24, t); }); tone(120, 3, .015, 'sawtooth', .4); break;
  case 'tick': tone(1700, .03, .05, 'triangle'); break;
  case 'open': tone(520, .12, .07, 'triangle'); tone(780, .16, .06, 'triangle', .06); break;
  case 'close': tone(780, .1, .05, 'triangle'); tone(520, .12, .05, 'triangle', .05); break;
  case 'buy': tone(880, .25, .11, 'triangle'); tone(1320, .35, .09, 'sine', .07); tone(1760, .5, .06, 'sine', .14); break;
  case 'deny': tone(180, .12, .07, 'square'); break;
  case 'gold': [1046, 1318, 1568, 2093, 2637].forEach((f, i) => tone(f, .7, .07, 'sine', i * .07)); break;
  case 'happy': [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .5, .08, 'triangle', i * .1)); break;
  case 'mile': tone(55, 2.2, .25, 'sine', 0, 45); [392, 494, 587, 784].forEach((f, i) => tone(f, 1.5, .06, 'triangle', .2 + i * .12)); break; } }
function glass(v, t = 0) { const f = R(2300, 3100); tone(f, .22, v, 'sine', t); tone(f * 1.51, .16, v * .5, 'sine', t); tone(f * 2.34, .09, v * .3, 'sine', t); hit('bandpass', 5200, 1.4, .025, v * 1.4, t); }
let bt = 0, bi = 0; // machines make a groove together
export function quiet() { if (!AU.ctx) return; const t = AU.ctx.currentTime; for (const l of [wat, wat2, pour, mach]) l.g.setTargetAtTime(0, t, .05); }
// one water bubble: a short tone that rises as it closes
const drop = (v, t0 = 0) => { const f = R(420, 1250); tone(f, R(.035, .09), v, 'sine', t0, f * R(1.25, 1.9), .004); };
let wP = 0;
export function loops(dt, flow, m, on, water) { if (!AU.ctx) return; const t = AU.ctx.currentTime;
  wP = water ? wP + dt : 0; wat.g.setTargetAtTime(water ? .13 + .03 * Math.sin(t * 7.3) + .012 * Math.sin(t * 17.1) : 0, t, water ? .05 : .09); wat2.g.setTargetAtTime(water ? .024 : 0, t, .06); wat.f.setTargetAtTime(820 + Math.min(700, wP * 230) + 130 * Math.sin(t * 5.1), t, .06); if (water) { dT -= dt; while (dT <= 0) { dT += R(.018, .05); drop(R(.03, .09), R(0, .03)); } } else dT = 0; pour.g.setTargetAtTime(flow ? .09 + .03 * Math.sin(t * 9) : 0, t, .08); pour.f.setTargetAtTime(560 + Math.sin(t * 6) * 180, t, .05); const n = (m.bot || 0) * .3 + (m.line || 0) + (m.pdrink || 0) * 2 + (m.mouth || 0) * 5; mach.g.setTargetAtTime(on ? Math.min(.17, n * .009) : 0, t, .4);
  bt -= dt; if (on && n > 0 && bt <= 0) { bt += .25; if (bt < 0) bt = .2; const k = bi++ % 8, v = .03; if (m.bot && k % 4 === 0) hit('lowpass', 260, 1, .09, v * 2); if (m.line && k % 2) hit('bandpass', 3600, 3, .03, v); if (m.line && k === 6) tone(1400, .05, v * .5, 'triangle'); if (m.pdrink && k === 4) { hit('lowpass', 520, .8, .2, v * 1.8); tone(66, .2, v * 2); } if (m.mouth && (k === 0 || k === 3)) tone(44, .3, v * 3.4, 'sine', 0, 34); } }
function pluck(f, t, v) { const c = AU.ctx, n = Math.round(c.sampleRate / f), len = c.sampleRate * 2.4 | 0, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; for (let i = 1; i < n; i++) d[i] = d[i] * .4 + d[i - 1] * .6; for (let i = n; i < len; i++) d[i] = (d[i - n] + d[i - n + 1 > i - 1 ? i - n : i - n + 1]) * .4982; const s = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 2300; s.buffer = b; g.gain.value = v; s.connect(l).connect(g).connect(Mu); s.start(t); }
function music() { const P = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 52, 55, 60, 64], [43, 50, 55, 59, 62]], pat = [0, 2, 3, 4, 3, 2, 1, 2]; let i = 0, next = AU.ctx.currentTime + .5; setInterval(() => { const c = AU.ctx; if (!c || c.state !== 'running' || AU.music < .01) { next = Math.max(next, (c ? c.currentTime : 0) + .2); return; } if (next < c.currentTime) next = c.currentTime + .1; while (next < c.currentTime + .6) { const ch = P[(i / 16 | 0) % 4], k = pat[i % 8]; if (!(i % 8 && Math.random() < .16)) pluck(440 * Math.pow(2, (ch[k] - 69) / 12), next + Math.random() * .012, i % 8 ? .1 : .16); if (i % 16 === 8 && Math.random() < .6) pluck(440 * Math.pow(2, (ch[2 + (Math.random() * 3 | 0)] + 12 - 69) / 12), next + .14, .07); next += .31; i++; } }, 200); }
