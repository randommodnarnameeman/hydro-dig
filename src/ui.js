import {
  DIG_SITES,
  getDigSite,
  RESOURCES,
  SHOP_ITEMS,
  CONTRACTS,
  HOTBAR_TOOLS,
  getItemPrice,
  formatMoney,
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
    this._updateModalFlag();

    const focusTarget =
      id === 'shop-modal'
        ? el.querySelector('#shop-tabs .tab-btn.active') || el.querySelector('.close-btn')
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
    this._setText(this.els.shopCash, cashStr);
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

  _syncShopAffordability() {
    if (!this.game) return;
    const game = this.game;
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
        btnLabel = maxed ? '✓ Owned' : `Buy ${formatMoney(price)}`;
      } else if (item.placeable) {
        price = item.price;
        btnLabel = `Buy ${formatMoney(price)}`;
      } else {
        const curLvl = game.state.upgrades[item.id] || 0;
        maxed = curLvl >= item.maxLevel;
        price = game.getEffectiveItemPrice ? game.getEffectiveItemPrice(item, curLvl) : getItemPrice(item, curLvl);
        btnLabel = maxed ? (item.maxLevel === 1 ? '✓ Unlocked' : '★ MAXED') : `Upgrade ${formatMoney(price)}`;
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
      const buttonText = !canAfford ? `${btnLabel} (Need +${formatMoney(deficit)})` : btnLabel;
      btn.disabled = !canAfford;
      btn.textContent = buttonText;
      btn.title = buttonText;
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
        btnLabel = owned ? '✓ Owned' : `Buy ${formatMoney(price)}`;
      } else if (item.placeable) {
        const invCount = game.state.machineInventory[item.machineType] || 0;
        price = item.price;
        btnLabel = `Buy ${formatMoney(price)}`;
        if (invCount > 0) extraMeta = `<span class="stat-chip">In Pack: ${this._escapeHtml(invCount)}</span>`;
      } else {
        const curLvl = game.state.upgrades[item.id] || 0;
        maxed = curLvl >= item.maxLevel;
        owned = curLvl > 0;
        price = game.getEffectiveItemPrice ? game.getEffectiveItemPrice(item, curLvl) : getItemPrice(item, curLvl);
        btnLabel = maxed ? (item.maxLevel === 1 ? '✓ Unlocked' : '★ MAXED') : `Upgrade ${formatMoney(price)}`;
        if (item.maxLevel > 1) {
          extraMeta = `<span class="stat-chip">Lv ${this._escapeHtml(curLvl)} / ${this._escapeHtml(item.maxLevel)}</span>`;
        }
      }

      const siteLocked = Boolean(item.requiresSite && !(game.state.unlockedSites || ['riverbank']).includes(item.requiresSite));
      const canAfford = !siteLocked && game.state.cash >= price;
      const deficit = Math.max(0, Math.ceil(price - game.state.cash));
      const buttonText = siteLocked
        ? '🔒 Unlock Aether Core Caldera first'
        : (!maxed && !canAfford ? `${btnLabel} (Need +${formatMoney(deficit)})` : btnLabel);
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
          <button type="button" class="buy-btn ${maxed ? 'maxed' : ''}" ${maxed || siteLocked || !canAfford ? 'disabled' : ''} title="${this._escapeHtml(buttonText)}">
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
}
