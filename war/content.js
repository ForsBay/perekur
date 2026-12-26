// «Стикария»: все таблицы и числа баланса. Без DOM, грузится в Node.
export const D = 300;                                  // глубина поля

// arm: во сколько раз урон вида проходит (меньше — крепче). row — место в строю. wind — момент удара, per — весь цикл
export const UNITS = {
  miner:   { n: 'Шахтёр', d: 'Рубит и носит золото', cost: 90, pop: 1, tr: 3.6, hp: 80, dmg: 7, type: 'slash', wind: .42, per: 1.1, range: 34, sp: 90, r: 13, h: 66, row: -170, carry: 24, sk: { n: 'Золотая лихорадка', cd: 18 }, arm: {} },
  scribe:  { n: 'Писарь', d: 'Собирает лужи чернил для пера', cost: 90, pop: 1, tr: 4, hp: 75, dmg: 6, type: 'magic', wind: .4, per: 1.3, range: 150, sp: 104, r: 12, h: 66, row: -120, proj: 'blot', sk: { n: 'Росчерк', cd: 16 }, arm: {} },
  sword:   { n: 'Мечник', d: 'Рывком достаёт стрелков', cost: 110, pop: 1, tr: 3.2, hp: 138, dmg: 21, type: 'slash', wind: .34, per: .95, range: 38, sp: 108, r: 14, h: 70, row: 34, sk: { n: 'Рывок', cd: 7 }, arm: { slash: .9 } },
  archer:  { n: 'Лучник', d: 'Бьёт издалека, вблизи беззащитен', cost: 140, pop: 1, tr: 4, hp: 70, dmg: 26, type: 'pierce', wind: .55, per: 1.4, range: 330, sp: 96, r: 13, h: 68, row: -90, proj: 'arrow', sk: { n: 'Тройной выстрел', cd: 8 }, arm: {} },
  shield:  { n: 'Щитоносец', d: 'Держит строй, стрелы ему нипочём', cost: 150, pop: 1, tr: 4.4, hp: 240, dmg: 14, type: 'blunt', wind: .4, per: 1.15, range: 38, sp: 80, r: 16, h: 70, row: 74, sk: { n: 'Стена щитов', cd: 12 }, arm: { slash: .8, pierce: .85, blunt: 1.15 }, front: .25 },
  bomber:  { n: 'Подрывник', d: 'Взрывает толпу, щиты и стены', cost: 210, pop: 2, tr: 5.4, hp: 95, dmg: 40, type: 'blunt', wind: .6, per: 2.3, range: 230, sp: 98, r: 13, h: 68, row: -45, proj: 'bomb', aoe: 58, build: 2.2, sk: { n: 'Бочонок', cd: 11 }, arm: {} },
  berserk: { n: 'Берсерк', d: 'Чем больше ран, тем быстрее бьёт', cost: 230, pop: 2, tr: 5.6, hp: 262, dmg: 24, type: 'slash', wind: .24, per: .66, range: 40, sp: 122, r: 15, h: 72, row: 44, sk: { n: 'Вихрь', cd: 9 }, arm: { pierce: 1.1 } },
  priest:  { n: 'Жрец', d: 'Лечит раненых рядом', cost: 220, pop: 2, tr: 6, hp: 115, dmg: 0, heal: 36, type: 'magic', wind: .45, per: 1.25, range: 200, sp: 88, r: 13, h: 70, row: -62, sk: { n: 'Благословение', cd: 12 }, arm: { magic: .6 } },
  mage:    { n: 'Маг', d: 'Сгустки замедляют, лужи оживают', cost: 300, pop: 3, tr: 7.5, hp: 110, dmg: 41, type: 'magic', wind: .62, per: 2, range: 290, sp: 82, r: 13, h: 74, row: -70, proj: 'orb', aoe: 48, sk: { n: 'Ожившие каракули', cd: 14 }, arm: { magic: .6 } },
  giant:   { n: 'Гигант', d: 'Топчет толпу. Не больше двух на поле', cost: 540, pop: 5, max: 2, tr: 13, hp: 920, dmg: 62, type: 'blunt', wind: .75, per: 1.9, range: 62, sp: 62, r: 30, h: 128, row: 60, aoe: 66, build: 1.4, sk: { n: 'Топот', cd: 11 }, arm: { slash: .9, magic: 1.25, pierce: 1.2 } },
  // не нанимаются
  doodle:  { n: 'Каракуля', cost: 30, pop: 0, tr: 1, hp: 46, dmg: 10, type: 'slash', wind: .28, per: .8, range: 28, sp: 128, r: 10, h: 36, row: 40, arm: {}, life: 16 },
  chief:   { n: 'Вождь', cost: 400, pop: 4, tr: 10, hp: 620, dmg: 24, type: 'magic', wind: .5, per: 1.6, range: 220, sp: 78, r: 17, h: 84, row: -110, proj: 'blot', arm: {} },
  // стёртые: карандашная нежить, луж почти не оставляет
  wraith:  { n: 'Стёртый', cost: 60, pop: 1, tr: 2, hp: 78, dmg: 12, type: 'slash', wind: .36, per: 1, range: 34, sp: 92, r: 13, h: 68, row: 30, arm: { pierce: .8 }, pale: 1 },
  spear:   { n: 'Грифель', cost: 130, pop: 1, tr: 3, hp: 120, dmg: 24, type: 'pierce', wind: .5, per: 1.3, range: 74, sp: 84, r: 13, h: 70, row: 20, arm: {}, pale: 1 },
  husk:    { n: 'Пустотел', cost: 260, pop: 3, tr: 5, hp: 520, dmg: 30, type: 'blunt', wind: .6, per: 1.6, range: 46, sp: 56, r: 21, h: 88, row: 60, arm: { pierce: .5, slash: .8, magic: 1.35 }, pale: 1 },
  spit:    { n: 'Размазня', cost: 170, pop: 2, tr: 4, hp: 90, dmg: 18, type: 'magic', wind: .55, per: 1.9, range: 260, sp: 74, r: 14, h: 58, row: -70, proj: 'blot', aoe: 40, arm: {}, pale: 1 },
  wail:    { n: 'Безликая', cost: 300, pop: 3, tr: 6, hp: 190, dmg: 14, type: 'magic', wind: .7, per: 2.6, range: 190, sp: 80, r: 14, h: 78, row: -40, aoe: 90, arm: { slash: 1.2 }, pale: 1 },
  // канцелярские твари
  pin:     { n: 'Кнопка', cost: 120, pop: 1, tr: 3, hp: 85, dmg: 30, type: 'pierce', wind: .55, per: 1.7, range: 175, sp: 100, r: 13, h: 34, row: 10, arm: { blunt: 1.4 }, item: 1 },
  clip:    { n: 'Скрепка', cost: 200, pop: 2, tr: 4, hp: 170, dmg: 17, type: 'slash', wind: .45, per: 1.2, range: 48, sp: 94, r: 15, h: 64, row: 0, arm: { slash: .75, magic: 1.3 }, item: 1 },
  sharp:   { n: 'Точилка', cost: 320, pop: 3, tr: 6, hp: 430, dmg: 36, type: 'slash', wind: .5, per: 1.4, range: 46, sp: 70, r: 22, h: 52, row: 66, front: .35, arm: { slash: .65, blunt: 1.35 }, item: 1 },
  rubber:  { n: 'Ластик-жук', cost: 180, pop: 2, tr: 4, hp: 200, dmg: 15, type: 'blunt', wind: .4, per: 1.1, range: 38, sp: 96, r: 16, h: 42, row: 30, arm: { slash: 1.2 }, item: 1 },
  // постройки
  statue:  { n: 'Статуя', hp: 5200, dmg: 20, type: 'magic', per: 1.1, range: 280, r: 48, h: 190, fix: 1, arm: { pierce: .35, slash: .8 }, cost: 0, pop: 0 },
  gate:    { n: 'Стена', hp: 2300, dmg: 15, type: 'pierce', per: 1.2, range: 300, r: 26, h: 120, fix: 1, arm: { pierce: .15, slash: .7, blunt: 1.5 }, cost: 0, pop: 0 },
  cart:    { n: 'Обоз', hp: 1500, r: 40, h: 90, fix: 1, sp: 27, arm: { pierce: .5 }, cost: 0, pop: 0 },
};
export const HIRE = ['miner', 'sword', 'archer', 'scribe', 'shield', 'bomber', 'berserk', 'priest', 'mage', 'giant'];
export const SOLDIER = HIRE.filter(k => k !== 'miner' && k !== 'scribe');

