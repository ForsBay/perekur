// Мир из зерна: полосы 40×15 м, плотность по клеткам 0,5 м. В сохранении только вырытое (биты по строкам) и взятое
import { Q, NX, W, SH, SR, SPL, LAYERS, ORES, FOES, PLANETS, VK } from './content.js';
import { cavesFor } from './caves.js';
import { rng, clamp } from '../lib/core.js';
export const N = NX * SR, STEEL = 3, HARD = 2, SOFT = 1;
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', BA = Object.fromEntries([...AB].map((c, i) => [c, i]));
export const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 982451653); h = Math.imul(h ^ h >>> 13, 1274126177); h = Math.imul(h ^ h >>> 15, 1911520717); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

// биты → короткая строка: строка ряда вычитается из предыдущей, дальше длины серий
export function packBits(b) {
  let out = '', run = 0, cur = 0; const put = n => { out += n < 60 ? AB[n] : AB[60 + (n >> 12)] + AB[n >> 6 & 63] + AB[n & 63]; };
  for (let i = 0; i < N; i++) { const v = b[i] ^ (i >= NX ? b[i - NX] : 0); if (v === cur) run++; else { put(run); run = 1; cur = v; } } if (cur) put(run); return out;
}
export function unpackBits(s) {
  const b = new Uint8Array(N); let i = 0, cur = 0, k = 0; while (k < s.length && i < N) { let n = BA[s[k++]]; if (n >= 60) { n = (n - 60 << 12) + (BA[s[k]] << 6) + BA[s[k + 1]]; k += 2; } if (cur) for (let j = 0; j < n && i + j < N; j++) b[i + j] = 1; i += n; cur ^= 1; }
  for (let j = NX; j < N; j++) b[j] ^= b[j - NX]; return b;
}
const packTk = t => { let s = ''; for (let i = 0; i < t.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) if (t[i + k]) v |= 1 << k; s += AB[v]; } return s.replace(/A+$/, ''); };

export class World {
  constructor(planet, save) {                          // save: {seed, beat, open, s:{номер:[вырыто, взято, удар]}}
    this.P = PLANETS[planet]; this.S = save; this.seed = save.seed; this.st = new Map(); this.grow = []; this.dirty = []; this.track = false; this.last = null; this.nug = 1;
  }
  layerOf(i) { const li = Math.floor(i / SPL), n = this.P.ty.length; return li < n ? { li, ty: this.P.ty[li], tier: this.P.tier[li] } : { li, ty: [1, 3, 5, 4, 6, 2, 0, 7][(li - n) % 8], tier: Math.max(8, this.P.tier[n - 1] + 1) + li - n }; }
  at(y) { return this.strip(Math.max(0, Math.floor(y / SH))); }
  strip(i) { if (this.last && this.last.i === i) return this.last; let s = this.st.get(i); if (!s) this.st.set(i, s = this.gen(i)); return this.last = s; }
  // ---- доступ к клеткам
  dens(cx, cy) { if (cx < 0 || cx >= NX) return 255; if (cy < 0) return 0; const i = Math.floor(cy / SR); return this.strip(i).d[(cy - i * SR) * NX + cx]; }
  solid(cx, cy) { return this.dens(cx, cy) >= 128; }
  mat(cx, cy) { if (cx < 0 || cx >= NX) return STEEL; if (cy < 0) return 0; const i = Math.floor(cy / SR); return this.strip(i).m[(cy - i * SR) * NX + cx]; }
  solidAt(x, y) { return this.solid(Math.floor(x / Q), Math.floor(y / Q)); }
  touch(x0, y0, x1, y1) { if (this.track) this.dirty.push([x0, y0, x1, y1]); }

