import * as THREE from 'three';
import { t, getLang, formatTimeLeft } from './i18n.js';
import {
  getAuthToken,
  setAuthToken,
  apiRequestCode,
  apiVerifyCode,
  apiLogout,
  apiGetMe,
  apiGetWorld,
  apiCreateCharacter,
  apiEvolve,
  apiHarvest,
  apiConsumeInv,
  apiJobCrate,
  apiShopBuy,
  apiRescue,
  apiTrade,
  apiSetSeal,
  apiKillPlayer,
  MultiplayerClient
} from './net.js';
import { SurvivalWorld, getSlotPosition, MODERN_ZONES, RESOURCE_POSITIONS } from './world.js';

document.title = t('pageTitle');

// ---------- Three.js Setup ----------
const root = document.getElementById('canvas-root');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 180);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.32;
root.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xfff4e0, 0.34));
scene.add(new THREE.HemisphereLight(0xdff2ff, 0x9c886c, 1.08));
const sun = new THREE.DirectionalLight(0xfff6e5, 1.65);
sun.position.set(28, 42, 22);
sun.castShadow = true;
sun.shadow.mapSize.width = 2048;
sun.shadow.mapSize.height = 2048;
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 140;
sun.shadow.camera.left = -45;
sun.shadow.camera.right = 45;
sun.shadow.camera.top = 45;
sun.shadow.camera.bottom = -45;
sun.shadow.bias = -0.0005;
scene.add(sun);

const world = new SurvivalWorld(scene);

// Remote player avatars (living players = explorers; spectators = tiny buzzing flies!)
const remoteAvatars = new Map();
function makeAvatarMesh(name, isSpectator = false) {
  const g = new THREE.Group();
  if (isSpectator) {
    // Tiny buzzing fly (~0.13 m)
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.25, metalness: 0.6 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.2 });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.55,
      roughness: 0.1,
      side: THREE.DoubleSide
    });
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), bodyMat);
    thorax.scale.set(0.85, 0.8, 1.35);
    g.add(thorax);
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), bodyMat);
    abdomen.scale.set(0.9, 0.85, 1.45);
    abdomen.position.set(0, -0.008, -0.068);
    g.add(abdomen);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 7), bodyMat);
    head.position.set(0, 0.005, 0.052);
    g.add(head);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
    eyeL.position.set(-0.018, 0.012, 0.062);
    g.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.018;
    g.add(eyeR);

    const wingGeo = new THREE.PlaneGeometry(0.11, 0.045);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.055, 0.03, -0.01);
    wingL.rotation.x = Math.PI / 2;
    g.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(0.055, 0.03, -0.01);
    wingR.rotation.x = Math.PI / 2;
    g.add(wingR);

    g.userData = { isSpectator: true, wingL, wingR, phase: Math.random() * Math.PI * 2 };
    scene.add(g);
    return g;
  }

  // Living character avatar
  const tunic = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.78, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.82 })
  );
  tunic.position.y = 0.92;
  tunic.castShadow = true;
  g.add(tunic);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xe8be96, roughness: 0.65 })
  );
  head.position.y = 1.62;
  head.castShadow = true;
  g.add(head);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15,23,42,0.82)';
  ctx.fillRect(4, 4, 248, 56);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(name || 'Player').slice(0, 16), 128, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  spr.scale.set(1.8, 0.45, 1);
  spr.position.y = 2.15;
  g.add(spr);
  g.userData = { isSpectator: false };
  scene.add(g);
  return g;
}

function clearRemoteAvatars() {
  for (const av of remoteAvatars.values()) scene.remove(av.mesh);
  remoteAvatars.clear();
  updateOnlineCount();
}

// ---------- App State ----------
let currentUser = null;
let currentSnapshot = null;
let carryingCrate = false;
let lastDeathRecord = null;
let tradeTarget = null;
let activeZoneId = null;

const player = {
  x: 0,
  y: 1.68,
  z: 10,
  yaw: 0,
  pitch: 0,
  speed: 6.4
};
let autoUnsealPending = false;

// ---------- DOM References ----------
const elEraBadge = document.getElementById('era-badge');
const elCharBadge = document.getElementById('char-badge');
const elWaterBadge = document.getElementById('water-badge');
const elFoodBadge = document.getElementById('food-badge');
const elMoneyBadge = document.getElementById('money-badge');
const btnEvolve = document.getElementById('btn-evolve');
const elEvolveHint = document.getElementById('evolve-hint');
const btnMap = document.getElementById('btn-map');
const elMapCanvas = document.getElementById('modern-map-canvas');
const btnHistory = document.getElementById('btn-history');
const btnAuth = document.getElementById('btn-auth');
const elInvBar = document.getElementById('inv-bar');
const btnDrinkInv = document.getElementById('btn-drink-inv');
const btnEatInv = document.getElementById('btn-eat-inv');
const elCrateBadge = document.getElementById('crate-badge');
const elContextBanner = document.getElementById('context-banner');
const elContextText = document.getElementById('context-text');
const elContextActions = document.getElementById('context-actions');
const elChatBox = document.getElementById('chat-box');
const elChatMessages = document.getElementById('chat-messages');
const elChatInput = document.getElementById('chat-input');
const btnMenuToggle = document.getElementById('btn-menu-toggle');
const elMenuDrawer = document.getElementById('menu-drawer');

