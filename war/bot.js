// Бот-игрок: нанимает, приказывает, рисует, отбивается. Один и тот же код в dev/war_sim.mjs и в отладке игры
import { rng, clamp } from '../lib/core.js';
import { UNITS, FIGS, D } from './content.js';
import { power, army, inkCost, maxInk, canHire, hyp, gap, PARRY } from './logic.js';
import { plen } from './figures.js';
export const SKILL = { weak: .2, mid: .55, strong: .9 };
const BAL = { sword: 3, archer: 3, shield: 2, bomber: 1, berserk: 1.4, priest: .8, mage: 1, giant: .55 };
// геометрия фигур в координатах поля и длина росчерка
export const shape = {
  wall: (x, y0, y1) => ({ k: 'wall', g: { pts: [[x, y0], [x + 6, (y0 + y1) / 2], [x, y1]] }, len: Math.abs(y1 - y0) * .8 }),
  ring: (x, y, r) => ({ k: 'ring', g: { x, y, rx: r, ry: r }, len: 6.28 * r * .93 }),
  bolt: (x, y, w, h, n) => { const v = []; for (let i = 0; i <= n; i++) v.push([x - w / 2 + w * i / n, y + (i % 2 ? h / 2 : -h / 2)]); return { k: 'bolt', g: { v }, len: plen(v) * .95 }; },
  charge: (x, y, x2, y2) => ({ k: 'charge', g: { a: [x, y], b: [x2, y2], pts: [[x, y], [x2, y2]] }, len: hyp(x2 - x, y2 - y) * 1.3 }),
  banner: (x, y) => ({ k: 'banner', g: { x, y, r: 60 }, len: 150 }), vortex: (x, y, r) => ({ k: 'vortex', g: { x, y, r }, len: r * 13 }), trap: (x, y, r) => ({ k: 'trap', g: { x, y, r }, len: r * 4 }),
};
export function makeBot(skill = .55, o = {}) {
  const R = rng(o.seed || 3), B = { hire: 1, ord: 2, draw: 4, lead: 3, atk: 0, cross: {}, par: {}, h: { mx: 0, my: 0 }, since: 0 };
  return (s, dt) => {
    const cmd = [], T = s.T[0], figs = o.noPen ? [] : T.figs.filter(k => !o.figs || o.figs.includes(k)), units = T.p.units || []; const inp = { cmd, hero: B.h }; B.h.atk = B.h.spec = B.h.blkOn = false; B.h.fire = null;
    if (s.over) return inp;
    const foes = s.units.filter(u => u.tm === 1 && !u.hid), mine = s.units.filter(u => u.tm === 0 && !u.b.fix), me = mine.filter(u => u.k !== 'miner' && u.k !== 'scribe');
    /* найм */
    if ((B.hire -= dt) <= 0 && s.st0) { B.hire = .5 + (1 - skill) * 1.6;
      const cnt = {}; for (const u of mine) cnt[u.k] = (cnt[u.k] || 0) + 1; for (const k of T.q) cnt[k] = (cnt[k] || 0) + 1; const wantM = o.miners ?? Math.min(3 + Math.round(skill * 4), 3 + Math.floor(s.t / 22)), wantS = units.includes('scribe') && figs.length && !o.mono ? 1 + (skill > .5 && s.t > 60 ? 1 : 0) : 0, danger = foes.some(u => !u.b.fix && u.x < 700 && !u.sleep), army = me.length + T.q.length;
      let k = null; if (T.q.length < 2) { if ((cnt.miner || 0) < wantM && !(danger && army < 3) && army >= (cnt.miner || 0) * .5 - 1) k = 'miner'; else if ((cnt.scribe || 0) < wantS && s.t > 25) k = 'scribe'; else {
        const W = o.mono ? { [o.mono]: 1 } : o.mix || BAL; let best = null, bs = -1; for (const q of units) { if (!W[q]) continue; let w = W[q] * (1 + (R() - .5) * (1 - skill)); if (skill > .5 && !o.mono) w *= counter(foes, q); const v = w / ((cnt[q] || 0) + .7); if (v > bs) { bs = v; best = q; } } k = best; if (k && T.gold < UNITS[k].cost && danger && army < 4 && !o.mono) k = 'sword'; } }
      if (k && canHire(s, T, k)) cmd.push({ t: 'hire', k }); }
    /* приказы */
    B.since += dt; if ((B.ord -= dt) <= 0) { B.ord = 1 + (1 - skill) * 1.5; const a = power(s, 0) * (1 + T.ink / 400), b = power(s, 1) + (s.cfg.type === 'boss' ? 0 : 60); const ty = s.cfg.type; let w = T.order;
      if (ty === 'hold' || ty === 'night' || ty === 'endless') w = 'def'; else if (ty === 'caravan') w = 'def'; else if (ty === 'raid') w = 'att'; else if (ty === 'puzzle') w = foes.some(f => f.b.proj && f.x > 620) && !foes.some(f => !f.b.proj && f.x < 800) ? 'att' : 'def'; else if (ty === 'ambush') { const hurtN = me.filter(u => u.hp < u.mhp * .6).length; w = foes.some(f => !f.sleep && Math.abs(f.x - T.mid) < 330) || skill < .4 || B.since > 4 ? 'att' : 'def'; } else if (ty === 'boss') w = a > 700 || s.t > 200 ? 'att' : 'def';
      else if (T.order === 'att') w = a < b * .55 && B.since > 8 ? 'def' : 'att'; else { const g = ty === 'gold' ? s.flags[2].own !== 0 && me.length > 4 : false; w = a > b * (1.35 - skill * .15) && me.length >= 5 && B.since > 5 || g || s.t > 330 && a > b * .9 || T.pop >= T.popMax - 2 && a > b ? 'att' : 'def'; }
      if (w !== T.order) { cmd.push({ t: 'order', o: w }); B.since = 0; } }
    /* красное перечёркиваем */
    if (!o.noPen) for (const r of s.red) { if (B.cross[r.id] === undefined) B.cross[r.id] = R() < .15 + skill * .75 ? .55 + R() * (1.5 - skill * .7) : 1e9; if (r.t > B.cross[r.id]) { cmd.push({ t: 'cross', id: r.id }); B.cross[r.id] = 1e9; break; } }
    /* перо */
    if (figs.length && (B.draw -= dt) <= 0) { B.draw = .8 + (1 - skill) * 1.2; const c = think(s, T, figs, foes, me, skill, R); const need = s.cfg.type === 'puzzle' ? 22 : 34 - skill * 8 - (T.ink > maxInk(s, T) * .85 ? 14 : 0) + (1 - skill) * 14; if (c && c.v > need) { cmd.push({ t: 'draw', k: c.sh.k, g: c.sh.g, len: c.sh.len }); B.draw = 2.2 + (1 - skill) * 6; } }
    /* ведомый */
    if (o.lead !== false && s.cfg.type !== 'puzzle') lead(s, dt, B, cmd, me, foes, skill, R, o); return inp;
  };
}
const counter = (F, k) => { const n = {}; let boss = 0; for (const u of F) { n[u.k] = (n[u.k] || 0) + 1; if (u.boss) boss = 1; } const g = q => n[q] || 0; switch (k) { case 'shield': return 1 + (g('archer') + g('gate') * 2) * .1; case 'archer': return 1 + (g('berserk') + g('giant') * 2 + g('mage') + g('pin')) * .08 - g('shield') * .05 - g('husk') * .1; case 'bomber': return 1 + (g('shield') + g('gate') * 4 + g('sharp') * 2 + g('wraith') * .5) * .12; case 'berserk': return 1 + (g('giant') * 2 + g('sword')) * .06 + boss * .4; case 'mage': return 1 + (g('husk') * 2 + g('wraith') * .4 + g('shield') + g('giant')) * .08; case 'giant': return 1 + (g('gate') * 2 + g('wraith') * .3) * .1; } return 1; };
function cluster(F, r, f) { let b = null, bn = 0; for (const u of F) { let n = 0, x = 0, y = 0, c = 0; for (const v of F) { const d = hyp(u.x - v.x, u.y - v.y); if (d < r) { const w = f ? f(v) : 1; n += w; x += v.x; y += v.y; c++; } } if (n > bn) { bn = n; b = { x: x / c, y: y / c, n, c }; } } return b; }
function think(s, T, figs, foes, me, skill, R) {
  const F = foes.filter(u => !u.b.fix && !u.sleep && !(s.night && !u.lit && u.x > 900)), err = 34 * (1 - skill), e = () => (R() + R() - 1) * err, out = [], can = k => figs.includes(k), val = u => (u.boss ? 4 : .45 + u.b.cost / 230) * (u.hp / u.mhp > .15 ? 1 : .3), scale = 1; if (!F.length || !me.length && s.cfg.type !== 'puzzle') return null;
  const add = (sh, v) => { const c = inkCost(T, sh.k, sh.len); if (c <= T.ink) out.push({ sh, v: v / Math.sqrt(c) * 5 * (1 + (R() - .5) * (1 - skill)) }); };
  const fx = Math.min(...F.map(u => u.x)), front = me.length ? Math.max(...me.map(u => u.x)) : 0, contact = F.filter(u => me.some(m => hyp(u.x - m.x, u.y - m.y) < 80));
  const slowF = u => (contact.includes(u) || u.stun > 0 ? 1 : .35) * val(u);
  if (can('ring')) for (const r of [48, 78]) { const c = cluster(F, r, slowF); if (c && c.n > .8) add(shape.ring(c.x + e(), clamp(c.y + e(), 20, D - 20), r), c.n * 12.5 * (r < 60 ? 1.35 : 1)); }
  if (can('bolt')) { const c = cluster(F, 85, val); if (c && c.n > 1) { const wet = s.puds.some(p => hyp(p.x - c.x, p.y - c.y) < 90); add(shape.bolt(c.x + e(), clamp(c.y + e(), 30, D - 30), 130, 74, 5), c.n * (wet ? 11 : 7.4)); } }
  if (can('vortex')) { const c = cluster(F, 170, u => u.boss ? .5 : val(u)); if (c && c.c >= 3) add(shape.vortex(c.x + e(), clamp(c.y + e(), 40, D - 40), 58), c.n * 7.6 + (T.ink > 90 && can('ring') ? 8 : 0)); }
  if (can('trap')) { const c = cluster(F, 80, val), gx = Math.max(front + 130, fx - 170); if (c && c.n > 1.4 && !s.dr.some(d => d.k === 'trap' && Math.abs(d.x - gx) < 90)) add(shape.trap(clamp(contact.length ? c.x : gx, 100, s.L - 100), clamp(c.y + e(), 20, D - 20), 42), c.n * (contact.length ? 9.5 : 7)); }
  if (can('wall') && !s.dr.some(d => d.k === 'wall' && d.tm === 0)) { const m = F.filter(u => u.x - front > 50 && u.x - front < 420), arch = F.filter(u => u.b.proj && u.x - front < 480).length, my = me.filter(u => u.b.proj).length; const v = m.length * 4.6 + arch * 8 + my * 5; if (m.length >= 2) add(shape.wall(front + 65 + e(), 40, D - 40), v * (T.order === 'att' ? .6 : 1.1)); }
  if (can('charge')) { const rd = me.filter(u => !u.rage || u.rage <= 0), c = cluster(rd, 100), d = F.reduce((a, u) => Math.min(a, Math.abs(u.x - front)), 1e9); if (c && c.c >= 3 && d < 260) add(shape.charge(c.x - 60, c.y + e(), c.x + 190, clamp(c.y + e(), 30, D - 30)), c.c * (T.order === 'att' ? 7.6 : 5.2)); }
  if (can('banner') && !s.dr.some(d => d.k === 'banner' && d.tm === 0)) { const w = me.filter(u => u.hp < u.mhp * .8), c = cluster(w, 115, u => (1 - u.hp / u.mhp) * (.6 + u.b.cost / 300) + (u.flee > 0 ? 1.4 : 0)); if (c && c.n > .7) add(shape.banner(c.x + e(), clamp(c.y + e(), 20, D - 20)), c.n * 25 + (s.mom < -60 ? 20 : 0)); }
  out.sort((a, b) => b.v - a.v); return out[0];
}
function lead(s, dt, B, cmd, me, foes, skill, R, o) {
  const h = B.h; let u = s.by.get(s.hero); if (!u) { h.mx = h.my = 0; h.blk = false; h.aim = null; if ((B.lead -= dt) <= 0 && s.cfg.type !== 'duel') { B.lead = o.leadCd ?? 5 + (1 - skill) * 22; const c = me.filter(m => !m.b.proj && m.k !== 'priest' && m.hp > m.mhp * .6).sort((a, b) => b.b.cost * (.5 + b.hp / b.mhp) - a.b.cost * (.5 + a.hp / a.mhp))[0]; if (c && (skill > .4 || R() < .3) && foes.some(f => !f.sleep && Math.abs(f.x - c.x) < 500)) cmd.push({ t: 'lead', id: c.id }); } return; }
  let t = null, bd = 1e9; for (const v of foes) { if (v.sleep && s.cfg.type !== 'ambush') continue; const d = gap(u.x, u.y, v) + (v.b.fix ? 200 : 0) + (u.b.proj === 'arrow' && v.k === 'shield' ? 110 : 0); if (d < bd) { bd = d; t = v; } } B.atk -= dt; h.mx = h.my = 0;
  // блок: заметил замах рядом или летящую метку
  let thr = null; for (const v of foes) if (v.act && !v.act.hit && !v.b.proj && gap(u.x, u.y, v) < v.b.range + 20 && (v.act.tg === u.id || v.b.aoe)) { const left = v.act.w - v.act.t; if (left < .16 && left > 0) thr = v; if (left < .55 && B.par[v.id] !== v.act) { B.par[v.id] = v.act; v.act.bt = R() < .12 + skill * .7; } }
  const z = s.zones.find(z => z.k === 'mark' && z.t < .9 && (z.sh === 'disc' ? hyp(u.x - z.x, u.y - z.y) < z.r + 16 : z.sh === 'row' ? Math.abs(u.y - z.y) < z.w + 18 && (u.x - z.x) * (u.x - z.x2) < 0 : z.sh === 'ring' ? hyp(u.x - z.x, u.y - z.y) > z.r0 - 10 && hyp(u.x - z.x, u.y - z.y) < z.r + 10 : false));
  if (z && R() < .4 + skill * .6) { h.blk = false; if (z.sh === 'row') h.my = u.y < z.y ? (u.y < 40 ? 1 : -1) : u.y > D - 40 ? -1 : 1; else { const q = z.sh === 'ring' && hyp(u.x - z.x, u.y - z.y) < (z.r0 + z.r) / 2 ? -1 : 1, d = hyp(u.x - z.x, u.y - z.y) || 1; h.mx = (u.x - z.x) / d * q; h.my = (u.y - z.y) / d * q; } return; }
  if (thr && thr.act.bt && !h.blk && !(u.act && !u.act.hit)) { h.blk = h.blkOn = true; B.rel = .22; return; } if (h.blk) { if ((B.rel -= dt) <= 0) h.blk = false; else return; }
  if (!t) { const front = s.T[0].front; if (Math.abs(front - u.x) > 40 && !s.cart) h.mx = Math.sign(front - u.x); else if (s.cart) h.mx = Math.sign(s.cart.x + 60 - u.x) * (Math.abs(s.cart.x + 60 - u.x) > 30); return; }
  const lone = s.cfg.type !== 'duel' && u.hp < u.mhp * .3 && skill > .4; if (lone) { h.mx = -1; if (R() < dt * .5) cmd.push({ t: 'lead', id: 0 }); return; }
  if (u.b.proj) { const d = hyp(t.x - u.x, t.y - u.y); if (d < 90) h.mx = -Math.sign(t.x - u.x); else if (d > u.b.range * 1.1) { h.mx = Math.sign(t.x - u.x); } else { h.aim = { x: Math.sign(t.x - u.x), y: -.2 }; if (B.atk <= 0 && !u.act) { const v = 330 + 470, T = d / v, G = u.b.proj === 'arrow' ? 640 : u.b.proj === 'bomb' ? 900 : 420; h.fire = { x: Math.sign(t.x - u.x), y: -clamp((.5 * G * T * T + (t.b.h * .55 - u.b.h * .68)) / T / v, -.3, .9) + (R() - .5) * .12 * (1 - skill), pw: 1, perfect: R() < skill * .7 }; B.atk = .3 + (1 - skill) * .6; h.aim = null; } } return; }
  const g = gap(u.x, u.y, t); if (g > u.b.range * .85) { const d = hyp(t.x - u.x, t.y - u.y) || 1; if (s.cfg.type === 'duel' || s.T[0].order === 'att' || t.x - s.T[0].front < 260) { h.mx = (t.x - u.x) / d; h.my = (t.y - u.y) / d; } if (u.sk <= 0 && u.k === 'sword' && g < 125 && g > 45 && R() < dt * 4 * skill) h.spec = true; return; }
  if (u.sk <= 0 && u.k !== 'sword' && R() < dt * 3 * skill) { h.spec = true; return; }
  const a = u.act; if (!a) { if (B.atk <= 0) { h.atk = true; B.atk = .08; } } else if (a.k === 'atk' && a.hit && B.late !== a) { B.late = a; a.go = R() < .3 + skill * .68 ? a.w + .05 + R() * .2 : 9; } if (a && a.go && a.t > a.go) { h.atk = true; a.go = 0; } if (a && !a.hit && R() < dt * 2.2 * (1 - skill)) h.atk = true;
}
