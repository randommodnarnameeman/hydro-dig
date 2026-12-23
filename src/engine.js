import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import {
  DIG_SITES,
  getDigSite,
  RESOURCES,
  SHOP_ITEMS,
  CONTRACTS,
  getShopItem,
  getItemPrice,
  formatMoney,
  formatExactMoney,
  ASCENSION_THRESHOLD,
  ASCENSION_PERKS,
  getAscensionPerk,
  getAscensionPerkCost,
  calcPendingShards,
  getSiteGateRequirement,
  MEGA_MONUMENTS,
  WORLD_EVENTS,
} from './data/catalog.js';
import { createTextures } from './textures.js';
import {
  createSharedMaterials,
  createResourceMesh,
  createMachineMesh,
  createViewTool,
  createTree,
  createHelperDrone,
} from './models.js';
import { SoundEngine } from './audio.js';
import { HydroMultiplayer } from './multiplayer.js';
import { HydroMinimap } from './minimap.js';
import { initTouchControls, isTouchDevice } from './touch.js';

const SAVE_KEY = 'hydro_dig_save_v1';
const GFX_STORAGE_KEY = 'hydro_dig_gfx_v1';
const CELL = 2; // 2m grid
const GRID_HALF = 5; // -5..5 => 11x11 cells (22m x 22m)
const MAX_LOOSE_ITEMS = 115;

const GFX_PRESETS = {
  performance: {
    id: 'performance',
    label: 'Performance',
    maxDpr: 1.0,
    useComposer: false,
    shadowMapSize: 512,
    shadowType: THREE.BasicShadowMap,
    shadowAutoUpdate: false,
    shadowRefreshInterval: 2.0,
    maxLooseItems: 48,
    maxParticles: 14,
    maxAmbParticles: 14,
    ambEmitInterval: 0.36,
    ambMaxPerTick: 1,
    lodDist: 22,
    maxPopups: 10,
    minimapInterval: 1 / 8,
    hudInterval: 0.55,
    pointLights: false,
    castSmallShadows: false,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    maxDpr: 1.25,
    useComposer: true, // skipped automatically on touch devices
    shadowMapSize: 1024,
    shadowType: THREE.PCFShadowMap,
    shadowAutoUpdate: true,
    shadowRefreshInterval: 0,
    maxLooseItems: 80,
    maxParticles: 34,
    maxAmbParticles: 28,
    ambEmitInterval: 0.22,
    ambMaxPerTick: 2,
    lodDist: 34,
    maxPopups: 18,
    minimapInterval: 1 / 12,
    hudInterval: 0.45,
    pointLights: true,
    castSmallShadows: false,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    maxDpr: 2.0,
    useComposer: true,
    shadowMapSize: 2048,
    shadowType: THREE.PCFSoftShadowMap,
    shadowAutoUpdate: true,
    shadowRefreshInterval: 0,
    maxLooseItems: 115,
    maxParticles: 180,
    maxAmbParticles: 56,
    ambEmitInterval: 0.12,
    ambMaxPerTick: 4,
    lodDist: 46,
    maxPopups: 28,
    minimapInterval: 1 / 20,
    hudInterval: 0.4,
    pointLights: true,
    castSmallShadows: true,
  },
};

