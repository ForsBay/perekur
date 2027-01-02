// «Рикошет»: таблицы. Миры, уровни, боссы, усиления, умения, мастерская
export const WORLDS = [
  { n: 'Неон', floor: [.035, .04, .1], line: '#3d6bff', hue: [212, 265, 320, 185], sky: '#0a0d24' },
  { n: 'Пороховая', floor: [.09, .035, .03], line: '#ff6a2c', hue: [12, 32, 350, 48], sky: '#1c0907' },
  { n: 'Изумруд', floor: [.02, .07, .065], line: '#1fe0a0', hue: [158, 188, 96, 215], sky: '#04171a' },
  { n: 'Кузня', floor: [.07, .05, .035], line: '#ffb52e', hue: [38, 18, 205, 52], sky: '#170f08' },
  { n: 'Пинбол', floor: [.075, .025, .09], line: '#ff49c8', hue: [318, 280, 190, 45], sky: '#190619' },
  { n: 'Лёд', floor: [.035, .07, .11], line: '#7fe4ff', hue: [196, 214, 176, 260], sky: '#071724' },
  { n: 'Логово', floor: [.06, .03, .085], line: '#a86bff', hue: [272, 120, 300, 80], sky: '#110820' },
  { n: 'Ядро', floor: [.085, .025, .04], line: '#ff3b5c', hue: [350, 24, 285, 200], sky: '#1b050c' },
];
/* виды блоков. Вес w добавляет уровень, hp — доля от обычной прочности */
export const KINDS = {
  cube: { n: 'Блок', hp: 1 }, wedge: { n: 'Клин', hp: .8 }, bomb: { n: 'Бомба', hp: .6, d: 'Взрывает всё вокруг' }, row: { n: 'Лазер', hp: .8, d: 'Разбей, и луч прожжёт весь ряд' }, col: { n: 'Лазер', hp: .8, d: 'Разбей, и луч прожжёт весь столбец' },
  armor: { n: 'Броня', hp: 1.1, d: 'Снизу урон меньше половины, бей сбоку или сверху' }, ghost: { n: 'Призрак', hp: .8, d: 'Через ход шарики летят сквозь него' }, crystal: { n: 'Кристалл', hp: 1, d: 'Не тронул за залп, он зарастает' },
  gold: { n: 'Золото', hp: 1.5, d: 'Вчетверо больше опыта и монеты' }, chest: { n: 'Сундук', hp: 2.6, d: 'Внутри бесплатное усиление' }, steel: { n: 'Сталь', hp: 1, d: 'Не бьётся. Отражает шарики' }, bumper: { n: 'Отбойник', hp: 1, d: 'Каждый отскок усиливает шарик' },
  guard: { n: 'Страж', hp: 1.2, d: 'Пока стражи живы, босс почти не получает урона' }, shot: { n: 'Снаряд', hp: .8, d: 'Летит вниз по два ряда. Сбей его' }, slime: { n: 'Слизь', hp: .6 },
  portal: { n: 'Портал', d: 'Влетел в один, вылетел из другого' }, plus: { n: 'Шарики' }, split: { n: 'Раздвоение', d: 'Каждый шарик сквозь кольцо делится' }, heart: { n: 'Сердце' },
};
export const BOSSES = {
  slime: { n: 'Король-студень', d: 'Плодит слизь. Бей его самого', hp: 1 }, knight: { n: 'Щитоносец', d: 'Щит ходит по кругу, бей с открытой стороны', hp: .85 }, magnet: { n: 'Магнит', d: 'Притягивает шарики, потом отталкивает', hp: 1.1 }, smith: { n: 'Кузнец', d: 'Куёт броню соседям', hp: 1 },
  twins: { n: 'Близнецы', d: 'Бей того, у кого горят глаза', hp: .62 }, spider: { n: 'Паучиха', d: 'Бросает снаряды. Сбивай их по пути', hp: .95 }, eye: { n: 'Око', d: 'Сначала разбей стражей вокруг', hp: .85 }, dragon: { n: 'Ядро', d: 'Стражи, снаряды и ярость на половине здоровья', hp: 1.25 },
};
/* усиления забега: max уровней, d(l) — что будет на уровне l */
const pc = v => Math.round(v * 100) + '%';
export const PERKS = {
  balls: { n: 'Больше шариков', d: (l, k) => `+${Math.round(4 * k)} шариков в залп`, max: 8, ic: 'balls', c: '#6fd3ff' },
  dmg: { n: 'Тяжёлый удар', d: l => `Каждый удар сильнее на 25%. Сейчас ${pc(.25 * (l - 1))}, станет ${pc(.25 * l)}`, max: 8, ic: 'fist', c: '#ff9a5c' },
  fire: { n: 'Огонь', d: l => `Каждый ${[6, 5, 4, 3, 2][l - 1]}-й шарик поджигает: блок горит до конца залпа`, max: 5, ic: 'fire', c: '#ff6a2c' },
  bolt: { n: 'Молния', d: l => `Каждый ${[14, 11, 9, 7, 5][l - 1]}-й удар бьёт молнией по ${1 + l} соседям`, max: 5, ic: 'bolt', c: '#8ab6ff' },
  ice: { n: 'Мороз', d: l => `Каждый ${[7, 6, 5, 4, 3][l - 1]}-й шарик морозит: по замёрзшим урон больше на 60%`, max: 5, ic: 'ice', c: '#8ff0ff' },
  boom: { n: 'Цепной взрыв', d: l => `Разбитый блок взрывается: соседи теряют ${pc(.12 + .08 * l)} его прочности`, max: 5, ic: 'boom', c: '#ffb52e' },
  drill: { n: 'Бур', d: (l, k) => `Первые ${Math.round(2 * l * k)} шариков летят сквозь блоки`, max: 5, ic: 'drill', c: '#d9c7a0' },
  split: { n: 'Деление', d: l => `Каждый ${[6, 5, 4, 3, 2][l - 1]}-й шарик при первом ударе делится на два`, max: 5, ic: 'split', c: '#9dff8a' },
  seek: { n: 'Самонаводка', d: l => `После стены ${pc(.2 * l)} шариков сами летят к ближнему блоку`, max: 4, ic: 'seek', c: '#ff7ad9' },
  floor: { n: 'Батут', d: (l, k) => `Первые ${Math.round(5 * l * k)} упавших шариков отскочат от пола`, max: 5, ic: 'floor', c: '#7dffcf' },
  crit: { n: 'Точный удар', d: l => `${6 * l}% ударов бьют в пять раз сильнее`, max: 5, ic: 'crit', c: '#ffe14a' },
  laser: { n: 'Лучи', d: l => `Каждый ${[26, 22, 18, 14, 10][l - 1]}-й удар прожигает весь столбец`, max: 5, ic: 'laser', c: '#ff5c8a' },
  shard: { n: 'Осколки', d: l => `Каждый ${[5, 4, 3, 2, 1][l - 1]}-й разбитый блок выпускает ещё два шарика`, max: 5, ic: 'shard', c: '#c6a8ff' },
  turret: { n: 'Турель', d: l => `У пола ${l > 1 ? l + ' турели стреляют' : 'стоит турель и стреляет'} по ближним блокам весь залп`, max: 4, ic: 'turret', c: '#b8d0e8' },
  saw: { n: 'Пила', d: l => `Ездит вдоль нижней линии и пилит ${l > 2 ? 'три нижних ряда' : l > 1 ? 'два нижних ряда' : 'нижний ряд'}`, max: 3, ic: 'saw', c: '#e0e6f0' },
  hole: { n: 'Чёрная дыра', d: l => `Каждый залп появляется в гуще блоков и рвёт их. Сила ${l}`, max: 4, ic: 'hole', c: '#a86bff' },
  heat: { n: 'Разгон', d: l => `От каждой стены шарик бьёт сильнее на ${8 * l}%, пока не упадёт`, max: 5, ic: 'heat', c: '#ff8f4a' },
  rage: { n: 'Азарт', d: l => `Каждый разбитый блок даёт +${2 * l}% урона до конца залпа`, max: 5, ic: 'rage', c: '#ff4a5e' },
  giant: { n: 'Ядро', d: l => `Последний шарик залпа огромный и бьёт в ${8 + 6 * l} раз сильнее`, max: 4, ic: 'giant', c: '#ffd9a0' },
  study: { n: 'Опыт', d: l => `Опыта больше на ${20 * l}%`, max: 3, ic: 'study', c: '#a8ffe9' },
  cell: { n: 'Батарея', d: l => `Умения заряжаются быстрее на ${30 * l}%`, max: 3, ic: 'cell', c: '#73ff73' },
  life: { n: 'Сердце', d: () => 'Плюс одно сердце сразу', max: 3, ic: 'life', c: '#ff6f91' },
};
/* слияния: оба усиления хотя бы третьего уровня -> в выборе появляется золотая карта */
export const EVOS = {
  volcano: { n: 'Вулкан', of: ['fire', 'boom'], d: 'Поджигают все шарики, а горящий блок взрывается втрое сильнее', ic: 'volcano' },
  storm: { n: 'Гроза', of: ['bolt', 'crit'], d: 'Молния летит ещё по трём блокам и всегда бьёт впятеро', ic: 'storm' },
  blizzard: { n: 'Метель', of: ['ice', 'shard'], d: 'Морозят все шарики, замёрзшие блоки рассыпаются на осколки', ic: 'blizzard' },
  borer: { n: 'Проходчик', of: ['drill', 'dmg'], d: 'Сквозь блоки летит половина залпа', ic: 'borer' },
  battery: { n: 'Батарея пушек', of: ['turret', 'seek'], d: 'Турели бьют вдвое чаще и взрывают цель', ic: 'battery' },
  swarm: { n: 'Рой', of: ['balls', 'split'], d: 'Каждый шарик делится при первом ударе', ic: 'swarm' },
  prism: { n: 'Призма', of: ['laser', 'heat'], d: 'Луч прожигает и столбец, и ряд', ic: 'prism' },
};
export const ABILS = {
  meteor: { n: 'Метеор', d: 'Укажи место, и туда рухнет метеор', cost: 45, aim: 1, when: 'any', lv: 1, ic: 'meteor' }, push: { n: 'Отбой', d: 'Все блоки уходят на два ряда вверх', cost: 70, when: 'aim', lv: 2, ic: 'push' },
  focus: { n: 'Фокус', d: 'Все шарики летят в точку и бьют вдвое сильнее', cost: 40, aim: 1, when: 'fly', lv: 4, ic: 'focus' }, again: { n: 'Дубль', d: 'После этого залпа ряды не опустятся', cost: 55, when: 'any', lv: 7, ic: 'again' },
};
export const SHOP = {
  ball: { n: 'Запас шариков', d: l => `+${l} к стартовым шарикам`, max: 10, c: 60 }, power: { n: 'Закалка', d: l => `Урон +${6 * l}%`, max: 10, c: 70 }, heart: { n: 'Запасное сердце', d: l => `Сердец на старте: ${3 + l}`, max: 2, c: 300 }, start: { n: 'Быстрый старт', d: l => `Усилений на старте: ${l}`, max: 3, c: 260 },
  charge: { n: 'Заряд', d: l => `Умения заряжены на ${15 * l}% с начала`, max: 5, c: 90 }, roll: { n: 'Пересдача', d: l => `Бесплатных замен карт за уровень: ${1 + l}`, max: 4, c: 120 }, luck: { n: 'Удача', d: l => `Сундуков и золота больше на ${15 * l}%`, max: 5, c: 110 }, greed: { n: 'Жадность', d: l => `Монет больше на ${10 * l}%`, max: 5, c: 130 },
};
export const shopCost = (k, l) => Math.round(SHOP[k].c * (1 + l * .75 + l * l * .12) / 5) * 5;

