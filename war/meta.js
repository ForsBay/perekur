// Прогресс между боями: сохранение, профиль войска, настройки боёв каждого режима. Чистые функции
import { rng } from '../lib/core.js';
import { UNITS, HIRE, FIG, FIGS, BASE, BATTLES, REGIONS, DIFF, PUZZLES, CHIEFS, RULES, unitCost, figCost, maxLv, lvMul, ACH, SETS } from './content.js';
export const DEF = () => ({ v: 1, marks: 0, wax: 0, u: {}, fig: {}, base: {}, set: {}, own: {}, st: [{}, {}, {}], seen: {}, ach: {}, stat: {}, cup: { rank: 1, day: 0, won: 0 }, night: { best: 0, bestDiff: 0 }, page: {}, run: null, deck: null, menuStat: '', diff: 0, learned: {} });
export const stars = (S, i, d = 0) => S.st[d][i] ?? 0;                     // биты: 1 победа, 2 и 4 цели
export const bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);
export const progress = (S, d = 0) => { let n = 0; while (n < BATTLES.length && stars(S, n, d) & 1) n++; return n; };
export const unlockedBy = n => { const o = { units: ['miner', 'sword'], figs: ['wall'] }; for (let i = 0; i < n; i++) { const k = BATTLES[i].unlock; if (k) (UNITS[k] ? o.units : o.figs).push(k); } return o; };
export const unlocks = S => { const o = unlockedBy(progress(S)); o.units.sort((a, b) => HIRE.indexOf(a) - HIRE.indexOf(b)); o.figs.sort((a, b) => FIG.indexOf(a) - FIG.indexOf(b)); return o; };
export const uLv = (S, k) => S.u[k]?.l || 1;
export function profile(S, o = {}) {
  const un = o.un || unlocks(S), B = k => S.base[k] || 0, lv = {}, fork = {}, set = {}, fig = {}; for (const k of HIRE) { lv[k] = uLv(S, k); fork[k] = S.u[k]?.f || []; set[k] = S.set[k] || 'iron'; } for (const k of FIG) fig[k] = S.fig[k] || 1;
  return { lv, lvAll: 1, fork, set, fig, units: un.units, figs: un.figs, gold: 260 + B('gold') * 40, ink: 38, inkMax: 100 + B('cap') * 12, inkReg: .8 + B('reg') * .16, nib: 1 + B('nib') * .05, popMax: 20 + B('pop') * 2, statue: 1 + B('statue') * .12, turret: 1 + B('turret') * .18, mine: 1 + B('mine') * .06, drill: 1 + B('drill') * .06, leadLv: B('lead') };
}
export const regionOf = i => Math.floor(i / 8);
// чем дальше по кампании, тем чаще у врага встречаются развилки
const enFork = lv => { const R = rng(Math.floor(lv * 10) + 3), f = {}; for (const k of HIRE) f[k] = [lv >= 3 ? R.int(0, 1) : undefined, lv >= 5 ? R.int(0, 1) : undefined]; f.berserk[1] = 1; f.giant[1] = 0; return f; };
// в турнире развилки приходят к бойцам врага по одной, а не все на 5-м уровне: иначе на одном ранге вырастает стена
const cupFork = (lv, seed) => { const R = rng(seed), f = {}; for (const k of HIRE) { const a = R.int(0, 1), b = R.int(0, 1); f[k] = [lv >= 3 + R() * 2 ? a : undefined, lv >= 5 + R() * 3 ? b : undefined]; } if (f.berserk[1] !== undefined) f.berserk[1] = 1; if (f.giant[1] !== undefined) f.giant[1] = 0; return f; };
// Поблажка первой сложности: с третьей попытки подряд враг слабее, а после боя, взятого с третьей попытки и позже, четыре следующих боя чуть легче.
// Кто проигрывает по разу, её не увидит. Дуэлей не касается: там всё решает рука
const EASE = [1, .87, .74, .64], AID = .92;
export const ease = (S, i, d = 0) => { const b = BATTLES[i]; if (d || b.type === 'duel') return 1; return Math.min(EASE[Math.min(3, Math.max(0, (S.lose?.[i] || 0) - 1))] ** (b.ez || 1), S.aid > 0 && !(stars(S, i) & 1) ? AID : 1); };
// вызывать до записи победы в S.st
export const tally = (S, i, d, win) => { if (d) return; const L = S.lose ||= {}; if (!win) { L[i] = (L[i] || 0) + 1; return; } if (!(stars(S, i) & 1)) S.aid = L[i] >= 2 ? 4 : Math.max(0, (S.aid || 0) - 1); delete L[i]; };
export function battleCfg(S, i, d = 0, seed = 1, pl) {
  const b = BATTLES[i], q = DIFF[d], reg = regionOf(i), ez = ease(S, i, d), lv0 = b.lv + (q.lvs?.[i] ?? q.lv), lv = ez < 1 ? 1 + (lvMul(lv0) * ez - 1) / .085 : lv0; const p = pl || profile(S);
  return { kind: 'camp', i, d, type: b.type, L: b.L, seed, region: reg, wx: REGIONS[reg].wx || '', night: b.type === 'night', time: b.time ? Math.round(b.time * (b.type === 'siege' ? 1 : 1 + d * .08)) : 0, goal: b.goal, gates: b.gates, hero: b.hero, foes: b.foes, army: b.army, groups: b.groups, boss: b.boss, flood: b.flood, chiefs: (b.chiefs || 1) + (d === 2 ? 1 : 0),
    pl: { ...p, res: 300 + i * 12, start: b.army || b.type === 'duel' ? [] : ['sword', 'sword', ...(i > 1 ? ['archer'] : []), ...(i > 15 ? ['shield'] : [])], noEco: ['duel', 'ambush', 'caravan', 'raid'].includes(b.type) }, en: { lv, lv0, comp: b.comp || { sword: 1 }, eco: (.85 + Math.min(i, 10) * .05 + i * .011) * (b.type === 'siege' ? .85 : 1) * (b.ecoK || 1) * q.eco, aggr: b.aggr || 1, draw: b.draw || [], drawK: 1 + d * .35, start: b.start || [], w: (b.w || 1) * q.w * (.72 + i * .075) * Math.sqrt(ez), res: (280 + Math.min(i, 12) * 42 + i * 18) * (d === 2 ? 2.4 : 1), base: 4.5, calm: Math.max(15, 62 - i * 4) * (d === 2 ? .4 : 1), gold: 60 + i * 4, miners: 4 + reg * .5 | 0, popMax: 22 + reg * 4 + d * 4, fork: enFork(lv), bossK: (b.bossK || 1) * [1, 1.12, 1.4][d], gate: 1, statue: .75 + i * .014 } };
}
export const nightComp = n => ({ wraith: 6, ...(n > 1 && { spear: 2 }), ...(n > 3 && { spit: 1.3 }), ...(n > 5 && { husk: 1.4 }), ...(n > 7 && { wail: .8 }), ...(n > 10 && { rubber: .8, pin: 1 }), ...(n > 15 && { sharp: 1, clip: 1 }) });
export function endlessCfg(S, d = 0, seed = 1, pl) { return { kind: 'erase', d, type: 'endless', L: 2300, seed, region: 0, wx: '', night: true, pl: pl || profile(S), en: { lv: .8, comp: { wraith: 1 }, noEco: true, popMax: 99, w: 1 } }; }
const WALL = 15;                                                             // до этой ночи трудность растёт круто, дальше полого
export const nightLv = n => 1 + Math.min(n, 18) * .3 + Math.max(0, n - 18) * .08;
export const nightMul = n => 1.15 ** Math.min(n - 1, WALL) * 1.035 ** Math.max(0, n - 1 - WALL);
export const nightBudget = n => 520 + n * 240 + Math.min(n, 18) ** 2 * 6 + Math.max(0, n - 18) * 92;
export const dayOf = t => Math.floor(t / 864e5);
export function cupPlan(S, day) { const R = rng(day * 97 + 13), l = R.shuffle(CHIEFS.map((c, i) => i)).slice(0, 3); if (S.cup.rank >= 3 && !l.includes(7) && R.chance(.6)) l[2] = 7; return { foes: l, rule: R.pick(RULES).id }; }
export function cupCfg(S, day, round, seed = 1, pl) {
  const p = cupPlan(S, day), c = CHIEFS[p.foes[round]], pr = progress(S), lv = Math.round((2.9 + (S.cup.rank - 1) * .5 + Math.max(0, S.cup.rank - 9) * .55 + Math.max(0, S.cup.rank - 13) * .6 + [0, .6, 2][round] + (c.lv || 0)) * 10) / 10, reg = (day + round) % 5; return { kind: 'cup', round, day, chief: c.id, type: 'statue', L: 2700, seed, region: reg, wx: p.rule === 'storm' ? '' : REGIONS[reg].wx || '', rule: p.rule, night: false, chiefs: 1, pl: pl || profile(S), en: { lv, comp: c.comp, eco: c.eco * (.9 + Math.min(.45, S.cup.rank * .03)), aggr: c.aggr, draw: c.draw, drawK: 1.1, start: c.start, smart: c.smart, greedy: c.greedy, res: 420 + S.cup.rank * 40, base: 4.5, gold: 120, miners: 5, popMax: 26, fork: cupFork(lv, day * 31 + round * 7 + 5), statue: .8 + S.cup.rank * .03 } };
}
export function puzzleCfg(i) { const p = PUZZLES[i], fig = {}; for (const k of FIG) fig[k] = 2; return { kind: 'page', i, type: 'puzzle', L: 1150, seed: 5 + i, region: i % 5, wx: '', wind: p.wind, keep: p.keep, arr: p.army, foes: p.foes, puds: p.puds, chiefs: 0, pl: { lv: 2, figs: p.figs, fig, units: [], noEco: true, ink: p.ink, inkMax: p.ink, inkReg: 0, popMax: 30 }, en: { lv: 2, comp: { sword: 1 }, noEco: true, keep: 1, popMax: 40, draw: p.red ? ['wall'] : [], drawK: 1.6 } }; }

