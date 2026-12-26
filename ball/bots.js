// Боты: проверка баланса в Node и автоигра в браузере. skill 0..1, catch:false — не ловит
import { rng, clamp } from '../lib/core.js';
import { W, PADY, UPS, HEAT, KINDS, colX } from './content.js';
import { landing, trace, goalLeft, pick, fire } from './logic.js';

export function rushBot(o = {}) {
  const k = o.skill ?? .5, q = rng(o.seed || 1), react = .42 - .34 * k, err = 78 * (1 - k) ** 1.2 + 4, vmax = 300 + 1200 * k, look = .25 + .75 * Math.min(1, k * 1.25), wantCatch = o.catch !== false; let tx = W / 2, x = W / 2, t = 0, aim = W / 2, tgt = 0, off = 0, full = 0, drift = 0;
  return (S, dt) => {
    t -= dt; drift += dt; if (t <= 0) {
      t = react * (.7 + q() * .6); let best = null, bs = -1e9;
      if (wantCatch && q() < look) for (const b of S.balls) { if (b.pel && k > .3) continue; const l = landing(S, b); if (!l || l.t > .9 + .6 * k) continue; const need = Math.max(0, Math.abs(l.x - S.pad.x) - S.pad.w / 2) / vmax; if (need > l.t + .04) continue; const s = 2 + b.heat * 1.4 - l.t * 2.2 - need * 1.5 + (b.tmp ? -1 : 0) + (b.foe ? 3 : 0); if (s > bs) { bs = s; best = l; best.id = b.id; } }
      for (const s of S.spits) if (k > .45 && s.y > PADY - 180 && Math.abs(s.x - S.pad.x) < S.pad.w / 2 + 14 && !best) best = { x: s.x + (s.x < W / 2 ? 1 : -1) * (S.pad.w / 2 + 40), id: -1, t: 0 };
      if (best) { if (best.id !== tgt) { tgt = best.id; off = err * gauss(q); let to = low(S); const a = to ? Math.atan2(to.x - best.x, PADY - to.y) : 0; off += -clamp(a / .95, -.7, .7) * S.pad.w / 2 * k; } aim = best.x + off; }
      else { tgt = 0; const b = low(S); aim = b ? b.x + gauss(q) * 24 + (S.wave % 10 ? Math.sin(drift * 2.2) * 34 * k : Math.sin(drift * 2) * 20) : W / 2; }
      full = S.gauge >= 100 ? full + 1 : 0;
    }
    const mv = vmax * dt; x += clamp(aim - x, -mv, mv); const danger = S.lowY > 330 || S.balls.length > 7; const flip = S.gauge >= 100 && (k > .6 ? danger && S.lowY > 60 || S.bosses.length > 0 : full > 5); return { x, fire: true, flip };
  };
}
const gauss = q => (q() + q() + q() - 1.5) * .95;
function low(S) { let b = null, m = -1e9; for (const z of S.blocks) { if (z.dead || z.k === 'stone' || z.k === 'pocket') continue; const s = z.y + (z.B ? 150 : 0) + (['medic', 'drum', 'thief', 'mama'].includes(z.k) ? 60 : 0); if (z.y > -20 && s > m) { m = s; b = z; } } return b; }
// выбор карты: seed случайный (для честной статистики) или разумный
export function cardBot(S, q, smart = 0) { const c = S.choice.cards; let i = Math.floor(q() * 3); if (q() < smart) { let m = -1; c.forEach((x, j) => { const s = (x.q || 0) * 2 + (x.t === 'lv' ? S.drum.ch.filter(t => t === x.id).length * .7 : x.t === 'ball' ? .4 : 1) + q(); if (s > m) { m = s; i = j; } }); } pick(S, i, Math.floor(q() * 6)); }

// пошаговый бот: перебирает углы, считает пользу первого пути
export function turnAim(S, q, skill = .5) {
  const N = 14 + Math.round(50 * skill); let best = 0, bs = -1e9; const g = S.level?.goal;
  for (let i = 0; i < N; i++) { const a = -1.3 + 2.6 * (i + .5) / N, s = score(S, a, g) * (1 + (q() - .5) * (1.1 - skill)); if (s > bs) { bs = s; best = a; } } return best + gauss(q) * .05 * (1 - skill);
}
function score(S, a, g) {
  const { pts } = trace(S, S.pad.x, a, 5 + 6, 4200); let s = 0; const seen = {}; let n = 0;
  for (let i = 2; i < pts.length; i += 2) { const x = pts[i], y = pts[i + 1]; for (const b of S.blocks) { if (b.dead) continue; const d = Math.hypot(b.x - x, b.y - y); if (d < b.hx * 1.42 + 14 && !seen[b.id + '_' + i]) { seen[b.id + '_' + i] = 1; let v = 1 + b.y / 420; if (g === 'keys') v = b.k === 'key' ? 6 : .5; if (g === 'bubble') v = b.k === 'bubble' ? 9 : .6; if (g === 'pocket') v = b.k === 'pocket' ? 14 : .3; if (g === 'sleep' && b.k === 'sleep') v = -7; if (b.k === 'stone') v = 0; if (b.k === 'bomb') v += .6; s += v; n++; break; } } } return s;
}
export function turnBot(o = {}) { const k = o.skill ?? .5, q = rng(o.seed || 1), mv = rushBot({ skill: k * .9, seed: (o.seed || 1) + 7, catch: o.catch }); return (S, dt) => { if (S.phase === 'aim') { fire(S, turnAim(S, q, k)); return {}; } const i = mv(S, dt); i.fire = false; i.flip = S.gauge >= 100 && S.phase === 'fly' && S.flyT > .8; return i; }; }
