// Замер скорости на самом телефоне: ?test=1&bench=1. Прогоняет тяжёлые сцены игр и показывает, что тормозит. Ничего не сохраняет
import * as C from './core.js'; import * as SC from './bench_scenes.js';
const { h } = C, wait = ms => new Promise(o => setTimeout(o, ms)), KEY = 'perekur_bench', NAME = { swarm: 'Бунт', ball: 'Рикошет', deep: 'Глубина', war: 'Стикария' };
const LIST = [['swarm', 'usual'], ['swarm', 'max'], ['ball', 'usual'], ['ball', 'fps'], ['deep', 'usual'], ['deep', 'load'], ['war', 'big'], ['war', 'load']], HARD = new Set(['max', 'fps', 'load']);
const st = { js: 0, jsMax: 0, n: 0, gap: 0, late: 0, last: 0, gpu: 0, gn: 0, sync: false, on: false }, real = window.requestAnimationFrame.bind(window), iv = [], realIv = window.setInterval.bind(window);
window.requestAnimationFrame = f => real(t => {
  const a = performance.now(); f(t); if (!st.on || f.name !== 'frame') return; let b = performance.now(); st.js += b - a; st.jsMax = Math.max(st.jsMax, b - a); st.n++; if (st.last) { st.gap = Math.max(st.gap, t - st.last); if (t - st.last > 25) st.late++; } st.last = t;
  if (st.sync) { globalThis.__t.api.g.getImageData(0, 0, 1, 1); st.gpu += performance.now() - b; st.gn++; }
});
window.setInterval = (...a) => { const i = realIv(...a); if (st.scene) iv.push(i); return i; };          // чужие таймеры сцены потом гасим
async function measure(ms, sync = false) { Object.assign(st, { js: 0, jsMax: 0, n: 0, gap: 0, late: 0, last: 0, gpu: 0, gn: 0, sync, on: true }); const t = performance.now(); await wait(ms); st.on = false; const d = performance.now() - t; return { fps: st.n / d * 1000, js: st.js / Math.max(1, st.n), jsMax: st.jsMax, gap: st.gap, gpu: st.gpu / Math.max(1, st.gn) }; }
const ev = async (f, a) => { const base = new URL('..', import.meta.url).pathname, r = (0, eval)('(' + String(f).replaceAll("import('/", `import('${base}`) + ')')(a); return await r; };
const r0 = x => String(Math.round(x));
const res = JSON.parse(sessionStorage.getItem(KEY) || 'null') || { rows: [], at: 0 };
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(res)); } catch { } };

const box = h('div', { style: 'position:fixed;inset:0;z-index:99;background:#14101f;color:#fff;font:600 15px/1.35 -apple-system,system-ui,sans-serif;padding:calc(env(safe-area-inset-top) + var(--st, 0px) + 18px) 14px 20px;overflow:auto;box-sizing:border-box' }), bar = h('div', { style: 'position:fixed;left:0;right:0;bottom:0;z-index:98;background:#14101fdd;color:#fff;font:600 13px/1.3 system-ui;text-align:center;padding:8px 8px calc(8px + env(safe-area-inset-bottom));pointer-events:none' });
function table() {
  const cell = (t, s = '') => h('td', { style: 'padding:4px 2px;text-align:right;white-space:nowrap;' + s }, t), head = ['', 'к/с', 'код', 'рисует', 'рывок', 'без кно\u00adпок', 'замер\u00adли', 'без пуль\u00adса'];
  return h('table', { style: 'border-collapse:collapse;font:600 11px/1.3 -apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums;width:100%;margin:10px 0' }, h('tr', { style: 'color:#a99fc9' }, ...head.map(cell2 => cell(cell2, 'white-space:normal;vertical-align:bottom'))), ...res.rows.map(r => h('tr', cell(r[0], 'text-align:left'), ...r.slice(1).map((x, i) => cell(x, i === 0 && +x < 50 ? 'color:#ff8f7a' : '')))));
}
function show(title, text, btn, on) { box.replaceChildren(h('h1', { style: 'font-size:21px;margin:0 0 6px' }, title), h('p', { style: 'margin:0;color:#cfc7e6' }, text), res.rows.length ? table() : null, res.raw ? h('pre', { style: 'font:600 11px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap;color:#cfc7e6;margin:6px 0' }, res.raw) : null, btn ? h('button', { style: 'font:700 18px/1 inherit;font-family:inherit;color:#14101f;background:#ffc53d;border:0;border-radius:14px;padding:18px;width:100%;margin-top:14px', onclick: on }, btn) : null); document.body.append(box); }

