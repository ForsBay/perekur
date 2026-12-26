// Боссы «Рикошета»: повадки, фазы, предупреждения. Часть босса — обычный блок с полем B
import { clamp } from '../lib/core.js';
import { W, CELL, PADY, LINE, BOSSES, colX } from './content.js';
import { ev, mk, hurt, freeze, startFlip, newBall, kill } from './logic.js';
const TAU = Math.PI * 2;
const parts = (S, B) => S.blocks.filter(b => b.B === B && !b.dead);
const part = (S, B, x, y, hp, o) => { const b = mk(S, 'boss', x, y, hp, { B, inv: 0 }); Object.assign(b, o); if (o.r) { b.sh = 0; b.hx = b.hy = o.r * .95; b.cr = o.r * .42; } return b; };
export const bossHpNow = (S, B) => { let n = 0; for (const b of S.blocks) if (b.B === B && !b.dead && !b.fake) n += Math.max(0, b.hp) + (b.rest || 0); return n; };

export function bossSpawn(S, k, hp, w) {
  const D = BOSSES[k], h = hp * D.hp, two = S.bosses.length, B = { id: S.nid++, k, x: W / 2 + (two ? 70 : 0), y: -90, t: 0, w, ph: 1, max: h, mhp: hp / 44, arcs: [], enter: 1.6, act: 0, cd: 2.5, n: 0, back: 0, hist: [], vul: 1, wind: 0, dir: two ? -1 : 1, home: 150 }; S.bosses.push(B);
  if (k === 'king') { B.max = h; part(S, B, B.x, -90, h, { sh: 0, hx: 62, hy: 62, cr: 26, gen: 0, vx: 34 }); }
  else if (k === 'twins') { B.max = h * 2; part(S, B, B.x - 80, -90, h, { r: D.r, idx: 0 }); part(S, B, B.x + 80, -90, h, { r: D.r, idx: 1 }); B.sh = 0; }
  else if (k === 'doll') { B.max = h * 3.6; part(S, B, B.x, -90, h * 1.1, { r: D.r, lay: 0, rest: h * 2.5 }); }
  else part(S, B, B.x, -90, h, { r: D.r });
  if (k === 'mirror') B.arcs = [{ r: 72, th: 5, a: 0, s: 3.7, v: .95 }]; if (k === 'heart') B.arcs = [{ r: 76, th: 6, a: 0, s: 1.9, v: 1.1 }, { r: 76, th: 6, a: Math.PI, s: 1.9, v: 1.1 }];
  ev(S, 'boss', { k, n: D.n, d: D.d, hint: D.hint }); return B;
}
function minions(S, B, n, kind = 'cube', k = 1) { const cs = S.rnd.shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, n); for (const c of cs) { let y = -30; for (const b of S.blocks) if (!b.dead && !b.B && Math.abs(b.x - colX(c)) < 40 && b.y < y + CELL) y = b.y - CELL; mk(S, kind, colX(c), y, B.mhp * k, kind === 'doll' ? { st: 1 } : {}); } ev(S, 'summon', { k: B.k }); }
const phase = (S, B, n, s) => { if (B.ph >= n) return false; B.ph = n; ev(S, 'phase2', { k: B.k, n, x: B.x, y: B.y, s }); return true; };
const shove = (S, x, y, r, f, down) => { for (const q of S.balls) { const dx = q.x - x, dy = q.y - y, d = Math.hypot(dx, dy) || 1; if (d < r) { q.vx += dx / d * f * (1 - d / r); q.vy += down ? f * .8 : dy / d * f * (1 - d / r); } } };

