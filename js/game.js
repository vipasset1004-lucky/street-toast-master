import {
  INGREDIENTS,
  ORDER_DISPLAY_KEYS,
  CUSTOMER_TYPES,
  UPGRADES,
  getDayConfig,
} from './config.js';
import { sfx } from './audio.js';
import { SPRITES, preloadAllSprites } from './sprites.js';
import { getLang, toggleLang, t } from './i18n.js';
import { initAds, requestRewardedAd, notifyGameplayStart, notifyGameplayStop, notifyHappyTime } from './ads.js';

const SAVE_KEY = 'street_toast_master_save_v1';

const DEFAULT_SAVE = {
  day: 1,
  money: 0,
  helperBuff: false,
  upgrades: {
    griddle: 0,
    nonstick: 0,
    burner: 0,
    plates: 0,
    butter: 0,
  },
};

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage errors
  }
}

function formatWon(n) {
  return t('moneyFmt', n);
}

function getIngName(id) {
  return t('ingNames')[id] || INGREDIENTS[id]?.name || id;
}

function getCustName(type) {
  const idx = CUSTOMER_TYPES.indexOf(type);
  return idx >= 0 ? t('custNames')[idx] : type.name;
}

function applyLanguageToUI() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('pageTitle');
  $('btn-lang-toggle').textContent = lang === 'ko' ? '🌐 English' : '🌐 한국어';
  $('ui-badge').textContent = t('badge');
  $('ui-logo-top').textContent = t('logoTop');
  $('ui-logo-bot').textContent = t('logoBottom');
  $('ui-subtitle').textContent = t('subtitle');
  $('btn-start-game').textContent = t('startBtn');
  $('btn-open-shop-title').textContent = t('shopBtn');
  $('btn-how-to-play').textContent = t('howtoBtn');
  $('btn-try-day4').textContent = t('day4Btn');
  $('btn-reset-save').textContent = t('resetBtn');

  document.querySelector('.griddle-header .section-label').innerHTML = `${t('griddleLabel')} <small id="griddle-hint">${t('griddleHint')}</small>`;
  document.querySelector('.assembly-header .section-label').innerHTML = `${t('assemblyLabel')} <small>${t('assemblyHint')}</small>`;
  $('btn-trash-plate').textContent = t('trashBtn');
  $('rush-banner').textContent = t('rushBanner');
  $('buff-badge').textContent = t('buffBadge');
  $('sauce-locked-bar').textContent = t('sauceLocked');

  document.querySelectorAll('.ing-btn[data-ing]').forEach((btn) => {
    const id = btn.dataset.ing;
    const nameEl = btn.querySelector('.ing-name');
    if (nameEl) nameEl.textContent = getIngName(id);
    const tagEl = btn.querySelector('.ing-tag');
    if (tagEl && id !== 'bacon') {
      tagEl.textContent = btn.classList.contains('griddle-ing') ? t('tagGriddle') : t('tagTopping');
    }
  });
  $('btn-quick-serve').querySelector('.ing-name').textContent = t('quickServe');
  $('btn-quick-serve').querySelector('.ing-tag').textContent = t('quickServeTag');

  document.querySelector('#modal-pause h2').textContent = t('pauseTitle');
  document.querySelector('#modal-pause .modal-desc').textContent = t('pauseDesc');
  $('btn-resume').textContent = t('resumeBtn');
  $('btn-restart-day').textContent = t('restartBtn');
  $('btn-quit-title').textContent = t('quitBtn');

  document.querySelector('#modal-shop h2').textContent = t('shopTitle');
  $('btn-close-shop').textContent = t('shopClose');
  document.querySelector('.shop-ad-buff strong').textContent = t('helperTitle');
  document.querySelector('.shop-ad-buff small').textContent = t('helperDesc');

  $('btn-ad-double').querySelector('span').textContent = t('adDouble');
  $('btn-ad-continue').querySelector('span').textContent = t('adContinue');

  updateTitleUI();
  if (state.running) renderAll();
}

function getUpgradeValue(save, id) {
  const upg = UPGRADES.find((u) => u.id === id);
  const lvl = save.upgrades[id] || 0;
  return upg.values[Math.min(lvl, upg.values.length - 1)];
}

// ==================== GAME STATE ====================
let save = loadSave();

const state = {
  running: false,
  paused: false,
  dayConfig: null,
  timeLeft: 90,
  rushTriggered: false,
  spawnTimer: 1.2,
  customerCounter: 0,

  sales: 0,
  tips: 0,
  burntLoss: 0,
  servedCount: 0,
  burntCount: 0,
  combo: 0,
  lastServeTime: 0,
  lastOrderCap: 1,
  adDoubledThisDay: false,
  adContinuedThisDay: false,
  activeHelperBuff: false,

  griddle: [], // Array of null | { id, elapsed, overElapsed, state, dinged, warned }
  plates: [],  // Array of { items: [], perfectAll: true, closed: false }
  selectedPlate: 0,
  customers: [], // Array of null | { uid, type, orderSeq, price, patience, maxPatience }
};

let lastFrameTs = 0;
let rafId = null;

// ==================== DOM REFS ====================
const $ = (id) => document.getElementById(id);

const screens = {
  title: $('screen-title'),
  game: $('screen-game'),
};

const modals = {
  howto: $('modal-howto'),
  pause: $('modal-pause'),
  result: $('modal-result'),
  shop: $('modal-shop'),
  adSim: $('modal-ad-sim'),
};

// ==================== SCREEN & MODAL HELPERS ====================
function showScreen(name) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  screens[name].classList.add('active');
}

function openModal(name) {
  modals[name].classList.remove('hidden');
}