/* покупки */
export const canUnit = (S, k) => { const l = uLv(S, k); return l < maxLv && S.marks >= unitCost(k, l) && !needFork(S, k); };
export const needFork = (S, k) => { const u = S.u[k]; if (!u) return 0; const f = u.f || []; return u.l >= 4 && f[0] == null ? 1 : u.l >= 8 && f[1] == null ? 2 : 0; };
export function buyUnit(S, k) { if (!canUnit(S, k)) return false; const u = S.u[k] ||= { l: 1, f: [] }; S.marks -= unitCost(k, u.l); u.l++; return true; }
export const pickFork = (S, k, tier, c) => { const u = S.u[k]; u.f[tier - 1] = c; };
export const canFig = (S, k) => { const l = S.fig[k] || 1; return l < 5 && S.marks >= figCost(l); };
export function buyFig(S, k) { if (!canFig(S, k)) return false; const l = S.fig[k] || 1; S.marks -= figCost(l); S.fig[k] = l + 1; return true; }
export const canBase = (S, k) => { const l = S.base[k] || 0; return l < BASE[k].max && S.marks >= BASE[k].cost(l); };
export function buyBase(S, k) { if (!canBase(S, k)) return false; const l = S.base[k] || 0; S.marks -= BASE[k].cost(l); S.base[k] = l + 1; return true; }
export const achLevel = (S, a) => { const v = S.stat[a.st] || 0; let n = 0; while (n < a.g.length && v >= a.g[n]) n++; return n; };
export const achReady = S => ACH.filter(a => achLevel(S, a) > (S.ach[a.id] || 0)).length;
export const allStars = S => S.st.reduce((a, d) => a + Object.values(d).reduce((q, v) => q + bits(v), 0), 0);
export const affordable = S => { const un = unlocks(S); return un.units.filter(k => canUnit(S, k) || needFork(S, k)).length + un.figs.filter(k => canFig(S, k)).length + Object.keys(BASE).filter(k => canBase(S, k)).length; };
