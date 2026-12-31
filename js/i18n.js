// Bilingual EN/KO Localization for Street Toast Master
const LANG_KEY = 'street_toast_lang_v1';

let currentLang = detectInitialLang();

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {
    // ignore
  }
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('ko') ? 'ko' : 'en';
}

export function getLang() { return currentLang; }
export function setLang(lang) {
  currentLang = lang === 'ko' ? 'ko' : 'en';
  try { localStorage.setItem(LANG_KEY, currentLang); } catch {}
  return currentLang;
}
export function toggleLang() { return setLang(currentLang === 'ko' ? 'en' : 'ko'); }

export const STRINGS = {
  ko: {
    pageTitle: '철판 토스트 마스터 | Street Toast Master',
    badge: '🔥 STREET FOOD TYCOON',
    logoTop: '철판 토스트',
    logoBottom: '마스터',
    subtitle: '1개는 쉽다. 4개가 동시에 밀려오기 전까지는.',
    startBtn: '영업 시작하기',
    shopBtn: '🛒 업그레이드 상점',
    howtoBtn: '❓ 게임 방법',
    day4Btn: '🔥 DAY 4 소스지옥 바로 체험',
    resetBtn: '초기화',
    griddleLabel: '🔥 철판',
    griddleHint: '노릇해지면 탭해서 접시로!',
    assemblyLabel: '🍽️ 조립대',
    assemblyHint: '밑빵 → 순서대로 토핑 → 윗빵 → 서빙',
    trashBtn: '🗑️ 비우기',
    tagGriddle: '철판',
    tagTopping: '토핑',
    quickServe: '빠른서빙',
    quickServeTag: '자동매칭',
    sauceLocked: '🔒 DAY 4 최고난이도 해금: 🍅 케첩 · 🥛 마요 · 💛 겨자 (윗빵 덮기 전!)',
    rushBanner: '⚡ 피크타임 러시! 손님이 몰려옵니다!',
    buffBadge: '🤖 알바생 지원 중 (안 탐!)',
    waitingCust: '손님 대기 중...',
    lockedCust: '🔒 곧 손님 증가',
    emptyGriddle: '빈 철판',
    putBottomBread: '🍞 밑빵 올리기',
    closedBadge: '완성!',
    stCooking: '굽는 중',
    stPerfect: '✨완벽!',
    stWarning: '⚠️위험!',
    stBurnt: '💨탐!',
    heat0: '중불',
    heat1: '강불 🔥',
    heat2: '초강불 🔥🔥',
    heat3: '마스터 화력 ⚡',
    bottomBread: '밑빵',
    topBread: '윗빵',
    moneyFmt: (n) => `₩${Math.max(0, Math.round(n)).toLocaleString('ko-KR')}`,
    ingNames: { bread: '식빵', egg: '계란', ham: '햄', bacon: '베이컨', veggie: '야채', cheese: '치즈', ketchup: '케첩', mayo: '마요', mustard: '겨자' },
    custNames: ['등교 학생', '출근 직장인', '동네 단골', '헬스 운동러', 'VIP 미식가'],
    pauseTitle: '⏸️ 잠시 쉬는 중',
    pauseDesc: '철판 불을 잠시 줄여놓았습니다.',
    resumeBtn: '계속 영업하기',
    restartBtn: '오늘 다시 시작',
    quitBtn: '타이틀로 나가기',
    shopTitle: '🛒 가게 업그레이드',
    shopClose: '닫기',
    helperTitle: '🤖 자동 뒤집기 알바 (1일 무료)',
    helperDesc: '다음 영업 동안 재료가 절대 타지 않아요!',
    helperHire: '📺 무료 고용',
    helperDone: '✅ 고용 완료',
    resSuccess: (d) => `DAY ${d} 영업 대성공!`,
    resFail: (d) => `DAY ${d} 목표 미달...`,
    resSubOk: (g) => `목표(${g})를 달성했어요!`,
    resSubNo: (g, diff) => `목표(${g})까지 ${diff} 부족했어요.`,
    nextDayBtn: (d) => `DAY ${d} 시작 ➡️`,
    retryDayBtn: '오늘 다시 도전 🔄',
    adDouble: '📺 광고 보고 오늘 수익 2배 받기!',
    adContinue: '📺 광고 보고 30초 연장 영업!',
  },
  en: {
    pageTitle: 'Street Toast Master | Cooking Tycoon',
    badge: '🔥 STREET FOOD TYCOON',
    logoTop: 'STREET TOAST',
    logoBottom: 'MASTER',
    subtitle: 'Making 1 toast is easy. Until 3 rush orders hit the griddle!',
    startBtn: 'OPEN SHOP',
    shopBtn: '🛒 Upgrade Shop',
    howtoBtn: '❓ How to Play',
    day4Btn: '🔥 Try DAY 4 Sauce Chaos',
    resetBtn: 'Reset',
    griddleLabel: '🔥 Griddle',
    griddleHint: 'Tap when golden to plate!',
    assemblyLabel: '🍽️ Assembly',
    assemblyHint: 'Bottom bread → Order fillings → Top bread',
    trashBtn: '🗑️ Clear',
    tagGriddle: 'Grill',
    tagTopping: 'Top',
    quickServe: 'Serve',
    quickServeTag: 'Auto-Match',
    sauceLocked: '🔒 DAY 4 Unlocks: 🍅 Ketchup · 🥛 Mayo · 💛 Mustard (Before top bread!)',
    rushBanner: '⚡ RUSH HOUR! Orders flooding in!',
    buffBadge: '🤖 Auto-Flipper Active (No Burn!)',
    waitingCust: 'Waiting...',
    lockedCust: '🔒 More Soon',
    emptyGriddle: 'Empty',
    putBottomBread: '🍞 Bottom Bread',
    closedBadge: 'READY!',
    stCooking: 'Cooking',
    stPerfect: '✨Perfect!',
    stWarning: '⚠️Hurry!',
    stBurnt: '💨Burnt!',
    heat0: 'Med Heat',
    heat1: 'High 🔥',
    heat2: 'Super 🔥🔥',
    heat3: 'Master ⚡',
    bottomBread: 'Bot',
    topBread: 'Top',
    moneyFmt: (n) => `$${(Math.max(0, Math.round(n)) / 1000).toFixed(2)}`,
    ingNames: { bread: 'Bread', egg: 'Egg', ham: 'Ham', bacon: 'Bacon', veggie: 'Veggie', cheese: 'Cheese', ketchup: 'Ketchup', mayo: 'Mayo', mustard: 'Mustard' },
    custNames: ['Student', 'Office Pro', 'Regular', 'Athlete', 'VIP Foodie'],
    pauseTitle: '⏸️ PAUSED',
    pauseDesc: 'Griddle heat lowered while you rest.',
    resumeBtn: 'Resume Shift',
    restartBtn: 'Restart Day',
    quitBtn: 'Back to Title',
    shopTitle: '🛒 Shop Upgrades',
    shopClose: 'Close',
    helperTitle: '🤖 Auto-Flipper Helper (1 Day Free)',
    helperDesc: 'Nothing burns on your griddle all day!',
    helperHire: '📺 Hire Free',
    helperDone: '✅ Hired',
    resSuccess: (d) => `DAY ${d} COMPLETE!`,
    resFail: (d) => `DAY ${d} GOAL MISSED`,
    resSubOk: (g) => `You beat the daily goal (${g})!`,
    resSubNo: (g, diff) => `Short by ${diff} of the ${g} goal.`,
    nextDayBtn: (d) => `Start DAY ${d} ➡️`,
    retryDayBtn: 'Retry Day 🔄',
    adDouble: '📺 Watch Ad: Double Today\'s Profit!',
    adContinue: '📺 Watch Ad: +30s Overtime!',
  },
};

export function t(key, ...args) {
  const dict = STRINGS[currentLang] || STRINGS.en;
  const val = dict[key];
  if (typeof val === 'function') return val(...args);
  return val ?? key;
}
