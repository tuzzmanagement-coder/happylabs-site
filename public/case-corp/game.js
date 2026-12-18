import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

// ============================================================ DATA
// rarities (index 5 = grail)
const RAR = [
  { id: 'common', n: 'Common', c: '#9aa1ab', mult: 1.05, w: 55 },
  { id: 'uncommon', n: 'Uncommon', c: '#5fe08f', mult: 1.2, w: 28 },
  { id: 'rare', n: 'Rare', c: '#4f8dff', mult: 1.6, w: 12 },
  { id: 'epic', n: 'Epic', c: '#c36bff', mult: 3.5, w: 4 },
  { id: 'legendary', n: 'Legendary', c: '#ff8a1f', mult: 12, w: 1 },
  { id: 'grail', n: 'GRAIL', c: '#ffc933', mult: 400, w: 0.025 },
];
const ITEM_RAR = [0, 0, 0, 1, 1, 2, 3, 4]; // 8 collectible items per case, + grail
const CASES = [
  { n: 'Scrap Crate', vis: 0, p: 0, base: 1, risk: 0, unlock: 0, free: true, items: ['Bent Nail', 'Rusty Bolt', 'Pocket Lint', 'Copper Wire', 'Old Battery', 'Brass Gear', 'Silver Ring', 'Ruby Chip'], grail: 'The First Coin' },
  { n: 'Cardboard Crate', vis: 0, p: 5, base: 5, risk: 0.30, unlock: 0, items: ['Bubble Wrap', 'Packing Peanut', 'Tape Roll', 'Box Cutter', 'Shipping Label', 'Pocket Watch', 'Jade Figurine', 'Golden Stapler'], grail: 'Origami Crown' },
  { n: 'Steel Crate', vis: 1, p: 25, base: 25, risk: 0.28, unlock: 60, items: ['Hex Key', 'Steel Rivet', 'Spring Coil', 'Chrome Socket', 'Torque Wrench', 'Titanium Bar', 'Platinum Gear', 'Cobalt Heart'], grail: 'Iron Saint' },
  { n: 'Military Crate', vis: 1, p: 150, base: 150, risk: 0.26, unlock: 250, items: ['Dog Tag', 'Field Ration', 'Canteen', 'Night Scope', 'Brass Shell', 'Medal of Valor', 'Encrypted Drive', "Officer's Saber"], grail: 'Black Briefcase' },
  { n: 'Crystal Crate', vis: 2, p: 900, base: 900, risk: 0.25, unlock: 700, items: ['Quartz Shard', 'Amethyst Chip', 'Salt Lamp', 'Geode Half', 'Opal Drop', 'Sapphire Prism', 'Star Ruby', 'Living Diamond'], grail: 'Heart of Glass' },
  { n: 'Aurelian Vault', vis: 3, p: 6000, base: 6000, risk: 0.24, unlock: 1500, items: ['ID Badge', 'Memo No. 9', 'Coffee Mug', 'Keycard L3', 'Server Blade', 'Prototype Lens', 'Door 9 Key', 'MIDAS Blueprint'], grail: "Founder's Ring" },
  { n: 'Obsidian Crate', vis: 4, p: 45000, base: 45000, risk: 0.22, unlock: 2800, items: ['Ash Stone', 'Void Pebble', 'Smoke Vial', 'Obsidian Blade', 'Night Pearl', 'Eclipse Gem', 'Dark Matter Cell', 'Event Horizon'], grail: 'The Black Sun' },
  { n: 'MIDAS Crate', vis: 3, p: 350000, base: 350000, risk: 0.20, unlock: 4500, items: ['Gilded Bolt', 'Gold Leaf', 'Aurum Dust', 'Gold Bar', 'Sovereign Coin', 'Midas Hand', "Philosopher's Stone", 'Liquid Sun'], grail: 'MIDAS Core' },
];
const MASTERY = [25, 75, 200, 450, 900]; // opens per level (cumulative) on that case
const UPS = [
  { id: 'micro', n: 'Microfiber', ic: '🧽', max: 8, c: 15, g: 2.6, d: l => `Cleaning pays <b>+60%</b> (now ${money(cleanValue(l))} → ${money(cleanValue(l + 1))}), for you and your cleaners` },
  { id: 'grease', n: 'Elbow Grease', ic: '💪', max: 5, c: 40, g: 3, d: l => `Scrub time <b>${cleanTime(l).toFixed(2)}s → ${cleanTime(l + 1).toFixed(2)}s</b>, cleaners speed up too` },
  { id: 'hire', n: 'Hire Cleaner', ic: '🧑‍🔧', max: 5, c: 300, g: 4, d: l => `Cleaners scrub <b>${hireRate(l).toFixed(1)} → ${hireRate(l + 1).toFixed(1)}</b> times/s on their own. All your cleaning upgrades and the Pressure Washer apply to them.` },
  { id: 'prem', n: 'Premium Service', ic: '⭐', max: 6, c: 2500, g: 5, need: 3, d: l => `Clients pay more as your crates get fancier: <b>+${(premCut(l + 1) * 100).toFixed(1)}%</b> of your best crate's price per clean` },
  { id: 'hands', n: 'Quick Hands', ic: '✋', max: 5, c: 20, g: 3.2, d: l => `Spin <b>${spinTime(l).toFixed(2)}s → ${spinTime(l + 1).toFixed(2)}s</b>` },
  { id: 'appr', n: 'Appraiser', ic: '🔍', max: 10, c: 30, g: 2.0, d: l => `Loot sells for <b>+7%</b> (now +${l * 7}%)` },
  { id: 'luck', n: 'Lucky Charm', ic: '🍀', max: 10, c: 50, g: 2.2, d: l => `Better rarity odds · legendary <b>${pct(oddsFor(l)[4])} → ${pct(oddsFor(l + 1)[4])}</b>` },
  { id: 'scrap', n: 'Scrap Supplier', ic: '♻️', max: 5, c: 25, g: 2.5, d: l => `Free crates: <b>${freeMax(l)} → ${freeMax(l + 1)}</b> stock, refill every <b>${freeIv(l + 1).toFixed(1)}s</b>` },
  { id: 'table', n: 'Table Space', ic: '🗄️', max: 4, c: 150, g: 3, d: l => `Open <b>${1 + l} → ${2 + l}</b> crates at once` },
  { id: 'bulk', n: 'Bulk Buyer', ic: '📦', max: 1, c: 400, need: 2, d: () => `Buy crates <b>×5</b> at a time (fills your table)` },
  { id: 'mast', n: 'Mastery Training', ic: '🎓', max: 5, c: 600, g: 3, need: 2, d: l => `Case mastery XP <b>+25%</b> (now +${l * 25}%)` },
  { id: 'shine', n: 'Shiny Chance', ic: '✨', max: 8, c: 5000, g: 3, need: 3, d: l => `Shiny ×5 loot <b>1/${Math.round(1 / shinyP(l))} → 1/${Math.round(1 / shinyP(l + 1))}</b>` },
  { id: 'coll', n: 'Collector', ic: '📖', max: 10, c: 2e4, g: 3, need: 4, d: l => `Each collection item found <b>+0.25%</b> value (now +${(l * 0.25).toFixed(2)}% each)` },
  { id: 'trade', n: 'Trade Up', ic: '⬆️', max: 10, c: 1e5, g: 3, need: 4, d: l => `<b>${(l + 1) * 2}%</b> chance loot bumps up a rarity` },
  { id: 'hunt', n: 'Grail Hunter', ic: '🏆', max: 5, c: 2e6, g: 6, need: 5, d: l => `Grail chance <b>+40%</b> (now ×${(1 + 0.4 * l).toFixed(1)})` },
];
const TOOLS = [
  { id: 'wash', n: 'Pressure Washer', ic: '🚿', max: 2, costs: [4000, 120000], need: 2, d: l => `Each scrub cleans <b>${[1, 3, 6][l]} → ${[3, 6, 6][l + 1]}</b> cases at once, yours and your cleaners'` },
  { id: 'auto', n: 'Auto-Buyer', ic: '🛒', max: 1, costs: [8000], need: 3, d: () => `Re-buys your selected case whenever the table has room. Toggle on the case.` },
  { id: 'crow', n: 'Golden Crowbar', ic: '🪛', max: 2, costs: [15000, 250000], need: 3, d: l => `Crates open <b>${['×1', '×1.35', '×1.7'][l]} → ${['×1.35', '×1.7', '×1.7'][l + 1]}</b> faster` },
  { id: 'robo', n: 'Robo-Opener', ic: '🦾', max: 3, costs: [2e5, 5e6, 1.5e8], need: 4, d: l => `A robot arm opens crates on your table for you${l ? ` (level ${l})` : ''}. Each level opens faster.` },
  { id: 'lamp', n: 'Lucky Lamp', ic: '🪔', max: 1, costs: [3e7], need: 5, d: () => `<b>+5</b> Lucky Charm levels, permanently` },
  { id: 'scan', n: 'Gold Scanner', ic: '📡', max: 1, costs: [8e8], need: 6, d: () => `Grail chance <b>×2</b>` },
];
const TROPHIES = [
  { id: 'o10', n: 'First Shift', d: 'Open 10 crates', w: () => S.opened >= 10 },
  { id: 'o100', n: 'Warmed Up', d: 'Open 100 crates', w: () => S.opened >= 100 },
  { id: 'o1k', n: 'Crate Fiend', d: 'Open 1,000 crates', w: () => S.opened >= 1000 },
  { id: 'o5k', n: 'Intake Legend', d: 'Open 5,000 crates', w: () => S.opened >= 5000 },
  { id: 'leg', n: 'Orange Glow', d: 'Find a Legendary', w: () => S.best >= 4 },
  { id: 'shiny', n: 'Shiny!', d: 'Find a shiny item', w: () => S.shinies > 0 },
  { id: 'm1', n: 'Thousandaire', d: 'Earn $1,000 total', w: () => S.earned >= 1e3 },
  { id: 'm2', n: 'Six Figures', d: 'Earn $100,000 total', w: () => S.earned >= 1e5 },
  { id: 'm3', n: 'Millionaire', d: 'Earn $1,000,000 total', w: () => S.earned >= 1e6 },
  { id: 'm4', n: 'Crate Baron', d: 'Earn $1,000,000,000 total', w: () => S.earned >= 1e9 },
  { id: 'set1', n: 'Set Collector', d: 'Complete one case set', w: () => setsDone() >= 1 },
  { id: 'set4', n: 'Archivist', d: 'Complete four case sets', w: () => setsDone() >= 4 },
  { id: 'mm', n: 'Master Opener', d: 'Max mastery on any case', w: () => S.cs.some(c => c && c.n >= MASTERY[4]) },
  { id: 'g1', n: 'GRAIL', d: 'Find your first grail', w: () => grailCount() >= 1 },
  { id: 'g4', n: 'Halfway to MIDAS', d: 'Find four grails', w: () => grailCount() >= 4 },
  { id: 'cl100', n: 'Spotless', d: 'Clean 100 cases', w: () => (S.cleaned || 0) >= 100 },
  { id: 'cl5k', n: 'Squeaky Clean', d: 'Clean 5,000 cases', w: () => (S.cleaned || 0) >= 5000 },
  { id: 'up5', n: 'Fully Kitted', d: 'Max out 5 upgrades', w: () => maxedCount() >= 5 },
];
const MSGS = [
  { k: 'start', t: 'Welcome to Intake, Opener #4471. Open the free Scrap Crates, sell what you find, then buy better ones. Short on cash? Clean cases. Aurelian always needs clean cases.' },
  { k: 'broke', w: () => S.opened > 5 && S.free < 1 && S.cash < 5, t: 'Out of crates and out of cash. Hold CLEAN to scrub cases for money. Nobody gets fired for cleaning.' },
  { k: 'buy', w: () => S.cash >= 25 && S.opened >= 6, t: 'Paid crates do not always pay back. Watch the RETURN figure. Mastery and upgrades push it above 100%.' },
  { k: 'steel', w: () => unlocked(2), t: 'Steel crates authorised. They are heavier because of what is inside. Do not ask what is inside.' },
  { k: 'leg', w: () => S.best >= 4, t: 'Legendary item logged. Aurelian thanks you for your continued excellence.' },
  { k: 'mil', w: () => unlocked(3), t: 'Military surplus from a war that, officially, did not happen.' },
  { k: 'grail', w: () => grailCount() >= 1, t: 'GRAIL CONFIRMED. There are eight. Bring them all to Door 9.' },
  { k: 'crys', w: () => unlocked(4), t: 'Crystal crates hum at 432 Hz. The hum is for your comfort.' },
  { k: 'vault', w: () => unlocked(5), t: 'Aurelian Vaults are company property. So, technically, are you.' },
  { k: 'g4', w: () => grailCount() >= 4, t: 'Four grails. The light under Door 9 has started to flicker. Keep going.' },
  { k: 'midas', w: () => unlocked(7), t: 'MIDAS crates. Handle with gloves. Handle with faith.' },
];