let menuAutoHideTimer = null;
function scheduleMenuAutoHide() {
  clearTimeout(menuAutoHideTimer);
  menuAutoHideTimer = setTimeout(() => {
    elMenuDrawer?.classList.add('collapsed');
  }, 7000);
}
btnMenuToggle?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isCollapsed = elMenuDrawer.classList.toggle('collapsed');
  if (!isCollapsed) scheduleMenuAutoHide();
});
elMenuDrawer?.addEventListener('pointerdown', scheduleMenuAutoHide);

let chatAutoHideTimer = null;
function scheduleChatAutoHide() {
  clearTimeout(chatAutoHideTimer);
  chatAutoHideTimer = setTimeout(() => {
    if (document.activeElement !== elChatInput) {
      elChatBox?.classList.add('collapsed');
    }
  }, 8000);
}
const elOnlineCount = document.getElementById('online-count');

// Localize static UI labels
function applyStaticLabels() {
  document.getElementById('chat-title').textContent = t('chatTitle');
  elChatInput.placeholder = t('chatPlaceholder');
  btnMap.textContent = t('mapBtn');
  btnHistory.textContent = t('historyBtn');
  btnAuth.textContent = t('loginBtn');
  document.getElementById('auth-title').textContent = t('welcomeTitle');
  document.getElementById('auth-sub').textContent = t('welcomeSub');
  document.getElementById('auth-evolve-banner').textContent = t('preloginBanner');
  document.getElementById('map-title').textContent = t('mapTitle');
  document.getElementById('map-hint').textContent = t('mapHint');
  document.getElementById('lbl-email').textContent = t('emailLabel');
  document.getElementById('input-email').placeholder = t('emailPlaceholder');
  document.getElementById('btn-send-code').textContent = t('sendCodeBtn');
  document.getElementById('input-code').placeholder = t('codePlaceholder');
  document.getElementById('btn-verify-code').textContent = t('verifyBtn');
  document.getElementById('btn-logout').textContent = t('logoutBtn');
  document.getElementById('new-life-title').textContent = t('newLifeTitle');
  document.getElementById('new-life-sub').textContent = t('newLifeSub');
  document.getElementById('lbl-char-name').textContent = t('charNameLabel');
  document.getElementById('input-char-name').placeholder = t('charNamePlaceholder');
  document.getElementById('btn-create-char').textContent = t('startLifeBtn');
  document.getElementById('history-title').textContent = t('historyTitle');
  document.getElementById('btn-trade-send').textContent = t('tradeSendBtn');
  btnEvolve.textContent = t('evolveReadyBtn');
  elCrateBadge.textContent = t('carryingCrate');
}
applyStaticLabels();

const elActivityFeed = document.getElementById('activity-feed');

function addActivity(text) {
  if (!elActivityFeed || !text) return;
  const item = document.createElement('div');
  item.className = 'activity-toast';
  item.textContent = text;
  elActivityFeed.appendChild(item);
  while (elActivityFeed.children.length > 3) {
    elActivityFeed.removeChild(elActivityFeed.firstChild);
  }
  setTimeout(() => {
    item.classList.add('fade-out');
    setTimeout(() => item.remove(), 380);
  }, 4500);
}

function addChat(sender, text, isSystem = false) {
  if (isSystem) {
    addActivity(text);
    return;
  }
  const div = document.createElement('div');
  div.className = 'chat-msg';
  const b = document.createElement('b');
  b.textContent = sender + ': ';
  div.appendChild(b);
  div.appendChild(document.createTextNode(text));
  elChatMessages.appendChild(div);
  elChatMessages.scrollTop = elChatMessages.scrollHeight;
}

function updateOnlineCount() {
  elOnlineCount.textContent = `${remoteAvatars.size + 1} online`;
}

function openModal(id) {
  document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
  document.getElementById(id)?.classList.remove('hidden');
}

function closeAllModals() {
  document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
}

document.querySelectorAll('.modal-close').forEach((btn) => {
  btn.addEventListener('click', () => closeAllModals());
});

// ---------- HUD & Character Sync ----------
function spawnInsideOwnDwelling() {
  if (!currentUser?.character) {
    player.x = 0;
    player.y = 2.0;
    player.z = 9;
    player.yaw = 0;
    player.pitch = -0.15;
    return;
  }
  const slot = currentUser?.slotIndex ?? 0;
  const pos = getSlotPosition(slot, world.slotCount, world.courtyardRadius);
  player.x = pos.insideX;
  player.y = 1.68;
  player.z = pos.insideZ;
  player.yaw = pos.outwardYaw;
  player.pitch = 0;
}

