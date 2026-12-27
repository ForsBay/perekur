// Боты «Залпа»: живой фон главного экрана, проверка баланса и сложности этапов.
import { clamp } from '../lib/core.js';
import { CELL, W, LAST, FY, MINA, HEAT, hpAt, UPS, ABILS, ray, rnd, fire, swing, use, canUse, pick, maxRow, KINDS, isAim } from './volley.js';

const solid = b => b.k === 'iron' || b.k === 'lamp' || b.k === 'cargo' || b.k === 'lock' && b.act, shut = (b, nx, ny) => b.side === 0 ? ny > .6 : b.side === 1 ? nx < -.6 : b.side === 2 ? ny < -.6 : b.side === 3 ? nx > .6 : false;
// сколько пользы принесёт поток искр силой pow, вылетевший из точки: свет, снятый с блоков, с весом за близость к линии
export function value(S, x, y, dx, dy, pow, H0, deep, heat = 0) {
  let v = 0; const E = S.eater && (S.goal === 'hole' || S.goal === 'feed') ? S.eater : null, CC = S.goal === 'cargo' ? S.blocks.filter(b => b.k === 'cargo') : null, left = new Map(), got = new Set(), hot = !!S.open.heat, wh = S.wind * 45; for (let g = 0; g < deep; g++) {
    const h = ray(S, x, y, dx, dy, 2000, left); for (const p of S.picks) { if (got.has(p) || p.used === 2) continue; const t = clamp(((p.x - x) * dx + (p.y - y) * dy) / Math.max(1, h.d)) * h.d, q = Math.hypot(x + dx * t - p.x, y + dy * t - p.y); if (q < 24) { got.add(p); v += p.k === 'plus' ? 1.1 : p.k === 'coin' ? .1 : .9; } }
    if (E && !left.has('E')) { const t = clamp(((E.x - x) * dx + (E.y - y) * dy) / Math.max(1, h.d)) * h.d; if (Math.hypot(x + dx * t - E.x, y + dy * t - E.y) < 28) { v += 9 / (1 + g * .12); break; } } x += dx * h.d; y += dy * h.d; if (h.w === 3) break; const b = h.b; if (b) { if (b.k === 'vase') v -= 30; else if (b.k === 'lamp') { if (!left.has(b.id)) { left.set(b.id, 1); v += 1.5; } } else if (!solid(b) && !shut(b, h.nx, h.ny)) { const id = b.g || b.id, was = left.has(id) ? left.get(id) : b.hp, d = Math.min(was, pow * .8 * HEAT[heat]), m = b.r + b.h - 1; left.set(id, was - d); v += d / H0 * (1 + (m >= 8 ? 3 : m >= 6 ? 1 : 0) + (m - 1) * .08) + (was - d <= 0 ? .35 : 0) + (b.k === 'key' || b.k === 'spark' || b.boss || isAim(S, b) ? d / H0 * (isAim(S, b) ? 2.4 : .8) : 0) + (b.k === 'volt' ? d / H0 * .7 : b.k === 'star' ? d / H0 * 1.3 : 0) + (CC && CC.some(c => c.c === b.c && c.r < b.r) ? d / H0 * 2 : 0); } heat = Math.max(0, heat - 1); } else if (hot) heat = Math.min(3, heat + 1);
    const nx = h.nx, ny = h.ny, k = 2 * (dx * nx + dy * ny); dx -= k * nx; dy -= k * ny; if (Math.abs(dy) < .05) { dy = Math.sign(dy || 1) * .05; } x += nx * 1e-3; y += ny * 1e-3;
  } return v;
}
// skill 0..1: сколько углов перебирает и насколько точно целится; rand — куда попало; swings, ab — пользуется ли взмахом и умениями
export function volleyBot({ skill = .6, seed = 1, rand = false, swings = true, ab = true } = {}) {
  const B = { rs: seed >>> 0 }, H = S => S.stage ? S.stage.hp : hpAt(S.row), f = {
    aim(S) {
      if (rand) return MINA + rnd(B) * (Math.PI - 2 * MINA); const K = Math.round(5 + 55 * skill * skill), pow = S.n * S.dmg * (S.xray ? S.boostV : 1), deep = 10 + Math.round(26 * skill); let best = -1e9, ba = Math.PI / 2;
      for (let i = 0; i < K; i++) { const a = MINA + (i + rnd(B)) / K * (Math.PI - 2 * MINA), v = value(S, S.x, FY, Math.cos(a), -Math.sin(a), pow, H(S), deep); if (v > best) { best = v; ba = a; } } f.best = best; return clamp(ba + (rnd(B) + rnd(B) - 1) * .16 * (1 - skill) ** 1.5 * (S.xray ? .3 : 1), MINA, Math.PI - MINA);
    },
    // перед залпом: умения, которые берут в прицеле
    before(S) { if (!ab || rand || S.phase !== 'aim') return; const m = maxRow(S); for (const s of S.slots) if (canUse(S, s.k)) { const k = s.k; if (k === 'hammer' && (m >= LAST - 3 || rnd(B) < .1)) { let t = null; for (const b of S.blocks) if (!solid(b) && b.k !== 'vase' && b.r + b.h - 1 >= m && (!t || b.hp > t.hp)) t = b; if (t && t.hp > H(S) * .4) use(S, k, t.x, t.y); } else if (k === 'exhale' && m >= LAST - 1) use(S, k); else if (k === 'xray') use(S, k); else if (k === 'prism' && S.blocks.length > 9) { const a = f.aim(S), h = ray(S, S.x, FY, Math.cos(a), -Math.sin(a), 2000), d = Math.min(h.d * .6, 330); if (use(S, k, S.x + Math.cos(a) * d, FY - Math.sin(a) * d)) f.keep = a; } } },
    // во время залпа: взмах и умения полёта
    during(S) {
      if (rand || S.phase !== 'fly' || S.freeze > 0 || S.queue > 0 || S.home || !S.balls.length) return; if (f.vol !== S.vol) { f.vol = S.vol; f.d = .15 + rnd(B) * (1 - skill) * .9; f.lazy = rnd(B) > .35 + skill * .65; } let down = 0, hi = 0; for (const q of S.balls) { if (q.dy > 0) down++; if (q.y > 330) hi++; } const n = S.balls.length;
      if (ab) for (const s of S.slots) if (canUse(S, s.k)) { if (s.k === 'mirror' && S.landed === 0 && n > S.qn * .7 && S.blocks.length > 8) use(S, s.k); else if ((s.k === 'well' || s.k === 'stop') && n > S.qn * .55 && down > n * .5 && S.blocks.length > 6) { let t = null, bv = 0; for (const b of S.blocks) { if (solid(b) || b.k === 'vase') continue; let v = 0; for (const o of S.blocks) if (!solid(o) && Math.hypot(o.x - b.x, o.y - b.y) < (s.k === 'well' ? 95 : 62)) v += Math.min(o.hp, H(S) * 2) * (o.r >= 7 ? 1.6 : 1); if (v > bv) { bv = v; t = b; } } if (t) use(S, s.k, t.x, t.y); return; } }
      if (!swings || f.lazy || S.swung >= S.swings || S.vt < 1 || down < n * (.55 + f.d * .3) || hi < n * .35 || !S.blocks.length) return; const smp = []; for (let i = 0; i < 8; i++) smp.push(S.balls[Math.floor(rnd(B) * n)]); let bv = 0, ba = 0; const K = Math.round(4 + 12 * skill); for (let i = 0; i < K; i++) { const a = MINA + (i + .5) / K * (Math.PI - 2 * MINA); let v = 0; for (const q of smp) v += value(S, q.x, q.y, Math.cos(a), -Math.sin(a), n * S.dmg / 8, H(S), 12, q.heat); if (v > bv) { bv = v; ba = a; } } if (bv > 0) { ba += (rnd(B) - .5) * .3 * (1 - skill); swing(S, Math.cos(ba), -Math.sin(ba)); }
    },
    card(S) { const c = S.choice; let i = Math.floor(rnd(B) * c.l.length); if (c.why === 'bet') i = 0; else if (c.why === 'deal') i = f.deal === undefined ? (rnd(B) < .5 ? 0 : 1) : f.deal; else if (f.prefer) { const j = c.l.indexOf(f.prefer); if (j >= 0) i = j; } else if (rnd(B) < skill * .6) { let m = -1; c.l.forEach((k, j) => { const v = UPS[k].q + (S.up[k] ? .8 : 0) + rnd(B) * .5; if (v > m) { m = v; i = j; } }); } return pick(S, i); },
    // один такт за игрока; wait — пауза на прицел
    tick(S, dt, wait = .5) { if (S.over) return; if (S.choice) { f.card(S); return; } if (S.phase === 'aim') { f.t = (f.t ?? wait) - dt; if (f.t <= 0) { f.t = wait; f.keep = null; f.before(S); if (S.phase === 'aim' && !S.over) { const a = f.keep ?? f.aim(S); f.a = a; fire(S, a); } } } else f.during(S); },
  }; return f;
}
