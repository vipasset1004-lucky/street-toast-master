export const INGREDIENTS = {
  bread: {
    id: 'bread',
    name: '식빵',
    emoji: '🍞',
    type: 'griddle',
    cookTime: 2.1,
    burnTime: 4.5,
    maxPerPlate: 2,
    price: 700,
    layerClass: 'sl-bread',
  },
  egg: {
    id: 'egg',
    name: '계란',
    emoji: '🍳',
    type: 'griddle',
    cookTime: 3.0,
    burnTime: 4.2,
    maxPerPlate: 2,
    price: 900,
    layerClass: 'sl-egg',
  },
  ham: {
    id: 'ham',
    name: '햄',
    emoji: '🍖',
    type: 'griddle',
    cookTime: 2.3,
    burnTime: 3.9,
    maxPerPlate: 2,
    price: 1000,
    layerClass: 'sl-ham',
  },
  bacon: {
    id: 'bacon',
    name: '베이컨',
    emoji: '🥓',
    type: 'griddle',
    cookTime: 2.7,
    burnTime: 3.5,
    maxPerPlate: 2,
    price: 1400,
    unlockDay: 3,
    layerClass: 'sl-bacon',
  },
  veggie: {
    id: 'veggie',
    name: '야채',
    emoji: '🥬',
    type: 'topping',
    maxPerPlate: 1,
    price: 500,
    layerClass: 'sl-veggie',
  },
  cheese: {
    id: 'cheese',
    name: '치즈',
    emoji: '🧀',
    type: 'topping',
    maxPerPlate: 2,
    price: 700,
    layerClass: 'sl-cheese',
  },
  ketchup: {
    id: 'ketchup',
    name: '케첩',
    emoji: '🍅',
    type: 'sauce',
    unlockDay: 4,
    maxPerPlate: 1,
    price: 350,
    layerClass: 'sl-ketchup',
  },
  mayo: {
    id: 'mayo',
    name: '마요',
    emoji: '🥛',
    type: 'sauce',
    unlockDay: 4,
    maxPerPlate: 1,
    price: 350,
    layerClass: 'sl-mayo',
  },
  mustard: {
    id: 'mustard',
    name: '겨자',
    emoji: '💛',
    type: 'sauce',
    unlockDay: 4,
    maxPerPlate: 1,
    price: 350,
    layerClass: 'sl-mustard',
  },
};

export const ORDER_DISPLAY_KEYS = [
  'bread',
  'egg',
  'veggie',
  'ham',
  'bacon',
  'cheese',
  'ketchup',
  'mayo',
  'mustard',
];

export const CUSTOMER_TYPES = [
  { name: '등교 학생', avatar: '🧑‍🎓', patience: 38, tipMult: 1.0, vip: false },
  { name: '출근 직장인', avatar: '👩‍💼', patience: 28, tipMult: 1.35, vip: false },
  { name: '동네 단골', avatar: '🧔', patience: 44, tipMult: 1.05, vip: false },
  { name: '헬스 운동러', avatar: '🏋️', patience: 34, tipMult: 1.2, vip: false },
  { name: 'VIP 미식가', avatar: '👑', patience: 30, tipMult: 1.65, vip: true },
];

export const UPGRADES = [
  {
    id: 'griddle',
    name: '🔥 철판 확장',
    desc: '동시에 더 많은 재료를 구울 수 있어요 (4 → 6 → 9칸)',
    maxLevel: 2,
    costs: [10000, 24000],
    values: [4, 6, 9],
  },
  {
    id: 'nonstick',
    name: '🛡️ 논스틱 코팅',
    desc: '재료가 타기까지의 여유 시간이 크게 늘어납니다',
    maxLevel: 3,
    costs: [8000, 18000, 35000],
    values: [1.0, 1.45, 1.9, 2.5],
  },
  {
    id: 'burner',
    name: '⚡ 고화력 버너',
    desc: '빵, 계란, 햄이 훨씬 빠르게 노릇하게 익어요',
    maxLevel: 3,
    costs: [9000, 20000, 38000],
    values: [1.0, 1.22, 1.45, 1.72],
  },
  {
    id: 'plates',
    name: '🍽️ 조립 접시 추가',
    desc: '접시를 3개로 늘려 여러 주문을 동시에 조립하세요',
    maxLevel: 1,
    costs: [15000],
    values: [2, 3],
  },
  {
    id: 'butter',
    name: '🧈 프리미엄 버터',
    desc: '모든 토스트 판매 가격과 팁이 영구 상승합니다',
    maxLevel: 3,
    costs: [10000, 24000, 45000],
    values: [1.0, 1.25, 1.55, 1.9],
  },
];

export function getDayConfig(day) {
  const duration = day === 1 ? 80 : 90;
  const goal = Math.round((11000 + (day - 1) * 7500) / 500) * 500;
  const maxCustomers = 3;
  const spawnInterval = Math.max(3.6, 8.2 - (day - 1) * 0.75);
  const rushTimeLeft = day === 1 ? 20 : 28;
  return { duration, goal, maxCustomers, spawnInterval, rushTimeLeft };
}