// цена приёмов: рисуем пачку и ждём, пока видеокарта закончит
function raw() {
  const c = document.createElement('canvas'); c.width = innerWidth * 2; c.height = innerHeight * 2; const g = c.getContext('2d'), W = c.width, H = c.height, R = Math.random, s = document.createElement('canvas'); s.width = s.height = 512; const q = s.getContext('2d'); for (let i = 0; i < 40; i++) { q.fillStyle = `hsl(${i * 40} 80% 60%)`; q.beginPath(); q.arc(R() * 512, R() * 512, 30, 0, 7); q.fill(); }
  const T = { 'экран x20': () => { for (let i = 0; i < 20; i++) g.drawImage(s, 0, 0, W, H); }, 'картинки x2000': () => { for (let i = 0; i < 2000; i++) g.drawImage(s, 0, 0, 128, 128, R() * W, R() * H, 48, 48); }, 'свет x2000': () => { for (let i = 0; i < 2000; i++) { g.globalCompositeOperation = i & 1 ? 'lighter' : 'source-over'; g.drawImage(s, 0, 0, 128, 128, R() * W, R() * H, 48, 48); } g.globalCompositeOperation = 'source-over'; }, 'круги x500': () => { for (let i = 0; i < 500; i++) { g.fillStyle = '#f84'; g.beginPath(); g.arc(R() * W, R() * H, 20, 0, 7); g.fill(); } }, 'линии x500': () => { g.lineCap = 'round'; g.strokeStyle = '#fc8'; g.lineWidth = 6; for (let i = 0; i < 500; i++) { const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y + 40); g.stroke(); } }, 'надписи x50': () => { g.lineJoin = 'round'; for (let i = 0; i < 50; i++) { g.font = `900 ${30 + R() * 20}px sans-serif`; g.lineWidth = 8; g.strokeText('+' + (R() * 999 | 0), R() * W, R() * H); g.fillText('+99', R() * W, R() * H); } }, 'обрезка x20': () => { for (let i = 0; i < 20; i++) { g.save(); g.beginPath(); g.roundRect ? g.roundRect(20, 20, W - 40, H - 40, 30) : g.rect(20, 20, W - 40, H - 40); g.clip(); g.drawImage(s, 0, 0, W, H); g.restore(); } } };
  const out = []; for (const [k, f] of Object.entries(T)) { const l = []; for (let i = 0; i < 6; i++) { g.clearRect(0, 0, W, H); g.getImageData(0, 0, 1, 1); const t = performance.now(); f(); g.getImageData(0, 0, 1, 1); l.push(performance.now() - t); } l.sort((a, b) => a - b); out.push(`${k}: ${l[2].toFixed(1)} мс`); } return out.join(', ');
}
async function go() {
  C.unlockAudio(); box.remove(); document.body.append(bar); const T = performance.now();
  for (; res.at < LIST.length; res.at++) {
    const [id, sc] = LIST[res.at], name = NAME[id] + (HARD.has(sc) ? ', завал' : ''); bar.textContent = `Замер ${res.at + 1} из ${LIST.length}: ${name}. Ничего не нажимай`; res.busy = name; keep();
    try {
      await globalThis.__open(id); await wait(500); st.scene = true; await SC[id](sc, { page: { waitForTimeout: wait }, ev, run: async (s, dt) => { for (let q = s; q > 0; q -= 1) { globalThis.__t.run(Math.min(1, q), dt || 1 / 60); await wait(0); } } }); st.scene = false;
      const t = globalThis.__t, base = await measure(2200), row = [name, r0(base.fps), r0(base.js)]; let noui = '', nosnd = '', low = '';
      if (id !== 'ball' || HARD.has(sc)) { const ui = document.querySelector('#ui'), alt = async (on, off) => { on(); await wait(200); const v = r0((await measure(1000)).fps); off(); await wait(100); return v; }; let cp, st;
        noui = await alt(() => ui.style.display = 'none', () => ui.style.display = '');
        nosnd = await alt(() => { cp = ui.cloneNode(true); cp.style.pointerEvents = 'none'; cp.style.animation = 'none'; st = document.createElement('style'); st.textContent = '#ui.froz *{animation:none!important;transition:none!important}'; document.head.append(st); cp.classList.add('froz'); ui.after(cp); ui.style.display = 'none'; }, () => { cp.remove(); st.remove(); ui.style.display = ''; });
        low = await alt(() => { st = document.createElement('style'); st.textContent = '#ui *{animation:none!important;transition:none!important}'; document.head.append(st); }, () => st.remove()); }
      const s = await measure(700, true); res.rows.push([...row, r0(s.gpu), r0(base.gap), noui, nosnd, low]);
    } catch (e) { res.rows.push([name, 'ошибка', String(e.message).slice(0, 40)]); }
    st.scene = false; for (const i of iv.splice(0)) clearInterval(i); keep();
  }
  bar.textContent = 'Почти всё'; await globalThis.__t.menu(); await wait(200); try { res.raw = raw(); } catch (e) { res.raw = 'ошибка ' + e.message; } res.raw += `\nэкран ${innerWidth}x${innerHeight} x${devicePixelRatio}, ${C.TG?.platform || 'браузер'} ${C.TG?.version || ''}, заняло ${r0((performance.now() - T) / 1000)} с`; delete res.busy; sessionStorage.removeItem(KEY); bar.remove();
  show('Готово', 'Сделай скриншот и пришли его в чат с Claude.', 'Повторить', () => { res.rows = []; res.at = 0; delete res.raw; go(); }); globalThis.__benchDone = true;
}
export default function () {
  if (res.busy) { res.rows.push([res.busy, 'вылет']); res.at++; delete res.busy; keep(); show('Страница перезапустилась', `Телефону не хватило памяти. Нажми, продолжу с замера ${res.at + 1}.`, 'Продолжить', go); }
  else show('Проверка игр', 'Займёт около полутора минут. Игры будут мелькать сами, ничего не нажимай. Твои сохранения не тронет.', 'Начать', go);
}
