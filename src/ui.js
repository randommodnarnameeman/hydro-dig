import {
  RESOURCES,
  SHOP_ITEMS,
  CONTRACTS,
  HOTBAR_TOOLS,
  getItemPrice,
  formatMoney,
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
  pipe_straight: 'Pipe',
  pipe_corner: 'L-Pipe',
  pipe_t: 'T-Pipe',
  pipe_booster: 'Booster',
  sprinkler: 'Sprinkler',
  drill_t1: 'Drill I',
  drill_t2: 'Drill II',
  drill_t3: 'Drill III',
  drill_t4: 'Mega Drill',
  conveyor: 'Belt',
  conveyor_ramp: 'Ramp Belt',
  conveyor_turbo: 'Turbo Belt',
  auto_washer: 'Washer',
  crucible: 'Crucible',
  auto_smelter: 'Smelter',
  gem_polisher: 'Polisher',
  ore_sorter: 'Sorter',
  auto_seller: 'Auto-Sell',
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
    this._hotbarSignature = '';
    this._lastShopCash = null;
    this._lastVaultSignature = '';
    this._lastFocusEl = null;
    this.els = {
      cash: document.getElementById('hud-cash'),
      pressure: document.getElementById('hud-pressure'),
      machines: document.getElementById('hud-machines'),
      networth: document.getElementById('hud-networth'),
      shopModal: document.getElementById('shop-modal'),
      vaultModal: document.getElementById('vault-modal'),
      shopCash: document.getElementById('shop-cash'),
      shopGrid: document.getElementById('shop-grid'),
      shopCount: document.getElementById('shop-count'),
      shopSearch: document.getElementById('shop-search'),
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
    document.getElementById('btn-reset-save').addEventListener('click', () => {
      if (confirm('Reset your entire Hydro Dig save and start fresh?')) {
        game.resetSave();
      }
    });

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
    if (id === 'vault-modal') this.renderVault();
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
      last.textContent = `${text} (×${count})`;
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
    div.textContent = text;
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
    this.els.cash.textContent = formatMoney(cash);
    this.els.shopCash.textContent = formatMoney(cash);
    this.els.pressure.textContent = `${game.maxPressure} PSI`;
    this.els.machines.textContent = String(game.machines.size);
    this.els.networth.textContent = formatMoney(game.getNetWorth());

    this.els.btnMagnet.classList.toggle('active-toggle', !!game.magnetEnabled);
    this.els.btnMagnet.setAttribute('aria-pressed', String(!!game.magnetEnabled));

    // Contract card
    const cIdx = game.state.contractIndex;
    let pct = 100;
    if (cIdx < CONTRACTS.length) {
      const c = CONTRACTS[cIdx];
      const target = Math.max(1, Number(c.target) || 1);
      const cur = Math.max(0, Math.min(target, game.state.stats[c.metric] || 0));
      pct = Math.max(0, Math.min(100, Math.round((cur / target) * 100)));
      this.els.contractTitle.textContent = c.title;
      this.els.contractReward.textContent = `+${formatMoney(c.reward)}`;
      this.els.contractFill.style.width = `${pct}%`;
      this.els.contractProgress.textContent = `${Math.floor(cur)} / ${c.target} ${c.label}`;
    } else {
      this.els.contractTitle.textContent = 'All Contracts Complete!';
      this.els.contractReward.textContent = 'MASTER';
      this.els.contractFill.style.width = '100%';
      this.els.contractProgress.textContent = 'Build your mega-rig!';
    }
    if (this.els.contractBar) {
      this.els.contractBar.setAttribute('aria-valuenow', String(pct));
    }

    // Status pills
    const panCap = game._getPanCapacity();
    if (game.panDirt.length > 0) {
      this.els.panStatus.classList.remove('hidden');
      this.els.panText.textContent = `Pan: ${game.panDirt.length} / ${panCap} Dirt`;
    } else {
      this.els.panStatus.classList.add('hidden');
    }

    const slot = game.hotbarSlots[game.selectedHotbar];
    if (slot?.id === 'bucket') {
      this.els.bucketStatus.classList.remove('hidden');
      const inf = (game.state.ownedTools.bucket || 1) >= 2;
      this.els.bucketText.textContent = inf ? 'Aqua Flask: ∞ Water' : `Bucket: ${game.bucketWater}%`;
    } else {
      this.els.bucketStatus.classList.add('hidden');
    }

    if (game.heldItem) {
      this.els.carryStatus.classList.remove('hidden');
      const def = RESOURCES[game.heldItem.resId];
      this.els.carryText.textContent = `Holding: ${def?.name || game.heldItem.resId}`;
    } else {
      this.els.carryStatus.classList.add('hidden');
    }

    if (slot?.kind === 'machine') {
      this.els.buildStatus.classList.remove('hidden');
      this.els.buildText.textContent = `Placing: ${game._machineName(slot.id)} • R Rotate • X Pick Up`;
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
      this.els.vaultCountText.textContent = `Vault: ${vCount} item${vCount === 1 ? '' : 's'} (${formatMoney(vVal)})`;
    } else {
      this.els.vaultCountStatus.classList.add('hidden');
    }

    // Keep open modals live-synced without DOM thrashing
    if (this.els.shopModal && !this.els.shopModal.classList.contains('hidden')) {
      const cashFloor = Math.floor(cash);
      if (this._lastShopCash !== cashFloor) {
        this._lastShopCash = cashFloor;
        this._syncShopAffordability();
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
      return;
    }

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
        price = getItemPrice(item, curLvl);
        btnLabel = maxed ? (item.maxLevel === 1 ? '✓ Unlocked' : '★ MAXED') : `Upgrade ${formatMoney(price)}`;
      }

      if (maxed) return;
      const canAfford = game.state.cash >= price;
      const deficit = Math.max(0, Math.ceil(price - game.state.cash));
      const buttonText = !canAfford ? `${btnLabel} (Need +${formatMoney(deficit)})` : btnLabel;
      btn.disabled = !canAfford;
      btn.textContent = buttonText;
      btn.title = buttonText;
    });
  }

  renderShop() {
    if (!this.game) return;
    const game = this.game;
    this._lastShopCash = Math.floor(game.state.cash);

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
        price = getItemPrice(item, curLvl);
        btnLabel = maxed ? (item.maxLevel === 1 ? '✓ Unlocked' : '★ MAXED') : `Upgrade ${formatMoney(price)}`;
        if (item.maxLevel > 1) {
          extraMeta = `<span class="stat-chip">Lv ${this._escapeHtml(curLvl)} / ${this._escapeHtml(item.maxLevel)}</span>`;
        }
      }

      const canAfford = game.state.cash >= price;
      const deficit = Math.max(0, Math.ceil(price - game.state.cash));
      const buttonText = !maxed && !canAfford ? `${btnLabel} (Need +${formatMoney(deficit)})` : btnLabel;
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
          <button type="button" class="buy-btn ${maxed ? 'maxed' : ''}" ${maxed || !canAfford ? 'disabled' : ''} title="${this._escapeHtml(buttonText)}">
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
    this.els.vaultStats.innerHTML = `
      <div class="stat-row"><span>Vault Value</span><b>${this._escapeHtml(formatMoney(sellableTotal))}</b></div>
      <div class="stat-row"><span>Total Earned</span><b>${this._escapeHtml(formatMoney(game.state.totalEarned))}</b></div>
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