// Фигуры пера. ink — чернил на единицу длины
export const FIGS = {
  wall:   { n: 'Стена шипов', how: 'Прямая черта', d: 'Держит врага и ловит стрелы', ink: .105, c: '#8fb4ff', lv: ['', 'Прочнее', 'Шипы колют сильнее', 'Прочнее', 'Лопается, раня всех рядом'] },
  ring:   { n: 'Огненное кольцо', how: 'Круг', d: 'Маленькое жжёт сильно, большое всех', ink: .1, c: '#ff8a2b', lv: ['', 'Жарче', 'Горит дольше', 'Жарче', 'Враги разносят огонь'] },
  charge: { n: 'Прорыв', how: 'Стрелка или быстрый росчерк', d: 'Бойцы у линии несутся в ярости', ink: .07, c: '#ffd23d', lv: ['', 'Сильнее удар', 'Дольше ярость', 'Сильнее удар', 'Сбивает врага с ног'] },
  banner: { n: 'Знамя', how: 'Галочка', d: 'Лечит, держит строй, гонит страх', ink: .15, c: '#5ff09a', lv: ['', 'Лечит лучше', 'Стоит дольше', 'Лечит лучше', 'Поднимает двух павших'] },
  bolt:   { n: 'Молнии', how: 'Зигзаг', d: 'Шире зигзаг, больше целей. Любят лужи', ink: .095, c: '#8fe9ff', lv: ['', 'Сильнее разряд', 'Глушит дольше', 'Сильнее разряд', 'Каждый разряд скачет дальше'] },
  vortex: { n: 'Воронка', how: 'Спираль', d: 'Стягивает врагов в кучу', ink: .062, c: '#c58bff', lv: ['', 'Тянет сильнее', 'Крутит дольше', 'Тянет сильнее', 'В конце взрывается'] },
  trap:   { n: 'Клякса-ловушка', how: 'Крест', d: 'Ждёт и рвётся под ногами', ink: .13, c: '#ff5a6e', lv: ['', 'Мощнее', 'Шире', 'Мощнее', 'Срабатывает дважды'] },
};
export const FIG = Object.keys(FIGS);

// Развилки: на 4-м и 8-м уровне бойца выбирается один из двух путей
export const FORKS = {
  miner: [[['Вагонетка', 'Несёт на 60% больше, но идёт медленнее'], ['Боевая кирка', 'Вдвое крепче, не бежит и бьёт втрое сильнее']], [['Самородок', 'Каждая четвёртая ноша тройная'], ['Десятина', 'Каждый флажок приносит вдвое больше золота']]],
  scribe: [[['Промокашка', 'С лужи на 40% больше чернил'], ['Скользко', 'Собранная лужа замедляет врагов']], [['Бездонная чернильница', 'Каждый писарь: +12 к запасу пера'], ['Красная строка', 'Раз в 20 с поднимает павшего из лужи']]],
  sword: [[['Вдогонку', 'Убил рывком: рывок снова готов'], ['Ответный выпад', 'Каждый четвёртый удар врага отбит и возвращён']], [['Палач', 'Вдвое больнее раненым ниже трети'], ['Плечом к плечу', '+9% урона за каждого мечника рядом, до +45%']]],
  archer: [[['Горящие стрелы', 'Поджигают цель'], ['Бронебойные', 'Щиты и броня почти не спасают']], [['Ливень стрел', 'Приём выпускает семь стрел'], ['Зоркий глаз', 'Бьёт на треть дальше, по целому врагу вдвое больнее']]],
  shield: [[['Зеркало', 'Отбивает половину стрел назад'], ['Колючий щит', 'Возвращает 40% урона ближнего боя']], [['Черепаха', 'Прикрывает от стрел всех позади'], ['Таран', 'Приём сносит врагов вперёд']]],
  bomber: [[['Клейкая бомба', 'Урон на 30% выше, взрыв замедляет'], ['Кассета', 'Взрыв бросает ещё три бомбочки']], [['Последний привет', 'Павший подрывник взрывается'], ['Минёр', 'Раз в 9 с оставляет мину под ногами']]],
  berserk: [[['Кровь за кровь', 'Лечится на четверть урона'], ['Безумие', 'Раны ускоряют вдвое сильнее']], [['Не сегодня', 'Перед смертью дерётся ещё 4 секунды'], ['Большой вихрь', 'Вихрь вдвое дольше и затягивает врагов']]],
  priest: [[['Общая молитва', 'Лечит троих сразу'], ['Запас прочности', 'Лишнее лечение становится щитом']], [['Второе дыхание', 'Раз в 18 с воскрешает павшего рядом'], ['Кара', 'Лечение ранит врагов возле больного']]],
  mage: [[['Цепь', 'Сгусток скачет ещё на двоих'], ['Ледяные чернила', 'Каждый третий сгусток замораживает']], [['Толпа каракуль', 'Вдвое больше каракуль'], ['Печать', 'Приём роняет огромную печать на толпу']]],
  giant: [[['Таран', 'Втрое больнее стенам и статуям'], ['Дублёная шкура', 'Стрелы и чары вдвое слабее']], [['Землетрясение', 'Топот шире на 60% и замедляет'], ['Валун', 'Кидает валун, пока враг далеко']]],
};
export const SETS = {
  iron: { n: 'Сталь', d: 'Обычное оружие', cost: 0, c: '#cfd8e6' },
  gold: { n: 'Золотые чернила', d: 'Убийство приносит золото, +6% урона', cost: 8, c: '#ffc83d' },
  fire: { n: 'Огненные чернила', d: 'Удары поджигают', cost: 14, c: '#ff7a2b' },
  ice: { n: 'Ледяные чернила', d: 'Удары замедляют', cost: 14, c: '#7fe3ff' },
  ghost: { n: 'Призрачные чернила', d: 'Уклоняется от каждого шестого удара', cost: 20, c: '#b98bff' },
};
export const SETK = Object.keys(SETS);