// ============================================================ STATE
const OLDK = 'millioncrates.x3';
const slotKey = n => 'casecorp.slot' + n;
let curSlot = 1;
let S;
function fresh() {
  return {
    cash: 25, earned: 0, opened: 0, up: {}, tools: {}, cs: CASES.map(() => ({ n: 0 })), found: {}, grails: {}, troph: {}, msgs: {},
    free: 20, freeT: 0, cleaned: 0, sel: 0, autoOn: false, shinies: 0, best: -1, vol: 0.6, started: false, ended: false, lastT: Date.now(),
  };
}
function load(n = curSlot) { try { const d = JSON.parse(localStorage.getItem(slotKey(n))); if (d && d.started) { const f = fresh(); Object.assign(f, d); CASES.forEach((_, i) => f.cs[i] = f.cs[i] || { n: 0 }); return f; } } catch (e) { } return null; }
function save() { if (!S || !S.started) return; S.lastT = Date.now(); try { localStorage.setItem(slotKey(curSlot), JSON.stringify(S)); } catch (e) { } }
// move a save from the old single-slot version into slot 1
try { if (!localStorage.getItem(slotKey(1)) && localStorage.getItem(OLDK)) localStorage.setItem(slotKey(1), localStorage.getItem(OLDK)); } catch (e) { }

// ============================================================ FORMULAS
const lv = id => S.up[id] || 0;
const tl = id => S.tools[id] || 0;
const pct = x => (x * 100).toFixed(x < 0.01 ? 2 : 1) + '%';
function spinTime(l = lv('hands')) { return 2.2 * Math.pow(0.8, l) / [1, 1.35, 1.7][tl('crow')]; }
function freeMax(l = lv('scrap')) { return 20 + 5 * l; }
function freeIv(l = lv('scrap')) { return 6 / (1 + 0.35 * l); }
function shinyP(l = lv('shine')) { return (1 / 50) * (1 + 0.25 * l); }
function cleanTime(l = lv('grease')) { return 1.1 * Math.pow(0.8, l); }
function premCut(l = lv('prem')) { return [0, 0.004, 0.008, 0.013, 0.02, 0.03, 0.045][l]; }
function cleanValue(l = lv('micro')) { return (0.6 * (1 + 0.6 * l) + premCut() * CASES[highestUnlocked()].p) * (1 + 0.02 * trophyCount()); }
function hireRate(l = lv('hire')) { return [0, 0.4, 0.9, 1.6, 2.6, 4][l]; }
function luckL(l = lv('luck')) { return l + (tl('lamp') ? 5 : 0); }
function oddsFor(l = lv('luck')) {
  const L = luckL(l);
  const w = RAR.slice(0, 5).map((r, i) => r.w * Math.pow(1 + 0.12 * L, i));
  const t = w.reduce((a, b) => a + b, 0); return w.map(x => x / t);
}
function grailP(ci) { return (1 / 15000) * (1 + 0.4 * lv('hunt')) * (tl('scan') ? 2 : 1) * (1 + 0.05 * luckL()) * (1 + 0.5 * mastLv(ci)); }
function mastLv(ci) { const n = S.cs[ci].n; let l = 0; while (l < 5 && n >= MASTERY[l]) l++; return l; }
function riskOf() { return 0; }
function setDone(ci) { return CASES[ci].items.every((_, k) => S.found[ci + '_' + k]); }
function setsDone() { return CASES.filter((_, i) => setDone(i)).length; }
function grailCount() { return Object.keys(S.grails).length; }
function foundCount() { return Object.keys(S.found).filter(k => !k.endsWith('s')).length; }
function maxedCount() { return UPS.filter(u => lv(u.id) >= u.max).length; }
function trophyCount() { return Object.keys(S.troph).length; }
function valueMult(ci) {
  return (1 + 0.07 * lv('appr')) * (1 + 0.0025 * lv('coll') * foundCount()) * (1 + 0.02 * trophyCount()) * (1 + 0.05 * mastLv(ci)) * (setDone(ci) ? 1.1 : 1);
}
function itemValue(ci, r) { return CASES[ci].base * RAR[r].mult * valueMult(ci); }
const FLOOR = 1.05; // every paid crate pays back at least 105% of its price
function floorOf(ci) { return CASES[ci].p * FLOOR; }
function payOf(ci, raw) { return Math.max(raw, floorOf(ci)); }
function evOf(ci) { const p = oddsFor(), vm = CASES[ci].base * valueMult(ci), sp = shinyP(); let e = 0; p.forEach((x, i) => { const v = RAR[i].mult * vm; e += x * ((1 - sp) * payOf(ci, v) + sp * payOf(ci, v * 5)); }); return e; }
function unlocked(ci) { return S.opened >= CASES[ci].unlock; }
function highestUnlocked() { let h = 0; CASES.forEach((c, i) => { if (unlocked(i)) h = i; }); return h; }
function upCost(u) { const l = lv(u.id); return u.c * Math.pow(u.g || 1, l); }
function tableMax() { return 1 + lv('table'); }
function qtyN() { return clamp(S.qty || tableMax(), 1, tableMax()); }

function fmtN(n) {
  if (n < 1000) return n < 100 && n % 1 ? n.toFixed(2) : Math.floor(n).toLocaleString('en-US');
  const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
  let i = -1; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
  return (n >= 100 ? n.toFixed(1) : n.toFixed(2)) + u[i];
}
const money = n => '$' + fmtN(n);

// ============================================================ AUDIO
let AC = null, master = null;
function audio() {
  if (AC) return; AC = new (window.AudioContext || window.webkitAudioContext)();
  master = AC.createGain(); master.gain.value = S ? S.vol : 0.6; master.connect(AC.destination);
}
function tone(f, t0, dur, type = 'sine', g = 0.2, f2) {
  if (!AC) return; const o = AC.createOscillator(), a = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, AC.currentTime + t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, AC.currentTime + t0 + dur);
  a.gain.setValueAtTime(0.0001, AC.currentTime + t0); a.gain.exponentialRampToValueAtTime(g, AC.currentTime + t0 + 0.008);
  a.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + t0 + dur);
  o.connect(a); a.connect(master); o.start(AC.currentTime + t0); o.stop(AC.currentTime + t0 + dur + 0.05);
}
let noiseBuf = null;
function noise(t0, dur, freq, g = 0.2, q = 1, type = 'bandpass') {
  if (!AC) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const a = AC.createGain(); a.gain.setValueAtTime(g, AC.currentTime + t0); a.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + t0 + dur);
  s.connect(f); f.connect(a); a.connect(master); s.start(AC.currentTime + t0); s.stop(AC.currentTime + t0 + dur + 0.05);
}
const SFX = {
  tick(p = 1) { noise(0, 0.03, 2600 * p, 0.25, 6); tone(1800 * p, 0, 0.02, 'square', 0.03); },
  thump() { tone(140, 0, 0.25, 'sine', 0.5, 45); noise(0, 0.12, 300, 0.25, 0.7, 'lowpass'); },
  slam() { tone(90, 0, 0.3, 'sine', 0.55, 38); noise(0, 0.18, 900, 0.3, 0.6); },
  pop(i) {
    const base = [330, 392, 440, 523, 659, 784][i];
    noise(0, 0.15, 1800, 0.25, 0.8);
    const notes = [1, 1.25, 1.5, 2, 2.5].slice(0, 1 + Math.min(4, i));
    notes.forEach((m, k) => tone(base * m, k * 0.045, 0.5 + i * 0.12, 'triangle', 0.09 + i * 0.02));
    if (i >= 3) tone(base * 4, 0.2, 0.8, 'sine', 0.05);
  },
  coin() { tone(1900, 0, 0.12, 'square', 0.04); tone(2500, 0.05, 0.18, 'square', 0.035); },
  buy() { tone(660, 0, 0.08, 'triangle', 0.14); tone(990, 0.06, 0.14, 'triangle', 0.12); },
  bad() { tone(160, 0, 0.12, 'sawtooth', 0.07); },
  whoosh() { noise(0, 0.35, 700, 0.18, 0.5); },
  gold() {
    tone(55, 0, 2.2, 'sine', 0.6, 40); noise(0, 1.2, 200, 0.4, 0.5, 'lowpass');
    [261.6, 329.6, 392, 523.3, 659.3, 784].forEach((f, k) => { tone(f, 0.1 + k * 0.07, 2.6, 'triangle', 0.08); tone(f * 2, 0.15 + k * 0.07, 2.2, 'sine', 0.03); });
    for (let k = 0; k < 14; k++) tone(rand(2000, 4200), 0.3 + k * 0.09, 0.25, 'sine', 0.04);
  },
  rush() { [523, 659, 784, 1046].forEach((f, k) => tone(f, k * 0.08, 0.3, 'square', 0.06)); },
  msg() { tone(880, 0, 0.06, 'square', 0.05); tone(1320, 0.07, 0.08, 'square', 0.04); },
};

// ============================================================ RENDERER / SCENE
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07090c);
scene.fog = new THREE.FogExp2(0x07090c, 0.055);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 80);
const CAM = new THREE.Vector3(0, 2.35, 3.7), LOOK = new THREE.Vector3(0, 1.2, -1.6);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.65, 0.55, 0.8);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const SHOPW = 404;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.setViewOffset(w, h, -SHOPW / 2, 0, w, h); camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// textures
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const concrete = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#5a5d61'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = 70 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},${Math.random() * 0.18})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  for (let i = 0; i < 14; i++) { const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 90; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,20,22,.22)'); gr.addColorStop(1, 'rgba(20,20,22,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  g.strokeStyle = 'rgba(25,25,28,.6)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
}, [10, 10]);
const corrugated = canvasTex(256, 256, (g, w, h) => {
  for (let x = 0; x < w; x++) { const s = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 16); const v = 46 + s * 26 | 0; g.fillStyle = `rgb(${v},${v + 3},${v + 8})`; g.fillRect(x, 0, 1, h); }
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 3); }
}, [12, 2]);
const hazard = canvasTex(128, 32, (g, w, h) => { g.fillStyle = '#ffb000'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181c'; for (let x = -h; x < w; x += 24) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 12, h); g.lineTo(x + 12 + h, 0); g.lineTo(x + h, 0); g.fill(); } }, [4, 1]);
const beltTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#1b1d21'; g.fillRect(0, 0, w, h); g.fillStyle = '#26292e'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 7); }, [1, 8]);
const glowTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });

const M = {
  floor: new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.72, metalness: 0.05 }),
  wall: new THREE.MeshStandardMaterial({ map: corrugated, roughness: 0.6, metalness: 0.55 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.32, metalness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.55, metalness: 0.6 }),
  black: new THREE.MeshStandardMaterial({ color: 0x0f1114, roughness: 0.7, metalness: 0.3 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff7a14, roughness: 0.45, metalness: 0.3 }),
  haz: new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.6 }),
  belt: new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.9 }),
  ledO: new THREE.MeshStandardMaterial({ color: 0x110500, emissive: 0xff7a14, emissiveIntensity: 2.2 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffe2b0, emissiveIntensity: 3 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.95 }),
};
function box(w, h, d, m, x = 0, y = 0, z = 0, p = scene, shadow = true) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; p.add(o); return o; }
function rbox(w, h, d, r, m, x = 0, y = 0, z = 0, p = scene) { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, p = scene, seg = 20) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }

// ---------- room
{
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), M.floor); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(40, 9), M.wall); bw.position.set(0, 4.5, -15); bw.receiveShadow = true; scene.add(bw);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(30, 9), M.wall); sw.position.set(s * 11, 4.5, -2); sw.rotation.y = -s * Math.PI / 2; scene.add(sw); }
  // floor safety lines
  for (const x of [-1.9, 1.9]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 30), new THREE.MeshStandardMaterial({ color: 0xffb000, roughness: 0.7 })); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.003, -12); scene.add(l); }
  // pillars
  for (const x of [-6.5, 6.5]) for (const z of [-4, -10]) { box(0.5, 9, 0.5, M.dark, x, 4.5, z); box(0.54, 1.1, 0.54, M.haz, x, 0.55, z); }
  // ceiling beams
  for (let z = 1; z > -15; z -= 3.2) box(22, 0.35, 0.3, M.black, 0, 6.2, z, scene, false);
}
// ---------- lights
scene.add(new THREE.HemisphereLight(0x8aa4c8, 0x16120c, 0.25));
const key = new THREE.SpotLight(0xffd7a0, 34, 12, 0.5, 0.65, 1.6); key.position.set(0.6, 4.4, 1.4); key.target.position.set(0, 1, -0.1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; scene.add(key, key.target);
const rim = new THREE.SpotLight(0x6fa8ff, 30, 14, 0.7, 0.8, 1.6); rim.position.set(-3, 3.5, -4); rim.target.position.set(0, 1, 0); scene.add(rim, rim.target);
const fill = new THREE.PointLight(0xff8a3a, 2.5, 6, 2); fill.position.set(0, 0.6, 1.2); scene.add(fill);
// lamp rows (turn on with progress)
const LAMPS = [];
for (let r = 0; r < 4; r++) for (const x of [-4.5, 0, 4.5]) {
  const z = -2.5 - r * 3.4; const g = new THREE.Group(); g.position.set(x, 5.6, z); scene.add(g);
  const shade = cyl(0.12, 0.55, 0.35, M.dark, 0, 0, 0, g, 16); const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.48, 20), M.lamp.clone()); bulb.rotation.x = Math.PI / 2; bulb.position.y = -0.18; g.add(bulb);
  const L = new THREE.PointLight(0xffd9a8, 0, 9, 1.8); L.position.y = -0.5; g.add(L);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 5.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  cone.position.y = -2.75; g.add(cone);
  bulb.material.emissiveIntensity = 0; LAMPS.push({ g, bulb, L, cone, on: 0, want: 0 });
}

// ---------- bench
const bench = new THREE.Group(); scene.add(bench);
{
  rbox(2.6, 0.09, 1.2, 0.02, new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.38, metalness: 0.85 }), 0, 0.905, 0, bench);
  for (const x of [-1.2, 1.2]) for (const z of [-0.5, 0.5]) box(0.08, 0.86, 0.08, M.orange, x, 0.43, z, bench);
  box(2.4, 0.05, 1.05, M.dark, 0, 0.22, 0, bench);
  box(2.6, 0.03, 0.02, M.ledO, 0, 0.87, 0.61, bench, false);
  // pad under crate
  rbox(1.15, 0.03, 0.85, 0.01, M.rubber, 0, 0.965, 0, bench);
  // tools & clutter
  rbox(0.4, 0.12, 0.25, 0.02, new THREE.MeshStandardMaterial({ color: 0xc0281e, roughness: 0.4, metalness: 0.4 }), 0.75, 0.31, 0.1, bench);
  cyl(0.04, 0.04, 0.12, M.steel, -0.95, 1.01, 0.3, bench); cyl(0.05, 0.05, 0.03, M.orange, -0.95, 1.08, 0.3, bench);
  // output chute right
  const ch = new THREE.Group(); ch.position.set(1.55, 0.9, 0); ch.rotation.z = -0.5; bench.add(ch);
  box(0.9, 0.04, 0.8, M.steel, 0.45, 0, 0, ch); box(0.9, 0.18, 0.04, M.steel, 0.45, 0.09, -0.4, ch); box(0.9, 0.18, 0.04, M.steel, 0.45, 0.09, 0.4, ch);
  // drop hopper above
  const hp = new THREE.Group(); hp.position.set(0, 3.05, -0.05); bench.add(hp);
  box(1.3, 0.06, 1.0, M.dark, 0, 0.45, 0, hp); for (const s of [-1, 1]) { box(0.06, 0.9, 1.0, M.dark, s * 0.65, 0, 0, hp); box(1.3, 0.9, 0.06, M.dark, 0, 0, s * 0.5, hp); }
  box(1.32, 0.08, 1.02, M.haz, 0, -0.45, 0, hp);
  box(0.08, 2.6, 0.08, M.dark, -0.7, 1.7, -0.55, bench); box(0.08, 2.6, 0.08, M.dark, 0.7, 1.7, -0.55, bench);
}
// conveyor (left) feeding the hopper visually
const conveyor = new THREE.Group(); conveyor.position.set(-5.0, 0, -1.3); scene.add(conveyor);
{
  const top = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 0.9), M.belt); top.position.y = 1.0; top.receiveShadow = true; conveyor.add(top); conveyor.userData.top = top;
  beltTex.repeat.set(8, 1);
  box(5, 0.18, 0.06, M.steel, 0, 1.0, 0.48, conveyor); box(5, 0.18, 0.06, M.steel, 0, 1.0, -0.48, conveyor);
  for (let x = -2.2; x <= 2.2; x += 1.1) { box(0.07, 0.95, 0.07, M.dark, x, 0.48, 0.4, conveyor); box(0.07, 0.95, 0.07, M.dark, x, 0.48, -0.4, conveyor); }
  box(0.6, 0.6, 1.0, M.dark, 2.2, 1.3, 0, conveyor); box(0.62, 0.08, 1.02, M.haz, 2.2, 1.0, 0, conveyor);
}

// ============================================================ CRATE MODELS
function tierMats(t) {
  switch (t) {
    case 0: return { body: new THREE.MeshStandardMaterial({ color: 0xa47c4c, roughness: 0.9 }), trim: new THREE.MeshStandardMaterial({ color: 0xd8c494, roughness: 0.6 }), corner: M.dark };
    case 1: return { body: new THREE.MeshStandardMaterial({ color: 0x8c949d, roughness: 0.34, metalness: 0.9 }), trim: new THREE.MeshStandardMaterial({ color: 0x30353c, roughness: 0.5, metalness: 0.7 }), corner: M.orange };
    case 2: return { body: new THREE.MeshStandardMaterial({ color: 0x7fd6ff, roughness: 0.12, metalness: 0.2, emissive: 0x0b3a52, emissiveIntensity: 0.8, transparent: true, opacity: 0.92 }), trim: new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.2, metalness: 0.8 }), corner: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x7fd6ff, emissiveIntensity: 1.2 }) };
    case 3: return { body: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.28, metalness: 0.7 }), trim: new THREE.MeshStandardMaterial({ color: 0xffc933, roughness: 0.25, metalness: 1 }), corner: new THREE.MeshStandardMaterial({ color: 0xffc933, roughness: 0.2, metalness: 1, emissive: 0x553300, emissiveIntensity: 0.6 }) };
    default: return { body: new THREE.MeshStandardMaterial({ color: 0x1a0c26, roughness: 0.2, metalness: 0.6, emissive: 0x2a0844, emissiveIntensity: 0.6 }), trim: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.3, metalness: 0.9 }), corner: new THREE.MeshStandardMaterial({ color: 0xc36bff, emissive: 0xc36bff, emissiveIntensity: 2 }) };
  }
}
function logoTex(t) {
  return canvasTex(256, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const v = CASES[t].vis; g.fillStyle = v === 0 ? 'rgba(30,20,10,.85)' : v === 3 ? '#ffc933' : 'rgba(255,255,255,.88)';
    g.font = '700 34px Chakra Petch, sans-serif'; g.textAlign = 'center'; g.fillText('◆ AURELIAN', w / 2, 46);
    g.font = '600 18px Inter, sans-serif'; g.fillText(CASES[t].n.toUpperCase(), w / 2, 76);
  });
}
const crateCache = {};
function makeCrate(t, scale = 1) {
  const m = crateCache[t] || (crateCache[t] = { ...tierMats(CASES[t].vis), logo: new THREE.MeshBasicMaterial({ map: logoTex(t), transparent: true, depthWrite: false }) });
  const g = new THREE.Group();
  const W = 0.9, H = 0.5, D = 0.6;
  rbox(W, H, D, 0.035, m.body, 0, H / 2, 0, g);
  const cav = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.08, D - 0.08), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 1 })); cav.rotation.x = -Math.PI / 2; cav.position.y = H + 0.002; g.add(cav);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, D - 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = H + 0.004; g.add(glow);
  for (const x of [-0.28, 0.28]) box(0.07, H + 0.012, D + 0.012, m.trim, x, H / 2, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.09, H + 0.02, 0.09, m.corner, sx * (W / 2 - 0.035), H / 2, sz * (D / 2 - 0.035), g);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), m.logo); logo.position.set(0, H * 0.5, D / 2 + 0.008); g.add(logo);
  const lidP = new THREE.Group(); lidP.position.set(0, H, -D / 2); g.add(lidP);
  rbox(W + 0.02, 0.08, D + 0.02, 0.03, m.body, 0, 0.04, D / 2, lidP);
  for (const x of [-0.28, 0.28]) box(0.075, 0.09, D + 0.03, m.trim, x, 0.04, D / 2, lidP);
  box(0.16, 0.05, 0.05, m.corner, 0, 0.0, D + 0.02, lidP);
  const light = new THREE.PointLight(0xffffff, 0, 3.5, 1.6); light.position.set(0, H + 0.15, 0); g.add(light);
  g.scale.setScalar(scale);
  return { g, lid: lidP, glow, light, tier: t };
}

