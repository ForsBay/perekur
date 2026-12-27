// «Залп»: очередь искр по ряду колб, пошаговый режим (бесконечный забег, этапы, вызов дня). Чистая логика без отрисовки.
// Картинка и звук живут на событиях S.ev и полях состояния: их описание внизу файла.
import { clamp, lerp } from '../lib/core.js';
import { HIT as H, sweep, triVerts } from './physics.js';
import { CELL, COLS, ROWS, W, R, LAST, FY, MINA, CAP, LIVE, NUM, hpAt, HEAT, CHORD, FEATS, PALS, FEATURES, BLOCKS, PICKS, MODS, MODIDS, KINDS, ABILS, UPS, BOSSES, BETS, PRIZES, DEALS } from './vcontent.js';
export * from './vcontent.js';

/* ---------- мелочи ---------- */
export const rnd = S => { let a = S.rs = S.rs + 0x6D2B79F5 | 0, t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const one = (S, l) => l[Math.floor(rnd(S) * l.length)], ev = (S, t, o) => { if (!S.quiet) { o.t = t; S.ev.push(o); } };
const has = (S, k) => S.up[k] || 0, at = (S, c, r) => c < 0 || c >= COLS || r < 0 || r >= ROWS ? null : S.grid[r * COLS + c], open = (S, k) => !!S.open[k];
const weigh = (S, l) => { let s = 0; for (const [, w] of l) s += w; let v = rnd(S) * s; for (const [k, w] of l) if ((v -= w) <= 0) return k; return l[l.length - 1][0]; };
const byId = (S, id) => S.blocks.find(o => o.id === id), solid = b => b.k === 'iron' || b.k === 'lamp' || b.k === 'cargo' || b.k === 'lock' && b.act;   // не бьётся (или пока не бьётся)
export const maxRow = S => { let m = 0; for (const b of S.blocks) if (!b.dead && b.k !== 'iron' && b.k !== 'lamp' && b.k !== 'cargo') m = Math.max(m, b.r + b.h - 1); return m; };
const place = b => { b.x = (b.c + b.w / 2) * CELL; b.y = (b.r + b.h / 2) * CELL; }, spot = p => { p.x = (p.c + .5) * CELL; p.y = (p.r + .5) * CELL; };
const RAD = { portal: 15, spin: 17, lens: 14, web: 26, prism: 20, hole: 23, mouth: 27 };   // на каком расстоянии от середины клетки срабатывает
function regrid(S) {
  S.grid.fill(null); for (const b of S.blocks) if (!b.dead) for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) if (b.r + j < ROWS && b.r + j >= 0) S.grid[(b.r + j) * COLS + b.c + i] = b;
  S.items = S.picks.concat(S.things.filter(t => t.k !== 'lens')); if (S.eater && (S.goal === 'hole' || S.goal === 'feed')) S.items.push(S.eater); S.items.forEach((p, i) => { p.bit = 1 << i % 31; }); S.lens = S.things.filter(t => t.k === 'lens'); S.curve = S.wind !== 0 || S.lens.length > 0;
}
const free = (S, c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !S.blocks.some(b => !b.dead && c >= b.c && c < b.c + b.w && r >= b.r && r < b.r + b.h) && !S.picks.some(p => p.used !== 2 && p.c === c && p.r === r) && !S.things.some(p => p.c === c && p.r === r);

/* o: seed, perm (мастерская), row (старт с ряда), up, known {находка:1}, slots [{k,l}], stage (описание этапа), rule (правило дня) */
export function create(o = {}) {
  const p = o.perm || {}, L = o.stage || null, U = o.rule ? o.rule.o : {}, known = o.known || {}, S = {
    mode: 'volley', kind: L ? 'stage' : o.rule ? 'daily' : 'endless', v: 2, seed: o.seed >>> 0, rs: (o.seed >>> 0) ^ 0x5bd1e995, perm: p, rule: U, ruleId: o.rule?.id || '', stage: L, t: 0, nid: 1, ev: [], quiet: false,
    row: 0, n: 0, x: W / 2, nx: null, phase: 'aim', vol: 0, ang: 0, grid: Array(ROWS * COLS).fill(null), blocks: [], picks: [], things: [], items: [], lens: [], curve: false, balls: [], rolls: [],
    queue: 0, sent: 0, extra: 0, qT: 0, vt: 0, spd: 1, off: 0, off0: 0, stepT: 0, freeze: 0, kills: 0, hits: 0, plus: 0, landed: 0, bounce: 0, dbl: 1, home: 0, held: 0, wasDanger: 0,
    swung: 0, swings: 1, afterSwing: 0, chord: { hue: -1, n: 0 }, last: 0, lastT: 0, lastKill: 0, plasma: 0, night: 0, nightAt: 0, wind: 0, mods: [], modT: 0, pend: null, light: 0, slots: (o.slots || []).filter(Boolean).map(s => ({ ...s })), armed: '', well: null, mirror: 0, xray: 0, boostV: 1, cold: 0, skip: 0, prev: null,
    dmg: 1 + NUM.power * (p.power || 0), up: { ...(o.up || {}) }, upN: 0, want: [], choice: null, bet: null, deal: null, rerolls: p.reroll || 0, open: { ...known }, evC: 2, score: 0, coins: 0, gems: 0, danger: 0, saves: L ? 0 : 1, over: null, why: '',
    kq: [], kbusy: 0, broke: 0, chords: 0, ruleObj: o.rule || null, tide: 0, left: 0, goal: '', help: '', total: 0, start: 1, queueRows: null, tideT: 0, tideDue: 0, lit: 0, got: 0, ext: 0, eater: null, chk: 0, st: { kill: 0, hit: 0, vol: 0, plus: 0, clean: 0, boss: 0, best: 0, flyT: 0, long: 0, stuck: 0, chord: 0, cresc: 0, last: 0, swing: 0, plasma: 0, ab: 0, bets: 0, coin: 0 }, snap: null,
  };
  if (L) stageIn(S, L, o); else {
    const from = Math.max(1, o.row || 1); S.row = from - 1; S.n = U.n || Math.min(CAP, Math.round(NUM.n0 + NUM.ammo * (p.ammo || 0) + (from - 1) * 1.2 + Math.max(0, from - 25) * .4)); if (from > 1) for (const k in FEATURES) S.open[k] = 1; if (o.rule) for (const k in FEATURES) if (k !== 'bet' && k !== 'night') S.open[k] = 1;
    S.night = U.night || 0; S.nightAt = open(S, 'night') ? from + 14 + Math.floor(rnd(S) * 6) : FEATURES.night.from; S.cold = 0; if (U.fix) S.mods = U.fix.slice(); else if (from > 15) remod(S); for (let i = 0; i < Math.floor((from - 1) / 10); i++) S.want.push('start'); S.start = from;
    for (let i = 0; i < 3; i++) { if (i) shift(S); spawn(S); }
  }
  S.off = S.off0 = 0; blowWind(S); regrid(S); if (S.want.length) offer(S, S.want.shift()); S.snap = snapshot(S); return S;
}

/* ---------- ряды ---------- */
function mk(S, k, c, r, hp, o = {}) {
  const b = { id: S.nid++, k, c, r, w: 1, h: 1, x: 0, y: 0, hx: CELL / 2, hy: CELL / 2, cr: 0, sh: k === 'tri' ? 2 : 0, V: null, o: 0, hue: 0, hp: Math.max(1, Math.round(hp)), max: 0, sz: 1, off: 0, ice: 0, hitV: 0, pair: 0, lay: 0, side: -1, dead: 0, hitT: -9, act: 0, boss: 0, g: 0, belt: 0, sl: 0, mates: null, ...o };
  b.hx = b.w * CELL / 2; b.hy = b.h * CELL / 2; b.max = b.hp; if (b.sh === 2) b.V = triVerts(CELL / 2, 0, b.o); place(b); S.blocks.push(b); return b;
}
const bossAt = (S, r) => S.kind === 'endless' && r % 25 === 0 ? BOSSES[(r / 25 - 1) % BOSSES.length] : null, pal = S => { const p = PALS[Math.floor(Math.max(0, S.row - 1) / 15) % PALS.length]; return S.rule.pal ? p.slice(0, S.rule.pal) : p; };
const addThing = (S, k, c, r, o = {}) => { const t = { id: S.nid++, k, c, r, x: 0, y: 0, a: 0, n: 0, max: 0, pair: 0, sl: 0, ...o }; spot(t); S.things.push(t); return t; };
function addPick(S, k, c, r = 1) { const p = { id: S.nid++, k, c, r, x: 0, y: 0, used: 0, n: 0, belt: 0, sl: 0 }; spot(p); S.picks.push(p); return p; }
// смена усложнений: каждые 8 рядов, незнакомое по одному
function remod(S) {
  if (S.rule.fix || S.kind !== 'endless') return; const r = S.row + 1, knownM = MODIDS.filter(k => S.open['m_' + k]), next = MODIDS.find(k => !S.open['m_' + k]), first = r < 26 && !knownM.length, l = []; if (first || r < 16) { S.mods = []; return; }
  if (next && rnd(S) < .75) l.push(next); const rest = knownM.filter(k => !S.mods.includes(k)); while (l.length < (r < 32 ? 1 : 2) && rest.length) l.push(rest.splice(Math.floor(rnd(S) * rest.length), 1)[0]); if (!l.length && next) l.push(next); S.mods = l; ev(S, 'mods', { l: l.slice() });
}
const news = (S, k, n, d, x = W / 2, y = 1.5 * CELL) => { if (S.open[k]) return; S.open[k] = 1; ev(S, 'new', { k, n, d, x, y }); };
function spawn(S) {
  if (S.stage) return spawnStage(S); const R0 = ++S.row, H0 = hpAt(R0), U = S.rule, boss = bossAt(S, R0), res = new Set(), P = pal(S); let intro = null; if (!S.modT || R0 >= S.modT) { if (S.modT || R0 > 15) remod(S); S.modT = R0 - R0 % 8 + 8; }
  for (const k in FEATURES) if (R0 >= FEATURES[k].from && k !== 'night' && k !== 'bet') news(S, k, FEATURES[k].n, FEATURES[k].d); if (R0 >= FEATURES.bet.from) S.open.bet = 1;
  for (let q = 1; q < 3; q++) { const B = bossAt(S, R0 + q); if (B && q < B.s) { if (q === B.s - 1) S.evC = B.k === 'twins' ? 1 : B.s === 3 ? 2 : 2 + (rnd(S) < .5 ? 1 : 0); reserve(S, B, res); } }
  if (boss) { reserve(S, boss, res); summon(S, boss, H0); } const M = k => S.mods.includes(k), belt = !res.size && M('belt') && R0 % 3 === 1 ? rnd(S) < .5 ? 1 : -1 : 0;
  const cells = []; for (let c = 0; c < COLS; c++) if (!res.has(c)) cells.push(c); for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  // густота волнами: за тремя плотными рядами идёт ряд полегче
  const wave = [0, .05, .1, -.12][R0 % 4], soft = S.kind === 'endless' ? clamp((12 - R0) / 8) : 0, fill = clamp(NUM.fill + NUM.eF * soft + (wave < 0 ? wave * (1 - soft) : wave) + Math.min(.08, R0 * .0012), .3, .82); let nb = 0; for (let i = 0; i < cells.length - 1; i++) if (rnd(S) < fill) nb++; nb = clamp(nb, Math.min(2, cells.length - 1), cells.length - 1);
  const list = cells.splice(0, nb), cnt = {}, made = []; for (const k in BLOCKS) if (BLOCKS[k].from === R0 && k !== 'cube' && BLOCKS[k].w && !S.open['b_' + k]) intro = k;
  const pool = Object.entries(BLOCKS).filter(([k, v]) => v.w && (v.from < R0 || k === 'cube')).map(([k, v]) => [k, v.w * (k === 'bomb' && has(S, 'sapper') ? 2.4 : 1)]), extra = ['lid', 'grow', 'ghost', 'lock', 'doll'].filter(M); let want = extra.length ? 1 : 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i]; let k = i === 0 && intro ? intro : intro ? 'cube' : weigh(S, pool), m = [.55, .75, 1, 1, 1.25, 1.7][Math.floor(rnd(S) * 6)] * (rnd(S) < .05 ? 1.7 : 1); if (U.tri) k = 'tri'; if (U.bombs && i === 0) k = 'bomb';
    if (k !== 'cube' && k !== 'tri') { if ((cnt[k] || 0) >= 1 || (cnt.sp || 0) >= 2) k = 'cube'; else cnt.sp = (cnt.sp || 0) + 1; } cnt[k] = (cnt[k] || 0) + 1;
    if (k === 'cube' && want && rnd(S) < .75) { want = 0; k = one(S, extra); if (k === 'lock' && i + 1 >= list.length) k = 'cube'; }
    const o = { belt }; if (k === 'tri') o.o = Math.floor(rnd(S) * 4); else if (k === 'lid') o.side = one(S, [0, 0, 2]); else if (k === 'ghost') o.act = S.vol % 2; else if (k === 'doll') o.lay = 1; if (k !== 'cube' && k !== 'tri') m = Math.min(m, 1.25);
    const b = mk(S, k, c, 1, H0 * m * BLOCKS[k].hp, o); made.push(b); if (k === 'lock') { const q = mk(S, 'key', list[++i], 1, H0 * BLOCKS.key.hp, { belt }); q.pair = b.id; b.pair = q.id; b.act = 1; made.push(q); }
    if (k === intro) { news(S, 'b_' + k, BLOCKS[k].n, BLOCKS[k].d, b.x, b.y); } if (MODS[k]) news(S, 'm_' + k, MODS[k].n, MODS[k].d, b.x, b.y);
  }
  made.sort((a, b) => a.c - b.c); for (const b of made) { const l = made.find(o => o.c === b.c - 1), u = S.blocks.find(o => !o.boss && !o.dead && o.r === 2 && o.c === b.c), near = [l && l.hue, u && u.hue].filter(h => h >= 0 && P.includes(h)); b.hue = near.length && rnd(S) < NUM.same ? one(S, near) : one(S, P); }
  if (M('glue') && !belt) for (let i = 0; i < (U.many ? 4 : 1); i++) glue(S, made); if (cells.length) addPick(S, 'plus', cells.pop()).belt = belt; if (cells.length && R0 % 3 === 0 && R0 >= 60) addPick(S, 'plus', cells.pop()).belt = belt;
  // подмога: чем ближе блоки к линии, тем щедрее кольца
  const near = Math.max(0, maxRow(S) - 6); if (cells.length && rnd(S) < NUM.pick + .16 * near + NUM.eK * soft) { const l = Object.entries(PICKS).filter(([, v]) => v.w && v.from <= R0).map(([k, v]) => [k, v.w * (near && k === 'row' ? 1 + near : 1)]); if (l.length) { const k = weigh(S, l), p = addPick(S, k, cells.pop()); p.belt = belt; news(S, 'p_' + k, PICKS[k].n, '', p.x, p.y); } }
  things(S, cells, belt); if (belt) news(S, 'm_belt', MODS.belt.n, MODS.belt.d);
}
function things(S, cells, belt) {
  const M = k => S.mods.includes(k), put = (k, o) => { const t = addThing(S, k, cells.pop(), 1, o); news(S, 'm_' + k, MODS[k].n, MODS[k].d, t.x, t.y); return t; };
  if (S.pend && !S.things.some(t => t.id === S.pend.id)) S.pend = null; if (S.pend && !belt && cells.length && S.row >= S.pend.r) { const a = S.things.find(t => t.id === S.pend.id), t = put('portal', { a: a.a }); t.pair = a.id; a.pair = t.id; S.pend = null; return; }
  if (belt || !cells.length) return; const l = ['portal', 'spin', 'lens', 'web'].filter(k => M(k) && !(k === 'portal' && (S.pend || S.things.filter(t => t.k === 'portal').length > 2)) && !(k === 'lens' && S.lens.length > 0)); if (!l.length || rnd(S) > .62) return;
  const k = one(S, l); if (k === 'portal') { const t = put('portal', { a: S.row % 3 }); S.pend = { id: t.id, r: S.row + 2 }; } else if (k === 'spin') put('spin', { a: rnd(S) * Math.PI }); else if (k === 'web') put('web', { max: Math.max(3, Math.round(S.n * .22)) }); else { put('lens'); S.lens = S.things.filter(t => t.k === 'lens'); }
}
// склейка: 2-4 соседних целых куба нового и прошлого ряда получают общую прочность
function glue(S, made) {
  const ok = b => b && !b.dead && b.k === 'cube' && !b.g && !b.boss && !b.belt && b.hp >= b.max, seed = made.filter(ok); if (!seed.length) return; const a = one(S, seed), g = [a], n = 2 + Math.floor(rnd(S) * 3);
  while (g.length < n) { const l = []; for (const b of g) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = S.blocks.find(q => q.c === b.c + x && q.r === b.r + y); if (ok(o) && !g.includes(o) && o.r <= 2) l.push(o); } if (!l.length) break; g.push(one(S, l)); } if (g.length < 2) return; join(S, g, .78); news(S, 'm_glue', MODS.glue.n, MODS.glue.d, a.x, a.y);
}
function join(S, l, f = 1) { let s = 0; for (const b of l) s += b.max; s = Math.max(1, Math.round(s * f)); const top = l.reduce((a, b) => b.r < a.r || b.r === a.r && b.c < a.c ? b : a); for (const b of l) { b.g = top.id; b.hp = b.max = s; b.hue = top.hue; b.mates = l; } }
function reserve(S, B, res) { const n = B.k === 'twins' ? [S.evC, S.evC + 1, S.evC + 3, S.evC + 4] : Array.from({ length: B.s }, (_, i) => S.evC + i); for (const c of n) if (c < COLS) res.add(c); }
function summon(S, B, H0) {
  const o = { w: B.s, h: B.s, boss: 1, hue: -1, side: B.k === 'mirror' ? 0 : -1, lay: B.k === 'doll' ? 2 : 0 }, hp = H0 * NUM.boss * B.hp * (1 + S.row / 250), b = mk(S, B.k, S.evC, 1, hp, o); let c = null;
  if (B.k === 'twins') { c = mk(S, B.k, S.evC + 3, 1, hp, { ...o, act: 1 }); c.pair = b.id; b.pair = c.id; } ev(S, 'bossin', { k: B.k, n: B.n, d: B.d, x: b.x, y: b.y, w: B.s, id: b.id });
}
function shift(S) {
  // конвейер: ряд уезжает вбок по кругу, если в нём никто не стоит поперёк
  for (let r = 1; r < LAST; r++) { const l = S.blocks.filter(b => !b.dead && r >= b.r && r < b.r + b.h), p = S.picks.filter(q => q.r === r), d = (l.find(b => b.belt) || p.find(q => q.belt) || {}).belt; if (!d || l.some(b => !b.belt)) continue; for (const b of l.concat(p)) { const n = (b.c + d + COLS) % COLS; b.sl = (b.c - n) * CELL; b.wrap = Math.abs(n - b.c) > 1 ? 1 : 0; b.c = n; } }
  for (const b of S.blocks) { b.r++; place(b); } for (const p of S.picks) { p.r++; spot(p); } for (const p of S.things) { p.r++; spot(p); } S.picks = S.picks.filter(p => p.r < LAST); S.things = S.things.filter(p => p.r < LAST - 1); for (const t of S.things) if (t.pair && !S.things.some(o => o.id === t.pair)) t.pair = 0; S.things = S.things.filter(t => !(t.k === 'portal' && !t.pair && S.pend?.id !== t.id));
}
const blowWind = S => { S.wind = S.mods.includes('wind') ? (rnd(S) < .5 ? -1 : 1) * (.6 + .4 * rnd(S)) : 0; if (S.wind) { news(S, 'm_wind', MODS.wind.n, MODS.wind.d); ev(S, 'wind', { k: S.wind }); } };

