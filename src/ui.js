import {
  DIG_SITES,
  getDigSite,
  RESOURCES,
  SHOP_ITEMS,
  CONTRACTS,
  HOTBAR_TOOLS,
  getItemPrice,
  formatMoney,
  formatExactMoney,
  ASCENSION_THRESHOLD,
  ASCENSION_PERKS,
  getAscensionPerkCost,
  MEGA_MONUMENTS,
  WORLD_EVENTS,
} from './data/catalog.js';

const CATEGORY_LABELS = {
  machines: 'Machines',
  water: 'Water',
  tools: 'Tools',
  upgrades: 'Upgrades',
  expansions: 'Claim',
  decor: 'Relics',
};

const RESOURCE_KIND_LABELS = {
  ore: 'Raw Ore',
  gem: 'Raw Gem',
  bar: 'Ingot',
  cutgem: 'Cut Gem',
  dirt: 'Dirt',
};

const SHORT_MACHINE_LABELS = {
  intake_iron: 'Intake',
  intake_brass: 'Brass Pump',
  intake_cloutium: 'Turbine',
  intake_cryo: 'Cryo Pump',
  pipe_straight: 'Pipe',
  pipe_corner: 'L-Pipe',
  pipe_t: 'T-Pipe',
  pipe_booster: 'Booster',
  pipe_booster_t2: 'Turbo Amp',
  sprinkler: 'Sprinkler',
  sprinkler_mega: 'Typhoon',
  drill_t1: 'Drill I',
  drill_t2: 'Drill II',
  drill_t3: 'Drill III',
  drill_t4: 'Mega Drill',
  drill_t5: 'Quantum V',
  drill_t6: 'Orbital VI',
  conveyor: 'Belt',
  conveyor_ramp: 'Ramp Belt',
  conveyor_turbo: 'Turbo Belt',
  conveyor_hyper: 'Hyper Belt',
  auto_washer: 'Washer',
  crucible: 'Crucible',
  auto_smelter: 'Smelter',
  plasma_refinery: 'Plasma Ref',
  gem_polisher: 'Polisher',
  gem_synth: 'Gem Synth',
  ore_sorter: 'Sorter',
  auto_seller: 'Auto-Sell',
  auto_seller_gold: 'Royal Sell',
  auto_contract: 'Terminal',
  void_magnet: 'Void Mag',
  auto_spanner: 'Spanner',
  hopper: 'Hopper',
  lamp_post: 'Lamp',
};

const MAX_TOASTS = 4;
const SUGGEST_MAX_LEN = 280;
const SUGGEST_MIN_LEN = 3;
const VERSION_POLL_MS = 30_000;
const VOTED_STORAGE_KEY = 'hydro_dig_votes_v1';
const READ_NOTIFS_STORAGE_KEY = 'hydro_dig_read_notifs_v1';
const AUTO_UPDATE_STORAGE_KEY = 'hydro_dig_auto_update_v1';
const HOT_RESUME_STORAGE_KEY = 'hydro_hot_resume_v1';

const SUGGEST_STATUS_LABELS = {
  open: 'Open',
  in_progress: 'In Progress',
  done: 'Live!',
};

const RELEASE_NOTES = [
  {
    version: 'v10.2',
    badge: 'LATEST',
    tone: 'live',
    title: 'Auto-Mine (Z) & Notifications Bell Drawer',
    items: [
      'Added Auto-Mine ("Auto-Click") toggle button beside the hotbar, hotkey Z, and mobile ⚡ AUTO button — swings Shovel, Pickaxe & Pan on exact cooldown completion with a cyan pulse!',
      'Added 🔔 Notifications Bell in the top HUD with a red unread badge, slide-out Live Improvements drawer listing releases & shipped player suggestions, plus Mark as Read / Mark All as Read persistence.',
    ],
  },
  {
    version: 'v10.1',
    badge: 'LIVE',
    tone: 'info',
    title: "Bllz's Community Fixes",
    items: [
      'Un-hid Quests / Contract card & MP widget cleanly below ← ARCADE, ECON · F4, and the top HUD bar across desktop, tablet & narrow screens.',
      'Suggestions Box upgrades: Enter submits ideas (Shift+Enter adds a new line), cleaner Send Idea form without category clutter, and Voice-to-Text (🎤 Speak) dictation.',
      'Community Ideas threads now highlight author, time, site badge, and styled Developer Reply cards right underneath each post — plus this Release Notes tab.',
      'Added a dedicated Controls popup accessible via F1, ?, or the new ? HUD button (Esc closes it).',
      'Fixed turning right on laptop trackpads with movementX/Y free-look, clamped swipe deltas, and gentle symmetric edge-turning.',
    ],
  },
  {
    version: 'v10.0.2',
    badge: 'LIVE',
    tone: 'info',
    title: 'Suggestions Box & Live Update Pipeline',
    items: [
      'In-game Suggestions Box with upvoting, status filters (Open / In Progress / Live!), and persistent Community Ideas board.',
      'Non-disruptive live update banner with 1-click Save & Refresh whenever a new build ships.',
    ],
  },
  {
    version: 'v10.0.1',
    badge: 'FIX',
    tone: 'gold',
    title: 'Reset World & Save Integrity Fix',
    items: [
      'Replaced browser confirm popups with reliable 2-click in-game confirmation for Reset Save & Ascend.',
      'Full buffer clear, cloud save wipe, and live reset_world multiplayer sync so fresh starts stay clean.',
    ],
  },
  {
    version: 'v10.0',
    badge: 'MAJOR',
    tone: 'purple',
    title: 'Prestige, Mega-Monuments & World Events',
    items: [
      'Ascend at $250M run earnings for permanent Hydro Shards and an 8-perk Ascension Skill Tree.',
      'Site progression gates, cooperative Mega-Monuments, live Meteor Shower / World Events, and 60 FPS mobile optimizations.',
    ],
  },
];

export class GameUI {
  constructor() {
    this.game = null;
    this.activeTab = 'machines';
    this.searchTerm = '';
    this.sortMode = 'default';
    this.compactHud = false;
    this.stepsDismissed = false;
    try { this.stepsDismissed = localStorage.getItem('hydro_dig_steps_done') === '1'; } catch {}
    this._hotbarSignature = '';
    this._lastSelectedHotbar = -1;
    this._lastShopCash = null;
    this._lastVaultSignature = '';
    this._lastFocusEl = null;
    this._resetConfirmTimer = null;
    this._ascendConfirmTimer = null;
    this._resetArmed = false;
    this._ascendArmed = false;
    // Suggestions Box state
    this._suggestTab = 'send';
    this._suggestCategory = 'upgrade';
    this._suggestFilter = 'all';
    this._suggestItems = [];
    this._suggestLoaded = false;
    this._suggestSubmitting = false;
    this._suggestVotingIds = new Set();
    this._votedIds = new Set();
    this._speechRec = null;
    this._voiceListening = false;
    this._voiceBaseText = '';
    this._hudLayoutObserver = null;
    this._hudRafId = 0;
    // Notifications Bell Drawer state
    this._notifOpen = false;
    this._doneSuggestions = [];
    this._doneLoaded = false;
    this._readNotifIds = new Set();
    try {
      const rawRead = JSON.parse(localStorage.getItem(READ_NOTIFS_STORAGE_KEY) || '[]');
      if (Array.isArray(rawRead)) {
        rawRead.slice(-300).forEach((id) => {
          if (typeof id === 'string' && id) this._readNotifIds.add(id);
        });
      }
    } catch {}
    try {
      const rawVotes = JSON.parse(localStorage.getItem(VOTED_STORAGE_KEY) || '[]');
      if (Array.isArray(rawVotes)) {
        rawVotes.slice(-200).forEach((id) => {
          if (typeof id === 'string' && id) this._votedIds.add(id);
        });
      }
    } catch {}
    // Live Update Banner + Auto-Update Live state
    this._initialVersion = null;
    this._pendingUpdateVersion = null;
    this._dismissedUpdateVersion = null;
    this._versionPollTimer = null;
    this._autoUpdateRetryTimer = null;
    this._updatingNow = false;
    this._onVersionVisibility = null;
    this._autoUpdateLive = true;
    try {
      this._autoUpdateLive = localStorage.getItem(AUTO_UPDATE_STORAGE_KEY) !== '0';
    } catch {}
    this.els = {
      cash: document.getElementById('hud-cash'),
      prestigeBadge: document.getElementById('hud-prestige'),
      btnAscend: document.getElementById('btn-ascend'),
      ascendReadyDot: document.getElementById('ascend-ready-dot'),
      ascendModal: document.getElementById('ascend-modal'),
      ascendShardsBal: document.getElementById('ascend-shards-bal'),
      ascendPrestigeBadge: document.getElementById('ascend-prestige-badge'),
      ascendRunEarned: document.getElementById('ascend-run-earned'),
      ascendPendingShards: document.getElementById('ascend-pending-shards'),
      ascendSquadCount: document.getElementById('ascend-squad-count'),
      ascendBarFill: document.getElementById('ascend-bar-fill'),
      ascendThresholdText: document.getElementById('ascend-threshold-text'),
      btnDoAscend: document.getElementById('btn-do-ascend'),
      ascendPerksGrid: document.getElementById('ascend-perks-grid'),
      worldEventBanner: document.getElementById('world-event-banner'),
      weIcon: document.getElementById('we-icon'),
      weName: document.getElementById('we-name'),
      weTimer: document.getElementById('we-timer'),
      weSub: document.getElementById('we-sub'),
      shopFilterRow: document.querySelector('.shop-filter-row'),
      pressure: document.getElementById('hud-pressure'),
      machines: document.getElementById('hud-machines'),
      networth: document.getElementById('hud-networth'),
      shopModal: document.getElementById('shop-modal'),
      sitesModal: document.getElementById('sites-modal'),
      sitesGrid: document.getElementById('sites-grid'),
      sitesCash: document.getElementById('sites-cash'),
      siteBtnLabel: document.getElementById('site-btn-label'),
      vaultModal: document.getElementById('vault-modal'),
      shopCash: document.getElementById('shop-cash'),
      btnUpgradeAll: document.getElementById('btn-upgrade-all'),
      upgradeAllCount: document.getElementById('upgrade-all-count'),
      shopGrid: document.getElementById('shop-grid'),
      shopCount: document.getElementById('shop-count'),
      shopSearch: document.getElementById('shop-search'),
      shopSort: document.getElementById('shop-sort'),
      shopAffordBadge: document.getElementById('shop-afford-badge'),
      btnCompactHud: document.getElementById('btn-compact-hud'),
      firstSteps: document.getElementById('first-steps'),
      btnDismissSteps: document.getElementById('btn-dismiss-steps'),
      inspName: document.getElementById('insp-name'),
      inspMeta: document.getElementById('insp-meta'),
      optVolume: document.getElementById('opt-volume'),
      optVolumeVal: document.getElementById('opt-volume-val'),
      optMusic: document.getElementById('opt-music'),
      optMusicVal: document.getElementById('opt-music-val'),
      optSens: document.getElementById('opt-sens'),
      optSensVal: document.getElementById('opt-sens-val'),
      optGfx: document.getElementById('opt-gfx'),
      optGfxFps: document.getElementById('opt-gfx-fps'),
      optGfxActive: document.getElementById('opt-gfx-active'),
      menuModal: document.getElementById('menu-modal'),
      btnMinimap: document.getElementById('btn-minimap'),
      btnPing: document.getElementById('btn-ping'),
      btnVehicle: document.getElementById('btn-vehicle'),
      hotbar: document.getElementById('hotbar'),
      prompt: document.getElementById('interact-prompt'),
      crosshair: document.getElementById('crosshair'),
      contractTitle: document.getElementById('contract-title'),
      contractReward: document.getElementById('contract-reward'),
      contractBar: document.querySelector('#contract-card .contract-bar'),
      contractFill: document.getElementById('contract-fill'),
      contractProgress: document.getElementById('contract-progress'),
      panStatus: document.getElementById('pan-status'),
      panText: document.getElementById('pan-text'),
      bucketStatus: document.getElementById('bucket-status'),
      bucketText: document.getElementById('bucket-text'),
      carryStatus: document.getElementById('carry-status'),
      carryText: document.getElementById('carry-text'),
      buildStatus: document.getElementById('build-status'),
      buildText: document.getElementById('build-text'),
      vaultCountStatus: document.getElementById('vault-count-status'),
      vaultCountText: document.getElementById('vault-count-text'),
      vaultItems: document.getElementById('vault-items'),
      vaultStats: document.getElementById('vault-stats'),
      vaultMults: document.getElementById('vault-mults'),
      btnVaultSell: document.getElementById('btn-vault-sell'),
      btnVaultSmelt: document.getElementById('btn-vault-smelt'),
      toasts: document.getElementById('toast-container'),
      btnMagnet: document.getElementById('btn-magnet'),
      btnAudio: document.getElementById('btn-audio'),
      camLabel: document.getElementById('cam-label'),
      camIcon: document.getElementById('cam-icon'),
      startOverlay: document.getElementById('start-overlay'),
      btnContinue: document.getElementById('btn-continue'),
      btnSuggestions: document.getElementById('btn-suggestions'),
      btnNotifications: document.getElementById('btn-notifications'),
      notifBadge: document.getElementById('notif-badge'),
      notifDrawer: document.getElementById('notifications-drawer'),
      notifStatus: document.getElementById('notif-status'),
      notifList: document.getElementById('notif-list'),
      btnNotifMarkAll: document.getElementById('btn-notif-mark-all'),
      btnNotifClose: document.getElementById('btn-notif-close'),
      btnAutomine: document.getElementById('btn-automine'),
      btnControls: document.getElementById('btn-controls'),
      controlsModal: document.getElementById('controls-modal'),
      suggestionsModal: document.getElementById('suggestions-modal'),
      suggestPaneSend: document.getElementById('suggest-pane-send'),
      suggestPaneBoard: document.getElementById('suggest-pane-board'),
      suggestPaneNotes: document.getElementById('suggest-pane-notes'),
      suggestNotesList: document.getElementById('suggest-notes-list'),
      suggestForm: document.getElementById('suggest-form'),
      suggestText: document.getElementById('suggest-text'),
      suggestCounter: document.getElementById('suggest-counter'),
      btnSuggestVoice: document.getElementById('btn-suggest-voice'),
      suggestVoiceLabel: document.getElementById('suggest-voice-label'),
      suggestAuthorPreview: document.getElementById('suggest-author-preview'),
      btnSuggestSubmit: document.getElementById('btn-suggest-submit'),
      suggestStatus: document.getElementById('suggest-status'),
      suggestBoardCount: document.getElementById('suggest-board-count'),
      suggestBoardNotice: document.getElementById('suggest-board-notice'),
      suggestBoardList: document.getElementById('suggest-board-list'),
      btnSuggestRefresh: document.getElementById('btn-suggest-refresh'),
      updateBanner: document.getElementById('update-banner'),
      btnUpdateRefresh: document.getElementById('btn-update-refresh'),
      btnUpdateLater: document.getElementById('btn-update-later'),
      optAutoUpdate: document.getElementById('opt-auto-update'),
      optAutoUpdateVal: document.getElementById('opt-auto-update-val'),
    };
  }

