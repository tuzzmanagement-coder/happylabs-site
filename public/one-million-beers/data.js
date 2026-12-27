// One Million Beers: all numbers live here. Pure data and maths, no DOM, so it can be simulated in Node.
export const TOTAL = 1000000, PER_CRATE = 20, CRATES_PER_PALLET = 50, PER_PALLET = 1000, PALLETS = 1000;

// ---- the stack: 1,000 pallets in a stepped mountain, cleared front to back, centre outwards, top to bottom
export const COLS = 20, COL_W = 1.66, ROW_D = 0.98, PAL_H = 1.51, CR_L = 0.4, CR_W = 0.3, CR_H = 0.272, PAL_BASE = 0.15, STACK_Z = -1.2;
const ROW_H = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 2];
export const PAL = []; // {x,z,y,row,col,lv}
{ const co = Array.from({ length: COLS }, (_, i) => i).sort((a, b) => Math.abs(a - (COLS - 1) / 2) - Math.abs(b - (COLS - 1) / 2) || a - b);
  ROW_H.forEach((h, r) => co.forEach(c => { for (let l = h - 1; l >= 0; l--) PAL.push({ x: (c - (COLS - 1) / 2) * COL_W, z: STACK_Z - 0.45 - r * ROW_D, y: l * PAL_H, row: r, col: c, lv: l }); })); }
export const beerType = p => p < 20 ? 0 : p < 140 ? 1 : p < 340 ? 2 : p < 640 ? 3 : 4;
export const BEERS = [
  { n: "Barry's Lager", glass: 0x7a3206, beer: 0xf2a21c, cap: 0xb8860b, c1: '#8f1d14', c2: '#f3e3bf', sub: 'BREWED 1974' },
  { n: 'Frostbite Pilsner', glass: 0x0f5a24, beer: 0xf4c93a, cap: 0xc9d3da, c1: '#0f4f8a', c2: '#eef6fb', sub: 'ICE FILTERED' },
  { n: 'Old Dust Pale Ale', glass: 0x86400c, beer: 0xe88a12, cap: 0x2f6b45, c1: '#1f5136', c2: '#f0dfae', sub: 'UNFILTERED' },
  { n: 'Black Shed Stout', glass: 0x3a1604, beer: 0x3a1206, cap: 0x141414, c1: '#141414', c2: '#d9b36a', sub: 'EXTRA DARK' },
  { n: 'Cellar Reserve', glass: 0x23360c, beer: 0xc9660e, cap: 0xd8a93a, c1: '#4a1030', c2: '#e9cf8e', sub: 'NUMBERED BOTTLE' }];

// ---- tools: n bottles every s seconds. "flow" tools pour continuously
export const TOOLS = [
  { id: 'hands', n: 'Bare Hands', i: '✋', k: 1, s: 11, reach: 3.4, cost: 0, d: 'Twist the cap, tip it back, swallow. One at a time.' },
  { id: 'opener', n: 'Bottle Opener', i: '🔑', k: 1, s: 6.2, reach: 3.6, cost: 10, d: 'Caps pop off in one flick, so you get to the good part sooner.' },
  { id: 'funnel', n: 'Beer Funnel', i: '📯', k: 4, s: 12, reach: 4.5, cost: 40, d: 'Four bottles upended into one funnel. Gravity does the drinking.' },
  { id: 'helmet', n: 'Drinking Helmet', i: '⛑️', k: 6, s: 8.4, reach: 5.5, cost: 130, d: 'Bottles strapped to a hard hat with two straws. Science.' },
  { id: 'hose', n: 'Keg Hose', i: '🚿', k: 140, s: 60, flow: 1, reach: 9, cost: 750, d: 'Pulls beer straight out of the crate through a clear hose.' },
  { id: 'siphon', n: 'Pressure Siphon', i: '🧯', k: 480, s: 60, flow: 1, reach: 15, cost: 6000, d: 'A pump, a glass chamber and very little dignity.' },
  { id: 'lance', n: 'Vacuum Lance', i: '🌪️', k: 1900, s: 60, flow: 1, reach: 34, cost: 40000, d: 'Point at a pallet and hold on. Bottles and all.' }];
export const TIER = [1, 1.45, 2.1], TIERC = [1, 5, 18], TIERN = ['Standard', 'Tuned', 'Legendary'], ROM = ['I', 'II', 'III'];