/* ---------- этапы ---------- */
// знаки рисунка: . пусто, 1-9 куб (доля прочности), a b c d клин, B бомба, R ряд, C столбец, l L крышка снизу/сверху, g кристалл, h призрак, k K ключ/замок, m матрёшка, # железо, v ваза, i лампа, * искра в клетке,
// + искра в очередь, r u x лазеры, f веер, s раздвоение, $ монета, o O пары порталов, w вертушка, q линза, e паутина, X клетка босса (угол)
export function stageIn(S, L, o) { S.n = L.n + (o.help === 'n' ? 15 : 0) + NUM.ammo * (S.perm.ammo || 0); S.left = L.vol || 0; S.goal = L.goal || 'all'; S.mods = (L.mods || []).slice(); for (const k of ['heat', 'chord', 'swing', 'last']) S.open[k] = 1; S.night = L.night ? 999 : 0; S.tideT = S.tide = L.tide || 0; S.help = o.help || ''; S.up = { ...(L.up || {}), ...S.up }; S.queueRows = L.rows.slice(); if (L.eat) { const k = S.goal === 'feed' ? 'mouth' : 'hole'; S.eater = { id: -7, k, c: 3, x: W / 2, y: k === 'mouth' ? 30 : 27, n: 0 }; } const vis = Math.min(L.vis || 7, L.rows.length); if (o.help === 'low') S.queueRows.pop(); S.row = 0; for (let i = 0; i < vis && S.queueRows.length; i++) { stageRow(S, S.queueRows.pop(), vis - i); } link(S); S.total = S.blocks.filter(b => counts(b)).length + S.queueRows.join('').replace(/[^1-9a-dBRClLghkKm*XGNFVS]/g, '').length; }
function spawnStage(S) { S.row++; if (S.queueRows.length) { stageRow(S, S.queueRows.pop(), 1); link(S); } }
const TOK = { B: 'bomb', R: 'row', C: 'col', g: 'grow', h: 'ghost', k: 'key', K: 'lock', m: 'doll', '#': 'iron', v: 'vase', i: 'lamp', '*': 'spark', G: 'gold', N: 'cage', F: 'fire', T: 'cargo', V: 'volt', S: 'star' }, TPK = { '+': 'plus', r: 'row', u: 'col', x: 'cross', f: 'fan', s: 'split', $: 'coin' };
// ряд — строка: 7 знаков, дальше через пробел цвета (0-9) и склейки (буквы) по клеткам
function stageRow(S, str, r) {
  const [a, hu = '', gl = ''] = str.split(' '), L = S.stage; for (let c = 0; c < COLS; c++) { const q = a[c] || '.'; if (q === '.') continue; if (TPK[q]) { addPick(S, TPK[q], c, r); continue; } if (q === 'o' || q === 'O') { const e = S.things.find(t => t.k === 'portal' && !t.pair && t.a === (q === 'o' ? 0 : 1)), t = addThing(S, 'portal', c, r, { a: q === 'o' ? 0 : 1 }); if (e) { e.pair = t.id; t.pair = e.id; } continue; }
    if (q === 'w') { addThing(S, 'spin', c, r, { a: ((c * 5 + r * 3) % 8) * Math.PI / 8 }); continue; } if (q === 'q') { addThing(S, 'lens', c, r); continue; } if (q === 'e') { addThing(S, 'web', c, r, { max: Math.max(3, Math.round(S.n * .22)) }); continue; }
    if (q === 'X') { const B = BOSSES.find(x => x.k === L.boss), b = mk(S, B.k, c, r, L.hp * (L.bossHp || 12), { w: L.bossW || B.s, h: L.bossW || B.s, boss: 1, hue: -1, side: B.k === 'mirror' ? 0 : -1, lay: B.k === 'doll' ? 2 : 0 }); if (B.k === 'twins') { const e = mk(S, B.k, c + 3, r, b.hp, { w: B.s, h: B.s, boss: 1, hue: -1, act: 1 }); e.pair = b.id; b.pair = e.id; } continue; }
    const o = { hue: +(hu[c] ?? 0) || 0 }; let k = 'cube', m = 1; if (q >= '1' && q <= '9') m = +q / 4; else if ('abcd'.includes(q)) { k = 'tri'; o.o = 'abcd'.indexOf(q); m = .8; } else if (q === 'l' || q === 'L') { k = 'lid'; o.side = q === 'l' ? 0 : 2; } else { k = TOK[q] || 'cube'; m = BLOCKS[k].hp; } if (k === 'doll') o.lay = 1; if (k === 'gold' || k === 'cargo') o.hue = 3; else if (k === 'fire') o.hue = 5; else if (k === 'volt') o.hue = 8; else if (k === 'star') o.hue = 7;
    const b = mk(S, k, c, r, k === 'vase' ? L.vase || 6 : k === 'iron' || k === 'lamp' || k === 'cargo' ? 1 : L.hp * m, o); if (gl[c] && gl[c] !== '.') b.gt = gl[c]; }
}
function link(S) { const t = {}; for (const b of S.blocks) if (b.gt) (t[b.gt] ||= []).push(b); for (const k in t) { const n = t[k].filter(b => !b.g); if (n.length === t[k].length && n.length > 1) { const w = t[k].reduce((s, b) => s + b.gt.length, 0); if (w) { join(S, t[k], .85); for (const b of t[k]) b.gt = ''; } } } const K = S.blocks.filter(b => b.k === 'key' && !b.pair), O = S.blocks.filter(b => b.k === 'lock' && !b.pair); for (let i = 0; i < Math.min(K.length, O.length); i++) { K[i].pair = O[i].id; O[i].pair = K[i].id; O[i].act = 1; } for (const b of O.slice(K.length)) { b.k = 'cube'; b.act = 0; } }
const counts = b => b.k !== 'iron' && b.k !== 'vase' && b.k !== 'lamp' && b.k !== 'cargo';
// цели, где важны только свои блоки: вид блока и его знаки в ещё не выехавших рядах
const AIMS = { gold: [['gold'], 'G'], birds: [['cage'], 'N'], bombs: [['bomb'], 'B'], fire: [['fire'], 'F'], keys: [['key', 'lock'], 'kK'], cargo: [['cargo'], 'T'], volt: [['volt'], 'V'], stars: [['star'], 'S'] };
export const isAim = (S, b) => { const a = AIMS[S.goal]; return !!a && a[0].includes(b.k); };
export function goalLeft(S) { const g = S.goal; if (g === 'hold') return Math.max(0, (S.stage.hold || 8) - S.vol); if (g === 'hole' || g === 'feed') return Math.max(0, (S.stage.eat || 20) - S.got); const n = S.blocks.filter(b => !b.dead), A = AIMS[g]; if (A) { let m = 0; for (const b of n) if (A[0].includes(b.k) && !(b.g && b.g !== b.id)) m++; for (const r of S.queueRows) for (const c of r.split(' ')[0]) if (A[1].includes(c)) m++; return m; } if (g === 'lamps') return n.filter(b => b.k === 'lamp' && !b.act).length; if (g === 'spark') return n.filter(b => b.k === 'spark').length + S.queueRows.join('').split('*').length - 1; if (g === 'boss') return n.filter(b => b.boss).length + (S.queueRows.join('').includes('X') ? 1 : 0); return n.filter(counts).length + S.queueRows.join('').replace(/[^1-9a-dBRClLghkKm*XGNFVS]/g, '').length; }

