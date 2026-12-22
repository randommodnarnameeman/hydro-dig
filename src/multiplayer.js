import * as THREE from 'three';
import { getDigSite, formatMoney, SHOP_ITEMS, DIG_SITES } from './data/catalog.js';

const NAME_STORAGE_KEY = 'hydro_mp_name_v1';
const COLOR_STORAGE_KEY = 'hydro_mp_color_v1';

const AVATAR_COLORS = [
  '#f5b942', // Gold
  '#38d6f5', // Cyan
  '#34d399', // Emerald
  '#fb7185', // Rose
  '#a78bfa', // Violet
  '#a3e635', // Lime
  '#fb923c', // Orange
  '#60a5fa', // Sky
];

const QUICK_EMOTES = ['👋', '⛏️', '💎', '🔥', '🎉', '😂'];
const QUICK_SAYS = ['Nice!', 'Gold!', 'Follow me!', 'Need pipes!', 'Rich vein!', 'Help dig!', "Let's go!", 'Thanks!'];
const WAYPOINT_LABELS = ['VEIN HERE!', 'NEED PIPE', 'HELP DIG', 'CHECK RIG'];

const GOAL_META = [
  { key: 'dug', label: 'Dirt Dug', icon: '⛏️', milestones: [100, 500, 2000] },
  { key: 'machines', label: 'Machines Built', icon: '⚙️', milestones: [20, 75, 200] },
  { key: 'washed', label: 'Clumps Washed', icon: '💧', milestones: [100, 400, 1500] },
  { key: 'gems', label: 'Gems Found', icon: '💎', milestones: [50, 200, 750] },
  { key: 'earned', label: 'Squad Earned', icon: '💰', milestones: [10000, 100000, 1000000], money: true },
];

const TOOL_COLORS = {
  shovel: 0x94a3b8,
  pan: 0xfacc15,
  pickaxe: 0x38bdf8,
  bucket: 0x0ea5e9,
  wrench: 0xfb923c,
  hand: 0xfef08a,
  default: 0x34d399,
};

// #12: Known machine types & valid dig site IDs for strict remote validation
const KNOWN_MACHINE_TYPES = new Set(
  SHOP_ITEMS.filter((it) => typeof it.machineType === 'string').map((it) => it.machineType)
);
const KNOWN_SITE_IDS = new Set(
  Array.isArray(DIG_SITES) ? DIG_SITES.map((s) => s.id) : []
);

const CLAIM_BOUNDS = {
  minX: -10,
  maxX: 14,
  minZ: -10,
  maxZ: 10,
  intakeZ: -10,
  intakeMinX: -10,
  intakeMaxX: 10,
};

const TP_SAFE_BOUNDS = {
  minX: -10.5,
  maxX: 19.5,
  minZ: -9.6, // Stay north-clear of the river edge (-10.9)
  maxZ: 10.5,
};

const PING_INTERVAL_MS = 5000;
const PONG_TIMEOUT_MS = 18000;
const MAX_RECONNECT_ATTEMPTS_BEFORE_SOLO = 2;

function roundMoney(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  const clamped = Math.max(0, Math.min(1e18, n));
  if (clamped >= 1e13) return Math.round(clamped);
  return Math.round(clamped * 100) / 100;
}

function roundMoneyDelta(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  const clamped = Math.max(-1e16, Math.min(1e16, n));
  if (Math.abs(clamped) >= 1e13) return Math.round(clamped);
  return Math.round(clamped * 100) / 100;
}

function sanitizeName(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 18);
}

function sanitizeText(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 140);
}

function sanitizeColor(raw) {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return '';
}

function wrapAngleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveInitialName() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = sanitizeName(params.get('name') || params.get('callsign') || '');
    if (fromQuery) {
      localStorage.setItem(NAME_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const stored = sanitizeName(localStorage.getItem(NAME_STORAGE_KEY) || '');
    if (stored) return stored;
  } catch (_) {}
  const num = 100 + Math.floor(Math.random() * 899);
  const generated = `Miner${num}`;
  try { localStorage.setItem(NAME_STORAGE_KEY, generated); } catch (_) {}
  return generated;
}

function resolveInitialColor() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = sanitizeColor(params.get('color') || '');
    if (fromQuery) {
      localStorage.setItem(COLOR_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const stored = sanitizeColor(localStorage.getItem(COLOR_STORAGE_KEY) || '');
    if (stored) return stored;
  } catch (_) {}
  const picked = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  try { localStorage.setItem(COLOR_STORAGE_KEY, picked); } catch (_) {}
  return picked;
}