export class HydroDigGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.sound = new SoundEngine();

    this.running = false;
    this.modalOpen = false;
    this._resetting = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.autoSaveTimer = 0;
    this.mintTimer = 0;
    this.networkTimer = 0;
    this.scannerTimer = 0;

    // Input state
    this.keys = {};
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.draggingLook = false;
    this.dragDist = 0;
    this.hasLastMouse = false;
    this.lastMouse = { x: 0, y: 0 };
    this._cursorX = null;
    this._cursorInCanvas = false;
    this.pointerLocked = false;
    this._wheelAccum = 0;
    this._wheelLastTime = 0;
    this._wheelCooldownUntil = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(0, 0);

    // Camera & player
    this.cameraMode = 'fp'; // 'fp' | 'tp'
    this.mouseSens = 1.0;
    try {
      const savedSens = Number(localStorage.getItem('hydro_dig_sens_v1'));
      if (Number.isFinite(savedSens) && savedSens >= 0.4 && savedSens <= 2.2) {
        this.mouseSens = savedSens;
      }
    } catch {}
    this.player = {
      x: 0,
      y: 0,
      z: -6.5,
      vy: 0,
      yaw: Math.PI, // Math.PI faces +Z (into claim pit from river)
      pitch: -0.22,
      onGround: true,
      doubleJumpReady: false,
      bobTime: 0,
    };
    this.swingAnim = 0;
    this.timeOfDay = 0; // 0 = sunny day, 1 = golden hour, 2 = cozy night
    this.magnetEnabled = false;
    this.buildRot = 0;
    this.selectedHotbar = 0;
    this.hotbarSlots = [
      { id: 'shovel', kind: 'tool' },
      { id: 'pan', kind: 'tool' },
      { id: 'pickaxe', kind: 'tool' },
      { id: 'bucket', kind: 'tool' },
      { id: 'wrench', kind: 'tool' },
      { id: 'hand', kind: 'tool' },
    ];

    // Carrying physical item or pan/bucket
    this.panDirt = []; // array of depth values scooped into pan
    this.bucketWater = 100;
    this.heldItem = null; // { resId, mesh, valueMult }

    // World entities
    this.cells = new Map(); // "gx,gz" -> { gx, gz, depth, mesh, veinMesh, veinTier }
    this.machines = new Map(); // "gx,gz" -> machine object
    this._hoppers = []; // cached hopper list avoids scanning 60+ machines per item/frame
    this.items = []; // active physical loose items
    this.particles = [];
    this.popups = [];
    this._tmpPopupVec = new THREE.Vector3();
    this._lastAutoSellSfx = 0;
    this.helperDrones = [];
    this.decorGroups = {};
    this.maxPressure = 0;

    // 10.0: Live World Events & 3D Mega-Monuments
    this.activeWorldEvent = null; // { id, name, endsAt }
    this._eventTimerAccum = 0;
    this._offlineEventCooldown = 210; // solo player sees first gentle event ~3.5 min in
    this._meteorTimer = 0;
    this._monumentsGroup = new THREE.Group();
    this._monumentsGroup.name = 'hydro-mega-monuments';
    this._monumentObjs = {};

    // Graphics preset, FPS monitor & adaptive auto-downgrade
    this.gfxMode = 'auto';
    try {
      const savedGfx = localStorage.getItem(GFX_STORAGE_KEY);
      if (savedGfx === 'auto' || savedGfx === 'performance' || savedGfx === 'balanced' || savedGfx === 'ultra') {
        this.gfxMode = savedGfx;
      }
    } catch {}
    this._autoTierOverride = null;
    this.gfxTier = this._resolveGfxTier(this.gfxMode);
    this.gfx = GFX_PRESETS[this.gfxTier];
    this._isMobilePerf = this.gfxTier === 'performance';
    this._useComposer = false;
    this._shadowDirty = true;
    this._shadowTimer = 0;
    this._currentShadowSize = this.gfx.shadowMapSize;
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._lowFpsTime = 0;

    // 9.7 Exclusive Aether Vehicles state
    this.drivingVehicle = null; // null | 'aether_buggy' | 'star_hauler'
    this.vehicleMesh = null;
    this.vehiclePos = new THREE.Vector3(14, 0, -6.5);
    this.vehicleYaw = Math.PI;
    this._vehicleThrusters = [];
    this._vehicleLight = null;
    this._vehicleTypeBuilt = null;

    // Default persistent state
    this.state = this._createDefaultState();
    this._econRewardMult = 1;
    this._initEconomyLogger();

    // Initialize Three.js
    this._initThree();
    this._buildSkyAndLights();
    this._buildEnvironment();
    this._buildDigGrid();
    this._buildTownAndStations();
    this._buildPlayerAvatar();
    this._buildViewTool();
    this._buildGhostPreview();
    this._biomePropsGroup = new THREE.Group();
    this.scene.add(this._biomePropsGroup);
    this.scene.add(this._monumentsGroup);
    this._buildMegaMonuments();
    this._applySiteAtmosphere(this.getCurrentSite(), true);
    this._placeStarterSetup();
    this.mp = new HydroMultiplayer(this);
    this.minimap = new HydroMinimap(this, document.getElementById('hydro-minimap-canvas'));
    this._ambientEmitAccum = 0;
    this.applyGraphicsQuality(this.gfxMode, { persist: false, silent: true });
    initTouchControls(this);

    // Check existing save
    this.hasSave = !!localStorage.getItem(SAVE_KEY);

    // Bind events
    this._bindEvents();

    // 9.7 Exclusive Aether Vehicles + Manual Tool Cooldown + 10.2 Auto-Mine
    this._toolCooldown = 0;
    this._toolCooldownMax = 0.5;
    this._cooldownRingEl = document.getElementById('ch-cooldown');
    this.autoMine = false;
    this._syncAutoMineButtons();

    // First water pass & UI sync
    this._recomputeWaterNetwork();
    this._syncHotbarAndTools();
    this._syncVehicleButton();
    this.ui.syncAll(this);

    // Seamless live-update hot-resume (skip title overlay & restore exact spot/angle/Auto-Mine)
    this.tryHotResume();

    // Start render loop (live animated world behind title screen!)
    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _createDefaultState() {
    return {
      cash: 220,
      totalEarned: 220,
      ownedTools: {
        shovel: 1,
        pan: 1,
        pickaxe: 1,
        bucket: 1,
        wrench: 1,
        magnet: 0,
        scanner: 0,
        lantern: 0,
      },
      upgrades: {}, // id -> level
      machineInventory: {
        pipe_straight: 2,
      }, // type -> count owned ready to place
      vault: {}, // resId -> count
      stats: {
        dirtDug: 0,
        itemsWashed: 0,
        itemsSold: 0,
        itemsSmelted: 0,
        gemsFound: 0,
        machinesPlaced: 0,
        maxPressure: 0,
        totalEarned: 220,
        upgradesBought: 0,
        sitesUnlocked: 1,
      },
      contractIndex: 0,
      currentSite: 'riverbank',
      unlockedSites: ['riverbank'],
      sites: {},
      cellDepths: {},
      placedMachines: [],
      // 10.0 Multi-Day Progression
      prestige: 0,
      hydroShards: 0,
      ascensionPerks: {},
      lifetimeEarnings: 220,
      siteStats: {}, // siteId -> { dug, placed }
      monuments: {}, // id -> { donated, completed } or number
    };
  }

  _resolveAutoGfxTier() {
    if (isTouchDevice() || window.innerWidth <= 900) return 'performance';
    const cores = Number(navigator.hardwareConcurrency) || 8;
    const mem = Number(navigator.deviceMemory) || 8;
    if (window.innerWidth < 1440 || cores <= 4 || mem <= 4) return 'balanced';
    return 'ultra';
  }

  _resolveGfxTier(mode) {
    if (mode === 'performance' || mode === 'balanced' || mode === 'ultra') return mode;
    if (this._autoTierOverride && GFX_PRESETS[this._autoTierOverride]) return this._autoTierOverride;
    return this._resolveAutoGfxTier();
  }

  markShadowDirty() {
    this._shadowDirty = true;
  }

  _applyPointLightBudget() {
    const enabled = !!this.gfx?.pointLights;
    if (this._shopLight) this._shopLight.visible = enabled;
    if (this.playerLight) {
      this.playerLight.visible = enabled;
      if (!enabled) this.playerLight.intensity = 0;
    }
    if (this._vehicleLight) {
      this._vehicleLight.visible = enabled;
      if (!enabled) this._vehicleLight.intensity = 0;
    }
    // Toggle extra per-machine lights (keep bright emissive bulbs/glows!)
    for (const m of this.machines.values()) {
      m.group.traverse((o) => {
        if (o.isPointLight) o.visible = enabled;
      });
    }
    // Toggle decor PointLights (foundry, string lights, core beacon)
    for (const grp of Object.values(this.decorGroups || {})) {
      if (grp && typeof grp.traverse === 'function') {
        grp.traverse((o) => {
          if (o.isPointLight) o.visible = enabled;
        });
      }
    }
    // Keep cozy night legible even when mobile PointLights are capped off
    if (this.hemiLight && this.timeOfDay === 2) {
      this.hemiLight.intensity = enabled ? 0.34 : 0.6;
    }
    this._updatePlayerLight();
  }

  _updateMachineShadowLOD() {
    const castAll = this.gfxTier !== 'performance';
    const px = this.player?.x || 0;
    const pz = this.player?.z || 0;
    const maxDistSq = 18 * 18;
    for (const m of this.machines.values()) {
      const dx = m.gx - px;
      const dz = m.gz - pz;
      const shouldCast = castAll || (dx * dx + dz * dz <= maxDistSq);
      if (m._shadowCast !== shouldCast) {
        m._shadowCast = shouldCast;
        m.group.traverse((o) => {
          if (o.isMesh && !o.userData?.noShadow) o.castShadow = shouldCast;
        });
      }
    }
  }

  applyGraphicsQuality(mode = 'auto', { persist = true, silent = false } = {}) {
    const valid = mode === 'performance' || mode === 'balanced' || mode === 'ultra' ? mode : 'auto';
    if (persist) {
      this._autoTierOverride = null;
      try { localStorage.setItem(GFX_STORAGE_KEY, valid); } catch {}
    }
    this.gfxMode = valid;
    this.gfxTier = this._resolveGfxTier(valid);
    this.gfx = GFX_PRESETS[this.gfxTier];
    this._isMobilePerf = this.gfxTier === 'performance';

    // Skip EffectComposer + UnrealBloomPass + OutputPass in Performance (and Balanced on touch!)
    this._useComposer = Boolean(
      this.composer &&
      this.gfx.useComposer &&
      !(this.gfxTier === 'balanced' && isTouchDevice())
    );

    if (this.renderer) {
      const dpr = Math.min(window.devicePixelRatio || 1, this.gfx.maxDpr);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this._useComposer && this.composer) {
        this.composer.setSize(window.innerWidth, window.innerHeight);
        if (this.bloomPass) {
          this.bloomPass.setSize(
            Math.max(1, Math.floor(window.innerWidth * 0.5)),
            Math.max(1, Math.floor(window.innerHeight * 0.5))
          );
        }
      }

      if (this.renderer.shadowMap.type !== this.gfx.shadowType) {
        this.renderer.shadowMap.type = this.gfx.shadowType;
        if (this.sunLight?.shadow?.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      if (this.sunLight && this._currentShadowSize !== this.gfx.shadowMapSize) {
        this._currentShadowSize = this.gfx.shadowMapSize;
        this.sunLight.shadow.mapSize.set(this.gfx.shadowMapSize, this.gfx.shadowMapSize);
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.autoUpdate = this.gfx.shadowAutoUpdate;
      this.renderer.shadowMap.needsUpdate = true;
      this._shadowDirty = false;
      this._shadowTimer = 0;
    }

    // Update castShadow on loose items & machines
    const smallShadows = !!this.gfx.castSmallShadows;
    for (const it of this.items) {
      if (it.mesh) it.mesh.castShadow = smallShadows;
    }
    this._updateMachineShadowLOD();
    this._applyPointLightBudget();

    // Trim loose items cleanly (auto-banking non-dirt ores into Vault so ZERO cash is lost!)
    while (this.items.length > this.gfx.maxLooseItems) {
      const idx = this.items.findIndex((i) => i.resId !== 'dirt');
      const remIdx = idx >= 0 ? idx : 0;
      const old = this.items.splice(remIdx, 1)[0];
      if (old.resId !== 'dirt') {
        this.state.vault[old.resId] = (this.state.vault[old.resId] || 0) + 1;
        this.mp?.notifyVaultDelta(old.resId, 1);
      }
      this.itemGroup.remove(old.mesh);
    }
    // Trim particles & ambient particles & popups to new caps
    while (this.particles.length > this.gfx.maxParticles) {
      const p = this.particles.pop();
      if (p?.mesh) this.particleGroup.remove(p.mesh);
    }
    while (this._ambParticles && this._ambParticles.length > this.gfx.maxAmbParticles) {
      const p = this._ambParticles.pop();
      if (p?.mesh) this.particleGroup.remove(p.mesh);
    }
    while (this.popups.length > this.gfx.maxPopups) {
      const p = this.popups.shift();
      p?.el?.remove();
    }

    this.ui?.syncGfxUI?.(this);
    if (!silent) {
      this.ui?.toast?.(`Graphics: ${this.gfx.label}${this.gfxMode === 'auto' ? ' (Auto)' : ''}`, 'aqua');
    }
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !this._isMobilePerf, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.gfx.maxDpr));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.gfx.shadowType;
    this.renderer.shadowMap.autoUpdate = this.gfx.shadowAutoUpdate;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88c9f0);
    this.scene.fog = new THREE.FogExp2(0x9bd2f2, 0.0095);

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 320);
    this.scene.add(this.camera);

    // PMREM IBL & HDR Bloom (preserved from PR #38/#40)
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.pmrem.compileEquirectangularShader();
    this._envRT = null;
    this.composer = null;
    this.bloomPass = null;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(window.innerWidth * 0.5)), Math.max(1, Math.floor(window.innerHeight * 0.5))),
        0.28,
        0.38,
        0.88
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch (err) {
      console.warn('Bloom fallback to direct render:', err);
      this.composer = null;
    }

    this.tex = createTextures();
    this.mats = createSharedMaterials(this.tex);
    this._texLoader = new THREE.TextureLoader();
    this._hdrEnvRT = null;
    this._hdrBgTex = null;
    try {
      new RGBELoader().load('./pbr/sky_day.hdr', (hdrTex) => {
        hdrTex.mapping = THREE.EquirectangularReflectionMapping;
        this._hdrBgTex = hdrTex;
        this._hdrEnvRT = this.pmrem.fromEquirectangular(hdrTex);
        const site = this.getCurrentSite();
        if (this.timeOfDay === 0 && site.useHdrDay) {
          this.scene.environment = this._hdrEnvRT.texture;
          this.scene.background = hdrTex;
          if (this.skyDome) this.skyDome.visible = false;
        }
      });
    } catch (_) {}

    this.terrainGroup = new THREE.Group();
    this.machineGroup = new THREE.Group();
    this.itemGroup = new THREE.Group();
    this.particleGroup = new THREE.Group();
    this.veinGroup = new THREE.Group();
    this.scene.add(this.terrainGroup, this.veinGroup, this.machineGroup, this.itemGroup, this.particleGroup);
  }

  _applyRealPBR(mat, name, rx = 1, ry = 1, normalScale = 0.85) {
    if (!this._texLoader) return;
    const prep = (t, isColor) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = this._isMobilePerf ? 2 : 4;
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      return t;
    };
    this._texLoader.load(`./pbr/${name}_diff.jpg`, (t) => { mat.map = prep(t, true); mat.needsUpdate = true; });
    this._texLoader.load(`./pbr/${name}_nor.jpg`, (t) => { mat.normalMap = prep(t, false); mat.normalScale = new THREE.Vector2(normalScale, normalScale); mat.needsUpdate = true; });
    this._texLoader.load(`./pbr/${name}_rough.jpg`, (t) => { mat.roughnessMap = prep(t, false); mat.roughness = 1; mat.needsUpdate = true; });
  }

  _rebuildEnvMap() {
    if (!this.pmrem || !this.skyMat) return;
    const tmp = new THREE.Scene();
    tmp.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), this.skyMat));
    if (this._envRT) this._envRT.dispose();
    this._envRT = this.pmrem.fromScene(tmp, 0.04);
    this.scene.environment = this._envRT.texture;
  }

  _buildSkyAndLights() {
    this.hemiLight = new THREE.HemisphereLight(0xd9f2ff, 0x5c7a45, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.85);
    this.sunLight.position.set(28, 42, 22);
    this.sunLight.castShadow = true;
    const initShadowSz = this.gfx?.shadowMapSize || 2048;
    this.sunLight.shadow.mapSize.set(initShadowSz, initShadowSz);
    this._currentShadowSize = initShadowSz;
    this.sunLight.shadow.camera.left = -36;
    this.sunLight.shadow.camera.right = 36;
    this.sunLight.shadow.camera.top = 36;
    this.sunLight.shadow.camera.bottom = -36;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 110;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);

    // Sun visual orb
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3b8 })
    );
    this.sunMesh.position.set(56, 68, 42);
    this.scene.add(this.sunMesh);

    // Procedural PBR Sky Dome (clouds, sun glow & night stars — preserved from PR #38/#40)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uZenith: { value: new THREE.Color(0x2868e8) },
        uHorizon: { value: new THREE.Color(0xc4e0f0) },
        uSunDir: { value: new THREE.Vector3(28, 42, 22).normalize() },
        uSunCol: { value: new THREE.Color(0xfff4d6) },
        uNight: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime, uNight;
        uniform vec3 uZenith, uHorizon, uSunDir, uSunCol;
        varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
        }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
          return v;
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = pow(clamp(d.y, 0.0, 1.0), 0.58);
          vec3 col = mix(uHorizon, uZenith, h);
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunCol * pow(sunDot, 220.0) * (1.8 * (1.0 - uNight));
          col += uSunCol * pow(sunDot, 10.0) * (0.28 * (1.0 - uNight));
          if (d.y > 0.02) {
            vec2 uv = d.xz / (d.y + 0.16) * 1.4 + vec2(uTime * 0.008, uTime * 0.003);
            float cl = smoothstep(0.49, 0.78, fbm(uv));
            vec3 cCol = mix(uHorizon * 1.05, vec3(1.0, 0.97, 0.92), 0.5 + 0.35 * (1.0 - uNight));
            col = mix(col, cCol, cl * smoothstep(0.02, 0.22, d.y) * (0.58 - uNight * 0.35));
          }
          if (uNight > 0.2 && d.y > 0.05) {
            float st = pow(hash(floor(d.xz / (d.y + 0.05) * 90.0)), 42.0);
            col += vec3(1.0, 0.96, 0.9) * st * uNight * 1.4;
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(260, 28, 18), this.skyMat);
    this.scene.add(this.skyDome);
    this._rebuildEnvMap();

    // Fluffy stylized clouds
    this.clouds = [];
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 + Math.random() * 1.8, 1), cloudMat);
        puff.position.set((j - 1) * 2.5, Math.random() * 0.8, (Math.random() - 0.5) * 1.5);
        puff.scale.y = 0.58;
        c.add(puff);
      }
      c.position.set((Math.random() - 0.5) * 120, 26 + Math.random() * 10, (Math.random() - 0.5) * 110);
      this.scene.add(c);
      this.clouds.push(c);
    }

    // Headlamp / lantern attached to camera
    this.playerLight = new THREE.PointLight(0xffe8a3, 0, 18, 1.5);
    this.camera.add(this.playerLight);
  }

  _buildEnvironment() {
    const grassMat = new THREE.MeshStandardMaterial({ map: this.tex.grass, roughness: 0.94 });
    this._applyRealPBR(grassMat, 'grass', 10, 10, 0.9);
    this._envGroundMat = grassMat;

    // Large surrounding ground plane with cutout visual (we place strips around the dig pit & river)
    const makeStrip = (w, d, x, z, y = -0.5, mat = grassMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.scene.add(m);
      return m;
    };

    // Dig pit sits x in [-edge, edge], z in [-edge, edge] (scales 11x11 up to 21x21!)
    this._envSouthBank = makeStrip(140, 60, 0, 41, -0.5);
    this._envWestBank = makeStrip(60, 22, -41, 0, -0.5);
    this._envEastBank = makeStrip(60, 22, 41, 0, -0.5);
    this._envNorthBank = makeStrip(140, 50, 0, -44, -0.5);

    // Riverbed under water
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3b6070, roughness: 0.95 });
    this._envRiverBed = makeStrip(140, 10, 0, -15, -2.0, bedMat);

    // Animated river surface
    this.waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 8.8),
      new THREE.MeshStandardMaterial({
        map: this.tex.water,
        color: 0x2ec0e8,
        roughness: 0.14,
        metalness: 0.18,
        transparent: true,
        opacity: 0.84,
      })
    );
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, -0.35, -15);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Shoreline foam trim along the claim side
    const foamMat = new THREE.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0.55 });
    this._envFoam = new THREE.Mesh(new THREE.PlaneGeometry(120, 0.7), foamMat);
    this._envFoam.rotation.x = -Math.PI / 2;
    this._envFoam.position.set(0, -0.32, -10.95);
    this.scene.add(this._envFoam);

    // Wooden dock deck jutting slightly toward river for easy panning & intake placement
    const dockMat = new THREE.MeshStandardMaterial({ map: this.tex.wood, roughness: 0.88 });
    this._envDock = new THREE.Mesh(new THREE.BoxGeometry(6, 0.28, 3.2), dockMat);
    this._envDock.position.set(0, -0.05, -11.6);
    this._envDock.receiveShadow = true;
    this._envDock.castShadow = true;
    this.scene.add(this._envDock);

    // River side wooden bridge leading north
    this._envBridge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 10.5), dockMat);
    this._envBridge.position.set(17, 0.18, -15);
    this._envBridge.castShadow = true;
    this._envBridge.receiveShadow = true;
    this.scene.add(this._envBridge);
    this._envBridgeRails = [];
    for (const sx of [15.0, 19.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 10.5), dockMat);
      rail.position.set(sx, 0.68, -15);
      rail.castShadow = true;
      this.scene.add(rail);
      this._envBridgeRails.push({ mesh: rail, offsetX: sx - 17 });
    }

    // Surrounding stylized hills / boulders
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x767f87, roughness: 0.9 });
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x4b8744, roughness: 0.95 });
    this._hillMat = hillMat;
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 44 + (i % 3) * 8;
      const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(9 + (i % 4) * 3, 1), hillMat);
      hill.position.set(Math.cos(ang) * dist, -2, Math.sin(ang) * dist);
      hill.scale.y = 0.72 + (i % 2) * 0.28;
      hill.receiveShadow = true;
      this.scene.add(hill);
    }

    // Pine forest trees
    const treePositions = [
      [-18, -4], [-22, 6], [-16, 15], [-25, -24], [-10, -25], [2, -26],
      [14, -27], [28, -24], [30, -8], [32, 4], [28, 16], [12, 22],
      [-4, 21], [-18, 22], [-27, 14], [-30, -1],
    ];
    for (const [tx, tz] of treePositions) {
      const t = createTree(0.85 + Math.random() * 0.55);
      t.position.set(tx, 0, tz);
      this.scene.add(t);
    }

    // Decorative boulders near river & corners
    for (const [rx, rz, rs] of [[-12.5, -10.5, 1.0], [11.8, -10.2, 0.9], [-14, 12.5, 1.2], [11.5, 13, 0.8]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), rockMat);
      rock.position.set(rx, rs * 0.35, rz);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
    }

    // Deep bedrock floor under entire pit so you never see void even at depth 12
    this._envFloorBed = new THREE.Mesh(
      new THREE.BoxGeometry(24, 1.5, 24),
      new THREE.MeshStandardMaterial({ map: this.tex.core, roughness: 0.9 })
    );
    this._envFloorBed.position.set(0, -10.5, 0);
    this._envFloorBed.receiveShadow = true;
    this.scene.add(this._envFloorBed);

    // Pit outer retaining walls (scaled dynamically per site!)
    const wallMat = new THREE.MeshStandardMaterial({ map: this.tex.slate, roughness: 0.9 });
    this._applyRealPBR(wallMat, 'slate', 4, 2, 1.0);
    this._wallMat = wallMat;
    this._envWalls = {};
    const makeWall = (w, h, d, x, y, z) => {
      const wm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wm.position.set(x, y, z);
      wm.receiveShadow = true;
      this.scene.add(wm);
      return wm;
    };
    this._envWalls.north = makeWall(24, 9.6, 1.2, 0, -4.8, -11.6);
    this._envWalls.south = makeWall(24, 9.6, 1.2, 0, -4.8, 11.6);
    this._envWalls.west = makeWall(1.2, 9.6, 24, -11.6, -4.8, 0);
    this._envWalls.east = makeWall(1.2, 9.6, 24, 11.6, -4.8, 0);

    // Cobblestone Town Plaza
    const plazaMat = new THREE.MeshStandardMaterial({ map: this.tex.cobble, roughness: 0.88 });
    this._applyRealPBR(plazaMat, 'cobble', 4, 5, 0.9);
    this._envPlaza = new THREE.Mesh(
      new THREE.BoxGeometry(13, 0.2, 17),
      plazaMat
    );
    this._envPlaza.position.set(18.6, 0.04, -0.5);
    this._envPlaza.receiveShadow = true;
    this.scene.add(this._envPlaza);

    // Subtle wooden claim boundary posts
    const postMat = this.mats.wood;
    this._envPosts = [];
    for (const px of [-1, 1]) {
      for (const pz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.45), postMat);
        post.position.set(px * 11, 0.8, pz * 11);
        post.castShadow = true;
        this.scene.add(post);
        this._envPosts.push({ mesh: post, sx: px, sz: pz });
      }
    }
  }

  _layerMat(depth) {
    if (depth <= 0) return this._matGrassTop;
    if (depth === 1) return this._matDirt;
    if (depth <= 3) return this._matClay;
    if (depth <= 5) return this._matSlate;
    return this._matCore;
  }

  _buildDigGrid() {
    this._matGrassTop = new THREE.MeshStandardMaterial({ map: this.tex.grass, roughness: 0.94 });
    this._matDirt = new THREE.MeshStandardMaterial({ map: this.tex.dirt, roughness: 0.95 });
    this._matClay = new THREE.MeshStandardMaterial({ map: this.tex.clay, roughness: 0.92 });
    this._matSlate = new THREE.MeshStandardMaterial({ map: this.tex.slate, roughness: 0.85 });
    this._matCore = new THREE.MeshStandardMaterial({ map: this.tex.core, roughness: 0.72, emissive: 0x1e1b4b, emissiveIntensity: 0.25 });
    this._applyRealPBR(this._matGrassTop, 'grass', 1, 1, 0.85);
    this._applyRealPBR(this._matDirt, 'dirt', 1, 1, 0.95);
    this._applyRealPBR(this._matClay, 'clay', 1, 1, 0.95);
    this._applyRealPBR(this._matSlate, 'slate', 1, 1, 1.0);

    const blockGeo = new THREE.BoxGeometry(CELL - 0.02, 7.0, CELL - 0.02);
    this._blockGeo = blockGeo;
    this._currentGridHalf = -1;
    this._rebuildDigGridForSite(this.getCurrentSite());
  }

  // 9.7 Single source of truth for progressively BIGGER dig site bounds (11x11 -> 21x21!)
  getPitBounds(site = null) {
    const s = site || this.getCurrentSite();
    const half = Math.max(5, Math.min(10, Number(s?.gridHalf) || 5));
    const edge = half * CELL + 1; // 11, 13, 15, 17, 19, 21
    const eastOffset = edge - 11;
    return {
      half,
      edge,
      eastOffset,
      northShift: 11 - edge,
      riverZ: -edge - 4,
      intakeZ: -half * CELL,
    };
  }

  _layoutWorldForSite(site) {
    const b = this.getPitBounds(site);
    const e = b.edge;
    const span = e * 2;
    if (this._envSouthBank) this._envSouthBank.position.set(0, -0.5, e + 30);
    if (this._envWestBank) {
      this._envWestBank.position.set(-e - 30, -0.5, 0);
      this._envWestBank.scale.z = span / 22;
    }
    if (this._envEastBank) {
      this._envEastBank.position.set(e + 30, -0.5, 0);
      this._envEastBank.scale.z = span / 22;
    }
    if (this._envNorthBank) this._envNorthBank.position.set(0, -0.5, -e - 33);
    if (this._envRiverBed) this._envRiverBed.position.set(0, -2.0, -e - 4);
    if (this.waterMesh) this.waterMesh.position.set(0, -0.35, -e - 4);
    if (this._envFoam) this._envFoam.position.set(0, -0.32, -e + 0.05);
    if (this._envDock) this._envDock.position.set(0, -0.05, -e - 0.6);
    if (this._envBridge) this._envBridge.position.set(17 + b.eastOffset, 0.18, -e - 4);
    if (this._envBridgeRails) {
      for (const r of this._envBridgeRails) {
        r.mesh.position.set(17 + b.eastOffset + r.offsetX, 0.68, -e - 4);
      }
    }
    if (this._envFloorBed) {
      this._envFloorBed.scale.set((span + 2) / 24, 1, (span + 2) / 24);
    }
    if (this._envWalls?.north) {
      const ws = (span + 2) / 24;
      this._envWalls.north.position.set(0, -4.8, -e - 0.6);
      this._envWalls.north.scale.x = ws;
      this._envWalls.south.position.set(0, -4.8, e + 0.6);
      this._envWalls.south.scale.x = ws;
      this._envWalls.west.position.set(-e - 0.6, -4.8, 0);
      this._envWalls.west.scale.z = ws;
      this._envWalls.east.position.set(e + 0.6, -4.8, 0);
      this._envWalls.east.scale.z = ws;
    }
    if (this._envPlaza) this._envPlaza.position.set(18.6 + b.eastOffset, 0.04, -0.5);
    if (this._envPosts) {
      for (const p of this._envPosts) p.mesh.position.set(p.sx * e, 0.8, p.sz * e);
    }
    if (this._townShopGroup) this._townShopGroup.position.set(18.5 + b.eastOffset, 0.1, -4.5);
    if (this._townSellGroup) this._townSellGroup.position.set(17.5 + b.eastOffset, 0.1, 2.5);
    if (this.shopPos) this.shopPos.set(18.5 + b.eastOffset, 1.0, -3.5);
    if (this.sellPos) this.sellPos.set(17.5 + b.eastOffset, 0.8, 2.5);
    if (this._signShop) this._signShop.position.set(18.5 + b.eastOffset, 4.3, -3.8);
    if (this._signSell) this._signSell.position.set(17.5 + b.eastOffset, 3.4, 2.5);
    if (this._signWash) this._signWash.position.set(0, 2.2, -e - 0.4);
  }

  _rebuildDigGridForSite(site) {
    const b = this.getPitBounds(site);
    this._layoutWorldForSite(site);
    if (this._currentGridHalf === b.half && this.cells.size > 0) return;
    this._currentGridHalf = b.half;

    while (this.terrainGroup.children.length) this.terrainGroup.remove(this.terrainGroup.children[0]);
    while (this.veinGroup.children.length) this.veinGroup.remove(this.veinGroup.children[0]);
    this.cells.clear();

    const blockGeo = this._blockGeo;
    for (let ix = -b.half; ix <= b.half; ix++) {
      for (let iz = -b.half; iz <= b.half; iz++) {
        const gx = ix * CELL;
        const gz = iz * CELL;
        const key = `${gx},${gz}`;

        const distCenter = Math.hypot(ix, iz);
        const startDepth = distCenter < 1.2 ? 1 : 0;

        const mesh = new THREE.Mesh(blockGeo, this._layerMat(startDepth));
        const topY = -startDepth * 0.75;
        mesh.position.set(gx, topY - 3.5, gz);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        mesh.userData = { isTerrain: true, key, gx, gz };
        this.terrainGroup.add(mesh);

        let veinMesh = null;
        let veinTier = 0;
        if (Math.random() < 0.22) {
          veinTier = Math.random() < 0.22 ? 2 : 1;
          const color = veinTier === 2 ? 0x38d6f5 : 0xffc83b;
          veinMesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.28, 0),
            new THREE.MeshStandardMaterial({
              color, metalness: 0.65, roughness: 0.2,
              emissive: color, emissiveIntensity: 0.35,
            })
          );
          veinMesh.position.set(gx + (Math.random() - 0.5) * 0.9, topY + 0.05, gz + (Math.random() - 0.5) * 0.9);
          veinMesh.userData = { isVein: true, key };
          this.veinGroup.add(veinMesh);
        }

        this.cells.set(key, { gx, gz, depth: startDepth, hp: 0, mesh, veinMesh, veinTier });
      }
    }
  }

  _buildTownAndStations() {
    // 1. Hydro Depot Shop Stall (sleek rounded timber & brass market pavilion)
    const shop = new THREE.Group();
    shop.position.set(18.5, 0.1, -4.5);

    const floorPad = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.65, 0.16, 12), this.mats.darkIron);
    floorPad.scale.set(1.0, 1, 0.72);
    floorPad.position.set(0, 0.08, -0.2);

    const counter = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.75, 1.04, 12), this.mats.wood);
    counter.scale.set(1.0, 1, 0.38);
    counter.position.set(0, 0.6, 0.1);
    const counterTop = new THREE.Mesh(new THREE.CylinderGeometry(2.74, 2.74, 0.14, 12), this.mats.brass);
    counterTop.scale.set(1.0, 1, 0.42);
    counterTop.position.set(0, 1.15, 0.1);

    const backWall = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.7, 2.8, 12, 1, true, Math.PI * 0.5, Math.PI), this.mats.woodDouble);
    backWall.scale.set(1.0, 1, 0.46);
    backWall.position.set(0, 1.5, -1.05);
    const backArchTrim = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.11, 7, 18, Math.PI), this.mats.brass);
    backArchTrim.position.set(0, 2.15, -1.1);
    backArchTrim.scale.set(1.0, 0.48, 1);

    // Rounded cylindrical lantern posts with brass shoes & bracket arms
    const lanternMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 1.8 });
    for (const sx of [-2.42, 2.42]) {
      const shoe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.26, 10), this.mats.brass);
      shoe.position.set(sx, 0.2, 0.86);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.135, 2.95, 10), this.mats.darkIron);
      post.position.set(sx, 1.65, 0.86);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), this.mats.brass);
      cap.position.set(sx, 3.12, 0.86);
      const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.46, 6), this.mats.brass);
      bracket.rotation.z = Math.PI / 2;
      bracket.position.set(sx + (sx < 0 ? 0.24 : -0.24), 2.86, 0.86);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), this.mats.brass);
      lCap.position.set(sx + (sx < 0 ? 0.44 : -0.44), 2.74, 0.86);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), lanternMat);
      lantern.position.set(sx + (sx < 0 ? 0.44 : -0.44), 2.54, 0.86);
      shop.add(shoe, post, cap, bracket, lCap, lantern);
    }

    // Curved arched striped awning arching overhead with rolled brass front valance bar
    const awningMat = new THREE.MeshStandardMaterial({ map: this.tex.awning, roughness: 0.68, side: THREE.DoubleSide });
    const awningGeo = new THREE.CylinderGeometry(2.15, 2.15, 5.75, 16, 1, true, -Math.PI * 0.4, Math.PI * 0.8);
    awningGeo.rotateZ(Math.PI / 2);
    awningGeo.rotateX(-Math.PI / 2);
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.scale.set(1.0, 0.48, 0.85);
    awning.position.set(0, 2.38, -0.1);
    const valanceBar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 5.85, 10), this.mats.brass);
    valanceBar.rotation.z = Math.PI / 2;
    valanceBar.position.set(0, 2.7, 1.64);

    const shopLight = new THREE.PointLight(0xffd27a, 12, 12, 1.5);
    shopLight.position.set(0, 2.6, 1.2);
    shopLight.visible = !!this.gfx?.pointLights;
    this._shopLight = shopLight;
    const awningBackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 5.85, 10), this.mats.brass);
    awningBackBar.rotation.z = Math.PI / 2;
    awningBackBar.position.set(0, 2.7, -1.84);
    shop.add(floorPad, counter, counterTop, backWall, backArchTrim, awning, valanceBar, awningBackBar, shopLight);
    shop.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.station = 'shop'; } });
    this.scene.add(shop);
    this._townShopGroup = shop;
    this.shopPos = new THREE.Vector3(18.5, 1.0, -3.5);

    // 2. Trading Post Sell Scale (sleek circular brass & iron scale pedestal)
    const sell = new THREE.Group();
    sell.position.set(17.5, 0.1, 2.5);
    const padOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.22, 0.24, 18), this.mats.darkIron);
    padOuter.position.y = 0.12;
    const padTrim = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.09, 8, 22), this.mats.brass);
    padTrim.rotation.x = Math.PI / 2;
    padTrim.position.y = 0.26;
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.1, 10, 24), this.mats.gold);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.34;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.32, 1.32, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.75, transparent: true, opacity: 0.72 })
    );
    beacon.position.y = 0.3;

    // Ornate arched brass balance-scale frame crowning the rear edge
    const scalePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.35, 10), this.mats.brass);
    scalePillar.position.set(0, 1.35, -1.55);
    const scaleFinial = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), this.mats.gold);
    scaleFinial.position.set(0, 2.6, -1.55);
    const scaleBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.1, 8), this.mats.gold);
    scaleBeam.rotation.z = Math.PI / 2;
    scaleBeam.position.set(0, 2.38, -1.55);
    for (const sx of [-0.96, 0.96]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.65, 6), this.mats.darkIron);
      chain.position.set(sx, 2.04, -1.55);
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 0.1, 12), this.mats.brass);
      pan.position.set(sx, 1.72, -1.55);
      sell.add(chain, pan);
    }

    const spinCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.12, 22), this.mats.gold);
    spinCoin.rotation.x = Math.PI / 2;
    spinCoin.position.y = 1.95;
    const coinHalo = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.04, 7, 22), this.mats.brass);
    coinHalo.position.y = 1.95;
    coinHalo.rotation.x = Math.PI * 0.18;
    sell.add(padOuter, padTrim, goldRing, beacon, scalePillar, scaleFinial, scaleBeam, spinCoin, coinHalo);
    sell.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.station = 'sell'; } });
    this.scene.add(sell);
    this._townSellGroup = sell;
    this.sellCoin = spinCoin;
    this.sellPos = new THREE.Vector3(17.5, 0.8, 2.5);

    // Floating crisp world labels on sprites
    this._signShop = this._addWorldSign('HYDRO DEPOT [E]', 18.5, 4.4, -3.8, '#38d6f5');
    this._signSell = this._addWorldSign('SELL SCALE [E]', 17.5, 3.5, 2.5, '#ffe07d');
    this._signWash = this._addWorldSign('WASH PAN AT RIVER', 0, 2.2, -11.4, '#7dd3fc');
  }

  _addWorldSign(text, x, y, z, color = '#fff') {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 110;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(14, 20, 28, 0.82)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 492, 90, 24);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 42px Fredoka, Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 56);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(4.2, 0.9, 1);
    sprite.position.set(x, y, z);
    this.scene.add(sprite);
    return sprite;
  }

  _buildPlayerAvatar() {
    const g = new THREE.Group();
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.25 });
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55, metalness: 0.12 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.78 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x38d6f5, emissive: 0x0ea5e9, emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.12,
    });

    // Capsule legs & rounded boots
    for (const sx of [-0.15, 0.15]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.36, 4, 8), legMat);
      leg.position.set(sx, 0.36, 0);
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.09, 4, 8), bootMat);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(sx, 0.1, 0.05);
      g.add(leg, boot);
    }

    // Rounded capsule torso, brass belt & rounded shoulders/arms
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.42, 6, 12), torsoMat);
    torso.scale.set(1.16, 1, 0.74);
    torso.position.y = 1.06;
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.048, 6, 14), this.mats.brass);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.18, 0.8, 1);
    belt.position.y = 0.79;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 5, 14), this.mats.cloutium);
    strap.rotation.x = Math.PI / 2;
    strap.scale.set(1.14, 0.78, 1);
    strap.position.y = 1.05;
    for (const sx of [-0.39, 0.39]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.38, 4, 8), torsoMat);
      arm.position.set(sx, 1.02, 0.02);
      arm.rotation.z = sx < 0 ? 0.14 : -0.14;
      g.add(arm);
    }

    // Sculpted head + sleek curved visor
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), skinMat);
    head.position.y = 1.72;
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12, 1, true, -0.78, 1.56), visorMat);
    visor.position.set(0, 1.74, 0.01);

    // Rounded hard hat w/ curved brim, top ridge crest & brass headlamp
    const hatDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.mats.gold
    );
    hatDome.position.y = 1.82;
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.046, 6, 16), this.mats.gold);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.scale.set(1.04, 1.2, 0.65);
    hatBrim.position.set(0, 1.83, 0.04);
    const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 4, 8), this.mats.brass);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 2.09, -0.02);
    const lampFrame = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.09, 10), this.mats.darkIron);
    lampFrame.rotation.x = Math.PI / 2;
    lampFrame.position.set(0, 1.98, 0.28);
    const lampLens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), this.mats.lampBulb);
    lampLens.position.set(0, 1.98, 0.32);

    // Rounded pressurized miner backpack w/ dual mini canisters
    const pack = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 5, 10), this.mats.brass);
    pack.scale.set(1.15, 1, 0.66);
    pack.position.set(0, 1.08, -0.28);
    for (const sx of [-0.14, 0.14]) {
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.3, 4, 8), this.mats.darkIron);
      tank.position.set(sx, 1.1, -0.35);
      g.add(tank);
    }

    g.add(torso, belt, strap, head, visor, hatDome, hatBrim, crest, lampFrame, lampLens, pack);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    g.visible = false;
    this.avatar = g;
    this.scene.add(g);
  }

  _buildViewTool() {
    this.toolAnchor = new THREE.Group();
    this.toolAnchor.position.set(0.48, -0.4, -0.68);
    this.camera.add(this.toolAnchor);
    this.heldItemAnchor = new THREE.Group();
    this.heldItemAnchor.position.set(0, -0.34, -0.82);
    this.camera.add(this.heldItemAnchor);
  }

  _refreshViewTool() {
    while (this.toolAnchor.children.length) this.toolAnchor.remove(this.toolAnchor.children[0]);
    const slot = this.hotbarSlots[this.selectedHotbar];
    if (!slot || slot.kind !== 'tool' || this.cameraMode !== 'fp') return;
    const lvl = this.state.ownedTools[slot.id] || 1;
    const mesh = createViewTool(slot.id, lvl, this.mats);
    this.toolAnchor.add(mesh);
  }

  _buildGhostPreview() {
    this.ghostGroup = new THREE.Group();
    this.ghostGroup.visible = false;
    this.scene.add(this.ghostGroup);
    this._ghostType = null;
    this._ghostValid = null;
    this._ghostValidMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45, wireframe: false });
    this._ghostBadMat = new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.48, wireframe: false });
    this._particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this._particleMats = new Map();

    // 9.7 3D Snap-Link Guides (cyan connectors to adjacent compatible water nodes / belts)
    this._snapGuideGroup = new THREE.Group();
    this._snapGuideGroup.name = 'hydro-snap-guides';
    this._snapGuideGroup.visible = false;
    this._snapMatWater = new THREE.MeshBasicMaterial({ color: 0x38d6f5, transparent: true, opacity: 0.85 });
    this._snapMatBelt = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88 });
    this._snapBarGeo = new THREE.BoxGeometry(0.18, 0.12, 1.9);
    this._snapNodeGeo = new THREE.OctahedronGeometry(0.22, 0);
    this._snapBars = [];
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(this._snapBarGeo, this._snapMatWater);
      const orb = new THREE.Mesh(this._snapNodeGeo, this._snapMatWater);
      const holder = new THREE.Group();
      holder.visible = false;
      holder.add(bar, orb);
      this._snapGuideGroup.add(holder);
      this._snapBars.push({ holder, bar, orb });
    }
    this.scene.add(this._snapGuideGroup);

    // 9.7 Directional Forward Arrow Beam on belts / drills / intakes / sorters / hoppers
    this._dirArrowGroup = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x38d6f5, transparent: true, opacity: 0.9, depthWrite: false });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 1.05), arrowMat);
    shaft.position.set(0, 1.25, 0.55);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 6), arrowMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 1.25, 1.28);
    this._dirArrowGroup.add(shaft, tip);
    this._dirArrowGroup.visible = false;
    this._dirArrowMat = arrowMat;
    this.ghostGroup.add(this._dirArrowGroup);

    // 9.7 Pooled ambient factory particle list (separate from burst particles for tight FPS cap)
    this._ambParticles = [];
    this._ambPoolGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    this._ambPoolMats = {
      ember: new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.9 }),
      mist: new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.55 }),
      spark: new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }),
    };
  }

  _updateGhostMesh(machineType) {
    if (this._ghostType === machineType) return;
    while (this.ghostGroup.children.length) this.ghostGroup.remove(this.ghostGroup.children[0]);
    this._ghostType = machineType;
    this._ghostValid = null;
    if (!machineType) return;
    const { group } = createMachineMesh(machineType, this.mats, this.tex, this.state.upgrades.upg_pipe_copper || 0);
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.material = this._ghostValidMat;
      }
      if (o.isLight) o.intensity = 0;
    });
    this.ghostGroup.add(group);
    if (this._dirArrowGroup) {
      this.ghostGroup.add(this._dirArrowGroup);
    }
  }

  _placeStarterSetup() {
    // Give the player a free Crucible Furnace right on the claim border so smelting is immediately discoverable!
    this._spawnMachine('crucible', 12, 4, 3, true);
    // Drop 3 glittering starter gold/copper nuggets near the pit edge for instant delight
    this._spawnItem('copper', -1.2, 0.9, -2.2);
    this._spawnItem('gold', 0.8, 1.0, -1.6);
    this._spawnItem('iron', 0.1, 0.9, -3.2);
  }

  // ==================== PUBLIC API FOR UI ====================
  startNewGame() {
    this.sound.unlock();
    this.running = true;
    this.ui.hideStartOverlay();
    this._requestPointerLock();
    this.ui.toast('Welcome to your claim! Move mouse to look, click to dig!', 'aqua');
  }

  continueGame() {
    this.sound.unlock();
    this.loadGame();
    this.running = true;
    this.ui.hideStartOverlay();
    this._requestPointerLock();
    this.ui.toast('Save loaded — happy digging!', 'gold');
  }

  tryHotResume() {
    let raw = null;
    try {
      raw = sessionStorage.getItem('hydro_hot_resume_v1');
      if (!raw) return false;
      sessionStorage.removeItem('hydro_hot_resume_v1');
    } catch (_) {
      return false;
    }
    let snap = null;
    try {
      snap = JSON.parse(raw);
    } catch (_) {
      return false;
    }
    if (!snap || typeof snap !== 'object') return false;
    const ageMs = Date.now() - Number(snap.ts || 0);
    if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= 30_000) return false;
    if (!snap.running) return false;

    try {
      if (localStorage.getItem(SAVE_KEY)) {
        this.loadGame();
      }
      if (snap.site && typeof snap.site === 'string' && snap.site !== this.state?.currentSite) {
        if (typeof this.switchSite === 'function') this.switchSite(snap.site, { silent: true });
      }
      const b = this.getPitBounds();
      if (Number.isFinite(snap.x)) this.player.x = Math.max(-b.edge - 16, Math.min(b.edge + 20, snap.x));
      if (Number.isFinite(snap.y)) this.player.y = Math.max(-12, Math.min(40, snap.y));
      if (Number.isFinite(snap.z)) this.player.z = Math.max(-b.edge - 7.2, Math.min(b.edge + 13, snap.z));
      if (Number.isFinite(snap.yaw)) this.player.yaw = snap.yaw;
      if (Number.isFinite(snap.pitch)) this.player.pitch = Math.max(-1.28, Math.min(1.15, snap.pitch));
      if (snap.cameraMode === 'fp' || snap.cameraMode === 'tp') {
        this.cameraMode = snap.cameraMode;
        const lbl = document.getElementById('cam-label');
        if (lbl) lbl.textContent = this.cameraMode === 'fp' ? '1st Person' : '3rd Person';
      }
      this.running = true;
      this.ui.hideStartOverlay();
      if (snap.autoMine) this.setAutoMine(true, { silent: true });
      this.ui.syncAll(this);
      this.ui.toast('✨ Updated live — right where you left off!', 'aqua');
      return true;
    } catch (_) {
      return false;
    }
  }

  _requestPointerLock() {
    try {
      if (this.canvas.requestPointerLock && document.pointerLockElement !== this.canvas) {
        const res = this.canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch (_) {
      // Fallback free-hover mouse look handles environments without pointer lock
    }
  }

  setModalOpen(open) {
    this.modalOpen = open;
    if (open) {
      if (this.autoMine) this.setAutoMine(false, { silent: true });
      this.ui?.setNotificationsOpen?.(false);
      this._cursorX = null;
      this._cursorInCanvas = false;
      this.hasLastMouse = false;
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock();
      }
    }
  }

  _syncAutoMineButtons() {
    const active = Boolean(this.autoMine);
    const btn = document.getElementById('btn-automine');
    if (btn) {
      btn.classList.toggle('automine-active', active);
      btn.setAttribute('aria-pressed', String(active));
      const lbl = document.getElementById('automine-label');
      if (lbl) lbl.textContent = active ? '⚡ Auto-Mine ON' : '⚡ Auto-Mine';
    }
    const touchBtn = document.getElementById('touch-automine-btn');
    if (touchBtn) {
      touchBtn.classList.toggle('automine-active', active);
      touchBtn.setAttribute('aria-pressed', String(active));
    }
  }

  setAutoMine(enabled, { silent = false } = {}) {
    const next = Boolean(enabled);
    if (this.autoMine === next) return;
    this.autoMine = next;
    this._syncAutoMineButtons();
    if (!silent) {
      this.ui?.toast?.(
        next ? '⚡ Auto-Mine ON (Z) — swings on exact cooldown!' : 'Auto-Mine OFF',
        next ? 'aqua' : ''
      );
    }
  }

  toggleAutoMine() {
    if (!this.running || this.modalOpen) return;
    this.sound.unlock();
    this.setAutoMine(!this.autoMine);
  }

  toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'fp' ? 'tp' : 'fp';
    this.avatar.visible = this.cameraMode === 'tp';
    this._refreshViewTool();
    this.ui.syncCameraLabel(this.cameraMode);
    this.ui.toast(
      this.cameraMode === 'tp' ? 'Builder View (3rd Person)' : 'Prospector View (1st Person)',
      'aqua'
    );
  }

  cycleTimeOfDay() {
    this.timeOfDay = (this.timeOfDay + 1) % 3;
    const site = this.getCurrentSite();
    if (this.timeOfDay === 0) {
      this.scene.background = new THREE.Color(site.palette.skyBg);
      this.scene.fog.color.setHex(site.palette.fogColor);
      this.scene.fog.density = site.palette.fogDensity || 0.0095;
      this.sunLight.color.setHex(0xfff4d6);
      this.sunLight.intensity = 1.85;
      this.hemiLight.intensity = 0.92;
      this.sunLight.position.set(28, 42, 22);
      this.sunMesh.visible = true;
      if (this.skyMat) {
        this.skyMat.uniforms.uZenith.value.setHex(site.id === 'aether_caldera' ? 0x1e1040 : site.id === 'volcanic_basalt' ? 0x451a14 : 0x2868e8);
        this.skyMat.uniforms.uHorizon.value.setHex(site.palette.fogColor);
        this.skyMat.uniforms.uSunCol.value.setHex(0xfff4d6);
        this.skyMat.uniforms.uSunDir.value.set(28, 42, 22).normalize();
        this.skyMat.uniforms.uNight.value = site.id === 'aether_caldera' ? 0.65 : 0;
      }
      if (site.useHdrDay && this._hdrBgTex && this._hdrEnvRT) {
        this.scene.background = this._hdrBgTex;
        this.scene.environment = this._hdrEnvRT.texture;
        if (this.skyDome) this.skyDome.visible = false;
      } else {
        if (this.skyDome) this.skyDome.visible = true;
        this._rebuildEnvMap();
      }
      if (this.bloomPass) this.bloomPass.strength = 0.24;
      this.ui.toast(site.useHdrDay ? 'Sunny Morning (Real 1K HDRI)' : `${site.name} Daylight`);
    } else if (this.timeOfDay === 1) {
      if (this.skyDome) this.skyDome.visible = true;
      this.scene.background = new THREE.Color(0xf4a261);
      this.scene.fog.color.setHex(0xe89958);
      this.sunLight.color.setHex(0xffbe76);
      this.sunLight.intensity = 1.5;
      this.hemiLight.intensity = 0.68;
      this.sunLight.position.set(-42, 16, 20);
      this.sunMesh.visible = true;
      if (this.skyMat) {
        this.skyMat.uniforms.uZenith.value.setHex(0x2e3b6b);
        this.skyMat.uniforms.uHorizon.value.setHex(0xf2a16b);
        this.skyMat.uniforms.uSunCol.value.setHex(0xffd2a0);
        this.skyMat.uniforms.uSunDir.value.set(-42, 16, 20).normalize();
        this.skyMat.uniforms.uNight.value = 0;
      }
      this._rebuildEnvMap();
      if (this.bloomPass) this.bloomPass.strength = 0.34;
      this.ui.toast('Golden Hour (PBR Sky)');
    } else {
      this.scene.background = new THREE.Color(0x0f1a2e);
      this.scene.fog.color.setHex(0x132238);
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.45;
      this.hemiLight.intensity = this.gfx?.pointLights ? 0.34 : 0.6;
      this.sunLight.position.set(-22, 34, -20);
      this.sunMesh.visible = false;
      if (this.skyMat) {
        this.skyMat.uniforms.uZenith.value.setHex(0x060b19);
        this.skyMat.uniforms.uHorizon.value.setHex(0x1b2d4d);
        this.skyMat.uniforms.uSunCol.value.setHex(0x93c5fd);
        this.skyMat.uniforms.uNight.value = 1;
      }
      if (this.skyDome) this.skyDome.visible = true;
      this._rebuildEnvMap();
      if (this.bloomPass) this.bloomPass.strength = 0.48;
      this.ui.toast('Cozy Mining Night — HDR lamps & stars!');
    }
    this._updatePlayerLight();
    this.markShadowDirty();
  }

  // ==================== DIG SITES SYSTEM (6 BIOMES) ====================
  getCurrentSite() {
    return getDigSite(this.state?.currentSite || 'riverbank');
  }

  _saveCurrentSiteToMap() {
    const id = this.state.currentSite || 'riverbank';
    const depths = {};
    for (const [k, c] of this.cells.entries()) {
      if (c.depth > 0) depths[k] = c.depth;
    }
    const machines = [];
    for (const m of this.machines.values()) {
      machines.push({ type: m.type, gx: m.gx, gz: m.gz, rot: m.rot });
    }
    if (!this.state.sites) this.state.sites = {};
    this.state.sites[id] = { cellDepths: depths, placedMachines: machines };
    this.state.cellDepths = depths;
    this.state.placedMachines = machines;
  }

  _loadSiteFromMap(siteId) {
    // Clear existing loose items & machines
    for (const it of this.items) this.itemGroup.remove(it.mesh);
    this.items = [];
    for (const m of this.machines.values()) this.machineGroup.remove(m.group);
    this.machines.clear();
    this._hoppers = [];

    const targetSite = getDigSite(siteId);
    this._rebuildDigGridForSite(targetSite);

    const saved = this.state.sites?.[siteId];
    const depths = saved?.cellDepths || {};
    const machines = Array.isArray(saved?.placedMachines) ? saved.placedMachines : [];

    for (const [k, c] of this.cells.entries()) {
      const d = depths[k] || 0;
      c.depth = d;
      c.hp = 0;
      c.mesh.position.y = -d * 0.75 - 3.5;
      c.mesh.material = this._layerMat(d);
      if (c.veinMesh) c.veinMesh.position.y = -d * 0.75 + 0.05;
    }

    for (const pm of machines) {
      if (pm && typeof pm.type === 'string') {
        this._spawnMachine(pm.type, pm.gx, pm.gz, pm.rot || 0, true);
      }
    }
    this._rebuildPipeMaterials();
    this._recomputeWaterNetwork();
    this.markShadowDirty();
    if (this.mp) this.mp.applySiteState(siteId);
  }

  _applySiteAtmosphere(site, silent = false) {
    const p = site.palette;
    if (this._matGrassTop) this._matGrassTop.color.setHex(p.grassTint);
    if (this._matDirt) this._matDirt.color.setHex(p.dirtTint);
    if (this._matClay) this._matClay.color.setHex(p.clayTint);
    if (this._matSlate) this._matSlate.color.setHex(p.slateTint);
    if (this._matCore) {
      this._matCore.color.setHex(p.coreTint);
      this._matCore.emissive.setHex(site.id === 'volcanic_basalt' ? 0x9a3412 : site.id === 'aether_caldera' ? 0x581c87 : 0x1e1b4b);
      this._matCore.emissiveIntensity = site.id === 'volcanic_basalt' || site.id === 'aether_caldera' ? 0.55 : 0.25;
    }
    if (this._wallMat) this._wallMat.color.setHex(p.wallTint);
    if (this._envGroundMat) this._envGroundMat.color.setHex(p.groundTint);
    if (this._hillMat) this._hillMat.color.setHex(p.hillColor);
    if (this.waterMesh?.material) {
      this.waterMesh.material.color.setHex(p.waterColor);
      this.waterMesh.material.emissive.setHex(site.id === 'volcanic_basalt' ? 0xea580c : site.id === 'aether_caldera' ? 0x86198f : 0x000000);
      this.waterMesh.material.emissiveIntensity = site.id === 'volcanic_basalt' || site.id === 'aether_caldera' ? 0.45 : 0;
    }
    if (this.scene.fog) {
      this.scene.fog.color.setHex(p.fogColor);
      this.scene.fog.density = p.fogDensity || 0.0095;
    }
    if (this.timeOfDay === 0) {
      if (site.useHdrDay && this._hdrBgTex && this._hdrEnvRT) {
        this.scene.background = this._hdrBgTex;
        this.scene.environment = this._hdrEnvRT.texture;
        if (this.skyDome) this.skyDome.visible = false;
      } else {
        this.scene.background = new THREE.Color(p.skyBg);
        if (this.skyMat) {
          this.skyMat.uniforms.uZenith.value.setHex(site.id === 'aether_caldera' ? 0x1e1040 : site.id === 'volcanic_basalt' ? 0x451a14 : site.id === 'sunset_clay' ? 0xb45309 : 0x2868e8);
          this.skyMat.uniforms.uHorizon.value.setHex(p.fogColor);
          this.skyMat.uniforms.uNight.value = site.id === 'aether_caldera' ? 0.65 : 0;
        }
        if (this.skyDome) this.skyDome.visible = true;
        this._rebuildEnvMap();
      }
    }
    this._buildBiomeProps(site);
    if (this._siteSignSprite) {
      this.scene.remove(this._siteSignSprite);
    }
    this._siteSignSprite = this._addWorldSign(`${site.name.toUpperCase()} · ${site.mult}× (${site.gridLabel || '11×11'})`, -this.getPitBounds(site).edge + 0.5, 4.2, -this.getPitBounds(site).edge + 0.2, site.signColor);
    this.sound?.setBiome?.(site.id);
    if (!silent) {
      this.ui.toast(`${site.icon} Arrived at ${site.name} (${site.mult}× payout!)`, 'aqua');
    }
  }

  _buildBiomeProps(site) {
    if (!this._biomePropsGroup) return;
    while (this._biomePropsGroup.children.length) {
      this._biomePropsGroup.remove(this._biomePropsGroup.children[0]);
    }
    const kind = site.palette.landmark;
    const g = this._biomePropsGroup;
    const ringPts = [[-16, -2], [-18, 12], [-8, 18], [6, 19], [16, 15], [-20, -14], [10, -24]];

    if (kind === 'mesas') {
      const m = new THREE.MeshStandardMaterial({ color: 0xc26a3d, roughness: 0.92 });
      for (const [x, z] of ringPts) {
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 7.5 + (Math.abs(x) % 4), 7), m);
        mesa.position.set(x, 3.2, z);
        g.add(mesa);
      }
    } else if (kind === 'crystals') {
      const m = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.75, roughness: 0.12 });
      for (const [x, z] of ringPts) {
        const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), m);
        spire.position.set(x, 2.4, z);
        spire.scale.y = 2.6;
        g.add(spire);
      }
    } else if (kind === 'volcano') {
      const rock = new THREE.MeshStandardMaterial({ color: 0x2a1c1a, roughness: 0.9 });
      const lava = new THREE.MeshStandardMaterial({ color: 0xff6a00, emissive: 0xea580c, emissiveIntensity: 1.5 });
      for (const [x, z] of ringPts) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8.5, 8), rock);
        cone.position.set(x, 4.0, z);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 0.6, 8), lava);
        cap.position.set(x, 8.0, z);
        g.add(cone, cap);
      }
    } else if (kind === 'glacier') {
      const ice = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0ea5e9, emissiveIntensity: 0.25, roughness: 0.1, transparent: true, opacity: 0.86 });
      for (const [x, z] of ringPts) {
        const berg = new THREE.Mesh(new THREE.ConeGeometry(3.2, 8.0, 6), ice);
        berg.position.set(x, 3.6, z);
        g.add(berg);
      }
    } else if (kind === 'aether') {
      const obs = new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.2, metalness: 0.6 });
      const glow = new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xc026d3, emissiveIntensity: 1.3 });
      for (const [x, z] of ringPts) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7.5, 1.5), obs);
        pillar.position.set(x, 4.2, z);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 8, 20), glow);
        ring.position.set(x, 8.5, z);
        ring.rotation.x = Math.PI / 3;
        g.add(pillar, ring);
      }
    }
  }

  unlockOrTravelSite(siteId) {
    this.sound.unlock();
    const site = getDigSite(siteId);
    if (!site) return;
    if (!Array.isArray(this.state.unlockedSites)) this.state.unlockedSites = ['riverbank'];

    if (!this.state.unlockedSites.includes(site.id)) {
      const gs = this.getSiteGateStatus(site.id);
      if (!gs.gateMet) {
        const prevName = getDigSite(gs.gate.prevSite).short;
        this.sound.playError();
        this.ui.toast(`🔒 Master ${prevName} first: Dig ${gs.curDig}/${gs.reqDig} & Place ${gs.curMachines}/${gs.reqMachines} machines!`, 'error');
        return;
      }
      const price = gs.effectivePrice;
      if (this.state.cash < price) {
        this._logEconomy('denied', { item: `Site: ${site.name}`, cost: price, shortfall: price - this.state.cash });
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(price)} to unlock ${site.name}!`, 'error');
        return;
      }
      this.state.cash -= price;
      this.state.unlockedSites.push(site.id);
      this.mp?.notifyCashDelta(-price, `site:${site.name}`);
      this._logEconomy('buy', { item: `Site: ${site.name}`, cost: price, category: 'site' });
      this._trackMetric('sitesUnlocked', this.state.unlockedSites.length, true);
      this.sound.playBuy();
      this.ui.toast(`Unlocked ${site.icon} ${site.name}!`, 'gold');
    }

    if (this.state.currentSite !== site.id) {
      this._saveCurrentSiteToMap();
      this.state.currentSite = site.id;
      this._loadSiteFromMap(site.id);
      this._applySiteAtmosphere(site, false);
      this._positionMegaMonumentsForSite(site);
      this.player.x = 0;
      const b = this.getPitBounds(site);
      this.player.z = -b.edge + 4.5;
      this.player.y = this.getTerrainY(0, this.player.z);
      this.player.vy = 0;
      if (this.vehicleMesh) {
        this.vehiclePos.set(b.edge + 3.0, this.getTerrainY(b.edge + 3.0, -4.5), -4.5);
        this.vehicleMesh.position.copy(this.vehiclePos);
      }
      this.sound.playTravel();
      this._spawnParticles(new THREE.Vector3(0, 1.5, 0), site.palette.waterColor, 20, 5.5);
      this.mp?.onSiteChanged(site.id);
    }

    this.saveGame();
    this.ui.syncAll(this);
    if (this.ui.renderSites) this.ui.renderSites();
  }

  // ==================== ECONOMY TELEMETRY & LIVE TUNER (PR #44 + SPEND LOGGING) ====================
  _initEconomyLogger() {
    this._econ = {
      startedAt: Date.now(),
      sessionEarned: 0,
      sessionSpent: 0,
      deniedCount: 0,
      lastDeniedAt: 0,
      lastPostAt: 0,
      autoTuned: false,
      events: [],
      panelOpen: false,
      pendingEarnAmount: 0,
      pendingEarnCount: 0,
      pendingEarnSources: {},
      flushTimer: null,
    };
    if (!this._econBoundUnload) {
      this._econBoundUnload = true;
      const flushEcon = () => this._flushEconomyBatch();
      window.addEventListener('pagehide', flushEcon);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushEcon();
      });
    }
    if (document.getElementById('econ-toggle-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'econ-toggle-btn';
    btn.type = 'button';
    btn.textContent = 'ECON · F4';
    btn.style.cssText = 'position:fixed;top:10px;left:108px;z-index:9999;padding:6px 10px;border-radius:8px;background:rgba(12,18,30,0.82);border:1px solid rgba(250,204,21,0.45);color:#fde047;font:800 11px/1 system-ui,sans-serif;letter-spacing:0.08em;cursor:pointer;backdrop-filter:blur(8px);';
    document.body.appendChild(btn);

    const panel = document.createElement('div');
    panel.id = 'econ-log-panel';
    panel.style.cssText = 'position:fixed;top:44px;left:10px;z-index:9999;width:296px;max-height:58vh;overflow:auto;display:none;padding:12px;border-radius:12px;background:rgba(8,13,26,0.92);border:1px solid rgba(250,204,21,0.4);color:#e2e8f0;font:11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:0 16px 40px rgba(0,0,0,0.55);backdrop-filter:blur(12px);';
    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <b style="color:#fde047;letter-spacing:0.08em;">ECONOMY MONITOR</b>
        <span id="econ-mult-badge" style="color:#38bdf8;font-weight:800;">1.00×</span>
      </div>
      <div id="econ-summary" style="white-space:pre-line;margin-bottom:8px;color:#cbd5e1;"></div>
      <div style="font-size:10px;color:#94a3b8;margin-bottom:4px;">LIVE REWARD MULTIPLIER (on the fly):</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:8px;">
        <button data-econ-mult="1" style="padding:4px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font:700 10px monospace;cursor:pointer;">1.0×</button>
        <button data-econ-mult="1.25" style="padding:4px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font:700 10px monospace;cursor:pointer;">1.25×</button>
        <button data-econ-mult="1.5" style="padding:4px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font:700 10px monospace;cursor:pointer;">1.5×</button>
        <button data-econ-mult="2" style="padding:4px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font:700 10px monospace;cursor:pointer;">2.0×</button>
      </div>
      <div id="econ-alert" style="font-size:10px;color:#fbbf24;margin-bottom:6px;"></div>
      <div id="econ-feed" style="border-top:1px solid rgba(255,255,255,0.12);padding-top:6px;font-size:10px;white-space:pre-wrap;color:#94a3b8;"></div>
    `;
    document.body.appendChild(panel);

    const toggle = () => {
      this._econ.panelOpen = !this._econ.panelOpen;
      panel.style.display = this._econ.panelOpen ? 'block' : 'none';
      if (this._econ.panelOpen) this._updateEconomyPanel();
    };
    btn.addEventListener('click', toggle);
    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'F4') { ev.preventDefault(); toggle(); }
    });
    panel.querySelectorAll('[data-econ-mult]').forEach((b) => {
      b.addEventListener('click', () => {
        const prev = this._econRewardMult;
        this._econRewardMult = Number(b.dataset.econMult) || 1;
        this._logEconomy('adjust', { source: 'manual_slider', prevMult: prev, nextMult: this._econRewardMult });
        this._updateEconomyPanel();
      });
    });
  }

  _logEconomy(kind, detail = {}) {
    if (!this._econ) return;
    const now = Date.now();
    const bal = Math.round(this.state?.cash || 0);
    const mins = Math.max(0.1, (now - this._econ.startedAt) / 60000);
    if (kind === 'earn') this._econ.sessionEarned += Number(detail.amount || 0);
    if (kind === 'buy') this._econ.sessionSpent += Number(detail.cost || 0);
    if (kind === 'denied') { this._econ.deniedCount += 1; this._econ.lastDeniedAt = now; }
    const rate = Math.round(this._econ.sessionEarned / mins);

    let line = `${new Date().toISOString().slice(11, 19)} [${kind.toUpperCase()}] `;
    if (kind === 'earn') line += `+${formatMoney(detail.amount || 0)} (${detail.source || 'sale'}) bal=${formatMoney(bal)}`;
    else if (kind === 'buy') line += `-${formatMoney(detail.cost || 0)} ${detail.item || ''} bal=${formatMoney(bal)}`;
    else if (kind === 'denied') line += `NEED ${formatMoney(detail.cost || 0)} ${detail.item || ''} (short ${formatMoney(detail.shortfall || 0)})`;
    else if (kind === 'adjust') line += `Reward mult ${detail.prevMult}× -> ${detail.nextMult}× (${detail.source || 'auto'})`;
    else line += JSON.stringify(detail);

    this._econ.events.unshift(line);
    if (this._econ.events.length > 12) this._econ.events.pop();

    if (kind === 'denied' && !this._econ.autoTuned && this._econ.deniedCount >= 3 && rate < 120 && this._econRewardMult < 1.25) {
      const prev = this._econRewardMult;
      this._econRewardMult = 1.25;
      this._econ.autoTuned = true;
      this.ui?.toast?.('Economy tuned: 1.25× rewards active!', 'gold');
      this._logEconomy('adjust', { source: 'auto_grind_relief', prevMult: prev, nextMult: 1.25 });
    }

    this._updateEconomyPanel();

    // Batch high-frequency earn events (auto-seller bursts!) into a 1.2s flush accumulator
    // so phones don't stall on 10+ fetches/sec or console spam.
    if (kind === 'earn') {
      const amt = Number(detail.amount || 0);
      const src = String(detail.source || 'sale');
      this._econ.pendingEarnAmount += amt;
      this._econ.pendingEarnCount += 1;
      this._econ.pendingEarnSources[src] = (this._econ.pendingEarnSources[src] || 0) + 1;
      if (!this._econ.flushTimer) {
        this._econ.flushTimer = setTimeout(() => this._flushEconomyBatch(), 1200);
      }
      return;
    }

    console.info('[ECON][hydro-dig]', line);

    // Always ship real buy/denied/adjust events to /api/economy (flushing any pending earns first!)
    const isCritical = kind === 'buy' || kind === 'denied' || kind === 'adjust';
    if (kind !== 'tick' && (isCritical || now - this._econ.lastPostAt > 1200)) {
      if (this._econ.pendingEarnCount > 0) this._flushEconomyBatch();
      this._postEconomy(kind, detail, bal, rate);
    }
  }

  _clearPendingEconomyBatch() {
    if (!this._econ) return;
    if (this._econ.flushTimer) {
      clearTimeout(this._econ.flushTimer);
      this._econ.flushTimer = null;
    }
    this._econ.pendingEarnAmount = 0;
    this._econ.pendingEarnCount = 0;
    this._econ.pendingEarnSources = {};
  }

  _flushEconomyBatch() {
    if (!this._econ || this._resetting) return;
    if (this._econ.flushTimer) {
      clearTimeout(this._econ.flushTimer);
      this._econ.flushTimer = null;
    }
    const count = this._econ.pendingEarnCount || 0;
    if (count <= 0) return;
    const amount = Math.round(this._econ.pendingEarnAmount * 100) / 100;
    const sources = this._econ.pendingEarnSources || {};
    this._econ.pendingEarnAmount = 0;
    this._econ.pendingEarnCount = 0;
    this._econ.pendingEarnSources = {};
    const topSrc = Object.entries(sources).sort((a, b) => b[1] - a[1])[0]?.[0] || 'sale';
    const bal = Math.round(this.state?.cash || 0);
    const mins = Math.max(0.1, (Date.now() - this._econ.startedAt) / 60000);
    const rate = Math.round(this._econ.sessionEarned / mins);
    const detail = count > 1 ? { amount, count, source: topSrc, sources } : { amount, source: topSrc };
    console.info('[ECON][hydro-dig]', `BATCH EARN +${formatMoney(amount)} (${count}× ${topSrc}) bal=${formatMoney(bal)}`);
    this._postEconomy('earn', detail, bal, rate);
  }

  _postEconomy(kind, detail, bal, rate) {
    this._econ.lastPostAt = Date.now();
    fetch('/api/economy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game: 'hydro-dig',
        kind,
        cash: bal,
        earnRatePerMin: rate,
        rewardMult: this._econRewardMult,
        totalEarned: Math.round(this.state?.totalEarned || 0),
        sessionEarned: Math.round(this._econ.sessionEarned),
        sessionSpent: Math.round(this._econ.sessionSpent),
        deniedCount: this._econ.deniedCount,
        detail,
      }),
    }).catch(() => {});
  }

  _updateEconomyPanel() {
    if (!this._econ?.panelOpen) return;
    const sum = document.getElementById('econ-summary');
    const feed = document.getElementById('econ-feed');
    const badge = document.getElementById('econ-mult-badge');
    const alert = document.getElementById('econ-alert');
    if (!sum) return;
    const mins = Math.max(0.1, (Date.now() - this._econ.startedAt) / 60000);
    const rate = Math.round(this._econ.sessionEarned / mins);
    const bal = Math.round(this.state?.cash || 0);
    sum.textContent = `Cash:   ${formatMoney(bal)}   Rate: ${formatMoney(rate)}/min\nEarned: ${formatMoney(this._econ.sessionEarned)}   Spent: ${formatMoney(this._econ.sessionSpent)}\nDenied: ${this._econ.deniedCount} buys`;
    if (badge) badge.textContent = `${this._econRewardMult.toFixed(2)}×`;
    if (alert) {
      alert.textContent =
        this._econ.deniedCount >= 2 && rate < 120 ? '⚠ Grind alert: low $/min vs shop prices' :
        rate > 2500 ? '⚡ High income — economy booming' :
        '✓ Balance looks healthy';
    }
    if (feed) feed.textContent = this._econ.events.join('\n') || 'Waiting for earn/buy events...';
  }

  toggleMagnet() {
    this.magnetEnabled = !this.magnetEnabled;
    this.ui.toast(
      this.magnetEnabled ? 'Auto-Magnet ON — pulling nearby ores!' : 'Auto-Magnet OFF',
      this.magnetEnabled ? 'aqua' : ''
    );
    this.ui.syncAll(this);
  }

  selectHotbar(index) {
    if (index < 0 || index >= this.hotbarSlots.length) return;
    this.selectedHotbar = index;
    this._refreshViewTool();
    this.ui.syncHotbar(this);
  }

  buyItem(itemId) {
    this.sound.unlock();
    const item = getShopItem(itemId);
    if (!item) return;

    if (item.category === 'tools') {
      const cur = this.state.ownedTools[item.toolGroup] || 1;
      if (cur >= item.toolLevel) return;
      if (this.state.cash < item.price) {
        this._logEconomy('denied', { item: item.name, cost: item.price, shortfall: item.price - this.state.cash });
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(item.price)}`, 'error');
        return;
      }
      this.state.cash = Math.round((this.state.cash - item.price) * 100) / 100;
      this.state.ownedTools[item.toolGroup] = item.toolLevel;
      this.mp?.notifyCashDelta(-item.price, `buy:${item.name}`);
      this._logEconomy('buy', { item: item.name, cost: item.price, category: 'tool' });
      this._trackMetric('upgradesBought', 1);
      if (item.toolGroup === 'magnet') this.magnetEnabled = true;
      if (item.toolGroup === 'bucket') this.bucketWater = 100;
      this.sound.playBuy();
      this.ui.toast(`Unlocked ${item.name}!`, 'gold');
      this._updatePlayerLight();
      this._refreshViewTool();
    } else if (item.placeable) {
      if (this.state.cash < item.price) {
        this._logEconomy('denied', { item: item.name, cost: item.price, shortfall: item.price - this.state.cash });
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(item.price)}`, 'error');
        return;
      }
      this.state.cash = Math.round((this.state.cash - item.price) * 100) / 100;
      this.state.machineInventory[item.machineType] = (this.state.machineInventory[item.machineType] || 0) + 1;
      this.mp?.notifyCashDelta(-item.price, `buy:${item.name}`);
      this.mp?.notifyMachineInvDelta(item.machineType, 1);
      this._logEconomy('buy', { item: item.name, cost: item.price, category: 'machine' });
      this.sound.playBuy();
      this.ui.toast(`Bought ${item.name}! Added to Hotbar`, 'aqua');
      this._syncHotbarAndTools();
      // Auto-select the newly bought machine and refresh held view tool!
      const idx = this.hotbarSlots.findIndex((s) => s.id === item.machineType);
      if (idx >= 0) {
        this.selectedHotbar = idx;
        this._refreshViewTool();
      }
    } else {
      // Upgrade, Expansion, Vehicle, or Decor
      if (item.requiresSite && !(this.state.unlockedSites || ['riverbank']).includes(item.requiresSite)) {
        const reqSite = getDigSite(item.requiresSite);
        this.sound.playError();
        this.ui.toast(`🔒 Unlock ${reqSite.name} first!`, 'error');
        return;
      }
      const cur = this.state.upgrades[item.id] || 0;
      if (cur >= item.maxLevel) return;
      const price = this.getEffectiveItemPrice(item, cur);
      if (this.state.cash < price) {
        this._logEconomy('denied', { item: `${item.name} Lv${cur + 1}`, cost: price, shortfall: price - this.state.cash });
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(price)}`, 'error');
        return;
      }
      this.state.cash = Math.round((this.state.cash - price) * 100) / 100;
      this.state.upgrades[item.id] = cur + 1;
      this.mp?.notifyCashDelta(-price, `buy:${item.name}`);
      this._logEconomy('buy', { item: `${item.name} Lv${cur + 1}`, cost: price, category: 'upgrade' });
      this._trackMetric('upgradesBought', 1);
      this.sound.playBuy();
      this.ui.toast(item.vehicleId ? `Unlocked ${item.name}! Press F to Drive!` : `Upgraded ${item.name} (Lv ${cur + 1})!`, 'gold');
      this._applyWorldUpgradeVisuals(item.id);
      if (item.vehicleId) this._syncVehicleButton();
      this._recomputeWaterNetwork();
      if (item.id === 'upg_pipe_copper') {
        this._rebuildPipeMaterials();
      }
    }

    this.saveGame();
    this.ui.syncAll(this);
    this.ui.renderShop();
  }

  _getUpgradeAllCandidates(simCash = null, simTools = null, simUpgrades = null) {
    const cash = simCash !== null ? simCash : (this.state.cash || 0);
    const ownedTools = simTools || this.state.ownedTools || {};
    const upgrades = simUpgrades || this.state.upgrades || {};
    const unlockedSites = this.state.unlockedSites || ['riverbank'];
    const out = [];

    for (const item of SHOP_ITEMS) {
      if (item.placeable) continue;
      if (item.category !== 'upgrades' && item.category !== 'tools') continue;
      if (item.requiresSite && !unlockedSites.includes(item.requiresSite)) continue;

      if (item.category === 'tools') {
        const cur = ownedTools[item.toolGroup] || 1;
        if (cur >= item.toolLevel) continue;
        const price = Number(item.price) || 0;
        if (price > 0 && price <= cash) {
          out.push({ item, price, isTool: true, nextLvl: item.toolLevel });
        }
      } else {
        const cur = upgrades[item.id] || 0;
        if (cur >= item.maxLevel) continue;
        const price = this.getEffectiveItemPrice ? this.getEffectiveItemPrice(item, cur) : getItemPrice(item, cur);
        if (price > 0 && price <= cash) {
          out.push({ item, price, isTool: false, nextLvl: cur + 1 });
        }
      }
    }

    out.sort((a, b) => a.price - b.price || (a.item.tier || 0) - (b.item.tier || 0));
    return out;
  }

  getAffordableUpgradeAllSummary() {
    let cash = Number(this.state?.cash) || 0;
    const simTools = { ...(this.state?.ownedTools || {}) };
    const simUpgrades = { ...(this.state?.upgrades || {}) };
    let count = 0;
    let totalCost = 0;
    const maxSteps = 250;

    for (let i = 0; i < maxSteps; i++) {
      const cands = this._getUpgradeAllCandidates(cash, simTools, simUpgrades);
      if (cands.length === 0) break;
      const pick = cands[0];
      cash = Math.round((cash - pick.price) * 100) / 100;
      totalCost += pick.price;
      count++;
      if (pick.isTool) {
        simTools[pick.item.toolGroup] = pick.nextLvl;
      } else {
        simUpgrades[pick.item.id] = pick.nextLvl;
      }
    }

    return { count, totalCost };
  }

  buyAllAffordableUpgrades() {
    this.sound.unlock();
    let boughtCount = 0;
    let totalSpent = 0;
    let pipeMaterialChanged = false;
    let lightChanged = false;
    let vehicleChanged = false;
    let networkDirty = false;
    const maxSteps = 250;

    for (let i = 0; i < maxSteps; i++) {
      const cands = this._getUpgradeAllCandidates();
      if (cands.length === 0) break;
      const { item, price, isTool, nextLvl } = cands[0];

      this.state.cash = Math.round((this.state.cash - price) * 100) / 100;
      totalSpent += price;
      boughtCount++;

      if (isTool) {
        this.state.ownedTools[item.toolGroup] = nextLvl;
        this.mp?.notifyCashDelta(-price, `buy:${item.name}`);
        this._logEconomy('buy', { item: item.name, cost: price, category: 'tool', bulk: true });
        if (item.toolGroup === 'magnet') this.magnetEnabled = true;
        if (item.toolGroup === 'bucket') this.bucketWater = 100;
        lightChanged = true;
      } else {
        this.state.upgrades[item.id] = nextLvl;
        this.mp?.notifyCashDelta(-price, `buy:${item.name}`);
        this._logEconomy('buy', { item: `${item.name} Lv${nextLvl}`, cost: price, category: 'upgrade', bulk: true });
        this._applyWorldUpgradeVisuals(item.id);
        if (item.vehicleId) vehicleChanged = true;
        if (item.id === 'upg_pipe_copper') pipeMaterialChanged = true;
        networkDirty = true;
      }
    }

    if (boughtCount === 0) {
      this.sound.playError();
      this.ui.toast('No affordable upgrades or tools right now!', 'error');
      return { boughtCount: 0, totalSpent: 0 };
    }

    this._trackMetric('upgradesBought', boughtCount);
    if (lightChanged) this._updatePlayerLight();
    if (vehicleChanged) this._syncVehicleButton();
    if (pipeMaterialChanged) this._rebuildPipeMaterials();
    if (networkDirty) this._recomputeWaterNetwork();
    this._syncHotbarAndTools();
    this._refreshViewTool();
    this.sound.playBuy();

    const summary = `⚡ Bought ${boughtCount} upgrade${boughtCount === 1 ? '' : 's'} for ${formatExactMoney(totalSpent)}!`;
    this.ui.toast(summary, 'gold');

    this.saveGame();
    try { this._flushEconomyBatch?.(); } catch (_) {}
    try { this.mp?._flushAllPending?.(); } catch (_) {}
    try {
      if (window.ArcadeAccounts?.getToken?.() && typeof window.ArcadeAccounts.saveNow === 'function') {
        window.ArcadeAccounts.saveNow({ gameId: 'hydro-dig', force: true }).catch(() => {});
      }
    } catch (_) {}

    this.ui.syncAll(this);
    this.ui.renderShop();
    return { boughtCount, totalSpent };
  }

  _applyWorldUpgradeVisuals(id) {
    // Claim Terrace crystal clusters
    if (id === 'exp_terrace' && !this.decorGroups.terrace) {
      const g = new THREE.Group();
      const colors = [0x38d6f5, 0xc084fc, 0xf472b6, 0x34d399];
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const c = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.9 + Math.random() * 0.6, 0),
          new THREE.MeshStandardMaterial({
            color: colors[i % colors.length],
            emissive: colors[i % colors.length],
            emissiveIntensity: 0.55,
            roughness: 0.1,
          })
        );
        c.position.set(Math.cos(ang) * 13.5, 1.1, Math.sin(ang) * 13.5);
        c.scale.y = 1.9;
        g.add(c);
      }
      this.scene.add(g);
      this.decorGroups.terrace = g;
    }

    if (id === 'world_foundry' && !this.decorGroups.foundry) {
      const g = new THREE.Group();
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 6.5, 2.6), this.mats.darkIron);
      tower.position.set(22.5, 3.25, 2.5);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.6, 4), this.mats.gold);
      cap.position.set(22.5, 7.2, 2.5);
      cap.rotation.y = Math.PI / 4;
      const glow = new THREE.PointLight(0xffb703, 18, 18, 1.5);
      glow.position.set(21.5, 5.2, 2.5);
      glow.visible = !!this.gfx?.pointLights;
      g.add(tower, cap, glow);
      this.scene.add(g);
      this.decorGroups.foundry = g;
    }

    if (id === 'decor_fence' && !this.decorGroups.fence) {
      const g = new THREE.Group();
      for (let x = -10; x <= 10; x += 2.5) {
        if (Math.abs(x) < 3) continue; // opening to river dock
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.14), this.mats.wood);
        rail.position.set(x, 0.9, 11.4);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.22), this.mats.wood);
        post.position.set(x, 0.6, 11.4);
        const banner = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.08), this.mats.gold);
        banner.position.set(x, 0.72, 11.55);
        g.add(rail, post, banner);
      }
      this.scene.add(g);
      this.decorGroups.fence = g;
    }

    if (id === 'decor_lights' && !this.decorGroups.lights) {
      const g = new THREE.Group();
      const colors = [0xffd166, 0x38d6f5, 0xf472b6, 0x34d399];
      for (let i = -4; i <= 4; i++) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 10, 10),
          new THREE.MeshBasicMaterial({ color: colors[Math.abs(i) % colors.length] })
        );
        bulb.position.set(i * 2.4, 5.0 - Math.abs(i) * 0.14, 0);
        g.add(bulb);
      }
      const pl = new THREE.PointLight(0xffe599, 28, 30, 1.2);
      pl.position.set(0, 5.2, 0);
      pl.visible = !!this.gfx?.pointLights;
      g.add(pl);
      this.scene.add(g);
      this.decorGroups.lights = g;
    }

    if (id === 'decor_statue' && !this.decorGroups.statue) {
      const g = new THREE.Group();
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.45, 1.6, 12), this.mats.darkIron);
      ped.position.set(13.8, 0.8, -8.5);
      const trophy = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.24, 64, 10), this.mats.gold);
      trophy.position.set(13.8, 3.0, -8.5);
      g.add(ped, trophy);
      this.decorGroups.statue = g;
      this.decorGroups.statueTrophy = trophy;
      this.scene.add(g);
    }

    if (id === 'decor_core' && !this.decorGroups.core) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.5, 1.0, 8), this.mats.gold);
      base.position.set(0, 0.5, 13.8);
      const coreCrystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.6, 0),
        new THREE.MeshStandardMaterial({
          color: 0x38d6f5, emissive: 0x0ea5e9, emissiveIntensity: 1.6, roughness: 0.05, metalness: 0.5,
        })
      );
      coreCrystal.position.set(0, 4.4, 13.8);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 10, 32), this.mats.gold);
      halo.position.set(0, 4.4, 13.8);
      const light = new THREE.PointLight(0x38d6f5, 45, 42, 1.1);
      light.position.set(0, 5.2, 13.8);
      light.visible = !!this.gfx?.pointLights;
      g.add(base, coreCrystal, halo, light);
      this.decorGroups.core = g;
      this.decorGroups.coreCrystal = coreCrystal;
      this.decorGroups.coreHalo = halo;
      this.scene.add(g);
    }

    if (id === 'world_helper') {
      const want = this.state.upgrades.world_helper || 0;
      while (this.helperDrones.length < want) {
        const d = createHelperDrone(this.mats);
        this.scene.add(d);
        this.helperDrones.push({ mesh: d, angle: this.helperDrones.length * 2.1 });
      }
    }

    if (id === 'world_skyport' && !this.decorGroups.skyport) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 3.8, 8, 14), this.mats.brass);
      hull.rotation.z = Math.PI / 2;
      const balloon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 12), this.mats.cloutium);
      balloon.scale.set(1.8, 0.78, 0.85);
      balloon.position.y = 3.2;
      g.add(hull, balloon);
      g.position.set(0, 14, 0);
      this.scene.add(g);
      this.decorGroups.skyport = g;
    }

    if (id === 'decor_obelisk' && !this.decorGroups.obelisk) {
      const g = new THREE.Group();
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.0, 7.2, 4), this.mats.darkIron);
      col.position.set(-14.2, 3.6, 6.5);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), this.mats.aether);
      tip.position.set(-14.2, 8.0, 6.5);
      g.add(col, tip);
      this.scene.add(g);
      this.decorGroups.obelisk = g;
    }

    if (id === 'decor_aurora' && !this.decorGroups.aurora) {
      const g = new THREE.Group();
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 1.2, 34, 12),
        new THREE.MeshBasicMaterial({ color: 0x38d6f5, transparent: true, opacity: 0.28 })
      );
      beam.position.set(14.5, 17, 13.5);
      g.add(beam);
      this.scene.add(g);
      this.decorGroups.aurora = g;
    }

    if (id === 'decor_omega' && !this.decorGroups.omega) {
      const g = new THREE.Group();
      const crown = new THREE.Mesh(new THREE.TorusKnotGeometry(1.4, 0.28, 72, 12), this.mats.cosmic);
      crown.position.set(0, 8.8, 0);
      g.add(crown);
      this.decorGroups.omega = g;
      this.decorGroups.omegaCrown = crown;
      this.scene.add(g);
    }
  }

  _rebuildPipeMaterials() {
    const copperLvl = this.state.upgrades.upg_pipe_copper || 0;
    const shellMat = copperLvl > 0 ? this.mats.copper : this.mats.iron;
    for (const m of this.machines.values()) {
      if (m.type.startsWith('pipe_')) {
        m.group.traverse((o) => {
          if (
            o.isMesh &&
            o !== m.waterCore &&
            (o.material === this.mats.iron || o.material === this.mats.copper)
          ) {
            o.material = shellMat;
          }
        });
      }
    }
    this._ghostType = null;
  }

  _updatePlayerLight() {
    const enabled = !!this.gfx?.pointLights;
    this.playerLight.visible = enabled;
    if (!enabled) {
      this.playerLight.intensity = 0;
      return;
    }
    const lvl = this.state.ownedTools.lantern || 0;
    const isNight = this.timeOfDay === 2;
    this.playerLight.intensity = lvl >= 2 ? (isNight ? 36 : 16) : (isNight ? 18 : 0);
  }

  // ==================== MULTIPLIERS, ASCENSION, MONUMENTS & EVENTS (10.0) ====================
  getAscensionPerkLevel(id) {
    return Math.max(0, Math.floor(Number(this.state?.ascensionPerks?.[id]) || 0));
  }

  getSiteDiscountFactor() {
    const lvl = this.getAscensionPerkLevel('site_discount');
    return Math.max(0.4, 1 - lvl * 0.1);
  }

  getEffectiveItemPrice(item, currentLevel = 0) {
    const base = getItemPrice(item, currentLevel);
    if (!item || item.placeable || item.category === 'tools') return base;
    return Math.max(1, Math.round(base * this.getSiteDiscountFactor()));
  }

  _trackSiteStat(siteId, field, delta = 1) {
    const id = siteId || this.state?.currentSite || 'riverbank';
    if (!this.state.siteStats) this.state.siteStats = {};
    if (!this.state.siteStats[id]) this.state.siteStats[id] = { dug: 0, placed: 0 };
    this.state.siteStats[id][field] = (this.state.siteStats[id][field] || 0) + delta;
  }

  getSiteGateStatus(siteId) {
    const site = getDigSite(siteId);
    const unlocked = Array.isArray(this.state?.unlockedSites) ? this.state.unlockedSites : ['riverbank'];
    const isUnlocked = unlocked.includes(site.id);
    const discount = this.getSiteDiscountFactor();
    const effectivePrice = Math.max(0, Math.round((site.price || 0) * discount));
    const req = getSiteGateRequirement(site, this.state?.prestige || 0);
    if (isUnlocked || !req) {
      return {
        unlocked: isUnlocked,
        gate: req,
        reqDig: req?.dig || 0,
        reqMachines: req?.machines || 0,
        curDig: req?.dig || 0,
        curMachines: req?.machines || 0,
        gateMet: true,
        effectivePrice,
        canUnlock: !isUnlocked && (this.state?.cash || 0) >= effectivePrice,
      };
    }
    const prevStats = this.state?.siteStats?.[req.prevSite] || { dug: 0, placed: 0 };
    const prevSiteSaved = this.state?.sites?.[req.prevSite];
    const savedMachines = Array.isArray(prevSiteSaved?.placedMachines) ? prevSiteSaved.placedMachines.length : 0;
    const liveMachines = this.state?.currentSite === req.prevSite ? this.machines.size : savedMachines;
    const savedDugCells = prevSiteSaved?.cellDepths ? Object.keys(prevSiteSaved.cellDepths).length : 0;
    const liveDugCells = this.state?.currentSite === req.prevSite
      ? Array.from(this.cells.values()).filter((c) => c.depth > 0).length
      : savedDugCells;
    const curDig = Math.max(Math.floor(prevStats.dug || 0), liveDugCells);
    const curMachines = Math.max(Math.floor(prevStats.placed || 0), liveMachines);
    const gateMet = curDig >= req.dig && curMachines >= req.machines;
    return {
      unlocked: false,
      gate: req,
      reqDig: req.dig,
      reqMachines: req.machines,
      curDig,
      curMachines,
      gateMet,
      effectivePrice,
      canUnlock: gateMet && (this.state?.cash || 0) >= effectivePrice,
    };
  }

  // Smooth soft-cap prevents runaway multiplicative stacking so players experience all 6 sites!
  _softCapMultiplier(raw) {
    const r = Math.max(0.1, Number(raw) || 1);
    if (r <= 12) return r;
    if (r <= 100) return 12 + Math.pow(r - 12, 0.78) * 1.45;
    const at100 = 12 + Math.pow(88, 0.78) * 1.45;
    return at100 + Math.pow(r - 100, 0.62) * 1.8;
  }

  getMonumentEntry(id) {
    const raw = this.state?.monuments?.[id];
    const def = MEGA_MONUMENTS.find((m) => m.id === id);
    const target = def?.target || 1;
    if (typeof raw === 'number') {
      const donated = Math.max(0, Math.min(target, Math.floor(raw)));
      return { id, target, donated, completed: donated >= target };
    }
    if (raw && typeof raw === 'object') {
      const donated = Math.max(0, Math.min(target, Math.floor(Number(raw.donated) || 0)));
      return { id, target, donated, completed: !!raw.completed || donated >= target };
    }
    return { id, target, donated: 0, completed: false };
  }

  isMonumentCompleted(id) {
    return this.getMonumentEntry(id).completed;
  }

  getPendingShards() {
    return calcPendingShards(this.state?.totalEarned || 0, this.getAscensionPerkLevel('shard_fortune'));
  }

  ascendNow() {
    const pending = this.getPendingShards();
    if (pending <= 0) {
      this.sound.playError();
      this.ui.toast(`Reach ${formatMoney(ASCENSION_THRESHOLD)} run earnings to Ascend!`, 'error');
      return false;
    }
    this.sound.unlock();
    // Clear queued 1.2s payouts BEFORE resetting so old $1T bursts never resurrect on top of Prestige run
    this._clearPendingEconomyBatch();
    this.mp?.clearPendingBuffers?.();

    const prevPrestige = Math.max(0, Math.floor(Number(this.state.prestige) || 0));
    const nextPrestige = prevPrestige + 1;
    const nextShards = Math.max(0, Math.floor(Number(this.state.hydroShards) || 0)) + pending;
    const keptPerks = { ...(this.state.ascensionPerks || {}) };
    const keptMonuments = { ...(this.state.monuments || {}) };
    const nextLifetime = Math.max(this.state.lifetimeEarnings || 0, this.state.totalEarned || 0);

    const fresh = this._createDefaultState();
    const kitLvl = Math.max(0, Math.floor(Number(keptPerks.starter_kit) || 0));
    fresh.prestige = nextPrestige;
    fresh.hydroShards = nextShards;
    fresh.ascensionPerks = keptPerks;
    fresh.monuments = keptMonuments;
    fresh.lifetimeEarnings = nextLifetime;
    fresh.cash = 220 + kitLvl * 1500;
    fresh.totalEarned = fresh.cash;
    fresh.stats.totalEarned = fresh.cash;
    fresh.machineInventory = {
      pipe_straight: 2 + kitLvl * 4,
      ...(kitLvl > 0 ? { drill_t1: kitLvl } : {}),
    };

    this.state = fresh;
    this._resetWorldEntitiesToStarter();
    this._updateMegaMonumentsVisuals();
    this._recomputeWaterNetwork();
    this._syncHotbarAndTools();
    this._syncVehicleButton();
    this.teleportToClaim();

    this.mp?.notifyResetWorld?.('ascend', fresh.cash);
    this.mp?.notifyAscend?.(nextPrestige, pending);
    this.saveGame();
    try {
      window.ArcadeAccounts?.saveNow?.({ gameId: 'hydro-dig', force: true });
    } catch (_) {}
    this.sound.playFrenzy?.() || this.sound.playBuy();
    this._spawnParticles(new THREE.Vector3(this.player.x, this.player.y + 1.5, this.player.z), 0xc084fc, 28, 6.2);
    this.ui.toast(`🔮 ASCENDED to Prestige P${nextPrestige}! Earned +${pending} Hydro Shards!`, 'gold');
    this.ui.syncAll(this);
    this.ui.syncAscendUI?.(this);
    return true;
  }

  _resetWorldEntitiesToStarter() {
    for (const it of this.items) this.itemGroup.remove(it.mesh);
    this.items = [];
    this._clearHeldItem();
    this.panDirt = [];
    for (const m of this.machines.values()) this.machineGroup.remove(m.group);
    this.machines.clear();
    this._hoppers = [];
    for (const d of this.helperDrones) this.scene.remove(d.mesh);
    this.helperDrones = [];
    for (const k of ['terrace', 'foundry', 'fence', 'lights', 'statue', 'core', 'skyport', 'obelisk', 'aurora', 'omega']) {
      if (this.decorGroups[k]) {
        this.scene.remove(this.decorGroups[k]);
        delete this.decorGroups[k];
      }
    }
    this.drivingVehicle = null;
    if (this.vehicleMesh) {
      this.scene.remove(this.vehicleMesh);
      this.vehicleMesh = null;
      this._vehicleTypeBuilt = null;
    }
    this._applySiteAtmosphere(this.getCurrentSite(), true);
    this._rebuildDigGridForSite(this.getCurrentSite());
    this._positionMegaMonumentsForSite(this.getCurrentSite());
    this._placeStarterSetup();
  }

  applyRemoteWorldReset(msg) {
    if (!msg || typeof msg !== 'object') return;
    this._clearPendingEconomyBatch();
    this.mp?.clearPendingBuffers?.();

    const mode = msg.mode === 'ascend' ? 'ascend' : 'full';
    const starterCash = Number.isFinite(Number(msg.shared?.cash))
      ? Math.max(0, Math.floor(Number(msg.shared.cash)))
      : 220;
    const prev = this.state || {};
    const fresh = this._createDefaultState();
    if (mode === 'ascend') {
      fresh.prestige = Math.max(0, Math.floor(Number(prev.prestige) || 0));
      fresh.hydroShards = Math.max(0, Math.floor(Number(prev.hydroShards) || 0));
      fresh.ascensionPerks = { ...(prev.ascensionPerks || {}) };
      fresh.lifetimeEarnings = Math.max(Number(prev.lifetimeEarnings) || 0, Number(prev.totalEarned) || 0);
      fresh.monuments = { ...(prev.monuments || {}) };
    }
    fresh.cash = starterCash;
    fresh.totalEarned = starterCash;
    fresh.stats.totalEarned = starterCash;
    if (msg.shared?.machineInventory && typeof msg.shared.machineInventory === 'object') {
      fresh.machineInventory = { ...msg.shared.machineInventory };
    }
    if (msg.shared?.vault && typeof msg.shared.vault === 'object') {
      fresh.vault = { ...msg.shared.vault };
    }
    if (mode === 'full') {
      fresh.monuments = {};
    }

    this.state = fresh;
    this._resetWorldEntitiesToStarter();
    this._updateMegaMonumentsVisuals();
    this._recomputeWaterNetwork();
    this._syncHotbarAndTools();
    this._syncVehicleButton();
    this.teleportToClaim();
    this.saveGame();
    this.ui.syncAll(this);
    this.ui.syncAscendUI?.(this);
    if (this.ui.els?.shopModal && !this.ui.els.shopModal.classList.contains('hidden')) {
      this.ui.renderShop();
    }
    if (this.ui.els?.sitesModal && !this.ui.els.sitesModal.classList.contains('hidden')) {
      this.ui.renderSites();
    }
    const who = msg.by || 'A teammate';
    this.ui.toast(
      mode === 'full'
        ? `🧹 ${who} reset the shared co-op world to a fresh claim!`
        : `🔮 ${who} started a fresh Ascended run!`,
      'aqua'
    );
  }

  buyAscensionPerk(perkId) {
    const perk = getAscensionPerk(perkId);
    if (!perk) return false;
    const cur = this.getAscensionPerkLevel(perkId);
    if (cur >= perk.maxLevel) return false;
    const cost = getAscensionPerkCost(perk, cur);
    if ((this.state.hydroShards || 0) < cost) {
      this.sound.playError();
      this.ui.toast(`Need ${cost} 🔮 Hydro Shards!`, 'error');
      return false;
    }
    this.state.hydroShards -= cost;
    if (!this.state.ascensionPerks) this.state.ascensionPerks = {};
    this.state.ascensionPerks[perkId] = cur + 1;
    this.sound.playBuy();
    this.ui.toast(`✨ Upgraded ${perk.name} to Lv ${cur + 1}!`, 'gold');
    this.saveGame();
    this.ui.syncAll(this);
    this.ui.syncAscendUI?.(this);
    return true;
  }

  donateToMonument(id, rawAmount) {
    const def = MEGA_MONUMENTS.find((m) => m.id === id);
    if (!def) return false;
    const entry = this.getMonumentEntry(id);
    if (entry.completed) {
      this.ui.toast(`${def.icon} ${def.name} is already complete!`, 'gold');
      return false;
    }
    const rem = Math.max(0, def.target - entry.donated);
    const cash = Math.max(0, Math.floor(this.state.cash || 0));
    let amount = 0;
    if (rawAmount === '10%') amount = Math.floor(cash * 0.1);
    else if (rawAmount === '50%') amount = Math.floor(cash * 0.5);
    else if (rawAmount === 'max') amount = cash;
    else amount = Math.floor(Number(rawAmount) || 0);
    amount = Math.max(0, Math.min(amount, cash, rem));
    if (amount <= 0) {
      this.sound.playError();
      this.ui.toast('Need more cash to donate to this Mega-Monument!', 'error');
      return false;
    }
    this.sound.unlock();
    const isOnline = this.mp && this.mp.status === 'online';
    if (isOnline) {
      // Server performs atomic deduction from shared pool & broadcasts shared_sync + monuments_sync
      this.mp.notifyMonumentDonate(id, amount);
      this.ui.toast(`🏛 Donating ${formatMoney(amount)} to ${def.name}...`, 'aqua');
      return true;
    }
    // Solo / offline fallback
    this.state.cash = Math.max(0, this.state.cash - amount);
    const nextDonated = Math.min(def.target, entry.donated + amount);
    const completedNow = nextDonated >= def.target && !entry.completed;
    if (!this.state.monuments) this.state.monuments = {};
    this.state.monuments[id] = { id, donated: nextDonated, completed: nextDonated >= def.target };
    this._updateMegaMonumentsVisuals();
    this.saveGame();
    if (completedNow) {
      this.sound.playFrenzy?.() || this.sound.playBuy();
      this.ui.toast(`🏛 MEGA-MONUMENT COMPLETE: ${def.name}! Reward: ${def.reward}!`, 'gold');
    } else {
      this.sound.playBuy();
      this.ui.toast(`Donated ${formatMoney(amount)} to ${def.name}!`, 'aqua');
    }
    this.ui.syncAll(this);
    if (this.ui.activeTab === 'monuments') this.ui.renderShop();
    return true;
  }

  applyMonumentsSync(monuments, by = null, amount = 0, completedNow = null, silent = false) {
    if (!monuments || typeof monuments !== 'object') return;
    if (!this.state.monuments) this.state.monuments = {};
    for (const def of MEGA_MONUMENTS) {
      const m = monuments[def.id];
      if (!m) continue;
      if (typeof m === 'number') {
        const d = Math.max(0, Math.min(def.target, Math.floor(m)));
        this.state.monuments[def.id] = { id: def.id, donated: d, completed: d >= def.target };
      } else if (typeof m === 'object') {
        const d = Math.max(0, Math.min(def.target, Math.floor(Number(m.donated) || 0)));
        this.state.monuments[def.id] = { id: def.id, donated: d, completed: !!m.completed || d >= def.target };
      }
    }
    this._updateMegaMonumentsVisuals();
    if (!silent && completedNow) {
      const def = MEGA_MONUMENTS.find((x) => x.id === completedNow);
      if (def) {
        this.sound.playFrenzy?.() || this.sound.playBuy();
        this.ui.toast(`🏛 SQUAD WONDER COMPLETE: ${def.name}! Permanent ${def.reward}!`, 'gold');
      }
    } else if (!silent && by && amount > 0) {
      this.ui.toast(`🏛 ${by} donated ${formatMoney(amount)} to Mega-Monument!`, 'aqua');
    }
    this.ui.syncAll(this);
    if (this.ui.activeTab === 'monuments' && this.ui.els?.shopModal && !this.ui.els.shopModal.classList.contains('hidden')) {
      this.ui.renderShop();
    }
  }

  _buildMegaMonuments() {
    while (this._monumentsGroup.children.length) {
      this._monumentsGroup.remove(this._monumentsGroup.children[0]);
    }
    this._monumentObjs = {};
    const xOffsets = [-21, -7, 7, 21];
    MEGA_MONUMENTS.forEach((def, idx) => {
      const root = new THREE.Group();
      root.position.set(xOffsets[idx], 0, 26);

      const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.42 });
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.3 });
      const accentMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: def.id === 'titan_obelisk' ? 0.38 : 0.78,
        metalness: 0.86,
        roughness: 0.16,
      });

      // Stepped octagonal monumental dais with corner buttress beacons
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 5.0, 0.72, 12), darkMat);
      pad.position.y = 0.36;
      const padLip = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.14, 7, 24), this.mats.brass);
      padLip.rotation.x = Math.PI / 2;
      padLip.position.y = 0.72;

      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(3.85, 0.16, 10, 28),
        new THREE.MeshStandardMaterial({
          color: def.color,
          emissive: def.color,
          emissiveIntensity: 0.9,
          roughness: 0.15,
        })
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.y = 0.76;

      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 1.4, 8), plinthMat);
        post.position.set(Math.cos(ang) * 4.05, 0.95, Math.sin(ang) * 4.05);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), this.mats.brass);
        cap.position.set(Math.cos(ang) * 4.05, 1.65, Math.sin(ang) * 4.05);
        root.add(post, cap);
      }

      const stage1 = new THREE.Group(); // 25% sculpted flared base plinth
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 3.25, 3.1, 12), plinthMat);
      plinth.position.y = 2.2;
      const plinthCollar = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.2, 8, 22), this.mats.brass);
      plinthCollar.rotation.x = Math.PI / 2;
      plinthCollar.position.y = 3.65;
      stage1.add(plinth, plinthCollar);

      const stage2 = new THREE.Group(); // 50% iconic sculpted landmark body
      const body = new THREE.Group();
      if (def.id === 'titan_obelisk') {
        body.position.y = 3.7;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 2.05, 9.8, 8), accentMat);
        spire.position.y = 4.9;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.8, 8), this.mats.gold);
        cap.position.y = 10.6;
        for (const ry of [2.5, 5.5, 8.2]) {
          const r = 2.05 - (ry / 9.8) * 1.18;
          const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.14, 7, 16), this.mats.brass);
          band.rotation.x = Math.PI / 2;
          band.position.y = ry;
          body.add(band);
        }
        body.add(spire, cap);
      } else if (def.id === 'crystal_tower') {
        body.position.y = 8.0;
        const main = new THREE.Mesh(new THREE.OctahedronGeometry(2.2, 0), accentMat);
        main.scale.y = 2.4;
        body.add(main);
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), accentMat);
          shard.scale.set(0.68, 2.1, 0.68);
          shard.position.set(Math.cos(ang) * 1.85, -1.7, Math.sin(ang) * 1.85);
          shard.rotation.z = Math.cos(ang) * -0.28;
          shard.rotation.x = Math.sin(ang) * 0.28;
          body.add(shard);
        }
      } else if (def.id === 'orbital_ring') {
        body.position.y = 9.5;
        const outer = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.48, 12, 30), accentMat);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.26, 8, 24), this.mats.gold);
        inner.rotation.y = Math.PI / 2;
        inner.rotation.x = Math.PI / 4;
        body.add(outer, inner);
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2;
          const node = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), this.mats.brass);
          node.position.set(Math.cos(ang) * 4.2, Math.sin(ang) * 4.2, 0);
          body.add(node);
        }
      } else {
        // infinity_citadel: domed tiered spire with flying buttress arches
        body.position.y = 3.7;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.55, 8.8, 12), accentMat);
        tower.position.y = 4.4;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), this.mats.gold);
        dome.position.y = 8.75;
        for (let i = 0; i < 4; i++) {
          const arch = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.22, 8, 16, Math.PI * 0.52), this.mats.brass);
          arch.rotation.y = (i * Math.PI) / 2;
          arch.position.y = 0.6;
          body.add(arch);
        }
        body.add(tower, dome);
      }
      stage2.add(body);

      const stage3 = new THREE.Group(); // 100% crown halo / faceted apex / sky beam
      const apex = new THREE.Group();
      apex.position.y = def.id === 'orbital_ring' ? 9.5 : 15.2;
      const apexMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: def.color,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.08,
      });
      const halo = new THREE.Mesh(
        def.id === 'orbital_ring' ? new THREE.OctahedronGeometry(1.8, 0) : new THREE.TorusGeometry(3.15, 0.24, 10, 28),
        apexMat
      );
      if (def.id !== 'orbital_ring') {
        halo.rotation.x = Math.PI / 2;
        const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), apexMat);
        crownGem.scale.y = 1.45;
        apex.add(crownGem);
      }
      apex.add(halo);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.9, 32, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: def.color,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.position.y = 22;
      stage3.add(apex, beam);

      root.add(pad, padLip, glowRing, stage1, stage2, stage3);
      this._monumentsGroup.add(root);
      this._monumentObjs[def.id] = { root, stage1, stage2, stage3, body, apex, glowRing };
    });
    this._positionMegaMonumentsForSite(this.getCurrentSite());
    this._updateMegaMonumentsVisuals();
  }

  _positionMegaMonumentsForSite(site) {
    const b = this.getPitBounds(site);
    const zPos = b.edge + 15.5;
    const xOffsets = [-22, -7.5, 7.5, 22];
    MEGA_MONUMENTS.forEach((def, idx) => {
      const obj = this._monumentObjs[def.id];
      if (obj) obj.root.position.set(xOffsets[idx], 0, zPos);
    });
  }

  _updateMegaMonumentsVisuals() {
    for (const def of MEGA_MONUMENTS) {
      const obj = this._monumentObjs[def.id];
      if (!obj) continue;
      const entry = this.getMonumentEntry(def.id);
      const pct = entry.donated / Math.max(1, entry.target);
      obj.stage1.visible = pct >= 0.05;
      obj.stage2.visible = pct >= 0.35;
      obj.stage3.visible = entry.completed || pct >= 0.999;
      obj.glowRing.material.emissiveIntensity = entry.completed ? 1.8 : 0.35 + pct * 0.9;
      if (obj.stage1.visible && !entry.completed) {
        const s = Math.max(0.45, Math.min(1, 0.45 + pct * 0.55));
        obj.stage1.scale.y = s;
      } else {
        obj.stage1.scale.y = 1;
      }
      if (obj.stage2.visible && !entry.completed) {
        const s2 = Math.max(0.45, Math.min(1, (pct - 0.3) / 0.65));
        obj.stage2.scale.setScalar(s2);
      } else {
        obj.stage2.scale.setScalar(1);
      }
    }
  }

  setWorldEvent(ev, showToast = true) {
    const prevId = this.activeWorldEvent?.id || null;
    if (ev && ev.id && WORLD_EVENTS[ev.id] && Number(ev.endsAt) > Date.now()) {
      this.activeWorldEvent = {
        id: ev.id,
        name: ev.name || WORLD_EVENTS[ev.id].name,
        endsAt: Number(ev.endsAt),
      };
      if (showToast && prevId !== ev.id) {
        const meta = WORLD_EVENTS[ev.id];
        this.ui.toast(`${meta.icon} WORLD EVENT: ${meta.name}! ${meta.sub}`, 'gold');
        this.sound.playFrenzy?.();
      }
    } else {
      this.activeWorldEvent = null;
      if (showToast && prevId) {
        this.ui.toast(`World Event ended — back to steady digging!`, 'aqua');
      }
    }
    if (prevId === 'hydro_flood' || this.activeWorldEvent?.id === 'hydro_flood') {
      this._recomputeWaterNetwork();
    }
    this.ui.syncWorldEventUI?.(this);
  }

  isWorldEventActive(id) {
    if (!this.activeWorldEvent) return false;
    if (Date.now() >= this.activeWorldEvent.endsAt) return false;
    return !id || this.activeWorldEvent.id === id;
  }

  _updateWorldEvents(dt) {
    // Expire finished event
    if (this.activeWorldEvent && Date.now() >= this.activeWorldEvent.endsAt) {
      this.setWorldEvent(null, true);
    }

    // Gentle offline/solo fallback timer so solo players experience events too!
    const serverDrivesEvents = this.mp && this.mp.status === 'online' && this.mp.hasServerWorldEvent;
    if (!this.activeWorldEvent && !serverDrivesEvents) {
      this._offlineEventCooldown -= dt;
      if (this._offlineEventCooldown <= 0) {
        this._offlineEventCooldown = 270; // ~4.5 minutes between solo events
        const ids = ['meteor_shower', 'golden_vein', 'hydro_flood'];
        const pick = ids[Math.floor(Math.random() * ids.length)];
        this.setWorldEvent({ id: pick, name: WORLD_EVENTS[pick].name, endsAt: Date.now() + 75_000 }, true);
      }
    }

    // Animate Mega-Monuments gently
    for (const def of MEGA_MONUMENTS) {
      const obj = this._monumentObjs[def.id];
      if (!obj) continue;
      if (obj.stage2.visible) {
        if (def.id === 'orbital_ring' || def.id === 'crystal_tower') obj.body.rotation.y += dt * 0.45;
      }
      if (obj.stage3.visible) {
        obj.apex.rotation.y -= dt * 0.85;
      }
    }

    // Meteor Shower: drop sparkling star-ores into the pit!
    if (this.isWorldEventActive('meteor_shower')) {
      this._meteorTimer -= dt;
      if (this._meteorTimer <= 0) {
        this._meteorTimer = 4.2;
        const b = this.getPitBounds();
        const mx = (Math.random() * 2 - 1) * (b.edge - 2.5);
        const mz = (Math.random() * 2 - 1) * (b.edge - 2.5);
        const res = Math.random() < 0.7 ? 'meteor_ore' : 'rainbow';
        this._spawnItem(res, mx, 11.5, mz, (Math.random() - 0.5) * 1.5, -2.5, (Math.random() - 0.5) * 1.5, 1.35);
        this._spawnParticles(new THREE.Vector3(mx, 2.0, mz), 0xfb923c, this._isMobilePerf ? 5 : 14, 4.8);
        this._spawnPopup(new THREE.Vector3(mx, 2.8, mz), '☄️ STAR-ORE!', '#fde047');
        this.sound.playGem();
      }
    }

    this._eventTimerAccum += dt;
    if (this._eventTimerAccum >= 0.25) {
      this._eventTimerAccum = 0;
      if (this.activeWorldEvent) this.ui.syncWorldEventUI?.(this);
    }
  }

  getSellMultiplier() {
    const mkt = this.state.upgrades.upg_market || 0;
    const siteComp = this.state.upgrades.upg_site_yield || 0;
    const siteMult = this.getCurrentSite().mult || 1;
    let terminals = 0;
    for (const m of this.machines.values()) {
      if (m.type === 'auto_contract') terminals++;
    }
    const termBoost = 1 + Math.min(5, terminals) * 0.35;
    let baseMult = (1 + mkt * 0.14) * (1 + siteComp * 0.18) * siteMult * termBoost;
    if (this.state.upgrades.world_foundry) baseMult *= 1.25;
    if (this.state.upgrades.world_skyport) baseMult *= 1.35;
    if (this.state.upgrades.decor_statue) baseMult *= 1.15;
    if (this.state.upgrades.decor_core) baseMult *= 2.0;
    if (this.state.upgrades.decor_omega) baseMult *= 3.0;
    // Soft-cap runaway basic stacking so players experience all 6 biomes smoothly
    let mult = this._softCapMultiplier(baseMult);
    // Permanent Prestige / Ascension / Monument / Co-op bonuses apply cleanly on top!
    mult *= 1 + (this.state.prestige || 0) * 0.25;
    mult *= 1 + this.getAscensionPerkLevel('hydro_surge') * 0.25;
    if (this.isMonumentCompleted('titan_obelisk')) mult *= 1.25;
    if (this.isMonumentCompleted('infinity_citadel')) mult *= 2.0;
    if (this.mp?.isFrenzyActive?.()) mult *= 2.0;
    return mult;
  }

  getForgeMultiplier() {
    const base = 1 + (this.state.upgrades.upg_forge || 0) * 0.16;
    const aura = 1 + this.getAscensionPerkLevel('auto_smelt') * 0.2;
    return base * aura;
  }

  getLuckMultiplier() {
    let mult = 1 + (this.state.upgrades.upg_luck || 0) * 0.18;
    if ((this.state.ownedTools.scanner || 0) >= 2) mult *= 1.15;
    if (this.state.upgrades.exp_terrace) mult *= 1.25;
    if (this.state.upgrades.decor_obelisk) mult *= 1.4;
    if (this.isMonumentCompleted('orbital_ring')) mult *= 1.5;
    if (this.isWorldEventActive('golden_vein')) mult *= 2.5;
    if (this.mp?.isFrenzyActive?.()) mult *= 2.0;
    return mult;
  }

  getSpeedMultiplier() {
    let mult = 1 + (this.state.upgrades.upg_drill_speed || 0) * 0.15;
    if (this.state.upgrades.decor_core) mult *= 2.0;
    if (this.state.upgrades.decor_aurora) mult *= 1.5;
    if (this.state.upgrades.decor_omega) mult *= 2.0;
    const wrenchLvl = this.state.ownedTools.wrench || 0;
    if (wrenchLvl >= 3) mult *= 1.35;
    else if (wrenchLvl >= 2) mult *= 1.15;
    mult *= 1 + this.getAscensionPerkLevel('overclock_core') * 0.2;
    if (this.isMonumentCompleted('crystal_tower')) mult *= 1.3;
    return mult;
  }

  getMaxDigDepth() {
    const site = this.getCurrentSite();
    let max = site.baseMaxDepth || 4;
    if (this.state.upgrades.exp_tier2) max += 2;
    if (this.state.upgrades.exp_tier3) max += 2;
    if (this.state.upgrades.exp_tier4) max += 2;
    if (this.state.upgrades.exp_tier5) max += 3;
    return Math.min(12, max);
  }

  getItemValue(resId, extraMult = 1) {
    const def = RESOURCES[resId];
    if (!def || def.value <= 0) return 0;
    let val = def.value * this.getSellMultiplier() * extraMult;
    if (def.kind === 'bar' || def.kind === 'cutgem') {
      val *= this.getForgeMultiplier();
    }
    if (def.kind === 'bar') {
      val *= 1 + (this.state.upgrades.upg_smelt_speed || 0) * 0.2;
    }
    if (def.kind === 'gem' || def.kind === 'cutgem') {
      val *= 1 + (this.state.upgrades.upg_gem_purity || 0) * 0.22;
    }
    return Math.round(val);
  }

  getNetWorth() {
    let nw = this.state.cash;
    for (const [res, qty] of Object.entries(this.state.vault)) {
      nw += this.getItemValue(res) * qty;
    }
    for (const m of this.machines.values()) {
      const def = SHOP_ITEMS.find((s) => s.machineType === m.type);
      if (def) nw += Math.round(def.price * 0.8);
    }
    for (const [mType, qty] of Object.entries(this.state.machineInventory)) {
      if (qty <= 0) continue;
      const def = SHOP_ITEMS.find((s) => s.machineType === mType);
      if (def) nw += def.price * qty;
    }
    return Math.round(nw);
  }

  _rollResource(depth, luckBonus = 1) {
    const luck = Math.max(0.5, this.getLuckMultiplier() * luckBonus);
    const siteId = this.state?.currentSite || 'riverbank';
    let table;
    if (siteId === 'aether_caldera') {
      table = [
        ['solarite', (depth >= 7 ? 16 : 7) * luck],
        ['void_shard', (depth >= 5 ? 20 : 10) * luck],
        ['rainbow', 18 * luck],
        ['cryon', 16],
        ['cloutium', 14],
        ['diamond', 14],
      ];
    } else if (siteId === 'frost_glacier') {
      table = [
        ['cryon', (depth >= 5 ? 20 : 11) * luck],
        ['rainbow', 10 * luck],
        ['diamond', 20 * luck],
        ['cloutium', 16],
        ['amethyst', 14],
        ['sapphire', 14],
      ];
    } else if (siteId === 'volcanic_basalt') {
      table = [
        ['magma_core', (depth >= 4 ? 22 : 12) * luck],
        ['cloutium', 14 * luck],
        ['diamond', 14 * luck],
        ['sunstone', 16],
        ['ruby', 16],
        ['gold', 14],
      ];
    } else if (siteId === 'emerald_canyon') {
      table = [
        ['sunstone', 12 * luck],
        ['diamond', 12 * luck],
        ['emerald', 24 * luck],
        ['amethyst', 18],
        ['sapphire', 14],
        ['gold', 16],
      ];
    } else if (siteId === 'sunset_clay') {
      table = [
        ['sunstone', (depth >= 3 ? 12 : 5) * luck],
        ['ruby', 18 * luck],
        ['sapphire', 16 * luck],
        ['emerald', 10 * luck],
        ['gold', 24],
        ['copper', 16],
      ];
    } else if (depth >= 5) {
      table = [
        ['rainbow', 8 * luck],
        ['cloutium', 14 * luck],
        ['diamond', 16 * luck],
        ['amethyst', 18],
        ['emerald', 16],
        ['gold', 16],
        ['ruby', 12],
      ];
    } else if (depth >= 3) {
      table = [
        ['cloutium', 5 * luck],
        ['diamond', 11 * luck],
        ['amethyst', 14 * luck],
        ['emerald', 18],
        ['sapphire', 16],
        ['ruby', 16],
        ['gold', 20],
      ];
    } else if (depth >= 1) {
      table = [
        ['emerald', 5 * luck],
        ['sapphire', 9 * luck],
        ['ruby', 12 * luck],
        ['gold', 22],
        ['iron', 28],
        ['copper', 24],
      ];
    } else {
      table = [
        ['ruby', 6 * luck],
        ['gold', 16 * luck],
        ['iron', 36],
        ['copper', 42],
      ];
    }

    let totalWeight = 0;
    for (const [, w] of table) totalWeight += w;
    let r = Math.random() * totalWeight;
    for (const [id, w] of table) {
      r -= w;
      if (r <= 0) return id;
    }
    return table[table.length - 1][0];
  }

  // ==================== CONTRACT TRACKING ====================
  _trackMetric(key, amount = 1, setMax = false) {
    const prev = this.state.stats[key] || 0;
    if (setMax) {
      this.state.stats[key] = Math.max(prev, amount);
    } else {
      this.state.stats[key] = prev + amount;
    }
    const next = this.state.stats[key];
    const delta = setMax ? Math.max(0, Math.round(next - prev)) : Math.round(amount);
    if (delta > 0 && this.mp?.notifyGoalDelta) {
      if (key === 'dirtDug') this.mp.notifyGoalDelta('dug', delta);
      else if (key === 'machinesPlaced') this.mp.notifyGoalDelta('machines', delta);
      else if (key === 'itemsWashed') this.mp.notifyGoalDelta('washed', delta);
      else if (key === 'gemsFound') this.mp.notifyGoalDelta('gems', delta);
      else if (key === 'totalEarned') this.mp.notifyGoalDelta('earned', delta);
    }
    this._checkContract();
  }

  _checkContract() {
    const idx = this.state.contractIndex;
    if (idx >= CONTRACTS.length) return;
    const c = CONTRACTS[idx];
    const val = this.state.stats[c.metric] || 0;
    if (val >= c.target) {
      const guildBoost = 1 + this.getAscensionPerkLevel('guild_contracts') * 0.35;
      const cMult = (1 + (this.state.upgrades.upg_contract_mult || 0) * 0.25) * guildBoost * (this._econRewardMult || 1);
      const payout = Math.round(c.reward * cMult);
      this.state.cash += payout;
      this.state.totalEarned += payout;
      this.state.lifetimeEarnings = Math.max(this.state.lifetimeEarnings || 0, this.state.totalEarned);
      this.state.stats.totalEarned = this.state.totalEarned;
      this.state.contractIndex += 1;
      this.mp?.notifyCashDelta(payout, 'contract');
      this._logEconomy('earn', { amount: payout, source: `contract:${c.title}` });
      this.sound.playSell();
      this.ui.toast(`Contract Complete: ${c.title}! +${formatMoney(payout)}`, 'gold');
    }
  }

  // ==================== HOTBAR SYNC ====================
  _syncHotbarAndTools() {
    const base = [
      { id: 'shovel', kind: 'tool' },
      { id: 'pan', kind: 'tool' },
      { id: 'pickaxe', kind: 'tool' },
      { id: 'bucket', kind: 'tool' },
      { id: 'wrench', kind: 'tool' },
      { id: 'hand', kind: 'tool' },
    ];
    for (const [mType, count] of Object.entries(this.state.machineInventory)) {
      if (count > 0) base.push({ id: mType, kind: 'machine', qty: count });
    }
    this.hotbarSlots = base;
    if (this.selectedHotbar >= this.hotbarSlots.length) {
      this.selectedHotbar = Math.max(0, this.hotbarSlots.length - 1);
    }
    this._refreshViewTool();
  }

  // ==================== VAULT & SELLING ====================
  sellAllCarriedAndVault() {
    this.sound.unlock();
    let total = 0;
    let soldCount = 0;
    const soldDeltas = [];
    for (const [resId, qty] of Object.entries(this.state.vault)) {
      if (qty > 0 && RESOURCES[resId]?.value > 0) {
        total += this.getItemValue(resId) * qty;
        soldCount += qty;
        soldDeltas.push([resId, -qty]);
        delete this.state.vault[resId];
      }
    }
    if (this.heldItem) {
      const val = this.getItemValue(this.heldItem.resId, this.heldItem.valueMult || 1);
      if (val > 0) {
        total += val;
        soldCount++;
        this._clearHeldItem();
      }
    }
    if (total > 0) {
      const interestMult = 1 + (this.state.upgrades.upg_vault_interest || 0) * 0.06;
      const finalTotal = Math.round(total * interestMult * (this._econRewardMult || 1));
      this.state.cash = Math.round((this.state.cash + finalTotal) * 100) / 100;
      this.state.totalEarned += finalTotal;
      this.state.lifetimeEarnings = Math.max(this.state.lifetimeEarnings || 0, this.state.totalEarned);
      // #11: Per-item deltas instead of vault_replace so concurrent teammate ores are never wiped
      for (const [resId, d] of soldDeltas) {
        this.mp?.notifyVaultDelta(resId, d);
      }
      this.mp?.notifyCashDelta(finalTotal, `sell_${soldCount}`);
      this._logEconomy('earn', { amount: finalTotal, source: `sell_${soldCount}_items` });
      this._trackMetric('itemsSold', soldCount);
      this._trackMetric('totalEarned', this.state.totalEarned, true);
      this.sound.playSell();
      this._spawnPopup(new THREE.Vector3(this.player.x, this.player.y + 2.2, this.player.z), `+${formatMoney(finalTotal)}`, '#ffe07d');
      this.ui.toast(`Sold ${soldCount} items for ${formatMoney(finalTotal)}!`, 'gold');
      this.ui.syncAll(this);
    } else {
      this.ui.toast('No ores or gems to sell yet!');
    }
  }

  smeltAllVault() {
    this.sound.unlock();
    let count = 0;
    const vaultDeltas = {};
    for (const [resId, qty] of Object.entries({ ...this.state.vault })) {
      const def = RESOURCES[resId];
      if (!def || qty <= 0) continue;
      if (def.smeltsTo) {
        this.state.vault[def.smeltsTo] = (this.state.vault[def.smeltsTo] || 0) + qty;
        delete this.state.vault[resId];
        vaultDeltas[resId] = (vaultDeltas[resId] || 0) - qty;
        vaultDeltas[def.smeltsTo] = (vaultDeltas[def.smeltsTo] || 0) + qty;
        count += qty;
      } else if (def.polishesTo && this.state.upgrades.world_foundry) {
        this.state.vault[def.polishesTo] = (this.state.vault[def.polishesTo] || 0) + qty;
        delete this.state.vault[resId];
        vaultDeltas[resId] = (vaultDeltas[resId] || 0) - qty;
        vaultDeltas[def.polishesTo] = (vaultDeltas[def.polishesTo] || 0) + qty;
        count += qty;
      }
    }
    if (count > 0) {
      for (const [resId, d] of Object.entries(vaultDeltas)) {
        if (d !== 0) this.mp?.notifyVaultDelta(resId, d);
      }
      this._trackMetric('itemsSmelted', count);
      this.sound.playSmelt();
      this.ui.toast(`Smelted ${count} ores into gleaming ingots!`, 'gold');
      this.ui.syncAll(this);
      this.ui.renderVault();
    } else {
      this.ui.toast('No raw ores in vault to smelt!');
    }
  }

  vacuumLooseItems() {
    let count = 0;
    const vaultDeltas = {};
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.resId !== 'dirt') {
        this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
        vaultDeltas[it.resId] = (vaultDeltas[it.resId] || 0) + 1;
        count++;
      }
      this.itemGroup.remove(it.mesh);
      this.items.splice(i, 1);
    }
    if (count > 0) {
      for (const [resId, d] of Object.entries(vaultDeltas)) {
        this.mp?.notifyVaultDelta(resId, d);
      }
    }
    this.ui.toast(`Collected ${count} loose items into your Vault!`, 'aqua');
    this.ui.syncAll(this);
  }

  // ==================== WORLD HEIGHT & PHYSICS HELPERS ====================
  getTerrainY(x, z) {
    const b = this.getPitBounds();
    // Raised wooden dock near river center
    if (x >= -3.0 && x <= 3.0 && z >= -b.edge - 2.2 && z <= -b.edge + 1.0) return 0.09;
    // Raised wooden bridge leading north across the river
    const brX = 17 + b.eastOffset;
    if (x >= brX - 2.2 && x <= brX + 2.2 && z >= -b.edge - 9.25 && z <= -b.edge + 1.25) return 0.33;
    // River zone
    if (z < -b.edge + 0.1 && z > -b.edge - 8.2) return -1.5;
    // Claim dig grid
    const gx = Math.round(x / CELL) * CELL;
    const gz = Math.round(z / CELL) * CELL;
    const cell = this.cells.get(`${gx},${gz}`);
    if (cell) return -cell.depth * 0.75;
    return 0;
  }

  // ==================== 9.7 TOOL COOLDOWN (SHOVEL / PICKAXE / PAN) ====================
  _getDigCooldown(toolId = 'shovel') {
    const lvl = this.state?.ownedTools?.[toolId] || 1;
    const upgShovel = this.state?.upgrades?.upg_shovel || 0;
    const speedReduction = (lvl - 1) * 0.045 + upgShovel * 0.03;
    return Math.max(0.24, Math.min(0.55, 0.50 - speedReduction));
  }

  _startToolCooldown(toolId = 'shovel') {
    const dur = this._getDigCooldown(toolId);
    this._toolCooldownMax = dur;
    this._toolCooldown = dur;
  }

  // ==================== 9.7 EXCLUSIVE AETHER VEHICLES ====================
  _getBestOwnedVehicle() {
    if (this.state?.upgrades?.veh_star_hauler) return 'star_hauler';
    if (this.state?.upgrades?.veh_aether_buggy) return 'aether_buggy';
    return null;
  }

  _syncVehicleButton() {
    const best = this._getBestOwnedVehicle();
    const btn = document.getElementById('btn-vehicle');
    const lbl = document.getElementById('vehicle-btn-label');
    const touchBtn = document.getElementById('touch-drive-btn');
    if (btn) {
      btn.classList.toggle('hidden', !best);
      btn.classList.toggle('active-toggle', Boolean(this.drivingVehicle));
      btn.setAttribute('aria-pressed', String(Boolean(this.drivingVehicle)));
    }
    if (lbl) {
      lbl.textContent = this.drivingVehicle ? 'Exit' : 'Drive';
    }
    if (touchBtn) {
      touchBtn.classList.toggle('hidden', !best);
      touchBtn.classList.toggle('pressed', Boolean(this.drivingVehicle));
    }
    if (best && this._vehicleTypeBuilt !== best) {
      this._buildVehicleMesh(best);
    }
  }

  _buildVehicleMesh(vehId) {
    if (this.vehicleMesh) {
      this.scene.remove(this.vehicleMesh);
      this.vehicleMesh = null;
    }
    this._vehicleThrusters = [];
    this._vehicleLight = null;
    this._vehicleTypeBuilt = vehId;

    const isHauler = vehId === 'star_hauler';
    const g = new THREE.Group();
    const bodyCol = isHauler ? 0x1e1b2e : 0x4c1d95;
    const accentCol = isHauler ? 0xfacc15 : 0x38d6f5;
    const glowCol = isHauler ? 0xf59e0b : 0xd946ef;

    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyCol, metalness: 0.76, roughness: 0.22 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, metalness: 0.86, roughness: 0.18, emissive: accentCol, emissiveIntensity: 0.38 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.45, transparent: true, opacity: 0.72, roughness: 0.06, metalness: 0.35 });
    const thrusterMat = new THREE.MeshStandardMaterial({ color: glowCol, emissive: glowCol, emissiveIntensity: 2.2, roughness: 0.1 });

    const w = isHauler ? 2.5 : 1.78;
    const cy = isHauler ? 0.98 : 0.72;
    const d = isHauler ? 4.1 : 3.05;

    // Sleek sculpted rounded fuselage (capsule body + tapered aerodynamic nose cone)
    const hull = new THREE.Mesh(
      new THREE.CapsuleGeometry(isHauler ? 0.62 : 0.42, isHauler ? 2.65 : 1.95, 6, 14),
      bodyMat
    );
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(isHauler ? 1.9 : 1.85, 1, isHauler ? 0.78 : 0.74);
    hull.position.y = cy;
    g.add(hull);

    // Tapered front nose fairing
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(isHauler ? 0.88 : 0.62, 12, 8),
      accentMat
    );
    nose.scale.set(isHauler ? 1.2 : 1.15, isHauler ? 0.42 : 0.38, 1.0);
    nose.position.set(0, cy - 0.04, d * 0.44);
    g.add(nose);

    // Sculpted side neon strake pods
    for (const sx of [-1, 1]) {
      const sponson = new THREE.Mesh(
        new THREE.CapsuleGeometry(isHauler ? 0.28 : 0.2, isHauler ? 2.7 : 1.9, 5, 10),
        bodyMat
      );
      sponson.rotation.x = Math.PI / 2;
      sponson.position.set(sx * (w * 0.46), cy - 0.06, isHauler ? -0.15 : -0.1);
      const neonStrip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055, isHauler ? 2.55 : 1.85, 4, 8),
        accentMat
      );
      neonStrip.rotation.x = Math.PI / 2;
      neonStrip.position.set(sx * (w * 0.56), cy + 0.04, isHauler ? -0.15 : -0.05);
      g.add(sponson, neonStrip);
    }

    // Curved teardrop glass canopy
    const canopy = new THREE.Mesh(
      new THREE.SphereGeometry(isHauler ? 0.92 : 0.68, 14, 10),
      glassMat
    );
    canopy.scale.set(isHauler ? 0.96 : 0.92, isHauler ? 0.58 : 0.54, isHauler ? 1.32 : 1.28);
    canopy.position.set(0, cy + (isHauler ? 0.48 : 0.36), isHauler ? 0.62 : 0.14);
    const canopyFrame = new THREE.Mesh(
      new THREE.TorusGeometry(isHauler ? 0.86 : 0.64, 0.055, 6, 18, Math.PI),
      accentMat
    );
    canopyFrame.rotation.x = Math.PI * 0.12;
    canopyFrame.position.set(0, cy + (isHauler ? 0.4 : 0.28), isHauler ? 0.55 : 0.1);
    g.add(canopy, canopyFrame);

    // Swept rear aero spoiler & tail fin
    const spoilerBar = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, w * 0.92, 4, 8),
      accentMat
    );
    spoilerBar.rotation.z = Math.PI / 2;
    spoilerBar.position.set(0, cy + (isHauler ? 0.95 : 0.62), -d * 0.44);
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, isHauler ? 0.95 : 0.65, 4), bodyMat);
      fin.scale.set(0.28, 1, 1.55);
      fin.position.set(sx * (w * 0.36), cy + (isHauler ? 0.55 : 0.34), -d * 0.42);
      fin.rotation.x = -0.35;
      g.add(fin);
    }
    g.add(spoilerBar);

    if (isHauler) {
      // Heavy sculpted cargo reactor bay with brass containment arches & floating crystal core
      const bay = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 1.5, 10), bodyMat);
      bay.rotation.x = Math.PI / 2;
      bay.scale.set(1.12, 1, 0.66);
      bay.position.set(0, cy + 0.52, -1.05);
      for (const az of [-0.6, -1.05, -1.5]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.065, 6, 14, Math.PI), accentMat);
        rib.position.set(0, cy + 0.58, az);
        g.add(rib);
      }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), thrusterMat);
      core.position.set(0, cy + 1.08, -1.05);
      g.add(bay, core);
      this._vehicleThrusters.push(core);
    }

    // Quad ducted hover-thruster nacelles (torus shroud + glowing conical exhaust plume)
    const podOffsets = isHauler
      ? [[-1.42, 0.46, -1.2], [1.42, 0.46, -1.2], [-1.42, 0.46, 1.2], [1.42, 0.46, 1.2]]
      : [[-1.02, 0.36, -0.92], [1.02, 0.36, -0.92], [-1.02, 0.36, 0.92], [1.02, 0.36, 0.92]];
    const podR = isHauler ? 0.42 : 0.31;
    for (const [px, py, pz] of podOffsets) {
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(podR, podR * 0.24, 7, 14), accentMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(px, py + 0.14, pz);
      const glow = new THREE.Mesh(new THREE.ConeGeometry(podR * 0.72, 0.26, 10), thrusterMat);
      glow.rotation.x = Math.PI;
      glow.position.set(px, py - 0.04, pz);
      g.add(shroud, glow);
      this._vehicleThrusters.push(glow);
    }

    // Rear twin booster nozzles + curved front headlights
    for (const sx of [-1, 1]) {
      const rearJet = new THREE.Mesh(new THREE.ConeGeometry(isHauler ? 0.28 : 0.18, 0.36, 10), thrusterMat);
      rearJet.rotation.x = -Math.PI / 2;
      rearJet.position.set(sx * (w * 0.24), cy - 0.02, -d * 0.52);
      g.add(rearJet);
      this._vehicleThrusters.push(rearJet);
    }
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    for (const lx of [-w * 0.3, w * 0.3]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), lampMat);
      bulb.scale.set(1.25, 0.7, 0.7);
      bulb.position.set(lx, cy + 0.02, d * 0.5);
      g.add(bulb);
    }
    const headlight = new THREE.PointLight(0xfff3b0, 0, isHauler ? 24 : 18, 1.4);
    headlight.position.set(0, cy + 0.6, d * 0.6 + 1.5);
    headlight.visible = !!this.gfx?.pointLights;
    g.add(headlight);
    this._vehicleLight = headlight;

    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const b = this.getPitBounds();
    this.vehiclePos.set(b.edge + 3.0, this.getTerrainY(b.edge + 3.0, -4.5), -4.5);
    g.position.copy(this.vehiclePos);
    g.rotation.y = this.vehicleYaw + Math.PI;
    this.vehicleMesh = g;
    this.scene.add(g);
  }

  toggleVehicle() {
    const best = this._getBestOwnedVehicle();
    if (!best) {
      this.sound.playError();
      this.ui.toast('Unlock an Aether Vehicle in Shop → Claim & World (requires Aether Core Caldera)!', 'error');
      return;
    }
    if (!this.vehicleMesh || this._vehicleTypeBuilt !== best) {
      this._buildVehicleMesh(best);
    }
    if (this.drivingVehicle) {
      this.drivingVehicle = null;
      this.player.x += 2.2;
      this.player.y = this.getTerrainY(this.player.x, this.player.z);
      this.avatar.visible = this.cameraMode === 'tp';
      if (this._vehicleLight) this._vehicleLight.intensity = 0;
      this.ui.toast('Exited vehicle (F to drive)', 'aqua');
      this.sound.playClink(false);
    } else {
      this.drivingVehicle = best;
      this.vehiclePos.set(this.player.x, this.player.y, this.player.z);
      this.vehicleYaw = this.player.yaw;
      this.avatar.visible = false;
      if (this._vehicleLight) {
        const allow = !!this.gfx?.pointLights;
        this._vehicleLight.visible = allow;
        this._vehicleLight.intensity = allow ? (this.timeOfDay === 2 ? 42 : 16) : 0;
      }
      const name = best === 'star_hauler' ? 'Star-Hauler Mining Rig' : 'Aether Hover-Buggy';
      this.ui.toast(`Driving ${name}! Auto-scooping ores • F to Exit`, 'gold');
      this.sound.playTravel();
    }
    this._syncVehicleButton();
  }

  // ==================== ITEMS, PARTICLES, POPUPS ====================
  _spawnItem(resId, x, y, z, vx = 0, vy = 2.6, vz = 0, valueMult = 1, depth = null) {
    const maxItems = this.gfx?.maxLooseItems ?? MAX_LOOSE_ITEMS;
    while (this.items.length >= maxItems) {
      // Auto-bank oldest non-dirt item directly into Vault so ZERO cash is lost & FPS stays smooth
      const idx = this.items.findIndex((i) => i.resId !== 'dirt');
      const remIdx = idx >= 0 ? idx : 0;
      const old = this.items.splice(remIdx, 1)[0];
      if (old.resId !== 'dirt') {
        this.state.vault[old.resId] = (this.state.vault[old.resId] || 0) + 1;
        this.mp?.notifyVaultDelta(old.resId, 1);
      }
      this.itemGroup.remove(old.mesh);
    }
    const mesh = createResourceMesh(resId, resId === 'dirt' ? 1.0 : 1.05);
    mesh.castShadow = !!this.gfx?.castSmallShadows;
    mesh.position.set(x, y, z);
    this.itemGroup.add(mesh);
    const gx = Math.round(x / CELL) * CELL;
    const gz = Math.round(z / CELL) * CELL;
    const cell = this.cells.get(`${gx},${gz}`);
    const itemDepth = depth !== null ? depth : (cell ? cell.depth : 0);
    this.items.push({
      resId,
      mesh,
      x, y, z,
      vx: vx || (Math.random() - 0.5) * 1.4,
      vy,
      vz: vz || (Math.random() - 0.5) * 1.4,
      valueMult,
      depth: itemDepth,
      age: 0,
      onBelt: false,
      lastMachineKey: null,
    });
  }

  _clearHeldItem() {
    if (this.heldItem) {
      this.heldItemAnchor.remove(this.heldItem.mesh);
      this.heldItem = null;
    }
  }

  _spawnParticles(pos, color, count = 8, speed = 3.2) {
    const cap = this.gfx?.maxParticles ?? 180;
    if (this.particles.length >= cap) return;
    const room = Math.max(0, cap - this.particles.length);
    const spawnCount = Math.min(room, this._isMobilePerf ? Math.min(count, 4) : count);
    if (spawnCount <= 0) return;
    let mat = this._particleMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this._particleMats.set(color, mat);
    }
    for (let i = 0; i < spawnCount; i++) {
      const m = new THREE.Mesh(this._particleGeo, mat);
      m.position.copy(pos);
      this.particleGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed,
        vy: 1.4 + Math.random() * speed,
        vz: (Math.random() - 0.5) * speed,
        life: 0.45 + Math.random() * 0.3,
        maxLife: 0.75,
      });
    }
  }

  _spawnPopup(pos, text, color = '#fff') {
    const cap = this.gfx?.maxPopups ?? 28;
    while (this.popups.length >= cap) {
      const oldest = this.popups.shift();
      oldest?.el?.remove();
    }
    const el = document.createElement('div');
    el.className = 'world-popup';
    el.textContent = text;
    el.style.color = color;
    document.getElementById('popup-layer').appendChild(el);
    this.popups.push({ el, pos: pos.clone(), life: 1.25, maxLife: 1.25 });
  }

  // ==================== MACHINES & WATER NETWORK ====================
  _spawnMachine(type, gx, gz, rot = 0, free = false) {
    const key = `${gx},${gz}`;
    if (this.machines.has(key)) return false;
    const copperLvl = this.state.upgrades.upg_pipe_copper || 0;
    const { group, anim, waterCore } = createMachineMesh(type, this.mats, this.tex, copperLvl);
    const y = type.startsWith('intake_') ? -0.15 : this.getTerrainY(gx, gz);
    group.position.set(gx, y, gz);
    group.rotation.y = rot * (Math.PI / 2);
    group.userData = { isMachine: true, key };
    const allowLights = !!this.gfx?.pointLights;
    group.traverse((o) => {
      o.userData.machineKey = key;
      if (o.isPointLight) o.visible = allowLights;
    });
    this.machineGroup.add(group);

    const machineObj = {
      type,
      gx, gz, y, rot,
      group, anim, waterCore,
      pressure: 0,
      durability: 100,
      timer: Math.random() * 1.2,
    };
    this.machines.set(key, machineObj);
    if (type === 'hopper') this._hoppers.push(machineObj);
    if (!free) {
      this._trackMetric('machinesPlaced', 1);
      this._trackSiteStat(this.state.currentSite, 'placed', 1);
    }
    this._recomputeWaterNetwork();
    this.markShadowDirty();
    return true;
  }

  _removeMachineAt(key, refund = true) {
    const m = this.machines.get(key);
    if (!m) return;
    this.machineGroup.remove(m.group);
    this.machines.delete(key);
    if (m.type === 'hopper') {
      const hIdx = this._hoppers.indexOf(m);
      if (hIdx >= 0) this._hoppers.splice(hIdx, 1);
    }
    this.markShadowDirty();
    // #10: Safely dispose per-machine geometries & non-shared materials to prevent GPU leaks
    const sharedMats = new Set(Object.values(this.mats || {}));
    const disposedGeoms = new Set();
    m.group.traverse((o) => {
      if (o.geometry && !disposedGeoms.has(o.geometry) && typeof o.geometry.dispose === 'function') {
        disposedGeoms.add(o.geometry);
        o.geometry.dispose();
      }
      if (o.material) {
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const mat of list) {
          if (mat && !sharedMats.has(mat) && typeof mat.dispose === 'function') {
            mat.dispose();
          }
        }
      }
    });
    if (refund) {
      this.state.machineInventory[m.type] = (this.state.machineInventory[m.type] || 0) + 1;
      this.mp?.notifyMachineInvDelta(m.type, 1);
      this.mp?.notifyMachineRemove(this.state.currentSite, key);
      this._syncHotbarAndTools();
      this.ui.toast(`Picked up ${this._machineName(m.type)}`, 'aqua');
      this.sound.playPlace();
    }
    this._recomputeWaterNetwork();
    this.ui.syncAll(this);
  }

  _machineName(type) {
    const item = SHOP_ITEMS.find((i) => i.machineType === type);
    return item ? item.name : type;
  }

  _isWaterNode(type) {
    return (
      type.startsWith('intake_') ||
      type.startsWith('pipe_') ||
      type.startsWith('drill_') ||
      type === 'auto_washer' ||
      type === 'sprinkler' ||
      type === 'sprinkler_mega' ||
      type === 'gem_polisher' ||
      type === 'gem_synth'
    );
  }

  _recomputeWaterNetwork() {
    const floodMult = this.isWorldEventActive('hydro_flood') ? 2.0 : 1.0;
    const pressureMult = (1 + (this.state.upgrades.upg_pressure || 0) * 0.2) * floodMult;
    const copperLvl = this.state.upgrades.upg_pipe_copper || 0;
    const lossFactor = Math.max(0.25, 1 - copperLvl * 0.15);
    const maxBoostCap = Math.max(1800, Math.round(1250 * pressureMult));
    const boostGain1 = Math.round(130 * pressureMult);
    const boostGain2 = Math.round(380 * pressureMult);

    for (const m of this.machines.values()) m.pressure = 0;

    // Seed BFS from all river intakes
    const queue = [];
    for (const m of this.machines.values()) {
      if (m.type.startsWith('intake_')) {
        const base =
          m.type === 'intake_cryo' ? 1250 :
          m.type === 'intake_cloutium' ? 520 :
          m.type === 'intake_brass' ? 260 : 120;
        m.pressure = Math.round(base * pressureMult);
        queue.push({ node: m, pressure: m.pressure, usedBoosters: new Set() });
      }
    }

    const dirs = [[CELL, 0], [-CELL, 0], [0, CELL], [0, -CELL]];
    let steps = 0;
    const maxSteps = Math.max(200, this.machines.size * 24);
    while (queue.length > 0 && steps++ < maxSteps) {
      const { node: cur, pressure: curP, usedBoosters } = queue.shift();
      if (curP < cur.pressure) continue;
      for (const [dx, dz] of dirs) {
        const nKey = `${cur.gx + dx},${cur.gz + dz}`;
        const n = this.machines.get(nKey);
        if (!n || !this._isWaterNode(n.type)) continue;
        if (Math.abs(n.y - cur.y) > 2.2) continue;

        const loss = Math.round(4 * lossFactor);
        let nextP = curP - loss;
        let nextBoosters = usedBoosters;
        if ((n.type === 'pipe_booster' || n.type === 'pipe_booster_t2') && !usedBoosters.has(nKey)) {
          const bGain = n.type === 'pipe_booster_t2' ? boostGain2 : boostGain1;
          nextP = Math.max(nextP, Math.min(maxBoostCap, curP + bGain));
          nextBoosters = new Set(usedBoosters);
          nextBoosters.add(nKey);
        }
        if (nextP > n.pressure && nextP > 0) {
          n.pressure = nextP;
          queue.push({ node: n, pressure: nextP, usedBoosters: nextBoosters });
        }
      }
    }

    // Update visuals & max PSI
    let maxP = 0;
    for (const m of this.machines.values()) {
      if (m.pressure > maxP) maxP = m.pressure;
      if (m.waterCore) {
        if (m.pressure > 0) {
          m.waterCore.material.color.setHex(0x38d6f5);
          m.waterCore.material.emissive.setHex(0x0ea5e9);
          m.waterCore.material.emissiveIntensity = 0.55 + Math.min(1.0, m.pressure / 260);
        } else {
          m.waterCore.material.color.setHex(0x525b66);
          m.waterCore.material.emissive.setHex(0x000000);
          m.waterCore.material.emissiveIntensity = 0;
        }
      }
    }
    this.maxPressure = maxP;
    this._trackMetric('maxPressure', maxP, true);
  }

  // ==================== RAYCASTING & INTERACTION ====================
  _getAimHit() {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const targets = [...this.terrainGroup.children, ...this.veinGroup.children, ...this.machineGroup.children];
    const hits = this.raycaster.intersectObjects(targets, true);
    return hits.length > 0 && hits[0].distance <= 14 ? hits[0] : null;
  }

  _canPlaceAt(type, gx, gz) {
    if (this.machines.has(`${gx},${gz}`)) return false;
    const b = this.getPitBounds();
    const maxC = b.half * CELL;
    if (type.startsWith('intake_')) {
      return gz === b.intakeZ && gx >= -maxC && gx <= maxC;
    }
    return gx >= -maxC && gx <= maxC + 4 && gz >= -maxC && gz <= maxC;
  }

  _usePrimaryAction() {
    if (!this.running || this.modalOpen) return;
    this.sound.unlock();

    const slot = this.hotbarSlots[this.selectedHotbar];
    if (!slot) return;

    // 9.7 Crisp cooldown on manual Shovel digging, Pickaxe vein mining & Pan scooping
    if (slot.kind === 'tool' && (slot.id === 'shovel' || slot.id === 'pickaxe' || slot.id === 'pan')) {
      if (this._toolCooldown > 0) return;
      this._startToolCooldown(slot.id);
    }

    this.swingAnim = 1.0;

    // 1. Placing a machine or pipe!
    if (slot.kind === 'machine') {
      const mType = slot.id;
      const hit = this._getAimHit();
      const targetPt = hit ? hit.point : new THREE.Vector3(this.player.x, 0, this.player.z).addScaledVector(this._forwardVec(), 4);
      const gx = Math.round(targetPt.x / CELL) * CELL;
      const gz = mType.startsWith('intake_') ? this.getPitBounds().intakeZ : Math.round(targetPt.z / CELL) * CELL;

      if (!this._canPlaceAt(mType, gx, gz)) {
        this.sound.playError();
        this.ui.toast(
          mType.startsWith('intake_')
            ? 'Place Water Intakes along the river edge!'
            : 'Blocked or outside claim boundary!',
          'error'
        );
        return;
      }
      if ((this.state.machineInventory[mType] || 0) <= 0) return;

      if (this._spawnMachine(mType, gx, gz, this.buildRot)) {
        this.state.machineInventory[mType] -= 1;
        this.mp?.notifyMachineInvDelta(mType, -1);
        this.mp?.notifyMachinePlace(this.state.currentSite, `${gx},${gz}`, mType, gx, gz, this.buildRot);
        this.sound.playPlace();
        this._spawnParticles(new THREE.Vector3(gx, this.getTerrainY(gx, gz) + 0.6, gz), 0xfacc15, 7, 2.5);
        this._syncHotbarAndTools();
        this.ui.syncAll(this);
      }
      return;
    }

    // 2. Toss held physical item!
    if (this.heldItem && slot.id === 'hand') {
      const fwd = this._forwardVec();
      const p = this.camera.position.clone().addScaledVector(fwd, 1.3);
      this._spawnItem(this.heldItem.resId, p.x, p.y - 0.2, p.z, fwd.x * 6, 3.2, fwd.z * 6, this.heldItem.valueMult);
      this._clearHeldItem();
      this.sound.playClink();
      this.ui.syncAll(this);
      return;
    }

    // 3. Tool usage
    const hit = this._getAimHit();
    if (slot.id === 'shovel') {
      if (hit && hit.object.userData?.isTerrain) {
        this._digCell(hit.object.userData.key, hit.point);
      } else {
        this.sound.playDig();
      }
    } else if (slot.id === 'pickaxe') {
      if (hit && (hit.object.userData?.isVein || hit.object.userData?.isTerrain)) {
        const key = hit.object.userData.key;
        this._mineWithPickaxe(key, hit.point);
      } else {
        this.sound.playPickaxe();
      }
    } else if (slot.id === 'pan') {
      const nearRiver = this.player.z < -8.0;
      if (nearRiver && this.panDirt.length > 0) {
        this._washPan();
      } else if (hit && hit.object.userData?.isTerrain) {
        this._scoopIntoPan(hit.object.userData.key, hit.point);
      } else if (this.panDirt.length === 0) {
        this.ui.toast('Click dirt to scoop into your Wash Pan!');
      } else {
        this.ui.toast('Walk to the River & click (or press E) to wash!', 'aqua');
      }
    } else if (slot.id === 'bucket') {
      const nearRiver = this.player.z < -8.0;
      const infinite = (this.state.ownedTools.bucket || 1) >= 2;
      if (nearRiver && !infinite) {
        this.bucketWater = 100;
        this.sound.playSplash();
        this.ui.toast('Bucket refilled at the river!', 'aqua');
      } else if (this.panDirt.length > 0 && (this.bucketWater >= 20 || infinite)) {
        if (!infinite) this.bucketWater = Math.max(0, this.bucketWater - 25);
        this._washPan();
      } else {
        // Pour splash on any nearby loose dirt clumps!
        const washed = this._splashWashNearby(this.player.x, this.player.z, 4.5);
        if (washed > 0) {
          if (!infinite) this.bucketWater = Math.max(0, this.bucketWater - 20);
          this.sound.playSplash();
        } else {
          this.ui.toast(nearRiver ? 'Bucket is full!' : 'Scoop dirt into your pan first, then pour water!');
        }
      }
      this.ui.syncAll(this);
    } else if (slot.id === 'wrench') {
      const mKey = hit?.object?.userData?.machineKey;
      const golden = (this.state.ownedTools.wrench || 1) >= 2;
      if (golden) {
        let count = 0;
        for (const m of this.machines.values()) {
          if (Math.hypot(m.gx - this.player.x, m.gz - this.player.z) < 8) {
            if (m.durability < 100) { m.durability = 100; count++; }
          }
        }
        this.sound.playRepair();
        this.ui.toast(`Golden Wrench repaired ${count} machines!`, 'gold');
      } else if (mKey && this.machines.has(mKey)) {
        const m = this.machines.get(mKey);
        m.durability = 100;
        this.sound.playRepair();
        this._spawnPopup(new THREE.Vector3(m.gx, m.y + 1.8, m.gz), 'REPAIRED 100%', '#34d399');
      } else {
        this.ui.toast('Aim at a machine with Wrench to repair it!');
      }
    } else if (slot.id === 'hand') {
      // Pick up closest loose item in front of player
      let best = null;
      let bestD = 3.5;
      for (const it of this.items) {
        const d = Math.hypot(it.x - this.player.x, it.z - this.player.z);
        if (d < bestD) { bestD = d; best = it; }
      }
      if (best) {
        this._pickUpItem(best);
      }
    }
  }

  _digCell(key, point) {
    const cell = this.cells.get(key);
    if (!cell) return;
    const shovelLvl = this.state.ownedTools.shovel || 1;
    const powerMult = 1 + (this.state.upgrades.upg_shovel || 0) * 0.22;
    const maxDepth = this.getMaxDigDepth();
    const site = this.getCurrentSite();
    const digDmg = shovelLvl + (this.state.upgrades.upg_dig_speed || 0);
    const strataHP = Math.max(1, (site.hardness || 1) + Math.floor(cell.depth / 2));

    this.sound.playDig();
    this._spawnParticles(point, site.palette.dirtTint === 0xffffff ? 0x8b5a2b : site.palette.dirtTint, 10, 3.6);
    this._trackMetric('dirtDug', 1);
    this._trackSiteStat(site.id, 'dug', 1);

    // Tougher strata progression: lower terrain once cumulative dig power breaks the layer!
    if (cell.depth < maxDepth) {
      cell.hp = (cell.hp || 0) + digDmg;
      if (cell.hp >= strataHP) {
        cell.hp = 0;
        cell.depth += 1;
        this.mp?.notifyDig(site.id, key, cell.depth);
        const topY = -cell.depth * 0.75;
        cell.mesh.position.y = topY - 3.5;
        cell.mesh.material = this._layerMat(cell.depth);
        if (cell.veinMesh) cell.veinMesh.position.y = topY + 0.05;
        const m = this.machines.get(key);
        if (m && !m.type.startsWith('intake_')) {
          m.y = topY;
          m.group.position.y = topY;
          this._recomputeWaterNetwork();
        }
        this.markShadowDirty();
      } else if (strataHP >= 3) {
        this._spawnPopup(point.clone().add(new THREE.Vector3(0, 0.55, 0)), `STRATA ${cell.hp}/${strataHP}`, '#fbbf24');
      }
    }

    // Spawn dirt clumps + direct ore discovery!
    const dirtCount = Math.min(4, Math.floor((1 + (shovelLvl >= 3 ? 1 : 0)) * (powerMult >= 1.8 ? 1.5 : 1)));
    for (let i = 0; i < dirtCount; i++) {
      this._spawnItem('dirt', point.x + (Math.random() - 0.5) * 0.5, point.y + 0.45, point.z + (Math.random() - 0.5) * 0.5, 0, 2.6, 0, 1, cell.depth);
    }

    // Chance to pop a glistening raw nugget straight out (+ Cosmic scoop & Twin-Vein!)
    const basePopCount = shovelLvl >= 7 ? 3 : shovelLvl >= 6 ? 2 : 1;
    const directOreChance = 0.24 + Math.min(0.65, shovelLvl * 0.1 + (powerMult - 1) * 0.12);
    const doubleChance = (this.state.upgrades.upg_double_drop || 0) * 0.12;
    if (Math.random() < directOreChance) {
      const popTotal = basePopCount * (Math.random() < doubleChance ? 2 : 1);
      for (let p = 0; p < popTotal; p++) {
        const res = this._rollResource(cell.depth, shovelLvl >= 6 ? 1.4 : 1);
        this._spawnItem(res, point.x + (Math.random() - 0.5) * 0.4, point.y + 0.7, point.z + (Math.random() - 0.5) * 0.4);
        if (RESOURCES[res].kind === 'gem') {
          this._trackMetric('gemsFound', 1);
          this.sound.playGem();
          if (p === 0) {
            this._spawnPopup(point.clone().add(new THREE.Vector3(0, 0.85, 0)), `${RESOURCES[res].short.toUpperCase()}!`, '#38d6f5');
          }
        }
      }
    }
    this.ui.syncAll(this);
  }

  _mineWithPickaxe(key, point) {
    const cell = this.cells.get(key);
    if (!cell) return;
    const site = this.getCurrentSite();
    const maxDepth = this.getMaxDigDepth(site);
    const pickLvl = this.state.ownedTools.pickaxe || 1;
    const upgShovel = this.state.upgrades.upg_shovel || 0;
    const strataHP = Math.max(1, site.hardness || 1);
    const pickDmg = Math.max(1, pickLvl + upgShovel + (cell.veinMesh ? 1 : 0));

    this.sound.playPickaxe();
    this._spawnParticles(point, 0x94a3b8, 12, 4.2);

    const bonus = cell.veinMesh ? 2 : 1;
    let crackedVein = false;
    if (cell.veinMesh && Math.random() < 0.55) {
      this.veinGroup.remove(cell.veinMesh);
      cell.veinMesh = null;
      crackedVein = true;
    }

    // Actually break & lower hard strata blocks with the Pickaxe (syncing MP & UI!)
    let brokeLayer = false;
    if (cell.depth < maxDepth) {
      cell.hp = (cell.hp || 0) + pickDmg;
      if (cell.hp >= strataHP) {
        cell.hp = 0;
        cell.depth += 1;
        brokeLayer = true;
        this.mp?.notifyDig(site.id, key, cell.depth);
        const topY = -cell.depth * 0.75;
        cell.mesh.position.y = topY - 3.5;
        cell.mesh.material = this._layerMat(cell.depth);
        if (cell.veinMesh) cell.veinMesh.position.y = topY + 0.05;
        const m = this.machines.get(key);
        if (m && !m.type.startsWith('intake_')) {
          m.y = topY;
          m.group.position.y = topY;
          this._recomputeWaterNetwork();
        }
        this.markShadowDirty();
      } else if (strataHP >= 2) {
        this._spawnPopup(point.clone().add(new THREE.Vector3(0, 0.55, 0)), `STRATA ${cell.hp}/${strataHP}`, '#fbbf24');
      }
    }

    const critChance = (this.state.upgrades.upg_pickaxe_crit || 0) * 0.16;
    const isCrit = Math.random() < critChance;
    const pickYield =
      pickLvl >= 5 ? 8 :
      pickLvl >= 4 ? 5 :
      pickLvl >= 3 ? 3 :
      pickLvl >= 2 ? 2 : 1;
    const yields = Math.min(12, bonus * pickYield * (isCrit ? 2 : 1));
    for (let i = 0; i < yields; i++) {
      const depthRoll = Math.min(12, cell.depth + pickLvl);
      const res = this._rollResource(depthRoll, 1.25 + pickLvl * 0.12);
      if (!res || !RESOURCES[res]) continue;
      this._spawnItem(res, point.x + (Math.random() - 0.5) * 0.35, point.y + 0.65, point.z + (Math.random() - 0.5) * 0.35);
      if (RESOURCES[res].kind === 'gem') {
        this._trackMetric('gemsFound', 1);
        this.sound.playGem();
      }
    }
    this._trackMetric('dirtDug', 1);
    this._trackSiteStat(site.id, 'dug', 1);
    const label = isCrit ? 'CRIT JACKPOT!' : (crackedVein || bonus > 1) ? 'VEIN CRACKED!' : brokeLayer ? 'STRATA BROKEN!' : 'ORE!';
    this._spawnPopup(point.clone().add(new THREE.Vector3(0, 0.9, 0)), label, isCrit ? '#f472b6' : brokeLayer ? '#34d399' : '#ffe07d');
    this.ui.syncAll(this);
  }

  _getPanCapacity() {
    const lvl = this.state.ownedTools.pan || 1;
    return lvl >= 5 ? 24 : lvl >= 4 ? 16 : lvl >= 3 ? 10 : lvl === 2 ? 6 : 3;
  }

  _scoopIntoPan(key, point) {
    const cap = this._getPanCapacity();
    if (this.panDirt.length >= cap) {
      this.ui.toast('Pan full! Walk to the River & press E or Click to wash!', 'aqua');
      return;
    }
    const cell = this.cells.get(key);
    if (!cell) return;
    this.panDirt.push(cell.depth);
    this.sound.playDig();
    this._spawnParticles(point, 0x8b5a2b, 6, 2.2);
    this._trackMetric('dirtDug', 1);
    this._trackSiteStat(this.state.currentSite, 'dug', 1);
    if (this.panDirt.length === cap) {
      this.ui.toast('Pan full! Head to the River to wash your haul!', 'aqua');
    }
    this.ui.syncAll(this);
  }

  _washPan() {
    if (this.panDirt.length === 0) return;
    const panLvl = this.state.ownedTools.pan || 1;
    const luckBonus = panLvl >= 5 ? 2.6 : panLvl >= 4 ? 2.1 : panLvl >= 3 ? 1.7 : panLvl === 2 ? 1.35 : 1.0;
    const multYield = panLvl >= 5 ? 5 : panLvl >= 4 ? 3 : panLvl >= 3 ? 2 : 1;

    this.sound.playSplash();
    const pos = new THREE.Vector3(this.player.x, Math.max(0.2, this.player.y + 0.6), this.player.z - 0.8);
    this._spawnParticles(pos, 0x38bdf8, 16, 4.0);

    let gems = 0;
    const vaultDeltas = {};
    for (const depth of this.panDirt) {
      for (let m = 0; m < multYield; m++) {
        const res = this._rollResource(depth, luckBonus);
        this.state.vault[res] = (this.state.vault[res] || 0) + 1;
        vaultDeltas[res] = (vaultDeltas[res] || 0) + 1;
        if (RESOURCES[res].kind === 'gem') gems++;
      }
    }
    const washedCount = this.panDirt.length;
    this.panDirt = [];
    for (const [resId, d] of Object.entries(vaultDeltas)) {
      this.mp?.notifyVaultDelta(resId, d);
    }
    this._trackMetric('itemsWashed', washedCount);
    if (gems > 0) {
      this._trackMetric('gemsFound', gems);
      this.sound.playGem();
    }
    this._spawnPopup(pos.add(new THREE.Vector3(0, 1.0, 0)), gems > 0 ? `+${washedCount * multYield} Ores & ${gems} Gem!` : `+${washedCount * multYield} Ores!`, '#38d6f5');
    this.ui.syncAll(this);
  }

  _splashWashNearby(x, z, radius) {
    let washed = 0;
    let gems = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.resId !== 'dirt') continue;
      if (Math.hypot(it.x - x, it.z - z) <= radius) {
        const cellDepth = typeof it.depth === 'number' ? it.depth : Math.max(0, Math.round(-it.y / 0.75));
        const res = this._rollResource(cellDepth, 1.1);
        this._spawnParticles(new THREE.Vector3(it.x, it.y + 0.2, it.z), 0x38bdf8, 6, 2.2);
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        this._spawnItem(res, it.x, it.y + 0.35, it.z, 0, 2.6, 0, it.valueMult || 1, cellDepth);
        if (RESOURCES[res]?.kind === 'gem') gems++;
        washed++;
      }
    }
    if (washed > 0) this._trackMetric('itemsWashed', washed);
    if (gems > 0) {
      this._trackMetric('gemsFound', gems);
      this.sound.playGem();
    }
    return washed;
  }

  _pickUpItem(it) {
    if (it.resId === 'dirt') {
      if (this.panDirt.length < this._getPanCapacity()) {
        const cellDepth = typeof it.depth === 'number' ? it.depth : Math.max(0, Math.round(-it.y / 0.75));
        this.panDirt.push(cellDepth);
        this.itemGroup.remove(it.mesh);
        this.items.splice(this.items.indexOf(it), 1);
        this.sound.playClink();
        this.ui.syncAll(this);
      }
      return;
    }
    if (!this.heldItem) {
      const mesh = createResourceMesh(it.resId, 0.9);
      this.heldItemAnchor.add(mesh);
      this.heldItem = { resId: it.resId, mesh, valueMult: it.valueMult || 1 };
    } else {
      this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
      this.mp?.notifyVaultDelta(it.resId, 1);
    }
    this.itemGroup.remove(it.mesh);
    this.items.splice(this.items.indexOf(it), 1);
    this.sound.playClink(true);
    this.ui.syncAll(this);
  }

  _interactKey() {
    if (!this.running || this.modalOpen) return;
    this.sound.unlock();

    // Near Shop Stall?
    const shopPos = this.shopPos || new THREE.Vector3(18.5, 1.0, -3.5);
    const sellPos = this.sellPos || new THREE.Vector3(17.5, 0.8, 2.5);
    const b = this.getPitBounds();
    if (Math.hypot(this.player.x - shopPos.x, this.player.z - shopPos.z) < 5.5) {
      this.ui.openModal('shop-modal');
      return;
    }
    // Near Sell Scale?
    if (Math.hypot(this.player.x - sellPos.x, this.player.z - sellPos.z) < 5.0) {
      this.sellAllCarriedAndVault();
      return;
    }
    // Near River with Pan dirt?
    if (this.player.z < -b.edge + 3.0 && this.panDirt.length > 0) {
      this._washPan();
      return;
    }
    // Aiming at Crucible / Furnace?
    const hit = this._getAimHit();
    const mKey = hit?.object?.userData?.machineKey;
    if (mKey && this.machines.has(mKey)) {
      const m = this.machines.get(mKey);
      if (m.type === 'crucible' || m.type === 'auto_smelter') {
        this.smeltAllVault();
        return;
      }
    }
    // Otherwise collect closest item within 4.5m!
    let picked = 0;
    const vaultDeltas = {};
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.resId === 'dirt') continue;
      if (Math.hypot(it.x - this.player.x, it.z - this.player.z) < 4.5) {
        this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
        vaultDeltas[it.resId] = (vaultDeltas[it.resId] || 0) + 1;
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        picked++;
      }
    }
    if (picked > 0) {
      for (const [resId, d] of Object.entries(vaultDeltas)) {
        this.mp?.notifyVaultDelta(resId, d);
      }
      this.sound.playClink(true);
      this.ui.toast(`Collected ${picked} ore/gems into Vault!`, 'aqua');
      this.ui.syncAll(this);
    }
  }

  _forwardVec() {
    const dir = new THREE.Vector3(0, 0, -1);
    dir.applyEuler(new THREE.Euler(this.player.pitch, this.player.yaw, 0, 'YXZ'));
    return dir.normalize();
  }

  // ==================== SAVE / LOAD ====================
  saveGame() {
    if (this._resetting) return;
    try {
      this.state.cellDepths = {};
      for (const [k, c] of this.cells.entries()) {
        if (c.depth > 0) this.state.cellDepths[k] = c.depth;
      }
      this.state.placedMachines = [];
      for (const m of this.machines.values()) {
        this.state.placedMachines.push({ type: m.type, gx: m.gx, gz: m.gz, rot: m.rot });
      }
      this._saveCurrentSiteToMap();
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
      this.hasSave = true;
    } catch (_) {
      // ignore quota errors
    }
  }

  loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const defaults = this._createDefaultState();
      const liveSharedCash = this.mp?.hasReceivedShared ? this.state.cash : null;
      const liveSharedVault = this.mp?.hasReceivedShared ? { ...this.state.vault } : null;
      const liveSharedInv = this.mp?.hasReceivedShared ? { ...this.state.machineInventory } : null;
      this.state = {
        ...defaults,
        ...saved,
        ownedTools: { ...defaults.ownedTools, ...(saved.ownedTools || {}) },
        upgrades: { ...defaults.upgrades, ...(saved.upgrades || {}) },
        machineInventory: liveSharedInv || { ...defaults.machineInventory, ...(saved.machineInventory || {}) },
        vault: liveSharedVault || { ...defaults.vault, ...(saved.vault || {}) },
        cash: liveSharedCash !== null ? liveSharedCash : (saved.cash ?? defaults.cash),
        stats: { ...defaults.stats, ...(saved.stats || {}) },
        currentSite: saved.currentSite || 'riverbank',
        unlockedSites: Array.isArray(saved.unlockedSites) && saved.unlockedSites.length ? saved.unlockedSites : ['riverbank'],
        sites: saved.sites && typeof saved.sites === 'object' ? { ...saved.sites } : {},
        cellDepths: { ...(saved.cellDepths || {}) },
        placedMachines: Array.isArray(saved.placedMachines) ? saved.placedMachines : [],
        prestige: Math.max(0, Math.floor(Number(saved.prestige) || 0)),
        hydroShards: Math.max(0, Math.floor(Number(saved.hydroShards) || 0)),
        ascensionPerks: saved.ascensionPerks && typeof saved.ascensionPerks === 'object' ? { ...saved.ascensionPerks } : {},
        lifetimeEarnings: Math.max(Number(saved.lifetimeEarnings) || 0, Number(saved.totalEarned) || 0),
        siteStats: saved.siteStats && typeof saved.siteStats === 'object' ? { ...saved.siteStats } : {},
        monuments: saved.monuments && typeof saved.monuments === 'object' ? { ...saved.monuments } : {},
      };
      if (!this.state.sites[this.state.currentSite]) {
        this.state.sites[this.state.currentSite] = {
          cellDepths: this.state.cellDepths,
          placedMachines: this.state.placedMachines,
        };
      }
      this.state.stats.sitesUnlocked = Math.max(this.state.stats.sitesUnlocked || 1, this.state.unlockedSites.length);
      this._applySiteAtmosphere(this.getCurrentSite(), true);
      this._rebuildDigGridForSite(this.getCurrentSite());
      this._positionMegaMonumentsForSite(this.getCurrentSite());
      this._updateMegaMonumentsVisuals();

      // Clear starter loose items, held item, pan dirt & existing machines
      for (const it of this.items) this.itemGroup.remove(it.mesh);
      this.items = [];
      this._clearHeldItem();
      this.panDirt = [];
      for (const m of this.machines.values()) this.machineGroup.remove(m.group);
      this.machines.clear();
      this._hoppers = [];

      for (const [k, c] of this.cells.entries()) {
        const d = this.state.cellDepths[k] || 0;
        c.depth = d;
        c.mesh.position.y = -d * 0.75 - 3.5;
        c.mesh.material = this._layerMat(d);
        if (c.veinMesh) c.veinMesh.position.y = -d * 0.75 + 0.05;
      }

      for (const pm of this.state.placedMachines) {
        if (pm && typeof pm.type === 'string') {
          this._spawnMachine(pm.type, pm.gx, pm.gz, pm.rot || 0, true);
        }
      }

      for (const id of Object.keys(this.state.upgrades)) {
        if (this.state.upgrades[id] > 0) this._applyWorldUpgradeVisuals(id);
      }
      this._updatePlayerLight();
      this._rebuildPipeMaterials();
      this._recomputeWaterNetwork();
      this._syncVehicleButton();
      if (this.mp) this.mp.applySiteState(this.state.currentSite);
      this._syncHotbarAndTools();
      this.ui.syncAll(this);
    } catch (_) {
      this.ui.toast('Could not load save.', 'error');
    }
  }

  async resetSave() {
    if (this._resetting) return;
    this._resetting = true;
    this.running = false;
    this.ui.toast('World reset! Reloading fresh claim...', 'gold');

    // 1. Wipe all queued 1.2s economy & multiplayer batch buffers so nothing resurrects
    this._clearPendingEconomyBatch();
    this.mp?.clearPendingBuffers?.();

    // 2. Ask server to reset the shared Firestore-backed co-op world (best-effort)
    try {
      this.mp?.notifyResetWorld?.('full', 220);
    } catch (_) {}

    // 3. Overwrite local save with clean default state so accounts.js never auto-pulls an old cloud save
    const fresh = this._createDefaultState();
    const freshStr = JSON.stringify(fresh);
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem('hydro_dig_steps_done');
      localStorage.setItem(SAVE_KEY, freshStr);
    } catch (_) {}

    // 4. Overwrite signed-in account cloud save with clean fresh state (if signed in)
    const tasks = [];
    try {
      const token = window.ArcadeAccounts?.getToken?.();
      if (token) {
        if (typeof window.ArcadeAccounts.saveNow === 'function') {
          tasks.push(
            Promise.resolve(
              window.ArcadeAccounts.saveNow({
                gameId: 'hydro-dig',
                force: true,
                data: { [SAVE_KEY]: freshStr },
              })
            ).catch(() => {})
          );
        } else {
          tasks.push(
            fetch('/api/saves/hydro-dig', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + token,
              },
              body: JSON.stringify({
                v: 1,
                gameId: 'hydro-dig',
                clientUpdatedAt: Date.now(),
                storage: { [SAVE_KEY]: freshStr },
              }),
              keepalive: true,
            }).catch(() => {})
          );
        }
      }
    } catch (_) {}

    // Briefly wait for WS reset_world & cloud save PUT to leave the browser, then reload cleanly
    await Promise.race([
      Promise.allSettled(tasks).then(() => new Promise((r) => setTimeout(r, 180))),
      new Promise((r) => setTimeout(r, 650)),
    ]);
    window.location.reload();
  }

  teleportToClaim() {
    this.player.x = 0;
    this.player.z = -6.5;
    this.player.y = this.getTerrainY(0, -6.5);
    this.player.vy = 0;
    this.player.yaw = Math.PI;
    this.player.pitch = -0.22;
    this.ui.toast('Teleported to claim!');
  }

  restockStarter() {
    this.state.machineInventory.pipe_straight = (this.state.machineInventory.pipe_straight || 0) + 2;
    this.state.cash += 120;
    this.mp?.notifyMachineInvDelta('pipe_straight', 2);
    this.mp?.notifyCashDelta(120, 'restock');
    this._syncHotbarAndTools();
    this.ui.syncAll(this);
    this.ui.toast('Restocked +2 Straight Pipes & $120 starter grant!', 'gold');
  }

  // ==================== INPUT EVENTS ====================
  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      if (this.gfxMode === 'auto') {
        const nextTier = this._resolveGfxTier('auto');
        if (nextTier !== this.gfxTier) {
          this.applyGraphicsQuality('auto', { persist: false, silent: true });
          return;
        }
      }
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.gfx?.maxDpr || 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this._useComposer && this.composer) this.composer.setSize(window.innerWidth, window.innerHeight);
      if (this._useComposer && this.bloomPass) {
        this.bloomPass.setSize(
          Math.max(1, Math.floor(window.innerWidth * 0.5)),
          Math.max(1, Math.floor(window.innerHeight * 0.5))
        );
      }
    });

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      const inTextInput = ['INPUT', 'TEXTAREA'].includes(e.target?.tagName);
      if (code === 'Escape' && this.running && this.modalOpen) {
        if (inTextInput) {
          if (e.target.closest?.('#suggestions-modal')) {
            e.preventDefault();
            e.target.blur?.();
            this.ui.closeAllModals();
          }
          return;
        }
        this.ui.closeAllModals();
        this.mp?.setDrawerOpen(false);
        return;
      }
      if (inTextInput) return;
      if (code === 'ArrowLeft' && this.running && this.modalOpen) {
        const sugModal = document.getElementById('suggestions-modal');
        if (sugModal && !sugModal.classList.contains('hidden')) {
          e.preventDefault();
          this.ui.closeAllModals();
          return;
        }
      }
      this.keys[code] = true;

      if (code === 'Space' && this.running && !this.modalOpen) {
        e.preventDefault();
        const jumpBoost = 1 + (this.state.upgrades.upg_boots || 0) * 0.1;
        if (this.player.onGround) {
          this.player.vy = 8.4 * jumpBoost;
          this.player.onGround = false;
          this.player.doubleJumpReady = !!this.state.upgrades.decor_jetboots;
        } else if (this.player.doubleJumpReady) {
          this.player.vy = 9.2 * jumpBoost;
          this.player.doubleJumpReady = false;
          this.sound.playSplash();
          this._spawnParticles(new THREE.Vector3(this.player.x, this.player.y + 0.1, this.player.z), 0x38bdf8, 12, 4.0);
        }
      }

      if (!this.running) return;

      if (code === 'F1' || e.key === '?' || (code === 'Slash' && e.shiftKey)) {
        e.preventDefault();
        this.ui.toggleModal('controls-modal');
        return;
      }

      if (code === 'KeyB') {
        e.preventDefault();
        this.ui.toggleModal('shop-modal');
      } else if (code === 'KeyG') {
        e.preventDefault();
        this.ui.toggleModal('sites-modal');
      } else if (code === 'KeyK') {
        e.preventDefault();
        this.ui.toggleModal('ascend-modal');
      } else if (code === 'KeyI' || code === 'Tab') {
        e.preventDefault();
        this.ui.toggleModal('vault-modal');
      } else if (code === 'Escape') {
        this.ui.closeAllModals();
        this.ui.setNotificationsOpen?.(false);
        this.mp?.setDrawerOpen(false);
      } else if (this.modalOpen) {
        return;
      } else if (code === 'KeyZ') {
        e.preventDefault();
        this.toggleAutoMine();
      } else if (code === 'Enter') {
        e.preventDefault();
        this.mp?.focusChatFromHotkey();
      } else if (code === 'KeyE') {
        this._interactKey();
      } else if (code === 'KeyQ') {
        this.sellAllCarriedAndVault();
      } else if (code === 'KeyR') {
        this.buildRot = (this.buildRot + 1) % 4;
        this.sound.playClink();
      } else if (code === 'KeyX') {
        const hit = this._getAimHit();
        if (hit?.object?.userData?.machineKey) {
          this._removeMachineAt(hit.object.userData.machineKey, true);
        }
      } else if (code === 'KeyC') {
        this.toggleCameraMode();
      } else if (code === 'KeyT') {
        this.cycleTimeOfDay();
      } else if (code === 'KeyM') {
        this.toggleMagnet();
      } else if (code === 'KeyH') {
        this.ui.toggleCompactHUD?.();
      } else if (code === 'KeyN') {
        const vis = this.minimap?.toggle?.();
        this.ui.toast(vis ? 'Minimap shown (N)' : 'Minimap hidden (N)', 'aqua');
      } else if (code === 'KeyP') {
        this.mp?.sendWaypointPing?.();
      } else if (code === 'KeyV') {
        this.mp?.toggleQuickSayBar?.();
      } else if (code === 'KeyF') {
        this.toggleVehicle();
      } else if (code.startsWith('Digit')) {
        const n = parseInt(code.replace('Digit', ''), 10);
        if (n >= 1 && n <= 9) this.selectHotbar(n - 1);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.running || this.modalOpen) return;
      this.sound.unlock();
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.hasLastMouse = true;
      this.dragDist = 0;
      if (e.button === 2) {
        this.rightMouseDown = true;
      } else if (e.button === 0) {
        this.mouseDown = true;
        if (document.pointerLockElement !== this.canvas) {
          this._requestPointerLock();
        }
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hasLastMouse = false;
      this._cursorInCanvas = false;
      this._cursorX = null;
    });

    window.addEventListener('blur', () => {
      this.hasLastMouse = false;
      this._cursorInCanvas = false;
      this._cursorX = null;
      this.mouseDown = false;
      this.rightMouseDown = false;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.rightMouseDown = false;
      if (e.button === 0) {
        if (this.mouseDown && (document.pointerLockElement === this.canvas || this.dragDist < 18) && this.running && !this.modalOpen) {
          this._usePrimaryAction();
        }
        this.mouseDown = false;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.hasLastMouse = false;
      if (this.pointerLocked) {
        this._cursorX = null;
        this._cursorInCanvas = false;
      }
    });

    // Listen on window so laptop trackpad swipes hitting the right edge or HUD don't drop turn events
    window.addEventListener('mousemove', (e) => {
      if (!this.running || this.modalOpen) return;
      const sens = this.mouseSens || 1;
      if (document.pointerLockElement === this.canvas) {
        const mx = Number.isFinite(e.movementX) ? Math.max(-80, Math.min(80, e.movementX)) : 0;
        const my = Number.isFinite(e.movementY) ? Math.max(-80, Math.min(80, e.movementY)) : 0;
        this.player.yaw -= mx * 0.0024 * sens;
        this.player.pitch = Math.max(-1.28, Math.min(1.15, this.player.pitch - my * 0.0024 * sens));
        return;
      }

      const target = e.target;
      const overCanvas = target === this.canvas;
      const overInteractiveHud = !overCanvas && target && typeof target.closest === 'function'
        && Boolean(target.closest('button, input, select, textarea, a, .modal, .hud-pill, #mp-widget, #contract-card, #hydro-minimap, .ba-acc-pill, #econ-log-panel, #update-banner, .touch-controls'));

      if (overInteractiveHud) {
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.hasLastMouse = true;
        this._cursorInCanvas = false;
        this._cursorX = null;
        return;
      }

      this._cursorInCanvas = true;
      this._cursorX = e.clientX;

      let rawDx = 0;
      let rawDy = 0;
      const hasMoveDelta =
        Number.isFinite(e.movementX) &&
        Number.isFinite(e.movementY) &&
        (e.movementX !== 0 || e.movementY !== 0);

      if (hasMoveDelta) {
        rawDx = e.movementX;
        rawDy = e.movementY;
        // Skip absurd one-shot re-entry spikes when no prior mouse sample existed
        if (!this.hasLastMouse && Math.hypot(rawDx, rawDy) > 160) {
          this.lastMouse = { x: e.clientX, y: e.clientY };
          this.hasLastMouse = true;
          return;
        }
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.hasLastMouse = true;
      } else {
        if (!this.hasLastMouse) {
          this.lastMouse = { x: e.clientX, y: e.clientY };
          this.hasLastMouse = true;
          return;
        }
        rawDx = e.clientX - this.lastMouse.x;
        rawDy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      }

      // Clamp extreme spikes symmetrically instead of silently dropping fast trackpad swipes
      const dx = Math.max(-80, Math.min(80, rawDx));
      const dy = Math.max(-80, Math.min(80, rawDy));
      if (dx === 0 && dy === 0) return;

      if (this.mouseDown) this.dragDist += Math.hypot(dx, dy);
      this.player.yaw -= dx * 0.0042 * sens;
      this.player.pitch = Math.max(-1.28, Math.min(1.15, this.player.pitch - dy * 0.0042 * sens));
    });

    window.addEventListener('wheel', (e) => {
      if (!this.running || this.modalOpen) return;
      // Don't hijack scrolling inside an actual modal or scrollable overlay
      if (e.target && e.target.closest && e.target.closest('.modal')) return;
      const n = this.hotbarSlots.length;
      if (n <= 1) return;

      // Normalize wheel delta across pixel/line/page modes
      const delta =
        e.deltaMode === 1 ? e.deltaY * 32 :
        e.deltaMode === 2 ? e.deltaY * 32 :
        e.deltaY;
      if (delta === 0) return;

      const now = performance.now();
      const dir = delta > 0 ? 1 : -1;

      // Reversing direction immediately resets accumulator and bypasses cooldown
      // so correcting an overshoot feels instant
      if (this._wheelLastDir && dir !== this._wheelLastDir) {
        this._wheelAccum = 0;
        this._wheelCooldownUntil = 0;
      } else if (now - this._wheelLastTime > 550) {
        this._wheelAccum = 0;
      }
      this._wheelLastDir = dir;
      this._wheelLastTime = now;

      // Moderate cooldown keeps fast trackpad inertia predictable (one slot at a time)
      if (now < this._wheelCooldownUntil) {
        this._wheelAccum = 0;
        return;
      }

      // Responsive threshold: gentle single notches work every time without blasting through slots
      const WHEEL_STEP = 28;
      this._wheelAccum += delta;
      if (Math.abs(this._wheelAccum) >= WHEEL_STEP) {
        const stepDir = this._wheelAccum > 0 ? 1 : -1;
        this._wheelAccum = 0;
        this._wheelCooldownUntil = now + 150;
        this.selectHotbar((this.selectedHotbar + stepDir + n) % n);
      }
    }, { passive: true });
  }

  // ==================== MAIN SIMULATION LOOP ====================
  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const rawMs = now - this.lastTime;
    const dt = Math.min(0.05, Math.max(0.001, rawMs / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Rolling FPS monitor + Adaptive Auto-Downgrade (Auto mode, FPS < 26 for 3s)
    if (rawMs > 0 && rawMs < 1000) {
      const rawDt = rawMs / 1000;
      this._fpsFrames += 1;
      this._fpsAccum += rawDt;
      if (this._fpsAccum >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsAccum);
        this._fpsFrames = 0;
        this._fpsAccum = 0;
        if (this.ui?.els?.menuModal && !this.ui.els.menuModal.classList.contains('hidden')) {
          this.ui.syncGfxUI?.(this);
        }
      }
      if (this.running && !this.modalOpen && this.gfxMode === 'auto' && document.visibilityState === 'visible') {
        if (this.fps < 26 && this.elapsed > 4.0) {
          this._lowFpsTime += rawDt;
          if (this._lowFpsTime >= 3.0) {
            this._lowFpsTime = 0;
            if (this.gfxTier === 'ultra') {
              this._autoTierOverride = 'balanced';
              this.applyGraphicsQuality('auto', { persist: false, silent: true });
              this.ui?.toast?.('⚡ Smooth Mode: Balanced ON', 'aqua');
            } else if (this.gfxTier === 'balanced') {
              this._autoTierOverride = 'performance';
              this.applyGraphicsQuality('auto', { persist: false, silent: true });
              this.ui?.toast?.('⚡ Smooth Mobile Mode ON', 'aqua');
            }
          }
        } else if (this.fps >= 30) {
          this._lowFpsTime = Math.max(0, this._lowFpsTime - rawDt * 0.5);
        }
      }
    }

    // Throttled static shadow map refresh on Performance (avoids re-rendering shadows every frame!)
    if (this.renderer && !this.renderer.shadowMap.autoUpdate) {
      this._shadowTimer += dt;
      if ((this._shadowDirty && this._shadowTimer >= 0.35) || this._shadowTimer >= (this.gfx?.shadowRefreshInterval || 2.0)) {
        this._shadowDirty = false;
        this._shadowTimer = 0;
        this._updateMachineShadowLOD();
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    // Animated environment even behind start screen
    this.tex.water.offset.x -= dt * 0.28;
    this.tex.belt.offset.y -= dt * 1.15;
    this.tex.turboBelt.offset.y -= dt * 2.35;
    if (this.sellCoin) this.sellCoin.rotation.z += dt * 1.8;
    if (this.decorGroups.statueTrophy) this.decorGroups.statueTrophy.rotation.y += dt * 0.8;
    if (this.decorGroups.coreCrystal) {
      this.decorGroups.coreCrystal.rotation.y += dt * 1.1;
      this.decorGroups.coreHalo.rotation.x += dt * 0.7;
      this.decorGroups.coreHalo.rotation.z += dt * 0.45;
    }
    if (this.decorGroups.skyport) {
      const sa = this.elapsed * 0.22;
      this.decorGroups.skyport.position.set(Math.cos(sa) * 19, 13.5 + Math.sin(sa * 2) * 0.8, Math.sin(sa) * 19);
      this.decorGroups.skyport.rotation.y = -sa + Math.PI / 2;
    }
    if (this.decorGroups.omegaCrown) {
      this.decorGroups.omegaCrown.rotation.y += dt * 1.4;
      this.decorGroups.omegaCrown.rotation.x += dt * 0.65;
    }
    for (const c of this.clouds) {
      c.position.x += dt * 0.65;
      if (c.position.x > 65) c.position.x = -65;
    }
    if (this.skyMat) this.skyMat.uniforms.uTime.value = this.elapsed;

    if (!this.running) {
      // Orbit camera showcasing the bright sunlit mining claim!
      const ang = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(ang) * 26, 13.5, Math.cos(ang) * 24);
      this.camera.lookAt(3, -0.5, -1);
      if (this._useComposer && this.composer) this.composer.render();
      else this.renderer.render(this.scene, this.camera);
      return;
    }

    // Tick manual tool cooldown & update crosshair arc fill
    if (this._toolCooldown > 0) {
      this._toolCooldown = Math.max(0, this._toolCooldown - dt);
      const pct = Math.max(0, Math.min(1, 1 - this._toolCooldown / Math.max(0.01, this._toolCooldownMax)));
      if (this._cooldownRingEl) {
        this._cooldownRingEl.style.setProperty('--cd-deg', `${Math.round(pct * 360)}deg`);
        this._cooldownRingEl.classList.add('active');
      }
    } else if (this._cooldownRingEl && this._cooldownRingEl.classList.contains('active')) {
      this._cooldownRingEl.classList.remove('active');
    }

    // 10.2 Auto-Mine: fire Shovel/Pickaxe/Pan scoop on exact cooldown completion
    if (this.autoMine && this.running && !this.modalOpen) {
      const slot = this.hotbarSlots[this.selectedHotbar];
      const isMiningTool = slot && slot.kind === 'tool' && (slot.id === 'shovel' || slot.id === 'pickaxe' || slot.id === 'pan');
      if (isMiningTool && this._toolCooldown <= 0) {
        this._usePrimaryAction();
      }
    }

    this._updatePlayer(dt);
    this._updateMachines(dt);
    this._updateItems(dt);
    this._updateHelpers(dt);
    this._updateParticles(dt);
    this._updateFactoryAmbience(dt);
    this._updatePopups(dt);
    this._updateGhostAndPrompt();
    this._updateWorldEvents(dt);
    this.mp?.update(dt);
    this.minimap?.update(dt);

    // Royal Mint + Guild Royalties passive income
    const mintLvl = this.state.upgrades.world_mint || 0;
    const roiLvl = this.state.upgrades.upg_passive_roi || 0;
    if (mintLvl > 0 || roiLvl > 0) {
      this.mintTimer += dt;
      if (this.mintTimer >= 1.0) {
        this.mintTimer -= 1.0;
        const guildMult = 1 + this.getAscensionPerkLevel('guild_contracts') * 0.25;
        const inc = Math.round((mintLvl * 24 + roiLvl * 85) * (this.getCurrentSite().mult || 1) * guildMult);
        this.state.cash += inc;
        this.state.totalEarned += inc;
        this.state.lifetimeEarnings = Math.max(this.state.lifetimeEarnings || 0, this.state.totalEarned);
        this.mp?.notifyCashDelta(inc, 'mint');
        this._trackMetric('totalEarned', this.state.totalEarned, true);
      }
    }

    // Crystal Vein Scanner ping
    if ((this.state.ownedTools.scanner || 0) >= 2) {
      this.scannerTimer += dt;
      if (this.scannerTimer >= 2.2) {
        this.scannerTimer = 0;
        for (const c of this.cells.values()) {
          if (c.veinMesh) {
            c.veinMesh.scale.setScalar(1.35);
          }
        }
      }
      for (const c of this.cells.values()) {
        if (c.veinMesh && c.veinMesh.scale.x > 1.0) {
          c.veinMesh.scale.setScalar(Math.max(1.0, c.veinMesh.scale.x - dt * 0.9));
        }
      }
    }

    // Periodic autosave & HUD refresh
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 15) {
      this.autoSaveTimer = 0;
      this.saveGame();
    }
    this.networkTimer += dt;
    if (this.networkTimer >= (this.gfx?.hudInterval ?? 0.45)) {
      this.networkTimer = 0;
      this.ui.syncHUDLight(this);
    }

    if (this._useComposer && this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  _updatePlayer(dt) {
    if (!this.modalOpen) {
      // Gentle symmetric edge-turn for laptop trackpads when pointer lock is off
      if (!this.pointerLocked && this._cursorInCanvas && this._cursorX !== null && !isTouchDevice()) {
        const vw = window.innerWidth || 1280;
        const edgeZone = Math.min(56, Math.max(28, vw * 0.04));
        const edgeTurnSpeed = 1.45 * (this.mouseSens || 1);
        if (this._cursorX >= vw - edgeZone) {
          const t = Math.min(1, (this._cursorX - (vw - edgeZone)) / edgeZone);
          this.player.yaw -= t * edgeTurnSpeed * dt;
        } else if (this._cursorX <= edgeZone) {
          const t = Math.min(1, (edgeZone - this._cursorX) / edgeZone);
          this.player.yaw += t * edgeTurnSpeed * dt;
        }
      }

      const keyX = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
      const keyZ = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
      const moveX = keyX !== 0 ? keyX : (this.touchMoveX || 0);
      const moveZ = keyZ !== 0 ? keyZ : (this.touchMoveZ || 0);
      const sprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 1.55 : 1.0;
      const boots = 1 + (this.state.upgrades.upg_boots || 0) * 0.1;
      const turboLvl = this.getAscensionPerkLevel('turbo_vehicles');
      const vehMult = this.drivingVehicle === 'star_hauler' ? 2.75 : this.drivingVehicle === 'aether_buggy' ? 2.15 : 1.0;
      const speed = 7.2 * sprint * boots * vehMult * (1 + turboLvl * 0.2);
      const b = this.getPitBounds();

      if (Math.abs(moveX) > 0.02 || Math.abs(moveZ) > 0.02) {
        const forward = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
        const right = new THREE.Vector3(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
        const raw = forward.multiplyScalar(moveZ).add(right.multiplyScalar(moveX));
        if (raw.lengthSq() > 1) raw.normalize();
        const vel = raw.multiplyScalar(speed * dt);
        this.player.x = Math.max(-b.edge - 16, Math.min(b.edge + 20, this.player.x + vel.x));
        this.player.z = Math.max(-b.edge - 7.2, Math.min(b.edge + 13, this.player.z + vel.z));
        this.player.bobTime += dt * (sprint > 1 ? 12 : 8.5);
      }
    }

    const b = this.getPitBounds();
    const groundY = this.getTerrainY(this.player.x, this.player.z);
    const onDock = this.player.x >= -3.0 && this.player.x <= 3.0 && this.player.z >= -b.edge - 2.2 && this.player.z <= -b.edge + 1.0;
    const brX = 17 + b.eastOffset;
    const onBridge = this.player.x >= brX - 2.2 && this.player.x <= brX + 2.2 && this.player.z >= -b.edge - 9.25 && this.player.z <= -b.edge + 1.25;
    const minStandingY = (!onDock && !onBridge && this.player.z < -b.edge + 0.1 && this.player.z > -b.edge - 8.2) ? -1.05 : groundY;
    this.player.vy -= 21 * dt;
    this.player.y += this.player.vy * dt;
    if (this.player.y <= minStandingY) {
      this.player.y = minStandingY;
      this.player.vy = 0;
      this.player.onGround = true;
      this.player.doubleJumpReady = false;
    }

    this.avatar.position.set(this.player.x, this.player.y, this.player.z);
    this.avatar.rotation.y = this.player.yaw + Math.PI;
    if (this.vehicleMesh) {
      if (this.drivingVehicle) {
        const hover = Math.sin(this.elapsed * 4.2) * 0.12 + 0.22;
        this.vehiclePos.set(this.player.x, this.player.y + hover, this.player.z);
        this.vehicleYaw = this.player.yaw;
        this.vehicleMesh.position.copy(this.vehiclePos);
        this.vehicleMesh.rotation.y = this.vehicleYaw + Math.PI;
        if (this._vehicleLight) {
        const allow = !!this.gfx?.pointLights;
        this._vehicleLight.visible = allow;
        this._vehicleLight.intensity = allow ? (this.timeOfDay === 2 ? 42 : 16) : 0;
      }
        for (const t of this._vehicleThrusters) {
          t.scale.setScalar(0.9 + Math.sin(this.elapsed * 14) * 0.12);
        }
        const scoopR = (this.drivingVehicle === 'star_hauler' ? 9.0 : 5.5) + this.getAscensionPerkLevel('turbo_vehicles') * 2.0;
        let scooped = 0;
        const deltas = {};
        for (let i = this.items.length - 1; i >= 0; i--) {
          const it = this.items[i];
          if (it.resId === 'dirt') continue;
          if (Math.hypot(it.x - this.player.x, it.z - this.player.z) <= scoopR) {
            this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
            deltas[it.resId] = (deltas[it.resId] || 0) + 1;
            this.itemGroup.remove(it.mesh);
            this.items.splice(i, 1);
            scooped++;
          }
        }
        if (scooped > 0) {
          for (const [resId, d] of Object.entries(deltas)) {
            this.mp?.notifyVaultDelta(resId, d);
          }
          this.sound.playClink(true);
        }
      } else {
        this.vehicleMesh.position.y = this.getTerrainY(this.vehiclePos.x, this.vehiclePos.z) + Math.sin(this.elapsed * 2.0) * 0.05 + 0.08;
      }
    }

    if (this.drivingVehicle) {
      const back = this.drivingVehicle === 'star_hauler' ? 11.5 : 8.5;
      const cx = this.player.x + Math.sin(this.player.yaw) * back;
      const cz = this.player.z + Math.cos(this.player.yaw) * back;
      const cy = this.player.y + (this.drivingVehicle === 'star_hauler' ? 6.2 : 4.8) - this.player.pitch * 2.5;
      this.camera.position.set(cx, Math.max(this.player.y + 2.4, cy), cz);
      this.camera.lookAt(this.player.x, this.player.y + 1.2, this.player.z);
    } else if (this.cameraMode === 'fp') {
      const bob = Math.sin(this.player.bobTime) * 0.05;
      this.camera.position.set(this.player.x, this.player.y + 1.85 + bob, this.player.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.player.yaw;
      this.camera.rotation.x = this.player.pitch;
      this.camera.rotation.z = 0;
    } else {
      const back = 12.5;
      const cx = this.player.x + Math.sin(this.player.yaw) * back;
      const cz = this.player.z + Math.cos(this.player.yaw) * back;
      const cy = this.player.y + 8.8 - this.player.pitch * 3.8;
      this.camera.position.set(cx, Math.max(this.player.y + 3.2, cy), cz);
      this.camera.lookAt(this.player.x, this.player.y + 1.2, this.player.z);
    }

    // Tool swing animation
    if (this.swingAnim > 0) {
      const swingRate = this._toolCooldownMax ? 1 / Math.max(0.22, this._toolCooldownMax) : 4.5;
      this.swingAnim = Math.max(0, this.swingAnim - dt * swingRate);
      const s = Math.sin(this.swingAnim * Math.PI);
      this.toolAnchor.rotation.x = -s * 0.85;
      this.toolAnchor.rotation.z = -s * 0.2;
      this.toolAnchor.position.z = -0.68 - s * 0.12;
    } else {
      this.toolAnchor.rotation.x = Math.sin(this.player.bobTime) * 0.04;
      this.toolAnchor.rotation.z = 0;
      this.toolAnchor.position.z = -0.68;
    }
  }

  _updateMachines(dt) {
    const speedMult = this.getSpeedMultiplier();
    const wearMult = Math.max(0.15, 1 - (this.state.upgrades.upg_durability || 0) * 0.15);

    for (const m of this.machines.values()) {
      const activeWater = !this._isWaterNode(m.type) || m.pressure > 0;
      const pBonus = m.pressure > 0 ? 1 + Math.min(1.6, m.pressure / 220) : 0;

      // Visual animations
      if (m.anim.spin && activeWater && m.durability > 0) {
        m.anim.spin.rotation.y += dt * (m.type.startsWith('sprinkler') ? 5.5 : 3.2) * (pBonus || 1);
      }
      if (m.anim.bob && activeWater && m.durability > 0) {
        if (m.anim.bob.userData.baseY === undefined) {
          m.anim.bob.userData.baseY = m.anim.bob.position.y;
        }
        m.anim.bob.position.y = m.anim.bob.userData.baseY + Math.sin(this.elapsed * 9 * (pBonus || 1)) * 0.22;
      }
      if (m.anim.pulse) {
        const s = 1 + Math.sin(this.elapsed * 4.5) * 0.04;
        m.anim.pulse.scale.set(s, 1, s);
      }

      // Drill production (Mk.I through Mk.VI Orbital Laser!)
      if (m.type.startsWith('drill_')) {
        if (m.pressure <= 0 || m.durability <= 0) continue;
        const baseInterval =
          m.type === 'drill_t6' ? 0.70 :
          m.type === 'drill_t5' ? 0.95 :
          m.type === 'drill_t4' ? 1.2 :
          m.type === 'drill_t3' ? 1.5 :
          m.type === 'drill_t2' ? 2.2 : 4.0;
        const flowBonus = 1 + (this.state.upgrades.upg_water_flow || 0) * 0.25;
        m.timer -= dt * speedMult * (0.75 + Math.min(2.2, (m.pressure / 160) * flowBonus));
        if (m.timer <= 0) {
          m.timer = baseInterval;
          m.durability = Math.max(0, m.durability - 0.85 * wearMult);

          const cell = this.cells.get(`${m.gx},${m.gz}`);
          const baseDepth = cell ? cell.depth : 0;
          const tierBoost =
            m.type === 'drill_t6' ? 6 :
            m.type === 'drill_t5' ? 4 :
            m.type === 'drill_t4' ? 3 :
            m.type === 'drill_t3' ? 2 :
            m.type === 'drill_t2' ? 1 : 0;
          const rollDepth = Math.min(12, baseDepth + tierBoost);

          const bursts =
            m.type === 'drill_t6' ? 4 :
            m.type === 'drill_t5' ? 3 :
            m.type === 'drill_t4' ? 2 : 1;
          const fx = Math.sin(m.rot * Math.PI / 2);
          const fz = Math.cos(m.rot * Math.PI / 2);
          const doubleChance = (this.state.upgrades.upg_double_drop || 0) * 0.12;

          for (let b = 0; b < bursts; b++) {
            const copies = Math.random() < doubleChance ? 2 : 1;
            for (let c = 0; c < copies; c++) {
              const res = this._rollResource(rollDepth, 1 + Math.min(0.9, m.pressure / 380));
              this._spawnItem(res, m.gx + fx * 1.15, m.y + 0.72, m.gz + fz * 1.15, fx * 1.8, 1.5, fz * 1.8);
              if (RESOURCES[res].kind === 'gem') this._trackMetric('gemsFound', 1);
            }
          }

          this._spawnParticles(new THREE.Vector3(m.gx + fx * 0.9, m.y + 0.55, m.gz + fz * 0.9), 0x8b5a2b, 4, 2.0);
          if (Math.hypot(m.gx - this.player.x, m.gz - this.player.z) < 16) {
            this.sound.playDrillThump(0.07);
          }
        }
      }

      // Sprinkler / Typhoon Mist Cannon auto-wash!
      if ((m.type === 'sprinkler' || m.type === 'sprinkler_mega') && m.pressure > 0) {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.timer = m.type === 'sprinkler_mega' ? 1.1 : 1.6;
          this._splashWashNearby(m.gx, m.gz, m.type === 'sprinkler_mega' ? 9.2 : 4.4);
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.05, m.gz), 0x38bdf8, 6, 3.8);
        }
      }

      // Void Magnet Tower — pulls all loose non-dirt items within 14m straight to Vault!
      if (m.type === 'void_magnet') {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.timer = 1.25;
          for (let j = this.items.length - 1; j >= 0; j--) {
            const it = this.items[j];
            if (it.resId !== 'dirt' && it.age > 0.6 && Math.hypot(it.x - m.gx, it.z - m.gz) <= 14.2) {
              this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
              this.mp?.notifyVaultDelta(it.resId, 1);
              this.itemGroup.remove(it.mesh);
              this.items.splice(j, 1);
            }
          }
        }
      }

      // Auto-Spanner Drone auto-repair!
      if (m.type === 'auto_spanner') {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.timer = 2.0;
          for (const other of this.machines.values()) {
            if (other.durability < 100 && Math.hypot(other.gx - m.gx, other.gz - m.gz) < 8.5) {
              other.durability = Math.min(100, other.durability + 15);
            }
          }
        }
      }
    }
  }

  _updateItems(dt) {
    const magnetLvl = this.state.ownedTools.magnet || 0;
    const magnetRadius = this.magnetEnabled
      ? (magnetLvl >= 2 ? 11 : 4.5) + (this.state.upgrades.upg_magnet || 0) * 2.5
      : 0;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      it.onBelt = false;

      // Magnet pull (non-dirt)
      if (magnetRadius > 0 && it.resId !== 'dirt') {
        const dx = this.player.x - it.x;
        const dz = this.player.z - it.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.35) {
          this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
          this.mp?.notifyVaultDelta(it.resId, 1);
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this.sound.playClink(true);
          continue;
        }
        if (d < magnetRadius) {
          it.vx += (dx / d) * 18 * dt;
          it.vz += (dz / d) * 18 * dt;
          it.vy += (this.player.y + 1.0 - it.y) * 5 * dt;
        }
      }

      // Check machine interaction underneath item
      const gx = Math.round(it.x / CELL) * CELL;
      const gz = Math.round(it.z / CELL) * CELL;
      const m = this.machines.get(`${gx},${gz}`);

      if (m) {
        const fx = Math.sin(m.rot * Math.PI / 2);
        const fz = Math.cos(m.rot * Math.PI / 2);

        if (m.type === 'conveyor' || m.type === 'conveyor_turbo' || m.type === 'conveyor_ramp' || m.type === 'conveyor_hyper') {
          const spd = m.type === 'conveyor_hyper' ? 11.5 : m.type === 'conveyor_turbo' ? 6.2 : 3.0;
          it.onBelt = true;
          it.vx = fx * spd + (gx - it.x) * (Math.abs(fz) * 3.0);
          it.vz = fz * spd + (gz - it.z) * (Math.abs(fx) * 3.0);
          const targetY = m.type === 'conveyor_ramp' ? m.y + 0.85 : m.y + 0.56;
          if (it.y < targetY) {
            it.y = targetY;
            it.vy = m.type === 'conveyor_ramp' ? 1.8 : 0;
          }
          if (m.type === 'conveyor_hyper' && it.lastMachineKey !== `${gx},${gz}`) {
            it.lastMachineKey = `${gx},${gz}`;
            it.valueMult = (it.valueMult || 1) * 1.12;
          }
        } else if (m.type === 'ore_sorter') {
          it.onBelt = true;
          it.vx = fx * 3.2 + (gx - it.x) * (Math.abs(fz) * 3.0);
          it.vz = fz * 3.2 + (gz - it.z) * (Math.abs(fx) * 3.0);
          const targetY = m.y + 0.56;
          if (it.y < targetY) {
            it.y = targetY;
            it.vy = 0;
          }
          if (it.lastMachineKey !== `${gx},${gz}`) {
            it.lastMachineKey = `${gx},${gz}`;
            it.valueMult = (it.valueMult || 1) * 1.18;
          }
        } else if (m.type === 'hopper') {
          it.vx += (gx + fx * 1.1 - it.x) * 6 * dt;
          it.vz += (gz + fz * 1.1 - it.z) * 6 * dt;
        } else if (m.type === 'auto_washer' && it.resId === 'dirt' && m.pressure > 0) {
          const washDepth = Math.max(1, typeof it.depth === 'number' ? it.depth : Math.round(-it.y / 0.75));
          const newRes = this._rollResource(washDepth, 1.3);
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this._spawnItem(newRes, m.gx + fx * 1.15, m.y + 0.85, m.gz + fz * 1.15, fx * 2.1, 1.5, fz * 2.1, it.valueMult || 1, washDepth);
          this._trackMetric('itemsWashed', 1);
          if (RESOURCES[newRes]?.kind === 'gem') {
            this._trackMetric('gemsFound', 1);
            this.sound.playGem();
          }
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.0, m.gz), 0x38bdf8, 5, 2.2);
          continue;
        } else if ((m.type === 'crucible' || m.type === 'auto_smelter' || m.type === 'plasma_refinery') && RESOURCES[it.resId]?.smeltsTo) {
          const barId = RESOURCES[it.resId].smeltsTo;
          const mult = (it.valueMult || 1) * (m.type === 'plasma_refinery' ? 1.75 : m.type === 'auto_smelter' ? 1.4 : 1.0);
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this._spawnItem(barId, m.gx + fx * 1.15, m.y + 1.0, m.gz + fz * 1.15, fx * 2.0, 2.0, fz * 2.0, mult);
          this._trackMetric('itemsSmelted', 1);
          this.sound.playSmelt();
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.3, m.gz), m.type === 'plasma_refinery' ? 0xf97316 : 0xff6a00, 8, 2.8);
          continue;
        } else if (m.type === 'plasma_refinery' && RESOURCES[it.resId]?.polishesTo) {
          const cutId = RESOURCES[it.resId].polishesTo;
          const mult = (it.valueMult || 1) * 1.75;
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this._spawnItem(cutId, m.gx + fx * 1.15, m.y + 1.0, m.gz + fz * 1.15, fx * 2.0, 2.0, fz * 2.0, mult);
          this._trackMetric('itemsSmelted', 1);
          this.sound.playGem();
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.3, m.gz), 0xe879f9, 8, 2.8);
          continue;
        } else if (m.type === 'gem_polisher' && RESOURCES[it.resId]?.polishesTo && m.pressure > 0) {
          const cutId = RESOURCES[it.resId].polishesTo;
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this._spawnItem(cutId, m.gx + fx * 1.15, m.y + 0.95, m.gz + fz * 1.15, fx * 2.0, 2.0, fz * 2.0, it.valueMult || 1);
          this.sound.playGem();
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.3, m.gz), 0xc084fc, 8, 2.6);
          continue;
        } else if (m.type === 'gem_synth' && it.resId !== 'dirt' && m.pressure > 0) {
          if (it.lastMachineKey !== `${gx},${gz}`) {
            it.lastMachineKey = `${gx},${gz}`;
            const nextId = RESOURCES[it.resId]?.polishesTo || RESOURCES[it.resId]?.smeltsTo || it.resId;
            const mult = (it.valueMult || 1) * 2.2;
            this.itemGroup.remove(it.mesh);
            this.items.splice(i, 1);
            this._spawnItem(nextId, m.gx + fx * 1.15, m.y + 1.0, m.gz + fz * 1.15, fx * 2.4, 2.0, fz * 2.4, mult);
            this.sound.playGem();
            this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.4, m.gz), 0xe879f9, 10, 3.0);
            continue;
          }
        } else if ((m.type === 'auto_seller' || m.type === 'auto_seller_gold') && it.resId !== 'dirt') {
          const bonus = m.type === 'auto_seller_gold' ? 1.45 : 1.05;
          // Soft-cap extreme per-item machine compounding chains (hyper belt + sorter + synth loops)
          const rawItemMult = Math.max(1, Number(it.valueMult) || 1);
          const cappedItemMult = rawItemMult <= 4 ? rawItemMult : 4 + Math.pow(rawItemMult - 4, 0.72) * 1.15;
          const payout = Math.round(this.getItemValue(it.resId, cappedItemMult) * bonus * (this._econRewardMult || 1));
          this.state.cash += payout;
          this.state.totalEarned += payout;
          this.state.lifetimeEarnings = Math.max(this.state.lifetimeEarnings || 0, this.state.totalEarned);
          this.mp?.notifyCashDelta(payout, m.type);
          this._logEconomy('earn', { amount: payout, source: m.type });
          this._trackMetric('itemsSold', 1);
          this._trackMetric('totalEarned', this.state.totalEarned, true);
          const sfxNow = performance.now();
          if (sfxNow - this._lastAutoSellSfx > 140) {
            this._lastAutoSellSfx = sfxNow;
            this.sound.playSell();
          }
          this._spawnPopup(new THREE.Vector3(m.gx, m.y + 2.0, m.gz), `+${formatMoney(payout)}`, '#ffe07d');
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.4, m.gz), 0xfacc15, this._isMobilePerf ? 2 : 6, 3.0);
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          continue;
        }
      }

      // Nearby Funnel Hopper 3.5m suction (cached list avoids scanning 60+ machines per item!)
      if (!it.onBelt && this._hoppers.length > 0) {
        for (let hi = 0; hi < this._hoppers.length; hi++) {
          const hm = this._hoppers[hi];
          const dx = hm.gx - it.x;
          const dz = hm.gz - it.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.35 && d <= 3.5) {
            it.vx += (dx / d) * 6.5 * dt;
            it.vz += (dz / d) * 6.5 * dt;
            break;
          }
        }
      }

      // Sell if tossed onto the Town Sell Scale!
      const rawItemMult = Math.max(1, Number(it.valueMult) || 1);
      const cappedItemMult = rawItemMult <= 4 ? rawItemMult : 4 + Math.pow(rawItemMult - 4, 0.72) * 1.15;
      const sp = this.sellPos || new THREE.Vector3(17.5, 0.8, 2.5);
      if (it.resId !== 'dirt' && Math.hypot(it.x - sp.x, it.z - sp.z) < 1.9) {
        const payout = Math.round(this.getItemValue(it.resId, cappedItemMult) * (this._econRewardMult || 1));
        this.state.cash += payout;
        this.state.totalEarned += payout;
        this.state.lifetimeEarnings = Math.max(this.state.lifetimeEarnings || 0, this.state.totalEarned);
        this.mp?.notifyCashDelta(payout, 'sell_scale');
        this._logEconomy('earn', { amount: payout, source: 'sell_scale' });
        this._trackMetric('itemsSold', 1);
        this._trackMetric('totalEarned', this.state.totalEarned, true);
        this.sound.playSell();
        this._spawnPopup(new THREE.Vector3(sp.x, 1.8, sp.z), `+${formatMoney(payout)}`, '#ffe07d');
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        continue;
      }

      // River auto-wash if dirt lands directly in water!
      const rb = this.getPitBounds();
      if (it.resId === 'dirt' && it.z < -rb.edge && it.z > -rb.edge - 8.0) {
        const washDepth = Math.max(1, typeof it.depth === 'number' ? it.depth : 1);
        const res = this._rollResource(washDepth, 1.05);
        this._spawnParticles(new THREE.Vector3(it.x, 0, it.z), 0x38bdf8, 8, 2.8);
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        this._spawnItem(res, it.x, 0.3, -rb.edge + 0.5, 0, 2.2, 2.0, it.valueMult || 1, washDepth);
        this._trackMetric('itemsWashed', 1);
        if (RESOURCES[res]?.kind === 'gem') {
          this._trackMetric('gemsFound', 1);
          this.sound.playGem();
        }
        continue;
      }

      // Gravity & friction
      if (!it.onBelt) {
        it.vy -= 17 * dt;
        it.vx *= Math.pow(0.25, dt);
        it.vz *= Math.pow(0.25, dt);
      }

      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.z += it.vz * dt;

      const floorY = this.getTerrainY(it.x, it.z) + 0.18;
      if (it.y < floorY) {
        it.y = floorY;
        if (Math.abs(it.vy) > 2.2) {
          it.vy = -it.vy * 0.28;
        } else {
          it.vy = 0;
        }
      }

      it.mesh.position.set(it.x, it.y, it.z);
      if (it.resId !== 'dirt') {
        it.mesh.rotation.y += dt * 1.1;
      }
    }
  }

  _updateHelpers(dt) {
    for (let i = 0; i < this.helperDrones.length; i++) {
      const h = this.helperDrones[i];
      h.angle += dt * 0.7;
      h.mesh.position.set(Math.cos(h.angle) * 7.5, 2.8 + Math.sin(this.elapsed * 2 + i) * 0.4, Math.sin(h.angle) * 7.5);
      h.mesh.rotation.y = -h.angle;
      // Scoop stray non-dirt items periodically
      for (let j = this.items.length - 1; j >= 0; j--) {
        const it = this.items[j];
        if (it.resId !== 'dirt' && it.age > 2.0 && Math.hypot(it.x - h.mesh.position.x, it.z - h.mesh.position.z) < 4.5) {
          this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
          this.mp?.notifyVaultDelta(it.resId, 1);
          this.itemGroup.remove(it.mesh);
          this.items.splice(j, 1);
          break;
        }
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
    }
  }

  // 9.7 Pooled low-cost factory ambient particles + lightweight mobile LOD culling
  _spawnAmbParticle(kind, x, y, z, vx, vy, vz, life = 1.1) {
    const cap = this.gfx?.maxAmbParticles ?? (this._isMobilePerf ? 14 : 56);
    if (this._ambParticles.length >= cap) return;
    const mat = this._ambPoolMats[kind] || this._ambPoolMats.mist;
    const mesh = new THREE.Mesh(this._ambPoolGeo, mat);
    mesh.position.set(x, y, z);
    this.particleGroup.add(mesh);
    this._ambParticles.push({ mesh, vx, vy, vz, life, maxLife: life, kind });
  }

  _updateFactoryAmbience(dt) {
    // Move existing ambient particles
    for (let i = this._ambParticles.length - 1; i >= 0; i--) {
      const p = this._ambParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        this._ambParticles.splice(i, 1);
        continue;
      }
      if (p.kind === 'mist') p.vy -= 2.4 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.15, (p.life / p.maxLife) * (p.kind === 'spark' ? 1.2 : 0.9)));
    }

    this._ambientEmitAccum += dt;
    const emitInterval = this.gfx?.ambEmitInterval ?? (this._isMobilePerf ? 0.36 : 0.12);
    if (this._ambientEmitAccum < emitInterval) return;
    this._ambientEmitAccum = 0;

    const px = this.player.x;
    const pz = this.player.z;
    const lodDist = this.gfx?.lodDist ?? (this._isMobilePerf ? 22 : 46);

    // Emit faint crucible embers, pressurized pipe mist, and sprinkler arcs
    let emitted = 0;
    const maxPerTick = this.gfx?.ambMaxPerTick ?? (this._isMobilePerf ? 1 : 4);
    for (const m of this.machines.values()) {
      if (emitted >= maxPerTick) break;
      const d = Math.hypot(m.gx - px, m.gz - pz);
      if (d > lodDist) continue;
      if ((m.type === 'crucible' || m.type === 'auto_smelter' || m.type === 'plasma_refinery') && Math.random() < 0.45) {
        this._spawnAmbParticle(
          'ember',
          m.gx + (Math.random() - 0.5) * 0.7,
          m.y + 1.05,
          m.gz + (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 0.35,
          0.9 + Math.random() * 0.8,
          (Math.random() - 0.5) * 0.35,
          0.95
        );
        emitted++;
      } else if (m.pressure > 0 && (m.type === 'sprinkler' || m.type === 'sprinkler_mega') && Math.random() < 0.55) {
        const ang = Math.random() * Math.PI * 2;
        this._spawnAmbParticle(
          'mist',
          m.gx,
          m.y + 1.15,
          m.gz,
          Math.cos(ang) * (1.8 + Math.random() * 1.1),
          1.4 + Math.random() * 0.6,
          Math.sin(ang) * (1.8 + Math.random() * 1.1),
          0.75
        );
        emitted++;
      } else if (m.pressure > 0 && m.type.startsWith('pipe_') && Math.random() < 0.08) {
        this._spawnAmbParticle(
          'mist',
          m.gx + (Math.random() - 0.5) * 0.5,
          m.y + 0.62,
          m.gz + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.25,
          0.55 + Math.random() * 0.35,
          (Math.random() - 0.5) * 0.25,
          0.65
        );
        emitted++;
      }
    }

    // Subtle gem sparkles & distance LOD culling on ore veins
    for (const c of this.cells.values()) {
      if (!c.veinMesh) continue;
      const dist = Math.hypot(c.gx - px, c.gz - pz);
      c.veinMesh.visible = dist <= lodDist;
      if (emitted < maxPerTick && dist <= 18 && Math.random() < 0.06) {
        this._spawnAmbParticle(
          'spark',
          c.gx + (Math.random() - 0.5) * 0.8,
          -c.depth * 0.75 + 0.32,
          c.gz + (Math.random() - 0.5) * 0.8,
          0,
          0.45 + Math.random() * 0.35,
          0,
          0.7
        );
        emitted++;
      }
    }
  }

  _updatePopups(dt) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      p.pos.y += dt * 1.15;
      const proj = this._tmpPopupVec.copy(p.pos).project(this.camera);
      if (proj.z > 1) {
        if (p.el.style.opacity !== '0') p.el.style.opacity = '0';
      } else {
        p.el.style.left = `${(proj.x * 0.5 + 0.5) * w}px`;
        p.el.style.top = `${(-proj.y * 0.5 + 0.5) * h}px`;
        p.el.style.opacity = String(Math.min(1, p.life * 2));
      }
    }
  }

  _updateGhostAndPrompt() {
    const slot = this.hotbarSlots[this.selectedHotbar];
    const hit = this._getAimHit();

    if (slot && slot.kind === 'machine' && !this.modalOpen) {
      const mType = slot.id;
      this._updateGhostMesh(mType);
      const pt = hit ? hit.point : new THREE.Vector3(this.player.x, 0, this.player.z).addScaledVector(this._forwardVec(), 4);
      const gx = Math.round(pt.x / CELL) * CELL;
      const gz = mType.startsWith('intake_') ? this.getPitBounds().intakeZ : Math.round(pt.z / CELL) * CELL;
      const y = mType.startsWith('intake_') ? -0.15 : this.getTerrainY(gx, gz);
      this.ghostGroup.position.set(gx, y, gz);
      this.ghostGroup.rotation.y = this.buildRot * (Math.PI / 2);
      const valid = this._canPlaceAt(mType, gx, gz);
      if (this._ghostValid !== valid) {
        this._ghostValid = valid;
        this.ghostGroup.traverse((o) => {
          if (o.isMesh) o.material = valid ? this._ghostValidMat : this._ghostBadMat;
        });
      }
      this.ghostGroup.visible = true;

      // 9.7 Directional forward arrow beam on directional machines
      const isDir = mType.startsWith('conveyor') || mType.startsWith('drill_') || mType.startsWith('intake_') || mType === 'ore_sorter' || mType === 'hopper';
      if (this._dirArrowGroup) {
        this._dirArrowGroup.visible = isDir;
        if (this._dirArrowMat) {
          this._dirArrowMat.color.setHex(mType.startsWith('conveyor') || mType === 'ore_sorter' ? 0xfbbf24 : 0x38d6f5);
        }
      }

      // 9.7 Glowing cyan/amber snap-link connectors to adjacent compatible water nodes or conveyors
      if (this._snapGuideGroup) {
        const isWater = this._isWaterNode(mType);
        const isBelt = mType.startsWith('conveyor') || mType === 'ore_sorter' || mType === 'hopper';
        const dirs = [[CELL, 0, Math.PI / 2], [-CELL, 0, -Math.PI / 2], [0, CELL, 0], [0, -CELL, Math.PI]];
        let anyLink = false;
        this._snapGuideGroup.position.set(gx, y + 0.62, gz);
        for (let i = 0; i < 4; i++) {
          const [dx, dz, ang] = dirs[i];
          const nb = this.machines.get(`${gx + dx},${gz + dz}`);
          const matchWater = isWater && nb && this._isWaterNode(nb.type);
          const matchBelt = isBelt && nb && (nb.type.startsWith('conveyor') || nb.type === 'ore_sorter' || nb.type.startsWith('drill_') || nb.type === 'crucible' || nb.type === 'auto_smelter' || nb.type === 'auto_seller' || nb.type === 'auto_seller_gold');
          const slotSnap = this._snapBars[i];
          if (matchWater || matchBelt) {
            anyLink = true;
            slotSnap.holder.visible = true;
            slotSnap.holder.position.set(dx * 0.5, 0, dz * 0.5);
            slotSnap.holder.rotation.y = ang;
            const mat = matchWater ? this._snapMatWater : this._snapMatBelt;
            slotSnap.bar.material = mat;
            slotSnap.orb.material = mat;
          } else {
            slotSnap.holder.visible = false;
          }
        }
        this._snapGuideGroup.visible = anyLink;
      }
    } else {
      this.ghostGroup.visible = false;
      if (this._snapGuideGroup) this._snapGuideGroup.visible = false;
    }

    // Contextual crosshair prompt
    let prompt = '';
    if (!this.modalOpen) {
      const shopP = this.shopPos || new THREE.Vector3(18.5, 1.0, -3.5);
      const sellP = this.sellPos || new THREE.Vector3(17.5, 0.8, 2.5);
      const pb = this.getPitBounds();
      if (Math.hypot(this.player.x - shopP.x, this.player.z - shopP.z) < 5.5) {
        prompt = '[E] Open Hydro Depot Shop';
      } else if (Math.hypot(this.player.x - sellP.x, this.player.z - sellP.z) < 5.0) {
        prompt = '[E] Sell Carried & Vault Ores';
      } else if (this.player.z < -pb.edge + 3.0 && this.panDirt.length > 0) {
        prompt = `[E / Click] Wash Pan (${this.panDirt.length} Dirt)`;
      } else if (hit?.object?.userData?.machineKey) {
        const m = this.machines.get(hit.object.userData.machineKey);
        if (m) {
          const psiStr = this._isWaterNode(m.type) ? ` • ${m.pressure} PSI` : '';
          const hpStr = m.type.startsWith('drill_') ? ` • ${Math.round(m.durability)}% HP` : '';
          prompt = `${this._machineName(m.type)}${psiStr}${hpStr}  [X Pick Up]`;
        }
      } else if (hit?.object?.userData?.isVein) {
        prompt = slot?.id === 'pickaxe' ? '[Click] Crack Ore Vein!' : 'Ore Vein — Use Pickaxe [3] to Crack!';
      } else if (hit?.object?.userData?.isTerrain && (slot?.id === 'shovel' || slot?.id === 'pickaxe')) {
        const c = this.cells.get(hit.object.userData.key);
        if (c) {
          const tierName =
            c.depth >= 9 ? 'Astral Abyss' :
            c.depth >= 7 ? 'Magma Mantle' :
            c.depth >= 5 ? 'Core Mythril' :
            c.depth >= 3 ? 'Deep Slate' :
            c.depth >= 1 ? 'Rocky Clay' : 'Topsoil';
          const verb = slot.id === 'pickaxe' ? 'Mine' : 'Dig';
          prompt = `${verb} ${tierName} (Depth ${c.depth}/${this.getMaxDigDepth()})`;
        }
      }
    }
    this.ui.setPrompt(prompt);
  }
}