// ============================================================ ORE MODELS & ICONS
function oreGeo(i) {
  const parts = [];
  const jitter = (geo, a) => { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const v = new THREE.Vector3().fromBufferAttribute(p, k); const n = 1 + (Math.sin(v.x * 13 + v.y * 7) * 0.5 + Math.cos(v.z * 11) * 0.5) * a; v.multiplyScalar(n); p.setXYZ(k, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; };
  if (i === 4) { // crystal cluster
    const base = jitter(new THREE.IcosahedronGeometry(0.11, 1), 0.2); parts.push(base);
    for (let k = 0; k < 6; k++) { const c = new THREE.ConeGeometry(0.035 + Math.random() * 0.02, 0.18 + Math.random() * 0.12, 6); const a = k / 6 * Math.PI * 2; const tilt = 0.5 + Math.random() * 0.4; c.translate(0, 0.1, 0); c.rotateZ(tilt); c.rotateY(a); parts.push(c); }
    const up = new THREE.ConeGeometry(0.05, 0.3, 6); up.translate(0, 0.17, 0); parts.push(up);
    return parts;
  }
  if (i === 5) return [jitter(new THREE.IcosahedronGeometry(0.15, 2), 0.28)];
  return [jitter(new THREE.IcosahedronGeometry(0.14, i === 0 ? 0 : 1), 0.22)];
}
function oreMat(i, shiny) {
  const c = new THREE.Color(RAR[i].c);
  const props = [{ r: 0.8, m: 0.3 }, { r: 0.35, m: 0.95 }, { r: 0.3, m: 1 }, { r: 0.25, m: 0.9 }, { r: 0.1, m: 0.2 }, { r: 0.18, m: 1 }][i];
  return new THREE.MeshStandardMaterial({ color: c, roughness: props.r, metalness: props.m, emissive: i >= 3 || shiny ? c : 0x000000, emissiveIntensity: shiny ? 0.9 : i === 5 ? 0.5 : i === 4 ? 0.6 : i === 3 ? 0.25 : 0, flatShading: i < 4 });
}
function makeOre(i, shiny) {
  const g = new THREE.Group(); const mat = oreMat(i, shiny);
  oreGeo(i).forEach(geo => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); });
  if (i === 0) { const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.12), M.steel); m2.position.set(0.06, 0.02, 0.05); m2.rotation.set(0.4, 0.3, 0.2); g.add(m2); }
  return g;
}
const ICON = {}, ICONS = {};
{
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(128, 128); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.9;
  sc.add(new THREE.DirectionalLight(0xffffff, 2.2).translateX(1).translateY(2).translateZ(2)); sc.add(new THREE.AmbientLight(0xffffff, 0.4));
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10); cam.position.set(0, 0.25, 1.15); cam.lookAt(0, 0.04, 0);
  RAR.forEach((_, i) => {
    for (const sh of [false, true]) { const o = makeOre(i, sh); o.rotation.set(0.3, 0.6, 0); sc.add(o); r.render(sc, cam); (sh ? ICONS : ICON)[i] = r.domElement.toDataURL(); sc.remove(o); }
  });
  r.dispose();
}

// ============================================================ PARTICLES
const PMAX = 2500;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PMAX * 3), pCol = new Float32Array(PMAX * 3), pSize = new Float32Array(PMAX);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3)); pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: glowTex } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  vertexShader: 'attribute float size;varying vec3 vC;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*(300./-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'uniform sampler2D map;varying vec3 vC;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vC*t.a*1.6,t.a);}',
});
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; scene.add(points);
const parts = [];
function burst(pos, color, n, spd = 2, size = 0.08, life = 1, grav = -4, up = 1.5) {
  const c = new THREE.Color(color);
  for (let i = 0; i < n; i++) {
    if (parts.length >= PMAX) parts.shift();
    const a = Math.random() * Math.PI * 2, s = spd * (0.3 + Math.random());
    parts.push({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * s * 0.7, vy: up * (0.4 + Math.random()) * spd * 0.6, vz: Math.sin(a) * s * 0.7, r: c.r, g: c.g, b: c.b, s: size * (0.5 + Math.random()), t: 0, L: life * (0.6 + Math.random() * 0.6), gr: grav });
  }
}
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; if (p.t >= p.L) { parts.splice(i, 1); continue; } p.vy += p.gr * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; } }
  for (let i = 0; i < PMAX; i++) {
    const p = parts[i];
    if (p) { const k = 1 - p.t / p.L; pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z; pCol[i * 3] = p.r * k; pCol[i * 3 + 1] = p.g * k; pCol[i * 3 + 2] = p.b * k; pSize[i] = p.s; }
    else pSize[i] = 0;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true; pGeo.attributes.size.needsUpdate = true;
  pGeo.setDrawRange(0, Math.max(parts.length, 1));
}
// gold coin shower (instanced)
const COINS = 160;
const coinMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 16), new THREE.MeshStandardMaterial({ color: 0xffc933, metalness: 1, roughness: 0.2, emissive: 0x664400, emissiveIntensity: 0.5 }), COINS);
coinMesh.frustumCulled = false; coinMesh.count = 0; scene.add(coinMesh);
const coins = [];
function coinShower(n) { for (let i = 0; i < n; i++) coins.push({ p: new THREE.Vector3(rand(-0.3, 0.3), 1.4, rand(-0.2, 0.2)), v: new THREE.Vector3(rand(-2, 2), rand(3, 6.5), rand(-1.6, 1.4)), r: new THREE.Euler(rand(0, 6), rand(0, 6), 0), w: rand(5, 15), t: 0 }); while (coins.length > COINS) coins.shift(); }
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
function updateCoins(dt) {
  for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.t += dt; c.v.y -= 9 * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.w * dt; if (c.p.y < 0.01) { c.p.y = 0.01; c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; c.w *= 0.6; } if (c.t > 4) coins.splice(i, 1); }
  coinMesh.count = coins.length;
  coins.forEach((c, i) => { _q.setFromEuler(c.r); _m.compose(c.p, _q, new THREE.Vector3(1, 1, 1)); coinMesh.setMatrixAt(i, _m); });
  coinMesh.instanceMatrix.needsUpdate = true;
}