function closeModal(name) {
  modals[name].classList.add('hidden');
}

function closeAllModals() {
  Object.values(modals).forEach((el) => el.classList.add('hidden'));
}

function spawnFloatText(text, type = 'good', xPct = 50, yPct = 42) {
  const layer = $('fx-layer');
  const el = document.createElement('div');
  el.className = `float-text ${type}`;
  el.textContent = text;
  el.style.left = `${xPct}%`;
  el.style.top = `${yPct}%`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 980);
}

// ==================== ORDER GENERATION (SEQUENTIAL LAYERS: 밑빵 → 토핑 순서 → 윗빵) ====================
function createOrderSequence(day, customerIndex) {
  // First customer on Day 1: classic street toast order
  if (day === 1 && customerIndex === 1) {
    return ['bread', 'egg', 'veggie', 'ham', 'cheese', 'bread'];
  }
  if (day === 1 && customerIndex === 2) {
    return ['bread', 'egg', 'ham', 'cheese', 'bread'];
  }

  const fillings = ['egg'];
  const hasBacon = day >= 3;

  // Choose distinct toppings per order
  const wantVeggie = Math.random() < 0.72;
  const wantCheese = Math.random() < 0.72;

  let protein = 'ham';
  if (hasBacon && Math.random() < 0.5) {
    protein = 'bacon';
  }

  // Vary the stacking order across customers so each order requires attention!
  const pattern = Math.floor(Math.random() * 4);
  if (pattern === 0) {
    if (wantVeggie) fillings.push('veggie');
    fillings.push(protein);
    if (wantCheese) fillings.push('cheese');
  } else if (pattern === 1) {
    fillings.push(protein);
    if (wantCheese) fillings.push('cheese');
    if (wantVeggie) fillings.push('veggie');
  } else if (pattern === 2) {
    if (wantCheese) fillings.push('cheese');
    if (wantVeggie) fillings.push('veggie');
    fillings.push(protein);
  } else {
    if (wantVeggie) fillings.push('veggie');
    if (wantCheese) fillings.push('cheese');
    fillings.push(protein);
  }

  // Extra protein on Day 2+
  if (day >= 2 && Math.random() < 0.22) {
    fillings.push(hasBacon && protein === 'ham' ? 'bacon' : 'ham');
  }

  // DAY 4+ Highest Difficulty: 3-Sauce Drizzle right before Top Bread! (케첩 / 마요 / 겨자)
  if (day >= 4) {
    const sauceCombos = [
      ['ketchup'],
      ['mayo'],
      ['mustard'],
      ['ketchup', 'mayo'],
      ['ketchup', 'mustard'],
      ['mayo', 'mustard'],
      ['ketchup', 'mayo', 'mustard'],
      [], // occasional no-sauce trap!
    ];
    const picked = sauceCombos[Math.floor(Math.random() * sauceCombos.length)];
    fillings.push(...picked);
  }

  return ['bread', ...fillings, 'bread'];
}

function calcOrderPrice(orderSeq) {
  const butterMult = getUpgradeValue(save, 'butter');
  let total = 0;
  for (const id of orderSeq) {
    if (INGREDIENTS[id]) {
      total += INGREDIENTS[id].price;
    }
  }
  return Math.round((total * butterMult) / 100) * 100;
}

function plateMatchesOrder(plate, orderSeq) {
  if (!plate || plate.items.length !== orderSeq.length) return false;
  for (let i = 0; i < orderSeq.length; i++) {
    if (plate.items[i] !== orderSeq[i]) return false;
  }
  return true;
}

function getPrefixMatchLength(plateItems, orderSeq) {
  if (plateItems.length > orderSeq.length) return -1;
  for (let i = 0; i < plateItems.length; i++) {
    if (plateItems[i] !== orderSeq[i]) return -1;
  }
  return plateItems.length;
}

// Sequential order count scaling: starts at 1 order -> 2 orders -> 3 orders!
function getCurrentMaxCustomers() {
  if (state.rushTriggered) return state.dayConfig.maxCustomers;
  if (save.day === 1) {
    if (state.servedCount < 2) return 1;
    if (state.servedCount < 4) return 2;
    return 3;
  }
  if (save.day === 2) {
    if (state.servedCount < 1) return 1;
    if (state.servedCount < 3) return 2;
    return 3;
  }
  return state.servedCount < 2 ? 2 : 3;
}

// ==================== DAY LIFECYCLE ====================
function updateTitleUI() {
  $('title-day').textContent = `DAY ${save.day}`;
  $('title-money').textContent = formatWon(save.money);
}