function updateHud() {
  const c = currentUser?.character || null;
  const era = c?.era || 'prehistoric';
  elEraBadge.textContent = era === 'modern' ? t('eraModern') : t('eraPrehistoric');
  elEraBadge.classList.toggle('modern', era === 'modern');
  btnAuth.textContent = currentUser ? `👤 ${currentUser.email.split('@')[0]}` : t('loginBtn');

  if (!c) {
    elCharBadge.textContent = '—';
    elWaterBadge.textContent = `${t('waterLabel')} —`;
    elFoodBadge.textContent = `${t('foodLabel')} —`;
    elMoneyBadge.classList.add('hidden');
    btnEvolve.classList.add('hidden');
    btnMap.classList.add('hidden');
    elEvolveHint.textContent = '';
    elInvBar.classList.add('hidden');
    return;
  }

  const dayNum = Math.floor(c.daysSurvived || 0) + 1;
  elCharBadge.textContent = `${c.name} · ${t('daysLabel', { d: dayNum })}`;

  elWaterBadge.textContent = `${t('waterLabel')} ${formatTimeLeft(c.waterLeftMs)}`;
  elWaterBadge.className =
    'pill water' +
    (c.waterLeftMs <= 3 * 3600000 ? ' danger' : c.waterLeftMs <= 6 * 3600000 ? ' warn' : '');

  elFoodBadge.textContent = `${t('foodLabel')} ${formatTimeLeft(c.foodLeftMs)}`;
  elFoodBadge.className =
    'pill food' +
    (c.foodLeftMs <= 3 * 3600000 ? ' danger' : c.foodLeftMs <= 6 * 3600000 ? ' warn' : '');

  const freeSwitch = Boolean(currentUser?.canSwitchEraFreely);
  if (era === 'modern') {
    elMoneyBadge.classList.remove('hidden');
    elMoneyBadge.textContent = `${t('moneyLabel')} $${c.money || 0}`;
    btnMap.classList.remove('hidden');
    elEvolveHint.textContent = '';
    if (freeSwitch) {
      btnEvolve.textContent = '🪨 Pravek';
      btnEvolve.classList.remove('hidden');
    } else {
      btnEvolve.classList.add('hidden');
    }
  } else {
    elMoneyBadge.classList.add('hidden');
    btnMap.classList.add('hidden');
    if (freeSwitch) {
      btnEvolve.textContent = '🏙️ Moderná doba';
      btnEvolve.classList.remove('hidden');
      elEvolveHint.textContent = '';
    } else if (c.canEvolve) {
      btnEvolve.textContent = t('evolveReadyBtn');
      btnEvolve.classList.remove('hidden');
      elEvolveHint.textContent = '';
    } else {
      btnEvolve.classList.add('hidden');
      const left = Math.max(0.1, (c.evolveDaysRequired || 6) - (c.daysSurvived || 0)).toFixed(1);
      elEvolveHint.textContent = t('evolveProgress', { left });
    }
  }

  elInvBar.classList.remove('hidden');
  btnDrinkInv.textContent = t('drinkInvBtn', { n: c.waterInv || 0 });
  btnDrinkInv.disabled = (c.waterInv || 0) <= 0;
  btnEatInv.textContent = t('eatInvBtn', { n: c.foodInv || 0 });
  btnEatInv.disabled = (c.foodInv || 0) <= 0;
  elCrateBadge.classList.toggle('hidden', !carryingCrate);
}

async function loadEraWorld(era, respawn = false) {
  const res = await apiGetWorld(era);
  if (res.ok) currentSnapshot = res.data;
  const eraChanged = world.era !== era;
  if (eraChanged || !world.worldGroup.children.length) {
    clearRemoteAvatars();
    world.buildEra(era, currentSnapshot, currentUser?.email);
  } else {
    world.updateDynamic(currentSnapshot, currentUser?.email);
  }
  if (respawn) spawnInsideOwnDwelling();
  mp.sendHello({
    name: currentUser?.character?.name || 'Fly',
    era,
    x: player.x,
    y: currentUser?.character ? 0 : player.y,
    z: player.z,
    yaw: player.yaw
  });
}

function formatDeathCause(rec) {
  if (!rec) return '';
  if (rec.causeOfDeath === 'thirst') return t('causeThirst');
  if (rec.causeOfDeath === 'killed') return t('causeKilled', { by: rec.killedBy || '?' });
  return t('causeHunger');
}

function showNewLifeModal(diedRecord = null) {
  const box = document.getElementById('death-summary');
  const rec = diedRecord || lastDeathRecord;
  if (rec) {
    const cause = formatDeathCause(rec);
    box.textContent =
      t('diedBanner', { name: rec.name, cause, days: rec.daysSurvived }) +
      (rec.fellFromModern ? t('diedFallNote') : '');
    box.classList.remove('hidden');
  } else {
    box.classList.add('hidden');
  }
  document.getElementById('new-life-feedback').textContent = '';
  openModal('modal-new-life');
}

function showAuthModal() {
  const loggedIn = Boolean(currentUser);
  document.getElementById('auth-logged-out').classList.toggle('hidden', loggedIn);
  document.getElementById('auth-logged-in').classList.toggle('hidden', !loggedIn);
  if (loggedIn) {
    document.getElementById('auth-user-info').textContent = currentUser.email;
  }
  openModal('modal-auth');
}

function openHistoryModal() {
  const curEl = document.getElementById('history-current');
  const listEl = document.getElementById('history-list');
  const c = currentUser?.character;
  if (c) {
    const era = c.era === 'modern' ? t('eraModern') : t('eraPrehistoric');
    curEl.textContent = t('historyCurrent', { name: c.name, era, days: Math.floor(c.daysSurvived) + 1 });
    curEl.classList.remove('hidden');
  } else {
    curEl.classList.add('hidden');
  }

  const hist = currentUser?.lifeHistory || [];
  listEl.innerHTML = '';
  if (!hist.length) {
    const p = document.createElement('p');
    p.className = 'modal-sub';
    p.textContent = t('historyEmpty');
    listEl.appendChild(p);
  } else {
    for (const h of hist) {
      const div = document.createElement('div');
      div.className = 'history-item';
      const cause = formatDeathCause(h);
      const era = h.eraReached === 'modern' ? t('eraModern') : t('eraPrehistoric');
      const strong = document.createElement('strong');
      strong.textContent = `💀 ${h.name}`;
      div.appendChild(strong);
      const meta = document.createElement('div');
      meta.className = 'history-meta';
      meta.textContent = t('historyRowMeta', { era, days: h.daysSurvived, cause });
      div.appendChild(meta);
      if (h.fellFromModern) {
        const tag = document.createElement('span');
        tag.className = 'history-fall';
        tag.textContent = t('historyFellTag');
        div.appendChild(tag);
      }
      listEl.appendChild(div);
    }
  }
  openModal('modal-history');
}