export const maxLv = 10;
export const lvMul = l => 1 + .085 * (l - 1);
export const unitCost = (k, l) => Math.round(({ miner: 34, scribe: 30, sword: 36, archer: 38, shield: 38, bomber: 42, berserk: 44, priest: 42, mage: 48, giant: 54 })[k] * 1.42 ** (l - 1) / 5) * 5;
export const figCost = l => [60, 130, 260, 480][l - 1];
export const BASE = {
  cap:    { n: 'Чернильница', d: l => `Запас пера ${100 + l * 12}`, max: 10, cost: l => Math.round(45 * 1.42 ** l / 5) * 5, tab: 'pen' },
  reg:    { n: 'Подсос', d: l => `Перо наполняется само: ${(0.8 + l * .16).toFixed(1).replace('.', ',')} в секунду`, max: 8, cost: l => Math.round(55 * 1.5 ** l / 5) * 5, tab: 'pen' },
  nib:    { n: 'Толщина пера', d: l => `Рисунки крупнее действием на ${l * 5}%`, max: 8, cost: l => Math.round(60 * 1.5 ** l / 5) * 5, tab: 'pen' },
  statue: { n: 'Каменная чернильница', d: l => `Прочность статуи +${l * 12}%`, max: 10, cost: l => Math.round(35 * 1.4 ** l / 5) * 5, tab: 'base' },
  turret: { n: 'Сторож на статуе', d: l => `Статуя бьёт врагов на ${l * 18}% сильнее`, max: 8, cost: l => Math.round(35 * 1.45 ** l / 5) * 5, tab: 'base' },
  pop:    { n: 'Казармы', d: l => `Предел войска ${20 + l * 2}`, max: 10, cost: l => Math.round(50 * 1.42 ** l / 5) * 5, tab: 'base' },
  gold:   { n: 'Казна', d: l => `Золота в начале боя ${260 + l * 40}`, max: 8, cost: l => Math.round(40 * 1.45 ** l / 5) * 5, tab: 'base' },
  mine:   { n: 'Острые кирки', d: l => `Шахтёры несут на ${l * 6}% больше`, max: 10, cost: l => Math.round(45 * 1.42 ** l / 5) * 5, tab: 'base' },
  drill:  { n: 'Муштра', d: l => `Найм быстрее на ${l * 6}%`, max: 8, cost: l => Math.round(45 * 1.45 ** l / 5) * 5, tab: 'base' },
  lead:   { n: 'Личный пример', d: l => `Ведомый боец сильнее на ${35 + l * 5}%`, max: 8, cost: l => Math.round(45 * 1.45 ** l / 5) * 5, tab: 'base' },
};

export const REGIONS = [
  { id: 'meadow', n: 'Клетчатая тетрадь', d: 'Луга в клеточку', c: '#7fbf4d' },
  { id: 'canyon', n: 'Картон', d: 'Пыль мешает стрелкам, вожди рисуют красным', c: '#e08a3c', wx: 'dust' },
  { id: 'winter', n: 'Белый лист', d: 'Метель сносит стрелы', c: '#8fc7ea', wx: 'snow' },
  { id: 'swamp', n: 'Промокашка', d: 'Рисунки живут меньше, луж больше', c: '#7a63b8', wx: 'bog' },
  { id: 'ember', n: 'Горелая книга', d: 'Поле вспыхивает, стены горят', c: '#d8432b', wx: 'ember' },
];