function startDay() {
  sfx.init();
  closeAllModals();
  showScreen('game');

  const cfg = getDayConfig(save.day);
  const griddleCount = getUpgradeValue(save, 'griddle');
  const plateCount = getUpgradeValue(save, 'plates');

  state.running = true;
  state.paused = false;
  state.dayConfig = cfg;
  state.timeLeft = cfg.duration;
  state.rushTriggered = false;
  state.spawnTimer = 0.6;
  state.customerCounter = 0;

  state.sales = 0;
  state.tips = 0;
  state.burntLoss = 0;
  state.servedCount = 0;
  state.burntCount = 0;
  state.combo = 0;
  state.lastServeTime = 0;
  state.adDoubledThisDay = false;
  state.adContinuedThisDay = false;
  state.activeHelperBuff = save.helperBuff;
  if (save.helperBuff) {
    save.helperBuff = false;
    persistSave(save);
  }

  state.griddle = Array.from({ length: griddleCount }, () => null);
  state.plates = Array.from({ length: plateCount }, () => ({ items: [], perfectAll: true, closed: false }));
  state.selectedPlate = 0;
  state.customers = Array.from({ length: cfg.maxCustomers }, () => null);
  state.lastOrderCap = save.day >= 3 ? 2 : 1;

  // Unlock Bacon on Day 3+
  const baconBtn = $('btn-ing-bacon');
  const baconTag = $('tag-bacon');
  if (save.day >= 3) {
    baconBtn.classList.remove('locked');
    baconTag.textContent = '철판';
  } else {
    baconBtn.classList.add('locked');
    baconTag.textContent = 'DAY 3';
  }

  // Unlock 3-Sauce Bar on Day 4+ (Ketchup, Mayo, Mustard)
  const sauceUnlocked = save.day >= 4;
  $('sauce-locked-bar').classList.toggle('hidden', sauceUnlocked);
  $('sauce-dock-row').classList.toggle('hidden', !sauceUnlocked);

  // Heat indicator label
  const burnerLvl = save.upgrades.burner;
  $('heat-indicator').textContent = t(`heat${Math.min(3, burnerLvl)}`);

  // Buff badge
  $('buff-badge').classList.toggle('hidden', !state.activeHelperBuff);
  $('rush-banner').classList.add('hidden');
  $('combo-badge').classList.add('hidden');

  renderAll();
  notifyGameplayStart();
  lastFrameTs = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(gameLoop);
}

function gameLoop(ts) {
  if (!state.running) return;
  const dt = Math.min(0.1, (ts - lastFrameTs) / 1000);
  lastFrameTs = ts;

  if (!state.paused) {
    updateSimulation(dt);
    renderDynamic();
  }

  rafId = requestAnimationFrame(gameLoop);
}

function updateSimulation(dt) {
  // 1. Timer & Rush Hour
  state.timeLeft -= dt;
  if (!state.rushTriggered && state.timeLeft <= state.dayConfig.rushTimeLeft) {
    state.rushTriggered = true;
    $('rush-banner').classList.remove('hidden');
    sfx.playRushBell();
    spawnFloatText('⚡ 피크타임 시작!', 'perfect', 50, 26);
  }

  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endDay();
    return;
  }

  // 2. Spawn customers (sequentially scaling from 1 -> 2 -> 3 simultaneous orders)
  const currentCap = getCurrentMaxCustomers();
  if (currentCap > state.lastOrderCap) {
    state.lastOrderCap = currentCap;
    spawnFloatText(`📢 동시 주문 ${currentCap}개로 증가!`, 'perfect', 50, 26);
  }

  state.spawnTimer -= dt;
  const activeCount = state.customers.filter(Boolean).length;
  if (state.spawnTimer <= 0 && activeCount < currentCap) {
    spawnCustomer();
    const rushFactor = state.rushTriggered ? 0.58 : 1.0;
    state.spawnTimer = state.dayConfig.spawnInterval * rushFactor * (0.8 + Math.random() * 0.4);
  } else if (activeCount === 0 && state.spawnTimer > 1.0) {
    state.spawnTimer = 0.7;
  }

  // 3. Update customers patience
  for (let i = 0; i < state.customers.length; i++) {
    const c = state.customers[i];
    if (!c) continue;
    c.patience -= dt;
    if (c.patience <= 0) {
      state.customers[i] = null;
      state.combo = 0;
      $('combo-badge').classList.add('hidden');
      sfx.playError();
      spawnFloatText(`${c.type.avatar} 기다리다 떠났어요!`, 'bad', 20 + i * 30, 22);
      renderCustomers();
    }
  }

  // 4. Update griddle cooking
  const burnerMult = getUpgradeValue(save, 'burner');
  const nonstickMult = getUpgradeValue(save, 'nonstick');

  for (let i = 0; i < state.griddle.length; i++) {
    const slot = state.griddle[i];
    if (!slot || slot.state === 'burnt') continue;

    const ing = INGREDIENTS[slot.id];
    const effCook = ing.cookTime / burnerMult;
    const effBurn = ing.burnTime * nonstickMult;

    if (slot.state === 'cooking') {
      slot.elapsed += dt;
      if (slot.elapsed >= effCook) {
        slot.elapsed = effCook;
        slot.state = 'perfect';
        if (!slot.dinged) {
          slot.dinged = true;
          sfx.playPerfectDing();
        }
      }
    } else if (slot.state === 'perfect' || slot.state === 'warning') {
      if (state.activeHelperBuff) continue; // Anti-burn helper keeps everything perfect!

      slot.overElapsed += dt;
      if (slot.overElapsed >= effBurn) {
        slot.state = 'burnt';
        sfx.playBurn();
        spawnFloatText('💨 탔어요! 탭해서 버리세요', 'bad', 50, 52);
      } else if (slot.overElapsed >= effBurn * 0.62 && slot.state !== 'warning') {
        slot.state = 'warning';
        if (!slot.warned) {
          slot.warned = true;
          sfx.playWarning();
        }
      }
    }
  }
}

function spawnCustomer() {
  const emptyIdx = state.customers.findIndex((c) => c === null);
  if (emptyIdx === -1) return;

  state.customerCounter++;
  let pool = CUSTOMER_TYPES.filter((t) => !t.vip || save.day >= 2);
  let type = pool[Math.floor(Math.random() * pool.length)];
  if (save.day === 1 && state.customerCounter <= 2) {
    type = CUSTOMER_TYPES[0];
  }

  const orderSeq = createOrderSequence(save.day, state.customerCounter);
  const price = Math.round((calcOrderPrice(orderSeq) * (type.vip ? 1.3 : 1)) / 100) * 100;
  const patienceScale = Math.max(0.75, 1 - (save.day - 1) * 0.05);
  const maxPatience = (type.patience + 4) * patienceScale;

  state.customers[emptyIdx] = {
    uid: state.customerCounter,
    type,
    orderSeq,
    price,
    patience: maxPatience,
    maxPatience,
  };

  sfx.playPop(680);
  renderCustomers();
}