function openTradeModal(dwelling) {
  const c = currentUser?.character;
  if (!c) return;
  tradeTarget = dwelling;
  document.getElementById('trade-title').textContent = t('tradeTitle', { name: dwelling.characterName });
  document.getElementById('lbl-trade-water').textContent = t('tradeWaterLabel', { n: c.waterInv || 0 });
  document.getElementById('lbl-trade-food').textContent = t('tradeFoodLabel', { n: c.foodInv || 0 });
  document.getElementById('lbl-trade-money').textContent = t('tradeMoneyLabel', { n: c.money || 0 });
  document.getElementById('trade-water').max = String(c.waterInv || 0);
  document.getElementById('trade-food').max = String(c.foodInv || 0);
  document.getElementById('trade-money').max = String(c.money || 0);
  document.getElementById('trade-water').value = '0';
  document.getElementById('trade-food').value = '0';
  document.getElementById('trade-money').value = '0';
  document.getElementById('trade-money-wrap').classList.toggle('hidden', c.era !== 'modern');
  document.getElementById('trade-feedback').textContent = '';
  openModal('modal-trade');
}

// ---------- Context Banner ----------
function showContext(text, buttons = []) {
  elContextText.textContent = text;
  elContextActions.innerHTML = '';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.className = 'ctx-btn ' + (b.cls || '');
    btn.textContent = b.label;
    btn.addEventListener('click', b.onClick);
    elContextActions.appendChild(btn);
  }
  elContextBanner.classList.remove('hidden');
}

function hideContext() {
  elContextBanner.classList.add('hidden');
}

function renderZonePrompt(zone) {
  const c = currentUser?.character;
  if (!zone || !c) {
    hideContext();
    return;
  }

  const zKind = zone.type || zone.kind;
  if (zKind === 'resource') {
    const r = zone.node || zone.resource;
    const isWater = r.kind === 'water';
    const label = getLang() === 'sk' ? r.labelSk : r.labelEn;
    let prompt = '';
    if (r.id === 'oasis') prompt = t('promptOasis', { count: r.count, max: r.max });
    else if (r.id.startsWith('tree-')) prompt = t('promptTree', { count: r.count, max: r.max });
    else if (r.id.startsWith('carcass-')) prompt = t('promptCarcass', { count: r.count, max: r.max });
    else prompt = t('promptBarrel', { label, count: r.count, max: r.max });

    if (r.count <= 0) {
      const mins = Math.max(1, Math.ceil((r.nextRegenInMs || 60000) / 60000));
      showContext(`${prompt} — ${t('promptEmpty', { mins })}`, []);
      return;
    }

    showContext(prompt, [
      {
        label: isWater ? t('btnDrinkNow') : t('btnEatNow'),
        onClick: () => doHarvest(r.id, 'consume', isWater)
      },
      {
        label: isWater ? t('btnPackWater') : t('btnPackFood'),
        cls: 'secondary',
        onClick: () => doHarvest(r.id, 'pack', isWater)
      }
    ]);
    return;
  }

  if (zKind === 'depot') {
    if (carryingCrate) {
      showContext(t('carryingCrate'), []);
    } else {
      showContext(t('promptDepot'), [
        {
          label: t('btnPickCrate'),
          onClick: () => {
            carryingCrate = true;
            updateHud();
            activeZoneId = null;
          }
        }
      ]);
    }
    return;
  }

  if (zKind === 'dropoff') {
    if (carryingCrate) {
      showContext(t('promptDropoff'), [
        {
          label: t('btnDropCrate'),
          cls: 'good',
          onClick: async () => {
            const res = await apiJobCrate();
            if (res.ok && res.data.user) {
              carryingCrate = false;
              currentUser = res.data.user;
              updateHud();
              activeZoneId = null;
              addChat('', t('chatCrateEarned', { earned: res.data.earned }), true);
            }
          }
        }
      ]);
    } else {
      showContext(t('promptDepot'), []);
    }
    return;
  }

  if (zKind === 'shop') {
    showContext(t('promptShop', { money: c.money || 0 }), [
      { label: t('btnBuyWater'), onClick: () => doShopBuy('water', 'consume') },
      { label: t('btnBuyFood'), onClick: () => doShopBuy('food', 'consume') },
      { label: t('btnBuyWaterPack'), cls: 'secondary', onClick: () => doShopBuy('water', 'pack') },
      { label: t('btnBuyFoodPack'), cls: 'secondary', onClick: () => doShopBuy('food', 'pack') }
    ]);
    return;
  }

  if (zKind === 'dwelling') {
    const d = zone.dwelling;
    const isModern = c.era === 'modern';
    if (zone.isMine) {
      const dw = isModern ? t('dwellingApt') : t('dwellingCave');
      const sealed = Boolean(c.caveSealed);
      const statusText = sealed ? t('caveSealedBadge') : t('caveOpenBadge');
      showContext(`${t('promptDwellingOwn', { dwelling: dw, name: d.characterName })} · ${statusText}`, [
        {
          label: sealed
            ? isModern
              ? t('btnUnlockApt')
              : t('btnUnsealCave')
            : isModern
              ? t('btnLockApt')
              : t('btnSealCave'),
          cls: sealed ? 'secondary' : 'good',
          onClick: () => doToggleSeal(!sealed)
        }
      ]);
      return;
    }
    const sealBadge = d.caveSealed ? t('caveSealedBadge') : t('caveOpenBadge');
    const baseText =
      d.status === 'critical' || d.status === 'warning'
        ? t('promptDwellingWarn', {
            name: d.characterName,
            w: formatTimeLeft(d.waterLeftMs),
            f: formatTimeLeft(d.foodLeftMs)
          })
        : t('promptDwellingOk', { name: d.characterName, days: Math.floor(d.daysSurvived) + 1 });

    const actions = [];
    if ((c.waterInv || 0) > 0) {
      actions.push({
        label: t('btnRescueWater'),
        cls: 'good',
        onClick: () => doRescue(d.ownerEmail, d.characterName, 'water')
      });
    }
    if ((c.foodInv || 0) > 0) {
      actions.push({
        label: t('btnRescueFood'),
        cls: 'good',
        onClick: () => doRescue(d.ownerEmail, d.characterName, 'food')
      });
    }
    actions.push({
      label: t('btnTrade'),
      cls: 'secondary',
      onClick: () => openTradeModal(d)
    });
    if (!d.caveSealed) {
      actions.push({
        label: t('btnKillOpen'),
        cls: 'danger',
        onClick: () => doKillPlayer(d.ownerEmail, d.characterName)
      });
    }
    showContext(`${baseText} · ${sealBadge}`, actions);
  }
}