/* ---------- залп ---------- */
export const aimAt = (S, x, y) => { const dx = x - S.x, dy = FY - y; if (dy < 6) return null; return clamp(Math.atan2(dy, dx), MINA, Math.PI - MINA); };   // угол от горизонтали, null = палец под линией, отмена
const used = S => S.deal?.k === 'half' ? Math.ceil(S.n / 2) : S.n;
export function fire(S, ang) {
  if (S.phase !== 'aim' || S.choice || S.over || ang == null) return false; S.prev = snapshot(S); S.armed = ''; S.ang = clamp(ang, MINA, Math.PI - MINA); S.phase = 'fly'; S.queue = used(S); S.qn = S.queue; S.extra = Math.round(S.queue * .12 * has(S, 'echo')); S.sent = 0; S.qT = 0; S.vt = 0; S.spd = 1; S.nx = null; S.kills = S.hits = S.plus = S.landed = 0; S.bounce = 8 * has(S, 'floor'); S.dbl = 1; S.home = 0; S.vol++; S.st.vol++; S.crownId = 0; S.wasDanger = maxRow(S) >= LAST - 1 ? 1 : 0;
  S.swung = 0; S.swings = open(S, 'swing') ? 1 + has(S, 'gust') : 0; S.afterSwing = 0; S.chord.n = 0; S.chord.hue = -1; S.last = 0; S.lastKill = 0; S.plasma = 0; if (S.stage) S.left--; for (const b of S.blocks) { b.ice = 0; b.hitV = 0; b.hp0 = b.hp; if (b.k === 'lamp') b.act = 0; } for (const p of S.picks) p.n = 0; if (has(S, 'crown')) { let m = 0; for (const b of S.blocks) if (b.hp > m && !solid(b)) { m = b.hp; S.crownId = b.id; } }
  regrid(S); ev(S, 'volley', { x: S.x, y: FY, ang: S.ang, n: S.queue + S.extra }); return true;
}
const kindOf = (S, i, tmp) => { if (S.rule.all) return S.rule.all; if (tmp) return 'plain'; const n = S.qn; if (i < 2 * has(S, 'drill')) return 'drill'; if (has(S, 'last') && i >= n - has(S, 'last') - 1) return 'boom'; if (i < 5 * has(S, 'hot')) return 'fire'; const h = has(S, 'heavy'), s = has(S, 'storm'), c = has(S, 'ice'); if (h && i % [10, 7, 5][h - 1] === 4) return 'heavy'; if (s && i % [8, 6, 4][s - 1] === 2) return 'storm'; if (c && i % [8, 5][c - 1] === 3) return 'ice'; return 'plain'; };
const cold = S => !open(S, 'heat') || S.deal?.k === 'cold', heatUp = (S, q, n = 1) => { if (!cold(S)) q.heat = Math.min(3, q.heat + n); };
const newBall = (S, k, x, y, a, tmp) => ({ id: S.nid++, k, x, y, dx: Math.cos(a), dy: -Math.sin(a), heat: cold(S) ? 0 : S.rule.hotday ? 3 : has(S, 'warm'), gold: 0, tmp: tmp ? 1 : 0, top: 0, wedge: 0, hz: 0, last: S.vt, thru: 0, mask: 0, back: 0, sp: 0, n: 0, idle: 0, px: x, py: y, sat: 0, slow: 0, turn: 0, mir: 0, hot: 1, life: 0, dead: 0, probe: null });
function ball(S, k, x, y, a, tmp) { const q = newBall(S, k, x, y, a, tmp); S.balls.push(q); return q; }
export function recall(S) { if (S.phase !== 'fly' || S.home) return false; S.home = 1; const left = S.queue; S.queue = 0; S.extra = 0; S.landed += left; S.well = null; if (S.nx == null) S.nx = S.x; for (const q of S.balls) q.back = 1; ev(S, 'recall', { x: S.nx, y: FY, n: S.balls.length + left }); return true; }
// взмах: раз за залп все искры разом сворачивают в сторону пальца
export function swing(S, dx, dy) {
  if (S.phase !== 'fly' || S.home || S.swung >= S.swings || !S.balls.length) return false; const L = Math.hypot(dx, dy); if (L < 1e-6) return false; dx /= L; dy /= L; const m = Math.sin(MINA); if (Math.abs(dy) < m) { dy = (dy > 0 ? 1 : -1) * m; dx = Math.sign(dx || 1) * Math.sqrt(1 - m * m); }
  S.swung++; S.st.swing++; S.freeze = .25; S.afterSwing = S.kills; let n = 0; for (const q of S.balls) if (!q.back) { q.dx = dx; q.dy = dy; q.hz = 0; q.last = S.vt; q.turn = 0; heatUp(S, q, has(S, 'blow')); n++; } ev(S, 'swing', { dx, dy, n, left: S.swings - S.swung }); return true;
}

