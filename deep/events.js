// События спуска: раз-другой за спуск правила меняются на 12–18 секунд. Чистая логика: R.evn = { k, t, T, n, need }, показ через R.ev и полосу в hud.js
import { spawn } from './logic.js';
import { rng, clamp, lerp } from '../lib/core.js';
export const EVN = {
  vein: { name: 'Золотая жила', t: 'Вся руда вдвое дороже', T: 14, c: '#ffd23a' },
  crack: { name: 'Порода треснула', t: 'Бур идёт почти вдвое быстрее', T: 12, c: '#ffa45a' },
  order: { name: 'Срочный заказ', t: 'Собери руду, пока ждут', T: 18, c: '#8ff4ff' },
  flow: { name: 'Попутный поток', t: 'Топливо не тратится, бур не греется', T: 14, c: '#6ff0b8' },
  raid: { name: 'Облава', t: 'За тварей платят втрое', T: 16, c: '#ff6a5a' },
};
export function initEvents(R) { const r = rng(R.seed * 3 + R.runN * 977 + 11); R.evn = null; R.evR = r; R.evA = R.runN > 2 ? 20 + r() * 20 : 1e9; R.evL = ''; }
export const evOn = (R, k) => R.evn?.k === k;
const quiet = R => R.G && !R.G.dead || R.iv || R.den?.on;
export function startEvent(R, k) { const D = EVN[k]; R.evn = { k, t: D.T, T: D.T, n: 0, need: k === 'order' ? 7 : 0, sp: .6 }; R.evL = k; R.ev.push({ t: 'evon', k }); }
export function stepEvents(R, dt) {
  const E = R.evn; if (!E) {
    if ((R.evA -= dt) > 0) return; if (quiet(R) || R.y - R.start < 12 || R.fuel < R.s.fuel * .18) { R.evA = 3; return; }
    const l = Object.keys(EVN).filter(k => k !== R.evL && (k !== 'flow' || !R.clock) && (k !== 'raid' || R.hunt) && (k !== 'order' || R.load < R.s.cap * .55) && (k !== 'vein' || R.load < R.s.cap * .75)); startEvent(R, l[Math.floor(R.evR() * l.length)]); return;
  }
  if (quiet(R)) { end(R, 0); return; } E.t -= dt;
  if (E.k === 'raid' && E.t > 2 && (E.sp -= dt) <= 0 && R.en.length < 30) { const tier = R.w.at(Math.max(0, R.y)).tier, b = R.vb; E.sp = lerp(1.7, 1, clamp(tier / 7)); const e = spawn(R, { x: clamp(R.x + (R.evR() - .5) * 11, 1.5, 38.5), y: (b ? Math.min(b[3] + 1.2, R.y + 17) : R.y + 9.5) + R.evR() * 1.5, f: 'mite' }); e.woke = 1; e.calm = 0; }
  if (E.k === 'order' && E.n >= E.need) { const v = R.unit * 8; R.val += v; end(R, v); return; }
  if (E.t <= 0) end(R, 0);
}
function end(R, v) { const k = R.evn.k; R.evn = null; R.evA = 38 + R.evR() * 26; R.stat.evn = (R.stat.evn || 0) + (v || k !== 'order' ? 1 : 0); R.ev.push({ t: 'evoff', k, v }); }