/* 40 уровней: имя, что добавлено (веса блоков), особый приём tw, боссы посередине и в конце */
const L = (n, boss, mid, mix, tw = {}) => ({ n, boss, mid, mix, tw });
export const LEVELS = [
  L('Первый рикошет', 'slime', '', { wedge: 8 }, { waves: 20 }), L('Клинья', 'knight', 'slime', { wedge: 30 }, { waves: 26 }), L('Золотая жила', 'slime', 'knight', { wedge: 12, gold: 9 }, { waves: 28 }), L('Кольца', 'magnet', 'slime', { wedge: 14, split: 5 }, {}), L('Башни неона', 'twins', 'knight', { wedge: 16, gold: 3 }, { pat: ['tower', 'castle', 'arch'] }),
  L('Запал', 'smith', 'slime', { wedge: 10, bomb: 12 }, {}), L('Прострел', 'knight', 'magnet', { wedge: 10, row: 7, col: 7 }, {}), L('Бомбосклад', 'twins', 'smith', { bomb: 24, wedge: 8 }, { hp: 1.15 }), L('Фейерверк', 'magnet', 'twins', { bomb: 10, row: 6, col: 6, gold: 4 }, {}), L('Пороховой погреб', 'smith', 'knight', { bomb: 13, wedge: 14, col: 6, chest: 1 }, { pat: ['castle', 'rings', 'block'] }),
  L('Два входа', 'spider', 'slime', { wedge: 12, portal: 3 }, {}), L('Сквозняк', 'magnet', 'spider', { portal: 4, bomb: 6, wedge: 12 }, {}), L('Карусель', 'twins', 'magnet', { wedge: 12, portal: 2, gold: 4 }, { shift: 1 }), L('Лабиринт', 'knight', 'spider', { steel: 5, portal: 3, wedge: 10 }, { pat: ['maze', 'tunnel', 'zig'] }), L('Изумрудный трон', 'spider', 'twins', { portal: 3, row: 5, bomb: 6, chest: 1, wedge: 10 }, {}),
  L('Броня', 'smith', 'knight', { armor: 18, wedge: 8 }, {}), L('Горн', 'spider', 'smith', { armor: 12, bomb: 11 }, {}), L('Стальные рёбра', 'knight', 'twins', { steel: 6, armor: 8, col: 6, wedge: 8 }, { pat: ['tunnel', 'tower', 'stripe'] }), L('Наковальня', 'smith', 'magnet', { armor: 15, row: 6, gold: 4 }, { shift: 1 }), L('Главный кузнец', 'smith', 'spider', { armor: 14, bomb: 8, steel: 3, chest: 1, wedge: 6 }, {}),
  L('Отбойники', 'magnet', 'slime', { bumper: 6, wedge: 12 }, {}), L('Мультибол', 'twins', 'magnet', { bumper: 5, split: 8, wedge: 8 }, {}), L('Джекпот', 'eye', 'slime', { bumper: 5, gold: 13 }, {}), L('Бешеный стол', 'spider', 'twins', { bumper: 7, bomb: 9, portal: 2 }, { shift: 1 }), L('Большой выигрыш', 'eye', 'smith', { bumper: 5, gold: 5, row: 5, col: 5, chest: 2 }, { pat: ['rings', 'diamond', 'heart'] }),
  L('Мерзлота', 'eye', 'spider', { crystal: 20, wedge: 10 }, {}), L('Призраки', 'twins', 'eye', { ghost: 22, wedge: 8 }, {}), L('Торосы', 'knight', 'magnet', { crystal: 14, ghost: 8, bomb: 8 }, { pat: ['zig', 'pyramid', 'castle'] }), L('Тонкий лёд', 'spider', 'eye', { crystal: 12, ghost: 10, portal: 3, split: 3 }, {}), L('Ледяное око', 'eye', 'smith', { crystal: 14, armor: 8, col: 6, chest: 1 }, {}),
  L('Кладка', 'spider', 'eye', { ghost: 10, bomb: 9, wedge: 12 }, { shift: 1 }), L('Паутина', 'spider', 'spider', { portal: 4, crystal: 9, steel: 3, wedge: 8 }, {}), L('Тёмные ходы', 'eye', 'knight', { steel: 5, ghost: 12, row: 6 }, { pat: ['maze', 'tunnel', 'rings'] }), L('Рой', 'twins', 'spider', { split: 6, bomb: 10, armor: 8 }, { hp: .8, dense: 1.25 }), L('Матка', 'spider', 'twins', { ghost: 9, crystal: 9, armor: 7, bomb: 7, chest: 1 }, {}),
  L('Оболочка', 'eye', 'smith', { armor: 12, steel: 3, bomb: 8, bumper: 2 }, {}), L('Реактор', 'magnet', 'eye', { row: 8, col: 8, bomb: 10, crystal: 8 }, {}), L('Расплав', 'dragon', 'spider', { bomb: 14, ghost: 8, gold: 5 }, { shift: 1 }), L('Критическая масса', 'dragon', 'twins', { armor: 9, crystal: 9, bomb: 9, portal: 2, split: 3 }, { dense: 1.1 }), L('Ядро', 'dragon', 'dragon', { armor: 8, crystal: 7, ghost: 7, bomb: 9, row: 4, col: 4, bumper: 2, chest: 1 }, { waves: 50 }),
];
export const waves = i => LEVELS[i].tw.waves || 30 + Math.floor(i * .4);