// Бои. type: statue|hold|duel|ambush|caravan|raid|gold|siege|night|boss. lv — уровень врага, comp — состав, unlock — что открывает победа
// stars: две цели сверх победы. Коды: hp60 статуя цела на 60%, t240 быстрее 240 с, lost12 потерял не больше 12, ink150 потратил не больше 150 чернил, lead5 своими руками убил 5, parry3 отбил 3 удара, fig3 три разные фигуры, flags5 держал все флажки, cross3 перечеркнул 3 рисунка, cart70 обоз цел на 70%, hero50 боец цел наполовину
export const BATTLES = [
  // 1. Клетчатая тетрадь
  { n: 'Первая строка', type: 'statue', L: 2000, lv: 0.7, comp: { sword: 1 }, aggr: .6, start: ['sword', 'sword'], stars: ['hp60', 'fig1'], unlock: 'archer', tip: 'wall', text: 'Красные чернила перелились через край. Сломай их статую.' },
  { n: 'Стрелы на полях', type: 'statue', L: 2300, lv: 0.8, comp: { sword: 2, archer: 1 }, aggr: .7, start: ['sword', 'sword', 'archer'], stars: ['t240', 'lost12'], unlock: 'ring', text: 'У них появились лучники. Прикрой своих чертой.' },
  { n: 'До звонка', type: 'hold', L: 2300, lv: 0.95, time: 170, comp: { sword: 3, archer: 2 }, w: 1, stars: ['hp60', 'fig2'], unlock: 'scribe', tip: 'ring', text: 'Продержись до звонка. Враг идёт волнами.' },
  { n: 'Чужие щиты', type: 'statue', L: 2600, lv: 0.93, comp: { sword: 2, archer: 1, shield: 1 }, aggr: .8, start: ['shield', 'sword', 'sword', 'archer'], stars: ['t300', 'ink150'], unlock: 'shield', tip: 'scribe', text: 'Щитоносцы ловят стрелы. Обойди их или сожги.' },
  { n: 'Один на один', type: 'duel', L: 900, lv: 0.83, hero: 'sword', foes: ['sword', 'archer', 'shield', 'sword,sword', 'sword,archer', 'berserk+'], stars: ['parry3', 'hero50'], unlock: 'charge', text: 'Веди мечника сам. Блок в последний миг отбивает удар.' },
  { n: 'Засада в траве', type: 'ambush', L: 2200, lv: 2.84, army: { sword: 6, archer: 4, shield: 3 }, groups: [[750, { sword: 3, archer: 1 }], [1100, { shield: 1, archer: 3 }], [1450, { sword: 4, shield: 1 }], [1780, { sword: 2, archer: 3, shield: 1 }], [2050, { sword: 4, archer: 2, shield: 2 }]], stars: ['lost5', 'fig3'], unlock: 'bomber', tip: 'charge', text: 'Подкреплений не будет. Береги каждого.' },
  { n: 'Гонка за золотом', type: 'gold', L: 2400, lv: 4.9, ecoK: 1.2, goal: 1500, comp: { sword: 2, archer: 2, bomber: 1 }, aggr: 1, start: ['sword', 'sword', 'archer'], stars: ['t240', 'flags4'], unlock: 'banner', text: 'Посреди поля самородок. Кто первым накопит, тот и прав.' },
  { n: 'Клякса', type: 'boss', boss: 'blot', L: 1900, lv: 0.68, comp: { sword: 2, archer: 1 }, stars: ['hp60', 't300'], unlock: 'berserk', tip: 'banner', text: 'Она прыгает, делится и сливается. Не дай половинкам сойтись.' },
  // 2. Картон
  { n: 'Красный карандаш', type: 'statue', L: 2700, lv: 4.93, ecoK: 1.3, comp: { sword: 2, archer: 2, berserk: 1 }, draw: ['wall'], aggr: .9, start: ['sword', 'sword', 'archer', 'archer'], stars: ['cross2', 't360'], unlock: 'bolt', tip: 'cross', text: 'Их вождь тоже рисует. Перечеркни его линию своей.' },
  { n: 'Обоз с бумагой', type: 'caravan', L: 2700, lv: 2.6, army: { sword: 5, archer: 4, shield: 3, berserk: 1 }, groups: [[620, { sword: 3 }], [1000, { archer: 3, shield: 1 }], [1400, { berserk: 3, sword: 2 }], [1850, { shield: 2, archer: 3, bomber: 1 }], [2350, { berserk: 3, archer: 4, bomber: 1, sword: 2 }]], stars: ['cart70', 'lost8'], unlock: 'priest', tip: 'bolt', text: 'Доведи обоз до края листа. Без охраны он стоит.' },
  { n: 'Картонная стена', type: 'siege', L: 2600, lv: 4.6, gates: 2, time: 420, comp: { archer: 3, shield: 2, sword: 1 }, aggr: .35, start: ['archer', 'archer', 'shield'], stars: ['t300', 'hp80'], unlock: null, marks: 60, text: 'Две стены и стрелки за ними. Подрывники решат дело.' },
  { n: 'Первая ночь', type: 'night', L: 2400, lv: 13.12, time: 190, comp: { wraith: 6, spear: 2 }, w: 2.3, stars: ['hp60', 'flags3'], unlock: null, wax: 6, text: 'Стёртые выходят из темноты. Стрелки бьют только по освещённым.' },
  { n: 'Пыльная буря', type: 'statue', L: 2800, lv: 4.88, comp: { sword: 2, archer: 1, bomber: 2, berserk: 1 }, draw: ['wall'], aggr: 1, start: ['sword', 'sword', 'bomber'], stars: ['t360', 'lead5'], unlock: null, marks: 80, text: 'В пыли стрелы летят недалеко. Самое время для мечей.' },
  { n: 'Чужой обоз', type: 'raid', L: 2900, lv: 5.3, army: { sword: 5, archer: 4, berserk: 2, shield: 2, priest: 1 }, groups: [[760, { sword: 3, archer: 2 }], [1080, { shield: 2, archer: 3 }], [1420, { berserk: 2, sword: 2 }], [1700, { shield: 2, bomber: 1, archer: 3, sword: 2 }]], stars: ['t150', 'lost9'], unlock: 'mage', text: 'Догони обоз, пока он не ушёл за край.' },
  { n: 'Два вождя', type: 'statue', L: 3000, lv: 4.77, comp: { sword: 2, archer: 2, shield: 1, bomber: 1, berserk: 1 }, draw: ['wall', 'ring'], chiefs: 2, aggr: 1.1, start: ['sword', 'sword', 'shield', 'archer', 'archer'], stars: ['cross3', 'hp60'], unlock: null, marks: 90, text: 'Теперь они чертят и огонь. Следи за красными кругами.' },
  { n: 'Ножницы', type: 'boss', boss: 'scissors', L: 2100, lv: 3.09, comp: { sword: 2, berserk: 1, archer: 1 }, stars: ['hp60', 't330'], unlock: 'vortex', text: 'Режут поле пополам. Через разрез не пройти, пока он не срастётся.' },
  // 3. Белый лист
  { n: 'Метель', type: 'statue', L: 2900, lv: 4.76, comp: { sword: 2, archer: 2, priest: 1, shield: 1 }, draw: ['wall', 'ring'], aggr: 1, start: ['shield', 'sword', 'sword', 'archer', 'priest'], stars: ['t360', 'fig3'], unlock: 'giant', tip: 'vortex', text: 'Ветер сносит стрелы. Сначала убей жреца.' },
  { n: 'Ледяной прииск', type: 'gold', L: 2700, lv: 5.04, goal: 2200, comp: { sword: 2, archer: 1, berserk: 2, bomber: 1 }, draw: ['wall'], aggr: 1.2, start: ['berserk', 'sword', 'archer'], stars: ['t300', 'flags4'], unlock: null, marks: 100, text: 'Самородок вмёрз в лёд. Держи середину.' },
  { n: 'Кнопки на снегу', type: 'hold', L: 2400, lv: 5.1, time: 210, comp: { pin: 4, sword: 2, archer: 2 }, w: 1.1, stars: ['hp60', 'ink300'], unlock: null, wax: 8, text: 'Кнопки прыгают через строй прямо на стрелков.' },
  { n: 'Дуэль на льду', type: 'duel', L: 900, lv: 12.36, hero: 'berserk', foes: ['sword', 'shield,archer', 'berserk', 'pin,pin', 'sword,sword,archer', 'berserk', 'berserk+'], stars: ['parry4', 'hero50'], unlock: 'trap', text: 'Твой берсерк злее, когда ранен. Но не увлекайся.' },
  { n: 'Скрепки', type: 'statue', L: 3000, lv: 5.98, comp: { clip: 2, archer: 2, shield: 1, mage: 1 }, draw: ['wall', 'ring'], aggr: 1.05, start: ['clip', 'shield', 'archer', 'archer'], stars: ['lost20', 't360'], unlock: null, marks: 110, tip: 'trap', text: 'Скрепка цепляет бойца и утаскивает к своим.' },
  { n: 'Снежная крепость', type: 'siege', L: 2800, lv: 3.39, gates: 3, time: 460, comp: { archer: 3, shield: 2, mage: 1, priest: 1 }, aggr: .35, start: ['archer', 'archer', 'archer', 'shield'], stars: ['t360', 'hp80'], unlock: null, marks: 120, text: 'Три стены. Гиганты и подрывники вперёд.' },
  { n: 'Полярная ночь', type: 'night', L: 2500, lv: 18.31, time: 220, comp: { wraith: 5, spear: 3, husk: 1 }, w: 2.6, stars: ['hp60', 'lead5'], unlock: null, wax: 8, text: 'Пустотелы не боятся стрел. Жги их и бей чарами.' },
  { n: 'Циркуль', type: 'boss', boss: 'compass', L: 2100, lv: 4.49, comp: { pin: 2, sword: 2, archer: 1 }, stars: ['hp60', 't330'], unlock: null, wax: 12, text: 'Танцует и чертит круги. Красное внутри или снаружи: смотри, куда бежать.' },
  // 4. Промокашка
  { n: 'Топь', type: 'statue', L: 3000, lv: 5.02, comp: { sword: 2, archer: 2, bomber: 1, mage: 1, berserk: 1 }, draw: ['wall', 'ring'], aggr: 1.05, start: ['sword', 'sword', 'mage', 'archer'], stars: ['t360', 'fig3'], unlock: null, marks: 130, text: 'Трясина вяжет ноги, рисунки быстро впитываются.' },
  { n: 'Чернильный паводок', type: 'hold', L: 2500, lv: 6.26, time: 220, comp: { sword: 3, spit: 3, berserk: 1, archer: 1 }, w: 1.1, flood: 1, stars: ['hp60', 'fig4'], unlock: null, marks: 130, text: 'Лужи по колено. Молнии сегодня бьют особенно зло.' },
  { n: 'Точилки', type: 'ambush', L: 2500, lv: 16.93, army: { sword: 5, archer: 4, shield: 3, bomber: 3, priest: 1, mage: 1 }, groups: [[760, { sharp: 1, sword: 3 }], [1120, { sharp: 1, archer: 3, sword: 1 }], [1480, { sharp: 2, priest: 1, sword: 2 }], [1850, { sharp: 1, mage: 1, archer: 3 }], [2250, { sharp: 2, mage: 1, priest: 1, berserk: 2 }]], stars: ['lost9', 'fig3'], unlock: null, wax: 8, text: 'Спереди точилку не взять. Взрывай или заходи сбоку.' },
  { n: 'Обоз через топь', type: 'caravan', L: 2900, lv: 12.28, army: { sword: 5, archer: 4, shield: 3, priest: 1, bomber: 2, mage: 1 }, groups: [[600, { spit: 2, sword: 3 }], [1000, { clip: 2, archer: 3 }], [1420, { pin: 4, berserk: 1 }], [1850, { mage: 1, shield: 3, sword: 2 }], [2300, { sharp: 1, berserk: 2, archer: 3 }], [2600, { sharp: 1, mage: 1, pin: 3 }]], stars: ['cart70', 'lost11'], unlock: null, marks: 140, text: 'Обоз вязнет. Расчищай дорогу заранее.' },
  { n: 'Болотные маги', type: 'statue', L: 3100, lv: 7.88, comp: { mage: 2, shield: 2, archer: 2, spit: 1 }, draw: ['ring', 'wall'], aggr: 1, start: ['mage', 'shield', 'shield', 'archer'], stars: ['t390', 'lead8'], unlock: null, marks: 150, text: 'Их маги тоже поднимают каракули из луж. Собирай лужи первым.' },
  { n: 'Дуэль великанов', type: 'duel', L: 1000, lv: 21.67, hero: 'giant', foes: ['sword,sword,archer', 'archer,shield,shield', 'berserk,berserk,pin', 'clip,clip,mage', 'giant,archer', 'sharp,sharp,sharp', 'giant+,pin'], stars: ['parry4', 'hero40'], unlock: null, wax: 10, text: 'Медленный, но страшный. Топчи и не зевай с блоком.' },
  { n: 'Ластики-жуки', type: 'statue', L: 3100, lv: 12.65, comp: { rubber: 3, archer: 2, berserk: 1, shield: 1 }, draw: ['wall', 'ring'], aggr: 1.15, start: ['rubber', 'rubber', 'archer', 'shield'], stars: ['t390', 'flags5'], unlock: null, marks: 160, text: 'Жуки сгрызают рисунки. Ставь их там, где жуков уже нет.' },
  { n: 'Ластик', type: 'boss', boss: 'eraser', L: 2200, lv: 5.12, comp: { rubber: 2, sword: 2, archer: 1 }, stars: ['hp60', 't360'], unlock: null, wax: 14, text: 'Стирает полосой всё подряд. Разбежался и замер: бей.' },
  // 5. Горелая книга
  { n: 'Угли', type: 'statue', L: 3100, lv: 6.46, comp: { sword: 2, berserk: 2, bomber: 1, priest: 1, archer: 2 }, draw: ['ring', 'wall'], aggr: 1.15, start: ['berserk', 'sword', 'sword', 'archer', 'archer'], stars: ['t390', 'hp60'], unlock: null, marks: 170, text: 'Страницы вспыхивают под ногами. Стены горят и жгут врага.' },
  { n: 'Горящая стена', type: 'siege', L: 3000, lv: 5, gates: 3, time: 480, comp: { archer: 3, bomber: 1, shield: 2, mage: 1, giant: 1 }, aggr: .4, start: ['archer', 'archer', 'bomber', 'shield', 'shield'], stars: ['t390', 'hp80'], unlock: null, marks: 180, text: 'За последней стеной гигант. Копи чернила заранее.' },
  { n: 'Ночь пепла', type: 'night', L: 2600, lv: 24.01, time: 240, comp: { wraith: 5, spear: 2, husk: 1, spit: 1, wail: 1 }, w: 2.7, stars: ['hp60', 'fig4'], unlock: null, wax: 10, text: 'Крик Безликой гонит бойцов прочь. Знамя помогает.' },
  { n: 'Степлер-дракон', type: 'boss', boss: 'stapler', L: 2200, lv: 7.05, comp: { pin: 1, clip: 2, archer: 1 }, stars: ['hp60', 't360'], unlock: null, wax: 14, text: 'Прибивает скобами к земле. Бей, когда раскроет пасть для зарядки.' },
  { n: 'Золото в огне', type: 'gold', L: 2900, lv: 8.71, goal: 3000, comp: { berserk: 2, sword: 2, mage: 1, archer: 2 }, draw: ['ring', 'wall'], aggr: 1.3, start: ['berserk', 'berserk', 'archer', 'archer'], stars: ['t300', 'flags4'], unlock: null, marks: 190, text: 'Последний самородок плавится. Торопись.' },
  { n: 'Последний обоз', type: 'caravan', L: 3100, lv: 17.74, army: { sword: 5, archer: 5, shield: 4, priest: 2, mage: 1, bomber: 2, berserk: 1 }, groups: [[600, { berserk: 2, pin: 2 }], [1000, { sharp: 1, archer: 3, priest: 1 }], [1450, { husk: 2, spit: 2, wraith: 4 }], [1900, { clip: 2, mage: 1, sword: 3 }], [2350, { giant: 1, archer: 3 }], [2750, { giant: 1, berserk: 3, mage: 1 }]], stars: ['cart60', 'lost14'], unlock: null, marks: 200, text: 'В обозе последние чистые листы. Их ждут.' },
  { n: 'Последняя страница', type: 'statue', L: 3200, lv: 9.4, comp: { sword: 2, archer: 2, shield: 2, berserk: 1, mage: 1, priest: 1, giant: 1 }, draw: ['ring', 'wall'], chiefs: 2, aggr: 1.1, start: ['shield', 'shield', 'sword', 'sword', 'archer', 'archer', 'mage'], stars: ['cross3', 't420'], unlock: null, marks: 220, text: 'Всё красное войско против тебя.' },
  { n: 'Рука с карандашом', type: 'boss', boss: 'hand', L: 2200, lv: 16.13, comp: { sword: 1 }, stars: ['cross5', 'hp60'], unlock: null, wax: 30, text: 'Она дорисовывает врагов прямо при тебе. Перечёркивай.' },
];
export const DIFF = [
  { n: 'Обычная', lv: 0, eco: 1, w: 1, rew: 1 },
  { n: 'Сложная', lv: 2.6, eco: 1.12, w: 1.15, rew: 1.5, d: 'Враг сильнее и богаче, вожди рисуют чаще' },
  { n: 'Безумие', lv: 5.6, eco: 1.25, w: 1.3, rew: 2.2, d: 'Для полностью прокачанного войска' },
];
export const reward = (i, diff, stars, first) => { const b = BATTLES[i], base = 70 + i * 11 + (b.type === 'boss' ? 60 + i * 4 : 0); return Math.round((first ? base + (b.marks || 0) * .4 : base * .3) * DIFF[diff].rew / 5) * 5; };
export const starReward = (i, diff) => Math.round((25 + i * 4) * DIFF[diff].rew / 5) * 5;