// ==================== PLAYER ACTIONS ====================
function addToGriddle(ingId) {
  if (!state.running || state.paused) return;
  sfx.init();

  const ing = INGREDIENTS[ingId];
  if (ing.unlockDay && save.day < ing.unlockDay) {
    sfx.playError();
    spawnFloatText(`🔒 DAY ${ing.unlockDay}에 해금됩니다!`, 'info', 50, 76);
    return;
  }

  const emptyIdx = state.griddle.findIndex((s) => s === null);
  if (emptyIdx === -1) {
    sfx.playError();
    spawnFloatText('🔥 철판이 가득 찼어요!', 'bad', 50, 52);
    return;
  }

  state.griddle[emptyIdx] = {
    id: ingId,
    elapsed: 0,
    overElapsed: 0,
    state: 'cooking',
    dinged: false,
    warned: false,
  };
  sfx.playSizzle();
  renderGriddle();
}

function tapGriddleSlot(idx) {
  if (!state.running || state.paused) return;
  const slot = state.griddle[idx];
  if (!slot) return;

  if (slot.state === 'burnt') {
    state.griddle[idx] = null;
    state.burntCount++;
    state.burntLoss += 300;
    sfx.playError();
    spawnFloatText('-₩300 탄 재료 폐기', 'bad', 50, 52);
    renderGriddle();
    renderHud();
    return;
  }

  if (slot.state === 'cooking') {
    sfx.playError();
    spawnFloatText('조금만 더 노릇하게 구워주세요!', 'info', 50, 52);
    return;
  }

  // Perfect or Warning -> move to a suitable plate
  const targetPlateIdx = findTargetPlateFor(slot.id);
  if (targetPlateIdx === -1) {
    sfx.playError();
    if (slot.id === 'bread') {
      spawnFloatText('빈 접시가 없어요! 먼저 서빙하세요', 'info', 50, 68);
    } else {
      spawnFloatText('먼저 식빵을 접시에 올려주세요! 🍞', 'info', 50, 68);
    }
    return;
  }

  const plate = state.plates[targetPlateIdx];
  const wasEmpty = plate.items.length === 0;
  plate.items.push(slot.id);
  if (slot.id === 'bread' && !wasEmpty) {
    plate.closed = true;
    spawnFloatText('🥪 윗빵 덮기 완성!', 'good', 50, 66);
  }
  if (slot.state === 'warning') plate.perfectAll = false;
  state.selectedPlate = targetPlateIdx;
  state.griddle[idx] = null;

  sfx.playPop(plate.closed ? 720 : 560);
  renderGriddle();
  renderPlates();
  renderCustomers();
}

function findTargetPlateFor(ingId) {
  const orderOfPlates = [
    state.selectedPlate,
    ...state.plates.map((_, i) => i).filter((i) => i !== state.selectedPlate),
  ];

  if (ingId === 'bread') {
    // 1. If selected plate is empty -> put bottom bread
    // 2. If selected plate has fillings and is open -> put top bread (close toast!)
    const sel = state.plates[state.selectedPlate];
    if (sel.items.length === 0) return state.selectedPlate;
    if (!sel.closed && sel.items.length >= 2) return state.selectedPlate;

    // Otherwise check other plates: prefer closing a plate with fillings, or starting an empty plate
    for (const pIdx of orderOfPlates) {
      const p = state.plates[pIdx];
      if (!p.closed && p.items.length >= 2) return pIdx;
    }
    for (const pIdx of orderOfPlates) {
      const p = state.plates[pIdx];
      if (p.items.length === 0) return pIdx;
    }
    return -1;
  }

  // Non-bread griddle fillings: need an open plate that already has bottom bread
  for (const pIdx of orderOfPlates) {
    const p = state.plates[pIdx];
    if (!p.closed && p.items.length >= 1 && p.items.length < 10) {
      return pIdx;
    }
  }
  return -1;
}

function addTopping(ingId) {
  if (!state.running || state.paused) return;
  sfx.init();

  const ing = INGREDIENTS[ingId];
  if (ing.unlockDay && save.day < ing.unlockDay) {
    sfx.playError();
    spawnFloatText(`🔒 DAY ${ing.unlockDay}에 해금됩니다!`, 'info', 50, 74);
    return;
  }

  const plate = state.plates[state.selectedPlate];

  if (plate.items.length === 0) {
    sfx.playError();
    spawnFloatText('먼저 구운 식빵(밑빵)을 깔아주세요! 🍞', 'info', 50, 68);
    return;
  }

  if (plate.closed) {
    sfx.playError();
    spawnFloatText('이미 윗빵을 덮어 완성된 토스트예요!', 'info', 50, 68);
    return;
  }

  if (plate.items.length >= 10) {
    sfx.playError();
    spawnFloatText('재료가 가득 찼어요! 윗빵을 덮어주세요 🍞', 'info', 50, 68);
    return;
  }

  plate.items.push(ingId);
  sfx.playPop(ing.type === 'sauce' ? 760 : 640);
  renderPlates();
  renderCustomers();
}

function trashSelectedPlate() {
  if (!state.running || state.paused) return;
  const plate = state.plates[state.selectedPlate];
  if (plate.items.length === 0) return;

  plate.items = [];
  plate.perfectAll = true;
  plate.closed = false;
  sfx.playError();
  spawnFloatText('🗑️ 접시를 비웠어요', 'info', 50, 68);
  renderPlates();
  renderCustomers();
}