export function bossTick(S, B, dt) {
  B.t += dt; const ps = parts(S, B), real = ps.filter(b => !b.fake), fr = real[0]?.fz > 0 ? .5 : 1; if (!real.length) { B.dead = 1; for (const b of ps) b.dead = true; return; }
  const hp = bossHpNow(S, B) / B.max; B.hpk = hp;
  if (B.enter > 0) { B.enter -= dt; B.y += (B.home - B.y) * (1 - Math.exp(-4 * dt)); for (const b of ps) { b.y = B.y; b.inv = .05; } if (B.enter > 0) return; }
  if (B.back > 0) { B.back -= dt; B.y += (B.home - B.y) * (1 - Math.exp(-5 * dt)); } else B.y += (S.flipT > 0 ? 0 : S.slowT > 0 ? 1.6 : 6.2) * dt * fr * (1 + 1.6 * (S.rage || 0));
  let low = 0; for (const b of real) low = Math.max(low, b.y + b.hy); if (low > LINE && B.back <= 0) { S.breach = 1; B.back = 1.6; }
  if (S.push > 0) B.y = Math.max(B.home, B.y - 60 * dt / (1 + 1.5 * (S.rage || 0))); const speed = 1 + (B.ph - 1) * .3;
  for (const a of B.arcs) a.a = (a.a + a.v * dt * fr * (S.slowT > 0 ? .4 : 1)) % TAU; if (B.act > 0) B.act -= dt; B.cd -= dt * fr;
  switch (B.k) {
    case 'king': { for (const b of real) { b.vx = b.vx || 34; b.x += b.vx * dt * fr * speed; const m = b.hx + 4; if (b.x < m) { b.x = m; b.vx = Math.abs(b.vx); } if (b.x > W - m) { b.x = W - m; b.vx = -Math.abs(b.vx); } b.oy = b.oy || 0; b.y = B.y + b.oy; for (const c of real) if (c !== b && Math.abs(c.x - b.x) < (b.hx + c.hx) && Math.abs(c.y - b.y) < b.hy + c.hy) { const s = b.x < c.x ? -1 : 1; b.x += s * 40 * dt; b.vx = s * Math.abs(b.vx); }
        if (b.gen < 2 && b.hp < b.max * .5) { for (const s of [-1, 1]) { const z = b.gen ? .62 : .72, c = part(S, B, clamp(b.x + s * b.hx * .55, 40, W - 40), b.y, b.hp / 2, { sh: 0, hx: b.hx * z, hy: b.hy * z, cr: b.cr * z, gen: b.gen + 1, vx: s * (52 + 16 * b.gen), oy: (b.oy || 0) + s * 16 * (b.gen + 1), inv: .25 }); c.max = c.hp; } b.dead = true; ev(S, 'split', { x: b.x, y: b.y, id: b.id }); phase(S, B, b.gen + 2); } }
      if (B.cd <= .55 && !B.wind) { B.wind = 1; ev(S, 'windup', { k: B.k, x: B.x, y: B.y }); } if (B.cd <= 0) { B.wind = 0; B.cd = 4.6 / speed; B.act = .3; B.n++; for (const b of real) shove(S, b.x, b.y, 190, 420, true); ev(S, 'slam', { x: real[0].x, y: real[0].y + real[0].hy }); if (S.blocks.length < 26) minions(S, B, B.ph + 1); } break; }
    case 'juggler': { const b = real[0]; B.x = W / 2 + Math.sin(B.t * .8 * speed) * (W / 2 - 80); b.x = B.x; b.y = B.y; b.held = b.held || null; if (hp < .5) phase(S, B, 2, 'Теперь по два'); if (B.gcd > 0) B.gcd -= dt;
      if (B.cd <= .5 && !B.wind && b.held?.length) { B.wind = 1; ev(S, 'windup', { k: B.k, x: b.x, y: b.y }); } if (B.cd <= 0) { B.wind = 0; B.cd = 2.3 / speed; for (let i = 0; i < B.ph && b.held?.length; i++) { const h = b.held.pop(), q = newBall(S, h.ty, b.x + (i ? 40 : -40), b.y + 30, 0, { rx: h.rx, heat: 1, foe: 1, cat: h.cat }); if (q) { q.vx = (S.rnd() - .5) * 420; q.vy = 330; ev(S, 'throw', { x: q.x, y: q.y }); } } if (b.held && !b.held.length) b.held = null; if (++B.n % 4 === 0 && S.blocks.length < 20) minions(S, B, 3, 'hop'); } break; }
    case 'mirror': { const b = real[0]; B.x = W / 2 + Math.sin(B.t * .55) * (W / 2 - 100); b.x = B.x; b.y = B.y; if (hp < .62 && phase(S, B, 2, 'Два кольца')) B.arcs = [{ r: 62, th: 5, a: 0, s: 3.1, v: 1.2 }, { r: 82, th: 5, a: 2, s: 2.6, v: -1 }];
      if (hp < .3 && phase(S, B, 3, 'Отражения')) B.cd = .1; if (B.cd <= 0) { B.cd = B.ph === 3 ? 6 : 5; if (B.ph === 3) { for (const s of [-1, 1]) if (ps.filter(z => z.fake).length < 2) part(S, B, B.x + s * 120, B.y, 1, { r: 40, fake: 1, ofs: s * 125, inv: .3 }); ev(S, 'decoy', { x: B.x, y: B.y }); } else minions(S, B, 3, 'mirror', .8); } for (const f of ps) if (f.fake) { f.x = clamp(B.x + f.ofs * Math.cos(B.t * .9), 42, W - 42); f.y = B.y + Math.sin(B.t * 1.7 + f.ofs) * 26; } break; }
    case 'drummer': { const b = real[0], per = B.ph > 1 ? 1.95 : 2.6; B.x = W / 2 + Math.sin(B.t * .5) * 70; b.x = B.x; b.y = B.y; if (hp < .5) phase(S, B, 2, 'Соло'); if (B.cd <= .8 && !B.wind) { B.wind = 1; B.vul = 2; ev(S, 'windup', { k: B.k, x: b.x, y: b.y }); } if (B.cd <= 0) { B.wind = 0; B.vul = 1; B.cd = per; B.act = .25; B.n++; shove(S, b.x, b.y, 330, 360, true); for (const c of S.blocks) if (!c.dead && !c.B && free(S, c.x, c.y + 30, c)) c.y += 24; ev(S, 'slam', { x: b.x, y: b.y + b.hy }); if (B.n % 3 === 1 && S.blocks.length < 30) minions(S, B, B.ph > 1 ? 6 : 5, 'cube', .8); } break; }
    case 'clock': { const b = real[0]; B.x = W / 2 + Math.sin(B.t * .4) * 60; b.x = B.x; b.y = B.y; B.ht = (B.ht || 0) - dt; if (B.ht <= 0) { B.ht = .5; B.hist.push(b.hp); if (B.hist.length > 12) B.hist.shift(); } if (hp < .55 && phase(S, B, 2, 'Время вязнет')) S.slowZone = { x: b.x, y: b.y, r: 130 }; if (S.slowZone) { S.slowZone.x = b.x; S.slowZone.y = b.y; }
      if (B.stunT > 0) { B.stunT -= dt; B.vul = 1.6; if (B.stunT <= 0) B.vul = 1; } if (B.wind) { B.wind -= dt; if (B.got > b.max * .045) { B.wind = 0; B.cd = 8.5; B.stunT = 2.4; ev(S, 'interrupt', { x: b.x, y: b.y }); } else if (B.wind <= 0) { B.wind = 0; B.cd = 8.5; const o = B.hist[0] ?? b.hp; const up = Math.min(o, b.hp + b.max * .16) - b.hp; b.hp = Math.min(b.max, b.hp + Math.max(0, up)); ev(S, 'rewind', { x: b.x, y: b.y, n: up }); if (S.blocks.length < 26) minions(S, B, 5); } } else if (B.cd <= 0) { B.wind = 2.4; B.got = 0; ev(S, 'windup', { k: B.k, x: b.x, y: b.y }); } break; }
    case 'twins': { const two = real.length > 1; for (const b of real) { const s = b.idx ? 1 : -1, a = B.t * .7; b.x = clamp(W / 2 + Math.cos(a + (s > 0 ? 0 : Math.PI)) * (two ? 110 : 90), 50, W - 50); b.y = B.y + Math.sin(a + (s > 0 ? 0 : Math.PI)) * 34; b.guard = two && B.sh === b.idx ? 1 : 0; } B.x = W / 2; if (two) { B.rev = 0; if (B.cd <= 0) { B.cd = 4; B.sh = 1 - B.sh; ev(S, 'swap', { x: B.x, y: B.y }); if (++B.n % 3 === 0 && S.blocks.length < 22) minions(S, B, 4); } } else { if (!B.rev) { B.rev = 6; ev(S, 'revive0', { x: real[0].x, y: real[0].y }); phase(S, B, 2, 'Добей второго'); } B.rev -= dt; if (B.rev <= 0) { B.rev = 0; const o = real[0], c = part(S, B, W / 2, B.y, B.max / 2 * .38, { r: BOSSES.twins.r, idx: 1 - o.idx, inv: .4 }); ev(S, 'revive', { x: c.x, y: c.y, id: c.id }); B.cd = 4; B.sh = c.idx; } } break; }
    case 'doll': { const b = real[0], sp = [.5, 1.1, .8, 1.6][b.lay], am = [70, 120, 110, 150][b.lay]; B.x = W / 2 + Math.sin(B.t * sp) * Math.min(am, W / 2 - b.hx - 6); b.x = B.x; b.y = B.y + (b.lay === 1 || b.lay === 3 ? -Math.abs(Math.sin(B.t * 3.4)) * 26 : 0); if (b.lay === 2) { const p = B.t % 3.4; b.off = p > 2.1 ? 1 : 0; } else b.off = 0; if (B.cd <= 0) { B.cd = 5; if (S.blocks.length < 22) minions(S, B, 2 + b.lay, b.lay % 2 ? 'hop' : 'doll', .7); } break; }
    case 'heart': { const b = real[0]; B.x = W / 2 + Math.sin(B.t * .35) * 40; b.x = B.x; b.y = B.y; const per = B.ph > 1 ? .9 : 1.15; B.bt = (B.bt || 0) + dt * fr; if (B.bt >= per) { B.bt = 0; B.act = .28; shove(S, b.x, b.y, 200, 200 + 60 * B.ph); ev(S, 'pulse', { x: b.x, y: b.y }); } const w = B.ph > 1 ? 46 : 30, k = .5 - .5 * Math.cos(B.t * .8); S.L = w * k; S.R = W - w * k; for (const q of S.balls) q.x = clamp(q.x, S.L + q.r, S.R - q.r);
      if (hp < .62 && phase(S, B, 2, 'Клапаны быстрее')) for (const a of B.arcs) a.v = -1.7; if (hp < .32 && phase(S, B, 3, 'Сердце открыто')) { B.cd = .1; B.open = 0; }
      if (B.cd <= 0) { B.cd = B.ph === 3 ? 7 : 4.5; if (B.ph === 3) { B.open = 3.6; B.vul = 1.5; B.keep = B.arcs; B.arcs = []; ev(S, 'open', { x: b.x, y: b.y }); if (S.flipT <= 0 && ++B.n % 2 === 0) startFlip(S, true); } else if (S.blocks.length < 24) minions(S, B, 3 + B.ph, S.rnd() < .5 ? 'chick' : 'hop', .7); } if (B.open > 0) { B.open -= dt; if (B.open <= 0) { B.vul = 1; B.arcs = B.keep || []; } } break; }
  }
}
const free = (S, x, y, me) => y < LINE - 40 && !S.blocks.some(b => b !== me && !b.dead && !b.B && Math.abs(b.x - x) < CELL * .6 && b.y > me.y && b.y - y < CELL * .8);

