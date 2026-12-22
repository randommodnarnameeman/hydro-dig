// Live Top-Down Minimap for Hydro Dig 9.7
// Draws dig site depth heatmap, river edge, wooden dock, Shop Stall, Sell Scale,
// placed pipes/drills/conveyors (cyan when pressurized, slate gray when dry),
// player facing arrow, teammate dots in their avatar color, and pulsing waypoint beacons.

export class HydroMinimap {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.visible = true;
    try {
      const saved = localStorage.getItem('hydro_dig_minimap_v1');
      if (saved === '0') this.visible = false;
    } catch {}
    this._accum = 0;
    this._lastSiteLabel = '';

    // World bounds covered by the minimap
    this.minX = -15;
    this.maxX = 23;
    this.minZ = -18;
    this.maxZ = 15;

    this._syncWrapVisibility();
  }

  _getWrap() {
    return this.canvas?.closest('#hydro-minimap') || null;
  }

  _syncWrapVisibility() {
    const wrap = this._getWrap();
    if (wrap) wrap.classList.toggle('hidden', !this.visible);
    const btn = document.getElementById('btn-minimap');
    if (btn) {
      btn.classList.toggle('active-toggle', this.visible);
      btn.setAttribute('aria-pressed', String(this.visible));
    }
  }

  toggle() {
    this.visible = !this.visible;
    try { localStorage.setItem('hydro_dig_minimap_v1', this.visible ? '1' : '0'); } catch {}
    this._syncWrapVisibility();
    if (this.visible) this.render(true);
    return this.visible;
  }

  setVisible(vis) {
    this.visible = Boolean(vis);
    try { localStorage.setItem('hydro_dig_minimap_v1', this.visible ? '1' : '0'); } catch {}
    this._syncWrapVisibility();
    if (this.visible) this.render(true);
  }

  _wx(x, w) {
    return ((x - this.minX) / (this.maxX - this.minX)) * w;
  }

  _wz(z, h) {
    return ((z - this.minZ) / (this.maxZ - this.minZ)) * h;
  }

  update(dt) {
    if (!this.visible || !this.ctx || !this.game.running) return;
    this._accum += dt;
    const interval = this.game.gfx?.minimapInterval ?? (1 / 12);
    if (this._accum < interval) return; // 8 FPS Perf / 12 FPS Balanced / 20 FPS Ultra
    this._accum = 0;
    this.render(false);
  }

  render() {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;
    const wrap = this._getWrap();
    if (wrap && wrap.classList.contains('hidden')) return;

    const w = canvas.width;
    const h = canvas.height;
    const site = this.game.getCurrentSite?.();
    const siteId = site?.id || 'riverbank';
    const b = this.game.getPitBounds ? this.game.getPitBounds(site) : { half: 5, edge: 11, eastOffset: 0, northShift: 0, riverZ: -11, intakeZ: -10 };

    // Dynamically frame the claim + river + town plaza so bigger sites fill the minimap cleanly
    this.minX = -b.edge - 4;
    this.maxX = b.edge + 12;
    this.minZ = -b.edge - 7;
    this.maxZ = b.edge + 4;
    const sx = w / (this.maxX - this.minX);
    const sz = h / (this.maxZ - this.minZ);

    // 1. Background ground tint matching biome
    const bgBySite = {
      riverbank: '#1e3529',
      sunset_clay: '#3d251b',
      emerald_canyon: '#13332d',
      volcanic_basalt: '#291c1c',
      frost_glacier: '#1b354d',
      aether_caldera: '#22153d',
    };
    ctx.fillStyle = bgBySite[siteId] || '#1e3529';
    ctx.fillRect(0, 0, w, h);

    // 2. River edge (-20..-10)
    const riverColor = {
      volcanic_basalt: '#ea580c',
      aether_caldera: '#c026d3',
      emerald_canyon: '#10b981',
      frost_glacier: '#38bdf8',
      sunset_clay: '#0ea5a4',
      riverbank: '#1aa6d4',
    }[siteId] || '#1aa6d4';
    const riverBottom = this._wz(-b.edge + 1.0, h);
    const grad = ctx.createLinearGradient(0, 0, 0, riverBottom);
    grad.addColorStop(0, 'rgba(6, 28, 46, 0.92)');
    grad.addColorStop(1, riverColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, riverBottom);

    // Shoreline highlight
    ctx.strokeStyle = 'rgba(224, 247, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, riverBottom);
    ctx.lineTo(w, riverBottom);
    ctx.stroke();

    // 3. Wooden dock (anchored to north shoreline)
    const dx = this._wx(-3.0, w);
    const dy = this._wz(-b.edge - 2.2, h);
    ctx.fillStyle = '#9a6b3d';
    ctx.fillRect(dx, dy, 6.0 * sx, 3.2 * sz);
    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = 1;
    ctx.strokeRect(dx, dy, 6.0 * sx, 3.2 * sz);

    // Bridge to town
    ctx.fillStyle = 'rgba(130, 92, 58, 0.72)';
    ctx.fillRect(this._wx(14.8 + b.eastOffset, w), 0, 4.4 * sx, this._wz(-b.edge + 1.25, h));

    // 4. Dig claim depth heatmap
    const maxD = Math.max(4, this.game.getMaxDigDepth?.() || 4);
    for (const cell of this.game.cells.values()) {
      const cx = this._wx(cell.gx - 1, w);
      const cy = this._wz(cell.gz - 1, h);
      const cw = 2 * sx;
      const ch = 2 * sz;
      const t = Math.max(0, Math.min(1, cell.depth / maxD));
      if (cell.depth <= 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      } else {
        // Cool surface -> warm amber -> deep violet/crimson heatmap
        const r = Math.round(52 + t * 185);
        const g = Math.round(145 - t * 90);
        const b = Math.round(92 + (1 - t) * 40 - t * 25);
        ctx.fillStyle = `rgb(${r},${Math.max(24, g)},${Math.max(24, b)})`;
      }
      ctx.fillRect(cx + 0.4, cy + 0.4, Math.max(1, cw - 0.8), Math.max(1, ch - 0.8));
    }

    // Claim border outline
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(this._wx(-b.edge, w), this._wz(-b.edge, h), b.edge * 2 * sx, b.edge * 2 * sz);

    // 5. Town Stations: Shop Stall & Sell Scale (offset cleanly east of claim lip!)
    const shopX = this._wx(18.5 + b.eastOffset, w);
    const shopY = this._wz(-4.5, h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(shopX - 6, shopY - 4.5, 12, 9);
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1;
    ctx.strokeRect(shopX - 6, shopY - 4.5, 12, 9);

    const sellX = this._wx(17.5 + b.eastOffset, w);
    const sellY = this._wz(2.5, h);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(sellX, sellY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Compact station initials
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#082f49';
    ctx.fillText('B', shopX, shopY + 0.4);
    ctx.fillStyle = '#422006';
    ctx.fillText('$', sellX, sellY + 0.4);

    // 6. Placed Machines (pipes/drills/conveyors) — cyan when pressurized, slate gray when dry!
    for (const m of this.game.machines.values()) {
      const mx = this._wx(m.gx, w);
      const my = this._wz(m.gz, h);
      const isWater = this.game._isWaterNode?.(m.type);
      if (isWater) {
        if (m.pressure > 0) {
          ctx.fillStyle = '#38d6f5';
          ctx.shadowColor = '#38d6f5';
          ctx.shadowBlur = 5;
        } else {
          ctx.fillStyle = '#64748b';
          ctx.shadowBlur = 0;
        }
      } else if (m.type.startsWith('conveyor') || m.type === 'ore_sorter') {
        ctx.fillStyle = '#fbbf24';
        ctx.shadowBlur = 0;
      } else if (m.type === 'crucible' || m.type === 'auto_smelter' || m.type === 'plasma_refinery') {
        ctx.fillStyle = '#f97316';
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = '#34d399';
        ctx.shadowBlur = 0;
      }
      const size = m.type.startsWith('pipe_') ? Math.max(3, sx * 1.1) : Math.max(4.5, sx * 1.5);
      ctx.fillRect(mx - size / 2, my - size / 2, size, size);
    }
    ctx.shadowBlur = 0;

    // 7. Pulsing Squad Waypoint Beacons
    const waypoints = this.game.mp?.getActiveWaypoints?.(siteId) || [];
    const now = performance.now();
    for (const wp of waypoints) {
      const bx = this._wx(wp.x, w);
      const by = this._wz(wp.z, h);
      const pulse = ((now * 0.0028) % 1);
      ctx.save();
      ctx.strokeStyle = wp.color || '#38d6f5';
      ctx.globalAlpha = 1 - pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 3 + pulse * 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = wp.color || '#fde047';
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Teammate dots (same dig site) in their avatar color
    if (this.game.mp?.remotePlayers) {
      for (const rp of this.game.mp.remotePlayers.values()) {
        if ((rp.siteId || 'riverbank') !== siteId) continue;
        const rx = this._wx(rp.x, w);
        const ry = this._wz(rp.z, h);
        ctx.fillStyle = rp.color || '#f5b942';
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // 9. Local Player Arrow facing yaw
    const p = this.game.player;
    if (p) {
      const px = Math.max(4, Math.min(w - 4, this._wx(p.x, w)));
      const py = Math.max(4, Math.min(h - 4, this._wz(p.z, h)));
      // Forward vector in engine.js is (-sin(yaw), -cos(yaw))
      const fx = -Math.sin(p.yaw);
      const fz = -Math.cos(p.yaw);
      const angle = Math.atan2(fz, fx);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(6.8, 0);
      ctx.lineTo(-4.8, -4.4);
      ctx.lineTo(-2.6, 0);
      ctx.lineTo(-4.8, 4.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 10. Subtle north badge & site label with grid size
    const lbl = document.getElementById('minimap-site-label');
    if (lbl && site) {
      const nextLbl = `${site.short} · ${site.gridLabel || '11×11'}`;
      if (this._lastSiteLabel !== nextLbl) {
        this._lastSiteLabel = nextLbl;
        lbl.textContent = nextLbl;
      }
    }
  }
}