function tryServeCustomer(custIdx) {
  if (!state.running || state.paused) return;
  const cust = state.customers[custIdx];
  if (!cust) return;

  // Check selected plate first, then other plates
  const plateOrder = [
    state.selectedPlate,
    ...state.plates.map((_, i) => i).filter((i) => i !== state.selectedPlate),
  ];

  const matchedPlateIdx = plateOrder.find((pIdx) =>
    plateMatchesOrder(state.plates[pIdx], cust.orderSeq)
  );

  if (matchedPlateIdx === undefined) {
    sfx.playError();
    spawnFloatText('주문 순서나 재료가 달라요! (윗빵 확인)', 'bad', 20 + custIdx * 30, 24);
    return;
  }

  const plate = state.plates[matchedPlateIdx];
  const patienceRatio = cust.patience / cust.maxPatience;

  // Combo calculation
  const nowSec = performance.now() / 1000;
  if (nowSec - state.lastServeTime <= 7.5) {
    state.combo++;
  } else {
    state.combo = 1;
  }
  state.lastServeTime = nowSec;

  const fastTip = patienceRatio > 0.55 ? Math.round((cust.price * 0.2 * cust.type.tipMult) / 100) * 100 : 0;
  const perfectBonus = plate.perfectAll ? 300 : 0;
  const comboBonus = state.combo >= 2 ? state.combo * 250 : 0;
  const totalTip = fastTip + perfectBonus + comboBonus;

  state.sales += cust.price;
  state.tips += totalTip;
  state.servedCount++;

  // Clear plate & customer
  state.plates[matchedPlateIdx] = { items: [], perfectAll: true, closed: false };
  state.customers[custIdx] = null;

  sfx.playServe(state.combo);

  const label = `+${formatWon(cust.price + totalTip)}${plate.perfectAll ? ' ✨' : ''}`;
  spawnFloatText(label, state.combo >= 2 ? 'perfect' : 'good', 20 + custIdx * 30, 22);

  if (state.combo >= 2) {
    $('combo-count').textContent = state.combo;
    $('combo-badge').classList.remove('hidden');
  } else {
    $('combo-badge').classList.add('hidden');
  }

  renderHud();
  renderPlates();
  renderCustomers();
}

function quickServe() {
  if (!state.running || state.paused) return;
  // Find the most impatient customer matching any plate
  let bestCustIdx = -1;
  let lowestPatience = Infinity;

  for (let cIdx = 0; cIdx < state.customers.length; cIdx++) {
    const c = state.customers[cIdx];
    if (!c) continue;
    const anyMatch = state.plates.some((p) => plateMatchesOrder(p, c.orderSeq));
    if (anyMatch && c.patience < lowestPatience) {
      lowestPatience = c.patience;
      bestCustIdx = cIdx;
    }
  }

  if (bestCustIdx !== -1) {
    tryServeCustomer(bestCustIdx);
  } else {
    sfx.playError();
    spawnFloatText('주문이 맞는 토스트가 아직 없어요!', 'info', 50, 74);
  }
}

// ==================== END DAY & REWARDS ====================
function getNetProfit() {
  return Math.max(0, state.sales + state.tips - state.burntLoss);
}

function endDay() {
  state.running = false;
  cancelAnimationFrame(rafId);
  notifyGameplayStop();

  const net = getNetProfit();
  const goal = state.dayConfig.goal;
  const cleared = net >= goal;
  if (cleared) notifyHappyTime();

  // Add net profit to wallet
  save.money += net;
  if (cleared) {
    save.day += 1;
  }
  persistSave(save);

  // Stars
  let stars = '⭐';
  if (net >= goal * 1.35) stars = '⭐⭐⭐';
  else if (cleared) stars = '⭐⭐';
  else stars = '💔';

  $('result-stars').textContent = stars;
  $('result-title').textContent = cleared
    ? t('resSuccess', save.day - 1)
    : t('resFail', save.day);
  $('result-subtitle').textContent = cleared
    ? t('resSubOk', formatWon(goal))
    : t('resSubNo', formatWon(goal), formatWon(goal - net));

  $('res-served').textContent = state.servedCount;
  $('res-sales').textContent = formatWon(state.sales);
  $('res-tips').textContent = `+${formatWon(state.tips)}`;
  $('res-burnt').textContent = state.burntCount;
  $('res-loss').textContent = `-${formatWon(state.burntLoss)}`;
  $('res-total').textContent = formatWon(net);

  // Rewarded ad buttons
  const btnDouble = $('btn-ad-double');
  const btnCont = $('btn-ad-continue');

  if (net > 0 && !state.adDoubledThisDay) {
    btnDouble.classList.remove('hidden');
    btnDouble.disabled = false;
    $('ad-double-preview').textContent = `+${formatWon(net)} 추가 지급`;
  } else {
    btnDouble.classList.add('hidden');
  }

  if (!cleared && !state.adContinuedThisDay) {
    btnCont.classList.remove('hidden');
  } else {
    btnCont.classList.add('hidden');
  }

  $('btn-next-day').textContent = cleared ? t('nextDayBtn', save.day) : t('retryDayBtn');
  openModal('result');
}