async function doToggleSeal(sealed) {
  const res = await apiSetSeal(sealed);
  if (!res.ok) return;
  currentUser = res.data.user;
  updateHud();
  activeZoneId = null;
  addChat('', sealed ? t('chatSealed') : t('chatUnsealed'), true);
}

async function doKillPlayer(targetEmail, targetName) {
  const res = await apiKillPlayer(targetEmail);
  if (!res.ok) {
    if (res.data?.error === 'cave_sealed') addChat('', t('errCaveSealed'), true);
    return;
  }
  currentUser = res.data.user;
  updateHud();
  activeZoneId = null;
  addChat('', t('chatKilledTarget', { name: targetName }), true);
}

async function doHarvest(nodeId, mode, isWater) {
  const res = await apiHarvest(nodeId, mode);
  if (!res.ok) {
    const err = res.data?.error;
    if (err === 'resource_empty') addChat('', t('errResourceEmpty'), true);
    else if (err === 'inventory_full') addChat('', t('errInvFull'), true);
    return;
  }
  currentUser = res.data.user;
  updateHud();
  activeZoneId = null;
  if (mode === 'pack') addChat('', t('chatPacked'), true);
  else addChat('', isWater ? t('chatDrank') : t('chatAte'), true);
}

async function doShopBuy(itemType, mode) {
  const res = await apiShopBuy(itemType, mode);
  if (!res.ok) {
    const err = res.data?.error;
    if (err === 'not_enough_money') addChat('', t('errNoMoney'), true);
    else if (err === 'inventory_full') addChat('', t('errInvFull'), true);
    return;
  }
  currentUser = res.data.user;
  updateHud();
  activeZoneId = null;
  if (mode === 'pack') addChat('', t('chatPacked'), true);
  else addChat('', itemType === 'water' ? t('chatDrank') : t('chatAte'), true);
}

async function doRescue(targetEmail, targetName, itemType) {
  const res = await apiRescue(targetEmail, itemType);
  if (!res.ok) {
    if (res.data?.error === 'no_item') addChat('', t('errNoItem'), true);
    return;
  }
  currentUser = res.data.user;
  updateHud();
  activeZoneId = null;
  addChat('', t('chatRescued', { item: itemType === 'water' ? '💧' : '🍖', name: targetName }), true);
}

// ---------- Button Handlers ----------
btnAuth.addEventListener('click', showAuthModal);
// ---------- Modern Era Interactive Map & Teleport ----------
function drawModernMap() {
  if (!elMapCanvas) return;
  const ctx = elMapCanvas.getContext('2d');
  const W = elMapCanvas.width;
  const H = elMapCanvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const R = world.courtyardRadius;
  const scale = (W * 0.41) / (R + 2.5);

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, W, H);

  // Courtyard asphalt circle
  ctx.beginPath();
  ctx.arc(cx, cy, R * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.stroke();

  const toPx = (wx, wz) => ({ x: cx + wx * scale, y: cy + wz * scale });

  // Apartments around the ring
  for (let s = 0; s < world.slotCount; s++) {
    const pos = getSlotPosition(s, world.slotCount, R);
    const p = toPx(pos.doorX, pos.doorZ);
    const occ = world.dwellingsBySlot.get(s);
    const isMine = occ && currentUser?.email && occ.ownerEmail === currentUser.email;
    ctx.beginPath();
    ctx.arc(p.x, p.y, isMine ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = isMine ? '#38bdf8' : occ ? '#22c55e' : '#334155';
    ctx.fill();
    if (occ) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(occ.characterName.slice(0, 10), p.x, p.y - 8);
    }
  }

  // Modern landmarks: Shop, Depot, Drop-off, Barrels
  const drawPin = (wx, wz, color, label) => {
    const p = toPx(wx, wz);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, p.x, p.y - 9);
  };
  drawPin(MODERN_ZONES.shop.x, MODERN_ZONES.shop.z, '#f59e0b', '🏪 Obchod');
  drawPin(MODERN_ZONES.depot.x, MODERN_ZONES.depot.z, '#38bdf8', '📦 Sklad');
  drawPin(MODERN_ZONES.dropoff.x, MODERN_ZONES.dropoff.z, '#facc15', '🏁 Rampa');
  for (const bid of ['barrel-1', 'barrel-2', 'barrel-3', 'barrel-4']) {
    const bp = RESOURCE_POSITIONS[bid];
    if (bp) drawPin(bp.x, bp.z, '#94a3b8', '🛢️');
  }

  // Player marker
  const me = toPx(player.x, player.z);
  ctx.beginPath();
  ctx.arc(me.x, me.y, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ef4444';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
}