// урон по боссу: вернуть сколько пройдёт
export function bossHurt(S, b, d, src) {
  const B = b.B; if (b.fake) { b.dead = true; ev(S, 'poof', { x: b.x, y: b.y }); return 0; } if (b.guard) return d * .08; d *= B.vul; if (B.k === 'clock' && B.wind) B.got += d; if (B.k === 'clock' && b.fz > 0) d *= 1;
  if (B.k === 'doll' && b.lay < 3 && b.hp - d <= .5) { b.lay++; const r = b.rest, sh = [0, .33, .5, 1][b.lay]; b.hp = b.max = r * sh; b.rest = r * (1 - sh); b.hx = b.hy = [61, 50, 40, 30][b.lay]; b.cr = b.hx * .44; b.inv = .5; ev(S, 'shell', { x: b.x, y: b.y, lay: b.lay, id: b.id }); B.ph = b.lay + 1; return 0; } return d;
}
// 0 обычный удар, 1 отбит, 2 шарик забран
export function bossHit(S, b, q) {
  const B = b.B; if (b.guard) { ev(S, 'shield', { x: q.x, y: q.y, br: 0 }); return 1; } if (B.k === 'doll' && b.lay === 0 && q.heat < 1 && !q.pel) { hurt(S, b, S.dmg * q.m * .5, q.ty); ev(S, 'shield', { x: q.x, y: q.y, br: 0 }); return 1; }
  if (B.k === 'juggler' && !q.tmp && !q.foe && !(B.gcd > 0) && (b.held?.length || 0) < 2 + B.ph) { (b.held = b.held || []).push({ ty: q.ty, rx: q.rx, tmp: 0, cat: q.cat }); B.gcd = .8; q.gone = 2; ev(S, 'juggle', { x: b.x, y: b.y }); hurt(S, b, S.dmg * q.m * 1.2, q.ty); return 2; } return 0;
}