function showRewardedAd(title, onComplete) {
  requestRewardedAd({
    name: 'toast_master_reward',
    title,
    onReward: () => {
      sfx.playServe(3);
      onComplete();
    },
    onSimFallback: (simTitle, cb) => {
      $('ad-sim-title').textContent = simTitle;
      $('ad-progress-fill').style.width = '0%';
      $('ad-countdown').textContent = '3s...';
      openModal('adSim');
      const totalMs = 2400;
      const start = performance.now();
      const tick = (now) => {
        const elapsed = now - start;
        const pct = Math.min(100, (elapsed / totalMs) * 100);
        $('ad-progress-fill').style.width = `${pct}%`;
        const leftSec = Math.ceil((totalMs - elapsed) / 1000);
        $('ad-countdown').textContent = leftSec > 0 ? `${leftSec}s` : 'Done! 🎉';
        if (elapsed < totalMs) requestAnimationFrame(tick);
        else setTimeout(() => { closeModal('adSim'); sfx.playServe(3); cb(); }, 220);
      };
      requestAnimationFrame(tick);
    },
  });
}

// ==================== UPGRADE SHOP ====================
function openShop() {
  renderShop();
  openModal('shop');
}

function renderShop() {
  $('shop-money').textContent = formatWon(save.money);

  const helperBtn = $('btn-ad-helper');
  if (save.helperBuff) {
    helperBtn.textContent = '✅ 고용 완료';
    helperBtn.disabled = true;
  } else {
    helperBtn.textContent = '📺 무료 고용';
    helperBtn.disabled = false;
  }

  const list = $('shop-list');
  list.innerHTML = '';

  for (const upg of UPGRADES) {
    const lvl = save.upgrades[upg.id] || 0;
    const isMax = lvl >= upg.maxLevel;
    const cost = isMax ? 0 : upg.costs[lvl];
    const canAfford = !isMax && save.money >= cost;

    const item = document.createElement('div');
    item.className = 'shop-item';
    item.innerHTML = `
      <div class="shop-item-info">
        <strong>${upg.name} <span style="color:#d94c11;font-size:12px;">Lv.${lvl}/${upg.maxLevel}</span></strong>
        <small>${upg.desc}</small>
      </div>
      <button class="shop-buy-btn ${isMax ? 'maxed' : ''}" ${!canAfford && !isMax ? 'disabled' : ''}>
        ${isMax ? 'MAX' : formatWon(cost)}
      </button>
    `;

    const btn = item.querySelector('button');
    if (!isMax) {
      btn.addEventListener('click', () => {
        if (save.money < cost) return;
        save.money -= cost;
        save.upgrades[upg.id] = lvl + 1;
        persistSave(save);
        sfx.playServe(2);
        renderShop();
        updateTitleUI();
      });
    }

    list.appendChild(item);
  }
}

// ==================== RENDERING ====================
function renderAll() {
  renderHud();
  renderCustomers();
  renderGriddle();
  renderPlates();
}

function renderDynamic() {
  renderHud();
  updateGriddleProgressDom();
  updateCustomerPatienceDom();
}

function renderHud() {
  $('hud-day').textContent = `DAY ${save.day}`;
  const net = getNetProfit();
  const goal = state.dayConfig.goal;
  $('hud-revenue').textContent = formatWon(net);
  $('hud-goal').textContent = formatWon(goal);
  $('hud-goal-bar').style.width = `${Math.min(100, (net / goal) * 100)}%`;

  const sec = Math.ceil(state.timeLeft);
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  $('hud-timer').textContent = `${mm}:${ss}`;
  $('hud-timer-pill').classList.toggle('urgent', sec <= 15);
}

function renderCustomers() {
  const row = $('customers-row');
  row.innerHTML = '';

  let anyQuickReady = false;
  const selPlate = state.plates[state.selectedPlate];
  const selItems = selPlate ? selPlate.items : [];

  state.customers.forEach((cust, idx) => {
    if (!cust) {
      const empty = document.createElement('div');
      empty.className = 'customer-slot';
      empty.textContent = idx < getCurrentMaxCustomers() ? t('waitingCust') : t('lockedCust');
      row.appendChild(empty);
      return;
    }

    const isMatched = state.plates.some((p) => plateMatchesOrder(p, cust.orderSeq));
    if (isMatched) anyQuickReady = true;

    const prefixLen = getPrefixMatchLength(selItems, cust.orderSeq);

    const card = document.createElement('div');
    card.className = `customer-card ${cust.type.vip ? 'vip' : ''} ${isMatched ? 'match-ready' : ''}`;
    card.dataset.custIdx = idx;

    const chipsHtml = cust.orderSeq
      .map((k, stepIdx) => {
        const done = prefixLen > stepIdx;
        const isNext = prefixLen === stepIdx;
        const iconHtml = SPRITES[k]
          ? `<img class="order-chip-img" src="${SPRITES[k]}" alt="${INGREDIENTS[k].name}" />`
          : INGREDIENTS[k].emoji;
        const arrow = stepIdx < cust.orderSeq.length - 1 ? `<span class="order-arrow">›</span>` : '';
        return `<span class="order-chip ${done ? 'done' : ''} ${isNext ? 'next-step' : ''}">${iconHtml}</span>${arrow}`;
      })
      .join('');

    const ratio = Math.max(0, (cust.patience / cust.maxPatience) * 100);
    const barColor = ratio > 50 ? '#22c55e' : ratio > 25 ? '#f59e0b' : '#ef4444';

    card.innerHTML = `
      <div class="customer-top">
        <span class="customer-avatar">${cust.type.avatar}</span>
        <div class="customer-meta">
          <span class="customer-name">${getCustName(cust.type)}</span>
          <span class="customer-price">${formatWon(cust.price)}</span>
        </div>
      </div>
      <div class="order-ticket">${chipsHtml}</div>
      <div class="patience-track">
        <div class="patience-fill" id="pat-${idx}" style="width:${ratio}%;background:${barColor}"></div>
      </div>
    `;

    card.addEventListener('click', () => tryServeCustomer(idx));
    row.appendChild(card);
  });

  $('btn-quick-serve').classList.toggle('ready-glow', anyQuickReady);
}