function land(S, q) {
  if (!q.tmp) { S.landed++; if (S.nx == null) { S.nx = clamp(q.x, R + 2, W - R - 2); ev(S, 'first', { x: S.nx, y: FY }); } S.rolls.push({ x: q.x, x0: q.x, t: 0, k: q.k }); } ev(S, 'land', { x: q.x, y: FY, k: q.k, tmp: q.tmp, n: S.landed });
}
// искривление пути: сквозняк, линза, колодец; d — пройденный путь
function bend(S, q, d) {
  if (S.wind) q.dx += S.wind * d * .00055; const turn = (x, y, k) => { const c = q.dx * y - q.dy * x, a = clamp(Math.atan2(c, q.dx * x + q.dy * y), -k, k), s = Math.sin(a), o = Math.cos(a), dx = q.dx * o - q.dy * s; q.dy = q.dx * s + q.dy * o; q.dx = dx; };
  for (const t of S.lens) { const x = t.x - q.x, y = t.y - q.y, l = Math.hypot(x, y); if (l < 118 && l > 9 && q.turn < 5) { const k = (1 - l / 118) * d * .026; q.turn += k; turn(x / l, y / l, k); } }
  if (S.well && !q.probe) { const x = S.well.x - q.x, y = S.well.y - q.y, l = Math.hypot(x, y); if (l < S.well.r && l > 1) { const s = x * q.dy - y * q.dx > 0 ? -1 : 1, i = clamp((l - 46) / 60, -.7, 1.4), tx = -y / l * s + x / l * i, ty = x / l * s + y / l * i, m = Math.hypot(tx, ty); q.last = S.vt; turn(tx / m, ty / m, d * .035); } } const L = Math.hypot(q.dx, q.dy); q.dx /= L; q.dy /= L;
}
// одно движение искры на расстояние d: точные удары по порядку, без проскоков. false — упала
const PASS = [];
function move(S, q, d) {
  for (let g = 0; g < 28 && d > 1e-6; g++) {
    const dx = q.dx * d, dy = q.dy * d; let t = 1, w = 0, b = null, nx = 0, ny = 0;
    if (dx < 0) { const k = (R - q.x) / dx; if (k < t) { t = k < 0 ? 0 : k; w = 1; nx = 1; ny = 0; } } else if (dx > 0) { const k = (W - R - q.x) / dx; if (k < t) { t = k < 0 ? 0 : k; w = 1; nx = -1; ny = 0; } }
    if (dy < 0) { const k = (R - q.y) / dy; if (k < t) { t = k < 0 ? 0 : k; w = 2; nx = 0; ny = 1; } } else if (dy > 0) { const k = (FY - q.y) / dy; if (k < t) { t = k < 0 ? 0 : k; w = 3; nx = 0; ny = -1; } }
    const ex = q.x + dx * t, ey = q.y + dy * t, c0 = Math.max(0, Math.floor((Math.min(q.x, ex) - R) / CELL)), c1 = Math.min(COLS - 1, Math.floor((Math.max(q.x, ex) + R) / CELL)), r0 = Math.max(0, Math.floor((Math.min(q.y, ey) - R) / CELL)), r1 = Math.min(ROWS - 1, Math.floor((Math.max(q.y, ey) + R) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const o = S.grid[r * COLS + c]; if (!o || o === b || o.dead || o.k === 'ghost' && o.act || q.thru === o.id) continue; if (sweep(o, q.x, q.y, dx, dy, R) && (H.t < t || H.t === t && w)) { t = H.t; b = o; w = 0; nx = H.nx; ny = H.ny; } }
    if (S.items.length) { const f = passes(S, q, dx * t, dy * t); if (f >= 0) { d *= 1 - t * f; if (q.stop) return true; continue; } }
    q.x += dx * t; q.y += dy * t; d *= 1 - t; if (q.thru && !inside(S, q)) q.thru = 0; if (!w && !b) { if (q.probe) mark(q); return true; }
    if (w === 3) { if (q.probe) { mark(q); return false; } if (q.gold && has(S, 'star') > (q.gb || 0)) { q.gb = (q.gb || 0) + 1; bounce(S, q); continue; } if (!q.tmp && S.mirror && !q.mir) { q.mir = 1; heatUp(S, q, S.mirror - 1); bounce(S, q); continue; } if (S.bounce > 0 && !q.tmp) { S.bounce--; bounce(S, q); continue; } return false; }
    if (b) { if (q.probe ? probeHit(S, q, b, nx, ny) : strike(S, q, b, nx, ny)) continue; if (q.stop) return true; }
    const k = 2 * (q.dx * nx + q.dy * ny); if (k < 0) { q.dx -= k * nx; q.dy -= k * ny; } q.x += nx * 1e-3; q.y += ny * 1e-3;
    if (w) { heatUp(S, q); if (q.probe) { mark(q); q.nb++; } else ev(S, 'wall', { x: q.x, y: q.y, nx, ny, heat: q.heat }); if (w === 1) { q.hz++; if (!q.probe) { if (has(S, 'wall')) shock(S, q); if (has(S, 'seek')) seek(S, q); } } else { q.hz = 0; if (has(S, 'ceil')) q.top = 1; } } else if (Math.abs(nx) > .9 && (solid(b) || b.side >= 0 && blocked(b, nx, ny))) q.hz++; else q.hz = 0; tilt(S, q);
  }
  return true;
}
function bounce(S, q) { q.dy = -Math.abs(q.dy); q.top = 0; q.hz = 0; q.last = S.vt; ev(S, 'floor', { x: q.x, y: FY, heat: q.heat }); }
const inside = (S, q) => { const o = byId(S, q.thru); return !!o && !o.dead && Math.abs(q.x - o.x) < o.hx + R && Math.abs(q.y - o.y) < o.hy + R; };
// вечная горизонталь и пустое метание: наклоняем понемногу
function tilt(S, q) {
  const m = Math.min(.45, .05 + .035 * Math.max(0, q.hz - 2)); if (Math.abs(q.dy) < m) { q.dy = (q.dy < 0 && q.hz < 8 ? -1 : 1) * m; q.dx = Math.sign(q.dx || 1) * Math.sqrt(1 - q.dy * q.dy); }
  if (!q.probe && S.vt - q.last > 3.2) { const a = Math.atan2(q.dy, q.dx) + (rnd(S) - .5) * .5; q.dx = Math.cos(a); q.dy = Math.sin(a); q.last = S.vt - 2; if (++q.idle > 5) { q.back = 1; if (S.nx == null) S.nx = S.x; S.st.stuck++; } } const L = Math.hypot(q.dx, q.dy); q.dx /= L; q.dy /= L;
}
function seek(S, q) { let m = 190 * 190, t = null; for (const b of S.blocks) { if (b.dead || solid(b) || b.k === 'vase') continue; const x = b.x - q.x, y = b.y - q.y, d = x * x + y * y; if (d < m && x * q.dx > 0) { m = d; t = b; } } if (!t) return; const a = Math.atan2(q.dy, q.dx), g = Math.atan2(t.y - q.y, t.x - q.x); let k = (g - a) % (2 * Math.PI); if (k > Math.PI) k -= 2 * Math.PI; if (k < -Math.PI) k += 2 * Math.PI; const n = a + clamp(k, -.32, .32); q.dx = Math.cos(n); q.dy = Math.sin(n); }
function shock(S, q) { let m = 120 * 120, t = null; for (const b of S.blocks) { if (b.dead || solid(b) || b.k === 'vase') continue; const x = b.x - q.x, y = b.y - q.y, d = x * x + y * y; if (d < m) { m = d; t = b; } } if (t) { ev(S, 'bolt', { x: q.x, y: q.y, x2: t.x, y2: t.y }); hurt(S, t, S.dmg * has(S, 'wall'), 'bolt'); } }

/* кольца и предметы поля: срабатывают от пролёта, раз на вход. Возвращает долю пути, если искру увело (портал, вертушка, веер), иначе -1 */
function passes(S, q, dx, dy) {
  const L2 = dx * dx + dy * dy, x0 = Math.min(q.x, q.x + dx) - 34, x1 = Math.max(q.x, q.x + dx) + 34, y0 = Math.min(q.y, q.y + dy) - 34, y1 = Math.max(q.y, q.y + dy) + 34; let bt = 2, bi = null, n = 0;
  for (const p of S.items) {
    if (p.used === 2) continue; if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) { q.mask &= ~p.bit; continue; } const t = L2 ? clamp(((p.x - q.x) * dx + (p.y - q.y) * dy) / L2) : 0, x = q.x + dx * t - p.x, y = q.y + dy * t - p.y, d2 = x * x + y * y, div = p.k === 'portal' || p.k === 'spin' || p.k === 'fan', rad = p.used === undefined ? RAD[p.k] : 19 + R;
    if (d2 > rad * rad) { if ((q.x + dx - p.x) ** 2 + (q.y + dy - p.y) ** 2 > (rad + 6) ** 2) q.mask &= ~p.bit; continue; } if (q.mask & p.bit) continue; if (div) { if (p.k === 'portal' && !p.pair) continue; if (t < 1 && t < bt) { bt = t; bi = p; } } else { PASS[n++] = p; PASS[n++] = t; }
  }
  for (let i = 0; i < n; i += 2) if (PASS[i + 1] <= bt) { q.mask |= PASS[i].bit; touch(S, q, PASS[i]); } if (!bi) return -1; q.x += dx * bt; q.y += dy * bt; q.mask |= bi.bit;
  if (bi.k === 'portal') { const o = S.things.find(t => t.id === bi.pair); if (q.probe) mark(q); const x = q.x, y = q.y; q.x = clamp(o.x + (q.x - bi.x) * .5, R, W - R); q.y = o.y + (q.y - bi.y) * .5; q.mask |= o.bit; if (q.probe) { q.lx = q.x; q.ly = q.y; } else ev(S, 'portal', { x, y, x2: q.x, y2: q.y, a: bi.a, id: bi.id, id2: o.id }); }
  else if (bi.k === 'spin') { const nx = Math.cos(bi.a), ny = Math.sin(bi.a), k = 2 * (q.dx * nx + q.dy * ny); if (q.probe) mark(q); q.dx -= k * nx; q.dy -= k * ny; tilt(S, q); if (!q.probe) { bi.a += (k * (nx * q.dy - ny * q.dx) > 0 ? 1 : -1) * Math.PI / 9; bi.n++; q.last = Math.max(q.last, S.vt - 2); ev(S, 'spin', { x: bi.x, y: bi.y, id: bi.id, a: bi.a }); } else q.nb++; }
  else { bi.used = q.probe ? bi.used : 1; if (q.probe) { mark(q); q.stop = 1; } else { const a = Math.PI * (.12 + .76 * rnd(S)); q.dx = Math.cos(a); q.dy = -Math.sin(a); q.last = S.vt; ev(S, 'pick', { x: bi.x, y: bi.y, k: 'fan', id: bi.id, n: ++bi.n }); } } return bt;
}
function touch(S, q, p) {
  if (q.probe) { if (p.k === 'web') q.heat = 0; if (p.used !== undefined) q.got.push(p); return; } p.n++; if (p.k === 'hole' || p.k === 'mouth') { if (q.eat) return; q.eat = 1; S.got++; S.chk = 1; S.score += 25; ev(S, 'eat', { x: q.x, y: q.y, k: p.k, n: S.got, m: S.stage.eat || 20 }); return; } const L = 1 + 2 * has(S, 'lamp');
  if (p.k === 'web') { q.heat = 0; q.slow = .3; ev(S, 'web', { x: p.x, y: p.y, id: p.id, n: p.n, max: p.max }); if (p.n >= p.max) { S.things = S.things.filter(t => t !== p); S.items = S.items.filter(t => t !== p); ev(S, 'webcut', { x: p.x, y: p.y, id: p.id }); } return; }
  if (p.k === 'prism') { if (q.pr || p.n > p.max || S.balls.length > LIVE - 2) return; q.pr = 1; const a = Math.atan2(-q.dy, q.dx); for (const s of [-.35, .35]) { const e = ball(S, q.k, q.x, q.y, a + s, 1); e.heat = q.heat; e.pr = 1; e.mask = q.mask; e.sat = q.sat; } ev(S, 'prism', { x: p.x, y: p.y, id: p.id, n: p.n, max: p.max }); return; }
  if (p.k === 'plus') { p.used = 2; const n = 1 + has(S, 'catchy'); S.plus += n; S.st.plus++; ev(S, 'plus', { x: p.x, y: p.y, n, id: p.id }); return; } if (p.k === 'coin') { p.used = 2; coin(S, p.x, p.y, 2 + S.row * .04); } else if (p.k === 'dbl') { p.used = 2; S.dbl = 2; } else { p.used = 1;
    if (p.k === 'split') { if (!q.tmp && S.balls.length < LIVE) { const s = ball(S, q.k, q.x, q.y, 0, 1); s.dx = -q.dx; s.dy = q.dy; s.mask = q.mask; s.top = q.top; s.heat = q.heat; s.sat = q.sat; } } else laser(S, p.x, p.y, p.k, S.dmg * L * HEAT[q.heat] * (KINDS[q.k]?.d > 1 ? 1.5 : 1), 'ring'); }
  ev(S, 'pick', { x: p.x, y: p.y, k: p.k, id: p.id, n: p.n });
}