btnMap?.addEventListener('click', () => {
  if (world.era !== 'modern') return;
  openModal('modal-map');
  drawModernMap();
});

elMapCanvas?.addEventListener('click', (e) => {
  if (world.era !== 'modern') return;
  const rect = elMapCanvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * elMapCanvas.width;
  const py = ((e.clientY - rect.top) / rect.height) * elMapCanvas.height;
  const cx = elMapCanvas.width / 2;
  const cy = elMapCanvas.height / 2;
  const R = world.courtyardRadius;
  const scale = (elMapCanvas.width * 0.41) / (R + 2.5);
  let wx = (px - cx) / scale;
  let wz = (py - cy) / scale;
  const d = Math.hypot(wx, wz);
  if (d > R - 1.8) {
    wx = (wx / d) * (R - 1.8);
    wz = (wz / d) * (R - 1.8);
  }
  const safe = world.resolveMovement(0, 0, wx, wz, 0.5, false);
  player.x = safe.x;
  player.z = safe.z;
  mp.sendMove(player.x, player.z, player.yaw, player.y);
  closeAllModals();
  addActivity(t('mapTeleported'));
});

btnHistory.addEventListener('click', openHistoryModal);

btnDrinkInv.addEventListener('click', async () => {
  const res = await apiConsumeInv('water');
  if (res.ok && res.data.user) {
    currentUser = res.data.user;
    updateHud();
    addChat('', t('chatDrank'), true);
  }
});

btnEatInv.addEventListener('click', async () => {
  const res = await apiConsumeInv('food');
  if (res.ok && res.data.user) {
    currentUser = res.data.user;
    updateHud();
    addChat('', t('chatAte'), true);
  }
});

btnEvolve.addEventListener('click', async () => {
  const res = await apiEvolve();
  if (res.ok && res.data.user) {
    currentUser = res.data.user;
    carryingCrate = false;
    const nextEra = currentUser.character?.era || 'prehistoric';
    updateHud();
    await loadEraWorld(nextEra, true);
    if (currentUser.canSwitchEraFreely) {
      addActivity(nextEra === 'modern' ? '🏙️ Prepol si do Modernej doby.' : '🪨 Prepol si do Praveku.');
    } else {
      addChat('', t('chatEvolved'), true);
    }
  }
});

document.getElementById('btn-send-code').addEventListener('click', async () => {
  const email = document.getElementById('input-email').value.trim().toLowerCase();
  const fb = document.getElementById('auth-feedback');
  if (!email || !email.includes('@')) {
    fb.textContent = t('invalidEmail');
    return;
  }
  const res = await apiRequestCode(email, getLang());
  if (!res.ok) {
    fb.textContent = t('emailSendFailed');
    return;
  }
  document.getElementById('code-step').classList.remove('hidden');
  document.getElementById('input-code').focus();
  fb.textContent = res.data.devCode
    ? t('codeSentDevMsg', { code: res.data.devCode })
    : t('codeSentMsg', { email });
});

document.getElementById('btn-verify-code').addEventListener('click', async () => {
  const email = document.getElementById('input-email').value.trim().toLowerCase();
  const code = document.getElementById('input-code').value.trim();
  const fb = document.getElementById('auth-feedback');
  const res = await apiVerifyCode({ email, code });
  if (!res.ok || !res.data.token) {
    fb.textContent = t('invalidCode');
    return;
  }
  setAuthToken(res.data.token);
  await handleUserLoaded(res.data.user);
});

document.getElementById('btn-logout').addEventListener('click', async () => {
  await apiLogout().catch(() => {});
  setAuthToken('');
  currentUser = null;
  updateHud();
  closeAllModals();
  showAuthModal();
});

document.getElementById('btn-create-char').addEventListener('click', async () => {
  const name = document.getElementById('input-char-name').value.trim();
  const fb = document.getElementById('new-life-feedback');
  if (name.length < 2) {
    fb.textContent = t('invalidName');
    return;
  }
  const res = await apiCreateCharacter(name);
  if (!res.ok || !res.data.user) {
    fb.textContent = t('invalidName');
    return;
  }
  lastDeathRecord = null;
  currentUser = res.data.user;
  closeAllModals();
  updateHud();
  await loadEraWorld('prehistoric', true);
  addChat('', t('controlsHint'), true);
});

document.getElementById('btn-trade-send').addEventListener('click', async () => {
  if (!tradeTarget) return;
  const water = Number(document.getElementById('trade-water').value) || 0;
  const food = Number(document.getElementById('trade-food').value) || 0;
  const money = Number(document.getElementById('trade-money').value) || 0;
  const res = await apiTrade(tradeTarget.ownerEmail, { water, food, money });
  if (!res.ok) {
    document.getElementById('trade-feedback').textContent = res.data?.error || 'Error';
    return;
  }
  currentUser = res.data.user;
  updateHud();
  closeAllModals();
  addChat('', t('chatTradeSent', { to: tradeTarget.characterName }), true);
});