export const starText = c => { const n = +c.replace(/\D+/, ''), k = c.replace(/\d+/, ''); return { hp: `Статуя цела на ${n}%`, t: `Победить за ${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`, lost: `Потерять не больше ${n}`, ink: `Не больше ${n} чернил на рисунки`, lead: `Своими руками убить ${n}`, parry: `Отбить ударов: ${n}`, fig: n === 1 ? 'Нарисовать хоть одну фигуру' : `Разных фигур: ${n}`, flags: `Держать флажков сразу: ${n}`, cross: `Перечеркнуть рисунков: ${n}`, cart: `Обоз цел на ${n}%`, hero: `Закончить с ${n}% здоровья` }[k]; };

// Турнир: восемь вождей
export const CHIEFS = [
  { id: 'rush', n: 'Торопыга', d: 'Бежит в атаку с первой секунды', comp: { sword: 3, berserk: 2 }, aggr: 2.2, eco: .95, draw: [], start: ['sword', 'sword', 'sword'] },
  { id: 'wall', n: 'Дед Черта', d: 'Чертит стены и ждёт', comp: { archer: 3, shield: 2, priest: 1 }, aggr: .55, eco: 1.05, draw: ['wall', 'wall', 'wall'], start: ['shield', 'archer', 'archer'] },
  { id: 'fire', n: 'Спичка', d: 'Любит круги и бомбы', comp: { bomber: 3, sword: 2, shield: 1 }, aggr: 1.1, eco: 1, draw: ['ring', 'ring'], start: ['bomber', 'sword', 'sword'] },
  { id: 'bank', n: 'Скряга', d: 'Копит золото, потом выпускает гигантов', comp: { giant: 2, archer: 2, priest: 1 }, aggr: .6, eco: 1.3, draw: ['wall'], start: ['archer', 'archer'], greedy: 1 },
  { id: 'arrow', n: 'Барышня Стрела', d: 'Засыпает стрелами', comp: { archer: 5, shield: 1, sword: 1 }, aggr: .9, eco: 1, draw: ['wall'], start: ['archer', 'archer', 'archer'] },
  { id: 'magic', n: 'Профессор Клякс', d: 'Маги и каракули из каждой лужи', comp: { mage: 3, shield: 2, scribe: 1 }, aggr: .8, eco: 1.1, draw: ['ring', 'wall'], start: ['mage', 'shield'] },
  { id: 'zoo', n: 'Канцеляр', d: 'Приручил кнопки, скрепки и точилки', comp: { pin: 2, clip: 2, sharp: 1, rubber: 1 }, aggr: 1.1, eco: 1.05, draw: [], start: ['pin', 'clip', 'rubber'] },
  { id: 'king', n: 'Красный Король', d: 'Умеет всё и бьёт в слабое место', comp: { sword: 1, archer: 2, shield: 1, berserk: 1, mage: 1, giant: 1, priest: 1 }, aggr: 1, eco: 1.2, draw: ['ring', 'wall'], start: ['sword', 'shield', 'archer', 'archer'], smart: 1 },
];
export const RULES = [
  { id: 'ink2', n: 'Половодье', d: 'Чернил вдвое больше у всех' },
  { id: 'rich', n: 'Щедрый день', d: 'Золото течёт в полтора раза быстрее' },
  { id: 'glass', n: 'Хрупкая бумага', d: 'Все бойцы бьют в полтора раза больнее' },
  { id: 'night', n: 'Без света', d: 'Стрелки видят только освещённых' },
  { id: 'fast', n: 'Беготня', d: 'Все ходят на 35% быстрее' },
  { id: 'storm', n: 'Сквозняк', d: 'Ветер не стихает' },
  { id: 'small', n: 'Малые силы', d: 'Предел войска вдвое меньше' },
];