/* ---------- удары ---------- */
const blocked = (b, nx, ny) => { const s = b.side; return s === 0 ? ny > .6 : s === 1 ? nx < -.6 : s === 2 ? ny < -.6 : nx > .6; };   // крышка: 0 снизу, 1 слева, 2 сверху, 3 справа
// удар искры; true — летит дальше без отскока
function strike(S, q, b, nx, ny) {
  const pierce = q.k === 'heavy' || q.k === 'drill'; q.n++; S.hits++; S.st.hit++; if (b.k === 'lamp') { if (!b.act) { b.act = 1; q.last = S.vt; ev(S, 'lamp', { x: b.x, y: b.y, id: b.id }); } return false; }
  if (solid(b) || b.side >= 0 && blocked(b, nx, ny)) { if (S.vt - (b.clT ?? -9) > .05) { b.clT = S.vt; ev(S, 'clang', { x: q.x, y: q.y, nx, ny, id: b.id, k: b.k }); } return false; }
  const heat = q.heat; let d = S.dmg * S.boostV * HEAT[heat] * (KINDS[q.k]?.d || 1) * (q.gold ? 5 + 2.5 * has(S, 'star') : 1) * (q.top ? 1 + has(S, 'ceil') : 1) * (q.wedge ? 1 + has(S, 'wedge') : 1) * q.hot; q.wedge = b.k === 'tri' && has(S, 'wedge') ? 1 : 0; q.last = S.vt; q.idle = 0; const kp = has(S, 'keep'); if (heat && !S.rule.hotday && !(kp && S.hits % (kp > 1 ? 2 : 3) === 0)) q.heat--;
  if (!b.hitV && has(S, 'first') && b.hp >= b.max - 1e-6) d += b.max * .15 * has(S, 'first') * (b.boss || b.g ? .3 : 1); b.hitV++; const L = has(S, 'lucky'); if (L && S.hits % [34, 25, 18][L - 1] === 0) { d *= 9; ev(S, 'lucky', { x: b.x, y: b.y }); }
  if (b.k === 'juggler' && b.hitV % 6 === 0 && !q.tmp && !pierce) { q.dx = (rnd(S) - .5) * .5; q.dy = 1; ev(S, 'throw', { x: q.x, y: q.y, id: b.id }); hurt(S, b, d, 'ball', q, nx, ny, heat); q.x += nx * 1e-3; let y = Math.max(q.y, b.y + b.hy + R + .01); for (let i = 0, o; i < ROWS && (o = S.blocks.find(z => !z.dead && !(z.k === 'ghost' && z.act) && Math.abs(z.x - q.x) < z.hx + R && Math.abs(z.y - y) < z.hy + R)); i++) y = o.y + o.hy + R + .01; q.y = Math.min(FY - 1, y); const l = Math.hypot(q.dx, q.dy); q.dx /= l; q.dy /= l; return true; }
  if (q.k === 'ice' && !b.ice) { b.ice = 1; ev(S, 'freeze', { x: b.x, y: b.y, id: b.id }); } hurt(S, b, d, 'ball', q, nx, ny, heat); if (q.k === 'storm') chain(S, b, d); if (q.k === 'boom' && S.vt - (q.bt ?? -9) > .09) { q.bt = S.vt; blast(S, q.x, q.y, CELL * 1.45, S.dmg * Math.max(3, S.n * .12), 'ball'); }
  if (pierce) { q.thru = b.dead ? 0 : b.id; return true; } return false;
}
function chain(S, b, d) { let a = 0; const l = S.blocks.filter(o => !o.dead && o !== b && o.k !== 'vase' && !solid(o) && Math.hypot(o.x - b.x, o.y - b.y) < 175).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y)); for (const o of l) { if (a++ >= 2) break; ev(S, 'bolt', { x: b.x, y: b.y, x2: o.x, y2: o.y }); hurt(S, o, d, 'bolt'); } }
// грозовой блок рядом с Грозовиком закрывает его
const shielded = (S, b) => S.blocks.some(o => !o.dead && o.k === 'volt' && o.c >= b.c - 1 && o.c <= b.c + b.w && o.r >= b.r - 1 && o.r <= b.r + b.h) ? 1 : 0;
// созвездие: половина удара по одной звезде достаётся остальным звёздам и Лунатику
function echoStar(S, b, d) { let n = 0; const boss = b.k === 'moon'; for (const o of S.blocks) { if (o === b || o.dead || (boss || o.k !== 'star') && (boss || o.k !== 'moon')) continue; n++; o.hitT = S.t; o.hp -= d * .5; if (o.hp <= 1e-6) kill(S, o, 'star'); else if (o.boss && S.stage) rage(S, o); } if (n && S.vt - (S.linkT ?? -9) > .09) { S.linkT = S.vt; ev(S, 'link', { id: b.id, x: b.x, y: b.y }); } }
// молния из разбитого грозового блока бьёт трёх ближайших; Грозовика рядом — первым и сильнее
function zap(S, b) { const l = S.blocks.filter(o => !o.dead && o !== b && o.k !== 'vase' && !solid(o)).map(o => [Math.hypot(o.x - b.x, o.y - b.y) - (o.k === 'cloud' ? 90 : 0), o]).filter(x => x[0] < 210).sort((p, q) => p[0] - q[0]).slice(0, 3); for (const [, o] of l) { if (o.dead) continue; ev(S, 'bolt', { x: b.x, y: b.y, x2: o.x, y2: o.y }); hurt(S, o, o.k === 'cloud' ? Math.max(b.max * 1.2, o.max * .07) : b.max * 1.2 + 1, 'zap'); } }
const volt = (S, o, x0, y0) => { o.k = 'volt'; o.hue = 8; ev(S, 'charged', { x: o.x, y: o.y, id: o.id, x0, y0 }); };
export function hurt(S, b, d, src, q, nx = 0, ny = 0, heat = 0) {
  if (b.dead || solid(b)) return; if (src !== 'chord') { if (b.ice) d *= 1.6; if (b.id === S.crownId) d *= 2; if (has(S, 'line') && b.r + b.h - 1 >= LAST - 3) d *= 1 + has(S, 'line'); if (has(S, 'rage')) d *= 1 + Math.min(1.5, .05 * has(S, 'rage') * S.kills); if (b.k === 'heart' && b.act) d *= .5; if (b.k === 'twins' && b.act) d *= .15; if (b.k === 'cloud' && src === 'ball') { b.act = shielded(S, b); if (b.act) d *= .4; } if (b.k === 'grow') b.act = 0; }
  if ((b.k === 'star' || b.k === 'moon') && src !== 'star') echoStar(S, b, d); b.hp -= d; b.hitT = S.t; if (b.mates) for (const m of b.mates) { m.hp = b.hp; m.hitT = S.t; }
  ev(S, 'hit', { x: q ? q.x - nx * R : b.x, y: q ? q.y - ny * R : b.y, nx, ny, id: b.id, k: b.k, hue: b.hue, dmg: d, heat, hp: Math.max(0, b.hp), max: b.max, src, ball: q ? q.k : '', gold: q ? q.gold : 0, p: clamp(d / Math.max(4, b.max * .25), .08, 1), n: S.hits }); if (b.boss && S.stage && b.hp > 0) rage(S, b); if (b.hp <= 1e-6) kill(S, b, src, q, heat);
}
/* гибель копится в очередь, чтобы цепные взрывы не вкладывались друг в друга */
export function kill(S, b, src, q, heat = 0) { if (b.dead) return; for (const m of b.mates || [b]) if (!m.dead) { m.dead = 1; m.hp = 0; S.kq.push([m, src, q, heat]); } if (S.kbusy) return; S.kbusy = 1; for (let i = 0; i < S.kq.length; i++) dead(S, ...S.kq[i]); S.kq.length = 0; S.kbusy = 0; }
function dead(S, b, src, q, heat) {
  S.kills++; S.st.kill++; S.chk = 1; if (b.k === 'vase') { S.broke = 1; } const pts = Math.min(500, 10 * S.kills) * S.dbl * (b.boss ? 10 : 1) * (S.night > 0 ? 2 : 1); S.score += pts; for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) { const g = (b.r + j) * COLS + b.c + i; if (S.grid[g] === b) S.grid[g] = null; }
  light(S, NUM.light * (b.boss ? 8 : 1)); if (heat === 3) { S.plasma++; S.st.plasma++; } ev(S, 'die', { x: b.x, y: b.y, id: b.id, k: b.k, hue: b.hue, score: pts, n: S.kills, w: b.w, h: b.h, o: b.o, max: b.max, src, heat, g: b.g, dx: q ? q.dx : 0, dy: q ? q.dy : 0, p: clamp(S.kills / 20, .15, 1) }); const f = FEATS.find(x => x[0] === S.kills); if (f) { S.score += f[2]; ev(S, 'feat', { n: f[0], name: f[1], pts: f[2], x: b.x, y: b.y }); }
  if (q && q.gold && src === 'ball') { S.lastKill++; S.st.last++; S.score += 200; coin(S, b.x, b.y, 2 + S.row * .05); ev(S, 'lastkill', { x: b.x, y: b.y, n: S.lastKill, pts: 200 }); } if (open(S, 'chord') && src !== 'chord' && src !== 'rescue' && b.hue >= 0 && counts(b)) note(S, b);
  if (has(S, 'gold') && S.st.kill % 8 === 0) coin(S, b.x, b.y, 1); const c = has(S, 'shards'), n0 = S.balls.length; if (c && src === 'ball' && S.balls.length < LIVE) for (let i = 0; i <= c; i++) ball(S, 'plain', b.x, b.y, rnd(S) * Math.PI * 2, 1).life = 5;
  if (b.k === 'volt') zap(S, b); else if (b.k === 'bomb') blast(S, b.x, b.y, CELL * (has(S, 'sapper') ? 2.6 : 1.55), b.max * 1.3 + 1, 'bomb'); else if (b.k === 'row' || b.k === 'col') laser(S, b.x, b.y, b.k, b.max * .9 + 1, 'block'); else if (b.k === 'key') { const p = byId(S, b.pair); if (p && !p.dead) { p.act = 0; ev(S, 'unlock', { x: p.x, y: p.y, x2: b.x, y2: b.y, id: p.id }); } } else if (b.k === 'doll' && b.lay > 0 && src !== 'rescue') { const o = inner(S, b); for (let i = n0; i < S.balls.length; i++) S.balls[i].thru = o.id; }
  if (b.boss && !(b.k === 'doll' && b.lay > 0)) { const p = b.k === 'twins' && S.blocks.find(o => o.id === b.pair && !o.dead); if (!p) { const n = BOSSES.find(x => x.k === b.k)?.n || ''; S.st.boss++; S.gems += 2; S.plus += 5; coin(S, b.x, b.y, 15 + S.row * .2); if (S.kind === 'endless') S.want.push('boss'); ev(S, 'bossdead', { k: b.k, n, x: b.x, y: b.y, w: b.w }); } else p.act = 0; }
}
// аккорд: подряд три, пять, семь одного цвета
function note(S, b) {
  const C = S.chord; if (C.hue === b.hue) C.n++; else { C.hue = b.hue; C.n = 1; } const s = CHORD.find(x => x[0] === C.n); ev(S, 'note', { hue: C.hue, n: C.n, x: b.x, y: b.y }); if (!s) return; const f = s[1] >= 1 ? 1 : Math.min(.95, s[1] * (1 + .15 * has(S, 'tune')) + .15 * has(S, 'tune')); S.st.chord++; S.chords = (S.chords || 0) + 1; if (s[0] === 7) { S.st.cresc++; C.n = 0; } S.score += s[0] * 50;
  ev(S, 'chord', { hue: b.hue, n: s[0], f, x: b.x, y: b.y }); const done = new Set(); for (const o of S.blocks.slice()) if (!o.dead && o.hue === b.hue && !o.boss && counts(o) && !solid(o) && !(o.g && done.has(o.g))) { if (o.g) done.add(o.g); hurt(S, o, o.max * f + (f >= 1 ? 1 : 0), 'chord'); }
}
const light = (S, n) => { if (!S.slots.length) return; const was = S.light; S.light = Math.min(100, S.light + n * (1 + .3 * has(S, 'cell'))); for (const s of S.slots) { const c = costOf(s); if (was < c && S.light >= c) ev(S, 'ready', { k: s.k }); } };
function inner(S, b) { const s = b.boss ? Math.max(1, b.w - 1) : 1, o = mk(S, 'doll', clamp(b.c + (b.boss && b.w === 3 && b.c > 2 ? 1 : 0), 0, COLS - s), b.r, b.max * (b.boss ? .55 : .7), { w: s, h: s, lay: b.lay - 1, sz: b.boss ? 1 : .8, boss: b.boss, hitV: 1, hue: b.hue }); for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) S.grid[(o.r + j) * COLS + o.c + i] = o; ev(S, 'born', { x: o.x, y: o.y, id: o.id, k: 'doll', w: s }); return o; }
function blast(S, x, y, r, d, src) { ev(S, 'boom', { x, y, r, src, p: clamp(r / 150, .2, 1) }); for (const b of S.blocks.slice()) if (!b.dead) { const dx = Math.max(0, Math.abs(b.x - x) - b.hx), dy = Math.max(0, Math.abs(b.y - y) - b.hy); if (dx * dx + dy * dy < (r - CELL / 2) ** 2 + 1) hurt(S, b, d, 'boom'); } }
function laser(S, x, y, k, d, src) { ev(S, 'laser', { x, y, k, src, c: Math.floor(x / CELL), r: Math.floor(y / CELL) }); const done = new Set(); for (const b of S.blocks.slice()) if (!b.dead && !(b.g && done.has(b.g)) && (k !== 'col' && Math.abs(b.y - y) < b.hy || k !== 'row' && Math.abs(b.x - x) < b.hx)) { if (b.g) done.add(b.g); if (b.k === 'lamp') { if (!b.act) { b.act = 1; ev(S, 'lamp', { x: b.x, y: b.y, id: b.id }); } } else hurt(S, b, d, 'laser'); } }
function coin(S, x, y, n) { n = Math.max(1, Math.round(n * (has(S, 'gold') ? 2 : 1) * (1 + .1 * (S.perm.greed || 0)))); S.coins += n; ev(S, 'coin', { x, y, n }); }

