// «Стикария»: загрузка, переходы между экранами, отладка. Бой в fight.js, меню в ui.js, симуляция в logic.js
import * as C from '../lib/core.js';
import { BATTLES, REGIONS } from './content.js';
import * as M from './meta.js';
import { Render, sil } from './render.js';
import { Fight, rehearse } from './fight.js';
import { makeUi } from './ui.js';
import { makeBot } from './bot.js';
const art = {}, V = '';
const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(u)); i.src = u; });
const bgs = new Map();
const bitmap = async i => { try { return self.createImageBitmap ? await createImageBitmap(i) : i; } catch (e) { return i; } };       // распаковка в фоне, а не при первом рисовании
const wait = {}, need = (api, l) => Promise.all(l.filter(n => !art[n]).map(n => wait[n] ||= api.atlas(n).then(async a => { a.img = await bitmap(a.img); art[n] = a; }, e => { delete wait[n]; throw e; })));
const HUDI = ['gold', 'pop', 'pause', 'home', 'def', 'att', 'atk', 'spec', 'block', 'pen', 'lock', 'u_miner', 'u_scribe', 'u_sword', 'u_archer', 'u_shield', 'u_bomber', 'u_berserk', 'u_priest', 'u_mage', 'u_giant', 'f_wall', 'f_ring', 'f_charge', 'f_banner', 'f_bolt', 'f_vortex', 'f_trap'];
const tick = () => new Promise(ok => { let d = 0; const f = () => { if (!d) { d = 1; ok(); } }; requestAnimationFrame(f); setTimeout(f, 50); });
// бойцы лежат по одному файлу на вид: в памяти только те, кто есть в этом бою. Кого не хватило (подкрепление, босс ночи), догружает сам рендер
const ALWAYS = ['b_sword', 'b_miner', 'r_sword', 'r_miner'], CHIEF = 'r_mage'; let UN = null; art.u = {};
const unit = n => !UN?.u[n] ? null : wait['u' + n] ||= img(`war/u_${n}.webp`).then(bitmap).then(i => { const a = new C.Atlas(i, { scale: UN.scale, sprites: UN.u[n] }); a.w = sil(a, !UN.big.includes(n)); return art.u[n] = a; }).catch(e => { setTimeout(() => delete wait['u' + n], 1500); throw e; });
art.want = n => { unit(n)?.catch(() => 0); };
const names = (o, pre, l = new Set()) => { const w = v => { if (typeof v === 'string') { if (v === 'chief') l.add(CHIEF); else if (UN.u[pre + v]) l.add(pre + v); else if (UN.u[v]) l.add(v); } else if (Array.isArray(v)) v.forEach(w); else if (v && typeof v === 'object') for (const k in v) { w(k); if (typeof v[k] === 'object') w(v[k]); } }; w(o); return l; };
const needs = c => { const l = names([c.pl?.units, c.pl?.start, c.army, c.hero, c.arr], 'b_', new Set(ALWAYS)); names([c.en?.comp, c.en?.start, c.foes, c.groups, c.boss], 'r_', l); if (c.en?.draw?.length) l.add(CHIEF); if (c.i > 5 || c.kind !== 'camp') l.add('doodle'); return [...l]; };
const drop = keep => { for (const n in art.u) if (!keep.includes(n)) { art.u[n].img.close?.(); delete art.u[n]; delete wait['u' + n]; } };

export default {
  id: 'war', music: 'war', css: { '--a': '#ffc83d', '--a2': '#f0641e', '--bg': '#1d1016', '--panel': '#38202a', '--panel2': '#4d2c39' },
  async load(api) {
    [UN, art.rig] = await Promise.all(['units', 'rig'].map(n => fetch(`war/${n}.json`).then(r => r.json()))); await Promise.all([need(api, ['gear', 'world', 'icons']), unit('b_sword')]);
  },
  async start(api) {
    const S = await api.load(M.DEF()), G = { api, art, S, fight: null, render: new Render(api, art), fx: api.fx(260), M }; let last = 0;
    G.bg = async r => { const id = REGIONS[r].id; if (!bgs.has(id)) { for (const k of [...bgs.keys()].slice(0, Math.max(0, bgs.size - 1))) bgs.delete(k); bgs.set(id, Promise.all(['sky', 'far', 'mid', 'ground'].map(l => img(`war/bg_${id}_${l}.webp`).then(bitmap))).then(([sky, far, mid, ground]) => ({ sky, far, mid, ground }))); } return bgs.get(id); };
    // прогрев боя: всё грузится и рисуется по одному шагу за кадр, пока игрок читает задание; fast: игрок уже нажал «В бой»
    let reh = 0; G.warm = async (cfg, fast) => { const [b] = await Promise.all([G.bg(cfg.region || 0), ...needs(cfg).map(unit)]); for (const f of G.render.warmSteps(b)) { if (f()) await tick(); if (!fast && G.fight) break; } if (!fast) for (const n of HUDI) { if (G.fight) break; if (!art.icons.tints.has('ui_' + n + '0')) { art.icons.url('i_' + n); await tick(); } } if (!fast && !reh && !G.fight && !G.busy && cfg.type !== 'puzzle' && !cfg.boss && api.ui.querySelector('.modal')) { reh = 1; await rehearse(G, cfg, b, tick); } return b; };
    G.enter = async (cfg, o = {}) => { if (G.busy) return; G.busy = true; try { const b = await G.warm(cfg, true); G.fight?.destroy(); G.fight = null; drop(needs(cfg)); G.render.setBg(b); api.music(cfg.type === 'boss' ? 'boss' : 'war'); api.pause(false);
      // смена экрана разложена по кадрам: бой рисуется под карточкой, потом встают его кнопки, потом уходит карточка
      o.hold = 1; const f = G.fight = new Fight(G, cfg, o); last = 0; await tick(); await tick(); o.hold = 0; if (G.fight === f) { api.ui.prepend(f.el.root); await tick(); G.ui.clear(); } } finally { G.busy = false; } return G.fight; };
    G.leave = () => { G.fight?.destroy(); G.fight = null; drop(ALWAYS); api.timeScale = 1; api.music('war'); api.intensity(.15); };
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
