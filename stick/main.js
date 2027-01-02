// «Стикария» в 3D: загрузка, переходы, отладка. gl.js движок, sim.js бой, fight.js экран боя, ui.js меню
import * as C from '../lib/core.js';
import { GL, vec } from './gl.js';
import { Fight } from './fight.js';
import { F, THEMES, U } from './content.js';
import { TEAM, pose, P } from './body.js';
import { body, steed, loadParts, PAL } from './model.js';
import { makeUi } from './ui.js';
import * as M from './meta.js';
import { css } from './hud.js';
export default {
  css: { '--bg': '#101522', '--panel': '#18223c', '--panel2': '#22304f', '--a': '#ffe08a', '--a2': '#f5a92c' }, music: 'war',
  async load(api) { this.parts = await loadParts(); this.S = M.fix(await api.load(M.DEF())); },
  async start(api) {
    const cv = C.h('canvas', { id: 'gl3', style: 'position:absolute;inset:0;width:100%;height:100%;display:block' }), S = this.S, src = this.parts; api.canvas.before(cv); api.canvas.style.opacity = 0; const G = { api, C, S, PC: matchMedia('(pointer:fine)').matches }; try { G.gl = new GL(cv, F, this.parts, PAL); } catch (e) { cv.remove(); api.canvas.style.opacity = ''; throw e; }
    // телефон может выгрузить видеопамять, пока приложение свёрнуто: собираем всё заново, бой не теряется
    cv.addEventListener('webglcontextrestored', () => { if (G.off) return; try { Object.assign(G.gl, new GL(cv, F, src, PAL), { lost: false, old: null, vGr: null, vGs: null }); const f = G.fight; G.gl.scene(f ? f.T : THEMES.meadow, f ? f.L : 110, Math.random); } catch (e) { console.error(e); } });
    const g = G.gl, pics = new Map(); g.scene(THEMES.meadow, 110, Math.random);
    // портрет бойца для кнопок рисует сам движок
    G.pic = (k, t, tier) => { const key = k + t + tier; let u = pics.get(key); if (u) return u; const T0 = g.T, K = U[k], b = K.s || 1, o = { id: 3, k, w: K.w, sh: K.sh || (k === 'sword' && tier > 2 ? 1 : 0), ride: K.ride, x: 0, y: 0, z: 0, yaw: .55, ph: .8, v: 0, s: 1, at: K.w === 'bow' ? .3 : k === 'sword' ? .28 : 0, dr: K.w === 'bow' ? .9 : 0, an: 0, tier }, h = K.ride ? 1.75 : 1.32; g.T = { ...THEMES.meadow, sun: [.5, .7, .8], fogD: 0 }; g.begin(); pose(o, 0); o.team = t; body(g, o, 1, 0); if (K.ride) steed(g, o, 0); const d = K.ride ? 5.4 : k === 'mage' ? 3.9 : 3.5; g.resize(Math.max(cv.width, 200), Math.max(cv.height, 256)); g.draw({ fov: .62, eye: [.5, h + .3, d], at: [.05, h - (K.ride ? .2 : .06), 0], up: [0, 1, 0], dist: 4 }, 0, 1, { W: 180, H: 230, clear: vec(t ? '#5a2430' : '#2c4f96') }); const c = document.createElement('canvas'); c.width = 180; c.height = 230; c.getContext('2d').drawImage(cv, 0, cv.height - 230, 180, 230, 0, 0, 180, 230); u = c.toDataURL('image/webp', .86); if (u.length < 99) u = c.toDataURL(); pics.set(key, u); g.T = T0; return u; };
    G.told = (k, q) => { if (q) return !!S.told[k]; if (!S.told[k]) { S.told[k] = 1; api.put(); } };
    G.enter = cfg => { G.fight?.destroy(); api.timeScale = 1; api.stop = api.slowT = 0; const f = G.fight = new Fight(G, cfg, cfg.o); f.resize(); cfg.init?.(f.s); return f; };
    G.play = mk => { G.maker = mk; G.ui.clear(); api.pause(false); const f = G.enter(mk()); G.res = 0; if (f.cfg.camp && f.cfg.i === 0 && !S.st[0][0]) G.teach(f); };
    // фон меню: две армии дерутся сами
    G.demo = () => { if (G.fight?.o.demo && G.fight.cfg.live) return; const l = Object.keys(THEMES), th = l[Math.min(4, Math.min(M.prog(S), 29) / 6 | 0)], A = { sword: 14, archer: 7, spear: 5, rider: 3, mage: 2, giant: 1 }; const c = M.brawl(A, A, th, 5); c.o = { demo: 1 }; c.live = 1; c.focus = 48; c.script = f => { const s = f.s, n = [0, 0]; for (const u of s.u) n[u.team]++; for (const t of [0, 1]) if (n[t] < 20) for (let i = 0; i < 8; i++) s.spawn(t, ['sword', 'sword', 'archer', 'spear', 'rider', 'mage', 'giant'][s.R() ** 1.5 * 7 | 0], { x: (s.R() - .5) * 22, z: t ? 78 + s.R() * 5 : 18 - s.R() * 5 }); for (const T of s.T) T.line = Math.min(T.line, 46); }; const f = G.enter(c); f.still = 1; f.t = 3; f.dist = f.d0; };
    G.look = th => { if (G.fight?.o.demo && !G.fight.cfg.live && G.fight.th === th) return; const c = { type: 'war', theme: th, seed: 5, L: 110, i: 3, o: { demo: 1 }, focus: 30, team: [{ gold: 0, inc: 0, units: { miner: 6, sword: 12, archer: 6 }, order: 'hold' }, { gold: 0, inc: 0, units: { miner: 4 } }] }; const f = G.enter(c); f.still = 2; f.t = 3; f.dist = f.d0 * 1.5; };
    G.teach = f => { const l = [[1.2, 'Копатели носят золото. Найми мечников и лучников', () => S.told.buy], [12, 'Когда армия готова, жми «В атаку»', s => s.T[0].order === 'atk'], [5, 'Нажми «Вселиться» и руби сам', s => s.ctl]]; let i = 0, t = 0; const o = f.cfg.script; f.cfg.script = (f, dt) => { o?.(f, dt); t += dt; const q = l[i]; if (!q || f.s.over) return; if (q[2](f.s)) { i++; t = 0; f.hud.tp?.remove(); return; } if (t > q[0] && !f.hud.tp?.isConnected && !f.s.ctl) f.hud.tip(q[1], 6000); }; };
    G.pause = () => G.ui.pause(); G.old = () => api.open('war'); G.ui = makeUi(G); G.ui.home();
    const inst = {
      G, get S() { return G.fight?.s; }, get fight() { return G.fight; },
      update(dt, r) { const f = G.fight; if (!f) return; f.update(dt, r); if (f.end > 3.4 && !G.res && !f.o.demo) { G.res = 1; G.ui.result(f); } }, draw(q, w, h, dt) { G.fight?.draw(dt); }, resize() { G.fight?.resize(); G.ui.resize(); },
      down(p) { if (!G.fight?.o.demo) G.fight?.down(p); }, move(p) { if (!G.fight?.o.demo) G.fight?.move(p); }, up(p, c) { if (!G.fight?.o.demo) G.fight?.up(p, c); }, hover(p) { G.fight?.hover(p); }, key(c, d) { if (!G.fight?.o.demo) G.fight?.keys(c, d); }, wheel(d) { if (!G.fight?.o.demo) G.fight?.wheel(d); },
      back() { if (G.fight && !G.fight.o.demo && !G.fight.s.over) { G.ui.pause(); return true; } return G.ui.back(); }, autopause() { if (G.fight && !G.fight.o.demo && !G.fight.s.over) G.ui.pause(); }, stop() { G.off = 1; G.fight?.destroy(); G.gl.destroy(); cv.remove(); G.css.remove(); api.canvas.style.opacity = ''; },
      debug: { enter: c => { G.ui.clear(); return G.enter(c); }, battle: (i, d = 0) => { G.play(() => M.battle(S, i, d)); return G.fight; }, upto: n => { for (let i = 0; i < n; i++) S.st[0][i] = 3; }, md: n => { S.md += n; }, M, S, ui: G.ui, endless: () => G.play(() => M.endless(S)) },
    }; return inst;
  },
};