// ---- upgrade nodes. t: tree (0 upgrades, 1 tools, 2 automation), p: parent, c: cost of level 1, g: growth
const f0 = n => n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 1 : 0) + 'M' : Math.round(n).toLocaleString('en-US');
export const BELLY = [6, 12, 24, 60, 150, 400, 1200, Infinity], CRATE = [12, 24, 60, 150, 400, 1200, 4000, Infinity];
export const PAY = [1, 1.25, 1.5, 2, 2.5, 3];
export const NODES = [
  { id: 'R_up', t: 0, p: null, r: 1, n: 'The Stool', i: '🍺', d: 'Everything starts with one beer.' },
  { id: 'belly', t: 0, p: 'R_up', n: 'Bigger Belly', i: '🫃', max: 7, costs: [12, 45, 260, 1600, 9000, 45000, 220000], d: 'Hold more beer before you need the loo.', v: l => BELLY[l] === Infinity ? 'bottomless' : f0(BELLY[l]) + ' beers' },
  { id: 'loo', t: 0, p: 'belly', n: 'Quick Stop', i: '🚽', max: 4, c: 25, g: 5, d: 'Get back out of the loo faster.', v: l => LOO[l].toFixed(1) + ' s' },
  { id: 'gulp', t: 0, p: 'belly', n: 'Open Throat', i: '👄', max: 6, c: 60, g: 3.4, d: 'Every tool drinks faster.', v: l => '+' + 12 * l + '% speed' },
  { id: 'crate', t: 0, p: 'R_up', n: 'Empties Crate', i: '📦', max: 7, costs: [15, 60, 300, 1800, 9500, 48000, 230000], d: 'Carry more empties before you return them.', v: l => CRATE[l] === Infinity ? 'no limit' : f0(CRATE[l]) + ' empties' },
  { id: 'pay', t: 0, p: 'crate', n: 'Better Deposit', i: '💰', max: 5, costs: [60, 800, 6000, 45000, 200000], d: 'Clean, sort and polish your empties. Each one pays more.', v: l => '$' + PAY[l].toFixed(2) + ' each' },
  { id: 'ret', t: 0, p: 'crate', n: 'Fast Feeder', i: '♻️', max: 4, c: 40, g: 6, d: 'The return machine swallows empties faster.', v: l => 'x' + (1 + l * 0.75).toFixed(2) + ' speed' },
  { id: 'luck', t: 0, p: 'pay', n: 'Lucky Cap', i: '🍀', max: 5, c: 150, g: 5, d: 'Golden bottles turn up more often. Each pays two minutes of income.', v: l => (0.6 + l * 0.5).toFixed(1) + '% of grabs' },
  { id: 'buzz', t: 0, p: 'R_up', n: 'Steady Legs', i: '🌀', max: 5, c: 30, g: 4.2, d: 'Buzz builds higher and fades slower.', v: l => 'up to +' + (50 + l * 15) + '% speed' },
  { id: 'boots', t: 0, p: 'buzz', n: 'Good Boots', i: '🥾', max: 5, c: 20, g: 3.2, d: 'Walk and run faster.', v: l => '+' + 12 * l + '%' },
  { id: 'burp', t: 0, p: 'buzz', n: 'Iron Stomach', i: '💨', max: 3, c: 120, g: 9, d: 'Hiccups come later and pass sooner.', v: l => ['normal', 'mild', 'rare', 'never'][l] },
  ...TOOLS.map((t, k) => ({ id: 't_' + t.id, tool: k, t: 1, p: k ? 't_' + TOOLS[k - 1].id : null, n: t.n, i: t.i, d: t.d, max: 3 })),
  { id: 'reach', t: 1, p: 't_funnel', n: 'Long Arms', i: '↔️', max: 4, c: 90, g: 6, d: 'Reach the stack from further away.', v: l => '+' + 20 * l + '% reach' },
  { id: 'chill', t: 1, p: 't_helmet', n: 'Ice Bucket', i: '🧊', max: 4, c: 500, g: 5, d: 'Cold beer goes down easier.', v: l => '+' + 10 * l + '% speed' },
  { id: 'press', t: 1, p: 't_hose', n: 'High Pressure', i: '🎛️', max: 5, c: 3000, g: 3.2, d: 'Hoses, siphons and the lance pull harder.', v: l => '+' + 15 * l + '% flow' },
  { id: 'R_au', t: 2, p: null, r: 1, n: 'The Workshop', i: '⚙️', d: 'Let something else do the drinking.' },
  { id: 'mate', t: 2, p: 'R_au', n: 'Mates', i: '🧑‍🏭', max: 6, c: 80, g: 1.45, u: 100, d: 'Friends who drink for free and never leave.', v: l => l + (l === 1 ? ' mate' : ' mates') + ', ' + f0(l * RATE.mate) + '/min' },
  { id: 'round', t: 2, p: 'mate', n: 'Next Round', i: '🍻', max: 5, c: 400, g: 3, d: 'Mates drink faster when somebody keeps score.', v: l => '+' + 30 * l + '%' },
  { id: 'bot', t: 2, p: 'R_au', n: 'Gulper Bots', i: '🤖', max: 10, c: 850, g: 1.3, u: 1500, d: 'Little steel robots that waddle to the stack and chug.', v: l => l + (l === 1 ? ' bot' : ' bots') + ', ' + f0(l * RATE.bot) + '/min' },
  { id: 'line', t: 2, p: 'bot', n: 'Uncapper Lines', i: '🏭', max: 8, c: 8500, g: 1.32, u: 10000, d: 'A conveyor that pops caps and feeds a row of steel mouths.', v: l => l + (l === 1 ? ' line' : ' lines') + ', ' + f0(l * RATE.line) + '/min' },
  { id: 'oil', t: 2, p: 'bot', n: 'Machine Oil', i: '🛢️', max: 5, c: 8000, g: 3, d: 'Every machine runs faster.', v: l => '+' + 12 * l + '%' },
  { id: 'chute', t: 2, p: 'R_au', n: 'Return Chute', i: '🌬️', max: 1, c: 15000, u: 8000, d: 'A tube on your back sends every empty straight to the return machine.', v: l => l ? 'automatic' : 'off' },
  { id: 'pdrink', t: 2, p: 'line', n: 'Pallet Drinkers', i: '🏗️', max: 6, c: 55000, g: 1.36, u: 60000, d: 'Hoists a whole pallet, tips it and drains it.', v: l => l + (l === 1 ? ' drinker' : ' drinkers') + ', ' + f0(l * RATE.pdrink) + '/min' },
  { id: 'mouth', t: 2, p: 'pdrink', n: 'The Big Mouth', i: '🕳️', max: 2, c: 260000, g: 1.5, u: 300000, d: 'A hatch in the floor that swallows everything.', v: l => l + (l === 1 ? ' mouth' : ' mouths') + ', ' + f0(l * RATE.mouth) + '/min' }];