// ============================================================ BENCH / TABLE
let shakeA = 0, bloomKick = 0, timeScale = 1, slowT = 0, nowT = 0;
function shake(a) { shakeA = Math.max(shakeA, a); }
const beamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 4, 24, 1, true), beamMat); beam.position.set(0, 3.2, 0); scene.add(beam);
const conveyorCrates = [];
function refreshConveyorCrates() { conveyorCrates.forEach(c => scene.remove(c.g)); conveyorCrates.length = 0; const h = highestUnlocked(); for (let k = 0; k < 4; k++) { const c = makeCrate(Math.max(1, h - (k % 2)), 0.62); c.g.position.set(-7.2 + k * 1.3, 1.03, -1.3); scene.add(c.g); conveyorCrates.push(c); } }
// dud glow ring
const dudRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 40), new THREE.MeshBasicMaterial({ color: 0xff4455, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
dudRing.rotation.x = -Math.PI / 2; dudRing.position.set(0, 0.985, 0); scene.add(dudRing);
// robot arm (Robo-Opener)
const robo = new THREE.Group(); robo.position.set(1.35, 0.95, -0.55); robo.visible = false; scene.add(robo);
const roboA = {};
{
  cyl(0.16, 0.2, 0.12, M.dark, 0, 0.06, 0, robo); const base = new THREE.Group(); base.position.y = 0.12; robo.add(base);
  cyl(0.1, 0.12, 0.12, M.orange, 0, 0.06, 0, base); const s1 = new THREE.Group(); s1.position.y = 0.12; base.add(s1);
  box(0.08, 0.55, 0.08, M.orange, 0, 0.27, 0, s1); const s2 = new THREE.Group(); s2.position.y = 0.55; s1.add(s2);
  box(0.07, 0.45, 0.07, M.orange, 0, 0.22, 0, s2); box(0.14, 0.06, 0.14, M.dark, 0, 0.46, 0, s2);
  Object.assign(roboA, { base, s1, s2 });
}
let crate = null; // crate model on the pad
const stack = []; // queued crate models
function syncTable(dropNew) {
  // pad crate = S.table[0]
  const want = S.table[0];
  if (want && (!crate || crate.ci !== want.ci || crate.key !== want.key)) {
    if (crate) scene.remove(crate.g);
    crate = makeCrate(want.ci); crate.ci = want.ci; crate.key = want.key; crate.g.position.set(0, dropNew ? 3 : 0.98, 0); scene.add(crate.g);
    benchAnim.drop = dropNew ? { t: 0 } : null; benchAnim.opened = false;
  }
  if (!want && crate && !benchAnim.swap) { scene.remove(crate.g); crate = null; }
  // stack of queued crates on the left of the bench
  stack.forEach(s => scene.remove(s.g)); stack.length = 0;
  S.table.slice(1).forEach((t, i) => { const c = makeCrate(t.ci, 0.5); c.g.position.set(-0.85 - (i % 2) * 0.0, 0.95 + Math.floor(i / 2) * 0.255, i % 2 ? 0.2 : -0.22); c.g.rotation.y = (i % 2 ? 0.08 : -0.06); c.pop = 0; scene.add(c.g); stack.push(c); });
}
const benchAnim = { swap: null, drop: null, opened: false, lidT: 0, ore: 0, beam: 0, shake: 0 };
let oreShow = null;

// ============================================================ OPENING
let openState = 'idle', reels = [], curs = [], reel = null, spinT = 0, spinD = 2, revealT = 0, cur = null, keySeq = 0;
function rollItem(ci, dud) {
  if (dud) return { ci, dud: true, r: -1, v: CASES[ci].base * 0.1 * valueMult(ci) };
  let r; if (Math.random() < grailP(ci)) r = 5; else { const p = oddsFor(); let x = Math.random(); r = 0; for (; r < 4; r++) { if ((x -= p[r]) <= 0) break; } if (r < 4 && Math.random() < lv('trade') * 0.02) r++; }
  const opts = r === 5 ? [8] : ITEM_RAR.map((x, k) => x === r ? k : -1).filter(k => k >= 0);
  const k = opts[Math.floor(Math.random() * opts.length)]; const sh = r < 5 && Math.random() < shinyP();
  return { ci, r, k, sh, v: payOf(ci, itemValue(ci, r) * (sh ? 5 : 1)) };
}
const itemName = (ci, k) => k === 8 ? CASES[ci].grail : CASES[ci].items[k];
function cellHTML(ci, it) {
  if (it.dud) return `<div class="cell dud" style="--c:#56606c"><div class="ico">✕</div><span>EMPTY</span></div>`;
  return `<div class="cell" style="--c:${RAR[it.r].c}"><img src="${it.sh ? ICONS[it.r] : ICON[it.r]}" alt=""><span>${it.sh ? '✦ ' : ''}${itemName(ci, it.k)}</span></div>`;
}
function buildReel(ci, res, small) {
  const el = document.createElement('div'); el.className = 'reel' + (small ? ' small' : '');
  const strip = document.createElement('div'); strip.className = 'strip';
  const N = 54, WIN = 46, risk = riskOf(ci); const cells = [];
  for (let k = 0; k < N; k++) {
    let it = k === WIN ? res : rollItem(ci, Math.random() < risk * 0.6);
    if (k === WIN + 1 && !res.dud && res.r < 4 && Math.random() < 0.22) it = { r: 4, k: 7, sh: false };
    if (k === WIN + 1 && Math.random() < 0.04) it = { r: 5, k: 8, sh: false };
    cells.push(cellHTML(ci, it));
  }
  strip.innerHTML = cells.join(''); el.innerHTML = '<div class="mark"></div><div class="fade"></div>'; el.prepend(strip);
  $('reelwrap').appendChild(el);
  const cw = small ? 100 : 132, width = el.clientWidth || 760;
  return { el, strip, target: WIN * cw + cw / 2 - width / 2 + rand(-0.4, 0.4) * cw, last: -1, cw };
}
function canOpen() { return openState === 'idle' && S.table.length && !benchAnim.drop && !benchAnim.swap; }
function startOpen(byRobo) {
  if (!canOpen()) return false;
  audio();
  // open every crate currently on the table at once
  const batch = S.table.slice(0, qtyN());
  curs = batch.map(t => rollItem(t.ci, t.dud));
  $('reelwrap').innerHTML = ''; reels = curs.map((it, i) => buildReel(batch[i].ci, it, batch.length > 1));
  reel = reels[0]; cur = curs.reduce((a, b) => (b.r > a.r || (b.r === a.r && b.sh && !a.sh)) ? b : a, curs[0]);
  spinD = spinTime() * (byRobo ? [1, 1.6, 1.25, 1][tl('robo')] : 1); spinT = 0; openState = 'spin'; benchAnim.shake = 1;
  if (byRobo) roboA.t = 0;
  return true;
}
function finishSpin() {
  openState = 'reveal'; revealT = 0;
  const n = curs.length; let total = 0, grail = null;
  curs.forEach((it, idx) => {
    const ci = it.ci, prevM = mastLv(ci);
    S.cs[ci].n += 1 + 0.25 * lv('mast'); S.opened++; total += it.v;
    reels[idx].el.classList.add('win'); reels[idx].el.style.setProperty('--c', RAR[it.r].c);
    const key = ci + '_' + it.k;
    if (it.k === 8) { S.grails[ci] = 1; grail = grail || it; }
    else if (!S.found[key]) { S.found[key] = 1; toast(`📖 New for your collection: ${itemName(ci, it.k)}`, 'good'); if (setDone(ci)) toast(`🏅 ${CASES[ci].n} set complete · +10% value on this case`, 'good'); }
    if (it.sh) { S.shinies++; S.found[key + 's'] = 1; }
    S.best = Math.max(S.best, it.r);
    if (mastLv(ci) > prevM) toast(`${CASES[ci].n} mastery LV ${mastLv(ci) + 1 > 5 ? 'MAX' : mastLv(ci) + 1} · +5% value, better grail odds`, 'good');
    feedAdd(it);
    // pop the lids of the other crates on the table
    if (idx > 0 && stack[idx - 1]) { const s = stack[idx - 1]; s.pop = 1; s.light.color.set(RAR[it.r].c); s.glow.material.color.set(RAR[it.r].c); const wp = new THREE.Vector3(); s.g.getWorldPosition(wp); wp.y += 0.35; burst(wp, RAR[it.r].c, 14 + it.r * 10, 1 + it.r * 0.3, 0.05 + it.r * 0.01, 0.8); }
  });
  addCash(total);
  revealCrate(cur, total, n);
  if (grail) goldEvent(grail);
  checkTrophies(); renderPanel();
  if (grailCount() >= 8 && !S.ended) { S.ended = true; setTimeout(() => openOv($('ending')), 3500); }
}
function revealCrate(it, total, n = 1) {
  const col = it.dud ? '#56606c' : RAR[it.r].c; const c = new THREE.Color(col);
  benchAnim.opened = true; benchAnim.lidT = 0; benchAnim.shake = 0;
  crate.light.color.copy(c); crate.glow.material.color.copy(c);
  beamMat.color.copy(c); benchAnim.beam = it.dud ? 0 : [0.15, 0.25, 0.45, 0.7, 1, 1.4][it.r];
  if (oreShow) scene.remove(oreShow); oreShow = null;
  if (!it.dud) { oreShow = makeOre(it.r, it.sh); oreShow.position.set(0, 1.25, 0); oreShow.scale.setScalar(0.01); scene.add(oreShow); benchAnim.ore = 0; }
  const p = new THREE.Vector3(0, 1.55, 0);
  if (it.dud) { burst(p, '#8a8f96', 25, 0.8, 0.07, 1, -2, 0.6); SFX.bad(); SFX.thump(); }
  else { burst(p, col, 25 + it.r * 30, 1.5 + it.r * 0.5, 0.07 + it.r * 0.02, 1 + it.r * 0.2); if (it.sh) burst(p, '#ffffff', 60, 2.5, 0.06, 1.4); SFX.thump(); SFX.pop(Math.min(5, it.r)); if (it.sh) setTimeout(() => SFX.coin(), 120); shake(0.015 + it.r * 0.015); }
  const el = $('result'); el.style.setProperty('--c', col);
  el.querySelector('.n').textContent = it.dud ? 'EMPTY CRATE' : (it.sh ? '✦ SHINY ' : '') + itemName(it.ci, it.k);
  el.querySelector('.r').textContent = it.dud ? 'Just packing foam' : RAR[it.r].n.toUpperCase();
  el.querySelector('.v').textContent = '+' + money(total ?? it.v) + (n > 1 ? `  (${n} crates)` : '');
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}
function goldEvent(it) {
  slowT = 1.6; SFX.gold(); shake(0.12);
  $('flash').animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
  $('goldsub').textContent = `${CASES[it.ci].grail.toUpperCase()}  ·  +${money(it.v)}`;
  const g = $('goldfx'); g.classList.remove('on'); void g.offsetWidth; g.classList.add('on');
  coinShower(140); burst(new THREE.Vector3(0, 1.6, 0), '#ffc933', 320, 4, 0.12, 2.2, -3, 2.2);
  LAMPS.forEach(l => { l.flash = 1.5; }); bloomKick = 1.2;
}
function clearPad() {
  // slide the opened crate away, move next crate onto the pad
  if (!crate) return;
  benchAnim.swap = { c: crate, t: 0 }; crate = null;
  if (oreShow) { scene.remove(oreShow); oreShow = null; }
  S.table.splice(0, Math.max(1, curs.length)); SFX.whoosh(); reels.forEach(r => r.el.style.opacity = 0.35);
  syncTable(true); openState = 'idle'; renderPanel();
}

// ============================================================ CLEANING
let cleaningBtn = false, cleanProg = 0, hireAcc = 0;
const washN = () => [1, 3, 6][tl('wash')];
const hireScrubs = () => hireRate() * (cleanTime(0) / cleanTime()); // scrubs per second, sped up by Elbow Grease
const dirty = makeCrate(2, 0.55); dirty.g.position.set(0.95, 0.965, 0.32); dirty.g.rotation.y = -0.35; scene.add(dirty.g);
const dirtMat = new THREE.MeshStandardMaterial({ color: 0x3b2a18, roughness: 1, transparent: true, opacity: 0.75, depthWrite: false });
const dirtShell = new THREE.Mesh(new THREE.BoxGeometry(0.93, 0.56, 0.63), dirtMat); dirtShell.position.y = 0.28; dirty.g.add(dirtShell);
const sponge = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.07, 0.11, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.9 })); sponge.position.set(0, 0.62, 0); dirty.g.add(sponge);
function cleaning() { return (cleaningBtn || keys.KeyC) && playing && !anyOv(); }
function finishClean(n, auto) {
  const v = cleanValue() * n; S.cleaned = (S.cleaned || 0) + n; addCash(v);
  if (!auto) { SFX.coin(); burst(new THREE.Vector3(0.95, 1.35, 0.32), '#ffffff', 22, 1.2, 0.06, 0.8, -1.5, 1); burst(new THREE.Vector3(0.95, 1.35, 0.32), '#7fe3ff', 10, 1, 0.05, 0.7); cleanPop(v); }
}
function cleanPop(v) { const el = $('cleanfx'); el.textContent = '+' + money(v); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
function updateCleaning(dt) {
  const on = cleaning();
  if (on) { cleanProg += dt / cleanTime(); if (Math.random() < dt * 30) burst(new THREE.Vector3(0.95 + rand(-0.2, 0.2), 1.3, 0.32 + rand(-0.12, 0.12)), '#e8fbff', 1, 0.5, 0.05, 0.6, -0.6, 0.6); if (cleanProg >= 1) { cleanProg = 0; finishClean(washN(), false); } }
  // hired cleaner earns in the background
  // hired cleaners get every cleaning upgrade too: Microfiber + Premium (pay), Elbow Grease (speed), Pressure Washer (cases per scrub)
  if (lv('hire')) { hireAcc += dt * hireScrubs(); if (hireAcc >= 1) { const n = Math.floor(hireAcc); hireAcc -= n; finishClean(n * washN(), true); } }
  dirtMat.opacity = 0.75 * (1 - cleanProg);
  sponge.position.x = on ? Math.sin(nowT * 22) * 0.25 : 0; sponge.position.z = on ? Math.cos(nowT * 17) * 0.12 : 0; sponge.position.y = on ? 0.6 : 0.62; sponge.visible = on || cleanProg > 0;
  const bar = $('cbar'); if (bar) bar.style.width = (cleanProg * 100) + '%';
  if (!on && cleanProg > 0) cleanProg = Math.max(0, cleanProg - dt * 0.5);
}

// ============================================================ BUYING
let holdWarnT = 0;
function holdBuy() {
  const c = CASES[S.sel]; if (!unlocked(S.sel)) return;
  const ok = c.free ? S.free >= 1 : S.cash >= c.p;
  if (ok) { let guard = 10; while (guard-- && S.table.length < qtyN() && (c.free ? S.free >= 1 : S.cash >= c.p)) { if (!buyCase(S.sel, true)) break; } }
  else if (nowT - holdWarnT > 2.5) { holdWarnT = nowT; toast(c.free ? 'Out of free Scrap Crates · hold C to clean cases' : `Not enough cash for a ${c.n} · hold C to clean cases`); SFX.bad(); }
}
function buyCase(ci, silent) {
  audio();
  const c = CASES[ci]; if (!unlocked(ci)) return false;
  const space = tableMax() - S.table.length; if (space <= 0) { if (!silent) { toast('Your table is full. Open what you have first.'); SFX.bad(); } return false; }
  let n = lv('bulk') ? Math.min(5, space) : 1;
  if (c.free) n = Math.min(n, Math.floor(S.free)); else n = Math.min(n, Math.floor(S.cash / c.p));
  if (n <= 0) { if (!silent) { toast(c.free ? 'No free crates left. They refill over time.' : 'Not enough cash.'); SFX.bad(); } return false; }
  const wasEmpty = !S.table.length; let returned = 0;
  for (let i = 0; i < n; i++) {
    if (c.free) S.free -= 1; else S.cash -= c.p;
    S.table.push({ ci, dud: false, det: false, key: ++keySeq });
  }
  if (returned && !silent) toast(`⚖️ Scale caught ${returned} empty crate${returned > 1 ? 's' : ''} · refunded`);
  if (!silent) SFX.buy();
  syncTable(wasEmpty); renderPanel(); return true;
}
function returnDud() {
  const t = S.table[0]; if (!t || !t.det || openState !== 'idle') return;
  S.cash += CASES[t.ci].p * 0.9; toast(`⚖️ Returned an empty crate · +${money(CASES[t.ci].p * 0.9)}`);
  benchAnim.swap = { c: crate, t: 0 }; crate = null; S.table.shift(); syncTable(true); SFX.whoosh(); renderPanel();
}

// ============================================================ UI
let shownCash = 0, gainAcc = 0, gainTimer = 0;
function addCash(v) { S.cash += v; S.earned += v; gainAcc += v; gainTimer = 1; const el = $('gainfx'); el.textContent = '+' + money(gainAcc); el.style.transition = 'none'; el.style.opacity = 1; el.style.transform = 'none'; }
function feedAdd(it) {
  const el = document.createElement('div'); el.className = 'fi'; const col = it.dud ? '#56606c' : RAR[it.r].c; el.style.setProperty('--c', col);
  el.innerHTML = it.dud ? `<div class="ico">✕</div><b>Empty</b><small>+${money(it.v)}</small>` : `<img src="${it.sh ? ICONS[it.r] : ICON[it.r]}"><b>${it.sh ? '✦ ' : ''}${itemName(it.ci, it.k)}</b><small>+${money(it.v)}</small>`;
  const f = $('feed'); f.prepend(el); while (f.children.length > 6) f.lastChild.remove();
  setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 600); }, 5000);
}
function toast(t, cls) { const el = document.createElement('div'); el.className = 'toast ' + (cls || ''); el.textContent = t; $('toasts').appendChild(el); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 500); }, 2800); }
function supMsg(t) {
  const el = document.createElement('div'); el.className = 'msg'; el.innerHTML = `<b>SUPERVISOR</b>`; const sp = document.createElement('span'); el.appendChild(sp);
  $('sup').appendChild(el); SFX.msg(); let k = 0; const iv = setInterval(() => { sp.textContent = t.slice(0, ++k); if (k >= t.length) clearInterval(iv); }, 16);
  setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 800); }, 9000 + t.length * 20);
  while ($('sup').children.length > 2) $('sup').firstChild.remove();
}
function checkMsgs() { for (const m of MSGS) { if (S.msgs[m.k]) continue; if (!m.w || m.w()) { S.msgs[m.k] = 1; supMsg(m.t); break; } } }
function checkTrophies() { TROPHIES.forEach(t => { if (!S.troph[t.id] && t.w()) { S.troph[t.id] = 1; toast(`🏆 Trophy: ${t.n} · +2% value`, 'good'); SFX.coin(); } }); }