// Дары «Стирания». f(m) меняет множители команды, once — мгновенно
export const GIFTS = [
  { id: 'hp', n: 'Плотные чернила', d: 'Здоровье бойцов +15%', max: 9, m: { hp: 1.15 } },
  { id: 'dmg', n: 'Острые перья', d: 'Урон бойцов +15%', max: 9, m: { dmg: 1.15 } },
  { id: 'as', n: 'Скоропись', d: 'Бойцы бьют на 10% чаще', max: 6, m: { as: 1.1 } },
  { id: 'ink', n: 'Полная чернильница', d: 'Запас пера +30, приток +35%', max: 5, add: { inkMax: 30 }, m: { inkReg: 1.35 } },
  { id: 'fig', n: 'Широкое перо', d: 'Рисунки сильнее на 25%', max: 6, m: { fig: 1.25 } },
  { id: 'cheap', n: 'Чужой карандаш', d: 'Рисунки дешевле на 15%', max: 4, m: { figCost: .85 } },
  { id: 'pop', n: 'Лишняя страница', d: 'Предел войска +4', max: 6, add: { popMax: 4 } },
  { id: 'gold', n: 'Золотой обрез', d: 'Доход +25%', max: 6, m: { gold: 1.25 } },
  { id: 'steal', n: 'Промокашка', d: 'Бойцы лечатся на 8% урона', max: 3, add: { steal: .08 } },
  { id: 'arrow', n: 'Гусиное оперение', d: 'Стрелки бьют на 30% больнее', max: 4, m: { ranged: 1.3 } },
  { id: 'melee', n: 'Тяжёлая рука', d: 'Ближний бой на 30% больнее', max: 4, m: { melee: 1.3 } },
  { id: 'statue', n: 'Новый постамент', d: 'Статуя чинится полностью, прочность +25%', max: 5, heal: 1, m: { statue: 1.25 } },
  { id: 'turret', n: 'Злая чернильница', d: 'Статуя стреляет вдвое сильнее', max: 4, m: { turret: 2 } },
  { id: 'reborn', n: 'Копирка', d: 'Каждый пятый павший встаёт снова', max: 3, add: { reborn: .2 } },
  { id: 'thorn', n: 'Кнопки в подошвах', d: 'Бойцы возвращают 15% урона', max: 3, add: { thorn: .15 } },
  { id: 'giants', n: 'Наёмник', d: 'Гигант и маг приходят сразу', max: 9, spawn: ['giant', 'mage'] },
  { id: 'troop', n: 'Пополнение', d: 'Сразу шесть бойцов', max: 9, spawn: ['sword', 'sword', 'shield', 'shield', 'archer', 'archer'] },
  { id: 'fire', n: 'Горючие чернила', d: 'Все удары поджигают', max: 3, add: { ignite: 6 } },
  { id: 'hero', n: 'Первый в строю', d: 'Ведомый боец сильнее на 40%', max: 4, m: { lead: 1.4 } },
  { id: 'kill', n: 'Чернила в кровь', d: 'Каждое убийство: +2 чернил', max: 4, add: { killInk: 2 } },
];