/* ---------- умения ---------- */
export const costOf = s => ABILS[s.k].cost[(s.l || 1) - 1];
export const canUse = (S, k) => { const s = S.slots.find(x => x.k === k), A = ABILS[k]; if (!s || S.over || S.choice || S.light < costOf(s)) return false; if (A.when !== 'any' && A.when !== S.phase || A.when === 'any' && S.phase === 'step') return false; if (k === 'rewind') return !!S.prev; if (k === 'exhale') return !S.skip && !S.blocks.some(b => b.r < 1) && S.blocks.length > 0; if (k === 'xray') return !S.xray; if (k === 'mirror') return !S.mirror && !S.home; if (A.when === 'fly') return !S.home && S.balls.length > 0; return true; };
// взять умение в руку: «Стоп-кадр» останавливает время, пока игрок целится. k='' — отпустить
export function arm(S, k) { if (!k) { S.armed = ''; return true; } if (!canUse(S, k)) return false; if (!ABILS[k].aim) return use(S, k); S.armed = k; ev(S, 'arm', { k }); return true; }
export function use(S, k, x = 0, y = 0) {
  if (!canUse(S, k)) return false; const s = S.slots.find(q => q.k === k), l = s.l || 1, c = Math.floor(x / CELL), r = Math.floor(y / CELL);
  if (k === 'hammer') { const b = at(S, c, r); if (!b || b.dead || b.k === 'iron' || b.k === 'lamp' || b.k === 'vase') return false; b.act = b.k === 'lock' ? 0 : b.act; S.kills = 0; if (b.boss) hurt(S, b, b.max * .3, 'hammer'); else hurt(S, b, b.hp + 1, 'hammer'); if (l > 1) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = at(S, c + i, r + j); if (o && !o.dead && o.k !== 'vase' && !(b.mates || []).includes(o)) hurt(S, o, o.boss ? o.max * .1 : l > 2 ? o.hp + 1 : o.max * .5, 'hammer'); } S.chord.n = 0; sweepDead(S); regrid(S); }
  else if (k === 'prism') { if (r < 1 || r >= LAST || !free(S, c, r)) return false; addThing(S, 'prism', c, r, { max: Math.ceil(S.n * [.3, .55, .85][l - 1]) }); regrid(S); }
  else if (k === 'mirror') S.mirror = l; else if (k === 'xray') { S.xray = l; S.boostV = 1 + .15 * (l - 1); } else if (k === 'well') { S.well = { x: clamp(x, 30, W - 30), y: clamp(y, 30, FY - 40), t: 1.4 + .6 * l, r: 150 }; }
  else if (k === 'stop') { for (const q of S.balls) if (!q.back) { const dx = x - q.x, dy = y - q.y, L = Math.hypot(dx, dy); if (L < 1) continue; q.dx = dx / L; q.dy = dy / L; q.hz = 0; q.last = S.vt; q.turn = 0; if (l > 1) q.heat = cold(S) ? 0 : 3; if (l > 2) q.hot = 1.4; tilt(S, q); } }
  else if (k === 'exhale') { const m = maxRow(S); if (l > 1) { for (const b of S.blocks.slice()) if (!b.dead && b.r + b.h - 1 === m && b.k !== 'vase') hurt(S, b, b.max * (l > 2 ? .5 : .34), 'exhale'); S.kills = 0; S.chord.n = 0; sweepDead(S); } for (const b of S.blocks) { b.r--; place(b); } for (const p of S.picks) { p.r--; spot(p); } for (const p of S.things) { p.r--; spot(p); } S.skip = 1; regrid(S); S.phase = 'step'; S.stepT = S.stepL = .34; S.off = S.off0 = CELL; }
  else if (k === 'rewind') { const p = S.prev, st = S.st, lt = S.light, op = S.open; undo(S, p); S.st = { ...st, ab: st.ab }; S.light = lt; S.open = op; S.slots = p.slots.map(q => ({ ...q })); S.prev = null; }
  S.light = Math.max(0, S.light - costOf(s)); S.armed = ''; S.st.ab++; ev(S, 'ability', { k, x, y, l }); if (S.phase === 'aim' && k !== 'rewind') { if (S.stage && !S.over) check(S, false); S.snap = snapshot(S); } return true;
}
const sweepDead = S => { if (S.blocks.some(b => b.dead)) { S.blocks = S.blocks.filter(b => !b.dead); for (const b of S.blocks) if (b.mates) b.mates = b.mates.filter(m => !m.dead); } };
function undo(S, o) { const n = restore(o, S.stage, S.ruleObj), ev0 = S.ev, q = S.quiet; Object.assign(S, n); S.ev = ev0; S.quiet = q; }

/* ---------- шаг времени ---------- */
export function step(S, dt) {
  S.t += dt; if (S.over || S.choice) return; if (S.armed === 'stop') return; if (S.freeze > 0) { S.freeze -= dt; return; } for (let i = S.rolls.length - 1; i >= 0; i--) { const r = S.rolls[i]; r.t += dt / .24; r.x = lerp(r.x0, S.nx ?? r.x0, 1 - (1 - Math.min(1, r.t)) ** 2); if (r.t >= 1) S.rolls.splice(i, 1); }
  if (S.tide && S.phase !== 'step') { S.tideT -= dt; if (S.tideT <= 0) { S.tideT += S.tide; if (S.phase === 'aim') { ev(S, 'tide', {}); advance(S); return; } S.tideDue++; } }
  if (S.phase === 'fly') fly(S, dt); else if (S.phase === 'step') { S.stepT -= dt; const t = clamp(1 - S.stepT / (S.stepL || .34)); S.off = S.off0 * (1 - t) * (1 - t); if (S.stepT <= 0) { S.off = S.off0 = 0; settle(S); } }
}
function fly(S, dt) {
  S.vt += dt; S.st.flyT += dt; if (S.eater && S.goal === 'feed') { const e = S.eater, x = W / 2 + Math.sin(S.vt * 1.15 + S.vol * 1.7) * (W / 2 - 44); e.d = Math.sign(x - e.x); e.x = x; } let k = S.vt > NUM.s4 ? NUM.k4 : S.vt > NUM.s3 ? NUM.k3 : S.vt > NUM.s2 ? NUM.k2 : S.vt > NUM.s1 ? NUM.k1 : 1; if (S.last && S.vt - S.lastT < 4) k = .72; if (S.well) { S.well.t -= dt; k = Math.min(k, 1.3); if (S.well.t <= 0) { for (const q of S.balls) if (!q.back && Math.hypot(q.x - S.well.x, q.y - S.well.y) < S.well.r) heatUp(S, q, 2); ev(S, 'wellend', { x: S.well.x, y: S.well.y }); S.well = null; } } if (k !== S.spd) { if (k >= 1) ev(S, 'speed', { k }); S.spd = k; } const v = NUM.speed * k, bent = S.curve || S.well;
  if (S.queue > 0 || S.extra > 0) { const gap = Math.min(NUM.gap, NUM.out / (S.qn + S.extra)) / k; S.qT += dt; while (S.qT > 0 && (S.queue > 0 || S.extra > 0)) { const tmp = S.queue <= 0; if (tmp) S.extra--; else S.queue--; const q = ball(S, kindOf(S, S.sent, tmp), S.x, FY, S.ang, tmp); ev(S, 'shot', { x: S.x, y: FY, k: q.k, i: S.sent, n: S.qn, tmp: q.tmp }); S.sent++; q.fresh = Math.min(S.qT, dt); S.qT -= gap; } }
  const l = S.balls, N = l.length; let j = 0; for (let i = 0; i < N; i++) {
    const q = l[i]; let on = true, h = dt; q.px = q.x; q.py = q.y; if (q.fresh) { h = q.fresh; q.fresh = 0; } if (q.back) on = fall(S, q, dt); else { let d = v * h; if (q.slow > 0) { q.slow -= h * k; d *= .4; } if (bent) bend(S, q, d); on = move(S, q, d); if (q.eat && !q.dead) { q.dead = 1; if (!q.tmp) S.landed++; } } if (q.life && (q.life -= dt * k) <= 0) { ev(S, 'fade', { x: q.x, y: q.y }); q.dead = 1; } if (on && !q.dead) l[j++] = q; else if (!q.dead) land(S, q);
  } for (let i = N; i < l.length; i++) l[j++] = l[i]; l.length = j;
  if (S.chk) { S.chk = 0; if (S.goal === 'cargo') drop(S); if (S.stage && !S.home && (AIMS[S.goal] || S.eater) && goalLeft(S) <= 0) { ev(S, 'goal', {}); recall(S); } } sweepDead(S); const busy = S.queue > 0 || S.extra > 0; if (S.broke) { for (const q of l) q.back = 1; S.queue = S.extra = 0; }
  if (!busy && !S.last && l.length === 1 && S.sent > 2 && !S.home && open(S, 'last') && !l[0].back && !S.well && S.blocks.length) { S.last = l[0].id; S.lastT = S.vt; l[0].gold = 1; ev(S, 'last', { x: l[0].x, y: l[0].y, id: l[0].id }); }
  if (!l.length && !busy && !S.rolls.length) finish(S); else if (!busy && !S.home && (S.blocks.length ? S.vt > 60 : true) && (S.stage ? !S.queueRows.length || S.vt > 60 : true)) recall(S);
}
// возврат: летят домой сквозь блоки
function fall(S, q, dt) { const x = S.nx ?? S.x, dx = x - q.x, dy = FY - q.y, L = Math.hypot(dx, dy) || 1; q.sp = Math.min(2600, (q.sp || 500) + 4200 * dt); const k = 1 - Math.exp(-9 * dt); q.dx += (dx / L - q.dx) * k; q.dy += (dy / L - q.dy) * k; const m = Math.hypot(q.dx, q.dy) || 1, s = q.sp * dt; if (L < s + 6) { q.x = x; q.y = FY; return false; } q.x = clamp(q.x + q.dx / m * s, R, W - R); q.y = clamp(q.y + q.dy / m * s, R, FY); return q.y < FY; }

/* корона падает, пока под ней пусто; дошла до низа — спасена */
function drop(S) {
  for (const b of S.blocks.filter(b => !b.dead && b.k === 'cargo').sort((a, b) => b.r - a.r)) {
    const c = b.c, r0 = b.r; let r = r0; while (r + 1 < LAST) { const o = at(S, c, r + 1); if (o && !o.dead) break; r++; } if (r !== r0) { if (at(S, c, r0) === b) S.grid[r0 * COLS + c] = null; b.fall = (b.fall || 0) + (r - r0) * CELL; b.r = r; place(b); S.grid[r * COLS + c] = b; ev(S, 'drop', { x: b.x, y: b.y, id: b.id, n: r - r0 }); for (const q of S.balls) if (Math.abs(q.x - b.x) < b.hx + R && Math.abs(q.y - b.y) < b.hy + R) q.thru = b.id; }
    if (b.r >= LAST - 1) { b.dead = 1; if (at(S, c, b.r) === b) S.grid[b.r * COLS + c] = null; S.score += 500; S.got++; ev(S, 'crown', { x: b.x, y: b.y }); }
  }
}
/* босс этапа: на двух третях и на трети жизни зовёт подмогу и начинает копить заряд. Набил за залп chN ударов — заряд сорван */
function rage(S, b) {
  const f = b.hp / b.max, n = f < .34 ? 2 : f < .67 ? 1 : 0; if (n > (b.ph || 0)) { b.ph = n; ev(S, 'phase', { n, x: b.x, y: b.y, id: b.id, w: b.w }); }
  if (b.chg === 2 && b.hitV >= b.chN) { b.chg = -1; light(S, 30); b.hp = Math.max(1, b.hp - b.max * .05); ev(S, 'sorv', { x: b.x, y: b.y, id: b.id, w: b.w }); }
}
function helpers(S, b, n) { const l = around(b).filter(([c, r]) => r > 0 && r < LAST - 3 && free(S, c, r)); for (; n > 0 && l.length; n--) { const [c, r] = l.splice(Math.floor(rnd(S) * l.length), 1)[0], o = mk(S, 'cube', c, r, S.stage.hp * .7, { hue: one(S, pal(S)) }); S.grid[r * COLS + c] = o; ev(S, 'born', { x: o.x, y: o.y, id: o.id, k: 'cube', w: 1, x0: b.x, y0: b.y }); } }
function charge(S, b) {
  if (!b.ph || b.lay > 0 || b.k === 'twins' && b.pair > b.id && S.blocks.some(o => o.id === b.pair && !o.dead)) return; if ((b.did || 0) < b.ph) { b.did = b.ph; helpers(S, b, 2 + b.ph); }
  if (b.chg === 2) { b.chg = -1; ev(S, 'attack', { x: b.x, y: b.y, id: b.id, w: b.w }); if (b.r + b.h < LAST - 2) S.tideDue++; helpers(S, b, 2); } else if ((b.chg = (b.chg || 0) + 1) >= 1) { b.chg = 2; b.chN = Math.max(6, Math.round(S.n * (.42 + .1 * b.ph))); ev(S, 'charge', { x: b.x, y: b.y, id: b.id, n: b.chN, w: b.w }); }
}
/* пожар: раз в залп перекидывается на соседний обычный блок */
function spread(S) { const F = S.blocks.filter(b => !b.dead && b.k === 'fire'); for (let n = 1 + (F.length > 4 ? 1 : 0); n > 0 && F.length; n--) { const b = F.splice(Math.floor(rnd(S) * F.length), 1)[0], l = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => at(S, b.c + x, b.r + y)).filter(o => o && !o.dead && !o.g && o.k === 'cube'); if (!l.length) { n++; continue; } const o = one(S, l); o.k = 'fire'; o.hue = 5; ev(S, 'ignite', { x: o.x, y: o.y, id: o.id, x0: b.x, y0: b.y }); } }