const crateIcons = {};
function crateIcon(i) {
  if (crateIcons[i]) return crateIcons[i];
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(96, 96); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const sc = new THREE.Scene(); sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; sc.add(new THREE.DirectionalLight(0xffffff, 2).translateY(2).translateZ(2)); sc.add(new THREE.AmbientLight(0xffffff, 0.5));
  const c = makeCrate(i); c.g.rotation.y = -0.5; sc.add(c.g); const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10); cam.position.set(0, 0.9, 1.9); cam.lookAt(0, 0.25, 0); r.render(sc, cam);
  crateIcons[i] = r.domElement.toDataURL(); r.dispose(); return crateIcons[i];
}

let tab = 'cases';
function renderPanel() {
  const L = $('list'); let h = '';
  if (tab === 'cases') {
    $('sub').textContent = `ON BENCH ${S.table.length} · OPENING ${qtyN()} AT A TIME`;
    h += `<div class="qty"><span>OPEN AT ONCE</span>${[1, 2, 3, 4, 5].map(n => n <= tableMax() ? `<button data-qty="${n}" class="${qtyN() === n ? 'on' : ''}">${n}</button>` : `<button class="lockq" title="Buy Table Space to unlock" disabled>🔒</button>`).join('')}</div>`;
    h += `<div class="row clean"><div class="ic">🧽</div><div class="cm"><div class="nm">CLEAN CASES</div><div class="pr" id="cval">+${money(cleanValue() * washN())}</div><div class="rk" id="cinfo">PER SCRUB${lv('hire') ? ` · CLEANERS ${money(hireScrubs() * washN() * cleanValue())}/S` : ''}</div><div class="mb"><i id="cbar"></i></div></div><button class="buy cleanb" id="cleanb">CLEAN</button></div>`;
    let lockShown = 0;
    CASES.forEach((c, i) => {
      if (!unlocked(i)) { if (lockShown++ === 0) h += `<div class="row lock"><div class="lk">🔒</div><div><div class="nx">NEXT: ${c.n.toUpperCase()}</div><div class="nm">OPEN ${fmtN(c.unlock - S.opened)} MORE CRATES</div></div></div>`; else h += `<div class="row lock"><div class="lk">🔒</div><div class="nm" style="color:var(--mute)">LOCKED</div></div>`; return; }
      const m = mastLv(i), n = S.cs[i].n; const nextAt = MASTERY[m] ?? MASTERY[4], prevAt = m ? MASTERY[m - 1] : 0; const prog = m >= 5 ? 1 : (n - prevAt) / (nextAt - prevAt);
      const ret = evOf(i) / Math.max(c.p, 0.0001);
      const can = c.free ? S.free >= 1 : S.cash >= c.p;
      h += `<div class="row case ${S.sel === i ? 'sel' : ''}" data-ci="${i}">
        <div class="ci"><img src="${crateIcon(i)}"><span class="lvb">${m >= 5 ? 'MAX' : 'LV' + (m + 1)}</span></div>
        <div class="cm"><div class="nm">${c.n.toUpperCase()}</div>
          <div class="pr">${c.free ? `FREE <small>${Math.floor(S.free)}/${freeMax()}</small>` : money(c.p)}</div>
          <div class="rk">${c.free ? `AVG ${money(evOf(i))} PER CRATE` : `<span style="color:${ret >= 1 ? 'var(--good)' : 'var(--bad)'}" title="Average value back per crate">RETURN ${Math.round(ret * 100)}%</span> · AVG ${money(evOf(i))}`}</div>
          <div class="mb"><i style="width:${prog * 100}%"></i></div></div>
        <div class="cb">${tl('auto') && !c.free ? `<button class="auto ${S.sel === i && S.autoOn ? 'on' : ''}" data-auto="${i}" title="Auto-buy this case">AUTO</button>` : ''}<button class="buy ${can ? '' : 'off'}" data-buy="${i}">${c.free ? 'TAKE' : 'BUY'}</button></div></div>`;
    });
  } else if (tab === 'up') {
    $('sub').textContent = `${maxedCount()}/${UPS.length} MAXED`;
    let lockShown = false;
    UPS.forEach(u => {
      if (u.need && !unlocked(u.need)) { if (!lockShown) { lockShown = true; h += `<div class="row lock"><div class="lk">🔒</div><div><div class="nx">NEXT UPGRADE</div><div class="nm">UNLOCK ${CASES[u.need].n.toUpperCase()}</div></div></div>`; } return; }
      const l = lv(u.id), mx = l >= u.max, c = upCost(u), can = !mx && S.cash >= c;
      h += `<div class="row up ${can ? 'can' : ''}" data-up="${u.id}"><div class="ic">${u.ic}</div><div class="cm"><div class="nm">${u.n.toUpperCase()}</div><div class="pr ${mx ? 'mx' : can ? '' : 'no'}">${mx ? 'MAX' : money(c)}</div><div class="ds">${mx ? 'Fully upgraded' : u.d(l)}</div></div><div class="lvl">${l}/${u.max}</div></div>`;
    });
  } else {
    $('sub').textContent = `${TOOLS.filter(t => tl(t.id) >= t.max).length}/${TOOLS.length} MAXED`;
    let lockShown = false;
    TOOLS.forEach(t => {
      if (!unlocked(t.need)) { if (!lockShown) { lockShown = true; h += `<div class="row lock"><div class="lk">🔒</div><div><div class="nx">NEXT TOOL</div><div class="nm">UNLOCK ${CASES[t.need].n.toUpperCase()}</div></div></div>`; } else h += `<div class="row lock"><div class="lk">🔒</div><div class="nm" style="color:var(--mute)">LOCKED</div></div>`; return; }
      const l = tl(t.id), mx = l >= t.max, c = t.costs[l], can = !mx && S.cash >= c;
      h += `<div class="row up ${can ? 'can' : ''}" data-tool="${t.id}"><div class="ic">${t.ic}</div><div class="cm"><div class="nm">${t.n.toUpperCase()}</div><div class="pr ${mx ? 'mx' : can ? '' : 'no'}">${mx ? 'MAX' : money(c)}</div><div class="ds">${l ? `<span style="color:var(--good)">OWNED LV${l}</span> · ` : ''}${t.d(l)}</div></div><button class="buy ${can ? '' : 'off'}">${l ? 'UP' : 'BUY'}</button></div>`;
    });
  }
  L.innerHTML = h;
  L.querySelectorAll('[data-buy]').forEach(b => b.onclick = e => { e.stopPropagation(); const ci = +b.dataset.buy; S.sel = ci; buyCase(ci); });
  L.querySelectorAll('[data-auto]').forEach(b => b.onclick = e => { e.stopPropagation(); const ci = +b.dataset.auto; if (S.sel === ci) S.autoOn = !S.autoOn; else { S.sel = ci; S.autoOn = true; } SFX.buy(); renderPanel(); });
  L.querySelectorAll('.row.case').forEach(r => r.onclick = () => { const ci = +r.dataset.ci; S.sel = S.sel === ci ? -1 : ci; SFX.buy(); renderPanel(); });
  const cb = $('cleanb'); if (cb) { cb.onpointerdown = e => { e.preventDefault(); audio(); cleaningBtn = true; cb.classList.add('press'); }; }
  L.querySelectorAll('[data-qty]').forEach(b => b.onclick = () => { S.qty = +b.dataset.qty; SFX.buy(); renderPanel(); });
  L.querySelectorAll('[data-up]').forEach(r => r.onclick = () => buyUp(r.dataset.up, r));
  L.querySelectorAll('[data-tool]').forEach(r => r.onclick = () => buyTool(r.dataset.tool, r));
  updatePanel();
}
function buyUp(id, el) {
  const u = UPS.find(x => x.id === id), l = lv(id); if (l >= u.max) return; const c = upCost(u);
  if (S.cash < c) return SFX.bad(); S.cash -= c; S.up[id] = l + 1; if (id === 'table') { S.qty = tableMax(); toast(`Now opening ${tableMax()} crates at once · change it under Open at once`, 'good'); } SFX.buy(); fx(el); checkTrophies(); renderPanel();
}
function buyTool(id, el) {
  const t = TOOLS.find(x => x.id === id), l = tl(id); if (l >= t.max) return; const c = t.costs[l];
  if (S.cash < c) return SFX.bad(); S.cash -= c; S.tools[id] = l + 1; SFX.buy(); fx(el);
  toast(`${t.ic} ${t.n} ${l ? 'upgraded' : 'unlocked'}!`, 'good'); if (id === 'auto') { S.autoOn = true; }
  renderPanel();
}
function fx(el) { if (!el) return; el.classList.remove('buyfx'); void el.offsetWidth; el.classList.add('buyfx'); }
function badges() {
  const anyUp = UPS.some(u => (!u.need || unlocked(u.need)) && lv(u.id) < u.max && S.cash >= upCost(u));
  const anyTool = TOOLS.some(t => unlocked(t.need) && tl(t.id) < t.max && S.cash >= t.costs[tl(t.id)]);
  [['up', anyUp], ['tools', anyTool]].forEach(([t, v]) => document.querySelector(`#tabs [data-t=${t}]`).classList.toggle('bang', v));
  $('bcoll').classList.toggle('bang', false);
}
function updatePanel() {
  // cheap refresh of affordability without rebuilding
  document.querySelectorAll('#list [data-buy]').forEach(b => { const c = CASES[+b.dataset.buy]; b.classList.toggle('off', c.free ? S.free < 1 : S.cash < c.p); });
  document.querySelectorAll('#list [data-up]').forEach(r => { const u = UPS.find(x => x.id === r.dataset.up); const mx = lv(u.id) >= u.max; const can = !mx && S.cash >= upCost(u); r.classList.toggle('can', can); const p = r.querySelector('.pr'); p.classList.toggle('no', !mx && !can); });
  document.querySelectorAll('#list [data-tool]').forEach(r => { const t = TOOLS.find(x => x.id === r.dataset.tool); const l = tl(t.id), mx = l >= t.max, can = !mx && S.cash >= t.costs[l]; r.classList.toggle('can', can); r.querySelector('.pr').classList.toggle('no', !mx && !can); const b = r.querySelector('.buy'); if (b) b.classList.toggle('off', !can); });
  const cv = $('cval'); if (cv) { cv.textContent = '+' + money(cleanValue() * washN()); $('cinfo').textContent = `PER SCRUB · ${fmtN(S.cleaned)} CLEANED${lv('hire') ? ` · CLEANERS ${money(hireScrubs() * washN() * cleanValue())}/S` : ''}`; }
  const fs = document.querySelector('#list [data-ci="0"] .pr small'); if (fs) fs.textContent = `${Math.floor(S.free)}/${freeMax()}`;
  badges();
}
function updateHUD(dt) {
  shownCash = lerp(shownCash, S.cash, Math.min(1, dt * 10)); if (Math.abs(shownCash - S.cash) < 0.01) shownCash = S.cash;
  $('mv').textContent = money(shownCash);
  $('opened').textContent = `OPENED ${fmtN(S.opened)}`;
  $('grailbtn').innerHTML = `GRAILS ${grailCount()}/8 <span>▶</span>`;
  $('bcoll').querySelector('.n').textContent = `${foundCount()}/64`;
  $('btro').querySelector('.n').textContent = `${trophyCount()}/${TROPHIES.length}`;
  gainTimer -= dt; if (gainTimer <= 0 && gainAcc) { gainAcc = 0; const el = $('gainfx'); el.style.transition = 'opacity .5s, transform .5s'; el.style.opacity = 0; el.style.transform = 'translateY(-8px)'; }
  // scene prompt
  const t = S.table[0]; let pr = '';
  if (!t) pr = S.sel >= 0 ? `Hold <b>click</b> or <kbd>Space</kbd> to auto-buy and open <b>${CASES[S.sel].n}s</b> · hold <kbd>C</kbd> to clean` : (S.free >= 1 || S.cash >= 5 ? '<b>Select a crate</b> in the panel, then hold <kbd>Space</kbd> to keep buying and opening' : 'Out of crates · hold <b>CLEAN</b> or <kbd>C</kbd> to scrub cases for cash');
  else if (openState === 'spin') pr = `Opening ${CASES[t.ci].n}…`;
  else if (t.det) pr = `<span class="bad">⚖️ The scale says this crate is EMPTY.</span> <button class="ret" id="retbtn">RETURN · +${money(CASES[t.ci].p * 0.9)}</button> or open it anyway`;
  else if (openState === 'idle') pr = `<b>Click the crate</b> or press <kbd>Space</kbd> to open · hold to keep going${S.sel >= 0 ? ` (auto-buys ${CASES[S.sel].n}s)` : ''}`;
  if ($('prompt').dataset.h !== pr) { $('prompt').dataset.h = pr; $('prompt').innerHTML = pr; const rb = $('retbtn'); if (rb) rb.onclick = e => { e.stopPropagation(); returnDud(); }; }
}
const fmtNum = n => Math.max(0, Math.floor(n)).toLocaleString('en-US');