  _escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  _safeHexColor(color) {
    if (typeof color === 'number' && Number.isFinite(color)) {
      const clamped = Math.max(0, Math.min(0xffffff, Math.floor(color)));
      return '#' + clamped.toString(16).padStart(6, '0');
    }
    if (typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color)) {
      return color;
    }
    return '#94a3b8';
  }

  bind(game) {
    this.game = game;

    if (game.hasSave) {
      this.els.btnContinue.classList.remove('hidden');
    }

    document.getElementById('btn-play').addEventListener('click', () => game.startNewGame());
    this.els.btnContinue.addEventListener('click', () => game.continueGame());

    document.getElementById('btn-shop').addEventListener('click', () => this.toggleModal('shop-modal'));
    if (this.els.btnUpgradeAll) {
      this.els.btnUpgradeAll.addEventListener('click', () => game.buyAllAffordableUpgrades?.());
    }
    const btnSites = document.getElementById('btn-sites');
    if (btnSites) btnSites.addEventListener('click', () => this.toggleModal('sites-modal'));
    if (this.els.btnAscend) {
      this.els.btnAscend.addEventListener('click', () => this.toggleModal('ascend-modal'));
    }
    if (this.els.btnDoAscend) {
      this.els.btnDoAscend.addEventListener('click', () => {
        const pending = game.getPendingShards?.() || 0;
        if (pending <= 0) return;
        const nextP = (game.state.prestige || 0) + 1;
        if (!this._ascendArmed) {
          this._ascendArmed = true;
          this.els.btnDoAscend.classList.add('confirm-armed');
          this.els.btnDoAscend.textContent = `⚠ Click Again to Ascend → P${nextP} (+${pending} 🔮)`;
          this.toast(`Click Ascend again within 5s to confirm Prestige P${nextP}!`, 'gold');
          clearTimeout(this._ascendConfirmTimer);
          this._ascendConfirmTimer = setTimeout(() => this._disarmConfirmButtons(), 5000);
          return;
        }
        this._disarmConfirmButtons();
        game.ascendNow();
      });
    }
    document.getElementById('btn-inventory').addEventListener('click', () => this.toggleModal('vault-modal'));
    document.getElementById('btn-sell-all').addEventListener('click', () => game.sellAllCarriedAndVault());
    document.getElementById('btn-camera').addEventListener('click', () => game.toggleCameraMode());
    document.getElementById('btn-time').addEventListener('click', () => game.cycleTimeOfDay());
    document.getElementById('btn-magnet').addEventListener('click', () => game.toggleMagnet());
    document.getElementById('btn-audio').addEventListener('click', () => {
      const muted = game.sound.toggleMute();
      this.els.btnAudio.textContent = muted ? '🔇' : '🔊';
      this.els.btnAudio.setAttribute('aria-pressed', String(muted));
      this.els.btnAudio.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
      this.els.btnAudio.title = muted ? 'Unmute Sound' : 'Mute / Unmute Sound';
      this.toast(muted ? '🔇 Sound Muted' : '🔊 Sound On', muted ? '' : 'aqua');
    });
    document.getElementById('btn-menu').addEventListener('click', () => this.toggleModal('menu-modal'));
    if (this.els.btnControls) {
      this.els.btnControls.addEventListener('click', () => this.toggleModal('controls-modal'));
    }
    if (this.els.btnSuggestions) {
      this.els.btnSuggestions.addEventListener('click', () => this.toggleModal('suggestions-modal'));
    }
    if (this.els.btnAutomine) {
      this.els.btnAutomine.addEventListener('click', () => game.toggleAutoMine?.());
    }
    this._bindSuggestionsUI();
    this._bindNotificationsUI();
    this._bindUpdateBanner();
    this._startVersionPolling();
    this._initHudLayoutObserver();

    // Vault buttons
    this.els.btnVaultSell.addEventListener('click', () => {
      game.sellAllCarriedAndVault();
      this.renderVault();
    });
    this.els.btnVaultSmelt.addEventListener('click', () => {
      game.smeltAllVault();
      this.renderVault();
    });

    // Menu buttons
    document.getElementById('btn-save-now').addEventListener('click', () => {
      game.saveGame();
      this.toast('Game saved!', 'aqua');
    });
    document.getElementById('btn-unstuck').addEventListener('click', () => {
      game.teleportToClaim();
      this.closeAllModals();
    });
    document.getElementById('btn-spawn-starter').addEventListener('click', () => {
      game.restockStarter();
      this.closeAllModals();
    });
    document.getElementById('btn-clear-world-items').addEventListener('click', () => {
      game.vacuumLooseItems();
      this.closeAllModals();
    });
    const btnResetSave = document.getElementById('btn-reset-save');
    if (btnResetSave) {
      btnResetSave.addEventListener('click', () => {
        if (!this._resetArmed) {
          this._resetArmed = true;
          btnResetSave.classList.add('confirm-armed');
          btnResetSave.textContent = '⚠ Click Again to Confirm Reset';
          this.toast('Click Reset Save again within 5s to wipe & restart!', 'error');
          clearTimeout(this._resetConfirmTimer);
          this._resetConfirmTimer = setTimeout(() => this._disarmConfirmButtons(), 5000);
          return;
        }
        this._disarmConfirmButtons();
        btnResetSave.disabled = true;
        btnResetSave.textContent = '⏳ Resetting World...';
        game.resetSave();
      });
    }

    // Modal close buttons / backdrops
    document.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', () => {
        const target = document.getElementById(el.dataset.close);
        if (!target) return;
        target.classList.add('hidden');
        this._updateModalFlag();
      });
    });

    // Shop tabs (clears search so tab selection always takes effect)
    document.querySelectorAll('#shop-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#shop-tabs .tab-btn').forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        this.activeTab = btn.dataset.tab;
        if (this.searchTerm) {
          this.searchTerm = '';
          this.els.shopSearch.value = '';
        }
        this.renderShop();
      });
    });

    this.els.shopSearch.addEventListener('input', (e) => {
      this.searchTerm = e.target.value.trim().toLowerCase();
      this.renderShop();
    });

    if (this.els.shopSort) {
      this.els.shopSort.addEventListener('change', (e) => {
        this.sortMode = e.target.value || 'default';
        this.renderShop();
      });
    }

    if (this.els.btnCompactHud) {
      this.els.btnCompactHud.addEventListener('click', () => this.toggleCompactHUD());
    }

    if (this.els.btnMinimap) {
      this.els.btnMinimap.addEventListener('click', () => {
        const vis = game.minimap?.toggle?.();
        this.toast(vis ? 'Minimap shown (N)' : 'Minimap hidden (N)', 'aqua');
      });
    }

    if (this.els.btnPing) {
      this.els.btnPing.addEventListener('click', () => {
        game.mp?.sendWaypointPing?.();
      });
    }

    if (this.els.btnVehicle) {
      this.els.btnVehicle.addEventListener('click', () => {
        game.toggleVehicle?.();
      });
    }

    if (this.els.optMusic) {
      const initMusic = Math.round((game.sound?.musicVolume ?? 0.38) * 100);
      this.els.optMusic.value = String(initMusic);
      if (this.els.optMusicVal) this.els.optMusicVal.textContent = `${initMusic}%`;
      this.els.optMusic.addEventListener('input', (e) => {
        const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
        if (this.els.optMusicVal) this.els.optMusicVal.textContent = `${pct}%`;
        game.sound?.setMusicVolume?.(pct / 100);
      });
    }

    if (this.els.btnDismissSteps) {
      this.els.btnDismissSteps.addEventListener('click', () => {
        this.stepsDismissed = true;
        try { localStorage.setItem('hydro_dig_steps_done', '1'); } catch {}
        this.els.firstSteps?.classList.add('hidden');
      });
    }

    if (this.els.optVolume) {
      const initVol = Math.round((game.sound?.volume ?? 0.95) * 100);
      this.els.optVolume.value = String(initVol);
      if (this.els.optVolumeVal) this.els.optVolumeVal.textContent = `${initVol}%`;
      this.els.optVolume.addEventListener('input', (e) => {
        const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
        if (this.els.optVolumeVal) this.els.optVolumeVal.textContent = `${pct}%`;
        game.sound?.setVolume?.(pct / 100);
        this.els.btnAudio.textContent = pct === 0 ? '🔇' : '🔊';
      });
    }

    if (this.els.optSens) {
      const initSens = Number(game.mouseSens || 1.0);
      this.els.optSens.value = initSens.toFixed(1);
      if (this.els.optSensVal) this.els.optSensVal.textContent = `${initSens.toFixed(1)}×`;
      this.els.optSens.addEventListener('input', (e) => {
        const s = Math.max(0.4, Math.min(2.2, Number(e.target.value) || 1.0));
        game.mouseSens = s;
        try { localStorage.setItem('hydro_dig_sens_v1', String(s)); } catch {}
        if (this.els.optSensVal) this.els.optSensVal.textContent = `${s.toFixed(1)}×`;
      });
    }

    if (this.els.optGfx) {
      this.els.optGfx.value = game.gfxMode || 'auto';
      this.syncGfxUI(game);
      this.els.optGfx.addEventListener('change', (e) => {
        const mode = String(e.target.value || 'auto');
        game.applyGraphicsQuality?.(mode, { persist: true, silent: false });
        this.syncGfxUI(game);
      });
    }
  }

  _disarmConfirmButtons() {
    this._resetArmed = false;
    this._ascendArmed = false;
    if (this._resetConfirmTimer) {
      clearTimeout(this._resetConfirmTimer);
      this._resetConfirmTimer = null;
    }
    if (this._ascendConfirmTimer) {
      clearTimeout(this._ascendConfirmTimer);
      this._ascendConfirmTimer = null;
    }
    const btnReset = document.getElementById('btn-reset-save');
    if (btnReset && !this.game?._resetting) {
      btnReset.classList.remove('confirm-armed');
      btnReset.disabled = false;
      btnReset.textContent = '🗑 Reset Save & Start Fresh';
    }
    if (this.els.btnDoAscend) {
      this.els.btnDoAscend.classList.remove('confirm-armed');
      const pending = this.game?.getPendingShards?.() || 0;
      this.els.btnDoAscend.textContent = pending > 0 ? `🔮 Ascend (+${pending} Shards)` : '🔮 Ascend Locked ($250M)';
    }
  }

  _setText(el, val) {
    if (!el) return;
    const str = String(val);
    if (el.textContent !== str) el.textContent = str;
  }

  _setAttr(el, name, val) {
    if (!el) return;
    const str = String(val);
    if (el.getAttribute(name) !== str) el.setAttribute(name, str);
  }

  syncGfxUI(game) {
    if (!game) return;
    if (this.els.optGfx && this.els.optGfx.value !== game.gfxMode) {
      this.els.optGfx.value = game.gfxMode;
    }
    const fps = Math.round(game.fps || 0);
    this._setText(this.els.optGfxFps, fps > 0 ? `${fps} FPS` : '-- FPS');
    const tierLabel = game.gfx?.label || game.gfxTier || 'Balanced';
    const modeNote = game.gfxMode === 'auto' ? `Active: ${tierLabel} (Auto)` : `Active: ${tierLabel}`;
    const bloomNote = game._useComposer ? ' • Bloom ON' : ' • Direct GPU';
    this._setText(this.els.optGfxActive, `${modeNote}${bloomNote}`);
  }

  toggleCompactHUD() {
    this.compactHud = !this.compactHud;
    document.body.classList.toggle('compact-hud', this.compactHud);
    if (this.els.btnCompactHud) {
      this.els.btnCompactHud.classList.toggle('active-toggle', this.compactHud);
      this.els.btnCompactHud.setAttribute('aria-pressed', String(this.compactHud));
    }
    this.toast(this.compactHud ? 'Compact HUD enabled (H to expand)' : 'Full HUD restored', 'aqua');
  }

  hideStartOverlay() {
    this.els.startOverlay.classList.add('hidden');
  }

  openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const prevFocus = document.activeElement;
    this.closeAllModals({ restoreFocus: false });
    if (prevFocus && prevFocus !== document.body && !el.contains(prevFocus)) {
      this._lastFocusEl = prevFocus;
    }
    el.classList.remove('hidden');
    if (id === 'shop-modal') this.renderShop();
    if (id === 'sites-modal') this.renderSites();
    if (id === 'ascend-modal') this.syncAscendUI(this.game);
    if (id === 'vault-modal') this.renderVault();
    if (id === 'menu-modal') this.syncGfxUI(this.game);
    if (id === 'suggestions-modal') this._onOpenSuggestionsModal();
    this._updateModalFlag();

    const isTouch = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)')?.matches || window.innerWidth <= 768);
    const focusTarget =
      id === 'shop-modal'
        ? el.querySelector('#shop-tabs .tab-btn.active') || el.querySelector('.close-btn')
        : id === 'suggestions-modal' && this._suggestTab === 'send' && !isTouch
          ? this.els.suggestText || el.querySelector('.close-btn')
          : el.querySelector('.close-btn');
    if (focusTarget && typeof focusTarget.focus === 'function') {
      focusTarget.focus();
    }
  }

  toggleModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.classList.contains('hidden')) {
      this.openModal(id);
    } else {
      el.classList.add('hidden');
      this._updateModalFlag();
    }
  }

  closeAllModals({ restoreFocus = true } = {}) {
    this._disarmConfirmButtons?.();
    this._stopVoiceInput?.();
    document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
    this._updateModalFlag({ restoreFocus });
  }

  _updateModalFlag({ restoreFocus = true } = {}) {
    const anyOpen = Array.from(document.querySelectorAll('.modal')).some(
      (m) => !m.classList.contains('hidden')
    );
    if (this.game) this.game.setModalOpen(anyOpen);
    this.els.crosshair.style.opacity = anyOpen ? '0' : '1';
    if (anyOpen) {
      this.els.prompt.classList.add('hidden');
      this.els.crosshair.classList.remove('active');
    } else if (restoreFocus && this._lastFocusEl) {
      const target = this._lastFocusEl;
      this._lastFocusEl = null;
      if (document.contains(target) && typeof target.focus === 'function') {
        target.focus();
      }
    }
  }

  setPrompt(text) {
    if (!text) {
      this.els.prompt.classList.add('hidden');
      this.els.crosshair.classList.remove('active');
    } else {
      this.els.prompt.textContent = text;
      this.els.prompt.classList.remove('hidden');
      this.els.crosshair.classList.add('active');
    }
  }

  syncCameraLabel(mode) {
    this.els.camLabel.textContent = mode === 'tp' ? 'Builder View' : '1st Person';
    this.els.camIcon.textContent = mode === 'tp' ? '🎥' : '👁';
  }

  toast(msg, tone = '') {
    const text = String(msg ?? '');
    if (!text) return;
    const container = this.els.toasts;
    const last = container.lastElementChild;
    if (last && last.dataset.msg === text && last.dataset.tone === tone) {
      const count = (Number(last.dataset.count) || 1) + 1;
      last.dataset.count = String(count);
      const labelEl = last.querySelector('.toast-text');
      if (labelEl) labelEl.textContent = `${text} (×${count})`;
      const barEl = last.querySelector('.toast-bar');
      if (barEl) {
        barEl.style.animation = 'none';
        void barEl.offsetWidth;
        barEl.style.animation = '';
      }
      clearTimeout(Number(last.dataset.timerId));
      const timerId = window.setTimeout(() => last.remove(), 3000);
      last.dataset.timerId = String(timerId);
      return;
    }

    while (container.children.length >= MAX_TOASTS) {
      const oldest = container.firstElementChild;
      clearTimeout(Number(oldest.dataset.timerId));
      oldest.remove();
    }

    const div = document.createElement('div');
    div.className = `toast ${tone}`.trim();
    div.dataset.msg = text;
    div.dataset.tone = tone;
    div.dataset.count = '1';
    if (tone === 'error') div.setAttribute('role', 'alert');
    const span = document.createElement('span');
    span.className = 'toast-text';
    span.textContent = text;
    const bar = document.createElement('span');
    bar.className = 'toast-bar';
    div.append(span, bar);
    const timerId = window.setTimeout(() => div.remove(), 3000);
    div.dataset.timerId = String(timerId);
    container.appendChild(div);
  }

  syncAll(game) {
    this.syncHUDLight(game);
    this.syncHotbar(game);
  }

  _getVaultSignature(game) {
    const vEntries = Object.entries(game.state.vault)
      .filter(([, q]) => q > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, q]) => `${k}:${q}`)
      .join(',');
    const held = game.heldItem ? game.heldItem.resId : '';
    const s = game.state.stats;
    return [
      vEntries,
      held,
      game.state.totalEarned,
      s.dirtDug || 0,
      s.itemsWashed || 0,
      s.itemsSmelted || 0,
      s.gemsFound || 0,
      s.itemsSold || 0,
      game.machines.size,
      game.maxPressure,
      game.getSellMultiplier().toFixed(2),
      game.getForgeMultiplier().toFixed(2),
      game.getLuckMultiplier().toFixed(2),
      game.getSpeedMultiplier().toFixed(2),
      game.getMaxDigDepth(),
      game.state.upgrades.world_foundry ? 1 : 0,
    ].join('|');
  }

  syncHUDLight(game) {
    const cash = game.state.cash;
    const cashStr = formatMoney(cash);
    this._setText(this.els.cash, cashStr);
    this._setText(this.els.shopCash, formatExactMoney(cash));
    this._setText(this.els.sitesCash, cashStr);
    const pLvl = Math.max(0, Math.floor(Number(game.state.prestige) || 0));
    if (this.els.prestigeBadge) {
      this.els.prestigeBadge.classList.toggle('hidden', pLvl <= 0);
      if (pLvl > 0) this._setText(this.els.prestigeBadge, `P${pLvl}`);
    }
    if (this.els.ascendReadyDot) {
      const ready = (game.getPendingShards?.() || 0) > 0;
      this.els.ascendReadyDot.classList.toggle('hidden', !ready);
      this.els.btnAscend?.classList.toggle('ascend-ready', ready);
    }
    if (this.els.siteBtnLabel) {
      const cs = game.getCurrentSite ? game.getCurrentSite() : null;
      this._setText(this.els.siteBtnLabel, cs ? `${cs.short} · ${cs.mult}×` : 'Sites');
    }
    if (this.els.shopAffordBadge) {
      const cashFloor = Math.floor(cash);
      const upgCount = game.state.stats?.upgradesBought || 0;
      const sitesLen = (game.state.unlockedSites || ['riverbank']).length;
      const badgeKey = `${cashFloor}|${upgCount}|${sitesLen}`;
      if (this._lastAffordKey !== badgeKey) {
        this._lastAffordKey = badgeKey;
        let affordable = 0;
        for (const item of SHOP_ITEMS) {
          if (item.category === 'tools') {
            if ((game.state.ownedTools[item.toolGroup] || 0) < item.toolLevel && cash >= item.price) affordable++;
          } else if (item.placeable) {
            if (cash >= item.price) affordable++;
          } else {
            const curLvl = game.state.upgrades[item.id] || 0;
            const siteLocked = Boolean(item.requiresSite && !(game.state.unlockedSites || ['riverbank']).includes(item.requiresSite));
            const effPrice = game.getEffectiveItemPrice ? game.getEffectiveItemPrice(item, curLvl) : getItemPrice(item, curLvl);
            if (!siteLocked && curLvl < item.maxLevel && cash >= effPrice) affordable++;
          }
        }
        const badgeText = affordable > 9 ? '9+' : String(affordable);
        this._setText(this.els.shopAffordBadge, badgeText);
        this.els.shopAffordBadge.classList.toggle('hidden', affordable <= 0);
      }
    }
    // First-steps onboarding checklist
    if (this.els.firstSteps) {
      const digDone = (game.state.stats?.dirtDug || 0) >= 1;
      const panDone = (game.state.stats?.itemsWashed || 0) >= 1;
      const placeDone = (game.state.stats?.machinesPlaced || 0) >= 1 || game.machines.size >= 4;
      const allDone = digDone && panDone && placeDone;
      if (this.stepsDismissed || allDone) {
        this.els.firstSteps.classList.add('hidden');
      } else {
        this.els.firstSteps.classList.remove('hidden');
        const map = { dig: digDone, pan: panDone, place: placeDone };
        this.els.firstSteps.querySelectorAll('.step-row[data-step]').forEach((row) => {
          const done = Boolean(map[row.dataset.step]);
          row.classList.toggle('done', done);
          const chk = row.querySelector('.step-check');
          this._setText(chk, done ? '✓' : '○');
        });
      }
    }
    this._setText(this.els.pressure, `${game.maxPressure} PSI`);
    this._setText(this.els.machines, String(game.machines.size));
    this._setText(this.els.networth, formatMoney(game.getNetWorth()));

    this.els.btnMagnet.classList.toggle('active-toggle', !!game.magnetEnabled);
    this._setAttr(this.els.btnMagnet, 'aria-pressed', !!game.magnetEnabled);

    // Contract card
    const cIdx = game.state.contractIndex;
    let pct = 100;
    if (cIdx < CONTRACTS.length) {
      const c = CONTRACTS[cIdx];
      const target = Math.max(1, Number(c.target) || 1);
      const cur = Math.max(0, Math.min(target, game.state.stats[c.metric] || 0));
      pct = Math.max(0, Math.min(100, Math.round((cur / target) * 100)));
      this._setText(this.els.contractTitle, c.title);
      this._setText(this.els.contractReward, `+${formatMoney(c.reward)}`);
      const wStr = `${pct}%`;
      if (this.els.contractFill.style.width !== wStr) this.els.contractFill.style.width = wStr;
      this._setText(this.els.contractProgress, `${Math.floor(cur)} / ${c.target} ${c.label}`);
    } else {
      this._setText(this.els.contractTitle, 'All Contracts Complete!');
      this._setText(this.els.contractReward, 'MASTER');
      if (this.els.contractFill.style.width !== '100%') this.els.contractFill.style.width = '100%';
      this._setText(this.els.contractProgress, 'Build your mega-rig!');
    }
    this._setAttr(this.els.contractBar, 'aria-valuenow', pct);

    // Status pills
    const panCap = game._getPanCapacity();
    if (game.panDirt.length > 0) {
      this.els.panStatus.classList.remove('hidden');
      this._setText(this.els.panText, `Pan: ${game.panDirt.length} / ${panCap} Dirt`);
    } else {
      this.els.panStatus.classList.add('hidden');
    }

    const slot = game.hotbarSlots[game.selectedHotbar];
    if (slot?.id === 'bucket') {
      this.els.bucketStatus.classList.remove('hidden');
      const inf = (game.state.ownedTools.bucket || 1) >= 2;
      this._setText(this.els.bucketText, inf ? 'Aqua Flask: ∞ Water' : `Bucket: ${game.bucketWater}%`);
    } else {
      this.els.bucketStatus.classList.add('hidden');
    }

    if (game.heldItem) {
      this.els.carryStatus.classList.remove('hidden');
      const def = RESOURCES[game.heldItem.resId];
      this._setText(this.els.carryText, `Holding: ${def?.name || game.heldItem.resId}`);
    } else {
      this.els.carryStatus.classList.add('hidden');
    }

    if (slot?.kind === 'machine') {
      this.els.buildStatus.classList.remove('hidden');
      this._setText(this.els.buildText, `Placing: ${game._machineName(slot.id)} • R Rotate • X Pick Up`);
    } else {
      this.els.buildStatus.classList.add('hidden');
    }

    let vCount = 0;
    let vVal = 0;
    for (const [resId, qty] of Object.entries(game.state.vault)) {
      if (qty > 0) {
        vCount += qty;
        vVal += game.getItemValue(resId) * qty;
      }
    }
    if (vCount > 0) {
      this.els.vaultCountStatus.classList.remove('hidden');
      this._setText(this.els.vaultCountText, `Vault: ${vCount} item${vCount === 1 ? '' : 's'} (${formatMoney(vVal)})`);
    } else {
      this.els.vaultCountStatus.classList.add('hidden');
    }

    if (this.els.menuModal && !this.els.menuModal.classList.contains('hidden')) {
      this.syncGfxUI(game);
    }
    if (this.els.ascendModal && !this.els.ascendModal.classList.contains('hidden')) {
      this.syncAscendUI(game);
    }
    this.syncWorldEventUI(game);

    // Keep open modals live-synced without DOM thrashing
    if (this.els.sitesModal && !this.els.sitesModal.classList.contains('hidden')) {
      const cashFloor = Math.floor(cash);
      const dugKey = game.state.stats?.dirtDug || 0;
      if (this._lastShopCash !== cashFloor || this._lastSiteDug !== dugKey) {
        this._lastShopCash = cashFloor;
        this._lastSiteDug = dugKey;
        this.renderSites();
      }
    }
    if (this.els.shopModal && !this.els.shopModal.classList.contains('hidden')) {
      const cashFloor = Math.floor(cash);
      if (this._lastShopCash !== cashFloor) {
        this._lastShopCash = cashFloor;
        if (this.activeTab === 'monuments') this.renderShop();
        else this._syncShopAffordability();
      }
    }
    if (this.els.vaultModal && !this.els.vaultModal.classList.contains('hidden')) {
      const sig = this._getVaultSignature(game);
      if (this._lastVaultSignature !== sig) {
        this.renderVault();
      }
    }
  }

  _describeSlot(slot, idx) {
    let icon = '📦';
    let name = slot.id;
    let fullName = slot.id;
    let qty = null;

    if (slot.kind === 'tool') {
      const def = HOTBAR_TOOLS.find((t) => t.id === slot.id);
      icon = def?.icon || '🔧';
      name = def?.name || slot.id;
      fullName = name;
    } else {
      const def = SHOP_ITEMS.find((i) => i.machineType === slot.id);
      icon = def?.icon || '⚙';
      fullName = def?.name || slot.id;
      name = SHORT_MACHINE_LABELS[slot.id] || def?.name?.split(' ')[0] || slot.id;
      qty = slot.qty ?? 0;
    }

    const keyLabel = idx < 9 ? String(idx + 1) : '';
    const titleParts = [fullName];
    if (qty !== null) titleParts.push(`×${qty}`);
    titleParts.push(keyLabel ? `[${keyLabel}]` : '[Scroll]');
    return { icon, name, fullName, qty, keyLabel, title: titleParts.join(' • ') };
  }

  syncHotbar(game) {
    const slots = game.hotbarSlots || [];
    const structureSig = slots.map((s) => `${s.kind}:${s.id}`).join('|');

    if (structureSig === this._hotbarSignature && this.els.hotbar.children.length === slots.length) {
      slots.forEach((slot, idx) => {
        const el = this.els.hotbar.children[idx];
        const info = this._describeSlot(slot, idx);
        const isSelected = idx === game.selectedHotbar;
        el.classList.toggle('selected', isSelected);
        el.setAttribute('aria-pressed', String(isSelected));
        el.title = info.title;
        el.setAttribute('aria-label', info.title);
        const qtyEl = el.querySelector('.slot-qty');
        if (qtyEl && info.qty !== null) {
          qtyEl.textContent = String(info.qty);
        }
      });
    } else {
      this._hotbarSignature = structureSig;
      this.els.hotbar.innerHTML = '';

      slots.forEach((slot, idx) => {
        const info = this._describeSlot(slot, idx);
        const isSelected = idx === game.selectedHotbar;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'slot' + (isSelected ? ' selected' : '');
        btn.style.font = 'inherit';
        btn.style.color = 'inherit';
        btn.title = info.title;
        btn.setAttribute('aria-label', info.title);
        btn.setAttribute('aria-pressed', String(isSelected));

        const qtyHtml = info.qty !== null ? `<span class="slot-qty">${this._escapeHtml(info.qty)}</span>` : '';
        btn.innerHTML = `
          <span class="slot-key">${this._escapeHtml(info.keyLabel)}</span>
          ${qtyHtml}
          <div class="slot-icon" aria-hidden="true">${this._escapeHtml(info.icon)}</div>
          <div class="slot-name">${this._escapeHtml(info.name)}</div>
        `;
        btn.addEventListener('click', () => game.selectHotbar(idx));
        this.els.hotbar.appendChild(btn);
      });
    }

    // Active Item Inspector pill + auto-scroll selected slot into view
    const activeSlot = slots[game.selectedHotbar];
    if (activeSlot && this.els.inspName && this.els.inspMeta) {
      const info = this._describeSlot(activeSlot, game.selectedHotbar);
      this.els.inspName.textContent = `${info.icon} ${info.fullName}`;
      if (activeSlot.kind === 'tool') {
        const lvl = game.state.ownedTools[activeSlot.id] || 1;
        this.els.inspMeta.textContent = activeSlot.id === 'hand'
          ? 'Pick up / Toss items'
          : `Lv ${lvl} • Left-Click to use`;
      } else {
        const shopItem = SHOP_ITEMS.find((i) => i.machineType === activeSlot.id);
        const stats = shopItem?.stats?.[0] ? ` • ${shopItem.stats[0]}` : '';
        this.els.inspMeta.textContent = `Pack: ${info.qty ?? 0}${stats} • R Rotate`;
      }
    }
    if (game.selectedHotbar !== this._lastSelectedHotbar) {
      this._lastSelectedHotbar = game.selectedHotbar;
      const selEl = this.els.hotbar.children[game.selectedHotbar];
      if (selEl && typeof selEl.scrollIntoView === 'function') {
        selEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  }

  _syncUpgradeAllButton() {
    if (!this.els.btnUpgradeAll || !this.game) return;
    const summary = this.game.getAffordableUpgradeAllSummary
      ? this.game.getAffordableUpgradeAllSummary()
      : { count: 0, totalCost: 0 };
    this.els.btnUpgradeAll.disabled = summary.count <= 0;
    this.els.btnUpgradeAll.classList.toggle('ready', summary.count > 0);
    if (this.els.upgradeAllCount) {
      this._setText(this.els.upgradeAllCount, String(summary.count));
    }
    this.els.btnUpgradeAll.title = summary.count > 0
      ? `Buy ${summary.count} affordable upgrade${summary.count === 1 ? '' : 's'}/tool${summary.count === 1 ? '' : 's'} cheapest→expensive for ${formatExactMoney(summary.totalCost)}`
      : 'No affordable upgrades or tools right now';
  }

  _syncShopAffordability() {
    if (!this.game) return;
    const game = this.game;
    this._syncUpgradeAllButton();
    this.els.shopGrid.querySelectorAll('.shop-card[data-item-id]').forEach((card) => {
      const item = SHOP_ITEMS.find((it) => it.id === card.dataset.itemId);
      const btn = card.querySelector('.buy-btn');
      if (!item || !btn) return;
      let maxed = false;
      let btnLabel = '';
      let price = 0;

      if (item.category === 'tools') {
        const curLvl = game.state.ownedTools[item.toolGroup] || 0;
        maxed = curLvl >= item.toolLevel;
        price = item.price;
        btnLabel = maxed ? '✓ Owned' : `Buy ${formatExactMoney(price)}`;
      } else if (item.placeable) {
        price = item.price;
        btnLabel = `Buy ${formatExactMoney(price)}`;
      } else {
        const curLvl = game.state.upgrades[item.id] || 0;
        maxed = curLvl >= item.maxLevel;
        price = game.getEffectiveItemPrice ? game.getEffectiveItemPrice(item, curLvl) : getItemPrice(item, curLvl);
        btnLabel = maxed ? (item.maxLevel === 1 ? '✓ Unlocked' : '★ MAXED') : `Upgrade ${formatExactMoney(price)}`;
      }

      if (maxed) return;
      const siteLocked = Boolean(item.requiresSite && !(game.state.unlockedSites || ['riverbank']).includes(item.requiresSite));
      if (siteLocked) {
        btn.disabled = true;
        btn.textContent = '🔒 Unlock Aether Core Caldera first';
        btn.title = btn.textContent;
        return;
      }
      const canAfford = game.state.cash >= price;
      const deficit = Math.max(0, Math.ceil(price - game.state.cash));
      const buttonText = !canAfford ? `${btnLabel} (Need +${formatExactMoney(deficit)})` : btnLabel;
      btn.disabled = !canAfford;
      btn.textContent = buttonText;
      btn.title = `Exact cost: ${formatExactMoney(price)}`;
      const priceEl = card.querySelector('.shop-exact-price');
      if (priceEl) {
        priceEl.textContent = formatExactMoney(price);
        priceEl.title = `Exact cost: ${formatExactMoney(price)}`;
      }
    });
  }

  renderSites() {
    if (!this.game || !this.els.sitesGrid) return;
    const game = this.game;
    const unlocked = Array.isArray(game.state.unlockedSites) ? game.state.unlockedSites : ['riverbank'];
    const curId = game.state.currentSite || 'riverbank';
    this.els.sitesGrid.innerHTML = '';

    for (const site of DIG_SITES) {
      const gs = game.getSiteGateStatus ? game.getSiteGateStatus(site.id) : {
        unlocked: unlocked.includes(site.id),
        gate: null,
        gateMet: true,
        effectivePrice: site.price,
        canUnlock: game.state.cash >= site.price,
      };
      const isUnlocked = gs.unlocked;
      const isActive = curId === site.id;
      const price = gs.effectivePrice;
      const canAfford = game.state.cash >= price;
      const deficit = Math.max(0, Math.ceil(price - game.state.cash));
      const ores = (site.specialty || [])
        .map((id) => {
          const r = RESOURCES[id];
          return r ? `<span class="stat-chip">${this._escapeHtml(r.icon)} ${this._escapeHtml(r.short)}</span>` : '';
        })
        .join('');

      let gateHtml = '';
      if (!isUnlocked && gs.gate) {
        const prevSite = getDigSite(gs.gate.prevSite);
        const digPct = Math.min(100, Math.round((gs.curDig / Math.max(1, gs.reqDig)) * 100));
        const machPct = Math.min(100, Math.round((gs.curMachines / Math.max(1, gs.reqMachines)) * 100));
        const digDone = gs.curDig >= gs.reqDig;
        const machDone = gs.curMachines >= gs.reqMachines;
        gateHtml = `
          <div class="site-gate-box${gs.gateMet ? ' gate-met' : ''}">
            <div class="gate-title">${gs.gateMet ? '✓' : '🔒'} Mastery Gate: ${this._escapeHtml(prevSite.short)}</div>
            <div class="gate-row">
              <span>${digDone ? '✓' : '⛏'} Dig ${Math.min(gs.curDig, gs.reqDig)} / ${gs.reqDig}</span>
              <div class="gate-bar"><div class="gate-fill${digDone ? ' done' : ''}" style="width:${digPct}%"></div></div>
            </div>
            <div class="gate-row">
              <span>${machDone ? '✓' : '⚙'} Build ${Math.min(gs.curMachines, gs.reqMachines)} / ${gs.reqMachines}</span>
              <div class="gate-bar"><div class="gate-fill${machDone ? ' done' : ''}" style="width:${machPct}%"></div></div>
            </div>
          </div>
        `;
      }

      const card = document.createElement('div');
      card.className = `shop-card site-card${isActive ? ' owned site-active' : isUnlocked ? ' owned' : ''}`;
      const btnText = isActive
        ? '✓ Current Claim'
        : isUnlocked
          ? '🚀 Travel Here'
          : !gs.gateMet
            ? `Complete Mastery Gate • ${formatMoney(price)}`
            : canAfford
              ? `Unlock ${formatMoney(price)}`
              : `Unlock ${formatMoney(price)} (Need +${formatMoney(deficit)})`;
      card.innerHTML = `
        <div>
          <div class="shop-card-top">
            <div class="shop-icon" aria-hidden="true">${this._escapeHtml(site.icon)}</div>
            <span class="tier-badge tier-${isActive ? 4 : isUnlocked ? 3 : 2}">${this._escapeHtml(site.mult)}× Payout</span>
          </div>
          <div class="shop-name" style="margin-top:8px;">${this._escapeHtml(site.name)}</div>
          <div class="shop-desc" style="margin-top:4px;">${this._escapeHtml(site.desc)}</div>
          ${gateHtml}
        </div>
        <div class="shop-stats">
          <span class="stat-chip">${this._escapeHtml(site.gridLabel || '11×11')} Pit</span>
          <span class="stat-chip">Depth ${this._escapeHtml(site.baseMaxDepth)}</span>
          <span class="stat-chip">Hardness ${this._escapeHtml(site.hardness)}</span>
          <span class="stat-chip">Shovel Lv ${this._escapeHtml(site.minShovel)}+</span>
          ${ores}
        </div>
        <div class="shop-card-footer">
          <button type="button" class="buy-btn ${isActive ? 'maxed' : ''}" ${isActive || (!isUnlocked && (!gs.gateMet || !canAfford)) ? 'disabled' : ''}>
            ${this._escapeHtml(btnText)}
          </button>
        </div>
      `;
      const btn = card.querySelector('.buy-btn');
      if (!isActive) {
        btn.addEventListener('click', () => {
          game.unlockOrTravelSite(site.id);
          if (game.state.currentSite === site.id) this.closeAllModals();
        });
      }
      this.els.sitesGrid.appendChild(card);
    }
  }

  renderMonuments() {
    if (!this.game || !this.els.shopGrid) return;
    const game = this.game;
    this.els.shopCount.textContent = `${MEGA_MONUMENTS.length} co-op wonders`;
    this.els.shopGrid.innerHTML = '';

    for (const def of MEGA_MONUMENTS) {
      const entry = game.getMonumentEntry ? game.getMonumentEntry(def.id) : { donated: 0, target: def.target, completed: false };
      const pct = Math.min(100, Math.round((entry.donated / Math.max(1, def.target)) * 100));
      const rem = Math.max(0, def.target - entry.donated);
      const canDonate = !entry.completed && (game.state.cash || 0) >= 1;
      const card = document.createElement('div');
      card.className = `shop-card monument-card${entry.completed ? ' monument-done' : ''}`;
      card.innerHTML = `
        <div>
          <div class="shop-card-top">
            <div class="shop-icon" aria-hidden="true">${this._escapeHtml(def.icon)}</div>
            <span class="tier-badge tier-${entry.completed ? 4 : 3}">${entry.completed ? '✓ BUILT' : `${pct}%`}</span>
          </div>
          <div class="shop-name" style="margin-top:8px;">${this._escapeHtml(def.name)}</div>
          <div class="shop-desc" style="margin-top:4px;">${this._escapeHtml(def.desc)}</div>
          <div class="monument-progress-wrap">
            <div class="monument-progress-head">
              <span>${this._escapeHtml(formatMoney(entry.donated))} / ${this._escapeHtml(formatMoney(def.target))}</span>
              <span style="color:#fde047;">${entry.completed ? 'ACTIVE!' : `Need ${this._escapeHtml(formatMoney(rem))}`}</span>
            </div>
            <div class="monument-bar"><div class="monument-bar-fill" style="width:${pct}%;background:${this._escapeHtml(def.color)}"></div></div>
          </div>
        </div>
        <div class="shop-stats">
          <span class="stat-chip reward-chip">★ ${this._escapeHtml(def.reward)}</span>
          <span class="stat-chip">Squad Co-op</span>
        </div>
        <div class="monument-donate-row">
          ${entry.completed
            ? '<button type="button" class="buy-btn maxed" disabled>🏛 Permanent Aura Active!</button>'
            : `
              <button type="button" class="donate-btn" data-amt="10%" ${canDonate ? '' : 'disabled'}>Donate 10%</button>
              <button type="button" class="donate-btn" data-amt="50%" ${canDonate ? '' : 'disabled'}>Donate 50%</button>
              <button type="button" class="donate-btn primary" data-amt="max" ${canDonate ? '' : 'disabled'}>Donate MAX</button>
            `}
        </div>
      `;
      card.querySelectorAll('.donate-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          game.donateToMonument(def.id, btn.dataset.amt);
        });
      });
      this.els.shopGrid.appendChild(card);
    }
  }

  syncAscendUI(game) {
    if (!game || !this.els.ascendPerksGrid) return;
    const pLvl = Math.max(0, Math.floor(Number(game.state.prestige) || 0));
    const shards = Math.max(0, Math.floor(Number(game.state.hydroShards) || 0));
    const runEarned = Math.max(0, Number(game.state.totalEarned) || 0);
    const pending = game.getPendingShards ? game.getPendingShards() : 0;
    const squadAsc = Math.max(0, Math.floor(Number(game.mp?.teamAscensions) || 0));
    const pct = Math.min(100, Math.round((runEarned / ASCENSION_THRESHOLD) * 100));

    this._setText(this.els.ascendShardsBal, String(shards));
    this._setText(this.els.ascendPrestigeBadge, `P${pLvl}`);
    this._setText(this.els.ascendRunEarned, formatMoney(runEarned));
    this._setText(this.els.ascendPendingShards, `+${pending} 🔮`);
    this._setText(this.els.ascendSquadCount, String(squadAsc));
    if (this.els.ascendBarFill) this.els.ascendBarFill.style.width = `${pct}%`;
    this._setText(
      this.els.ascendThresholdText,
      pending > 0
        ? `Ready! Ascend now for +${pending} Hydro Shards (+25% base sell aura per Prestige!)`
        : `${formatMoney(runEarned)} / ${formatMoney(ASCENSION_THRESHOLD)} run earnings to unlock Ascension`
    );
    if (this.els.btnDoAscend && !this._ascendArmed) {
      this.els.btnDoAscend.disabled = pending <= 0;
      this.els.btnDoAscend.textContent = pending > 0 ? `🔮 Ascend (+${pending} Shards)` : '🔮 Ascend Locked ($250M)';
    }

    this.els.ascendPerksGrid.innerHTML = '';
    for (const perk of ASCENSION_PERKS) {
      const cur = game.getAscensionPerkLevel ? game.getAscensionPerkLevel(perk.id) : 0;
      const maxed = cur >= perk.maxLevel;
      const cost = getAscensionPerkCost(perk, cur);
      const canBuy = !maxed && shards >= cost;
      const card = document.createElement('div');
      card.className = `perk-card${cur > 0 ? ' owned' : ''}`;
      card.innerHTML = `
        <div class="perk-top">
          <span class="perk-icon" aria-hidden="true">${this._escapeHtml(perk.icon)}</span>
          <span class="perk-lvl">Lv ${cur} / ${perk.maxLevel}</span>
        </div>
        <div class="perk-name">${this._escapeHtml(perk.name)}</div>
        <div class="perk-effect">${this._escapeHtml(perk.effect)}</div>
        <div class="perk-desc">${this._escapeHtml(perk.desc)}</div>
        <button type="button" class="buy-btn${maxed ? ' maxed' : ''}" ${canBuy ? '' : 'disabled'}>
          ${maxed ? '★ MAXED' : `Upgrade • ${cost} 🔮`}
        </button>
      `;
      const btn = card.querySelector('.buy-btn');
      if (!maxed) btn.addEventListener('click', () => game.buyAscensionPerk(perk.id));
      this.els.ascendPerksGrid.appendChild(card);
    }
  }

  syncWorldEventUI(game) {
    if (!this.els.worldEventBanner || !game) return;
    const ev = game.activeWorldEvent;
    const remSec = ev ? Math.max(0, Math.ceil((ev.endsAt - Date.now()) / 1000)) : 0;
    const active = !!ev && remSec > 0 && !!WORLD_EVENTS[ev.id];
    this.els.worldEventBanner.classList.toggle('hidden', !active);
    if (!active) return;
    const meta = WORLD_EVENTS[ev.id];
    this._setText(this.els.weIcon, meta.icon);
    this._setText(this.els.weName, meta.name.toUpperCase());
    this._setText(this.els.weTimer, `${remSec}s`);
    this._setText(this.els.weSub, meta.sub);
    this.els.worldEventBanner.style.setProperty('--we-color', meta.color);
  }

  renderShop() {
    if (!this.game) return;
    const game = this.game;
    this._lastShopCash = Math.floor(game.state.cash);

    if (this.els.shopFilterRow) {
      this.els.shopFilterRow.classList.toggle('hidden', this.activeTab === 'monuments' && !this.searchTerm);
    }
    if (this.activeTab === 'monuments' && !this.searchTerm) {
      this.renderMonuments();
      return;
    }

    const list = SHOP_ITEMS.filter((item) => {
      const matchTab = this.searchTerm ? true : item.category === this.activeTab;
      const matchSearch =
        !this.searchTerm ||
        item.name.toLowerCase().includes(this.searchTerm) ||
        item.desc.toLowerCase().includes(this.searchTerm) ||
        item.category.toLowerCase().includes(this.searchTerm) ||
        (CATEGORY_LABELS[item.category] || '').toLowerCase().includes(this.searchTerm);
      return matchTab && matchSearch;
    });

    const getSortMeta = (item) => {
      let maxed = false;
      let price = item.price || 0;
      if (item.category === 'tools') {
        maxed = (game.state.ownedTools[item.toolGroup] || 0) >= item.toolLevel;
      } else if (!item.placeable) {
        const cur = game.state.upgrades[item.id] || 0;
        maxed = cur >= item.maxLevel;
        price = getItemPrice(item, cur);
      }
      return { maxed, affordable: !maxed && game.state.cash >= price, price, tier: item.tier || 0 };
    };
    if (this.sortMode === 'affordable') {
      list.sort((a, b) => {
        const ma = getSortMeta(a), mb = getSortMeta(b);
        if (ma.affordable !== mb.affordable) return ma.affordable ? -1 : 1;
        if (ma.maxed !== mb.maxed) return ma.maxed ? 1 : -1;
        return ma.price - mb.price;
      });
    } else if (this.sortMode === 'price-asc') {
      list.sort((a, b) => getSortMeta(a).price - getSortMeta(b).price);
    } else if (this.sortMode === 'price-desc') {
      list.sort((a, b) => getSortMeta(b).price - getSortMeta(a).price);
    } else if (this.sortMode === 'tier') {
      list.sort((a, b) => getSortMeta(a).tier - getSortMeta(b).tier || getSortMeta(a).price - getSortMeta(b).price);
    }

    this.els.shopCount.textContent = this.searchTerm
      ? `${list.length} match${list.length === 1 ? '' : 'es'} across all tabs`
      : `${list.length} item${list.length === 1 ? '' : 's'}`;
    this._syncUpgradeAllButton();
    this.els.shopGrid.innerHTML = '';

    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'grid-column:1/-1;text-align:center;padding:36px 16px;color:#94a3b8;';
      empty.innerHTML = `
        <div style="font-size:15px;font-weight:600;margin-bottom:10px;">No items match &ldquo;${this._escapeHtml(this.searchTerm)}&rdquo;</div>
        <button type="button" class="hud-btn" id="btn-clear-shop-search">Clear Search</button>
      `;
      empty.querySelector('#btn-clear-shop-search').addEventListener('click', () => {
        this.searchTerm = '';
        this.els.shopSearch.value = '';
        this.renderShop();
        this.els.shopSearch.focus();
      });
      this.els.shopGrid.appendChild(empty);
      return;
    }

    for (const item of list) {
      const card = document.createElement('div');
      let owned = false;
      let maxed = false;
      let btnLabel = '';
      let price = 0;
      let extraMeta = '';

      if (item.category === 'tools') {
        const curLvl = game.state.ownedTools[item.toolGroup] || 0;
        owned = curLvl >= item.toolLevel;
        maxed = owned;
        price = item.price;
        btnLabel = owned ? '✓ Owned' : `Buy ${formatExactMoney(price)}`;
      } else if (item.placeable) {
        const invCount = game.state.machineInventory[item.machineType] || 0;
        price = item.price;
        btnLabel = `Buy ${formatExactMoney(price)}`;
        if (invCount > 0) extraMeta = `<span class="stat-chip">In Pack: ${this._escapeHtml(invCount)}</span>`;
      } else {
        const curLvl = game.state.upgrades[item.id] || 0;
        maxed = curLvl >= item.maxLevel;
        owned = curLvl > 0;
        price = game.getEffectiveItemPrice ? game.getEffectiveItemPrice(item, curLvl) : getItemPrice(item, curLvl);
        btnLabel = maxed ? (item.maxLevel === 1 ? '✓ Unlocked' : '★ MAXED') : `Upgrade ${formatExactMoney(price)}`;
        if (item.maxLevel > 1) {
          extraMeta = `<span class="stat-chip">Lv ${this._escapeHtml(curLvl)} / ${this._escapeHtml(item.maxLevel)}</span>`;
        }
      }

      const siteLocked = Boolean(item.requiresSite && !(game.state.unlockedSites || ['riverbank']).includes(item.requiresSite));
      const canAfford = !siteLocked && game.state.cash >= price;
      const deficit = Math.max(0, Math.ceil(price - game.state.cash));
      const exactPriceStr = formatExactMoney(price);
      const buttonText = siteLocked
        ? '🔒 Unlock Aether Core Caldera first'
        : (!maxed && !canAfford ? `${btnLabel} (Need +${formatExactMoney(deficit)})` : btnLabel);
      const categoryChip = this.searchTerm
        ? `<span class="stat-chip">${this._escapeHtml(CATEGORY_LABELS[item.category] || item.category)}</span>`
        : '';

      card.className = owned ? 'shop-card owned' : 'shop-card';
      card.dataset.itemId = item.id;

      const chips = [
        categoryChip,
        extraMeta,
        ...(item.stats || []).map((s) => `<span class="stat-chip">${this._escapeHtml(s)}</span>`),
        item.effect ? `<span class="stat-chip">${this._escapeHtml(item.effect)}</span>` : '',
      ].filter(Boolean).join('');

      const tierNum = Number(item.tier) || 1;
      card.innerHTML = `
        <div>
          <div class="shop-card-top">
            <div class="shop-icon" aria-hidden="true">${this._escapeHtml(item.icon)}</div>
            <span class="tier-badge tier-${tierNum}">Tier ${tierNum}</span>
          </div>
          <div class="shop-name" style="margin-top:8px;">${this._escapeHtml(item.name)}</div>
          <div class="shop-desc" style="margin-top:4px;">${this._escapeHtml(item.desc)}</div>
        </div>
        <div class="shop-stats">${chips}</div>
        <div class="shop-card-footer">
          ${maxed ? '' : `<div class="shop-exact-price-row"><span>Exact Cost</span><strong class="shop-exact-price" title="Exact cost: ${this._escapeHtml(exactPriceStr)}">${this._escapeHtml(exactPriceStr)}</strong></div>`}
          <button type="button" class="buy-btn ${maxed ? 'maxed' : ''}" ${maxed || siteLocked || !canAfford ? 'disabled' : ''} title="${this._escapeHtml(maxed ? buttonText : `Exact cost: ${exactPriceStr}`)}">
            ${this._escapeHtml(buttonText)}
          </button>
        </div>
      `;

      const btn = card.querySelector('.buy-btn');
      if (!maxed) {
        btn.addEventListener('click', () => game.buyItem(item.id));
      }
      this.els.shopGrid.appendChild(card);
    }
  }

  renderVault() {
    if (!this.game) return;
    const game = this.game;
    this._lastVaultSignature = this._getVaultSignature(game);
    const hasFoundry = !!game.state.upgrades.world_foundry;

    const entries = Object.entries(game.state.vault)
      .filter(([resId, q]) => q > 0 && RESOURCES[resId])
      .map(([resId, qty]) => {
        const def = RESOURCES[resId];
        const unit = game.getItemValue(resId);
        return { resId, qty, def, unit, total: unit * qty };
      })
      .sort((a, b) => b.total - a.total);

    let smeltableCount = 0;
    let sellableTotal = 0;
    let sellableCount = 0;

    for (const entry of entries) {
      if (entry.def.value > 0) {
        sellableTotal += entry.total;
        sellableCount += entry.qty;
      }
      if (entry.def.smeltsTo || (entry.def.polishesTo && hasFoundry)) {
        smeltableCount += entry.qty;
      }
    }

    const heldSellable = game.heldItem && RESOURCES[game.heldItem.resId]?.value > 0
      ? game.getItemValue(game.heldItem.resId)
      : 0;
    const totalSellPayout = sellableTotal + heldSellable;
    const canSell = sellableCount > 0 || heldSellable > 0;

    this.els.btnVaultSell.disabled = !canSell;
    this.els.btnVaultSell.textContent = canSell
      ? `💰 Sell Vault (${formatMoney(totalSellPayout)})`
      : '💰 Sell Vault';

    this.els.btnVaultSmelt.disabled = smeltableCount === 0;
    this.els.btnVaultSmelt.textContent = smeltableCount > 0
      ? `🔥 Smelt All (${smeltableCount})`
      : hasFoundry ? '🔥 Smelt / Polish All' : '🔥 Smelt All Ores';

    this.els.vaultItems.innerHTML = '';

    if (entries.length === 0) {
      this.els.vaultItems.innerHTML = '<div style="color:#94a3b8;font-size:13px;grid-column:1/-1;">Your vault is empty. Dig dirt, pan at the river, or press E near loose nuggets!</div>';
    } else {
      for (const { def, qty, unit, total } of entries) {
        const hex = this._safeHexColor(def.color);
        const kindLabel = RESOURCE_KIND_LABELS[def.kind] || '';
        let hint = kindLabel;
        if (def.smeltsTo && RESOURCES[def.smeltsTo]) {
          hint = `${kindLabel} • Smelts → ${formatMoney(game.getItemValue(def.smeltsTo))}`;
        } else if (def.polishesTo && RESOURCES[def.polishesTo]) {
          hint = hasFoundry
            ? `${kindLabel} • Polishes → ${formatMoney(game.getItemValue(def.polishesTo))}`
            : `${kindLabel} • Needs Polisher/Foundry`;
        }

        const card = document.createElement('div');
        card.className = 'vault-card';
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div class="vault-swatch" style="background:${hex};" aria-hidden="true"></div>
            <b style="font-size:14px;">×${this._escapeHtml(qty)}</b>
          </div>
          <div style="font-weight:700;font-size:13px;margin-top:4px;">${this._escapeHtml(def.name)}</div>
          <div style="font-size:11px;color:#fde047;">${this._escapeHtml(formatMoney(unit))} ea • ${this._escapeHtml(formatMoney(total))}</div>
          <div style="font-size:10px;color:#94a3b8;">${this._escapeHtml(hint)}</div>
        `;
        this.els.vaultItems.appendChild(card);
      }
    }

    const s = game.state.stats;
    const builtMonuments = MEGA_MONUMENTS.filter((m) => game.isMonumentCompleted?.(m.id)).length;
    this.els.vaultStats.innerHTML = `
      <div class="stat-row"><span>Prestige / Shards</span><b>P${this._escapeHtml(game.state.prestige || 0)} • 🔮 ${this._escapeHtml(game.state.hydroShards || 0)}</b></div>
      <div class="stat-row"><span>Vault Value</span><b>${this._escapeHtml(formatMoney(sellableTotal))}</b></div>
      <div class="stat-row"><span>Run Earned</span><b>${this._escapeHtml(formatMoney(game.state.totalEarned))}</b></div>
      <div class="stat-row"><span>Lifetime Peak</span><b>${this._escapeHtml(formatMoney(game.state.lifetimeEarnings || game.state.totalEarned))}</b></div>
      <div class="stat-row"><span>Mega-Monuments Built</span><b>${builtMonuments} / ${MEGA_MONUMENTS.length}</b></div>
      <div class="stat-row"><span>Dirt Excavated</span><b>${this._escapeHtml(s.dirtDug || 0)}</b></div>
      <div class="stat-row"><span>Pans &amp; Clumps Washed</span><b>${this._escapeHtml(s.itemsWashed || 0)}</b></div>
      <div class="stat-row"><span>Ores Smelted</span><b>${this._escapeHtml(s.itemsSmelted || 0)}</b></div>
      <div class="stat-row"><span>Gems Discovered</span><b>${this._escapeHtml(s.gemsFound || 0)}</b></div>
      <div class="stat-row"><span>Items Sold</span><b>${this._escapeHtml(s.itemsSold || 0)}</b></div>
      <div class="stat-row"><span>Machines Placed</span><b>${this._escapeHtml(game.machines.size)}</b></div>
      <div class="stat-row"><span>Max Water Pressure</span><b>${this._escapeHtml(game.maxPressure)} PSI</b></div>
    `;

    this.els.vaultMults.innerHTML = `
      <div class="stat-row"><span>Sell Value Mult</span><b>${this._escapeHtml(game.getSellMultiplier().toFixed(2))}×</b></div>
      <div class="stat-row"><span>Forge &amp; Polish Mult</span><b>${this._escapeHtml(game.getForgeMultiplier().toFixed(2))}×</b></div>
      <div class="stat-row"><span>Gem Luck Mult</span><b>${this._escapeHtml(game.getLuckMultiplier().toFixed(2))}×</b></div>
      <div class="stat-row"><span>Machine Speed Mult</span><b>${this._escapeHtml(game.getSpeedMultiplier().toFixed(2))}×</b></div>
      <div class="stat-row"><span>Max Dig Depth</span><b>${this._escapeHtml(game.getMaxDigDepth())} layers</b></div>
    `;
  }

  // ── Dynamic HUD Safe Offsets (never hide quests behind top pills) ────────
  _initHudLayoutObserver() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const scheduleSync = () => {
      if (this._hudRafId) return;
      this._hudRafId = window.requestAnimationFrame(() => {
        this._hudRafId = 0;
        this._syncHudOffsets();
      });
    };
    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', scheduleSync);
    if (typeof document.fonts?.ready?.then === 'function') {
      document.fonts.ready.then(scheduleSync).catch(() => {});
    }
    if (typeof ResizeObserver !== 'undefined') {
      this._hudLayoutObserver = new ResizeObserver(scheduleSync);
      const hudTop = document.getElementById('hud-top');
      if (hudTop) this._hudLayoutObserver.observe(hudTop);
      const groups = document.querySelectorAll('#hud-top .hud-group');
      groups.forEach((g) => this._hudLayoutObserver.observe(g));
      const econBtn = document.getElementById('econ-toggle-btn');
      if (econBtn) this._hudLayoutObserver.observe(econBtn);
      const arcadeLink = document.querySelector('a[href="/"]');
      if (arcadeLink) this._hudLayoutObserver.observe(arcadeLink);
    }
    // Re-run once injected pills (ECON · F4, account pill) finish mounting
    scheduleSync();
    window.setTimeout(scheduleSync, 180);
    window.setTimeout(scheduleSync, 800);
  }

  _syncHudOffsets() {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const topBandLimit = Math.min(260, vh * 0.42);
    const measureBottom = (el) => {
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return 0;
      if (r.top > topBandLimit) return 0;
      return r.bottom;
    };

    const hudTop = document.getElementById('hud-top');
    const groups = hudTop ? hudTop.querySelectorAll('.hud-group') : [];
    const leftGroup = groups[0] || null;
    const rightGroup = groups[1] || null;
    const econBtn = document.getElementById('econ-toggle-btn');
    const arcadeLink = document.querySelector('a[href="/"]');
    const accPill = document.querySelector('.ba-acc-pill[data-game="hydro-dig"]');

    const topPillsBottom = Math.max(
      measureBottom(arcadeLink),
      measureBottom(econBtn),
      measureBottom(accPill)
    );
    const hudTopStart = topPillsBottom > 0 ? Math.ceil(topPillsBottom + 8) : 44;
    root.style.setProperty('--hud-top-start', `${hudTopStart}px`);

    const stacked = vw <= 820;
    const hudTopBottom = measureBottom(hudTop);
    const leftBottom = Math.max(
      topPillsBottom,
      stacked ? hudTopBottom : measureBottom(leftGroup)
    );
    const rightBottom = Math.max(
      topPillsBottom,
      stacked ? hudTopBottom : measureBottom(rightGroup)
    );

    const safeLeftBelow = Math.max(82, Math.ceil((leftBottom || 110) + 10));
    const safeRightBelow = Math.max(82, Math.ceil((rightBottom || 110) + 10));
    root.style.setProperty('--hud-left-below', `${safeLeftBelow}px`);
    root.style.setProperty('--hud-right-below', `${safeRightBelow}px`);

    this.game?.mp?._syncWidgetPosition?.();
  }

  // ── Suggestions Box, Community Ideas & Release Notes ─────────────────────
  _bindSuggestionsUI() {
    if (!this.els.suggestionsModal) return;

    document.querySelectorAll('#suggest-tabs .tab-btn[data-suggest-tab]').forEach((btn) => {
      btn.addEventListener('click', () => this._switchSuggestTab(btn.dataset.suggestTab));
    });

    document.querySelectorAll('#suggest-status-filters .suggest-filter-pill[data-filter]').forEach((pill) => {
      pill.addEventListener('click', () => {
        this._suggestFilter = pill.dataset.filter || 'all';
        document.querySelectorAll('#suggest-status-filters .suggest-filter-pill').forEach((p) => {
          const active = p === pill;
          p.classList.toggle('active', active);
          p.setAttribute('aria-selected', String(active));
        });
        this.loadSuggestions({ showLoading: true });
      });
    });

    if (this.els.suggestText) {
      this.els.suggestText.addEventListener('input', () => this._syncSuggestCounter());
      this.els.suggestText.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          this._submitSuggestion();
        }
      });
      this._syncSuggestCounter();
    }

    if (this.els.btnSuggestVoice) {
      this.els.btnSuggestVoice.addEventListener('click', () => this._toggleVoiceInput());
    }

    if (this.els.suggestForm) {
      this.els.suggestForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this._submitSuggestion();
      });
    }

    if (this.els.btnSuggestRefresh) {
      this.els.btnSuggestRefresh.addEventListener('click', () => {
        this.loadSuggestions({ showLoading: true });
      });
    }

    this.renderReleaseNotes();
  }

  _getSpeechRecognitionCtor() {
    if (typeof window === 'undefined') return null;
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  _setVoiceButtonState(listening) {
    this._voiceListening = !!listening;
    if (this.els.btnSuggestVoice) {
      this.els.btnSuggestVoice.classList.toggle('listening', this._voiceListening);
      this.els.btnSuggestVoice.setAttribute('aria-pressed', String(this._voiceListening));
    }
    if (this.els.suggestVoiceLabel) {
      this.els.suggestVoiceLabel.textContent = this._voiceListening ? 'Stop' : '🎤 Speak';
    }
  }

  _stopVoiceInput() {
    const rec = this._speechRec;
    this._speechRec = null;
    if (rec) {
      try { rec.onresult = null; rec.onerror = null; rec.onend = null; rec.stop(); } catch (_) {}
    }
    this._setVoiceButtonState(false);
  }

  _toggleVoiceInput() {
    if (this._voiceListening) {
      this._stopVoiceInput();
      this._setSuggestNotice(this.els.suggestStatus, '', 'info');
      return;
    }
    const SpeechRec = this._getSpeechRecognitionCtor();
    if (!SpeechRec) {
      const msg = 'Voice-to-text is not supported in this browser — try Chrome, Edge, or Safari!';
      this.toast(`🎤 ${msg}`, 'warn');
      this._setSuggestNotice(this.els.suggestStatus, msg, 'warn');
      return;
    }
    if (!this.els.suggestText) return;

    try {
      const rec = new SpeechRec();
      rec.lang = (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
      rec.interimResults = true;
      rec.continuous = true;
      rec.maxAlternatives = 1;

      const existing = this.els.suggestText.value.trim();
      this._voiceBaseText = existing ? `${existing} ` : '';
      let finalChunk = '';

      rec.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const t = res?.[0]?.transcript || '';
          if (res.isFinal) finalChunk += t;
          else interim += t;
        }
        const combined = `${this._voiceBaseText}${finalChunk}${interim}`.replace(/\s+/g, ' ').slice(0, SUGGEST_MAX_LEN);
        if (this.els.suggestText) {
          this.els.suggestText.value = combined;
          this._syncSuggestCounter();
        }
        if (interim.trim()) {
          this._setSuggestNotice(this.els.suggestStatus, `🎤 Listening: "${interim.trim()}"`, 'info');
        }
      };

      rec.onerror = (event) => {
        const err = event?.error || 'unknown';
        if (err === 'aborted') return;
        const friendly = err === 'not-allowed' || err === 'service-not-allowed'
          ? 'Microphone access blocked — allow mic permission to use voice-to-text.'
          : err === 'no-speech'
            ? 'No speech heard — tap 🎤 Speak to try again.'
            : 'Voice input stopped unexpectedly — you can keep typing!';
        this._setSuggestNotice(this.els.suggestStatus, friendly, 'warn');
        this.toast(friendly, 'warn');
        this._stopVoiceInput();
      };

      rec.onend = () => {
        if (this._speechRec === rec) {
          this._speechRec = null;
          this._setVoiceButtonState(false);
          if (this.els.suggestStatus?.textContent?.startsWith('🎤 Listening')) {
            this._setSuggestNotice(this.els.suggestStatus, '', 'info');
          }
        }
      };

      this._speechRec = rec;
      this._setVoiceButtonState(true);
      this._setSuggestNotice(this.els.suggestStatus, '🎤 Listening… speak your idea clearly (tap Stop when done).', 'info');
      rec.start();
    } catch (_) {
      this._stopVoiceInput();
      const msg = 'Could not start microphone dictation right now — please type your idea.';
      this.toast(msg, 'warn');
      this._setSuggestNotice(this.els.suggestStatus, msg, 'warn');
    }
  }

  _onOpenSuggestionsModal() {
    this._syncSuggestAuthorPreview();
    this._syncSuggestCounter();
    this.renderReleaseNotes();
    if (!this._suggestLoaded) {
      this.loadSuggestions({ showLoading: false });
    } else if (this._suggestTab === 'board') {
      this.loadSuggestions({ showLoading: false });
    }
  }

  _switchSuggestTab(tab) {
    if (tab !== 'send') this._stopVoiceInput();
    this._suggestTab = tab === 'board' ? 'board' : tab === 'notes' ? 'notes' : 'send';
    document.querySelectorAll('#suggest-tabs .tab-btn[data-suggest-tab]').forEach((btn) => {
      const active = btn.dataset.suggestTab === this._suggestTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (this.els.suggestPaneSend) this.els.suggestPaneSend.classList.toggle('hidden', this._suggestTab !== 'send');
    if (this.els.suggestPaneBoard) this.els.suggestPaneBoard.classList.toggle('hidden', this._suggestTab !== 'board');
    if (this.els.suggestPaneNotes) this.els.suggestPaneNotes.classList.toggle('hidden', this._suggestTab !== 'notes');
    if (this._suggestTab === 'board') {
      this.loadSuggestions({ showLoading: !this._suggestLoaded });
    } else if (this._suggestTab === 'notes') {
      this.renderReleaseNotes();
    }
  }

  renderReleaseNotes() {
    if (!this.els.suggestNotesList) return;
    const html = RELEASE_NOTES.map((rn) => `
      <article class="release-note-card tone-${this._escapeHtml(rn.tone)}">
        <div class="rn-head">
          <span class="rn-version">${this._escapeHtml(rn.version)}</span>
          <span class="rn-badge ${this._escapeHtml(rn.tone)}">${this._escapeHtml(rn.badge)}</span>
          <h4 class="rn-title">${this._escapeHtml(rn.title)}</h4>
        </div>
        <ul class="rn-list">
          ${rn.items.map((item) => `<li>${this._escapeHtml(item)}</li>`).join('')}
        </ul>
      </article>
    `).join('');
    this.els.suggestNotesList.innerHTML = html;
  }

  _syncSuggestCounter() {
    if (!this.els.suggestText || !this.els.suggestCounter) return;
    const len = this.els.suggestText.value.length;
    this.els.suggestCounter.textContent = `${len} / ${SUGGEST_MAX_LEN}`;
    this.els.suggestCounter.classList.toggle('warn', len > SUGGEST_MAX_LEN - 20);
  }

  _getSuggestIdentity() {
    const game = this.game;
    const author = String(game?.mp?.name || 'Miner').trim().slice(0, 32) || 'Miner';
    const color = this._safeHexColor(game?.mp?.color || '#38d6f5');
    const site = game?.getCurrentSite?.();
    const siteId = String(site?.id || game?.state?.currentSite || 'riverbank').slice(0, 32);
    const siteLabel = site?.short || site?.name || siteId;
    return { author, color, siteId, siteLabel };
  }

  _syncSuggestAuthorPreview() {
    if (!this.els.suggestAuthorPreview) return;
    const { author, color, siteLabel } = this._getSuggestIdentity();
    this.els.suggestAuthorPreview.innerHTML =
      `<span class="suggest-author-dot" style="background:${this._safeHexColor(color)}" aria-hidden="true"></span>` +
      `Posting as <strong>${this._escapeHtml(author)}</strong> • ${this._escapeHtml(siteLabel)}`;
  }

  _setSuggestNotice(el, message, tone = 'info') {
    if (!el) return;
    if (!message) {
      el.classList.add('hidden');
      el.textContent = '';
      el.className = 'suggest-status hidden';
      return;
    }
    el.className = `suggest-status ${tone}`;
    el.textContent = String(message);
  }

  async _submitSuggestion() {
    if (this._suggestSubmitting || !this.els.suggestText) return;
    const text = this.els.suggestText.value.trim();
    if (text.length < SUGGEST_MIN_LEN) {
      this._setSuggestNotice(this.els.suggestStatus, `Write at least ${SUGGEST_MIN_LEN} characters so we know what you mean!`, 'warn');
      this.els.suggestText.focus();
      return;
    }
    if (text.length > SUGGEST_MAX_LEN) {
      this._setSuggestNotice(this.els.suggestStatus, `Keep ideas under ${SUGGEST_MAX_LEN} characters.`, 'warn');
      return;
    }

    this._stopVoiceInput();
    const { author, color, siteId } = this._getSuggestIdentity();
    const category = 'upgrade';
    this._suggestSubmitting = true;
    if (this.els.btnSuggestSubmit) {
      this.els.btnSuggestSubmit.disabled = true;
      this.els.btnSuggestSubmit.textContent = '⏳ Sending...';
    }
    this._setSuggestNotice(this.els.suggestStatus, '', 'info');

    try {
      const res = await fetch('/api/hydro/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, category, author, color, siteId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        const errMsg = res.status === 429
          ? 'Whoa, slow down! Too many ideas sent this minute — try again shortly.'
          : (data?.message || data?.error || `Could not send idea (HTTP ${res.status}).`);
        this._setSuggestNotice(this.els.suggestStatus, errMsg, 'error');
        return;
      }

      this.els.suggestText.value = '';
      this._syncSuggestCounter();
      if (data.suggestion && typeof data.suggestion === 'object') {
        this._suggestItems = [data.suggestion, ...this._suggestItems.filter((it) => it.id !== data.suggestion.id)];
        this._suggestLoaded = true;
        this._updateSuggestCountBadge();
      }
      this._setSuggestNotice(this.els.suggestStatus, '💡 Idea sent! Thanks for helping shape Hydro Dig.', 'success');
      this.toast('💡 Idea added to the Suggestions Board!', 'aqua');
      this._switchSuggestTab('board');
      this.renderSuggestions();
    } catch (_) {
      this._setSuggestNotice(
        this.els.suggestStatus,
        'Offline — could not reach the suggestions server right now. Try again once connected!',
        'warn'
      );
    } finally {
      this._suggestSubmitting = false;
      if (this.els.btnSuggestSubmit) {
        this.els.btnSuggestSubmit.disabled = false;
        this.els.btnSuggestSubmit.textContent = '🚀 Submit Idea';
      }
    }
  }

  _updateSuggestCountBadge() {
    if (!this.els.suggestBoardCount) return;
    const count = Array.isArray(this._suggestItems) ? this._suggestItems.length : 0;
    this._setText(this.els.suggestBoardCount, String(count));
  }

  async loadSuggestions({ showLoading = false } = {}) {
    if (!this.els.suggestBoardList) return;
    if (showLoading) {
      this._setSuggestNotice(this.els.suggestBoardNotice, 'Loading community ideas...', 'info');
    }
    const statusParam = encodeURIComponent(this._suggestFilter || 'all');
    try {
      const res = await fetch(`/api/hydro/suggestions?status=${statusParam}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !Array.isArray(data.suggestions)) {
        this._setSuggestNotice(
          this.els.suggestBoardNotice,
          data?.message || data?.error || 'Could not load the community board right now.',
          'warn'
        );
        if (!this._suggestLoaded) this.renderSuggestions();
        return;
      }
      this._suggestItems = data.suggestions;
      this._suggestLoaded = true;
      this._setSuggestNotice(this.els.suggestBoardNotice, '', 'info');
      this._updateSuggestCountBadge();
      this.renderSuggestions();
    } catch (_) {
      this._setSuggestNotice(
        this.els.suggestBoardNotice,
        'Offline — Community Board is unavailable while disconnected. You can keep digging!',
        'warn'
      );
      if (!this._suggestLoaded) this.renderSuggestions();
    }
  }

  _formatRelativeTime(ts) {
    const ms = Number(ts);
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 60) return 'just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 30) return `${diffDay}d ago`;
    return new Date(ms).toLocaleDateString();
  }

  renderSuggestions() {
    if (!this.els.suggestBoardList) return;
    const list = this.els.suggestBoardList;
    list.innerHTML = '';

    const items = Array.isArray(this._suggestItems) ? this._suggestItems : [];
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'suggest-empty';
      empty.textContent = this._suggestFilter === 'all'
        ? 'No ideas yet — be the first to drop one in Send Idea!'
        : `No ${SUGGEST_STATUS_LABELS[this._suggestFilter] || ''} ideas right now.`;
      list.appendChild(empty);
      return;
    }

    for (const s of items) {
      const id = String(s.id || '');
      const statusKey = SUGGEST_STATUS_LABELS[s.status] ? s.status : 'open';
      const statusLabel = SUGGEST_STATUS_LABELS[statusKey];
      const author = s.author || 'Miner';
      const color = this._safeHexColor(s.color || '#38d6f5');
      const siteDef = s.siteId ? getDigSite(s.siteId) : null;
      const siteLabel = siteDef?.short || s.siteId || '';
      const relTime = this._formatRelativeTime(s.createdAt);
      const votes = Math.max(0, Math.floor(Number(s.votes) || 0));
      const voted = this._votedIds.has(id);
      const voting = this._suggestVotingIds.has(id);

      const card = document.createElement('article');
      card.className = `suggest-card status-${this._escapeHtml(statusKey)}`;
      card.dataset.suggestId = id;

      const noteHtml = s.note
        ? `<div class="suggest-dev-reply" role="note" aria-label="Developer reply">
             <div class="dev-reply-head">
               <span class="dev-reply-badge">🛠 Developer Reply</span>
             </div>
             <div class="dev-reply-text">${this._escapeHtml(s.note)}</div>
           </div>`
        : '';

      card.innerHTML = `
        <button type="button" class="suggest-vote-btn ${voted ? 'voted' : ''}" ${voting || !id ? 'disabled' : ''} aria-label="Upvote idea (${this._escapeHtml(votes)} votes)" title="Upvote this idea">
          <span class="vote-arrow" aria-hidden="true">▲</span>
          <span class="vote-count">${this._escapeHtml(votes)}</span>
        </button>
        <div class="suggest-card-body">
          <div class="suggest-card-head">
            <span class="suggest-author-chip">
              <span class="suggest-author-dot" style="background:${color}" aria-hidden="true"></span>
              <span class="suggest-author-name">${this._escapeHtml(author)}</span>
            </span>
            <span class="suggest-status-pill ${this._escapeHtml(statusKey)}">${this._escapeHtml(statusLabel)}</span>
            ${siteLabel ? `<span class="suggest-site-badge">${this._escapeHtml(siteLabel)}</span>` : ''}
            ${relTime ? `<span class="suggest-time">${this._escapeHtml(relTime)}</span>` : ''}
          </div>
          <p class="suggest-text">${this._escapeHtml(s.text || '')}</p>
          ${noteHtml}
        </div>
      `;

      const voteBtn = card.querySelector('.suggest-vote-btn');
      if (voteBtn && id) {
        voteBtn.addEventListener('click', () => this._upvoteSuggestion(id, voteBtn));
      }
      list.appendChild(card);
    }
  }

  async _upvoteSuggestion(id, btnEl) {
    if (!id || this._suggestVotingIds.has(id)) return;
    this._suggestVotingIds.add(id);
    if (btnEl) btnEl.disabled = true;

    try {
      const res = await fetch(`/api/hydro/suggestions/${encodeURIComponent(id)}/vote`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        const msg = res.status === 429
          ? 'Vote limit reached — wait a moment before upvoting again!'
          : (data?.message || data?.error || 'Could not record vote.');
        this.toast(msg, 'warn');
        return;
      }
      const nextVotes = Math.max(0, Math.floor(Number(data.votes) || 0));
      const item = this._suggestItems.find((it) => String(it.id) === String(id));
      if (item) item.votes = nextVotes;
      this._votedIds.add(String(id));
      try {
        localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(Array.from(this._votedIds).slice(-200)));
      } catch {}
      if (btnEl) {
        btnEl.classList.add('voted');
        const cntEl = btnEl.querySelector('.vote-count');
        if (cntEl) cntEl.textContent = String(nextVotes);
        btnEl.setAttribute('aria-label', `Upvote idea (${nextVotes} votes)`);
      }
    } catch (_) {
      this.toast('Offline — could not send upvote right now.', 'warn');
    } finally {
      this._suggestVotingIds.delete(id);
      if (btnEl) btnEl.disabled = false;
    }
  }

  // ── Notifications Bell Drawer (Releases + Live Done Suggestions) ─────────
  _bindNotificationsUI() {
    if (this.els.btnNotifications) {
      this.els.btnNotifications.addEventListener('click', () => {
        this.setNotificationsOpen(!this._notifOpen);
      });
    }
    if (this.els.btnNotifClose) {
      this.els.btnNotifClose.addEventListener('click', () => this.setNotificationsOpen(false));
    }
    if (this.els.btnNotifMarkAll) {
      this.els.btnNotifMarkAll.addEventListener('click', () => this.markAllNotificationsRead());
    }
    this.renderNotifications();
    this._loadDoneSuggestionsForNotifications({ silent: true });
  }

  setNotificationsOpen(open) {
    if (!this.els.notifDrawer) return;
    const next = Boolean(open);
    this._notifOpen = next;
    this.els.notifDrawer.classList.toggle('hidden', !next);
    if (this.els.btnNotifications) {
      this.els.btnNotifications.setAttribute('aria-expanded', String(next));
      this.els.btnNotifications.classList.toggle('active-toggle', next);
    }
    if (next) {
      this.renderNotifications();
      this._loadDoneSuggestionsForNotifications({ silent: this._doneLoaded });
    }
  }

  _persistReadNotifs() {
    try {
      localStorage.setItem(READ_NOTIFS_STORAGE_KEY, JSON.stringify(Array.from(this._readNotifIds).slice(-300)));
    } catch {}
  }

  _buildNotificationItems() {
    const items = [];
    for (const rn of RELEASE_NOTES) {
      items.push({
        id: `rel:${rn.version}`,
        kind: 'release',
        badge: rn.badge || 'RELEASE',
        tone: rn.tone || 'info',
        title: `${rn.version} — ${rn.title}`,
        summary: rn.items.join(' • '),
        items: rn.items,
        note: '',
        author: '',
        time: '',
      });
    }
    for (const s of this._doneSuggestions) {
      const sid = String(s?.id || '');
      if (!sid) continue;
      items.push({
        id: `sug:${sid}`,
        kind: 'suggestion',
        badge: 'LIVE!',
        tone: 'live',
        title: `${s.author || 'Miner'}'s Idea Shipped`,
        summary: String(s.text || ''),
        items: [],
        note: String(s.note || ''),
        author: String(s.author || 'Miner'),
        time: this._formatRelativeTime(s.updatedAt || s.createdAt),
      });
    }
    return items;
  }

  _syncNotifBadge() {
    const items = this._buildNotificationItems();
    const unread = items.reduce((cnt, it) => cnt + (this._readNotifIds.has(it.id) ? 0 : 1), 0);
    if (this.els.notifBadge) {
      if (unread > 0) {
        this.els.notifBadge.textContent = unread > 99 ? '99+' : String(unread);
        this.els.notifBadge.classList.remove('hidden');
      } else {
        this.els.notifBadge.classList.add('hidden');
      }
    }
    if (this.els.btnNotifications) {
      this.els.btnNotifications.setAttribute(
        'aria-label',
        unread > 0 ? `Open Notifications (${unread} unread)` : 'Open Notifications'
      );
    }
    if (this.els.btnNotifMarkAll) {
      this.els.btnNotifMarkAll.disabled = unread === 0;
    }
  }

  markNotificationRead(id) {
    if (!id) return;
    this._readNotifIds.add(String(id));
    this._persistReadNotifs();
    this.renderNotifications();
  }

  markAllNotificationsRead() {
    const items = this._buildNotificationItems();
    for (const it of items) this._readNotifIds.add(it.id);
    this._persistReadNotifs();
    this.renderNotifications();
    this.toast('✓ All notifications marked as read', 'aqua');
  }

  async _loadDoneSuggestionsForNotifications({ silent = false } = {}) {
    if (typeof fetch !== 'function') return;
    if (!silent && this.els.notifStatus) {
      this.els.notifStatus.className = 'notif-status info';
      this.els.notifStatus.textContent = 'Checking live shipped ideas...';
    }
    try {
      const res = await fetch('/api/hydro/suggestions?status=done', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok && Array.isArray(data.suggestions)) {
        this._doneSuggestions = data.suggestions;
        this._doneLoaded = true;
        if (this.els.notifStatus) {
          this.els.notifStatus.className = 'notif-status hidden';
          this.els.notifStatus.textContent = '';
        }
        this.renderNotifications();
      } else if (!silent && this.els.notifStatus) {
        this.els.notifStatus.className = 'notif-status warn';
        this.els.notifStatus.textContent = 'Could not load shipped ideas right now.';
      }
    } catch (_) {
      if (!silent && this.els.notifStatus) {
        this.els.notifStatus.className = 'notif-status warn';
        this.els.notifStatus.textContent = 'Offline — showing saved release improvements.';
      }
    }
  }

  renderNotifications() {
    this._syncNotifBadge();
    if (!this.els.notifList) return;
    const list = this.els.notifList;
    list.innerHTML = '';

    const items = this._buildNotificationItems();
    for (const it of items) {
      const isRead = this._readNotifIds.has(it.id);
      const card = document.createElement('article');
      card.className = `notif-card tone-${this._escapeHtml(it.tone)} ${isRead ? 'is-read' : 'is-unread'}`;
      card.dataset.notifId = it.id;

      const bulletsHtml = it.items.length
        ? `<ul class="notif-bullets">${it.items.map((x) => `<li>${this._escapeHtml(x)}</li>`).join('')}</ul>`
        : `<p class="notif-text">${this._escapeHtml(it.summary)}</p>`;

      const replyHtml = it.note
        ? `<div class="notif-dev-reply"><span class="dev-reply-badge">🛠 Dev Reply</span> ${this._escapeHtml(it.note)}</div>`
        : '';

      card.innerHTML = `
        <div class="notif-card-head">
          <span class="notif-unread-dot" aria-hidden="true"></span>
          <span class="rn-badge ${this._escapeHtml(it.tone)}">${this._escapeHtml(it.badge)}</span>
          <span class="notif-card-title">${this._escapeHtml(it.title)}</span>
          ${it.time ? `<span class="notif-time">${this._escapeHtml(it.time)}</span>` : ''}
        </div>
        ${bulletsHtml}
        ${replyHtml}
        <div class="notif-card-foot">
          ${isRead
            ? '<span class="notif-read-pill">✓ Read</span>'
            : '<button type="button" class="notif-mark-btn">Mark as Read</button>'
          }
        </div>
      `;

      const markBtn = card.querySelector('.notif-mark-btn');
      if (markBtn) {
        markBtn.addEventListener('click', () => this.markNotificationRead(it.id));
      }
      list.appendChild(card);
    }
  }

  // ── Non-Disruptive Live Update Pipeline & Auto-Update Hot-Resume ─────────
  _syncAutoUpdateToggle() {
    if (this.els.optAutoUpdate) {
      this.els.optAutoUpdate.checked = Boolean(this._autoUpdateLive);
    }
    if (this.els.optAutoUpdateVal) {
      this.els.optAutoUpdateVal.textContent = this._autoUpdateLive ? 'ON' : 'OFF';
    }
  }

  _bindUpdateBanner() {
    this._syncAutoUpdateToggle();
    if (this.els.optAutoUpdate) {
      this.els.optAutoUpdate.addEventListener('change', () => {
        this._autoUpdateLive = Boolean(this.els.optAutoUpdate.checked);
        try {
          localStorage.setItem(AUTO_UPDATE_STORAGE_KEY, this._autoUpdateLive ? '1' : '0');
        } catch {}
        this._syncAutoUpdateToggle();
        this.toast(
          this._autoUpdateLive ? '✨ Auto-Update Live ON' : 'Auto-Update Live OFF (manual banner)',
          this._autoUpdateLive ? 'aqua' : ''
        );
        if (this._autoUpdateLive && this._pendingUpdateVersion) {
          this._maybeAutoUpdate();
        }
      });
    }
    if (this.els.btnUpdateRefresh) {
      this.els.btnUpdateRefresh.addEventListener('click', () => this._saveAndRefreshForUpdate({ auto: false }));
    }
    if (this.els.btnUpdateLater) {
      this.els.btnUpdateLater.addEventListener('click', () => {
        if (this._pendingUpdateVersion) {
          this._dismissedUpdateVersion = this._pendingUpdateVersion;
        }
        if (this._autoUpdateRetryTimer) {
          clearTimeout(this._autoUpdateRetryTimer);
          this._autoUpdateRetryTimer = null;
        }
        this.els.updateBanner?.classList.add('hidden');
      });
    }
  }

  _isBusyForAutoUpdate() {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    if (active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) {
      if (active.type !== 'checkbox' && active.type !== 'range' && active.type !== 'button') {
        return true;
      }
    }
    if (document.querySelector('.modal:not(.hidden)')) return true;
    if (document.querySelector('.ba-acc-backdrop')) return true;
    return false;
  }

  _maybeAutoUpdate() {
    if (this._updatingNow || !this._pendingUpdateVersion || !this._autoUpdateLive) return;
    if (this._dismissedUpdateVersion === this._pendingUpdateVersion) return;
    if (this._isBusyForAutoUpdate()) {
      if (this.els.updateBanner) {
        this.els.updateBanner.classList.remove('hidden');
      }
      if (!this._autoUpdateRetryTimer) {
        this._autoUpdateRetryTimer = window.setTimeout(() => {
          this._autoUpdateRetryTimer = null;
          this._maybeAutoUpdate();
        }, 1500);
      }
      return;
    }
    if (this._autoUpdateRetryTimer) {
      clearTimeout(this._autoUpdateRetryTimer);
      this._autoUpdateRetryTimer = null;
    }
    this.toast('✨ Auto-updating Hydro Dig live…', 'aqua');
    window.setTimeout(() => {
      if (!this._updatingNow && !this._isBusyForAutoUpdate()) {
        this._saveAndRefreshForUpdate({ auto: true });
      } else if (!this._updatingNow) {
        this._maybeAutoUpdate();
      }
    }, 320);
  }

  _startVersionPolling() {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    if (this._versionPollTimer) clearInterval(this._versionPollTimer);
    this._checkServerVersion();
    this._versionPollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        this._checkServerVersion();
        this._loadDoneSuggestionsForNotifications({ silent: true });
      }
    }, VERSION_POLL_MS);

    if (!this._onVersionVisibility) {
      this._onVersionVisibility = () => {
        if (document.visibilityState === 'visible') {
          this._checkServerVersion();
        }
      };
      document.addEventListener('visibilitychange', this._onVersionVisibility);
    }
  }

  async _checkServerVersion() {
    try {
      const res = await fetch('/api/hydro/version', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.ok && typeof data.version === 'string' && data.version.trim()) {
        this.handleServerVersion(data.version.trim());
      }
    } catch (_) {
      // Silent offline fallback — never interrupt gameplay
    }
  }

  handleServerVersion(version) {
    const clean = String(version ?? '').trim();
    if (!clean) return;
    if (!this._initialVersion) {
      this._initialVersion = clean;
      return;
    }
    if (clean === this._initialVersion) return;
    this._pendingUpdateVersion = clean;
    if (this._dismissedUpdateVersion === clean) return;
    if (this._autoUpdateLive) {
      this._maybeAutoUpdate();
      return;
    }
    if (this.els.updateBanner) {
      this.els.updateBanner.classList.remove('hidden');
    }
  }

  _stashHotResumeState() {
    try {
      const g = this.game;
      if (!g) return;
      const snap = {
        site: g.state?.currentSite || 'riverbank',
        x: Number(g.player?.x) || 0,
        y: Number(g.player?.y) || 0,
        z: Number(g.player?.z) || 0,
        yaw: Number(g.player?.yaw) || Math.PI,
        pitch: Number(g.player?.pitch) || 0,
        cameraMode: g.cameraMode || 'fp',
        running: Boolean(g.running),
        autoMine: Boolean(g.autoMine),
        ts: Date.now(),
      };
      sessionStorage.setItem(HOT_RESUME_STORAGE_KEY, JSON.stringify(snap));
    } catch (_) {}
  }

  async _saveAndRefreshForUpdate({ auto = false } = {}) {
    if (this._updatingNow) return;
    this._updatingNow = true;
    if (this._autoUpdateRetryTimer) {
      clearTimeout(this._autoUpdateRetryTimer);
      this._autoUpdateRetryTimer = null;
    }
    const btn = this.els.btnUpdateRefresh;
    if (btn) {
      btn.disabled = true;
      btn.textContent = auto ? '⏳ Auto-Updating...' : '⏳ Saving...';
    }
    if (this.els.btnUpdateLater) this.els.btnUpdateLater.disabled = true;

    const tasks = [];
    try {
      this.game?.saveGame?.();
    } catch (_) {}
    try {
      this.game?._flushEconomyBatch?.();
    } catch (_) {}
    try {
      this.game?.mp?._flushAllPending?.();
    } catch (_) {}
    this._stashHotResumeState();
    try {
      if (window.ArcadeAccounts?.getToken?.() && typeof window.ArcadeAccounts.saveNow === 'function') {
        tasks.push(
          Promise.resolve(
            window.ArcadeAccounts.saveNow({ gameId: 'hydro-dig', force: true })
          ).catch(() => {})
        );
      }
    } catch (_) {}

    await Promise.race([
      Promise.allSettled(tasks).then(() => new Promise((r) => setTimeout(r, 120))),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
    window.location.reload();
  }
}