function finish(S) {
  S.st.long = Math.max(S.st.long, S.vt); if (S.nx != null) S.x = S.nx; const add = Math.min(CAP - S.n, S.plus); if (add > 0) { S.n += add; ev(S, 'more', { x: S.x, y: FY, n: add, total: S.n }); } const over = S.plus - Math.max(0, add); if (over > 0 && S.n >= CAP) { S.ext = (S.ext || 0) + over; S.dmg += .01 * over * (1 + NUM.power * (S.perm.power || 0)); ev(S, 'strong', { x: S.x, y: FY, n: over, total: S.ext }); } S.plus = 0; S.st.best = Math.max(S.st.best, S.kills); S.mirror = S.xray = 0; S.boostV = 1; S.well = null; S.last = 0;
  S.picks = S.picks.filter(p => !p.used); S.things = S.things.filter(t => t.k !== 'prism'); const left = S.blocks.filter(b => !b.dead && counts(b)); if (!left.length && S.kills && !(S.stage && S.queueRows.length)) { const pts = 1000 + S.row * 40; S.score += pts; S.st.clean++; if (!S.stage) { coin(S, W / 2, 200, 3 + S.row * .05); } ev(S, 'clean', { x: W / 2, y: 220, pts, balls: 0 }); } else if (S.wasDanger && maxRow(S) < LAST - 1) { S.score += 500; ev(S, 'saved', { x: W / 2, y: (LAST - 1) * CELL, pts: 500 }); }
  ev(S, 'end', { n: S.kills, hits: S.hits, time: S.vt }); if (S.bet) judge(S); if (S.night > 0 && S.night < 900 && S.deal?.k !== 'night' && --S.night === 0) ev(S, 'night', { on: 0 }); if (S.stage && check(S, true)) return;
  const h = has(S, 'hold'); if (h && S.kills >= [16, 12][h - 1] && S.vol - S.held >= 4) { S.held = S.vol; ev(S, 'hold', { x: W / 2, y: 260 }); behave(S); S.phase = 'step'; S.stepT = S.stepL = .01; S.off0 = 0; return; } behave(S); advance(S);
}
// ряды едут вниз
function advance(S) {
  let n = S.rule.rows || (S.deal?.k === 'double' ? 2 : 1), m = 0; n += S.tideDue; S.tideDue = 0; for (; m < n; m++) { shift(S); if (S.skip) { S.skip--; continue; } spawn(S); if (S.kind !== 'stage') milestones(S); if (maxRow(S) >= LAST) { m++; break; } } blowWind(S); regrid(S); if (S.goal === 'cargo') { drop(S); sweepDead(S); } S.phase = 'step'; S.stepT = S.stepL = .34 + .12 * (m - 1); S.off = S.off0 = -CELL * m; ev(S, 'step', { row: S.row, max: maxRow(S), n: m });
}
function milestones(S) {
  const r = S.row; if (S.deal && r >= S.deal.end) { if (S.deal.k === 'night') { S.night = 0; ev(S, 'night', { on: 0 }); } ev(S, 'dealend', { k: S.deal.k }); S.deal = null; } if (r % (S.rule.every || 10) === 0) S.want.push('row'); if (S.kind !== 'endless') return;
  if (r >= S.nightAt && !S.night && !bossAt(S, r)) { S.night = 3; S.nightAt = r + 20 + Math.floor(rnd(S) * 6); ev(S, 'night', { on: 1 }); news(S, 'night', FEATURES.night.n, FEATURES.night.d); } if (S.open.bet && r % 15 === 0 && r - S.start > 8) S.want.push(r % 30 === 0 ? 'deal' : 'bet');
}
function settle(S) {
  const m = maxRow(S); for (const b of S.blocks) b.sl = 0; for (const b of S.picks) b.sl = 0; if (m >= LAST) { S.over = 'lose'; S.why = 'line'; S.danger = 3; ev(S, 'over', { row: S.row, x: W / 2, y: LAST * CELL, save: S.saves, why: 'line' }); return; }
  const d = m >= LAST - 1 ? 2 : m >= LAST - 2 ? 1 : 0; if (d !== S.danger) ev(S, 'danger', { on: d > 0 ? 1 : 0, k: d, y: LAST * CELL }); S.danger = d; S.phase = 'aim'; S.spd = 1; while (S.want.length && !S.choice) offer(S, S.want.shift()); if (S.stage && check(S, false)) return; S.snap = snapshot(S); ev(S, 'aim', { x: S.x, y: FY, n: S.n, row: S.row });
}
// этап: победа или нехватка залпов. end — залп кончился
function check(S, end) {
  const g = S.goal, w = () => { S.over = 'win'; S.stars = starsOf(S); ev(S, 'win', { stars: S.stars, score: S.score }); return true; }, l = y => { S.over = 'lose'; S.why = y; ev(S, 'over', { row: S.row, x: W / 2, y: LAST * CELL, save: 0, why: y }); return true; }; if (S.broke) return l('vase'); if (goalLeft(S) <= 0 && (g !== 'lamps' || end)) { if (S.left > 0) { S.score += S.left * 300; } return w(); } if (S.stage.vol && S.left <= 0 && end) return l('vol'); return false;
}
export const starsOf = S => { const s = S.stage.stars || [0, 0, 0], extra = S.stage.need === 'chord' ? S.st.chord > 0 : S.stage.need === 'heat' ? S.st.plasma > 2 : true; return S.score >= s[2] && extra ? 3 : S.score >= s[1] ? 2 : 1; };
// повадки раз в ход: растущие, призраки, большие блоки
function behave(S) {
  for (const b of S.blocks.slice()) {
    if (b.dead) continue; if (b.k === 'ghost') { b.act ^= 1; ev(S, 'ghost', { x: b.x, y: b.y, id: b.id, on: b.act }); } else if (b.k === 'grow') { if (b.act && b.hp < b.max * 3) { b.hp += Math.max(1, Math.round(b.max * .22)); ev(S, 'grow', { x: b.x, y: b.y, id: b.id, hp: b.hp }); } b.act = 1; }
    if (!b.boss) continue; const say = () => ev(S, 'bossact', { k: b.k, x: b.x, y: b.y, id: b.id });
    if (b.k === 'king') { const l = around(b).filter(([c, r]) => r > 0 && r < LAST - 3 && free(S, c, r)); if (l.length) { const [c, r] = one(S, l), o = mk(S, 'cube', c, r, (S.stage ? S.stage.hp : hpAt(S.row)) * .6, { hue: one(S, pal(S)) }); S.grid[r * COLS + c] = o; ev(S, 'born', { x: o.x, y: o.y, id: o.id, k: 'cube', w: 1, x0: b.x, y0: b.y }); say(); } }
    else if (b.k === 'juggler') { const d = S.vol % 2 ? 1 : -1; for (const s of [d, -d]) { const c = s > 0 ? b.c + b.w : b.c - 1; if (![0, 1].every(j => free(S, c, b.r + j))) continue; b.c += s; b.sl = -s * CELL; place(b); regrid(S); say(); break; } }
    else if (b.k === 'mirror') { b.side = (b.side + 1) % 4; say(); }
    else if (b.k === 'cloud') { const l = around(b).filter(([c, r]) => r > 0 && r < LAST - 2), q = l.map(([c, r]) => at(S, c, r)).filter(o => o && !o.dead && !o.g && o.k === 'cube'), e = l.filter(([c, r]) => free(S, c, r)); if (q.length) volt(S, one(S, q), b.x, b.y); else if (e.length) { const [c, r] = one(S, e), o = mk(S, 'cube', c, r, S.stage ? S.stage.hp * .8 : hpAt(S.row) * .6, { hue: 8 }); S.grid[r * COLS + c] = o; volt(S, o, b.x, b.y); } b.act = shielded(S, b); }
    else if (b.k === 'moon') { const l = [], own = (c, r) => at(S, c, r) === b || free(S, c, r); for (let r = 1; r <= 5; r++) for (let c = 0; c + b.w <= COLS; c++) { if (c === b.c && r === b.r) continue; let k = 1; for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) if (!own(c + i, r + j)) k = 0; if (k) l.push([c, r]); } if (l.length) { const x0 = b.x, y0 = b.y, c0 = b.c, r0 = b.r; [b.c, b.r] = one(S, l); place(b); regrid(S); ev(S, 'blink', { x0, y0, x: b.x, y: b.y, id: b.id }); if (S.blocks.filter(o => !o.dead && o.k === 'star').length < 5) for (let j = 0; j < b.h; j++) if (free(S, c0, r0 + j)) { const o = mk(S, 'star', c0, r0 + j, (S.stage ? S.stage.hp : hpAt(S.row)) * 1.2, { hue: 7 }); S.grid[(r0 + j) * COLS + c0] = o; ev(S, 'born', { x: o.x, y: o.y, id: o.id, k: 'star', w: 1, x0, y0 }); break; } } } else if (b.k === 'drummer') { for (const [c, r] of around(b)) { const o = at(S, c, r); if (o && !o.boss && !o.g && !o.dead && counts(o)) { o.hp += Math.max(1, Math.round(o.max * .3)); o.max = Math.max(o.max, o.hp); ev(S, 'grow', { x: o.x, y: o.y, id: o.id, hp: o.hp }); } } say(); }
    else if (b.k === 'clock') { if ((b.hp0 ?? b.hp) - b.hp < b.max * .15 && b.hp < b.max) { b.hp = Math.min(b.max, b.hp + b.max * .12); ev(S, 'grow', { x: b.x, y: b.y, id: b.id, hp: b.hp }); say(); } } else if (b.k === 'heart') { b.act ^= 1; say(); } else if (b.k === 'twins') { if (S.blocks.some(o => o.id === b.pair && !o.dead)) { b.act ^= 1; if (!b.act) say(); } else b.act = 0; }
    if (S.stage) charge(S, b);
  }
  if (S.mods.includes('storm')) { const l = S.blocks.filter(b => !b.dead && !b.g && b.k === 'cube'); if (l.length && S.blocks.filter(b => b.k === 'volt').length < 9) { const o = one(S, l); volt(S, o, o.x + (rnd(S) - .5) * 120, -30); } }
  if (S.goal === 'fire') spread(S); if (S.goal === 'hole' && S.eater) { const c = [0, 1, 2, 3, 4, 5, 6].filter(c => c !== S.eater.c); S.eater.c = one(S, c); S.eater.x = (S.eater.c + .5) * CELL; }
}
const around = b => { const l = []; for (let c = b.c - 1; c <= b.c + b.w; c++) for (let r = b.r - 1; r <= b.r + b.h; r++) if ((c < b.c || c >= b.c + b.w || r < b.r || r >= b.r + b.h) && c >= 0 && c < COLS && r >= 0 && r < ROWS) l.push([c, r]); return l; };