document.getElementById('chat-toggle').addEventListener('click', () => {
  const collapsed = elChatBox.classList.toggle('collapsed');
  if (!collapsed) scheduleChatAutoHide();
});

document.getElementById('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = elChatInput.value.trim();
  if (!text) return;
  mp.sendChat(text);
  elChatInput.value = '';
  scheduleChatAutoHide();
});

// ---------- Multiplayer Client ----------
const mp = new MultiplayerClient({
  onPlayers(list) {
    clearRemoteAvatars();
    for (const p of list) {
      if (currentUser?.email && p.email && p.email === currentUser.email) continue;
      const mesh = makeAvatarMesh(p.name, Boolean(p.isSpectator));
      mesh.position.set(p.x || 0, p.isSpectator ? (p.y || 1.6) : 0, p.z || 0);
      remoteAvatars.set(p.id, { ...p, mesh });
    }
    updateOnlineCount();
  },
  onJoin(p) {
    if (currentUser?.email && p.email && p.email === currentUser.email) return;
    if (p.email) {
      for (const [oldId, av] of [...remoteAvatars.entries()]) {
        if (av.email === p.email) {
          scene.remove(av.mesh);
          remoteAvatars.delete(oldId);
        }
      }
    }
    if (remoteAvatars.has(p.id)) {
      scene.remove(remoteAvatars.get(p.id).mesh);
      remoteAvatars.delete(p.id);
    }
    const mesh = makeAvatarMesh(p.name, Boolean(p.isSpectator));
    mesh.position.set(p.x || 0, p.isSpectator ? (p.y || 1.6) : 0, p.z || 0);
    remoteAvatars.set(p.id, { ...p, mesh });
    updateOnlineCount();
  },
  onTakenOver() {
    clearRemoteAvatars();
    addActivity('⚠️ Tvoja postava bola prevzatá v inom prehliadači. Obnov stránku, ak chceš pokračovať tu.');
  },
  onMove(m) {
    const av = remoteAvatars.get(m.id);
    if (av) {
      av.x = m.x;
      av.y = m.y;
      av.z = m.z;
      av.mesh.position.set(m.x, av.isSpectator ? (m.y || 1.6) : 0, m.z);
      av.mesh.rotation.y = m.yaw || 0;
    }
  },
  onLeave(id) {
    const av = remoteAvatars.get(id);
    if (av) {
      scene.remove(av.mesh);
      remoteAvatars.delete(id);
      updateOnlineCount();
    }
  },
  onChat(msg) {
    addChat(msg.sender, msg.text, false);
  },
  onWorld(snapshot) {
    if (snapshot && snapshot.era === world.era) {
      currentSnapshot = snapshot;
      world.updateDynamic(snapshot, currentUser?.email);
      activeZoneId = null; // refresh context prompt with new counts
    }
  },
  onRescued(msg) {
    if (currentUser && msg.character) {
      currentUser.character = msg.character;
      updateHud();
    }
    addChat(
      '',
      t('chatWasRescued', {
        from: msg.rescue?.fromName || 'Friend',
        item: msg.rescue?.itemType === 'water' ? '💧' : '🍖'
      }),
      true
    );
  },
  onTrade(msg) {
    if (currentUser && msg.character) {
      currentUser.character = msg.character;
      updateHud();
    }
    addChat('', t('chatTradeRecv', { from: msg.transfer?.fromName || 'Player' }), true);
  },
  onDied(record) {
    lastDeathRecord = record;
    if (currentUser) {
      currentUser.character = null;
      currentUser.lifeHistory = [record, ...(currentUser.lifeHistory || [])];
    }
    updateHud();
    showNewLifeModal(record);
  }
});

// ---------- Movement & Look Controls ----------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

let dragging = false;
let lookPointerId = null;
let lastPtr = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  dragging = true;
  lookPointerId = e.pointerId;
  lastPtr = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointermove', (e) => {
  if (!dragging || e.pointerId !== lookPointerId) return;
  const dx = e.clientX - lastPtr.x;
  const dy = e.clientY - lastPtr.y;
  lastPtr = { x: e.clientX, y: e.clientY };
  player.yaw -= dx * 0.0045;
  player.pitch = Math.max(-0.95, Math.min(0.95, player.pitch - dy * 0.0035));
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerId === lookPointerId) {
    dragging = false;
    lookPointerId = null;
  }
});

// Mobile Virtual Joystick (centered for one-handed play, shrinks to small circle when idle)
const joyZone = document.getElementById('joystick-zone');
const joyBase = document.getElementById('joystick-base');
const joyKnob = document.getElementById('joystick-knob');
let joyVec = { x: 0, y: 0 };
let joyId = null;
let joyIdleTimer = null;

function wakeJoystick() {
  clearTimeout(joyIdleTimer);
  joyBase?.classList.remove('idle');
}

function scheduleJoyIdle() {
  clearTimeout(joyIdleTimer);
  joyIdleTimer = setTimeout(() => {
    if (joyId === null) joyBase?.classList.add('idle');
  }, 3500);
}
scheduleJoyIdle();

function updateJoy(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const len = Math.hypot(dx, dy);
  if (len > maxR) {
    dx = (dx / len) * maxR;
    dy = (dy / len) * maxR;
  }
  joyVec = { x: dx / maxR, y: dy / maxR };
  joyKnob.style.left = `${rect.width / 2 - 22 + dx}px`;
  joyKnob.style.top = `${rect.height / 2 - 22 + dy}px`;
}