export const LOO = [3.2, 2.2, 1.5, 0.9, 0.4];
export const NB = {}; NODES.forEach(n => { NB[n.id] = n; });
export const RATE = { mate: 18, bot: 100, line: 600, pdrink: 3000, mouth: 15000 };

export function cost(n, l) {
  if (n.tool != null) return Math.round((TOOLS[n.tool].cost || 8) * TIERC[l]);
  return n.costs ? n.costs[l] : Math.round(n.c * Math.pow(n.g || 1, l));
}
export const lv = (up, id) => id.startsWith('R_') ? 1 : up[id] || 0;
export const parentOk = (up, n) => !n.p || lv(up, n.p) > 0;
export const unlocked = (up, n, done) => parentOk(up, n) && done >= (n.u || 0);
export function stats(up) {
  const L = id => lv(up, id), s = {};
  s.belly = BELLY[L('belly')]; s.crate = CRATE[L('crate')]; s.loo = LOO[L('loo')]; s.pay = PAY[L('pay')]; s.luck = 0.006 + 0.005 * L('luck');
  s.buzzMax = 0.5 + 0.15 * L('buzz'); s.walk = 1 + 0.12 * L('boots'); s.ret = 1 + 0.75 * L('ret'); s.reach = 1 + 0.2 * L('reach'); s.chute = L('chute') > 0;
  const g = (1 + 0.12 * L('gulp')) * (1 + 0.1 * L('chill'));
  s.speed = k => g * TIER[Math.max(0, L('t_' + TOOLS[k].id) - 1)] * (TOOLS[k].flow ? 1 + 0.15 * L('press') : 1);
  s.toolRate = k => TOOLS[k].k / TOOLS[k].s * s.speed(k); // beers per second
  const o = 1 + 0.12 * L('oil');
  s.auto = { mate: L('mate') * RATE.mate * (1 + 0.3 * L('round')) / 60, bot: L('bot') * RATE.bot * o / 60, line: L('line') * RATE.line * o / 60, pdrink: L('pdrink') * RATE.pdrink * o / 60, mouth: L('mouth') * RATE.mouth * o / 60 };
  s.autoRate = Object.values(s.auto).reduce((a, b) => a + b, 0);
  return s;
}
export const fmt$ = n => '$' + (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1000 ? Math.floor(n).toLocaleString('en-US') : Number.isInteger(n) ? n : n.toFixed(2));
export const NOTES = [
  [1, 'If you are reading this, the lawyer found you. There are a million of them. I counted. Sorry about that.'],
  [100, 'I bought the first crate in 1974 for a party. Nobody came. It felt wrong to open one alone.'],
  [1000, 'People ask why I kept buying. You start a thing, and then it is easier to carry on than to explain it.'],
  [5000, 'The trick is never to look at the whole stack. Look at the next bottle.'],
  [20000, 'First row gone? I never got that far. I only ever added to it.'],
  [60000, 'Your grandmother said I should sell the lot and buy a boat. I get seasick. She knew that.'],
  [140000, 'The pilsner was on special. It was on special every week for eleven years.'],
  [250000, 'A quarter. If you have built machines, good. I would have built machines.'],
  [400000, 'I used to eat lunch in here. Quiet place. The bottles hum a bit when a truck goes past.'],
  [640000, 'The dark ones were a mistake. A very large mistake.'],
  [850000, 'You must be able to see the back wall by now. I painted something on it once. Hope it lasted.'],
  [990000, 'Nearly there. Slow down for the last one, will you? Do that for me.']];