function updateCustomerPatienceDom() {
  state.customers.forEach((cust, idx) => {
    if (!cust) return;
    const fill = $(`pat-${idx}`);
    if (!fill) return;
    const ratio = Math.max(0, (cust.patience / cust.maxPatience) * 100);
    fill.style.width = `${ratio}%`;
    fill.style.background = ratio > 50 ? '#22c55e' : ratio > 25 ? '#f59e0b' : '#ef4444';
  });
}

function renderGriddle() {
  const grid = $('griddle-grid');
  const count = state.griddle.length;
  grid.className = `griddle-grid ${count <= 4 ? 'cols-2' : count <= 6 ? 'cols-3' : 'cols-3 rows-3'}`;
  grid.innerHTML = '';

  state.griddle.forEach((slot, idx) => {
    const el = document.createElement('div');
    el.className = `griddle-slot ${slot ? slot.state : ''}`;
    el.id = `gslot-${idx}`;

    if (!slot) {
      el.innerHTML = `<span class="slot-empty-hint">${t('emptyGriddle')}</span>`;
    } else {
      const ing = INGREDIENTS[slot.id];
      const badgeMap = {
        cooking: [t('stCooking'), 'badge-cooking'],
        perfect: [t('stPerfect'), 'badge-perfect'],
        warning: [t('stWarning'), 'badge-warning'],
        burnt: [t('stBurnt'), 'badge-burnt'],
      };
      const [label, bClass] = badgeMap[slot.state];
      const visualHtml = SPRITES[slot.id]
        ? `<img class="slot-food-img" src="${SPRITES[slot.id]}" alt="${ing.name}" />`
        : `<span class="slot-food-icon">${ing.emoji}</span>`;
      el.innerHTML = `
        <span class="slot-state-badge ${bClass}" id="gbadge-${idx}">${label}</span>
        ${visualHtml}
        <div class="sizzle-steam"><span></span><span></span><span></span></div>
        <div class="slot-progress">
          <div class="slot-progress-bar" id="gbar-${idx}"></div>
        </div>
      `;
    }

    el.addEventListener('click', () => tapGriddleSlot(idx));
    grid.appendChild(el);
  });

  updateGriddleProgressDom();
}

function updateGriddleProgressDom() {
  const burnerMult = getUpgradeValue(save, 'burner');
  const nonstickMult = getUpgradeValue(save, 'nonstick');

  state.griddle.forEach((slot, idx) => {
    if (!slot) return;
    const el = $(`gslot-${idx}`);
    const bar = $(`gbar-${idx}`);
    const badge = $(`gbadge-${idx}`);
    if (!el || !bar || !badge) return;

    const ing = INGREDIENTS[slot.id];
    const effCook = ing.cookTime / burnerMult;
    const effBurn = ing.burnTime * nonstickMult;

    if (!el.classList.contains(slot.state)) {
      el.className = `griddle-slot ${slot.state}`;
      const badgeMap = {
        cooking: [t('stCooking'), 'badge-cooking'],
        perfect: [t('stPerfect'), 'badge-perfect'],
        warning: [t('stWarning'), 'badge-warning'],
        burnt: [t('stBurnt'), 'badge-burnt'],
      };
      const [label, bClass] = badgeMap[slot.state];
      badge.textContent = label;
      badge.className = `slot-state-badge ${bClass}`;
    }

    if (slot.state === 'cooking') {
      const pct = Math.min(100, (slot.elapsed / effCook) * 100);
      bar.style.width = `${pct}%`;
      bar.style.background = '#fb923c';
    } else if (slot.state === 'perfect' || slot.state === 'warning') {
      if (state.activeHelperBuff) {
        bar.style.width = '100%';
        bar.style.background = '#38bdf8';
      } else {
        const remainPct = Math.max(0, 100 - (slot.overElapsed / effBurn) * 100);
        bar.style.width = `${remainPct}%`;
        bar.style.background = slot.state === 'warning' ? '#ef4444' : '#facc15';
      }
    } else {
      bar.style.width = '100%';
      bar.style.background = '#7f1d1d';
    }
  });
}

function renderPlates() {
  const row = $('plates-row');
  row.className = `plates-row ${state.plates.length === 3 ? 'cols-3' : ''}`;
  row.innerHTML = '';

  state.plates.forEach((plate, idx) => {
    const card = document.createElement('div');
    const isSel = idx === state.selectedPlate;
    card.className = `plate-card ${isSel ? 'selected' : ''} ${plate.closed ? 'closed-toast' : ''} ${plate.items.length === 0 ? 'empty-plate' : ''}`;

    if (plate.items.length === 0) {
      card.innerHTML = `
        <span class="plate-tag">#${idx + 1}</span>
        <span>${t('putBottomBread')}</span>
      `;
    } else {
      const layersHtml = plate.items
        .map((id, layerIdx) => {
          const isTopBread = id === 'bread' && layerIdx === plate.items.length - 1 && layerIdx > 0;
          const offsetY = isTopBread ? -layerIdx * 2.2 - 3 : -layerIdx * 2.2;
          const rot = isTopBread ? 2 : ((layerIdx * 7) % 9) - 4;
          const isSauce = INGREDIENTS[id]?.type === 'sauce';
          const scale = id === 'bread' ? 1.0 : isSauce ? 0.86 : 0.88;
          if (SPRITES[id]) {
            return `<img class="toast-photo-layer" src="${SPRITES[id]}" alt="${getIngName(id)}" style="transform:translateY(${offsetY}px) rotate(${rot}deg) scale(${scale});z-index:${layerIdx + 1}" />`;
          }
          return `<div class="stack-layer ${INGREDIENTS[id].layerClass}"></div>`;
        })
        .join('');
      const namesText = plate.items
        .map((id, i) => (id === 'bread' ? (i === 0 ? t('bottomBread') : t('topBread')) : getIngName(id)))
        .join('›');
      const closedBadge = plate.closed ? `<span class="plate-closed-badge">${t('closedBadge')}</span>` : '';
      card.innerHTML = `
        <span class="plate-tag">#${idx + 1}</span>
        ${closedBadge}
        <div class="toast-photo-stack">${layersHtml}</div>
        <div class="plate-ings-text">${namesText}</div>
      `;
    }

    card.addEventListener('click', () => {
      state.selectedPlate = idx;
      sfx.playPop(460);
      renderPlates();
      renderCustomers();
    });
    row.appendChild(card);
  });
}