function buildWsUrl() {
  if (typeof window === 'undefined') return null;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/hydro`;
}

function createRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// #10: Shared static geometry pool for remote avatars — zero GPU geometry leaks on join/leave!
let _sharedAvatarGeoms = null;
function getSharedAvatarGeoms() {
  if (_sharedAvatarGeoms) return _sharedAvatarGeoms;
  const torso = new THREE.CapsuleGeometry(0.28, 0.42, 6, 12);
  torso.scale(1.16, 1, 0.74);
  const stripe = new THREE.TorusGeometry(0.27, 0.036, 5, 14);
  stripe.rotateX(Math.PI / 2);
  stripe.scale(1.15, 1, 0.78);
  const pack = new THREE.CapsuleGeometry(0.18, 0.28, 5, 10);
  pack.scale(1.12, 1, 0.65);
  const hatBrim = new THREE.TorusGeometry(0.31, 0.044, 6, 16);
  hatBrim.rotateX(Math.PI / 2);
  hatBrim.scale(1.04, 0.65, 1.18);
  const hatCrest = new THREE.CapsuleGeometry(0.042, 0.3, 4, 8);
  hatCrest.rotateX(Math.PI / 2);
  const lamp = new THREE.CylinderGeometry(0.075, 0.082, 0.08, 10);
  lamp.rotateX(Math.PI / 2);
  _sharedAvatarGeoms = {
    leg: new THREE.CapsuleGeometry(0.115, 0.36, 4, 8),
    torso,
    stripe,
    pack,
    head: new THREE.SphereGeometry(0.27, 14, 12),
    eye: new THREE.CylinderGeometry(0.28, 0.28, 0.11, 12, 1, true, -0.78, 1.56),
    hatDome: new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hatBrim,
    hatCrest,
    lamp,
    ring: new THREE.RingGeometry(0.45, 0.62, 24),
    arm: new THREE.CapsuleGeometry(0.085, 0.36, 4, 8),
    handle: new THREE.CylinderGeometry(0.032, 0.036, 0.85, 8),
    toolHead: new THREE.OctahedronGeometry(0.17, 0),
  };
  return _sharedAvatarGeoms;
}

// #10: Dynamically sized crisp name-tag sprite so long/wide/emoji callsigns NEVER clip
function makeNameTagSprite(name, color) {
  const label = sanitizeName(name) || 'Miner';
  const font = '800 30px Inter, system-ui, -apple-system, sans-serif';
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  mctx.font = font;
  const textW = Math.ceil(mctx.measureText(label).width);

  const pillH = 52;
  const dotPadding = 46;
  const rightPadding = 24;
  const pillW = Math.max(128, textW + dotPadding + rightPadding);
  const pad = 12;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(768, pillW + pad * 2);
  canvas.height = pillH + pad * 2;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const drawPillW = canvas.width - pad * 2;
  const px = pad;
  const py = pad;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = 'rgba(10, 16, 28, 0.9)';
  createRoundedRect(ctx, px, py, drawPillW, pillH, pillH / 2);
  ctx.fill();
  ctx.restore();

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = color || '#38d6f5';
  createRoundedRect(ctx, px, py, drawPillW, pillH, pillH / 2);
  ctx.stroke();

  // Color dot
  ctx.beginPath();
  ctx.arc(px + 25, py + pillH / 2, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = color || '#38d6f5';
  ctx.fill();

  ctx.font = font;
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, px + 44, py + pillH / 2 + 1, Math.max(40, drawPillW - dotPadding - rightPadding + 4));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const worldH = 0.52;
  const worldW = worldH * (canvas.width / canvas.height);
  sprite.scale.set(worldW, worldH, 1);
  sprite.position.set(0, 2.5, 0);
  sprite.renderOrder = 10;
  return { sprite, tex, mat, baseW: worldW, baseH: worldH };
}

function makeBubbleSprite(text, accentColor = '#38d6f5', isEmote = false) {
  const canvas = document.createElement('canvas');
  canvas.width = isEmote ? 160 : 540;
  canvas.height = isEmote ? 160 : 108;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (isEmote) {
    ctx.beginPath();
    ctx.arc(80, 74, 58, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 16, 28, 0.9)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = accentColor;
    ctx.stroke();

    ctx.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 80, 78);
  } else {
    const clean = sanitizeText(text).slice(0, 48);
    ctx.font = '700 24px Inter, system-ui, -apple-system, sans-serif';
    const measured = Math.min(468, ctx.measureText(clean).width);
    const w = Math.max(124, measured + 46);
    const h = 58;
    const x = (canvas.width - w) / 2;
    const y = 16;

    ctx.fillStyle = 'rgba(10, 16, 28, 0.92)';
    createRoundedRect(ctx, x, y, w, h, 22);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accentColor;
    createRoundedRect(ctx, x, y, w, h, 22);
    ctx.stroke();

    // Pointer triangle
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 10, y + h - 1);
    ctx.lineTo(canvas.width / 2 + 10, y + h - 1);
    ctx.lineTo(canvas.width / 2, y + h + 13);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 16, 28, 0.92)';
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(clean, canvas.width / 2, y + h / 2 + 1, w - 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const baseW = isEmote ? 1.15 : 3.55;
  const baseH = isEmote ? 1.15 : 0.72;
  sprite.scale.set(baseW, baseH, 1);
  sprite.position.set(0, isEmote ? 3.24 : 3.08, 0);
  sprite.renderOrder = 11;
  return { sprite, tex, mat, isEmote, baseW, baseH };
}

function createRemoteAvatarMesh(name, color) {
  const accent = sanitizeColor(color) || '#f5b942';
  const g = getSharedAvatarGeoms();
  const group = new THREE.Group();

  const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const leftLeg = new THREE.Mesh(g.leg, legMat);
  leftLeg.position.set(-0.15, 0.31, 0);
  const rightLeg = new THREE.Mesh(g.leg, legMat);
  rightLeg.position.set(0.15, 0.31, 0);

  const torsoMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.62, metalness: 0.08 });
  const torso = new THREE.Mesh(g.torso, torsoMat);
  torso.position.y = 1.04;

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    roughness: 0.3,
  });
  const stripe = new THREE.Mesh(g.stripe, stripeMat);
  stripe.position.y = 0.96;

  const packMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.55, roughness: 0.35 });
  const pack = new THREE.Mesh(g.pack, packMat);
  pack.position.set(0, 1.08, -0.3);

  const headMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.78 });
  const head = new THREE.Mesh(g.head, headMat);
  head.position.y = 1.72;

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x38d6f5, emissive: 0x0ea5e9, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.12, side: THREE.DoubleSide,
  });
  const visor = new THREE.Mesh(g.eye, eyeMat);
  visor.position.set(0, 1.74, 0.01);

  const hatMat = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.32,
    metalness: 0.22,
    emissive: accent,
    emissiveIntensity: 0.18,
  });
  const hatDome = new THREE.Mesh(g.hatDome, hatMat);
  hatDome.position.y = 1.82;
  const hatBrim = new THREE.Mesh(g.hatBrim, hatMat);
  hatBrim.position.set(0, 1.83, 0.04);
  const hatCrest = new THREE.Mesh(g.hatCrest, hatMat);
  hatCrest.position.set(0, 2.09, -0.02);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });
  const lamp = new THREE.Mesh(g.lamp, lampMat);
  lamp.position.set(0, 1.98, 0.29);

  const ringMat = new THREE.MeshBasicMaterial({
    color: accent,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(g.ring, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  const toolPivot = new THREE.Group();
  toolPivot.position.set(0.46, 1.05, 0.12);
  const arm = new THREE.Mesh(g.arm, torsoMat);
  arm.position.set(0, -0.1, 0.05);
  arm.rotation.x = -0.65;
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const handle = new THREE.Mesh(g.handle, handleMat);
  handle.position.set(0, -0.05, 0.36);
  handle.rotation.x = Math.PI * 0.36;
  const toolHeadMat = new THREE.MeshStandardMaterial({
    color: TOOL_COLORS.shovel,
    emissive: TOOL_COLORS.shovel,
    emissiveIntensity: 0.9,
    metalness: 0.6,
    roughness: 0.22,
  });
  const toolHead = new THREE.Mesh(g.toolHead, toolHeadMat);
  toolHead.position.set(0, 0.15, 0.72);
  toolPivot.add(arm, handle, toolHead);

  group.add(leftLeg, rightLeg, torso, stripe, pack, head, visor, hatDome, hatBrim, hatCrest, lamp, ring, toolPivot);
  group.traverse((o) => {
    if (o.isMesh && o !== ring) o.castShadow = true;
  });

  const tag = makeNameTagSprite(name, accent);
  group.add(tag.sprite);

  const ownedMaterials = [legMat, torsoMat, stripeMat, packMat, headMat, eyeMat, hatMat, lampMat, ringMat, handleMat, toolHeadMat];

  return {
    group,
    leftLeg,
    rightLeg,
    toolPivot,
    toolHeadMat,
    torsoMat,
    hatMat,
    ringMat,
    ownedMaterials,
    tag,
    bubble: null,
    bubbleTimer: 0,
    bubbleMax: 0,
  };
}

// #10: Dispose ONLY per-avatar materials & sprite textures (never shared geometries!)
function disposeAvatarResources(avatar) {
  if (!avatar) return;
  if (avatar.tag) {
    avatar.group?.remove(avatar.tag.sprite);
    avatar.tag.tex?.dispose();
    avatar.tag.mat?.dispose();
    avatar.tag = null;
  }
  if (avatar.bubble) {
    avatar.group?.remove(avatar.bubble.sprite);
    avatar.bubble.tex?.dispose();
    avatar.bubble.mat?.dispose();
    avatar.bubble = null;
  }
  if (Array.isArray(avatar.ownedMaterials)) {
    for (const m of avatar.ownedMaterials) {
      if (m && typeof m.dispose === 'function') m.dispose();
    }
    avatar.ownedMaterials.length = 0;
  }
}

export class HydroMultiplayer {
  constructor(game) {
    this.game = game;
    this.wsUrl = buildWsUrl();
    this.ws = null;
    this.status = 'connecting'; // 'connecting' | 'online' | 'reconnecting' | 'solo'
    this.selfId = null;
    this.name = resolveInitialName();
    this.color = resolveInitialColor();
    this.pingMs = null;
    this.online = 1;
    this.drawerOpen = false;
    this.unreadCount = 0;

    this.remotePlayers = new Map();
    this.siteStates = {};
    this.chatLog = [];

    // 9.7 Pure Co-op: Waypoints, Team Goals, Frenzy & Self Speech Bubble
    this.waypoints = []; // { id, from, color, siteId, x, y, z, label, expiresAt, group, labelObj, beamMat, ringMat }
    this._waypointGroup = new THREE.Group();
    this._waypointGroup.name = 'hydro-mp-waypoints';
    this.game.scene.add(this._waypointGroup);

    this.teamGoals = { dug: 0, machines: 0, washed: 0, gems: 0, earned: 0 };
    this.goalMilestones = null;
    this.unlockedTrophies = [];
    this.frenzyUntil = 0;
    this.teamAscensions = 0;
    this.hasServerWorldEvent = false;
    this._pendingGoalDeltas = {};
    this._goalFlushTimer = null;
    this._frenzyTickAccum = 0;
    this._restoredToastShown = false;

    this._selfBubble = null;
    this._selfBubbleTimer = 0;
    this._selfBubbleMax = 0;
    this._selfDomBubbleTimer = null;
    this._lastQuickSayText = '';
    this._lastQuickSayAt = 0;
    this._quickSayOpen = false;
    this._waypointCycleIdx = 0;

    this._remoteGroup = new THREE.Group();
    this._remoteGroup.name = 'hydro-mp-avatars';
    this.game.scene.add(this._remoteGroup);

    this._reconnectAttempt = 0;
    this._reconnectTimer = null;
    this._pingTimer = null;
    this._lastPongAt = 0;
    this._pendingPingTs = null;
    this._moveSendAccum = 0;
    this._lastSentMove = { x: NaN, y: NaN, z: NaN, yaw: NaN, siteId: '', tool: '' };
    this._applyingRemote = false;
    this._applyingShared = false;
    this._awaitingWelcome = false;
    this._sharedSeq = 0;
    this._hasSentInitShared = false;
    this.hasReceivedShared = false;
    this._lastErrorToastAt = 0;
    this._floatTimers = new Set();
    this._contractObserver = null;

    this._pendingCashDelta = 0;
    this._pendingCashReason = '';
    this._cashFlushTimer = null;
    this._pendingVaultDeltas = {};
    this._vaultFlushTimer = null;
    this._onPageHide = () => this._flushAllPending();

    this._onWindowOnline = () => {
      if (this.status !== 'online' && this.wsUrl) {
        this._reconnectNow();
      }
    };
    this._onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        this._flushAllPending();
      } else if (document.visibilityState === 'visible' && this.status !== 'online' && this.wsUrl) {
        this._reconnectNow();
      }
    };
    this._onResize = () => this._syncWidgetPosition();

    this._buildUI();
    this._bindLifecycleEvents();
    this._syncWidgetPosition();
    this._renderHUD();

    if (this.wsUrl) {
      this._connect();
    } else {
      this.status = 'solo';
      this._renderHUD();
    }
  }

  _bindLifecycleEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this._onWindowOnline);
      window.addEventListener('resize', this._onResize);
      window.addEventListener('pagehide', this._onPageHide);
      window.addEventListener('beforeunload', this._onPageHide);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
      const card = document.getElementById('contract-card');
      const hudTop = document.getElementById('hud-top');
      if (typeof ResizeObserver !== 'undefined' && (card || hudTop)) {
        this._contractObserver = new ResizeObserver(() => this._syncWidgetPosition());
        if (card) this._contractObserver.observe(card);
        if (hudTop) this._contractObserver.observe(hudTop);
      }
    }
  }

  dispose() {
    this._flushAllPending();
    this._stopPingLoop();
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    for (const t of this._floatTimers) clearTimeout(t);
    this._floatTimers.clear();
    if (this._goalFlushTimer) {
      clearTimeout(this._goalFlushTimer);
      this._goalFlushTimer = null;
    }
    if (this._cashFlushTimer) {
      clearTimeout(this._cashFlushTimer);
      this._cashFlushTimer = null;
    }
    if (this._vaultFlushTimer) {
      clearTimeout(this._vaultFlushTimer);
      this._vaultFlushTimer = null;
    }
    if (this._selfDomBubbleTimer) {
      clearTimeout(this._selfDomBubbleTimer);
      this._selfDomBubbleTimer = null;
    }
    this._clearWaypoints();
    this._clearSelfBubble();
    if (this._contractObserver) {
      this._contractObserver.disconnect();
      this._contractObserver = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this._onWindowOnline);
      window.removeEventListener('resize', this._onResize);
      window.removeEventListener('pagehide', this._onPageHide);
      window.removeEventListener('beforeunload', this._onPageHide);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    this._clearRemotePlayers();
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
  }

  // #15: Dynamically keep #mp-widget cleanly below #contract-card so onboarding checklist never overlaps
  _syncWidgetPosition() {
    if (!this.els?.root) return;
    const card = document.getElementById('contract-card');
    if (card) {
      const rect = card.getBoundingClientRect();
      if (rect.height > 0 && rect.bottom > 0) {
        const nextTop = Math.round(rect.bottom + 8);
        this.els.root.style.top = `${nextTop}px`;
      }
    }
  }

  // #14: Distinct soft Web Audio join/leave chime respecting mute & master volume
  _playMpChime(isJoin) {
    const sound = this.game?.sound;
    if (!sound || sound.muted) return;
    const ctx = sound.ctx;
    const dest = sound.masterGain;
    if (ctx && dest && ctx.state === 'running') {
      try {
        const now = ctx.currentTime;
        const notes = isJoin ? [659.25, 880] : [698.46, 523.25];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + idx * 0.085);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
          gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.085 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.24);
          osc.connect(gain);
          gain.connect(dest);
          osc.start(now + idx * 0.085);
          osc.stop(now + idx * 0.085 + 0.26);
        });
        return;
      } catch (_) {}
    }
    if (isJoin) sound.playClink?.(true);
  }

  _buildUI() {
    if (document.getElementById('mp-widget')) return;

    const root = document.createElement('div');
    root.id = 'mp-widget';
    root.innerHTML = `
      <div class="mp-top-row">
        <button id="mp-pill" type="button" title="Co-op Multiplayer — Players, Teleport &amp; Chat (Enter)">
          <span id="mp-dot" class="mp-dot connecting"></span>
          <span id="mp-count">Connecting…</span>
          <span id="mp-rtt-pill" class="mp-rtt-pill hidden"></span>
          <span id="mp-unread" class="mp-unread hidden">0</span>
        </button>
      </div>
      <div id="mp-drawer" class="mp-drawer hidden" role="dialog" aria-label="Multiplayer panel">
        <div class="mp-drawer-head">
          <div class="mp-me-row">
            <input id="mp-name-input" type="text" maxlength="18" aria-label="Your miner callsign" placeholder="Callsign" />
            <span id="mp-ping" class="mp-ping"></span>
            <button id="mp-retry-btn" type="button" class="mp-retry-btn hidden" title="Reconnect now">↻</button>
          </div>
          <div id="mp-color-row" class="mp-color-row" aria-label="Hard hat color"></div>
          <div id="mp-shared-badge" class="mp-shared-badge hidden" title="Cash, Ore Vault &amp; Machine Inventory are shared live with everyone in this valley">🤝 Co-op Shared Pool</div>
        </div>
        <div class="mp-section-label">MINERS IN VALLEY</div>
        <div id="mp-player-list" class="mp-player-list"></div>
        <div class="mp-section-label">SQUAD WAYPOINTS <span class="mp-key-hint">P</span></div>
        <div id="mp-ping-row" class="mp-ping-row"></div>
        <div class="mp-section-label">CO-OP SQUAD GOALS <span id="mp-frenzy-chip" class="mp-frenzy-chip hidden">2× FRENZY</span></div>
        <div id="mp-goals-list" class="mp-goals-list"></div>
        <div class="mp-section-label">QUICK EMOTES</div>
        <div id="mp-emote-row" class="mp-emote-row"></div>
        <div class="mp-section-label">CO-OP CHAT</div>
        <div id="mp-chat-log" class="mp-chat-log"></div>
        <form id="mp-chat-form" class="mp-chat-form">
          <input id="mp-chat-input" type="text" maxlength="140" placeholder="Type message or use 💬 quick-say… (Enter)" autocomplete="off" />
          <button type="submit" title="Send message">Send</button>
        </form>
      </div>
      <div id="mp-float-feed" class="mp-float-feed"></div>
    `;
    document.body.appendChild(root);

    this.els = {
      root,
      pill: document.getElementById('mp-pill'),
      dot: document.getElementById('mp-dot'),
      count: document.getElementById('mp-count'),
      rttPill: document.getElementById('mp-rtt-pill'),
      unread: document.getElementById('mp-unread'),
      drawer: document.getElementById('mp-drawer'),
      nameInput: document.getElementById('mp-name-input'),
      ping: document.getElementById('mp-ping'),
      retryBtn: document.getElementById('mp-retry-btn'),
      colorRow: document.getElementById('mp-color-row'),
      sharedBadge: document.getElementById('mp-shared-badge'),
      playerList: document.getElementById('mp-player-list'),
      pingRow: document.getElementById('mp-ping-row'),
      frenzyChip: document.getElementById('mp-frenzy-chip'),
      goalsList: document.getElementById('mp-goals-list'),
      emoteRow: document.getElementById('mp-emote-row'),
      chatLog: document.getElementById('mp-chat-log'),
      chatForm: document.getElementById('mp-chat-form'),
      chatInput: document.getElementById('mp-chat-input'),
      floatFeed: document.getElementById('mp-float-feed'),
      frenzyBanner: document.getElementById('coop-frenzy-banner'),
      frenzyTimer: document.getElementById('coop-frenzy-timer'),
      quickSayBar: document.getElementById('quick-say-bar'),
      selfSpeech: document.getElementById('self-speech-bubble'),
    };

    this.els.nameInput.value = this.name;

    for (const c of AVATAR_COLORS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mp-color-swatch';
      btn.style.background = c;
      btn.title = 'Switch hard-hat color';
      btn.dataset.color = c;
      btn.addEventListener('click', () => {
        this.color = c;
        try { localStorage.setItem(COLOR_STORAGE_KEY, c); } catch (_) {}
        this._renderColorSwatches();
        this._sendJoin(false);
        this._renderHUD();
      });
      this.els.colorRow.appendChild(btn);
    }
    this._renderColorSwatches();

    for (const emote of QUICK_EMOTES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mp-emote-btn';
      btn.textContent = emote;
      btn.title = `Send ${emote}`;
      btn.addEventListener('click', () => this.sendEmote(emote));
      this.els.emoteRow.appendChild(btn);
    }

    if (this.els.pingRow) {
      for (const lbl of WAYPOINT_LABELS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'mp-ping-btn';
        btn.textContent = lbl;
        btn.title = `Drop waypoint beacon: ${lbl}`;
        btn.addEventListener('click', () => this.sendWaypointPing(lbl));
        this.els.pingRow.appendChild(btn);
      }
    }

    this._buildQuickSayBar();
    this._renderTeamGoals();

    this.els.pill.addEventListener('click', () => this.toggleDrawer());
    this.els.retryBtn?.addEventListener('click', () => this._reconnectNow());

    const commitName = () => {
      const cleaned = sanitizeName(this.els.nameInput.value);
      if (cleaned && cleaned !== this.name) {
        this.name = cleaned;
        try { localStorage.setItem(NAME_STORAGE_KEY, cleaned); } catch (_) {}
        this._sendJoin(false);
        this._renderHUD();
      } else {
        this.els.nameInput.value = this.name;
      }
    };
    this.els.nameInput.addEventListener('change', commitName);
    this.els.nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitName();
        this.els.nameInput.blur();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        this.els.nameInput.value = this.name;
        this.els.nameInput.blur();
      }
    });

    this.els.chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = sanitizeText(this.els.chatInput.value);
      if (!text) return;
      this.sendChat(text);
      this.els.chatInput.value = '';
    });
    this.els.chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        this.els.chatInput.blur();
        this.setDrawerOpen(false);
      }
    });

    root.addEventListener('mousedown', (e) => e.stopPropagation());
    root.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  }

  _renderColorSwatches() {
    if (!this.els?.colorRow) return;
    this.els.colorRow.querySelectorAll('.mp-color-swatch').forEach((el) => {
      el.classList.toggle('active', el.dataset.color?.toLowerCase() === this.color.toLowerCase());
    });
  }

  toggleDrawer(forceFocusChat = false) {
    this.setDrawerOpen(!this.drawerOpen, forceFocusChat);
  }

  setDrawerOpen(open, focusChat = false) {
    this.drawerOpen = Boolean(open);
    if (!this.els) return;
    this.els.drawer.classList.toggle('hidden', !this.drawerOpen);
    if (this.drawerOpen) {
      this.unreadCount = 0;
      this._syncWidgetPosition();
      this._renderHUD();
      if (document.pointerLockElement === this.game.canvas) {
        document.exitPointerLock();
      }
      if (focusChat) {
        setTimeout(() => this.els.chatInput?.focus(), 0);
      }
    }
  }

  focusChatFromHotkey() {
    if (!this.game.running || this.game.modalOpen) return;
    this.setDrawerOpen(true, true);
  }

  // #13: Explicit reconnect helper (manual button, online event, visibilitychange)
  _reconnectNow() {
    if (!this.wsUrl) return;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    this._reconnectAttempt = 0;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this._connect();
  }

  _connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.status = this._reconnectAttempt > 0 ? 'reconnecting' : 'connecting';
    this._awaitingWelcome = true;
    this._renderHUD();

    let socket;
    try {
      socket = new WebSocket(this.wsUrl);
    } catch (_) {
      this._awaitingWelcome = false;
      this._scheduleReconnect();
      return;
    }
    this.ws = socket;

    socket.addEventListener('open', () => {
      if (this.ws !== socket) return;
      this._reconnectAttempt = 0;
      this._lastPongAt = Date.now();
      this.status = 'online';
      // #11: Only seed initShared on first unseeded handshake, never on post-welcome reconnects or profile edits
      this._sendJoin(!this.hasReceivedShared && !this._hasSentInitShared);
      this._startPingLoop();
      this._renderHUD();
    });

    socket.addEventListener('message', (ev) => {
      if (this.ws !== socket) return;
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (_) {
        return;
      }
      if (msg && typeof msg === 'object') this._handleMessage(msg);
    });

    socket.addEventListener('close', () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this._awaitingWelcome = false;
      this._stopPingLoop();
      this.pingMs = null;
      this.online = 1;
      this._clearRemotePlayers();
      this.status = this._reconnectAttempt >= MAX_RECONNECT_ATTEMPTS_BEFORE_SOLO ? 'solo' : 'reconnecting';
      this._renderHUD();
      this._scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      // Quiet fallback — handled in close event
    });
  }

  _scheduleReconnect() {
    if (this._reconnectTimer || !this.wsUrl) return;
    const delay = Math.min(20000, 1500 * Math.pow(1.6, this._reconnectAttempt));
    this._reconnectAttempt += 1;
    if (this._reconnectAttempt > MAX_RECONNECT_ATTEMPTS_BEFORE_SOLO && this.status === 'reconnecting') {
      this.status = 'solo';
      this._renderHUD();
    }
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      this._connect();
    }, delay);
  }

  // #13: Faster 5s ping loop + dead-socket watchdog (closes stale half-open sockets)
  _startPingLoop() {
    this._stopPingLoop();
    this._lastPongAt = Date.now();
    const sendPing = () => {
      if (this._lastPongAt && Date.now() - this._lastPongAt > PONG_TIMEOUT_MS) {
        try { this.ws?.close(); } catch (_) {}
        return;
      }
      const ts = Date.now();
      this._pendingPingTs = ts;
      this._send({ type: 'ping', t: ts });
    };
    sendPing();
    this._pingTimer = setInterval(sendPing, PING_INTERVAL_MS);
  }

  _stopPingLoop() {
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
    this._pendingPingTs = null;
  }

  _send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
        return true;
      } catch (_) {
        return false;
      }
    }
    return false;
  }

  _getCurrentToolId() {
    const slot = this.game.hotbarSlots?.[this.game.selectedHotbar];
    return slot?.id || 'hand';
  }

  _getCurrentSiteId() {
    return this.game.state?.currentSite || 'riverbank';
  }

  _sendJoin(includeInitShared = false) {
    const payload = {
      type: 'join',
      name: this.name,
      color: this.color,
      siteId: this._getCurrentSiteId(),
    };
    if (includeInitShared) {
      const st = this.game.state || {};
      payload.initShared = {
        cash: roundMoney(st.cash),
        vault: { ...(st.vault || {}) },
        machineInventory: { ...(st.machineInventory || {}) },
      };
      this._hasSentInitShared = true;
    }
    this._send(payload);
  }

  _sendMoveNow() {
    const p = this.game.player;
    const siteId = this._getCurrentSiteId();
    const tool = this._getCurrentToolId();
    this._lastSentMove = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, siteId, tool };
    this._send({
      type: 'move',
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      yaw: Math.round(p.yaw * 1000) / 1000,
      siteId,
      tool,
    });
  }

  // ==================== OUTBOUND HOOKS (CALLED BY ENGINE) ====================
  notifyDig(siteId, key, depth) {
    if (this._applyingRemote || !key) return;
    const sid = siteId || this._getCurrentSiteId();
    const d = Math.max(0, Math.min(12, Math.floor(Number(depth) || 0)));
    const ss = this._ensureSiteState(sid);
    ss.depths[key] = Math.max(ss.depths[key] || 0, d);
    this._send({ type: 'dig', siteId: sid, key, depth: d });
  }

  notifyMachinePlace(siteId, key, mType, gx, gz, rot = 0) {
    if (this._applyingRemote || !key || !mType) return;
    const sid = siteId || this._getCurrentSiteId();
    this._ensureSiteState(sid).machines[key] = { mType, gx, gz, rot };
    this._send({ type: 'machine_place', siteId: sid, key, mType, gx, gz, rot });
  }

  notifyMachineRemove(siteId, key) {
    if (this._applyingRemote || !key) return;
    const sid = siteId || this._getCurrentSiteId();
    delete this._ensureSiteState(sid).machines[key];
    this._send({ type: 'machine_remove', siteId: sid, key });
  }

  // #11: Shared co-op economy pool with exact cent precision below $10T (1.2s batched flush for payouts!)
  notifyCashDelta(delta, reason = '') {
    if (this._applyingShared) return;
    const d = roundMoneyDelta(delta);
    if (d === 0) return;
    const r = String(reason || '').slice(0, 48);
    // Negative deltas (buys/spends) flush pending payouts immediately first so ordering stays exact
    if (d < 0) {
      this._flushCashDeltas();
      this._send({ type: 'cash_delta', delta: d, reason: r });
      return;
    }
    this._pendingCashDelta = roundMoneyDelta((this._pendingCashDelta || 0) + d);
    if (!this._pendingCashReason) this._pendingCashReason = r;
    else if (this._pendingCashReason !== r) this._pendingCashReason = 'batched_earn';
    if (!this._cashFlushTimer) {
      this._cashFlushTimer = setTimeout(() => this._flushCashDeltas(), 1200);
    }
  }

  _flushCashDeltas() {
    if (this._cashFlushTimer) {
      clearTimeout(this._cashFlushTimer);
      this._cashFlushTimer = null;
    }
    const total = roundMoneyDelta(this._pendingCashDelta || 0);
    const reason = this._pendingCashReason || 'batched_earn';
    this._pendingCashDelta = 0;
    this._pendingCashReason = '';
    if (total !== 0 && this.status === 'online') {
      this._send({ type: 'cash_delta', delta: total, reason });
    }
  }

  // 10.0: Co-op Mega-Monuments & Prestige Counter
  notifyMonumentDonate(id, amount) {
    const cleanId = String(id || '').slice(0, 40);
    const amt = Math.floor(Number(amount) || 0);
    if (!cleanId || amt <= 0 || this.status !== 'online') return false;
    this._flushCashDeltas();
    return this._send({ type: 'monument_donate', id: cleanId, amount: Math.min(1e16, amt) });
  }

  notifyAscend(prestige, shards) {
    if (this.status !== 'online') return false;
    return this._send({
      type: 'ascend_notify',
      prestige: Math.max(1, Math.floor(Number(prestige) || 1)),
      shards: Math.max(0, Math.floor(Number(shards) || 0)),
    });
  }

  notifyVaultDelta(resId, delta) {
    if (this._applyingShared || !resId) return;
    const d = Math.trunc(Number(delta) || 0);
    if (!Number.isFinite(d) || d === 0) return;
    const key = String(resId).slice(0, 40);
    this._pendingVaultDeltas[key] = (this._pendingVaultDeltas[key] || 0) + d;
    if (!this._vaultFlushTimer) {
      this._vaultFlushTimer = setTimeout(() => this._flushVaultDeltas(), 1200);
    }
  }

  _flushVaultDeltas() {
    if (this._vaultFlushTimer) {
      clearTimeout(this._vaultFlushTimer);
      this._vaultFlushTimer = null;
    }
    const batch = this._pendingVaultDeltas;
    this._pendingVaultDeltas = {};
    if (this.status !== 'online') return;
    for (const [resId, delta] of Object.entries(batch)) {
      const d = Math.trunc(delta);
      if (d !== 0) {
        this._send({ type: 'vault_delta', resId, delta: d });
      }
    }
  }

  clearPendingBuffers() {
    if (this._cashFlushTimer) {
      clearTimeout(this._cashFlushTimer);
      this._cashFlushTimer = null;
    }
    this._pendingCashDelta = 0;
    this._pendingCashReason = '';
    if (this._vaultFlushTimer) {
      clearTimeout(this._vaultFlushTimer);
      this._vaultFlushTimer = null;
    }
    this._pendingVaultDeltas = {};
    if (this._goalFlushTimer) {
      clearTimeout(this._goalFlushTimer);
      this._goalFlushTimer = null;
    }
    this._pendingGoalDeltas = {};
  }

  _flushAllPending() {
    if (this.game?._resetting) {
      this.clearPendingBuffers();
      return;
    }
    this._flushCashDeltas();
    this._flushVaultDeltas();
    if (this._goalFlushTimer) {
      clearTimeout(this._goalFlushTimer);
      this._goalFlushTimer = null;
    }
    if (this._pendingGoalDeltas && Object.keys(this._pendingGoalDeltas).length > 0) {
      this._flushGoalDeltas();
    }
  }

  notifyResetWorld(mode = 'full', starterCash = 220) {
    this.clearPendingBuffers();
    if (this.status !== 'online') return false;
    const cleanMode = mode === 'ascend' ? 'ascend' : 'full';
    const cash = Math.max(0, Math.min(10000, Math.floor(Number(starterCash) || 220)));
    return this._send({ type: 'reset_world', mode: cleanMode, starterCash: cash });
  }

  notifyVaultReplace(vault) {
    if (this._applyingShared || !vault || typeof vault !== 'object') return;
    // Clear/flush stale incremental deltas before sending authoritative full vault snapshot
    if (this._vaultFlushTimer) {
      clearTimeout(this._vaultFlushTimer);
      this._vaultFlushTimer = null;
    }
    this._pendingVaultDeltas = {};
    const clean = {};
    for (const [k, v] of Object.entries(vault)) {
      const n = Math.floor(Number(v) || 0);
      if (n > 0) clean[k] = n;
    }
    this._send({ type: 'vault_replace', vault: clean });
  }

  notifyMachineInvDelta(mType, delta) {
    if (this._applyingShared || !mType) return;
    const d = Math.trunc(Number(delta) || 0);
    if (!Number.isFinite(d) || d === 0) return;
    this._send({ type: 'machine_inv_delta', mType: String(mType).slice(0, 40), delta: d });
  }

  // #11: Apply shared state with seq revision guard + cent precision + live Shop refresh
  _applyShared(shared, by = null, reason = '', seq = null) {
    if (!shared || typeof shared !== 'object') return;
    const incomingSeq = Number.isFinite(Number(seq)) ? Math.floor(Number(seq)) : null;
    if (incomingSeq !== null && incomingSeq > 0) {
      if (incomingSeq < this._sharedSeq) return; // Drop stale out-of-order snapshot
      this._sharedSeq = incomingSeq;
    }

    this._applyingShared = true;
    try {
      this.hasReceivedShared = true;
      let machineInvChanged = false;

      if (Number.isFinite(Number(shared.cash))) {
        this.game.state.cash = roundMoney(shared.cash);
      }
      if (shared.vault && typeof shared.vault === 'object') {
        const nextVault = {};
        for (const [k, v] of Object.entries(shared.vault)) {
          const n = Math.floor(Number(v) || 0);
          if (n > 0) nextVault[k] = n;
        }
        this.game.state.vault = nextVault;
      }
      if (shared.machineInventory && typeof shared.machineInventory === 'object') {
        const prevInv = this.game.state.machineInventory || {};
        const nextInv = {};
        for (const [k, v] of Object.entries(shared.machineInventory)) {
          const n = Math.floor(Number(v) || 0);
          if (n > 0) nextInv[k] = n;
        }
        const prevKeys = Object.keys(prevInv).filter((k) => prevInv[k] > 0);
        const nextKeys = Object.keys(nextInv);
        if (
          prevKeys.length !== nextKeys.length ||
          nextKeys.some((k) => (prevInv[k] || 0) !== nextInv[k])
        ) {
          machineInvChanged = true;
        }
        this.game.state.machineInventory = nextInv;
      }

      if (machineInvChanged) {
        this.game._syncHotbarAndTools();
      }
      this.game.ui.syncAll(this.game);
      if (this.game.ui.els?.vaultModal && !this.game.ui.els.vaultModal.classList.contains('hidden')) {
        this.game.ui.renderVault();
      }
      if (this.game.ui.els?.shopModal && !this.game.ui.els.shopModal.classList.contains('hidden')) {
        this.game.ui.renderShop();
      }

      if (by && by !== this.selfId && reason) {
        const rp = this.remotePlayers.get(by);
        const who = rp?.name || 'Teammate';
        if (reason.startsWith('sell_') || reason.startsWith('buy:') || reason.startsWith('site:')) {
          this.game.ui.toast(`🤝 ${who} updated shared pool (${reason.replace(/[:_]/g, ' ')})`, 'aqua');
        }
      }
    } finally {
      this._applyingShared = false;
    }
  }

  onSiteChanged(siteId) {
    this.applySiteState(siteId || this._getCurrentSiteId());
    this._sendMoveNow();
    this._renderHUD();
  }

  sendChat(text) {
    const clean = sanitizeText(text);
    if (!clean) return;
    const sent = this._send({ type: 'chat', text: clean });
    this._showSelfSpeech(clean, false);
    this._lastQuickSayText = clean;
    this._lastQuickSayAt = Date.now();
    if (!sent) {
      this._pushChat({
        id: this.selfId || 'local',
        name: this.name,
        color: this.color,
        text: clean,
        isEmote: false,
      });
    }
  }

  sendQuickSay(phrase) {
    const clean = sanitizeText(phrase);
    if (!clean) return;
    this.sendChat(clean);
    this.game.sound?.playClink?.(true);
    // Keep bar open briefly on mobile tap or collapse neatly
    if (this._quickSayOpen) {
      this.toggleQuickSayBar(false);
    }
  }

  _buildQuickSayBar() {
    const bar = this.els?.quickSayBar;
    if (!bar) return;
    bar.innerHTML = '';
    const toggleBtn = document.getElementById('btn-quick-say');
    if (toggleBtn && !toggleBtn.dataset.bound) {
      toggleBtn.dataset.bound = '1';
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleQuickSayBar();
      });
    }
    for (const phrase of QUICK_SAYS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-say-pill';
      btn.textContent = phrase;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sendQuickSay(phrase);
      });
      bar.appendChild(btn);
    }
    bar.addEventListener('mousedown', (e) => e.stopPropagation());
    bar.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  }

  toggleQuickSayBar(forceState) {
    this._quickSayOpen = typeof forceState === 'boolean' ? forceState : !this._quickSayOpen;
    if (this.els?.quickSayBar) {
      this.els.quickSayBar.classList.toggle('hidden', !this._quickSayOpen);
    }
    const btn = document.getElementById('btn-quick-say');
    if (btn) {
      btn.classList.toggle('active-toggle', this._quickSayOpen);
      btn.setAttribute('aria-pressed', String(this._quickSayOpen));
    }
    return this._quickSayOpen;
  }

  _clearSelfBubble() {
    if (this._selfBubble) {
      this.game.avatar?.remove(this._selfBubble.sprite);
      this._selfBubble.tex?.dispose();
      this._selfBubble.mat?.dispose();
      this._selfBubble = null;
    }
    this._selfBubbleTimer = 0;
  }

  _showSelfSpeech(text, isEmote = false) {
    // 1. 3D speech bubble above player's own avatar (visible in 3rd-person Builder View!)
    this._clearSelfBubble();
    if (this.game.avatar) {
      const b = makeBubbleSprite(text, this.color || '#38d6f5', isEmote);
      this.game.avatar.add(b.sprite);
      this._selfBubble = b;
      this._selfBubbleMax = isEmote ? 3.2 : 4.2;
      this._selfBubbleTimer = this._selfBubbleMax;
    }
    // 2. Top-center crisp floating bubble (visible in 1st-person view too!)
    const el = this.els?.selfSpeech;
    if (el) {
      if (this._selfDomBubbleTimer) {
        clearTimeout(this._selfDomBubbleTimer);
        this._selfDomBubbleTimer = null;
      }
      el.textContent = text;
      el.style.borderColor = this.color || '#38d6f5';
      el.classList.toggle('emote', isEmote);
      el.classList.remove('hidden', 'fade-out');
      void el.offsetWidth;
      el.classList.add('show');
      const dur = isEmote ? 2600 : 3400;
      this._selfDomBubbleTimer = setTimeout(() => {
        el.classList.remove('show');
        el.classList.add('fade-out');
        this._selfDomBubbleTimer = setTimeout(() => {
          el.classList.add('hidden');
          el.classList.remove('fade-out');
          this._selfDomBubbleTimer = null;
        }, 280);
      }, dur);
    }
  }

  // ==================== 9.7 WAYPOINT PINGS ====================
  sendWaypointPing(label = null) {
    const p = this.game.player;
    if (!p) return;
    const hit = this.game._getAimHit?.();
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const wx = hit?.point ? hit.point.x : (p.x + fx * 3.5);
    const wz = hit?.point ? hit.point.z : (p.z + fz * 3.5);
    const wy = hit?.point ? hit.point.y : this.game.getTerrainY(wx, wz);
    const siteId = this._getCurrentSiteId();
    const picked = label || WAYPOINT_LABELS[this._waypointCycleIdx++ % WAYPOINT_LABELS.length];
    const cleanLabel = sanitizeText(picked).slice(0, 36) || 'LOOK HERE!';
    const payload = {
      type: 'ping_waypoint',
      siteId,
      x: Math.round(wx * 100) / 100,
      y: Math.round(wy * 100) / 100,
      z: Math.round(wz * 100) / 100,
      label: cleanLabel,
    };
    const sent = this._send(payload);
    this.game.sound?.playPing?.();
    if (!sent) {
      // Offline solo preview so pings always feel alive & testable
      this._addWaypoint({
        id: `local_${Date.now()}`,
        from: this.name,
        color: this.color,
        siteId,
        x: payload.x,
        y: payload.y,
        z: payload.z,
        label: cleanLabel,
        expiresAt: Date.now() + 30000,
      });
    }
  }

  getActiveWaypoints(siteId) {
    const now = Date.now();
    const target = siteId || this._getCurrentSiteId();
    return this.waypoints.filter((wp) => wp.expiresAt > now && wp.siteId === target);
  }

  _addWaypoint(wp, silent = false) {
    if (!wp || !Number.isFinite(Number(wp.x)) || !Number.isFinite(Number(wp.z))) return;
    const siteId = KNOWN_SITE_IDS.has(wp.siteId) ? wp.siteId : 'riverbank';
    const x = Math.max(-28, Math.min(30, Number(wp.x)));
    const z = Math.max(-20, Math.min(24, Number(wp.z)));
    const y = Number.isFinite(Number(wp.y)) ? Number(wp.y) : this.game.getTerrainY(x, z);
    const color = sanitizeColor(wp.color) || '#38d6f5';
    const from = sanitizeName(wp.from || 'Teammate');
    const label = sanitizeText(wp.label || 'LOOK HERE!').slice(0, 36);
    const expiresAt = Number.isFinite(Number(wp.expiresAt)) ? Number(wp.expiresAt) : Date.now() + 30000;
    const id = String(wp.id || `${from}_${x}_${z}_${Date.now()}`);

    // Deduplicate same sender replacing old ping nearby or same ID
    for (let i = this.waypoints.length - 1; i >= 0; i--) {
      const existing = this.waypoints[i];
      if (existing.id === id || (existing.from === from && Math.hypot(existing.x - x, existing.z - z) < 0.8)) {
        this._disposeWaypoint(existing);
        this.waypoints.splice(i, 1);
      }
    }
    while (this.waypoints.length >= 8) {
      const old = this.waypoints.shift();
      this._disposeWaypoint(old);
    }

    const group = new THREE.Group();
    group.position.set(x, y, z);

    const beamGeo = new THREE.CylinderGeometry(0.11, 0.24, 18, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 9;
    group.add(beam);

    const ringGeo = new THREE.RingGeometry(0.55, 0.82, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    group.add(ring);

    const labelObj = makeBubbleSprite(`📍 ${label}`, color, false);
    labelObj.sprite.position.set(0, 4.1, 0);
    labelObj.sprite.scale.set(3.2, 0.66, 1);
    group.add(labelObj.sprite);

    group.visible = siteId === this._getCurrentSiteId();
    this._waypointGroup.add(group);

    this.waypoints.push({ id, from, color, siteId, x, y, z, label, expiresAt, group, beamGeo, beamMat, ringGeo, ringMat, ring, labelObj });
    if (!silent) {
      this.game.sound?.playPing?.();
      const siteName = getDigSite(siteId)?.short || siteId;
      this.game.ui?.toast?.(`📍 ${from}: ${label}${siteId !== this._getCurrentSiteId() ? ` (${siteName})` : ''}`, 'aqua');
    }
  }

  _disposeWaypoint(wp) {
    if (!wp) return;
    this._waypointGroup.remove(wp.group);
    wp.beamGeo?.dispose();
    wp.beamMat?.dispose();
    wp.ringGeo?.dispose();
    wp.ringMat?.dispose();
    if (wp.labelObj) {
      wp.labelObj.tex?.dispose();
      wp.labelObj.mat?.dispose();
    }
  }

  _clearWaypoints() {
    for (const wp of this.waypoints) this._disposeWaypoint(wp);
    this.waypoints.length = 0;
  }

  // ==================== 9.7 TEAM GOALS & 2x CO-OP FRENZY ====================
  isFrenzyActive() {
    return this.frenzyUntil > Date.now();
  }

  notifyGoalDelta(metric, delta) {
    const allowed = ['dug', 'machines', 'washed', 'gems', 'earned'];
    if (!allowed.includes(metric)) return;
    const d = Math.floor(Number(delta) || 0);
    if (d <= 0) return;
    // Update local optimistic display when offline too
    this.teamGoals[metric] = (this.teamGoals[metric] || 0) + d;
    this._pendingGoalDeltas[metric] = (this._pendingGoalDeltas[metric] || 0) + d;
    if (!this._goalFlushTimer) {
      this._goalFlushTimer = setTimeout(() => this._flushGoalDeltas(), 1200);
    }
  }

  _flushGoalDeltas() {
    this._goalFlushTimer = null;
    const batch = this._pendingGoalDeltas;
    this._pendingGoalDeltas = {};
    for (const [metric, delta] of Object.entries(batch)) {
      const clamped = Math.max(1, Math.min(metric === 'earned' ? 100_000_000 : 500, Math.floor(delta)));
      if (clamped > 0 && this.status === 'online') {
        this._send({ type: 'team_goal_delta', metric, delta: clamped });
      }
    }
    this._renderTeamGoals();
  }

  _applyTeamGoals(payload, triggerToast = false) {
    if (!payload || typeof payload !== 'object') return;
    const goalsObj = payload.goals && typeof payload.goals === 'object' ? payload.goals : payload;
    for (const m of GOAL_META) {
      if (Number.isFinite(Number(goalsObj[m.key]))) {
        this.teamGoals[m.key] = Math.max(0, Math.floor(Number(goalsObj[m.key])));
      }
    }
    if (payload.milestones && typeof payload.milestones === 'object') {
      this.goalMilestones = payload.milestones;
    }
    if (Array.isArray(payload.unlockedTrophies)) {
      this.unlockedTrophies = payload.unlockedTrophies.slice(0, 40);
    }
    const prevFrenzy = this.frenzyUntil;
    if (Number.isFinite(Number(payload.frenzyUntil))) {
      this.frenzyUntil = Math.max(0, Number(payload.frenzyUntil));
    }
    if (triggerToast && payload.newTrophy) {
      const tr = typeof payload.newTrophy === 'string'
        ? payload.newTrophy
        : (payload.newTrophy.label || payload.newTrophy.id || 'Squad Milestone!');
      this.game.ui?.toast?.(`🏆 Squad Goal Unlocked: ${tr} — 2× CO-OP FRENZY!`, 'gold');
      this.game.sound?.playFrenzy?.();
    } else if (triggerToast && this.frenzyUntil > Date.now() && prevFrenzy <= Date.now()) {
      this.game.ui?.toast?.('⚡ 2× CO-OP FRENZY activated! Double value & luck!', 'gold');
      this.game.sound?.playFrenzy?.();
    }
    this._renderTeamGoals();
    this._renderFrenzyBanner();
  }

  _renderTeamGoals() {
    const el = this.els?.goalsList;
    if (!el) return;
    const rows = GOAL_META.map((m) => {
      const cur = this.teamGoals[m.key] || 0;
      const tiers = (this.goalMilestones && Array.isArray(this.goalMilestones[m.key]))
        ? this.goalMilestones[m.key]
        : m.milestones;
      const nextTarget = tiers.find((t) => cur < t) || tiers[tiers.length - 1];
      const doneAll = cur >= tiers[tiers.length - 1];
      const pct = Math.max(0, Math.min(100, Math.round((cur / Math.max(1, nextTarget)) * 100)));
      const fmt = (v) => (m.money ? formatMoney(v) : String(v));
      const clearedCount = tiers.filter((t) => cur >= t).length;
      const pips = tiers.map((_, i) => `<span class="mp-goal-pip${i < clearedCount ? ' done' : ''}"></span>`).join('');
      return `
        <div class="mp-goal-row${doneAll ? ' complete' : ''}">
          <div class="mp-goal-head">
            <span>${m.icon} ${escapeHtml(m.label)}</span>
            <span class="mp-goal-val">${escapeHtml(fmt(cur))} / ${escapeHtml(fmt(nextTarget))}</span>
          </div>
          <div class="mp-goal-bar-wrap">
            <div class="mp-goal-bar" style="width:${pct}%"></div>
          </div>
          <div class="mp-goal-pips">${pips}</div>
        </div>
      `;
    });
    el.innerHTML = rows.join('');
  }

  _renderFrenzyBanner() {
    const remSec = Math.max(0, Math.ceil((this.frenzyUntil - Date.now()) / 1000));
    const active = remSec > 0;
    if (this.els?.frenzyBanner) {
      this.els.frenzyBanner.classList.toggle('hidden', !active);
    }
    if (this.els?.frenzyTimer && active) {
      this.els.frenzyTimer.textContent = `${remSec}s`;
    }
    if (this.els?.frenzyChip) {
      this.els.frenzyChip.classList.toggle('hidden', !active);
      if (active) this.els.frenzyChip.textContent = `2× FRENZY (${remSec}s)`;
    }
  }

  sendEmote(emote) {
    const clean = String(emote || '').slice(0, 8);
    if (!clean) return;
    const sent = this._send({ type: 'emote', emote: clean });
    this._showSelfSpeech(clean, true);
    if (!sent) {
      this._pushChat({
        id: this.selfId || 'local',
        name: this.name,
        color: this.color,
        text: clean,
        isEmote: true,
      });
    }
    this.game.sound?.playClink?.();
  }

  // #15: Hardened Teleport to Friend — dry-ground safe bounds, terrain y snap, face friend, auto-close drawer
  teleportToPlayer(playerId) {
    const rp = this.remotePlayers.get(playerId);
    if (!rp) {
      this.game.ui.toast('That miner is no longer online.', 'error');
      this._renderHUD();
      return;
    }

    const rawSiteId = rp.siteId || 'riverbank';
    const targetSiteId = KNOWN_SITE_IDS.has(rawSiteId) ? rawSiteId : 'riverbank';
    const currentSiteId = this._getCurrentSiteId();

    if (targetSiteId !== currentSiteId) {
      const site = getDigSite(targetSiteId);
      const unlocked = Array.isArray(this.game.state.unlockedSites)
        ? this.game.state.unlockedSites
        : ['riverbank'];
      if (site && !unlocked.includes(site.id)) {
        this.game.ui.toast(
          `${rp.name} is at ${site.icon} ${site.name} (unlock for ${formatMoney(site.price)})`,
          'error'
        );
        return;
      }
      this.game.unlockOrTravelSite(targetSiteId);
    }

    const tpBounds = this.game.getPitBounds
      ? (() => {
          const b = this.game.getPitBounds(getDigSite(targetSiteId));
          return { minX: -b.edge + 0.5, maxX: b.edge + 8.5, minZ: -b.edge + 1.4, maxZ: b.edge - 0.5 };
        })()
      : TP_SAFE_BOUNDS;
    const clampTP = (x, z) => ({
      x: Math.max(tpBounds.minX, Math.min(tpBounds.maxX, x)),
      z: Math.max(tpBounds.minZ, Math.min(tpBounds.maxZ, z)),
    });

    // Pick first cardinal offset around the friend that stays clear of the river edge
    const candidates = [
      { ox: Math.sin(rp.yaw + Math.PI * 0.5) * 2.1, oz: Math.cos(rp.yaw + Math.PI * 0.5) * 2.1 },
      { ox: -Math.sin(rp.yaw + Math.PI * 0.5) * 2.1, oz: -Math.cos(rp.yaw + Math.PI * 0.5) * 2.1 },
      { ox: 0, oz: 2.2 },
      { ox: 2.2, oz: 0 },
    ];
    let best = clampTP(rp.x, rp.z);
    for (const c of candidates) {
      const tx = rp.x + c.ox;
      const tz = rp.z + c.oz;
      if (tx >= tpBounds.minX && tx <= tpBounds.maxX && tz >= tpBounds.minZ && tz <= tpBounds.maxZ) {
        best = { x: tx, z: tz };
        break;
      }
    }

    const groundY = this.game.getTerrainY(best.x, best.z);
    this.game.player.x = best.x;
    this.game.player.z = best.z;
    this.game.player.y = Math.max(-9.5, groundY) + 0.05;
    this.game.player.vy = 0;
    this.game.player.onGround = true;

    // Face toward the friend we teleported to
    const dx = rp.x - best.x;
    const dz = rp.z - best.z;
    if (Math.hypot(dx, dz) > 0.2) {
      this.game.player.yaw = Math.atan2(-dx, -dz);
    }

    this.game.sound?.playTravel?.();
    this.game._spawnParticles?.(new THREE.Vector3(best.x, this.game.player.y + 0.9, best.z), 0x38d6f5, 14, 3.8);
    this.game.ui.toast(`Teleported to ${rp.name}!`, 'aqua');
    this.setDrawerOpen(false);
    this._sendMoveNow();
  }

  // ==================== INBOUND PROTOCOL HANDLERS ====================
  _ensureSiteState(siteId) {
    if (!this.siteStates[siteId]) {
      this.siteStates[siteId] = { depths: {}, machines: {} };
    }
    return this.siteStates[siteId];
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'welcome': {
        this._awaitingWelcome = false;
        this.selfId = msg.id || this.selfId;
        this.siteStates = msg.siteStates && typeof msg.siteStates === 'object' ? msg.siteStates : {};
        this._clearRemotePlayers();
        if (Array.isArray(msg.players)) {
          for (const p of msg.players) {
            if (p && p.id && p.id !== this.selfId) this._upsertRemotePlayer(p, true);
          }
        }
        this.online = Number(msg.online) || (this.remotePlayers.size + 1);
        if (msg.shared && typeof msg.shared === 'object') {
          this._applyShared(msg.shared, null, '', msg.shared.seq ?? msg.seq ?? null);
        }
        if (msg.teamGoals && typeof msg.teamGoals === 'object') {
          this._applyTeamGoals(msg.teamGoals, false);
        }
        if (msg.monuments && typeof msg.monuments === 'object') {
          this.game.applyMonumentsSync?.(msg.monuments, null, 0, null, true);
        }
        if ('worldEvent' in msg) {
          this.hasServerWorldEvent = true;
          this.game.setWorldEvent?.(msg.worldEvent || null, false);
        }
        if (Number.isFinite(Number(msg.teamAscensions))) {
          this.teamAscensions = Math.max(0, Math.floor(Number(msg.teamAscensions)));
        }
        if (Array.isArray(msg.waypoints)) {
          for (const wp of msg.waypoints) this._addWaypoint(wp, true);
        }
        if (!this._restoredToastShown && this.siteStates) {
          let hasWorldData = false;
          for (const ss of Object.values(this.siteStates)) {
            if (!ss || typeof ss !== 'object') continue;
            if ((ss.depths && Object.keys(ss.depths).length > 0) || (ss.machines && Object.keys(ss.machines).length > 0)) {
              hasWorldData = true;
              break;
            }
          }
          if (hasWorldData) {
            this._restoredToastShown = true;
            this.game.ui?.toast?.('☁ Shared co-op world restored!', 'aqua');
          }
        }
        this.applySiteState(this._getCurrentSiteId());
        this._sendMoveNow();
        this._renderHUD();
        break;
      }

      case 'waypoint_sync': {
        this._addWaypoint(msg);
        break;
      }

      case 'team_goals_sync': {
        this._applyTeamGoals(msg, true);
        break;
      }

      case 'monuments_sync': {
        if (msg.monuments && typeof msg.monuments === 'object') {
          this.game.applyMonumentsSync?.(
            msg.monuments,
            msg.by || null,
            Number(msg.amount) || 0,
            msg.completedNow || null,
            false
          );
        }
        break;
      }

      case 'world_event_sync': {
        this.hasServerWorldEvent = true;
        this.game.setWorldEvent?.(msg.event || null, true);
        break;
      }

      case 'game_update': {
        const nextVer = typeof msg.version === 'string' && msg.version.trim()
          ? msg.version.trim()
          : (typeof msg.revision === 'string' ? msg.revision.trim() : '');
        if (nextVer && this.game?.ui?.handleServerVersion) {
          this.game.ui.handleServerVersion(nextVer);
        }
        break;
      }

      case 'world_reset': {
        this.clearPendingBuffers();
        this._clearWaypoints?.();
        if (msg.shared && Number.isFinite(Number(msg.shared.seq))) {
          this._sharedSeq = Math.floor(Number(msg.shared.seq));
        } else {
          this._sharedSeq = 0;
        }
        if (msg.siteStates && typeof msg.siteStates === 'object') {
          this.siteStates = msg.siteStates;
        } else {
          this.siteStates = {};
        }
        if (msg.mode === 'full') {
          this.teamGoals = { dug: 0, machines: 0, washed: 0, gems: 0, earned: 0 };
          this.unlockedTrophies = [];
          this.frenzyUntil = 0;
          this.teamAscensions = 0;
          this._renderTeamGoals();
          this._renderFrenzyBanner();
        } else if (msg.teamGoals && typeof msg.teamGoals === 'object') {
          this._applyTeamGoals(msg.teamGoals, false);
        }
        if (Number.isFinite(Number(msg.teamAscensions))) {
          this.teamAscensions = Math.max(0, Math.floor(Number(msg.teamAscensions)));
        }
        if (msg.monuments && typeof msg.monuments === 'object') {
          this.game.applyMonumentsSync?.(msg.monuments, null, 0, null, true);
        }
        if (msg.byId && msg.byId === this.selfId && this.game._resetting) {
          break;
        }
        this.game.applyRemoteWorldReset?.(msg);
        break;
      }

      case 'ascend_sync': {
        if (Number.isFinite(Number(msg.teamAscensions))) {
          this.teamAscensions = Math.max(this.teamAscensions || 0, Math.floor(Number(msg.teamAscensions)));
        }
        if (msg.byId && msg.byId !== this.selfId) {
          const nm = sanitizeName(msg.by) || 'A teammate';
          const pLvl = Math.max(1, Math.floor(Number(msg.prestige) || 1));
          this.game.ui?.toast?.(`🔮 ${nm} Ascended to P${pLvl}! Squad Ascensions: ${this.teamAscensions}`, 'gold');
          this._pushSystem(`🔮 ${nm} Ascended to Prestige P${pLvl}!`);
        }
        this.game.ui?.syncAscendUI?.(this.game);
        break;
      }

      case 'shared_sync': {
        this._applyShared(msg, msg.by || msg.id || null, String(msg.reason || ''), msg.seq ?? msg.rev ?? null);
        break;
      }

      case 'player_join': {
        const p = msg.player || msg;
        if (!p || !p.id || p.id === this.selfId) return;
        const isNew = !this.remotePlayers.has(p.id);
        this._upsertRemotePlayer(p, true);
        this.online = Number(msg.online) || (this.remotePlayers.size + 1);
        if (isNew) {
          const nm = sanitizeName(p.name) || 'A miner';
          this._pushSystem(`${nm} joined the dig!`);
          if (!this._awaitingWelcome) {
            this._playMpChime(true);
            this.game.ui.toast(`👋 ${nm} joined the valley!`, 'aqua');
          }
        }
        this._renderHUD();
        break;
      }

      case 'player_leave': {
        const id = msg.id || msg.playerId;
        const rp = this.remotePlayers.get(id);
        if (rp) {
          const nm = rp.name;
          this._removeRemotePlayer(id);
          this._pushSystem(`${nm} left the valley`);
          if (!this._awaitingWelcome) {
            this._playMpChime(false);
            this.game.ui.toast(`${nm} left the dig`, 'aqua');
          }
        }
        this.online = Number(msg.online) || (this.remotePlayers.size + 1);
        this._renderHUD();
        break;
      }

      case 'player_move': {
        const id = msg.id || msg.playerId;
        if (!id || id === this.selfId) return;
        let rp = this.remotePlayers.get(id);
        if (!rp) {
          rp = this._upsertRemotePlayer({
            id,
            name: msg.name || msg.from || 'Miner',
            color: msg.color || '#38d6f5',
            siteId: msg.siteId || 'riverbank',
            x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw, tool: msg.tool,
          }, true);
          this._renderHUD();
        }
        const prevSite = rp.siteId;
        const nextSite = typeof msg.siteId === 'string' && msg.siteId ? msg.siteId : rp.siteId;
        const nx = Number.isFinite(msg.x) ? msg.x : rp.targetX;
        const ny = Number.isFinite(msg.y) ? msg.y : rp.targetY;
        const nz = Number.isFinite(msg.z) ? msg.z : rp.targetZ;
        const nyaw = Number.isFinite(msg.yaw) ? msg.yaw : rp.targetYaw;
        const siteChanged = prevSite !== nextSite;
        const jumpDist = Math.hypot(nx - rp.x, nz - rp.z);

        rp.targetX = nx;
        rp.targetY = ny;
        rp.targetZ = nz;
        rp.targetYaw = nyaw;
        rp.siteId = nextSite;

        // #14: Snap instantly on site switch or teleport-scale jump so avatars never fly across the map
        if (siteChanged || jumpDist > 6.0) {
          rp.x = nx;
          rp.y = ny;
          rp.z = nz;
          rp.yaw = nyaw;
          rp.avatar.group.position.set(nx, ny, nz);
          rp.avatar.group.rotation.y = nyaw + Math.PI;
        }
        if (typeof msg.tool === 'string' && msg.tool) {
          rp.tool = msg.tool;
          this._applyToolGlow(rp);
        }
        if (siteChanged) this._renderHUD();
        break;
      }

      case 'dig_sync': {
        const sender = msg.id || msg.by || msg.playerId;
        const siteId = msg.siteId || 'riverbank';
        const key = msg.key;
        const depth = Math.max(0, Math.min(12, Math.floor(Number(msg.depth) || 0)));
        if (!key) return;
        const ss = this._ensureSiteState(siteId);
        if (depth === 0) delete ss.depths[key];
        else ss.depths[key] = Math.max(ss.depths[key] || 0, depth);
        if (sender && sender === this.selfId) return;
        if (siteId === this._getCurrentSiteId()) {
          this._applyRemoteDig(key, depth);
        }
        const rp = sender ? this.remotePlayers.get(sender) : null;
        if (rp) rp.swing = 1.0;
        break;
      }

      case 'machine_place': {
        const sender = msg.id || msg.by || msg.playerId;
        const siteId = msg.siteId || 'riverbank';
        const { key, mType, gx, gz, rot } = msg;
        if (!key || typeof mType !== 'string' || !KNOWN_MACHINE_TYPES.has(mType)) return;
        const keyParts = String(key).split(',');
        const rawGx = Number.isFinite(Number(gx)) ? Number(gx) : Number(keyParts[0]);
        const rawGz = Number.isFinite(Number(gz)) ? Number(gz) : Number(keyParts[1]);
        if (!Number.isFinite(rawGx) || !Number.isFinite(rawGz)) return;
        const clamped = this._clampMachineCoord(mType, rawGx, rawGz, siteId);
        const cgx = clamped.gx;
        const cgz = clamped.gz;
        const cRot = ((Math.round(Number(rot) || 0) % 4) + 4) % 4;
        const ss = this._ensureSiteState(siteId);
        ss.machines[`${cgx},${cgz}`] = { mType, gx: cgx, gz: cgz, rot: cRot };
        if (sender && sender === this.selfId) return;
        if (siteId === this._getCurrentSiteId()) {
          this._applyRemoteMachinePlace(`${cgx},${cgz}`, mType, cgx, cgz, cRot);
        }
        break;
      }

      case 'machine_remove': {
        const sender = msg.id || msg.by || msg.playerId;
        const siteId = msg.siteId || 'riverbank';
        const { key } = msg;
        if (!key) return;
        const ss = this._ensureSiteState(siteId);
        delete ss.machines[key];
        if (sender && sender === this.selfId) return;
        if (siteId === this._getCurrentSiteId()) {
          this._applyRemoteMachineRemove(key);
        }
        break;
      }

      case 'chat': {
        // #9: Server sends `from`, legacy/client may send `name`
        const sender = msg.id || msg.by || msg.playerId;
        const rp = sender ? this.remotePlayers.get(sender) : null;
        const text = sanitizeText(msg.text || '');
        if (!text) return;
        const name = sanitizeName(msg.from || msg.name || rp?.name || (sender === this.selfId ? this.name : 'Miner'));
        const color = sanitizeColor(msg.color || rp?.color || (sender === this.selfId ? this.color : '#38d6f5'));
        this._pushChat({ id: sender, name, color, text, isEmote: false });
        if (rp) {
          this._showAvatarBubble(rp, text, color, false);
        } else if (sender === this.selfId) {
          // Only re-show if not just triggered locally within 2s
          if (!(text === this._lastQuickSayText && Date.now() - this._lastQuickSayAt < 2500)) {
            this._showSelfSpeech(text, false);
          }
        }
        break;
      }

      case 'emote': {
        // #9: Server sends `from` (and omits `color` on emote)
        const sender = msg.id || msg.by || msg.playerId;
        const rp = sender ? this.remotePlayers.get(sender) : null;
        const emote = String(msg.emote || '').slice(0, 8);
        if (!emote) return;
        const name = sanitizeName(msg.from || msg.name || rp?.name || (sender === this.selfId ? this.name : 'Miner'));
        const color = sanitizeColor(msg.color || rp?.color || (sender === this.selfId ? this.color : '#f5b942'));
        this._pushChat({ id: sender, name, color, text: emote, isEmote: true });
        if (rp) this._showAvatarBubble(rp, emote, color, true);
        if (sender !== this.selfId) this.game.sound?.playClink?.();
        break;
      }

      case 'pong': {
        this._lastPongAt = Date.now();
        const ts = Number.isFinite(Number(msg.t)) ? Number(msg.t) : this._pendingPingTs;
        if (Number.isFinite(ts)) {
          this.pingMs = Math.max(1, Math.min(9999, Math.round(Date.now() - ts)));
          this._renderPingUI();
        }
        break;
      }

      case 'error': {
        // #9: Surface server error frames politely with throttling
        const now = Date.now();
        if (now - this._lastErrorToastAt > 2500) {
          this._lastErrorToastAt = now;
          const m = sanitizeText(msg.message || msg.code || 'Sync error');
          if (m) this.game.ui.toast(`⚠️ Co-op: ${m}`, 'error');
        }
        break;
      }
    }
  }

  _clampMachineCoord(mType, gx, gz, siteId = null) {
    const sid = siteId || this._getCurrentSiteId();
    const b = this.game.getPitBounds
      ? this.game.getPitBounds(getDigSite(sid))
      : { half: 5, edge: 11, eastOffset: 0, intakeZ: -10 };
    const snapX = Math.round(gx / 2) * 2;
    const snapZ = Math.round(gz / 2) * 2;
    const maxCoord = b.half * 2;
    if (mType.startsWith('intake_')) {
      return {
        gx: Math.max(-maxCoord, Math.min(maxCoord, snapX)),
        gz: b.intakeZ,
      };
    }
    return {
      gx: Math.max(-maxCoord, Math.min(maxCoord + 4, snapX)),
      gz: Math.max(-maxCoord, Math.min(maxCoord, snapZ)),
    };
  }

  // ==================== WORLD SYNC HELPERS ====================
  applySiteState(siteId) {
    const ss = this.siteStates[siteId];
    if (!ss) return;
    this._applyingRemote = true;
    try {
      let dirty = false;
      if (ss.depths && typeof ss.depths === 'object') {
        for (const [key, depth] of Object.entries(ss.depths)) {
          const d = Math.max(0, Math.min(12, Math.floor(Number(depth) || 0)));
          const cell = this.game.cells.get(key);
          if (cell && d > cell.depth) {
            this._setCellDepthVisual(cell, key, d, false);
            dirty = true;
          }
        }
      }
      if (ss.machines && typeof ss.machines === 'object') {
        for (const [key, pm] of Object.entries(ss.machines)) {
          if (!pm || typeof pm.mType !== 'string' || !KNOWN_MACHINE_TYPES.has(pm.mType)) continue;
          const { gx, gz } = this._clampMachineCoord(pm.mType, Number(pm.gx) || 0, Number(pm.gz) || 0, siteId);
          const rot = ((Math.round(Number(pm.rot) || 0) % 4) + 4) % 4;
          const mKey = `${gx},${gz}`;
          const existing = this.game.machines.get(mKey);
          // #12: Replace stale machine if type or rotation differs from server truth
          if (existing) {
            if (existing.type !== pm.mType || existing.rot !== rot) {
              this.game._removeMachineAt(mKey, false);
              this.game._spawnMachine(pm.mType, gx, gz, rot, true);
              dirty = true;
            }
          } else {
            this.game._spawnMachine(pm.mType, gx, gz, rot, true);
            dirty = true;
          }
        }
      }
      if (dirty) {
        this.game._recomputeWaterNetwork();
        this.game.ui.syncHUDLight?.(this.game);
      }
    } finally {
      this._applyingRemote = false;
    }
  }

  _setCellDepthVisual(cell, key, depth, fx = true) {
    cell.depth = depth;
    cell.hp = 0;
    const topY = -depth * 0.75;
    cell.mesh.position.y = topY - 3.5;
    cell.mesh.material = this.game._layerMat(depth);
    if (cell.veinMesh) cell.veinMesh.position.y = topY + 0.05;
    const m = this.game.machines.get(key);
    if (m && !m.type.startsWith('intake_')) {
      m.y = topY;
      m.group.position.y = topY;
    }
    // #12: Drop loose items resting over the freshly dug cell so they don't hover in mid-air
    if (Array.isArray(this.game.items)) {
      for (const it of this.game.items) {
        if (Math.abs(it.x - cell.gx) <= 1.05 && Math.abs(it.z - cell.gz) <= 1.05 && !it.onBelt) {
          const floorY = topY + 0.18;
          if (it.y > floorY + 0.1) {
            it.y = floorY;
            it.vy = Math.min(it.vy, -0.5);
            it.mesh.position.y = floorY;
          }
        }
      }
    }
    if (fx) {
      const site = this.game.getCurrentSite();
      this.game._spawnParticles(
        new THREE.Vector3(cell.gx, topY + 0.15, cell.gz),
        site.palette.dirtTint === 0xffffff ? 0x8b5a2b : site.palette.dirtTint,
        7,
        3.0
      );
    }
  }

  _applyRemoteDig(key, depth) {
    const cell = this.game.cells.get(key);
    if (!cell || depth <= cell.depth) return;
    this._applyingRemote = true;
    try {
      this._setCellDepthVisual(cell, key, depth, true);
      // #12: Always recompute water network after remote dig (neighbor elevation checks can break pipes!)
      this.game._recomputeWaterNetwork();
      this.game.ui.syncHUDLight?.(this.game);
    } finally {
      this._applyingRemote = false;
    }
  }

  _applyRemoteMachinePlace(key, mType, gx, gz, rot) {
    this._applyingRemote = true;
    try {
      if (this.game.machines.has(key)) {
        this.game._removeMachineAt(key, false);
      }
      const spawned = this.game._spawnMachine(mType, gx, gz, rot, true);
      if (spawned) {
        this.game._recomputeWaterNetwork();
        this.game.ui.syncHUDLight?.(this.game);
        const y = mType.startsWith('intake_') ? -0.15 : this.game.getTerrainY(gx, gz);
        this.game._spawnParticles(new THREE.Vector3(gx, y + 0.7, gz), 0x38d6f5, 8, 2.6);
      }
    } finally {
      this._applyingRemote = false;
    }
  }

  _applyRemoteMachineRemove(key) {
    this._applyingRemote = true;
    try {
      if (this.game.machines.has(key)) {
        this.game._removeMachineAt(key, false);
        this.game._recomputeWaterNetwork();
        this.game.ui.syncHUDLight?.(this.game);
      }
    } finally {
      this._applyingRemote = false;
    }
  }

  // ==================== REMOTE AVATAR MANAGEMENT ====================
  _upsertRemotePlayer(p, snap = false) {
    const id = p.id;
    const name = sanitizeName(p.name) || 'Miner';
    const color = sanitizeColor(p.color) || AVATAR_COLORS[Math.abs(String(id).charCodeAt(0) || 0) % AVATAR_COLORS.length];
    const siteId = typeof p.siteId === 'string' && p.siteId ? p.siteId : 'riverbank';
    const tool = typeof p.tool === 'string' && p.tool ? p.tool : 'shovel';
    const x = Number.isFinite(p.x) ? p.x : 0;
    const y = Number.isFinite(p.y) ? p.y : 0;
    const z = Number.isFinite(p.z) ? p.z : -6.5;
    const yaw = Number.isFinite(p.yaw) ? p.yaw : Math.PI;

    const existing = this.remotePlayers.get(id);
    if (existing) {
      const appearanceChanged = existing.name !== name || existing.color !== color;
      existing.name = name;
      existing.color = color;
      existing.siteId = siteId;
      existing.tool = tool;
      if (snap) {
        existing.x = existing.targetX = x;
        existing.y = existing.targetY = y;
        existing.z = existing.targetZ = z;
        existing.yaw = existing.targetYaw = yaw;
        existing.avatar.group.position.set(x, y, z);
        existing.avatar.group.rotation.y = yaw + Math.PI;
      }
      if (appearanceChanged) {
        existing.avatar.group.remove(existing.avatar.tag.sprite);
        existing.avatar.tag.tex.dispose();
        existing.avatar.tag.mat.dispose();
        existing.avatar.tag = makeNameTagSprite(name, color);
        existing.avatar.group.add(existing.avatar.tag.sprite);
        existing.avatar.torsoMat.color.set(color);
        existing.avatar.hatMat.color.set(color);
        existing.avatar.hatMat.emissive.set(color);
        existing.avatar.ringMat.color.set(color);
      }
      this._applyToolGlow(existing);
      return existing;
    }

    const avatar = createRemoteAvatarMesh(name, color);
    avatar.group.position.set(x, y, z);
    // #14: Match update() yaw convention immediately on spawn so player never faces backwards
    avatar.group.rotation.y = yaw + Math.PI;
    this._remoteGroup.add(avatar.group);

    const rp = {
      id,
      name,
      color,
      siteId,
      tool,
      x, y, z, yaw,
      targetX: x, targetY: y, targetZ: z, targetYaw: yaw,
      walkPhase: 0,
      swing: 0,
      avatar,
    };
    this._applyToolGlow(rp);
    this.remotePlayers.set(id, rp);
    return rp;
  }

  _removeRemotePlayer(id) {
    const rp = this.remotePlayers.get(id);
    if (!rp) return;
    this._remoteGroup.remove(rp.avatar.group);
    disposeAvatarResources(rp.avatar);
    this.remotePlayers.delete(id);
  }

  _clearRemotePlayers() {
    for (const id of Array.from(this.remotePlayers.keys())) {
      this._removeRemotePlayer(id);
    }
  }

  _applyToolGlow(rp) {
    const c = TOOL_COLORS[rp.tool] || TOOL_COLORS.default;
    rp.avatar.toolHeadMat.color.setHex(c);
    rp.avatar.toolHeadMat.emissive.setHex(c);
  }

  _showAvatarBubble(rp, text, color, isEmote) {
    const av = rp.avatar;
    if (av.bubble) {
      av.group.remove(av.bubble.sprite);
      av.bubble.tex.dispose();
      av.bubble.mat.dispose();
      av.bubble = null;
    }
    const b = makeBubbleSprite(text, color || rp.color, isEmote);
    av.group.add(b.sprite);
    av.bubble = b;
    av.bubbleMax = isEmote ? 3.5 : 5.5;
    av.bubbleTimer = av.bubbleMax;
  }

  // ==================== CHAT / FEED & HUD ====================
  _pushSystem(text) {
    this.chatLog.push({ id: 'sys', name: '', color: '#94a3b8', text, isSystem: true, ts: Date.now() });
    if (this.chatLog.length > 24) this.chatLog.shift();
    this._renderChatLog();
  }

  _pushChat({ id, name, color, text, isEmote }) {
    this.chatLog.push({ id, name, color, text, isEmote, isSystem: false, ts: Date.now() });
    if (this.chatLog.length > 24) this.chatLog.shift();
    this._renderChatLog();

    if (!this.drawerOpen) {
      if (id !== this.selfId) {
        this.unreadCount = Math.min(99, this.unreadCount + 1);
      }
      this._pushFloatBubble({ name, color, text, isEmote });
      this._renderHUD();
    }
  }

  _pushFloatBubble({ name, color, text, isEmote }) {
    if (!this.els?.floatFeed) return;
    const el = document.createElement('div');
    el.className = `mp-float-item${isEmote ? ' emote' : ''}`;
    el.style.borderColor = color || '#38d6f5';
    el.innerHTML = `<span class="mp-float-name" style="color:${escapeHtml(color || '#38d6f5')}">${escapeHtml(name)}</span> ${escapeHtml(text)}`;
    this.els.floatFeed.appendChild(el);
    while (this.els.floatFeed.children.length > 3) {
      this.els.floatFeed.firstChild.remove();
    }
    const t1 = setTimeout(() => {
      this._floatTimers.delete(t1);
      el.classList.add('fade-out');
      const t2 = setTimeout(() => {
        this._floatTimers.delete(t2);
        el.remove();
      }, 350);
      this._floatTimers.add(t2);
    }, isEmote ? 3600 : 5600);
    this._floatTimers.add(t1);
  }

  _renderChatLog() {
    if (!this.els?.chatLog) return;
    const html = this.chatLog
      .map((m) => {
        if (m.isSystem) {
          return `<div class="mp-chat-line sys">${escapeHtml(m.text)}</div>`;
        }
        return `<div class="mp-chat-line"><span class="mp-chat-author" style="color:${escapeHtml(m.color)}">${escapeHtml(m.name)}:</span> <span class="${m.isEmote ? 'mp-chat-emote' : ''}">${escapeHtml(m.text)}</span></div>`;
      })
      .join('');
    this.els.chatLog.innerHTML = html || '<div class="mp-chat-line sys">No messages yet — say hi!</div>';
    this.els.chatLog.scrollTop = this.els.chatLog.scrollHeight;
  }

  _renderPingUI() {
    if (!this.els) return;
    if (this.status === 'online') {
      const label = this.pingMs != null ? `${this.pingMs}ms` : 'Live';
      if (this.els.ping) this.els.ping.textContent = label;
      if (this.els.rttPill) {
        this.els.rttPill.textContent = this.pingMs != null ? `${this.pingMs}ms` : '';
        this.els.rttPill.classList.toggle('hidden', this.pingMs == null);
      }
    } else if (this.status === 'reconnecting') {
      if (this.els.ping) this.els.ping.textContent = 'retrying…';
      if (this.els.rttPill) this.els.rttPill.classList.add('hidden');
    } else if (this.status === 'connecting') {
      if (this.els.ping) this.els.ping.textContent = 'connecting';
      if (this.els.rttPill) this.els.rttPill.classList.add('hidden');
    } else {
      if (this.els.ping) this.els.ping.textContent = 'solo';
      if (this.els.rttPill) this.els.rttPill.classList.add('hidden');
    }
  }

  _renderHUD() {
    if (!this.els) return;
    const total = this.status === 'online' ? Math.max(this.online, this.remotePlayers.size + 1) : 1;
    this.els.dot.className = `mp-dot ${this.status}`;
    this.els.count.textContent = this.status === 'online'
      ? `Live · ${total}`
      : this.status === 'reconnecting'
        ? 'Reconnecting…'
        : this.status === 'connecting'
          ? 'Connecting…'
          : 'Solo';
    this.els.unread.textContent = String(this.unreadCount);
    this.els.unread.classList.toggle('hidden', this.unreadCount <= 0 || this.drawerOpen);
    this._renderPingUI();
    if (this.els.retryBtn) {
      this.els.retryBtn.classList.toggle('hidden', this.status === 'online' || !this.wsUrl);
    }
    if (this.els.sharedBadge) {
      this.els.sharedBadge.classList.toggle('hidden', this.status !== 'online');
    }

    const mySite = getDigSite(this._getCurrentSiteId());
    const rows = [
      `<div class="mp-player-row self">
        <span class="mp-player-dot" style="background:${escapeHtml(this.color)}"></span>
        <div class="mp-player-meta">
          <div class="mp-player-name">${escapeHtml(this.name)} <span class="mp-you-tag">YOU</span></div>
          <div class="mp-player-site">${escapeHtml(mySite.icon)} ${escapeHtml(mySite.name)}</div>
        </div>
      </div>`,
    ];

    for (const rp of this.remotePlayers.values()) {
      const site = getDigSite(rp.siteId || 'riverbank');
      const sameSite = (rp.siteId || 'riverbank') === this._getCurrentSiteId();
      rows.push(
        `<div class="mp-player-row">
          <span class="mp-player-dot" style="background:${escapeHtml(rp.color)}"></span>
          <div class="mp-player-meta">
            <div class="mp-player-name">${escapeHtml(rp.name)}</div>
            <div class="mp-player-site${sameSite ? ' here' : ''}">${escapeHtml(site.icon)} ${escapeHtml(site.name)}</div>
          </div>
          <button type="button" class="mp-tp-btn" data-tp-id="${escapeHtml(rp.id)}" title="Teleport to ${escapeHtml(rp.name)}">TP</button>
        </div>`
      );
    }

    if (this.remotePlayers.size === 0) {
      rows.push(
        `<div class="mp-player-empty">${
          this.status === 'online'
            ? 'You are first in the valley — share the link to dig co-op!'
            : this.status === 'reconnecting'
              ? 'Connection dropped — reconnecting automatically…'
              : 'Offline solo mode — tap ↻ to retry anytime.'
        }</div>`
      );
    }

    this.els.playerList.innerHTML = rows.join('');
    this.els.playerList.querySelectorAll('[data-tp-id]').forEach((btn) => {
      btn.addEventListener('click', () => this.teleportToPlayer(btn.dataset.tpId));
    });
  }

  // ==================== PER-FRAME UPDATE ====================
  update(rawDt) {
    // #14: Clamp dt to prevent interpolation overshoot after tab switches or GC pauses
    const dt = Math.min(0.1, Math.max(0, Number(rawDt) || 0));

    // 1. Throttled ~12Hz move broadcast while running (only after welcome assigns fresh selfId)
    if (this.status === 'online' && !this._awaitingWelcome && this.game.running) {
      this._moveSendAccum += dt;
      if (this._moveSendAccum >= 0.083) {
        const p = this.game.player;
        const siteId = this._getCurrentSiteId();
        const tool = this._getCurrentToolId();
        const prev = this._lastSentMove;
        const moved =
          Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) > 0.025 ||
          Math.abs(wrapAngleDiff(p.yaw, prev.yaw)) > 0.02 ||
          siteId !== prev.siteId ||
          tool !== prev.tool;
        if (moved) {
          this._moveSendAccum = 0;
          this._sendMoveNow();
        }
      }
    }

    // 2. Smoothly interpolate remote miner avatars & always tick down bubbles
    const mySiteId = this._getCurrentSiteId();
    const posLerp = 1 - Math.exp(-12 * dt);
    const yawLerp = 1 - Math.exp(-14 * dt);
    const camPos = this.game.camera?.position;

    for (const rp of this.remotePlayers.values()) {
      const av = rp.avatar;
      // #9: Tick down & dispose bubbles even when player is on a different dig site
      if (av.bubble) {
        av.bubbleTimer -= dt;
        if (av.bubbleTimer <= 0) {
          av.group.remove(av.bubble.sprite);
          av.bubble.tex.dispose();
          av.bubble.mat.dispose();
          av.bubble = null;
        }
      }

      const sameSite = (rp.siteId || 'riverbank') === mySiteId;
      av.group.visible = sameSite;

      const prevX = rp.x;
      const prevZ = rp.z;
      if (!sameSite) {
        // Keep hidden off-site avatars snapped so returning never flies across the map
        rp.x = rp.targetX;
        rp.y = rp.targetY;
        rp.z = rp.targetZ;
        rp.yaw = rp.targetYaw;
        continue;
      }

      rp.x += (rp.targetX - rp.x) * posLerp;
      rp.y += (rp.targetY - rp.y) * posLerp;
      rp.z += (rp.targetZ - rp.z) * posLerp;
      rp.yaw += wrapAngleDiff(rp.targetYaw, rp.yaw) * yawLerp;

      const speed = Math.hypot(rp.x - prevX, rp.z - prevZ) / Math.max(0.008, dt);
      av.group.position.set(rp.x, rp.y, rp.z);
      av.group.rotation.y = rp.yaw + Math.PI;

      if (speed > 0.25) {
        rp.walkPhase += dt * Math.min(14, speed * 2.2);
        av.leftLeg.rotation.x = Math.sin(rp.walkPhase) * 0.55;
        av.rightLeg.rotation.x = -Math.sin(rp.walkPhase) * 0.55;
      } else {
        av.leftLeg.rotation.x *= 1 - Math.min(1, dt * 10);
        av.rightLeg.rotation.x *= 1 - Math.min(1, dt * 10);
      }

      if (rp.swing > 0) {
        rp.swing = Math.max(0, rp.swing - dt * 3.8);
        av.toolPivot.rotation.x = Math.sin(rp.swing * Math.PI) * 1.1;
      } else {
        av.toolPivot.rotation.x = Math.sin(this.game.elapsed * 2.4 + rp.x) * 0.06;
      }

      // #14: Subtle distance scaling keeps distant name tags readable without giant overlap
      if (av.tag && camPos) {
        const dist = camPos.distanceTo(av.group.position);
        const s = Math.max(0.85, Math.min(1.45, dist / 14));
        av.tag.sprite.scale.set(av.tag.baseW * s, av.tag.baseH * s, 1);
      }

      if (av.bubble) {
        const age = av.bubbleMax - av.bubbleTimer;
        const pop = age < 0.22 ? 0.55 + Math.sin((age / 0.22) * (Math.PI * 0.65)) * 0.55 : 1.0;
        av.bubble.sprite.scale.set(av.bubble.baseW * pop, av.bubble.baseH * pop, 1);
        av.bubble.sprite.position.y = (av.bubble.isEmote ? 3.24 : 3.08) + (av.bubble.isEmote ? Math.sin(age * 6) * 0.08 : 0);
        av.bubble.mat.opacity = av.bubbleTimer < 0.65 ? Math.max(0, av.bubbleTimer / 0.65) : 1.0;
      }
    }

    // 3. Tick self 3D speech bubble (visible in 3rd-person Builder View)
    if (this._selfBubble) {
      this._selfBubbleTimer -= dt;
      if (this._selfBubbleTimer <= 0) {
        this._clearSelfBubble();
      } else {
        const age = this._selfBubbleMax - this._selfBubbleTimer;
        const pop = age < 0.2 ? 0.6 + Math.sin((age / 0.2) * (Math.PI * 0.65)) * 0.5 : 1.0;
        this._selfBubble.sprite.scale.set(this._selfBubble.baseW * pop, this._selfBubble.baseH * pop, 1);
        this._selfBubble.mat.opacity = this._selfBubbleTimer < 0.55 ? Math.max(0, this._selfBubbleTimer / 0.55) : 1.0;
      }
    }

    // 4. Animate & expire 3D waypoint beacons
    const nowMs = Date.now();
    for (let i = this.waypoints.length - 1; i >= 0; i--) {
      const wp = this.waypoints[i];
      const rem = wp.expiresAt - nowMs;
      if (rem <= 0) {
        this._disposeWaypoint(wp);
        this.waypoints.splice(i, 1);
        continue;
      }
      wp.group.visible = wp.siteId === mySiteId;
      if (wp.group.visible) {
        const pulse = 0.5 + 0.5 * Math.sin(this.game.elapsed * 5.2);
        const fade = rem < 4000 ? Math.max(0, rem / 4000) : 1.0;
        wp.beamMat.opacity = (0.28 + pulse * 0.24) * fade;
        wp.ring.scale.setScalar(0.95 + pulse * 0.55);
        wp.ringMat.opacity = (0.75 - pulse * 0.3) * fade;
        wp.labelObj.sprite.position.y = 4.0 + Math.sin(this.game.elapsed * 2.8) * 0.2;
        wp.labelObj.mat.opacity = fade;
      }
    }

    // 5. Periodic Frenzy HUD countdown update
    this._frenzyTickAccum += dt;
    if (this._frenzyTickAccum >= 0.25) {
      this._frenzyTickAccum = 0;
      if (this.frenzyUntil > 0) {
        this._renderFrenzyBanner();
        if (!this.isFrenzyActive()) {
          this.frenzyUntil = 0;
          this._renderFrenzyBanner();
        }
      }
    }
  }
}
