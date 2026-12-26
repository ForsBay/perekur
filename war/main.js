// «Стикария»: загрузка, переходы между экранами, отладка. Бой в fight.js, меню в ui.js, симуляция в logic.js
import * as C from '../lib/core.js';
import { BATTLES, REGIONS } from './content.js';
import * as M from './meta.js';
import { Render } from './render.js';
import { Fight } from './fight.js';
import { makeUi } from './ui.js';
import { makeBot } from './bot.js';
const art = {}, V = '';
const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(u)); i.src = u; });
const bgs = new Map();
const need = (api, l) => Promise.all(l.filter(n => !art[n]).map(async n => { art[n] = await api.atlas(n); }));
const needs = c => [...(c.region || c.i > 5 || c.type === 'night' || c.type === 'puzzle' ? ['beasts'] : []), ...(c.boss ? [['blot', 'scissors', 'compass'].includes(c.boss) ? 'boss1' : 'boss2'] : []), ...(c.need || [])];

export default {
  id: 'war', music: 'war', css: { '--a': '#ffc83d', '--a2': '#f0641e', '--bg': '#1d1016', '--panel': '#38202a', '--panel2': '#4d2c39' },
  async load(api) {
    await need(api, ['own', 'own2', 'foe', 'gear', 'world', 'icons']); art.rig ||= await fetch('war/rig.json').then(r => r.json());
  },
  async start(api) {
    const S = await api.load(M.DEF()), G = { api, art, S, fight: null, render: new Render(api, art), fx: api.fx(620), M }; let last = 0;
    G.bg = async r => { const id = REGIONS[r].id; if (!bgs.has(id)) { for (const k of [...bgs.keys()].slice(0, Math.max(0, bgs.size - 1))) bgs.delete(k); bgs.set(id, Promise.all(['sky', 'far', 'mid', 'ground'].map(l => img(`war/bg_${id}_${l}.webp`))).then(([sky, far, mid, ground]) => ({ sky, far, mid, ground }))); } return bgs.get(id); };
    G.enter = async (cfg, o = {}) => { if (G.busy) return; G.busy = true; try { const [b] = await Promise.all([G.bg(cfg.region || 0), need(api, needs(cfg))]); G.fight?.destroy(); G.fight = null; G.ui.clear(); G.render.setBg(b); G.render.warm(); api.music(cfg.type === 'boss' ? 'boss' : 'war'); api.pause(false); G.fight = new Fight(G, cfg, o); last = 0; } finally { G.busy = false; } return G.fight; };
    G.leave = () => { G.fight?.destroy(); G.fight = null; api.timeScale = 1; api.music('war'); api.intensity(.15); };
    G.ui = makeUi(G); G.ui.home();
    addEventListener('error', G.err = e => { G.lastErr = e.message; });
    const inst = {
      update(dt, rdt) { G.fight?.update(dt, rdt); }, draw(g, w, h, dt) { if (G.fight) G.fight.draw(g, w, h, dt); else G.ui.draw?.(g, w, h, dt); },
      resize() { G.fight?.resize(); G.ui.resize?.(); }, down(p) { G.fight ? G.fight.down(p) : G.ui.down(p); }, move(p) { G.fight?.move(p); }, up(p, c) { G.fight ? G.fight.up(p, c) : G.ui.up(p); }, key(c, d) { G.fight?.key(c, d); }, wheel(dy, dx) { G.fight?.wheel(dy, dx); },
      hover() { }, back() { return G.ui.back(); }, onpause(v) { if (!v) G.ui.resumed?.(); }, autopause() { if (G.fight && !G.fight.s.over && !api.paused) G.fight.pause(); }, stop() { removeEventListener('error', G.err); G.fight?.save?.(); G.fight?.destroy(); G.fight = null; },
      get state() { return G.fight?.s; }, G,
      debug: {
        battle: (i, d = 0) => G.ui.start({ kind: 'camp', i, d }), start: k => G.ui.start(k), marks: (n = 5000, w = 100) => { S.marks += n; S.wax += w; api.put(); G.ui.refresh?.(); }, win: () => { const s = G.fight.s; s.over = { win: true, why: 'statue', t: s.t }; s.ev.push({ t: 'over', win: true, why: 'statue' }); },
        upto: n => { for (let i = 0; i < n; i++) S.st[0][i] = 7; api.put(); G.ui.refresh?.(); }, bot: (k = .55, o = {}) => { G.fight.bot = k ? makeBot(k, o) : null; }, reset: () => { Object.assign(S, M.DEF()); api.put(); G.ui.home(); }, give: (g = 1000, i = 100) => { const T = G.fight.s.T[0]; T.gold += g; T.ink += i; }, typical: async n => { for (let i = 0; i < n; i++) S.st[0][i] = 3; S.marks += n * 260; api.put(); },
      },
    };
    return inst;
  },
};
