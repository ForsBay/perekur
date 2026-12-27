// События «Залпа» превращаются в вид, звук и отдачу
import { HC } from './glass.js';
import { W, FY, CELL, FEATURES, ABILS } from './vcontent.js';

const byId = (S, id) => S.blocks.find(b => b.id === id);
// на какой предмет указывает подпись
const target = (S, k) => { const t = k[0], n = k.slice(2), l = t === 'b' ? S.blocks : t === 'p' ? S.picks : null; if (l) return l.find(o => o.k === n && !o.dead); return S.things.find(o => o.k === n) || S.blocks.find(o => n === 'glue' ? o.g : n === 'belt' ? o.belt : o.k === n); };
export function juice(G, S, e) {
  const v = G.view, a = G.audio, api = G.api; switch (e.t) {
    case 'hit': { const b = byId(S, e.id); if (b) { b._f = 1; b._sq = 1; if (e.src === 'ball' && v.bits.length < 240) v.hit(b.hue < 0 ? { hue: 0 } : b, e.x, e.y, e.heat); if (b.mates) for (const m of b.mates) m._f = .8; } if (e.src === 'ball') a.hit(b?.k || 'cube', e.heat, false); break; }
    case 'die': if (e.k === 'cage') { (v.birds ||= []).push({ x: e.x, y: e.y, t: 0, v: e.x < W / 2 ? 1 : -1 }); v.word(e.x, e.y, 'Свободна', '#fff0b0', 17); a.up(7); } else if (e.k === 'fire') v.spark(e.x, e.y, 0, 12); v.die({ x: e.x, y: e.y, hue: Math.max(0, e.hue), sz: e.w }, e.score, e.n); a.hit(e.k, 2, true); a.glass(e.n, e.w > 1); if (e.w > 1) { v.shake(14); api.hitstop(90); api.haptic('heavy'); } else if (e.n % 3 === 1) api.haptic('light'); G.d.st.kill = (G.d.st.kill || 0) + 1; break;
    case 'eat': { const E = S.eater; if (E) E._t = 1; v.spark(e.x, e.y, e.k === 'hole' ? 1 : 7, 4); if (e.n % 5 === 0 || e.n >= e.m) v.word(e.x, e.y + 34, e.n + ' из ' + e.m, '#fff0b0', 20); a.up(Math.min(12, 2 + e.n / e.m * 9)); if (e.n % 3 === 1) api.haptic('light'); break; }
    case 'drop': a.thud(); v.shake(3 + e.n * 2); v.spark(e.x, e.y + 20, 3, 10); api.haptic('medium'); break; case 'crown': v.word(e.x, e.y, 'Корона спасена', '#ffd95a', 24); v.confetti(); a.up(12); v.shake(10); break;
    case 'charged': v.bolt(e.x0, e.y0, e.x, e.y); v.spark(e.x, e.y, 8, 10); { const b = byId(S, e.id); if (b) { b._f = 1; b._h = 1; } } a.zap(); break;
    case 'link': v._lk = 1; for (const b of S.blocks) if ((b.k === 'star' || b.k === 'moon') && b.id !== e.id) b._f = Math.max(b._f || 0, .55); break;
    case 'blink': for (const [x, y] of [[e.x0, e.y0], [e.x, e.y]]) v.rings.push({ x, y, r: 90, R: 30, t: 0, life: .45, j: 7 }); v.bolt(e.x0, e.y0, e.x, e.y); { const b = byId(S, e.id); if (b) { b._f = 1; b._h = 1; } } a.thud(); break;
    case 'ignite': v.spark(e.x, e.y, 4, 14); v.bolt(e.x0, e.y0, e.x, e.y); { const b = byId(S, e.id); if (b) { b._f = 1; b._h = 1; } } a.warn(); break; case 'goal': v.say('ЕСТЬ', '', '#a6f02c', .9); a.up(12); api.haptic('success'); break;
    case 'strong': v.word(e.x, e.y - 60, 'сила +' + e.total + '%', '#ffd95a', 20); v.cntP = 1; a.up(3); break;
    case 'phase': v.say(e.n > 1 ? 'ЯРОСТЬ' : 'БОСС ЗЛИТСЯ', 'зовёт подмогу', '#ff5548', .85); v.rings.push({ x: e.x, y: e.y, r: 20, R: 190, t: 0, life: .6, j: 5 }); v.shake(16); a.boom(120); api.hitstop(80); api.haptic('heavy'); break;
    case 'charge': if (!v._chg) { v._chg = 1; v.say('ЗАРЯД', `набей ${e.n} ударов по боссу`, '#ff5548', .8); } v.rings.push({ x: e.x, y: e.y, r: 90, R: 30, t: 0, life: .5, j: 5 }); a.warn(); break;
    case 'sorv': v.say('ЗАРЯД СОРВАН', 'шкала умений пополнена', '#a6f02c', .85); v.rings.push({ x: e.x, y: e.y, r: 20, R: 160, t: 0, life: .5, j: 2 }); v.spark(e.x, e.y, 2, 24); v.shake(12); a.boom(100); a.up(10); api.hitstop(70); api.haptic('success'); break;
    case 'attack': v.say('УДАР БОССА', 'блоки ближе на ряд', '#ff5548', .9); v.rings.push({ x: e.x, y: e.y, r: 20, R: 260, t: 0, life: .7, j: 5 }); v.shake(20); a.boom(150); api.haptic('error'); break;
    case 'wall': v.wall(e.x, e.ny > 0 ? 0 : e.y, e.heat); if (e.heat === 3) a.zing(); break;
    case 'shot': a.shot(0); v.kick = 1; break; case 'volley': api.haptic('light'); break;
    case 'floor': v.wall(e.x, FY + 6, e.heat); break; case 'clang': a.clang(0); v.spark(e.x, e.y, 9, 3); break;
    case 'laser': v.beam(e.x, e.y, { row: 0, col: 1, cross: 2 }[e.k], e.k === 'col' ? 6 : 0); a.beam(); if (e.src === 'block') v.shake(5); break;
    case 'boom': v.rings.push({ x: e.x, y: e.y, r: 14, R: e.r, t: 0, life: .45, j: 4 }); v.flash = v.flash || []; v.flash.push({ x: e.x, y: e.y, t: 0, j: 4, z: e.r / 52 }); v.shake(3 + 7 * e.p); a.boom(e.r); break;
    case 'bolt': v.bolt(e.x, e.y, e.x2, e.y2); a.zap(); break; case 'freeze': a.ice(); break; case 'lucky': v.word(e.x, e.y, '×9', '#a6f02c', 22); break;
    case 'plus': v.word(e.x, e.y, '+' + e.n, '#fff0b0', 24); v.fly(e.x, e.y, 10); a.up(3); break; case 'coin': v.word(e.x, e.y + 14, '+' + e.n, '#ffd02a', 16); G.coinFly?.(e); break;
    case 'pick': { const p = S.picks.find(q => q.id === e.id); if (p) p._t = 1; if (e.k === 'dbl') { v.say('ОЧКИ ×2', '', '#ffd02a', .7); a.up(5); } else if (e.k === 'split' || e.k === 'fan') a.squeak(1); break; }
    case 'portal': v.spark(e.x, e.y, [0, 6, 3][e.a], 2); v.spark(e.x2, e.y2, [0, 6, 3][e.a], 2); a.warp(); break; case 'spin': a.tick(); break; case 'web': a.tick(); break; case 'webcut': v.spark(e.x, e.y, 9, 12); break; case 'prism': if (v.bits.length < 200) v.spark(e.x, e.y, e.n % 10, 2); a.zing(); break;
    case 'lamp': v.spark(e.x, e.y, 3, 10); a.up(4); break; case 'unlock': v.bolt(e.x2, e.y2, e.x, e.y); a.up(6); break; case 'born': v.spark(e.x, e.y, 3, 10); { const b = byId(S, e.id); if (b) b._f = 1; } break; case 'grow': { const b = byId(S, e.id); if (b) b._f = .8; v.word(e.x, e.y, 'крепнет', '#a6f02c', 13); break; }
    case 'note': a.note(e.hue, e.n); break;
    case 'chord': { const big = e.n === 7, t = big ? 'КРЕЩЕНДО' : 'АККОРД'; v.say(t, big ? 'все блоки этого цвета разбиты' : `блоки этого цвета слабее на ${Math.round(e.f * 100)}%`, HC[e.hue], e.n === 3 ? .72 : 1); v.wave(e.x, e.y, e.hue); a.chord(e.hue, e.n); api.haptic('medium'); if (big) { v.shake(12); api.slow(.35, 420); } break; }
    case 'last': v.word(e.x, e.y - 12, '×5', '#ffd95a', 26); a.last(); api.haptic('medium'); break; case 'lastkill': v.say('ПОСЛЕДНИЙ ШАРИК', '+200', '#ffd95a', .8); a.up(12); v.shake(8); api.slow(.4, 260); break;
    case 'feat': v.say(e.name, `${e.n} за залп, +${e.pts}`, e.n > 30 ? '#ff5df0' : e.n > 15 ? '#ff9530' : '#ffd95a', e.n > 30 ? 1 : .85); a.up(e.n / 4); api.haptic('success'); break;
    case 'clean': v.say('ЧИСТО', '+' + e.pts, '#a6f02c'); a.up(9); v.confetti(); api.haptic('success'); break; case 'saved': v.word(W / 2, e.y - 30, 'Спасено +500', '#a6f02c', 24); a.up(5); break;
    case 'more': v.cntP = 1; a.up(2); break; case 'first': v.spark(e.x, FY, 9, 4); break; case 'land': a.tap(); break; case 'speed': a.up(1); break; case 'recall': a.swoosh(-1); break; case 'fade': v.spark(e.x, e.y, 9, 1); break;
    case 'swing': v.gust(e.dx, e.dy); a.swoosh(1); api.haptic('medium'); G.d.vk.swung = (G.d.vk.swung || 0) + 1; break;
    case 'ability': if (e.k === 'hammer') { v.shake(8); v.rings.push({ x: e.x, y: e.y, r: 8, R: 90, t: 0, life: .4, j: 5 }); a.boom(90); } else if (e.k === 'exhale') { a.swoosh(1); v.gust(0, -1); } else if (e.k === 'rewind') { a.swoosh(-1); v.say('НАЗАД', '', '#35d6ff', .7); } else if (e.k === 'stop') { a.last(); v.wave(e.x, e.y, 0); } else a.up(7); api.haptic('medium'); break; case 'ready': a.up(8); break;
    case 'step': a.step(); for (const b of S.blocks) b._l ??= 1; break; case 'hold': v.say('РЯДЫ СТОЯТ', '', '#35d6ff', .7); break; case 'tide': a.warn(); break;
    case 'danger': if (e.k) { a.alarm(e.k); api.haptic(e.k > 1 ? 'warning' : 'light'); } break; case 'over': a.hurt(); v.shake(18); api.haptic('error'); break; case 'rescue': v.shake(20); v.beam(e.x, e.y, 0, 5); v.beam(e.x, e.y - CELL, 0, 5); v.beam(e.x, e.y - CELL * 2, 0, 5); a.boom(130); break; case 'win': a.up(12); break;
    case 'night': if (e.on) { v.say('НОЧЬ', S.night > 90 ? '' : 'три залпа, очки ×2', '#b9c4ff'); a.dark(1); } else { v.say('РАССВЕТ', '', '#ffd95a', .8); a.dark(0); } break; case 'wind': a.swoosh(0); break;
    case 'new': { const f = FEATURES[e.k]; if (f && e.k !== 'night') v.say(e.n.toUpperCase(), e.d, '#ffd95a', .85); else if (e.k !== 'night' && e.n && e.k !== 'm_wind') v.tip(e.x, e.y, e.n, e.d, target(S, e.k)); else if (e.k === 'm_wind') v.say('СКВОЗНЯК', 'сносит шарики вбок', '#b9c4ff', .8); G.d.vk[e.k] = 1; break; }
    case 'bossin': v.say(e.n.toUpperCase(), e.d, '#ff9530', .9); a.warn(); a.thud(); v.shake(9); break; case 'bossact': a.thud(); { const b = byId(S, e.id); if (b) b._f = 1; } break; case 'bossdead': v.say('ПОБЕДА', e.n, '#ffd95a'); v.confetti(); a.boom(140); a.up(12); api.slow(.3, 600); G.d.st.boss = (G.d.st.boss || 0) + 1; break; case 'throw': a.squeak(0); break;
    case 'bet': if (e.on) v.say('СПОР', '', '#ffd95a', .7); else if (e.ok) { v.say('СПОР ВЫИГРАН', { balls: `шариков: +${e.v}`, coins: `+${e.v} монет`, light: 'шкала полная' }[e.prize], '#a6f02c', .85); a.up(9); } else { v.say('НЕ ВЫШЛО', 'спор проигран', '#b9c4ff', .7); a.squeak(0); } break; case 'deal': v.say('СДЕЛКА', '', '#ff5df0', .8); a.warn(); break; case 'dealend': v.say('СВОБОДЕН', 'сделка кончилась', '#a6f02c', .8); a.up(5); break; case 'up': a.up(7); break;
  }
}
