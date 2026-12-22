// Responsive mobile & tablet touch controls for Hydro Dig
// - Virtual left thumb joystick for analog movement
// - Right thumb cluster for Use/Dig/Place, Jump, Interact (E), Rotate (R), Pick Up (X)
// - Canvas swipe-to-look & quick tap-to-use

export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(hover: none)').matches ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0
  );
}

export function initTouchControls(game) {
  if (!isTouchDevice() || document.getElementById('touch-controls')) return;

  document.body.classList.add('is-touch');

  const wrap = document.createElement('div');
  wrap.id = 'touch-controls';
  wrap.className = 'touch-controls hidden';
  wrap.innerHTML = `
    <div id="touch-joy" class="touch-joy" aria-label="Move joystick">
      <div class="touch-joy-ring"></div>
      <div id="touch-joy-knob" class="touch-joy-knob"></div>
    </div>
    <div id="touch-actions" class="touch-actions" aria-label="Touch actions">
      <div class="touch-action-row">
        <button type="button" class="touch-btn sm hidden" id="touch-drive-btn" data-touch-act="vehicle" aria-label="Drive vehicle">🛸<small>DRIVE</small></button>
        <button type="button" class="touch-btn sm" id="touch-automine-btn" data-touch-act="automine" aria-label="Toggle Auto-Mine" aria-pressed="false">⚡<small>AUTO</small></button>
        <button type="button" class="touch-btn sm" data-touch-act="rotate" aria-label="Rotate machine">↻<small>ROT</small></button>
        <button type="button" class="touch-btn sm" data-touch-act="pickup" aria-label="Pick up machine">✕<small>PICK</small></button>
        <button type="button" class="touch-btn sm" data-touch-act="interact" aria-label="Interact">E<small>USE</small></button>
      </div>
      <div class="touch-action-row main">
        <button type="button" class="touch-btn md" data-touch-act="jump" aria-label="Jump">↑<small>JUMP</small></button>
        <button type="button" class="touch-btn lg primary" data-touch-act="primary" aria-label="Dig or Place">⛏<small>ACT</small></button>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);

  const joy = document.getElementById('touch-joy');
  const knob = document.getElementById('touch-joy-knob');

  // Show controls only when actively playing (not behind start overlay / modal)
  const syncVisibility = () => {
    const show = Boolean(game.running && !game.modalOpen && !game.mp?.drawerOpen);
    wrap.classList.toggle('hidden', !show);
  };
  const origStart = game.startNewGame.bind(game);
  game.startNewGame = () => { origStart(); syncVisibility(); };
  const origContinue = game.continueGame.bind(game);
  game.continueGame = () => { origContinue(); syncVisibility(); };
  const origSetModal = game.setModalOpen.bind(game);
  game.setModalOpen = (open) => { origSetModal(open); syncVisibility(); };
  if (game.mp) {
    const origSetDrawer = game.mp.setDrawerOpen.bind(game.mp);
    game.mp.setDrawerOpen = (open, focus) => { origSetDrawer(open, focus); syncVisibility(); };
  }
  syncVisibility();

  // Virtual joystick
  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  const maxR = 38;

  const resetJoy = () => {
    joyPointerId = null;
    game.touchMoveX = 0;
    game.touchMoveZ = 0;
    knob.style.transform = 'translate(-50%, -50%)';
    joy.classList.remove('active');
  };

  const updateJoy = (clientX, clientY) => {
    const dx = clientX - joyCenterX;
    const dy = clientY - joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = dist > 0 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
    game.touchMoveX = dist > 5 ? kx / maxR : 0;
    game.touchMoveZ = dist > 5 ? -ky / maxR : 0;
  };

  joy.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    game.sound?.unlock?.();
    const rect = joy.getBoundingClientRect();
    joyCenterX = rect.left + rect.width / 2;
    joyCenterY = rect.top + rect.height / 2;
    joyPointerId = e.pointerId;
    joy.classList.add('active');
    joy.setPointerCapture?.(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });

  joy.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  });

  const endJoy = (e) => {
    if (e.pointerId === joyPointerId) resetJoy();
  };
  joy.addEventListener('pointerup', endJoy);
  joy.addEventListener('pointercancel', endJoy);

  // Action buttons
  const triggerJump = () => {
    if (!game.running || game.modalOpen) return;
    const jumpBoost = 1 + (game.state.upgrades.upg_boots || 0) * 0.1;
    if (game.player.onGround) {
      game.player.vy = 8.4 * jumpBoost;
      game.player.onGround = false;
      game.player.doubleJumpReady = !!game.state.upgrades.decor_jetboots;
    } else if (game.player.doubleJumpReady) {
      game.player.vy = 9.2 * jumpBoost;
      game.player.doubleJumpReady = false;
      game.sound?.playSplash?.();
    }
  };

  const handleAction = (act) => {
    game.sound?.unlock?.();
    if (!game.running || game.modalOpen) return;
    switch (act) {
      case 'primary':
        game._usePrimaryAction();
        break;
      case 'automine':
        game.toggleAutoMine?.();
        break;
      case 'jump':
        triggerJump();
        break;
      case 'interact':
        game._interactKey();
        break;
      case 'vehicle':
        game.toggleVehicle?.();
        break;
      case 'rotate':
        game.buildRot = (game.buildRot + 1) % 4;
        game.sound?.playClink?.();
        break;
      case 'pickup': {
        const hit = game._getAimHit();
        if (hit?.object?.userData?.machineKey) {
          game._removeMachineAt(hit.object.userData.machineKey, true);
        } else {
          game.ui?.toast?.('Aim crosshair at a machine to pick up');
        }
        break;
      }
    }
  };

  wrap.querySelectorAll('[data-touch-act]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.add('pressed');
      handleAction(btn.dataset.touchAct);
    });
    const clear = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', clear);
    btn.addEventListener('pointercancel', clear);
    btn.addEventListener('pointerleave', clear);
  });

  // Canvas swipe-to-look & quick tap-to-use (no pointer lock needed on mobile!)
  const canvas = game.canvas;
  let lookTouchId = null;
  let lookLastX = 0;
  let lookLastY = 0;
  let lookDist = 0;
  let lookStartTime = 0;

  canvas.addEventListener('touchstart', (e) => {
    if (!game.running || game.modalOpen) return;
    game.sound?.unlock?.();
    if (lookTouchId !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId = t.identifier;
    lookLastX = t.clientX;
    lookLastY = t.clientY;
    lookDist = 0;
    lookStartTime = performance.now();
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (lookTouchId === null || !game.running || game.modalOpen) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== lookTouchId) continue;
      e.preventDefault();
      const dx = t.clientX - lookLastX;
      const dy = t.clientY - lookLastY;
      lookLastX = t.clientX;
      lookLastY = t.clientY;
      lookDist += Math.hypot(dx, dy);
      game.player.yaw -= dx * 0.0055;
      game.player.pitch = Math.max(-1.28, Math.min(1.15, game.player.pitch - dy * 0.0052));
      break;
    }
  }, { passive: false });

  const endLook = (e) => {
    if (lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== lookTouchId) continue;
      const elapsed = performance.now() - lookStartTime;
      if (game.running && !game.modalOpen && lookDist < 14 && elapsed < 280) {
        game._usePrimaryAction();
      }
      lookTouchId = null;
      break;
    }
  };
  canvas.addEventListener('touchend', endLook, { passive: true });
  canvas.addEventListener('touchcancel', endLook, { passive: true });
}