// «Чистый лист»: фигуры и чернила ограничены. foes: [x, y, вид], army то же для своих. walk 1 — идут к твоей статуе
export const PUZZLES = [
  { n: 'Закрой дверь', ink: 32, figs: ['wall'], army: [['archer', 200, 90], ['archer', 200, 150], ['archer', 200, 210]], foes: [['sword', 900, 100], ['sword', 930, 150], ['sword', 900, 200]], hint: 'Стрелкам нужно время' },
  { n: 'Горячий круг', ink: 42, figs: ['ring'], army: [['shield', 330, 150], ['archer', 240, 150]], foes: [['sword', 800, 90], ['sword', 830, 130], ['sword', 830, 170], ['sword', 800, 210], ['archer', 960, 150]], hint: 'Маленький круг жарче' },
  { n: 'Две дороги', ink: 58, figs: ['wall', 'ring'], army: [['shield', 320, 150], ['archer', 230, 150]], foes: [['sword', 850, 60], ['sword', 880, 90], ['sword', 850, 230], ['sword', 880, 260]], hint: 'Собери их в одной точке' },
  { n: 'Стенка на стенку', ink: 36, figs: ['charge'], army: [['sword', 200, 90], ['sword', 200, 130], ['sword', 200, 170], ['berserk', 200, 210]], foes: [['sword', 820, 80], ['sword', 820, 120], ['sword', 820, 180], ['sword', 820, 220], ['archer', 900, 110], ['archer', 900, 190]], hint: 'Вперёд, пока злые' },
  { n: 'Не стой под стрелами', ink: 38, figs: ['wall', 'charge'], army: [['sword', 200, 110], ['sword', 200, 150], ['sword', 200, 190]], foes: [['archer', 900, 70], ['archer', 920, 120], ['archer', 920, 180], ['archer', 900, 230]], hint: 'Стена ловит стрелы' },
  { n: 'Молния любит кучу', ink: 34, figs: ['bolt'], army: [['shield', 300, 150]], foes: [['wraith', 760, 120], ['wraith', 780, 150], ['wraith', 760, 180], ['wraith', 800, 100], ['wraith', 800, 200], ['spear', 860, 150]], hint: 'Жди, пока сойдутся у щита' },
  { n: 'Последний рубеж', ink: 44, figs: ['banner'], army: [['shield', 300, 130], ['shield', 300, 170], ['sword', 270, 150]], foes: [['sword', 820, 90], ['sword', 820, 130], ['sword', 820, 170], ['sword', 820, 210], ['archer', 940, 150]], hint: 'Под знаменем не падают' },
  { n: 'Мина для гиганта', ink: 92, figs: ['trap'], army: [['archer', 180, 70], ['archer', 180, 120], ['archer', 180, 180], ['archer', 180, 230]], foes: [['giant', 900, 150]], hint: 'Он идёт прямо, не сворачивая' },
  { n: 'Водоворот', ink: 74, figs: ['vortex', 'ring'], army: [['shield', 280, 150]], foes: [['sword', 780, 40], ['sword', 820, 150], ['sword', 780, 260], ['archer', 900, 150]], hint: 'Стяни и подожги' },
  { n: 'Лужи', ink: 80, figs: ['bolt', 'wall'], puds: [[560, 90], [600, 150], [560, 210], [660, 150]], army: [['shield', 330, 130], ['archer', 250, 110], ['archer', 250, 190]], foes: [['shield', 860, 110], ['sword', 830, 150], ['sword', 830, 190], ['shield', 860, 210]], hint: 'По луже ток идёт дальше' },
  { n: 'Прыгуны', ink: 50, figs: ['ring', 'banner'], army: [['shield', 260, 120], ['shield', 260, 180], ['archer', 160, 150]], foes: [['pin', 760, 60], ['pin', 780, 100], ['pin', 800, 140], ['pin', 800, 170], ['pin', 780, 210], ['pin', 760, 250], ['clip', 880, 110], ['clip', 880, 190]], hint: 'Они прыгают к лучнику' },
  { n: 'Красная черта', ink: 56, figs: ['wall', 'charge'], red: 1, army: [['berserk', 200, 110], ['berserk', 200, 150], ['sword', 200, 190]], foes: [['chief', 900, 150], ['archer', 840, 110], ['shield', 790, 150]], hint: 'Недорисованное можно перечеркнуть' },
  { n: 'Взрывная цепь', ink: 92, figs: ['trap', 'ring'], army: [['shield', 240, 150], ['archer', 170, 150]], foes: [['husk', 800, 150], ['wraith', 760, 110], ['wraith', 760, 190], ['spear', 850, 150]], hint: 'Огонь подрывает ловушки' },
  { n: 'Узкое место', ink: 64, figs: ['wall', 'bolt'], army: [['archer', 180, 120], ['archer', 180, 180], ['shield', 300, 150]], foes: [['sword', 800, 50], ['sword', 800, 110], ['sword', 800, 190], ['sword', 800, 250], ['berserk', 880, 150]], hint: 'Оставь в стене щель' },
  { n: 'Точилка', ink: 74, figs: ['vortex', 'trap'], army: [['sword', 220, 100], ['sword', 220, 150], ['sword', 220, 200]], foes: [['sharp', 860, 150], ['archer', 960, 150]], hint: 'Спереди её не взять' },
  { n: 'Спасти жреца', ink: 60, figs: ['wall', 'ring', 'banner'], army: [['priest', 420, 150], ['shield', 260, 150], ['archer', 180, 150]], keep: 'priest', foes: [['berserk', 860, 80], ['berserk', 860, 220], ['pin', 900, 150]], hint: 'Жрец должен уцелеть' },
  { n: 'Против ветра', ink: 66, figs: ['charge', 'wall', 'vortex'], wind: 1, army: [['sword', 200, 80], ['sword', 200, 120], ['sword', 200, 180], ['sword', 200, 220]], foes: [['archer', 880, 90], ['archer', 880, 210], ['shield', 780, 120], ['shield', 780, 180]], hint: 'Стрелы сносит вбок' },
  { n: 'Стёртые', ink: 84, figs: ['ring', 'bolt', 'vortex'], army: [['shield', 260, 120], ['shield', 260, 180]], foes: [['wraith', 720, 40], ['wraith', 740, 90], ['wraith', 760, 130], ['wraith', 760, 170], ['wraith', 740, 210], ['wraith', 720, 260], ['husk', 860, 150], ['spit', 900, 100]], hint: 'Много слабых и один крепкий' },
  { n: 'Канцелярский налёт', ink: 90, figs: ['wall', 'ring', 'trap', 'vortex'], army: [['shield', 260, 150], ['archer', 170, 110], ['archer', 170, 190]], foes: [['pin', 760, 70], ['pin', 760, 230], ['clip', 820, 150], ['sharp', 900, 110], ['rubber', 860, 200]], hint: 'Жук съест первый рисунок' },
  { n: 'Чистовик', ink: 180, figs: ['wall', 'ring', 'bolt', 'charge', 'banner', 'vortex', 'trap'], army: [['sword', 220, 110], ['sword', 220, 190], ['shield', 290, 150], ['archer', 160, 150]], foes: [['giant', 940, 150], ['sword', 800, 100], ['sword', 800, 150], ['sword', 800, 200], ['archer', 960, 150]], hint: 'Здесь пригодится всё' },
];