// ---------- overlays
function openOv(el) { el.classList.remove('hide'); el.querySelectorAll('[data-close]').forEach(b => b.onclick = () => el.classList.add('hide')); }
function renderCollection() {
  let h = `<div class="cgrid"><div></div>${['COMMON', 'COMMON', 'COMMON', 'UNCOMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY', 'GRAIL'].map((t, k) => `<div class="h" style="color:${RAR[k < 8 ? ITEM_RAR[k] : 5].c}">${t}</div>`).join('')}`;
  CASES.forEach((c, ci) => {
    const done = setDone(ci);
    h += `<div class="rl">${c.n}${done ? ' <span style="color:var(--good)">✓ +10%</span>' : ''}</div>`;
    for (let k = 0; k < 9; k++) {
      const r = k < 8 ? ITEM_RAR[k] : 5; const got = k < 8 ? S.found[ci + '_' + k] : S.grails[ci]; const sh = S.found[ci + '_' + k + 's'];
      const nm = k < 8 ? c.items[k] : c.grail;
      h += `<div class="slot ${got ? 'got' : 'unk'} ${sh ? 'sh' : ''}" style="--c:${RAR[r].c}" title="${got ? nm : '???'}"><img src="${sh ? ICONS[r] : ICON[r]}"><span>${got ? nm : '???'}</span></div>`;
    }
  });
  $('collg').innerHTML = h + '</div>';
  $('collb').textContent = `${foundCount()} of 64 found · complete a case's 8 items for +10% value on that case${lv('coll') ? ` · Collector: +${(lv('coll') * 0.5 * foundCount()).toFixed(1)}% value` : ''}`;
}
function renderGrails() {
  $('grailg').innerHTML = CASES.map((c, ci) => { const got = S.grails[ci]; return `<div class="gs ${got ? 'got' : ''}"><img src="${ICON[5]}"><div class="gn">${got ? c.grail : '???'}</div><div class="gc">${c.n}</div><div class="gp">${got ? 'FOUND' : `~1 in ${fmtN(Math.round(1 / grailP(ci)))}`}</div></div>`; }).join('');
}
function renderTrophies() {
  $('trog').innerHTML = TROPHIES.map(t => `<div class="tr ${S.troph[t.id] ? 'got' : ''}"><div class="ti">${S.troph[t.id] ? '🏆' : '🔒'}</div><div><div class="tn">${t.n}</div><div class="td">${t.d}</div></div></div>`).join('');
  $('trob').textContent = `${trophyCount()} of ${TROPHIES.length} · each trophy gives +2% value to everything`;
}

// ============================================================ INPUT
const keys = {}; let mouseDown = false, mouseX = 0, mouseY = 0;
const holding = () => keys.Space || mouseDown;
const anyOv = () => !!document.querySelector('.ov:not(.hide)');
addEventListener('keydown', e => {
  if (e.code === 'Escape') { const open = [...document.querySelectorAll('.ov:not(#title):not(.hide)')]; if (open.length) open.forEach(o => o.classList.add('hide')); else if (playing) openPause(); }
  if (e.code === 'Space') { e.preventDefault(); if (!keys.Space && playing && !anyOv()) { keys.Space = true; startOpen(); } }
  if (e.code === 'KeyC') keys.KeyC = true;
  if (e.code === 'KeyB' && playing && !anyOv() && S.sel >= 0) buyCase(S.sel);
});
addEventListener('keyup', e => { if (e.code === 'Space') keys.Space = false; if (e.code === 'KeyC') keys.KeyC = false; });
canvas.addEventListener('pointerdown', () => { if (!playing || anyOv()) return; audio(); mouseDown = true; startOpen(); });
addEventListener('pointerup', () => { mouseDown = false; cleaningBtn = false; const cb = $('cleanb'); if (cb) cb.classList.remove('press'); });
addEventListener('pointermove', e => { mouseX = e.clientX / innerWidth * 2 - 1; mouseY = e.clientY / innerHeight * 2 - 1; });
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); renderPanel(); SFX.buy(); });
$('grailbtn').onclick = () => { renderGrails(); openOv($('grails')); };
$('bcoll').onclick = () => { renderCollection(); openOv($('coll')); };
$('btro').onclick = () => { renderTrophies(); openOv($('tro')); };
$('bset').onclick = () => { $('volr').value = S.vol; openOv($('set')); };
$('volr').oninput = e => { S.vol = +e.target.value; if (master) master.gain.value = S.vol; };
function askConfirm(title, text, yesLabel, onYes) {
  $('cfmt').textContent = title; $('cfmx').textContent = text; $('cfmy').textContent = yesLabel;
  const ov = $('cfm'); ov.classList.remove('hide');
  $('cfmy').onclick = () => { ov.classList.add('hide'); onYes(); };
  $('cfmn').onclick = () => ov.classList.add('hide');
}
$('sreset').onclick = () => { $('set').classList.add('hide'); askConfirm('WIPE THIS SAVE?', `This deletes slot ${curSlot} and starts it over. It cannot be undone.`, 'WIPE IT', () => { localStorage.removeItem(slotKey(curSlot)); startGame(true, curSlot); }); };