  gen(i) {
    const L = this.layerOf(i), { ty, tier, li } = L, D = LAYERS[ty], P = this.P, k = i % SPL, y0 = i * SH, sd = this.seed + li * 7919, R = rng(this.seed * 31 + i * 7877 + 17), d = new Uint8Array(N), m = new Uint8Array(N), blk = [], o = [];
    const st = { i, ty, tier, li, k, d, m, o, L: null, frac: k / SPL, last: li >= P.ty.length }, cave = D.cave + (P.cave || 0), T = .745 - .5 * cave, [fx, fy] = [[.13, .17], [.12, .14], [.20, .09], [.07, .24], [.15, .15], [.13, .13], [.16, .16], [.14, .12]][ty];
    const arena = k === SPL - 1 && !st.last, station = k === 0 && i > 0;
    for (let r = 0; r < SR; r++) for (let c = 0; c < NX; c++) {
      const x = (c + .5) * Q, y = y0 + (r + .5) * Q, n = vn(x * fx, y * fy, sd) * .64 + vn(x * fx * 2.5, y * fy * 2.4, sd + 5) * .36, e = Math.min(x, W - x, i === 0 ? y - 4 : 9), q = r * NX + c; let v = 128 + (T - n) * 1100 + (e < 1.6 ? (1.6 - e) * 200 : 0);
      if (arena) { const a = Math.hypot((x - 20) / 15.5, (y - y0 - 6.7) / 5.4), b = vn(x * .5, y * .5, sd + 9) * .22; v = 128 + (a + b - 1.02) * 900; }
      if (station) { const a = Math.max(Math.abs(x - 20) - 6, Math.abs(y - y0 - 3.7) - 2.1, 0) - .9; v = Math.min(v, 128 + a * 400); if (a < 1.2 && a > 0) v = Math.max(v, 128 + a * 400); }
      if (i === 0) { const a = Math.max(Math.abs(x - 20) - .55, y - 2.4) - .45; v = Math.min(v, 128 + a * 500); }
      d[q] = clamp(v, 0, 255); const h = vn(x * .19 + 70, y * .21, sd + 3); m[q] = h > .715 ? HARD : h < .25 ? SOFT : 0; if (c < 1 || c >= NX - 1) { d[q] = 255; m[q] = STEEL; }
      if (arena && r >= SR - 3) { d[q] = 255; m[q] = STEEL; }
    }
    const put = (kd, x, y, ex) => { const e = { id: o.length, k: kd, x, y, st, ...ex }; o.push(e); return e; }, free = (x, y, r) => blk.every(b => x < b[0] - r || x > b[2] + r || y < b[1] - r || y > b[3] + r);
    if (arena) blk.push([0, 0, 40, 15]); if (station) blk.push([12, 0, 28, 8]); if (i === 0) blk.push([17, 0, 23, 4]);
    // заготовки
    const place = (cv, x, y) => {
      blk.push([x, y, x + cv.w, y + cv.h]); const grp = [], fl = cv.rows.join('').match(/[zs]/g) ? R.int(0, 9) : 0; let mi = 0;
      cv.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
        if (ch === ' ') return; const solid = '#HX=ooOGgBD'.includes(ch), mt = ch === 'H' ? HARD : ch === 'X' || ch === 'D' ? STEEL : ch === '=' ? SOFT : 0;
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const q = ((y + ry) * 2 + a) * NX + (x + rx) * 2 + b; d[q] = solid ? 255 : 0; m[q] = mt; if (ch === 'L') (st.L ||= new Uint8Array(N))[q] = 8; }
        const X = x + rx + .5, Y = y0 + y + ry + .5, com = ORES[Math.min(7, tier) * 2], ore = (t, big) => put(big ? 'nug' : 'ore', X, Y, { t, r: big ? .85 : .46 });
        if (ch === 'o') ore(com.i); else if (ch === 'O') ore(com.i + 1); else if (ch === 'G') ore(R.chance(.35) ? com.i + 1 : com.i, 1); else if (ch === 'C') put('cr', X, Y + .1, { r: .6, up: d[Math.max(0, (y + ry) * 2 - 1) * NX + (x + rx) * 2] >= 128 && ry > 0 ? 1 : 0 });
        else if ('cAFRMwTgBu*'.includes(ch)) put({ c: 'chest', A: 'art', F: 'fuel', R: 'rep', M: 'mer', w: 'nest', T: 'spike', g: 'gas', B: 'boul', u: 'vent', '*': 'gear' }[ch], X, Y, { r: ch === '*' ? 1.05 : ch === 'g' ? .7 : ch === 'B' ? .65 : .55, a: li * 5 + VK.indexOf(k) });
        else if ('123'.includes(ch)) put('foe', X, Y, { f: D.en[Math.min(D.en.length, +ch) - 1], r: .5 });
        else if ('btDzsr><^v'.includes(ch)) { const e = put({ b: 'btn', t: 'btn', D: 'door', z: 'mir', s: 'mir', r: 'recv' }[ch] || 'emit', X, Y, { r: .5, g: grp, tm: ch === 't' ? 7 : 0, o: ch === 'z' ? 1 : 0 }); if (e.k === 'mir') { if (mi++ === fl % 2) e.o ^= 1; } if (e.k === 'emit') { e.dx = ch === '>' ? 1 : ch === '<' ? -1 : 0; e.dy = ch === 'v' ? 1 : ch === '^' ? -1 : 0; } grp.push(e); }
      })); if (cv.flag === 'merchant') st.mer = 1;
    };
    const tryPlace = cv => { for (let n = 0; n < 14; n++) { const x = R.int(2, W - cv.w - 2), y = R.int(1, SH - cv.h - 1); if (blk.every(b => x + cv.w < b[0] || x > b[2] + 1 || y + cv.h < b[1] || y > b[3] + 1)) { place(cv, x, y); return true; } } return false; };
    if (!arena && i > 0) {
      const V = VK.indexOf(k); if (V >= 0) { const l = cavesFor(ty, 'vault'); for (let n = 0; n < 4; n++) if (tryPlace(l[(V + li + n) % l.length])) break; } if (k === 11) tryPlace(cavesFor(ty, 'merchant')[0]); if (k === 7 && ty) tryPlace(cavesFor(ty, 'farm')[0]);
      const l = cavesFor(ty); if (l.length && R.chance(V >= 0 ? .35 : .85)) { tryPlace(l[(i * 5 + (this.seed & 7)) % l.length]); if (R.chance(.35)) tryPlace(R.pick(l)); }
      if (li < 8 && [4, 10, 16].includes(k)) for (let n = 0; n < 30; n++) { const x = R.range(4, 36), y = R.range(2.5, 12.5); if (free(x, y, .6)) { this.hole(d, m, x, y, 1.1); put('note', x, y0 + y + .5, { r: .5, a: li * 3 + (k - 4) / 6 }); blk.push([x - 1.5, y - 1.5, x + 1.5, y + 1.5]); break; } }
    }
    // жилы, самородки, друзы
    if (!arena) {
      const t0 = Math.min(7, tier) * 2, prev = t0 > 1 ? t0 - 2 : 0, pick = () => { const r = R(); return r < .60 ? t0 : r < .82 + k * .004 ? t0 + 1 : r < .93 ? prev : prev + 1; }, sol = (x, y) => { const c = Math.floor(x / Q), r = Math.floor(y / Q); return c > 1 && c < NX - 2 && r >= 0 && r < SR && d[r * NX + c] >= 200 && m[r * NX + c] !== STEEL; }, far = (x, y, g) => o.every(e => Math.hypot(e.x - x, e.y - y0 - y) > g);
      const veins = 2 + R.int(0, 1) + (k > 7 ? 1 : 0); for (let v = 0; v < veins; v++) { const t = pick(), n = R.int(4, t & 1 ? 5 : 7); let x = R.range(2, W - 2), y = R.range(i ? .5 : 5, SH - .5), a = R.range(-.4, 3.5); for (let j = 0; j < n; j++) { if (sol(x, y) && free(x, y, .3) && far(x, y, .8)) put('ore', x, y0 + y, { t, r: R.range(.38, .52), rich: 1 }); a += R.range(-.6, .6); x += Math.cos(a) * 1.02; y += Math.sin(a) * 1.02; } }
      for (let v = R.int(2, 4); v-- > 0;) { const x = R.range(1.5, W - 1.5), y = R.range(i ? .5 : 4, SH - .5); if (sol(x, y) && free(x, y, .3) && far(x, y, .9)) put('ore', x, y0 + y, { t: pick(), r: R.range(.36, .48) }); }
      if (R.chance(Math.min(.95, .30 * this.nug))) { const x = R.range(4, W - 4), y = R.range(3, SH - 2); if (sol(x, y) && free(x, y, .6) && far(x, y, 1.3)) put('nug', x, y0 + y, { t: R.chance(.3) ? t0 + 1 : t0, r: .85 }); }
      if (i === 0) [[20.5, 5.4, 0], [19.7, 7.2, 0], [20.6, 9, 0], [21.6, 11, 1], [22.2, 13, 0]].forEach(([x, y, t]) => far(x, y, .7) && put('ore', x, y, { t, r: .46, rich: 1 }));
      // опасности и находки в породе и пещерах
      const open = (x, y) => { const c = Math.floor(x / Q), r = Math.floor(y / Q); return c > 1 && c < NX - 2 && r > 0 && r < SR - 1 && d[r * NX + c] < 128; };
      const spot = f => { for (let n = 0; n < 40; n++) { const x = R.range(2, W - 2), y = R.range(i ? 1 : 6, SH - 1); if (free(x, y, .5) && f(x, y)) return [x, y]; } };
      if ([0, 1, 5].includes(ty)) for (let v = R.int(0, 2); v-- > 0;) { const p = spot((x, y) => sol(x, y) && sol(x, y - 1) && far(x, y, 1.4)); if (p) put('boul', p[0], y0 + p[1], { r: .68 }); }
      if ([1, 2, 5].includes(ty) && R.chance(.6)) { const p = spot((x, y) => sol(x, y) && far(x, y, 1.6)); if (p) put('gas', p[0], y0 + p[1], { r: .75 }); }
      if ([1, 3, 4].includes(ty)) for (let v = R.int(1, 4); v-- > 0;) { const p = spot((x, y) => open(x, y) && open(x, y + 1) && open(x, y + 2) && !open(x, y - .5)); if (p) put('spike', p[0], y0 + p[1], { r: .5 }); }
      if (R.chance(.45)) { const p = spot((x, y) => open(x, y) && !open(x, y + .5) && open(x, y - .6)); if (p) put('fuel', p[0], y0 + Math.floor(p[1] / Q) * Q + .1, { r: .5 }); }
      for (let v = R.int(ty === 4 ? 2 : 0, ty === 4 ? 5 : 2); v-- > 0;) { const p = spot((x, y) => open(x, y) && open(x, y - .7) && !open(x, y + .5)); if (p) put('cr', p[0], y0 + Math.floor(p[1] / Q) * Q + .3, { r: .6, up: 0 }); }
      if (ty === 5 && R.chance(.75)) { const p = spot((x, y) => sol(x, y) && far(x, y, 1.6)); if (p) { st.L ||= new Uint8Array(N); this.hole(d, m, p[0], p[1], 1.1, st.L); } }
      if (ty === 4 && R.chance(.4)) { const p = spot((x, y) => sol(x, y) && far(x, y, 1.4)); if (p) { const a = R.int(0, 3), e = put('emit', p[0], y0 + p[1], { r: .5, g: [], tm: 0, dx: [1, -1, 0, 0][a], dy: [0, 0, 1, -1][a] }); this.hole(d, m, p[0] + e.dx, p[1] + e.dy, .8); } }
      const cnt = i ? D.n * (P.foes || 1) * (.6 + R() * .9) : 1; for (let v = 0; v < Math.round(cnt); v++) { const f = R.pick(D.en), b = FOES[f].b, p = b === 'burrow' ? spot((x, y) => sol(x, y) && y > 3) : spot((x, y) => open(x, y) && (b !== 'snare' && b !== 'zap' || !open(x, y + .5))) || spot((x, y) => sol(x, y) && y > 3); if (!p) continue; if (sol(p[0], p[1]) && b !== 'burrow') this.hole(d, m, p[0], p[1], 1.15); for (let q = 0; q < (FOES[f].pack || 1); q++) put('foe', p[0] + q * .5, y0 + p[1] - q * .2, { f, r: .5 }); }
    }
    // «Охота»: гнёзда и добавочные твари идут своим жребием и в конец списка, чтобы номера взятого в старых сохранениях не сдвинулись
    const X = rng(this.seed * 57 + i * 3331 + 11), gone = []; if (!arena && !station && i > 0) {
      if ([4, 9, 13, 16].includes(k) && X.chance(.62)) for (let n = 0; n < 24; n++) { const x = X.range(8, 32), y = X.range(4.4, 10.4); if (!blk.every(b => x + 6 < b[0] || x - 6 > b[2] || y + 3.9 < b[1] || y - 3.9 > b[3])) continue; for (let r = 0; r < SR; r++) for (let c = 1; c < NX - 1; c++) { const a = Math.hypot(((c + .5) * Q - x) / 5.2, ((r + .5) * Q - y) / 3.1) + vn(c * .3, r * .3, sd + 21) * .16; if (a < 1.05) { d[r * NX + c] = 0; m[r * NX + c] = 0; } } for (const e of o) if (Math.hypot((e.x - x) / 5.2, (e.y - y0 - y) / 3.1) < 1.1) gone.push(e.id); put('den', x, y0 + y, { r: 5, lv: 1 + (k > 8) + (k > 12 && tier > 1) }); blk.push([x - 6, y - 4, x + 6, y + 4]); break; }
      const op = (x, y) => { const c = Math.floor(x / Q), r = Math.floor(y / Q); return c > 1 && c < NX - 2 && r > 0 && r < SR - 1 && d[r * NX + c] < 128; }, cnt = Math.round(D.xn * (P.foes ? 1.4 : 1) * (.5 + X()));
      for (let v = 0; v < cnt; v++) { const f = X.pick(D.xe), F = FOES[f], rock = F.b === 'mole' || F.b === 'burrow'; let p = null; for (let n = 0; n < 40 && !p; n++) { const x = X.range(2.5, W - 2.5), y = X.range(1, SH - 1); if (blk.every(b => x < b[0] || x > b[2] || y < b[1] || y > b[3]) && (rock ? !op(x, y) : op(x, y) && (F.b !== 'moth' || !op(x, y - .5)))) p = [x, y]; } if (!p) continue; for (let q = 0; q < (F.pack || 1); q++) put('foe', p[0] + (q - (F.pack || 1) / 2) * (F.b === 'moth' ? .55 : .35), y0 + p[1] + (F.b === 'moth' ? 0 : q % 2 * .3), { f, r: .5, xt: 1 }); }
    }
    if (arena || station) this.hatch(st);
    this.blur(d, m); st.g = d.slice(); st.dug = new Uint8Array(N); st.tk = new Uint8Array(o.length); st.lost = false;
    const sv = this.S.s[i]; if (sv) { st.dug = unpackBits(sv[0]); for (let c = 0; c < o.length; c++) if (BA[sv[1][c / 6 | 0]] >> c % 6 & 1) st.tk[c] = 1; const late = this.S.beat - sv[2]; if (late > 0) this.healStrip(st, 1 - (1 - .2 * (P.heal || 1)) ** late, sv[2], null, true); for (let q = 0; q < N; q++) if (st.dug[q]) d[q] = Math.min(d[q], 40); if (sv[0]) this.blur(d, m); }
    if (gone.length) { st.gone = new Set(gone); for (const q of gone) st.tk[q] = 1; } for (const e of o) { e.hp = 1; if (e.k === 'art') { const j = VK.indexOf(k); if (st.last || (this.S.art?.[li] || 0) >> j & 1) st.tk[e.id] = 1; } if (e.k === 'door' && !st.tk[e.id]) this.setDoor(e, true, st); if (e.k === 'door' && st.tk[e.id]) this.setDoor(e, false, st); }
    return st;
  }
  hole(d, m, x, y, r, lava) { for (let a = Math.floor((y - r) / Q); a <= (y + r) / Q; a++) for (let c = Math.floor((x - r) / Q); c <= (x + r) / Q; c++) if (a >= 0 && a < SR && c > 0 && c < NX - 1 && Math.hypot((c + .5) * Q - x, (a + .5) * Q - y) < r) { const q = a * NX + c; d[q] = 0; if (m[q] === STEEL) m[q] = 0; if (lava) lava[q] = 8; } }
  hatch(st) { const li = st.li - (st.k === 0 ? 1 : 0); if (!(this.S.open > li)) return; const a = st.k === 0 ? 0 : SR - 6, b = st.k === 0 ? 5 : SR; for (let r = a; r < b; r++) for (let c = 35; c < 45; c++) { const q = r * NX + c; st.d[q] = 0; st.m[q] = 0; } if (st.g) { st.g = st.d.slice(); this.touch(16, st.i * SH, 24, (st.i + 1) * SH); } }
  openHatch(li) { this.S.open = Math.max(this.S.open, li + 1); for (const s of [this.st.get(li * SPL + SPL - 1), this.st.get((li + 1) * SPL)]) if (s) this.hatch(s); }
  // сглаживание: клетка остаётся пустой или твёрдой, меняется только край
  blur(d, m) { const s = d.slice(); for (let r = 0; r < SR; r++) for (let c = 0; c < NX; c++) { let t = 0, n = 0; for (let a = Math.max(0, r - 1); a <= Math.min(SR - 1, r + 1); a++) for (let b = Math.max(0, c - 1); b <= Math.min(NX - 1, c + 1); b++) { const w = a === r && b === c ? 2 : 1; t += s[a * NX + b] * w; n += w; } const q = r * NX + c, v = t / n; d[q] = s[q] >= 128 ? Math.max(m[q] === STEEL ? 255 : 134, v) : Math.min(120, v); } }
  setDoor(e, shut, st = e.st) { const cx = Math.floor((e.x - .5) / Q + .01), cy = Math.floor((e.y - .5) / Q + .01) - st.i * SR; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const q = (cy + a) * NX + cx + b; st.d[q] = shut ? 255 : 0; st.m[q] = shut ? STEEL : 0; } e.open = !shut; this.touch(e.x - 1, e.y - 1, e.x + 1, e.y + 1); }

  // вырезать круг: возвращает {n: снято клеток, h: сумма твёрдости}
  carve(x, y, r, steel = false) {
    let n = 0, any = false; for (let cy = Math.floor((y - r - .5) / Q); cy <= (y + r + .5) / Q; cy++) { if (cy < 0) continue; const i = Math.floor(cy / SR), st = this.strip(i), a = (cy - i * SR) * NX; for (let cx = Math.max(1, Math.floor((x - r - .5) / Q)); cx <= Math.min(NX - 2, (x + r + .5) / Q); cx++) { const q = a + cx, v = st.d[q]; if (!v || st.m[q] === STEEL && !steel) continue; const t = 128 + (Math.hypot((cx + .5) * Q - x, (cy + .5) * Q - y) - r) * 256; if (t < v) { st.d[q] = t < 0 ? 0 : t; any = true; if (v >= 128 && t < 128) { n++; st.dug[q] = 1; st.ch = true; } } } }
    // одинокие крошки по краю выреза осыпаются: иначе трос цеплялся бы за невидимое
    if (n) for (let it = 0; it < 2; it++) { let k = 0; for (let cy = Math.max(1, Math.floor((y - r - .6) / Q)); cy <= (y + r + .6) / Q; cy++) for (let cx = Math.max(1, Math.floor((x - r - .6) / Q)); cx <= Math.min(NX - 2, (x + r + .6) / Q); cx++) { if (!this.solid(cx, cy) || this.solid(cx - 1, cy) + this.solid(cx + 1, cy) + this.solid(cx, cy - 1) + this.solid(cx, cy + 1) > 1) continue; const i = Math.floor(cy / SR), st = this.strip(i), q = (cy - i * SR) * NX + cx; if (st.m[q] === STEEL) continue; st.d[q] = 30; st.dug[q] = 1; st.ch = true; k++; } if (!k) break; n += k; }
    if (any) this.touch(x - r - 1, y - r - 1, x + r + 1, y + r + 1); return n;
  }
  // сопротивление впереди: доля твёрдых клеток в круге, средняя твёрдость, сталь
  probe(x, y, r) { let s = 0, n = 0, h = 0, steel = 0; for (let cy = Math.floor((y - r) / Q); cy <= (y + r) / Q; cy++) for (let cx = Math.floor((x - r) / Q); cx <= (x + r) / Q; cx++) { if (Math.hypot((cx + .5) * Q - x, (cy + .5) * Q - y) > r) continue; n++; if (this.solid(cx, cy)) { s++; const m = this.mat(cx, cy); if (m === STEEL) steel++; else h += m === HARD ? 2.1 : m === SOFT ? .55 : 1; } } return { f: n ? s / n : 0, h: s > steel ? h / (s - steel) : 1, steel, s }; }
  // вытолкнуть круг из породы
  push(x, y, r) { let hit = false; for (let it = 0; it < 3; it++) { let bx = 0, by = 0, bd = 0; for (let cy = Math.floor((y - r) / Q); cy <= (y + r) / Q; cy++) for (let cx = Math.floor((x - r) / Q); cx <= (x + r) / Q; cx++) { if (!this.solid(cx, cy)) continue; const nx = clamp(x, cx * Q, cx * Q + Q), ny = clamp(y, cy * Q, cy * Q + Q), dx = x - nx, dy = y - ny, l = Math.hypot(dx, dy); if (l >= r) continue; const p = r - l; if (p > bd) { bd = p; if (l > 1e-5) { bx = dx / l * p; by = dy / l * p; } else { bx = 0; by = -p; } } } if (!bd) break; x += bx; y += by; hit = true; } return [x, y, hit]; }

  // заживление одного удара по загруженным полосам; guard(x,y) не даёт зарасти у бура и троса
  heal(guard, y, near = 6) { this.S.beat++; const i0 = Math.floor(y / SH), p = .2 * (this.P.heal || 1); for (const st of this.st.values()) if (Math.abs(st.i - i0) <= near) this.healStrip(st, p, this.S.beat, guard, false); for (const [i] of this.st) if (Math.abs(i - i0) > near) this.drop(i); }
  healStrip(st, p, salt, guard, now) {
    let any = false; for (let by = 0; by < SR; by += 5) for (let bx = 0; bx < NX; bx += 5) {
      if (hash(bx + st.i * 97, by, this.seed + salt * 131) >= p) continue; const y0 = (st.i * SR + by) * Q, x0 = bx * Q; if (guard && guard(x0 + 1.25, y0 + 1.25, 2.2)) continue; any = true;
      for (let a = by; a < by + 5; a++) for (let c = bx; c < bx + 5; c++) { const q = a * NX + c; if (st.dug[q]) { st.ch = true; if (now) st.dug[q] = 0; else this.grow.push(st, q); } }
    }
    if (any || salt) for (const e of st.o) if (st.tk[e.id] && 'ore nug cr fuel foe boul gas spike den'.includes(e.k) && !st.gone?.has(e.id)) { if (hash(Math.floor(e.x / 2.5) * 5 + st.i * 97, Math.floor((e.y - st.i * SH) / 2.5) * 5, this.seed + salt * 131) < p && !(guard && guard(e.x, e.y, 2.2))) { st.tk[e.id] = 0; e.hp = 1; e.born = 1; e.live = null; st.ch = true; } }
  }
  growStep(dt, guard) { const g = this.grow; if (!g.length) return; const v = Math.max(1, 190 * dt | 0); let w = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < g.length; i += 2) { const st = g[i], q = g[i + 1]; if (!st.dug[q]) continue; const x = (q % NX + .5) * Q, y = (st.i * SR + Math.floor(q / NX) + .5) * Q; if (guard(x, y, 1.5)) { st.d[q] = Math.min(st.d[q], 60); continue; } const a = Math.min(st.g[q], st.d[q] + v); st.d[q] = a; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (a >= st.g[q]) { st.dug[q] = 0; st.ch = true; } else { g[w++] = st; g[w++] = q; } } g.length = w; if (x1 > x0) this.touch(x0 - 1, y0 - 1, x1 + 1, y1 + 1); }
  take(e) { e.st.tk[e.id] = 1; e.st.ch = true; }
  drop(i) { const s = this.st.get(i); if (!s) return; this.keep(s); this.st.delete(i); if (this.last === s) this.last = null; if (this.grow.length) { const g = this.grow; let w = 0; for (let k = 0; k < g.length; k += 2) if (g[k] !== s) { g[w++] = g[k]; g[w++] = g[k + 1]; } g.length = w; } }
  keep(s) { if (!s.ch && this.S.s[s.i]) { this.S.s[s.i][2] = this.S.beat; return; } if (!s.ch) return; this.S.s[s.i] = [packBits(s.dug), packTk(s.tk), this.S.beat]; s.ch = false; }
  // записать изменённое; старое, давно заросшее, выбрасывается
  save(max = 21000) { for (const s of this.st.values()) this.keep(s); const S = this.S.s; let n = 0; for (const i in S) { const r = S[i]; if (this.S.beat - r[2] > 9 || !r[0] && !r[1]) { if (!this.st.has(+i)) delete S[i]; else n += 10; } else n += r[0].length + r[1].length + 12; }
    if (n > max) { const ks = Object.keys(S).map(Number).filter(i => !this.st.has(i)).sort((a, b) => S[a][2] - S[b][2]); while (n > max && ks.length) { const i = ks.shift(); n -= S[i][0].length + S[i][1].length + 12; delete S[i]; } } return n; }

  // лава: стекает вниз и вширь по пустотам
  flow(i0, i1, f) { this.lt = (this.lt || 0) + 1;
    for (let i = i1; i >= i0; i--) { const st = this.st.get(i); if (!st?.L) continue; const L = st.L; let live = false; for (let r = SR - 1; r >= 0; r--) for (let c = 1; c < NX - 1; c++) { const q = r * NX + c; let a = L[q]; if (!a) continue; live = true; if (st.d[q] >= 128) continue; if (hash(q, this.lt, i) < .02 && !(a < 8 && r < 2)) { L[q] = --a; if (!a) continue; } let bl = st, bq = q + NX; if (r === SR - 1) { bl = this.strip(i + 1); bq = c; bl.L ||= new Uint8Array(N); } const bL = bl.L; if (bl.d[bq] < 128 && bL[bq] < 8) { const mv = Math.min(a, 8 - bL[bq], 4); bL[bq] += mv; L[q] -= mv; a -= mv; f?.(c, i * SR + r); } if (a > 1) { const s = (c + r + st.i) & 1 ? 1 : -1; for (const k of [s, -s]) { const n = q + k; if (st.d[n] < 128 && L[n] < L[q] - 1) { L[n]++; L[q]--; f?.(c, i * SR + r); } } } } if (!live) st.L = null; }
  }
  lava(x, y) { if (y < 0) return 0; const st = this.at(y); return st.L ? st.L[(Math.floor(y / Q) - st.i * SR) * NX + clamp(Math.floor(x / Q), 0, NX - 1)] : 0; }
}
export const newWorld = seed => ({ seed, beat: 0, open: 0, art: {}, s: {} });