/* ---------- выбор: усиления, спор, сделка ---------- */
const ok = (S, n) => !n || (n === 'ab' ? S.slots.length > 0 : open(S, n)), cards = (S, l, n) => { const out = []; while (out.length < n && l.length) { const k = weigh(S, l); out.push(k); l.splice(l.findIndex(x => x[0] === k), 1); } return out; };
export function offer(S, why) {
  if (why === 'bet') { if (S.bet || S.deal) return; const l = Object.keys(BETS).filter(k => ok(S, BETS[k].need)), k = one(S, l), p = one(S, Object.keys(PRIZES).filter(x => ok(S, PRIZES[x].need))), goal = BETS[k].goal(S.row), v = PRIZES[p].v(S.row); S.choice = { why, k, goal, vol: BETS[k].vol, n: BETS[k].n(goal), prize: p, v, pn: PRIZES[p].n(v), l: ['yes', 'no'] }; ev(S, 'choice', { why, k }); return; }
  if (why === 'deal') { if (S.deal || S.bet) return; const r = Object.entries(UPS).filter(([k, u]) => u.q > 0 && has(S, k) < u.max && ok(S, u.need)).map(([k, u]) => [k, u.q > 1 ? 3 : 1]); if (!r.length) return; const k = one(S, Object.keys(DEALS).filter(x => ok(S, DEALS[x].need))), u = weigh(S, r); S.choice = { why, k, n: DEALS[k].n, rows: DEALS[k].rows, up: u, l: ['yes', 'no'] }; ev(S, 'choice', { why, k, up: u }); return; }
  const luck = 1 + .12 * (S.perm.luck || 0) + (why === 'boss' ? 1.2 : 0), l = Object.entries(UPS).filter(([k, u]) => has(S, k) < u.max && !(k === 'lamp' && S.row < 6) && ok(S, u.need)).map(([k, u]) => [k, [10, 5 * luck, 1.8 * luck][u.q]]), out = cards(S, l, 3); if (!out.length) return; S.choice = { why, l: out }; ev(S, 'choice', { why, l: out });
}
export function pick(S, i) {
  const c = S.choice; if (!c) return; const k = c.l[i]; S.choice = null; if (c.why === 'bet') { if (k === 'yes') { S.bet = { k: c.k, goal: c.goal, left: c.vol, vol: c.vol, n: 0, text: c.n, prize: c.prize, v: c.v, pn: c.pn }; ev(S, 'bet', { on: 1, k: c.k }); } } else if (c.why === 'deal') { if (k === 'yes') { S.up[c.up] = has(S, c.up) + 1; S.upN++; S.deal = { k: c.k, n: c.n, end: S.row + c.rows }; if (c.k === 'night') { S.night = 99; ev(S, 'night', { on: 1 }); } ev(S, 'deal', { k: c.k, up: c.up }); ev(S, 'up', { k: c.up, n: UPS[c.up].n, l: S.up[c.up] }); } }
  else { S.up[k] = has(S, k) + 1; S.upN++; ev(S, 'up', { k, n: UPS[k].n, l: S.up[k] }); } while (S.want.length && !S.choice) offer(S, S.want.shift()); S.snap = snapshot(S); return k;
}
export function reroll(S) { if (!S.choice || S.rerolls <= 0 || S.choice.why === 'bet' || S.choice.why === 'deal') return false; S.rerolls--; const w = S.choice.why; S.choice = null; offer(S, w); S.snap = snapshot(S); return true; }
function judge(S) {
  const b = S.bet; b.left--; if (b.k === 'kills') b.n = Math.max(b.n, S.kills); else if (b.k === 'clean') { if (maxRow(S) + 1 <= LAST - 2) b.n++; else b.left = 0; } else if (b.k === 'chord') b.n += S.chords ? 1 : 0; else if (b.k === 'heat') b.n += S.plasma; else if (b.k === 'swing') b.n = Math.max(b.n, S.swung ? S.kills - S.afterSwing : 0); else b.n += S.lastKill; S.chords = 0; const win = b.n >= b.goal; if (!win && b.left > 0) return; S.bet = null;
  if (win) { S.st.bets++; if (b.prize === 'balls') { S.n = Math.min(CAP, S.n + b.v); } else if (b.prize === 'coins') coin(S, W / 2, 200, b.v); else S.light = 100; } ev(S, 'bet', { on: 0, ok: win ? 1 : 0, k: b.k, prize: b.prize, v: b.v });
}
// один раз за забег: взрыв трёх нижних рядов
export function rescue(S) {
  if (S.over !== 'lose' || S.saves <= 0) return false; S.saves--; const m = maxRow(S); S.over = null; S.why = ''; ev(S, 'rescue', { x: W / 2, y: (m - .5) * CELL }); S.kills = 0; for (const b of S.blocks.slice()) if (!b.dead && b.r + b.h - 1 > m - 3) { if (b.boss && b.hp > b.max * .5) { b.hp -= b.max * .5; b.r = Math.max(1, b.r - 3); place(b); } else { if (b.k === 'bomb' || b.k === 'row' || b.k === 'col') b.k = 'cube'; kill(S, b, 'rescue'); } } sweepDead(S);
  for (const b of S.blocks) if (b.boss) for (const o of S.blocks) if (o !== b && !o.dead && o.c < b.c + b.w && o.c + o.w > b.c && o.r < b.r + b.h && o.r + o.h > b.r) o.dead = 1; sweepDead(S); S.want.length = Math.min(S.want.length, 1); regrid(S); S.kills = 0; settle(S); return true;
}

/* ---------- прицел ---------- */
const mark = q => { if (Math.hypot(q.x - q.lx, q.y - q.ly) > .5) q.seg.push(q.lx, q.ly, q.x, q.y, q.segHeat); q.lx = q.x; q.ly = q.y; q.segHeat = q.heat; };
function probeHit(S, q, b, nx, ny) { mark(q); if (!q.hit) { q.hit = b; q.hitHeat = q.heat; q.hx = q.x; q.hy = q.y; } if (++q.nh > q.maxHits) { q.stop = 1; return false; } q.free = Math.min(q.free, q.tail); if (!solid(b) && !(b.side >= 0 && blocked(b, nx, ny)) && q.heat && !S.rule.hotday) q.heat--; return false; }
// путь первой искры той же физикой, что и полёт. seg: [x0,y0,x1,y1,накал, ...]; hit — первый задетый блок, heat — накал к удару
export function trace(S, ang, o = {}) {
  const x = S.xray ? 1 : 0, q = newBall(S, 'plain', S.x, FY, ang, 1); S.nid--; Object.assign(q, { probe: 1, seg: [], lx: S.x, ly: FY, segHeat: q.heat, nb: 0, nh: 0, got: [], maxHits: x ? 60 : o.hits ?? 1 + (S.help === 'aim' ? 2 : 0), tail: x ? 1e9 : 90, free: o.len ?? (x ? 9000 : S.night > 0 && !o.full ? 300 : 1500), stop: 0 }); const h = S.curve ? 13 : 1e4;
  for (let g = 0; g < 700 && q.free > 1 && !q.stop; g++) { const d = Math.min(h, q.free); if (S.curve) bend(S, q, d); q.free -= S.curve ? d : 0; if (!S.curve) { let n = q.seg.length; if (!stretch(S, q)) break; for (; n < q.seg.length; n += 5) q.free -= Math.hypot(q.seg[n] - q.seg[n + 2], q.seg[n + 1] - q.seg[n + 3]); } else if (!move(S, q, d)) break; } if (!S.curve && q.free < 0) { const s = q.seg, n = s.length - 5, L = Math.hypot(s[n] - s[n + 2], s[n + 1] - s[n + 3]), k = Math.max(0, 1 + q.free / Math.max(1, L)); s[n + 2] = s[n] + (s[n + 2] - s[n]) * k; s[n + 3] = s[n + 1] + (s[n + 3] - s[n + 1]) * k; } return { seg: q.seg, hit: q.hit || null, heat: q.hitHeat || 0, x: q.x, y: q.y, hx: q.hx, hy: q.hy };
}
// прямой путь до следующего события
function stretch(S, q) { const n = q.seg.length; for (let i = 0; i < 12; i++) { const a = q.seg.length; if (!move(S, q, 110)) return false; if (q.stop) return true; if (q.seg.length > a + 5 || i > 7) break; } if (q.seg.length > n + 5) fuse(q.seg, n); return true; }
function fuse(s, n) { let j = n; for (let i = n + 5; i < s.length; i += 5) { const ax = s[j + 2] - s[j], ay = s[j + 3] - s[j + 1], bx = s[i + 2] - s[i], by = s[i + 3] - s[i + 1]; if (s[i] === s[j + 2] && s[i + 1] === s[j + 3] && s[i + 4] === s[j + 4] && Math.abs(ax * by - ay * bx) < 1e-3 * Math.hypot(ax, ay) * Math.hypot(bx, by) && ax * bx + ay * by > 0) { s[j + 2] = s[i + 2]; s[j + 3] = s[i + 3]; } else { j += 5; for (let k = 0; k < 5; k++) s[j + k] = s[i + k]; } } s.length = j + 5; }

const RY = { d: 0, w: 0, b: null, nx: 0, ny: 0 };
// быстрый луч для ботов: без предметов поля
export function ray(S, x, y, ux, uy, len, skip) {
  let d = len, w = 0, b = null, nx = 0, ny = 0; const t1 = ux < 0 ? (R - x) / ux : ux > 0 ? (W - R - x) / ux : 1e9, t2 = uy < 0 ? (R - y) / uy : uy > 0 ? (FY - y) / uy : 1e9; if (t1 < d) { d = Math.max(0, t1); w = 1; nx = ux < 0 ? 1 : -1; } if (t2 < d) { d = Math.max(0, t2); w = uy < 0 ? 2 : 3; nx = 0; ny = uy < 0 ? 1 : -1; }
  for (const o of S.blocks) { if (o.dead || o.k === 'ghost' && o.act || skip && skip.get(o.g || o.id) <= 0) continue; if (sweep(o, x, y, ux * d, uy * d, R) && H.t < 1) { d *= H.t; b = o; w = 0; nx = H.nx; ny = H.ny; } } RY.d = d; RY.w = w; RY.b = b; RY.nx = nx; RY.ny = ny; return RY;
}

/* ---------- сохранение ---------- */
const BF = ['id', 'k', 'c', 'r', 'w', 'h', 'o', 'hue', 'hp', 'max', 'sz', 'pair', 'lay', 'side', 'act', 'boss', 'g', 'belt', 'ph', 'did', 'chg', 'chN'], SF = ['rs', 'row', 'n', 'x', 'vol', 'held', 'upN', 'rerolls', 'evC', 'score', 'coins', 'gems', 'saves', 'dmg', 'danger', 'night', 'nightAt', 'wind', 'modT', 'light', 'skip', 'start', 'left', 'goal', 'tide', 'tideT', 'help', 'total', 'xray', 'boostV', 'mirror', 'chords', 'got', 'ext'];
export function snapshot(S) { const o = { v: 2, seed: S.seed, kind: S.kind, perm: S.perm, nid: S.nid, ruleId: S.ruleId, stageId: S.stage?.id || 0, up: { ...S.up }, want: S.want.slice(), choice: S.choice ? { ...S.choice } : null, bet: S.bet && { ...S.bet }, deal: S.deal && { ...S.deal }, open: { ...S.open }, mods: S.mods.slice(), pend: S.pend && { ...S.pend }, slots: S.slots.map(s => ({ ...s })), rowsLeft: S.queueRows ? S.queueRows.slice() : null, st: { ...S.st }, blocks: S.blocks.filter(b => !b.dead).map(b => BF.map(f => b[f] ?? 0)), picks: S.picks.map(p => [p.id, p.k, p.c, p.r, p.belt]), things: S.things.map(t => [t.id, t.k, t.c, t.r, t.a, t.n, t.max, t.pair]) }; for (const k of SF) o[k] = S[k]; return o; }
export function restore(o, stage, rule) {
  if (!o || o.v !== 2) throw Error('нет забега'); const S = create({ seed: o.seed, perm: o.perm, stage, rule }); S.blocks.length = S.picks.length = S.things.length = S.ev.length = 0; for (const k of SF) if (o[k] !== undefined) S[k] = o[k]; for (const k of ['up', 'open', 'st']) S[k] = { ...o[k] }; for (const k of ['want', 'mods']) S[k] = o[k].slice(); for (const k of ['choice', 'bet', 'deal', 'pend']) S[k] = o[k] ? { ...o[k] } : null; S.slots = o.slots.map(s => ({ ...s })); S.queueRows = o.rowsLeft ? o.rowsLeft.slice() : null; S.kind = o.kind;
  for (const a of o.blocks) { const q = Object.fromEntries(BF.map((f, i) => [f, a[i]])), b = mk(S, q.k, q.c, q.r, q.hp, q); b.hp = q.hp; b.max = q.max; } for (const b of S.blocks) if (b.g) b.mates = S.blocks.filter(m => m.g === b.g); for (const [id, k, c, r, belt] of o.picks) { const p = addPick(S, k, c, r); p.id = id; p.belt = belt || 0; } for (const [id, k, c, r, a, n, max, pair] of o.things) { const t = addThing(S, k, c, r, { a, n, max, pair }); t.id = id; } S.nid = o.nid; S.phase = 'aim'; regrid(S); S.snap = o; return S;
}

/* EVENTS: e.t — вид, x,y — поле 392x616, p — сила 0..1. Полный перечень с полями состояния: dev/ball_progress.md, раздел «События залпа» */