// ============================================================ TITLE / START
let playing = false;
function startGame(newGame, slot) {
  audio();
  curSlot = slot || curSlot;
  S = newGame ? fresh() : (load(curSlot) || fresh());
  S.started = true; S.table = S.table || []; if (master) master.gain.value = S.vol;
  // reset bench visuals
  if (crate) { scene.remove(crate.g); crate = null; } if (oreShow) { scene.remove(oreShow); oreShow = null; }
  openState = 'idle'; reel = null; $('reelwrap').innerHTML = ''; benchAnim.swap = null; benchAnim.drop = null; benchAnim.opened = false;
  ['title', 'pause', 'cfm'].forEach(id => $(id).classList.add('hide')); $('hud').classList.remove('hide'); playing = true;
  shownCash = S.cash; refreshConveyorCrates(); syncTable(false); renderPanel(); save();
  toast(`Slot ${curSlot} ${newGame ? 'started' : 'loaded'}`, 'good');
}
function slotInfo(n) { try { const d = JSON.parse(localStorage.getItem(slotKey(n))); if (d && d.started) return d; } catch (e) { } return null; }
function ago(ms) { const s = (Date.now() - ms) / 1000; if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' days ago'; }
function showSlots(mode) {
  $('tmain').classList.add('hide'); $('tslots').classList.remove('hide');
  $('tsh').textContent = mode === 'load' ? 'CONTINUE' : 'NEW GAME';
  $('tsub').textContent = mode === 'load' ? 'Pick a save to load.' : 'Pick a slot for your new game.';
  $('tsl').innerHTML = [1, 2, 3].map(n => { const d = slotInfo(n); const g = d ? Object.keys(d.grails || {}).length : 0;
    return `<div class="slot2 ${d ? '' : 'empty'}"><div class="sn">SLOT ${n}</div>${d ? `<div class="si"><b>${money(d.cash || 0)}</b> · ${fmtNum(d.opened || 0)} opened · ${g}/8 grails<br><span>Saved ${ago(d.lastT || Date.now())}</span></div>` : '<div class="si"><span>Empty slot</span></div>'}
    <div class="sb">${mode === 'load' ? (d ? `<button class="btn" data-load="${n}">LOAD</button><button class="btn ghost" data-del="${n}" title="Delete">🗑</button>` : '') : `<button class="btn" data-new="${n}">${d ? 'OVERWRITE' : 'START'}</button>`}</div></div>`; }).join('');
  $('tsl').querySelectorAll('[data-load]').forEach(b => b.onclick = () => startGame(false, +b.dataset.load));
  $('tsl').querySelectorAll('[data-new]').forEach(b => b.onclick = () => { const n = +b.dataset.new; if (slotInfo(n)) askConfirm(`OVERWRITE SLOT ${n}?`, 'The save in this slot will be erased and replaced with a new game.', 'OVERWRITE', () => startGame(true, n)); else startGame(true, n); });
  $('tsl').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const n = +b.dataset.del; askConfirm(`DELETE SLOT ${n}?`, 'This save will be gone for good.', 'DELETE', () => { localStorage.removeItem(slotKey(n)); refreshTitle(); showSlots('load'); }); });
}
function refreshTitle() {
  const any = [1, 2, 3].some(n => slotInfo(n));
  $('tcont').classList.toggle('hide', !any);
  const best = [1, 2, 3].map(slotInfo).filter(Boolean).sort((a, b) => (b.lastT || 0) - (a.lastT || 0))[0];
  $('tmeta').textContent = best ? `Last played: ${fmtNum(best.opened || 0)} crates opened · ${money(best.cash || 0)}` : '';
  $('tmain').classList.remove('hide'); $('tslots').classList.add('hide');
}
$('tcont').onclick = () => showSlots('load');
$('tnew').onclick = () => showSlots('new');
$('tback').onclick = () => refreshTitle();
$('tquit').onclick = () => { save(); if (/case-corp/.test(location.pathname)) location.href = '/'; else toast('On the Happy Labs site, Quit takes you back to the homepage.'); };
// pause menu
function openPause() { if (!playing) return; keys.Space = false; mouseDown = false; cleaningBtn = false; $('pslot').textContent = `SLOT ${curSlot}`; $('pause').classList.remove('hide'); }
$('bpause').onclick = openPause;
$('presume').onclick = () => $('pause').classList.add('hide');
$('psave').onclick = () => { save(); $('psave').textContent = 'SAVED ✓'; SFX.buy(); setTimeout(() => $('psave').textContent = 'SAVE GAME', 1500); };
$('pquit').onclick = () => { save(); playing = false; keys.Space = false; mouseDown = false; $('pause').classList.add('hide'); $('hud').classList.add('hide'); $('title').classList.remove('hide'); refreshTitle(); };

// ============================================================ LOOP
let last = performance.now(), saveT = 0, panelT = 0, msgT = 0, roboWait = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const rdt = Math.min(0.05, (now - last) / 1000); last = now;
  if (slowT > 0) { slowT -= rdt; timeScale = lerp(timeScale, 0.22, rdt * 8); } else timeScale = lerp(timeScale, 1, rdt * 3);
  const dt = rdt * timeScale; nowT += dt;
  if (playing && $('pause').classList.contains('hide')) {
    // free crate refill
    if (S.free < freeMax()) { S.freeT += rdt; if (S.freeT >= freeIv()) { S.freeT = 0; S.free = Math.min(freeMax(), S.free + 1); } }
    // auto-buyer
    if (tl('auto') && S.autoOn && S.sel >= 0 && S.table.length < tableMax() && unlocked(S.sel) && !CASES[S.sel].free && S.cash >= CASES[S.sel].p) buyCase(S.sel, true);
    // opening state
    if (openState === 'spin') {
      spinT += dt; const k = clamp(spinT / spinD, 0, 1), e = 1 - Math.pow(1 - k, 4);
      reels.forEach((r, i) => { const x = r.target * e; r.strip.style.transform = `translate3d(${-x}px,0,0)`;
        const cell = Math.floor((x + (r.el.clientWidth || 760) / 2) / r.cw); if (cell !== r.last) { r.last = cell; if (i === 0) SFX.tick(0.9 + (1 - k) * 0.3); } });
      benchAnim.shake = 0.3 + k * k * 1.2; if (k >= 1) finishSpin();
    } else if (openState === 'reveal') {
      revealT += dt; const hold = cur && cur.r >= 4 ? 1.6 : 0.5;
      if (revealT > hold) clearPad();
    }
    if (openState === 'idle' && !anyOv()) {
      if (holding()) { if (S.table.length < qtyN() && S.sel >= 0 && !benchAnim.swap && !benchAnim.drop) holdBuy(); startOpen(); }
      else if (tl('robo') && S.table.length && !S.table[0].det) { roboWait += rdt; if (roboWait > [0, 1.2, 0.6, 0.15][tl('robo')]) { roboWait = 0; startOpen(true); } }
    } else roboWait = 0;
    updateBench(dt); updateCleaning(rdt); updateHUD(rdt);
    panelT -= rdt; if (panelT <= 0) { panelT = 0.25; updatePanel(); }
    msgT -= rdt; if (msgT <= 0) { msgT = 1.5; checkMsgs(); checkTrophies(); }
    saveT += rdt; if (saveT > 8) { saveT = 0; save(); }
  }
  // conveyor ambience
  beltTex.offset.x -= rdt * 0.45; conveyorCrates.forEach(c => { c.g.position.x += rdt * 0.45; if (c.g.position.x > -3.2) c.g.position.x -= 5.2; });
  updateParts(dt); updateCoins(dt);
  // robo arm
  robo.visible = !!(S && tl('robo'));
  if (robo.visible) { const act = openState === 'spin' ? 1 : 0; roboA.base.rotation.y = lerp(roboA.base.rotation.y, act ? 0.9 : 0.2 + Math.sin(nowT) * 0.15, rdt * 4); roboA.s1.rotation.z = lerp(roboA.s1.rotation.z, act ? 0.75 : 0.25, rdt * 4); roboA.s2.rotation.z = lerp(roboA.s2.rotation.z, act ? 1.2 + Math.sin(nowT * 20) * 0.08 : 0.6, rdt * 4); }
  // lamps
  const lampsOn = S ? 2 + highestUnlocked() * 1.5 : 3;
  LAMPS.forEach((l, i) => {
    l.want = i < lampsOn ? 1 : 0; l.on = lerp(l.on, l.want, rdt * 1.5); const f = l.flash > 0 ? (l.flash -= rdt, 1) : 0;
    const k = l.on * (0.95 + Math.sin(nowT * 50 + l.g.position.x) * 0.02);
    l.L.intensity = k * 14 + f * 20; l.bulb.material.emissiveIntensity = k * 3 + f * 4; l.cone.material.opacity = k * 0.035 + f * 0.05;
    const c = f ? 0xffc933 : 0xffd9a8; l.L.color.set(c); l.cone.material.color.set(c);
  });
  // camera
  const tgt = CAM.clone(); tgt.x += mouseX * 0.15; tgt.y += -mouseY * 0.07; camera.position.lerp(tgt, rdt * 3);
  shakeA = Math.max(0, shakeA - rdt * 0.25);
  const look = LOOK.clone(); look.x += mouseX * 0.3; look.y += -mouseY * 0.15; camera.lookAt(look);
  camera.position.x += (Math.random() - 0.5) * shakeA; camera.position.y += (Math.random() - 0.5) * shakeA;
  if (!playing) { const a = now / 9000; camera.position.set(Math.sin(a) * 2.6, 2.2, 2.6 + Math.cos(a) * 0.8); camera.lookAt(0, 1.2, -2.5); }
  bloomKick = Math.max(0, bloomKick - rdt * 0.5); bloom.strength = 0.65 + bloomKick;
  composer.render();
}
function updateBench(dt) {
  if (crate) {
    const cg = crate.g;
    if (!benchAnim.drop) { const s = openState === 'spin' ? benchAnim.shake : 0; cg.rotation.z = Math.sin(nowT * 38) * 0.012 * s; cg.rotation.x = Math.cos(nowT * 31) * 0.01 * s; cg.position.y = 0.98 + Math.abs(Math.sin(nowT * 27)) * 0.006 * s; }
    if (benchAnim.opened) {
      benchAnim.lidT = Math.min(1, benchAnim.lidT + dt * 5); const e = 1 - Math.pow(1 - benchAnim.lidT, 3);
      crate.lid.rotation.x = -1.95 * e + Math.sin(benchAnim.lidT * 14) * 0.08 * (1 - benchAnim.lidT);
      crate.light.intensity = lerp(crate.light.intensity, 6, dt * 6); crate.glow.material.opacity = 0.85;
    }
    if (benchAnim.drop) {
      const d = benchAnim.drop; d.t += dt * 4.2; const k = Math.min(1, d.t);
      cg.position.y = Math.max(0.98, k < 1 ? 3.0 - 2.02 * k * k : 0.98); cg.rotation.set(0, 0, 0);
      if (k >= 1 && !d.landed) { d.landed = true; SFX.slam(); shake(0.025); burst(new THREE.Vector3(0, 1.0, 0.3), '#c9b79a', 16, 1.2, 0.05, 0.6, -2, 0.5); }
      if (d.landed) { d.b = (d.b || 0) + dt * 12; const a = Math.exp(-d.b * 0.45); cg.scale.set(1 + Math.sin(d.b) * 0.04 * a, 1 - Math.sin(d.b) * 0.05 * a, 1); if (d.b > 6) { cg.scale.set(1, 1, 1); benchAnim.drop = null; } }
    }
  }
  stack.forEach(s => { if (s.pop > 0) { s.pop = Math.max(0, s.pop - dt * 1.2); s.lid.rotation.x = -1.7 * Math.min(1, s.pop * 3); s.light.intensity = s.pop * 4; s.glow.material.opacity = s.pop; } });
  const t = S.table[0]; dudRing.material.opacity = t && t.det && openState === 'idle' ? 0.6 + Math.sin(nowT * 6) * 0.3 : 0;
  if (oreShow) { benchAnim.ore = Math.min(1, benchAnim.ore + dt * 3); const e = 1 + 2.2 * Math.pow(benchAnim.ore - 1, 3) + 1.2 * Math.pow(benchAnim.ore - 1, 2); oreShow.scale.setScalar(Math.max(0.01, e * 1.25)); oreShow.position.y = 1.35 + e * 0.32 + Math.sin(nowT * 2.4) * 0.03; oreShow.rotation.y += dt * 1.8; }
  benchAnim.beam = Math.max(0, benchAnim.beam - dt * 0.7); beamMat.opacity = benchAnim.beam * 0.35;
  if (benchAnim.swap) { const s = benchAnim.swap; s.t += dt * 3.6; const o = s.c.g; o.position.x = s.t * 2.6; o.position.y = 0.98 - Math.max(0, s.t - 0.4) ** 2 * 3; o.rotation.z = -s.t * 0.9; if (s.t > 1.2) { scene.remove(o); benchAnim.swap = null; } }
}

// ============================================================ BOOT
S = fresh(); S.table = [];
refreshTitle();
resize(); refreshConveyorCrates();
$('loading').classList.add('hide');
requestAnimationFrame(frame);
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.__G = { get S() { return S; }, buyCase, startOpen, renderPanel, evOf, riskOf, get openState() { return openState; }, returnDud, goldEvent };