joyZone.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  wakeJoystick();
  joyId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  updateJoy(e.clientX, e.clientY);
});
joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyId) return;
  wakeJoystick();
  updateJoy(e.clientX, e.clientY);
});
const resetJoy = (e) => {
  if (e.pointerId !== joyId) return;
  joyId = null;
  joyVec = { x: 0, y: 0 };
  joyKnob.style.left = '32px';
  joyKnob.style.top = '32px';
  scheduleJoyIdle();
};
joyZone.addEventListener('pointerup', resetJoy);
joyZone.addEventListener('pointercancel', resetJoy);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Boot & Session Init ----------
async function handleUserLoaded(user) {
  currentUser = user;
  closeAllModals();
  updateHud();
  if (!user.character) {
    await loadEraWorld('prehistoric', false);
    const prevDead = (user.lifeHistory || [])[0] || null;
    showNewLifeModal(prevDead);
  } else {
    await loadEraWorld(user.character.era, true);
    addChat('', t('controlsHint'), true);
  }
}

async function boot() {
  // Handle magic login link (?loginToken=...)
  const params = new URLSearchParams(location.search);
  const magicToken = params.get('loginToken');
  if (magicToken) {
    history.replaceState({}, '', '/');
    const res = await apiVerifyCode({ magicToken });
    if (res.ok && res.data.token) {
      setAuthToken(res.data.token);
      await handleUserLoaded(res.data.user);
      return;
    }
  }

  if (getAuthToken()) {
    const me = await apiGetMe();
    if (me.ok && me.data.user) {
      await handleUserLoaded(me.data.user);
      return;
    }
    setAuthToken('');
  }

  // Guest preview of prehistoric courtyard + prompt login
  await loadEraWorld('prehistoric', true);
  showAuthModal();
}

boot();

// Periodic HUD countdown refresh every 15s (syncs smoothly with server timers)
setInterval(async () => {
  if (!currentUser || !getAuthToken()) return;
  const me = await apiGetMe();
  if (me.ok && me.data.user) {
    const hadChar = Boolean(currentUser.character);
    currentUser = me.data.user;
    updateHud();
    if (hadChar && !currentUser.character) {
      showNewLifeModal((currentUser.lifeHistory || [])[0] || null);
    }
  }
}, 15000);

// ---------- Animation Loop ----------
let lastTime = performance.now();
let lastNetSend = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Movement (Spectators fly smoothly like tiny flies; living players walk!)
  const isSpectator = !currentUser?.character;
  let fwd = 0;
  let strafe = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
  fwd -= joyVec.y;
  strafe += joyVec.x;

  const mag = Math.hypot(fwd, strafe);
  if (mag > 0.05) {
    const scale = Math.min(1, mag) / mag;
    fwd *= scale;
    strafe *= scale;
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    const spd = isSpectator ? player.speed * 1.15 : player.speed;
    const nx = player.x + (-sinY * fwd + cosY * strafe) * spd * dt;
    const nz = player.z + (-cosY * fwd - sinY * strafe) * spd * dt;
    if (isSpectator) {
      player.y = Math.max(0.45, Math.min(7.5, player.y + Math.sin(player.pitch) * fwd * spd * dt));
    } else {
      player.y = 1.68;
    }
    // Solid wall, boulder & courtyard object collision with smooth wall-sliding!
    const resolved = world.resolveMovement(player.x, player.z, nx, nz, 0.46, isSpectator);
    player.x = resolved.x;
    player.z = resolved.z;
    const dist = Math.hypot(player.x, player.z);

    // Leaving your own cave into the courtyard automatically pushes the boulder open
    if (!isSpectator && currentUser?.character?.caveSealed && dist < world.courtyardRadius - 3.6 && !autoUnsealPending) {
      autoUnsealPending = true;
      apiSetSeal(false)
        .then((res) => {
          if (res.ok && res.data?.user) {
            currentUser = res.data.user;
            updateHud();
            addChat('', t('chatUnsealed'), true);
          }
        })
        .finally(() => {
          autoUnsealPending = false;
        });
    }

    if (now - lastNetSend > 90) {
      lastNetSend = now;
      mp.sendMove(player.x, player.z, player.yaw, isSpectator ? player.y : 0);
    }
  }

  const sec = now / 1000;
  const flyBob = isSpectator ? Math.sin(sec * 11) * 0.04 : 0;
  camera.position.set(player.x, (isSpectator ? player.y : 1.68) + flyBob, player.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  // Animate remote spectator flies (fluttering wings + tiny buzz)
  for (const av of remoteAvatars.values()) {
    if (av.mesh?.userData?.isSpectator) {
      const ud = av.mesh.userData;
      const flap = Math.sin(sec * 52 + ud.phase) * 0.85;
      ud.wingL.rotation.z = flap;
      ud.wingR.rotation.z = -flap;
      av.mesh.position.y = (av.y || 1.6) + Math.sin(sec * 9 + ud.phase) * 0.06;
    }
  }

  world.animate(sec);
  world.updateLabelVisibility(camera);

  // Check proximity to interactive courtyard zones
  const nearest = world.findNearestZone(player.x, player.z);
  const nextId = nearest ? nearest.id : null;
  if (nextId !== activeZoneId) {
    activeZoneId = nextId;
    renderZonePrompt(nearest);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