export const ACH = [
  { id: 'kill', n: 'Кровавые чернила', d: 'Убить врагов', st: 'kills', g: [100, 1000, 5000, 20000] },
  { id: 'lead', n: 'Сам себе герой', d: 'Убить врагов своими руками', st: 'lead', g: [25, 200, 1000, 4000] },
  { id: 'parry', n: 'Не сегодня', d: 'Отбить удары в последний миг', st: 'parry', g: [10, 100, 500, 2000] },
  { id: 'combo', n: 'Раз, два, три', d: 'Довести серию до добивающего', st: 'combo', g: [20, 200, 1000, 4000] },
  { id: 'draw', n: 'Рука набита', d: 'Оживить рисунки', st: 'draws', g: [30, 300, 1500, 5000] },
  { id: 'cross', n: 'Красным по белому', d: 'Перечеркнуть чужие рисунки', st: 'cross', g: [5, 50, 200, 800] },
  { id: 'mix', n: 'Химик', d: 'Соединить два рисунка в один эффект', st: 'mix', g: [3, 30, 150, 600] },
  { id: 'break', n: 'Дрогнули', d: 'Обратить войско в бегство', st: 'breaks', g: [3, 30, 150, 500] },
  { id: 'boss', n: 'Уборка на столе', d: 'Победить боссов', st: 'bosses', g: [1, 6, 18, 60] },
  { id: 'star', n: 'Отличник', d: 'Собрать звёзды', st: 'stars', g: [15, 60, 180, 360] },
  { id: 'night', n: 'Не стёрли', d: 'Лучшая ночь в «Стирании»', st: 'night', g: [5, 12, 25, 40] },
  { id: 'cup', n: 'Кубок писаря', d: 'Выиграть турниры', st: 'cups', g: [1, 5, 20, 60] },
  { id: 'page', n: 'Чистовик', d: 'Решить задачи «Чистого листа»', st: 'pages', g: [3, 10, 20] },
  { id: 'hat', n: 'В яблочко', d: 'Попасть в голову, ведя лучника', st: 'heads', g: [5, 50, 250, 1000] },
];
export const achRew = i => [{ marks: 60 }, { marks: 200, wax: 3 }, { marks: 600, wax: 8 }, { marks: 1500, wax: 20 }][i];

export const BOSSES = {
  blot:     { n: 'Клякса', hp: 3300, r: 58, h: 130, sp: 60, dmg: 46, type: 'blunt', arm: { pierce: .7, blunt: .8, slash: 1 } },
  scissors: { n: 'Ножницы', hp: 4300, r: 44, h: 190, sp: 120, dmg: 58, type: 'slash', arm: { slash: .7, pierce: .8, blunt: 1.2 } },
  compass:  { n: 'Циркуль', hp: 5200, r: 40, h: 210, sp: 105, dmg: 78, type: 'pierce', arm: { pierce: .6, slash: .85, magic: 1.2 } },
  eraser:   { n: 'Ластик', hp: 5550, r: 60, h: 120, sp: 70, dmg: 84, type: 'blunt', arm: { blunt: .6, pierce: .8, slash: 1.1 } },
  stapler:  { n: 'Степлер-дракон', hp: 7400, r: 62, h: 150, sp: 76, dmg: 72, type: 'pierce', arm: { slash: .7, pierce: .6, magic: 1.1 } },
  hand:     { n: 'Рука с карандашом', hp: 8800, r: 70, h: 240, sp: 60, dmg: 105, type: 'blunt', arm: { pierce: .8 } },
};