// ==================== EVENT WIRING ====================
function bindEvents() {
  // Title
  $('btn-lang-toggle').addEventListener('click', () => {
    toggleLang();
    applyLanguageToUI();
  });
  $('btn-start-game').addEventListener('click', startDay);
  $('btn-open-shop-title').addEventListener('click', () => {
    sfx.init();
    openShop();
  });
  $('btn-how-to-play').addEventListener('click', () => openModal('howto'));
  $('btn-close-howto').addEventListener('click', () => closeModal('howto'));
  $('btn-try-day4').addEventListener('click', () => {
    save.day = Math.max(save.day, 4);
    if (save.upgrades.griddle < 1) save.upgrades.griddle = 1; // 6-slot griddle for smooth Day 4 trial
    persistSave(save);
    updateTitleUI();
    startDay();
  });
  $('btn-reset-save').addEventListener('click', () => {
    if (confirm('모든 진행도와 업그레이드를 초기화할까요?')) {
      save = structuredClone(DEFAULT_SAVE);
      persistSave(save);
      updateTitleUI();
    }
  });

  // HUD
  $('btn-sound').addEventListener('click', () => {
    const on = sfx.toggle();
    $('btn-sound').textContent = on ? '🔊' : '🔇';
  });
  $('btn-pause').addEventListener('click', () => {
    if (!state.running) return;
    state.paused = true;
    openModal('pause');
  });
  $('btn-resume').addEventListener('click', () => {
    state.paused = false;
    closeModal('pause');
    lastFrameTs = performance.now();
  });
  $('btn-restart-day').addEventListener('click', startDay);
  $('btn-quit-title').addEventListener('click', () => {
    state.running = false;
    cancelAnimationFrame(rafId);
    closeAllModals();
    updateTitleUI();
    showScreen('title');
  });

  // Trash & Quick Serve
  $('btn-trash-plate').addEventListener('click', trashSelectedPlate);
  $('btn-quick-serve').addEventListener('click', quickServe);

  // Ingredient Dock (Griddle, Toppings, and Day 4+ Sauces)
  document.querySelectorAll('.griddle-ing').forEach((btn) => {
    btn.addEventListener('click', () => addToGriddle(btn.dataset.ing));
  });
  document.querySelectorAll('.topping-ing, .sauce-ing').forEach((btn) => {
    btn.addEventListener('click', () => addTopping(btn.dataset.ing));
  });

  // Result modal
  $('btn-next-day').addEventListener('click', startDay);
  $('btn-open-shop-result').addEventListener('click', () => {
    closeModal('result');
    openShop();
  });
  $('btn-close-shop').addEventListener('click', () => {
    closeModal('shop');
    updateTitleUI();
    if (!state.running && screens.game.classList.contains('active')) {
      openModal('result');
    }
  });

  // Rewarded Ads
  $('btn-ad-double').addEventListener('click', () => {
    const net = getNetProfit();
    if (net <= 0 || state.adDoubledThisDay) return;
    showRewardedAd('오늘 수익 2배 보너스 지급 중...', () => {
      state.adDoubledThisDay = true;
      save.money += net;
      persistSave(save);
      $('btn-ad-double').classList.add('hidden');
      $('res-total').textContent = `${formatWon(net * 2)} (2배 적용!)`;
      updateTitleUI();
    });
  });

  $('btn-ad-continue').addEventListener('click', () => {
    if (state.adContinuedThisDay) return;
    showRewardedAd('30초 연장 영업 준비 중...', () => {
      // Refund the net profit that endDay already added, since we are resuming the same day
      const alreadyAdded = getNetProfit();
      save.money = Math.max(0, save.money - alreadyAdded);
      persistSave(save);

      state.adContinuedThisDay = true;
      state.timeLeft = 30;
      state.running = true;
      state.paused = false;
      closeAllModals();
      lastFrameTs = performance.now();
      rafId = requestAnimationFrame(gameLoop);
      spawnFloatText('⏱️ +30초 연장 영업 시작!', 'perfect', 50, 30);
    });
  });

  $('btn-ad-helper').addEventListener('click', () => {
    if (save.helperBuff) return;
    showRewardedAd('자동 뒤집기 알바생 고용 중...', () => {
      save.helperBuff = true;
      persistSave(save);
      renderShop();
    });
  });
}

function hydrateDockThumbnails() {
  document.querySelectorAll('[data-thumb]').forEach((el) => {
    const id = el.dataset.thumb;
    if (SPRITES[id]) {
      el.innerHTML = `<img src="${SPRITES[id]}" alt="${INGREDIENTS[id].name}" />`;
    }
  });
}

// ==================== BOOT ====================
initAds();
bindEvents();
applyLanguageToUI();
preloadAllSprites().then(() => {
  hydrateDockThumbnails();
  if (state.running) renderAll();
});
