import * as THREE from 'three';
import {
  RESOURCES,
  SHOP_ITEMS,
  CONTRACTS,
  getShopItem,
  getItemPrice,
  formatMoney,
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

const SAVE_KEY = 'hydro_dig_save_v1';
const CELL = 2; // 2m grid
const GRID_HALF = 5; // -5..5 => 11x11 cells (22m x 22m)
const MAX_LOOSE_ITEMS = 115;

export class HydroDigGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.sound = new SoundEngine();

    this.running = false;
    this.modalOpen = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.autoSaveTimer = 0;
    this.mintTimer = 0;
    this.networkTimer = 0;
    this.scannerTimer = 0;

    // Input state
    this.keys = {};
    this.mouseDown = false;
    this.rightMouseDown = false;
    this.draggingLook = false;
    this.dragDist = 0;
    this.hasLastMouse = false;
    this.lastMouse = { x: 0, y: 0 };
    this.pointerLocked = false;
    this._wheelAccum = 0;
    this._wheelLastTime = 0;
    this._wheelCooldownUntil = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(0, 0);

    // Camera & player
    this.cameraMode = 'fp'; // 'fp' | 'tp'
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
    this.items = []; // active physical loose items
    this.particles = [];
    this.popups = [];
    this.helperDrones = [];
    this.decorGroups = {};
    this.maxPressure = 0;

    // Default persistent state
    this.state = this._createDefaultState();

    // Initialize Three.js
    this._initThree();
    this._buildSkyAndLights();
    this._buildEnvironment();
    this._buildDigGrid();
    this._buildTownAndStations();
    this._buildPlayerAvatar();
    this._buildViewTool();
    this._buildGhostPreview();
    this._placeStarterSetup();

    // Check existing save
    this.hasSave = !!localStorage.getItem(SAVE_KEY);

    // Bind events
    this._bindEvents();

    // First water pass & UI sync
    this._recomputeWaterNetwork();
    this._syncHotbarAndTools();
    this.ui.syncAll(this);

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
      },
      contractIndex: 0,
      cellDepths: {},
      placedMachines: [],
    };
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88c9f0);
    this.scene.fog = new THREE.FogExp2(0x9bd2f2, 0.012);

    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 240);
    this.scene.add(this.camera);

    this.tex = createTextures();
    this.mats = createSharedMaterials(this.tex);

    this.terrainGroup = new THREE.Group();
    this.machineGroup = new THREE.Group();
    this.itemGroup = new THREE.Group();
    this.particleGroup = new THREE.Group();
    this.veinGroup = new THREE.Group();
    this.scene.add(this.terrainGroup, this.veinGroup, this.machineGroup, this.itemGroup, this.particleGroup);
  }

  _buildSkyAndLights() {
    this.hemiLight = new THREE.HemisphereLight(0xd9f2ff, 0x5c7a45, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.85);
    this.sunLight.position.set(28, 42, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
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

    // Large surrounding ground plane with cutout visual (we place strips around the dig pit & river)
    const makeStrip = (w, d, x, z, y = -0.5, mat = grassMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.scene.add(m);
      return m;
    };

    // Dig pit sits x in [-11, 11], z in [-11, 11]
    // South bank
    makeStrip(140, 60, 0, 41, -0.5);
    // West bank
    makeStrip(60, 22, -41, 0, -0.5);
    // East bank (includes town market!)
    makeStrip(60, 22, 41, 0, -0.5);
    // North far bank beyond river (river is z in [-19, -11])
    makeStrip(140, 50, 0, -44, -0.5);

    // Riverbed under water
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x3b6070, roughness: 0.95 });
    makeStrip(140, 10, 0, -15, -2.0, bedMat);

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
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(120, 0.7), foamMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, -0.32, -10.95);
    this.scene.add(foam);

    // Wooden dock deck jutting slightly toward river for easy panning & intake placement
    const dockMat = new THREE.MeshStandardMaterial({ map: this.tex.wood, roughness: 0.88 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 0.28, 3.2), dockMat);
    dock.position.set(0, -0.05, -11.6);
    dock.receiveShadow = true;
    dock.castShadow = true;
    this.scene.add(dock);

    // River side wooden bridge leading north
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 10.5), dockMat);
    bridge.position.set(17, 0.18, -15);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    this.scene.add(bridge);
    for (const sx of [15.0, 19.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 10.5), dockMat);
      rail.position.set(sx, 0.68, -15);
      rail.castShadow = true;
      this.scene.add(rail);
    }

    // Surrounding stylized hills / boulders
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x767f87, roughness: 0.9 });
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x4b8744, roughness: 0.95 });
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

    // Deep bedrock floor under entire pit so you never see void
    const floorBed = new THREE.Mesh(
      new THREE.BoxGeometry(24, 1.5, 24),
      new THREE.MeshStandardMaterial({ map: this.tex.core, roughness: 0.9 })
    );
    floorBed.position.set(0, -6.2, 0);
    floorBed.receiveShadow = true;
    this.scene.add(floorBed);

    // Pit outer retaining walls (down to -6.5m)
    const wallMat = new THREE.MeshStandardMaterial({ map: this.tex.slate, roughness: 0.9 });
    const walls = [
      [24, 6.2, 1.2, 0, -3.1, -11.6],
      [24, 6.2, 1.2, 0, -3.1, 11.6],
      [1.2, 6.2, 24, -11.6, -3.1, 0],
      [1.2, 6.2, 24, 11.6, -3.1, 0],
    ];
    for (const [w, h, d, x, y, z] of walls) {
      const wm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wm.position.set(x, y, z);
      wm.receiveShadow = true;
      this.scene.add(wm);
    }

    // Cobblestone Town Plaza
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(13, 0.2, 17),
      new THREE.MeshStandardMaterial({ map: this.tex.cobble, roughness: 0.88 })
    );
    plaza.position.set(18.6, 0.04, -0.5);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Subtle wooden claim boundary posts
    const postMat = this.mats.wood;
    for (const px of [-11, 11]) {
      for (const pz of [-11, 11]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.45), postMat);
        post.position.set(px, 0.8, pz);
        post.castShadow = true;
        this.scene.add(post);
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

    const blockGeo = new THREE.BoxGeometry(CELL - 0.02, 7.0, CELL - 0.02);

    for (let ix = -GRID_HALF; ix <= GRID_HALF; ix++) {
      for (let iz = -GRID_HALF; iz <= GRID_HALF; iz++) {
        const gx = ix * CELL;
        const gz = iz * CELL;
        const key = `${gx},${gz}`;

        // Slight starter pit in center so it invites digging right away!
        const distCenter = Math.hypot(ix, iz);
        const startDepth = distCenter < 1.2 ? 1 : 0;

        const mesh = new THREE.Mesh(blockGeo, this._layerMat(startDepth));
        const topY = -startDepth * 0.75;
        mesh.position.set(gx, topY - 3.5, gz);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        mesh.userData = { isTerrain: true, key, gx, gz };
        this.terrainGroup.add(mesh);

        // Occasional gleaming ore vein crystal peeking out of ground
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

        this.cells.set(key, { gx, gz, depth: startDepth, mesh, veinMesh, veinTier });
      }
    }
  }

  _buildTownAndStations() {
    // 1. Hydro Depot Shop Stall
    const shop = new THREE.Group();
    shop.position.set(18.5, 0.1, -4.5);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.15, 2.0), this.mats.wood);
    counter.position.y = 0.58;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 0.35), this.mats.wood);
    backWall.position.set(0, 1.5, -1.6);
    for (const sx of [-2.4, 2.4]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), this.mats.darkIron);
      p.position.set(sx, 1.6, 0.85);
      shop.add(p);
    }
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.24, 3.4),
      new THREE.MeshStandardMaterial({ map: this.tex.awning, roughness: 0.7 })
    );
    awning.position.set(0, 3.15, -0.2);
    awning.rotation.x = 0.22;
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffb703, emissiveIntensity: 1.8 })
    );
    lantern.position.set(-1.9, 2.6, 0.85);
    const shopLight = new THREE.PointLight(0xffd27a, 12, 12, 1.5);
    shopLight.position.set(0, 2.6, 1.2);
    shop.add(counter, backWall, awning, lantern, shopLight);
    shop.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.station = 'shop'; } });
    this.scene.add(shop);
    this.shopPos = new THREE.Vector3(18.5, 1.0, -3.5);

    // 2. Trading Post Sell Scale / Chute
    const sell = new THREE.Group();
    sell.position.set(17.5, 0.1, 2.5);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 3.4), this.mats.darkIron);
    pad.position.y = 0.16;
    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.1, 10, 24), this.mats.gold);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = 0.35;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.08, 20),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.75, transparent: true, opacity: 0.72 })
    );
    beacon.position.y = 0.32;
    const spinCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 20), this.mats.gold);
    spinCoin.rotation.x = Math.PI / 2;
    spinCoin.position.y = 2.0;
    sell.add(pad, goldRing, beacon, spinCoin);
    sell.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.station = 'sell'; } });
    this.scene.add(sell);
    this.sellCoin = spinCoin;
    this.sellPos = new THREE.Vector3(17.5, 0.8, 2.5);

    // Floating crisp world labels on sprites
    this._addWorldSign('HYDRO DEPOT [E]', 18.5, 4.3, -3.8, '#38d6f5');
    this._addWorldSign('SELL SCALE [E]', 17.5, 3.4, 2.5, '#ffe07d');
    this._addWorldSign('WASH PAN AT RIVER', 0, 2.2, -11.4, '#7dd3fc');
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
  }

  _buildPlayerAvatar() {
    const g = new THREE.Group();
    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.88, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7 })
    );
    torso.position.y = 1.05;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.8 })
    );
    head.position.y = 1.72;
    const hat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.16, 12),
      this.mats.gold
    );
    hat.position.y = 1.94;
    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.62, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    legs.position.y = 0.31;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.25), this.mats.brass);
    pack.position.set(0, 1.08, -0.3);
    g.add(legs, torso, head, hat, pack);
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
    if (open && document.pointerLockElement === this.canvas) {
      document.exitPointerLock();
    }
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
    if (this.timeOfDay === 0) {
      this.scene.background.setHex(0x88c9f0);
      this.scene.fog.color.setHex(0x9bd2f2);
      this.sunLight.color.setHex(0xfff4d6);
      this.sunLight.intensity = 1.85;
      this.hemiLight.intensity = 0.92;
      this.sunLight.position.set(28, 42, 22);
      this.sunMesh.visible = true;
      this.ui.toast('Sunny Morning');
    } else if (this.timeOfDay === 1) {
      this.scene.background.setHex(0xf4a261);
      this.scene.fog.color.setHex(0xe89958);
      this.sunLight.color.setHex(0xffbe76);
      this.sunLight.intensity = 1.5;
      this.hemiLight.intensity = 0.68;
      this.sunLight.position.set(-42, 16, 20);
      this.sunMesh.visible = true;
      this.ui.toast('Golden Hour');
    } else {
      this.scene.background.setHex(0x0f1a2e);
      this.scene.fog.color.setHex(0x132238);
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.45;
      this.hemiLight.intensity = 0.34;
      this.sunLight.position.set(-22, 34, -20);
      this.sunMesh.visible = false;
      this.ui.toast('Cozy Mining Night — lamps glow!');
    }
    this._updatePlayerLight();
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
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(item.price)}`, 'error');
        return;
      }
      this.state.cash -= item.price;
      this.state.ownedTools[item.toolGroup] = item.toolLevel;
      if (item.toolGroup === 'magnet') this.magnetEnabled = true;
      if (item.toolGroup === 'bucket') this.bucketWater = 100;
      this.sound.playBuy();
      this.ui.toast(`Unlocked ${item.name}!`, 'gold');
      this._updatePlayerLight();
      this._refreshViewTool();
    } else if (item.placeable) {
      if (this.state.cash < item.price) {
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(item.price)}`, 'error');
        return;
      }
      this.state.cash -= item.price;
      this.state.machineInventory[item.machineType] = (this.state.machineInventory[item.machineType] || 0) + 1;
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
      // Upgrade, Expansion, or Decor
      const cur = this.state.upgrades[item.id] || 0;
      if (cur >= item.maxLevel) return;
      const price = getItemPrice(item, cur);
      if (this.state.cash < price) {
        this.sound.playError();
        this.ui.toast(`Need ${formatMoney(price)}`, 'error');
        return;
      }
      this.state.cash -= price;
      this.state.upgrades[item.id] = cur + 1;
      this.sound.playBuy();
      this.ui.toast(`Upgraded ${item.name} (Lv ${cur + 1})!`, 'gold');
      this._applyWorldUpgradeVisuals(item.id);
      this._recomputeWaterNetwork();
      if (item.id === 'upg_pipe_copper') {
        this._rebuildPipeMaterials();
      }
    }

    this.saveGame();
    this.ui.syncAll(this);
    this.ui.renderShop();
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
    const lvl = this.state.ownedTools.lantern || 0;
    const isNight = this.timeOfDay === 2;
    this.playerLight.intensity = lvl >= 2 ? (isNight ? 36 : 16) : (isNight ? 18 : 0);
  }

  // ==================== MULTIPLIERS & FORMULAS ====================
  getSellMultiplier() {
    const mkt = this.state.upgrades.upg_market || 0;
    let mult = 1 + mkt * 0.14;
    if (this.state.upgrades.world_foundry) mult *= 1.25;
    if (this.state.upgrades.decor_statue) mult *= 1.15;
    if (this.state.upgrades.decor_core) mult *= 2.0;
    return mult;
  }

  getForgeMultiplier() {
    return 1 + (this.state.upgrades.upg_forge || 0) * 0.16;
  }

  getLuckMultiplier() {
    let mult = 1 + (this.state.upgrades.upg_luck || 0) * 0.18;
    if ((this.state.ownedTools.scanner || 0) >= 2) mult *= 1.15;
    if (this.state.upgrades.exp_terrace) mult *= 1.25;
    return mult;
  }

  getSpeedMultiplier() {
    let mult = 1 + (this.state.upgrades.upg_drill_speed || 0) * 0.15;
    if (this.state.upgrades.decor_core) mult *= 2.0;
    if ((this.state.ownedTools.wrench || 0) >= 2) mult *= 1.15;
    return mult;
  }

  getMaxDigDepth() {
    let max = 3;
    if (this.state.upgrades.exp_tier2) max = 5;
    if (this.state.upgrades.exp_tier3) max = 6;
    return max;
  }

  getItemValue(resId, extraMult = 1) {
    const def = RESOURCES[resId];
    if (!def || def.value <= 0) return 0;
    let val = def.value * this.getSellMultiplier() * extraMult;
    if (def.kind === 'bar' || def.kind === 'cutgem') {
      val *= this.getForgeMultiplier();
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
    let table;
    if (depth >= 5) {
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
    if (setMax) {
      this.state.stats[key] = Math.max(this.state.stats[key] || 0, amount);
    } else {
      this.state.stats[key] = (this.state.stats[key] || 0) + amount;
    }
    this._checkContract();
  }

  _checkContract() {
    const idx = this.state.contractIndex;
    if (idx >= CONTRACTS.length) return;
    const c = CONTRACTS[idx];
    const val = this.state.stats[c.metric] || 0;
    if (val >= c.target) {
      this.state.cash += c.reward;
      this.state.totalEarned += c.reward;
      this.state.stats.totalEarned = this.state.totalEarned;
      this.state.contractIndex += 1;
      this.sound.playSell();
      this.ui.toast(`Contract Complete: ${c.title}! +${formatMoney(c.reward)}`, 'gold');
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
    for (const [resId, qty] of Object.entries(this.state.vault)) {
      if (qty > 0 && RESOURCES[resId]?.value > 0) {
        total += this.getItemValue(resId) * qty;
        soldCount += qty;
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
      this.state.cash += total;
      this.state.totalEarned += total;
      this._trackMetric('itemsSold', soldCount);
      this._trackMetric('totalEarned', this.state.totalEarned, true);
      this.sound.playSell();
      this._spawnPopup(new THREE.Vector3(this.player.x, this.player.y + 2.2, this.player.z), `+${formatMoney(total)}`, '#ffe07d');
      this.ui.toast(`Sold ${soldCount} items for ${formatMoney(total)}!`, 'gold');
      this.ui.syncAll(this);
    } else {
      this.ui.toast('No ores or gems to sell yet!');
    }
  }

  smeltAllVault() {
    this.sound.unlock();
    let count = 0;
    for (const [resId, qty] of Object.entries({ ...this.state.vault })) {
      const def = RESOURCES[resId];
      if (!def || qty <= 0) continue;
      if (def.smeltsTo) {
        this.state.vault[def.smeltsTo] = (this.state.vault[def.smeltsTo] || 0) + qty;
        delete this.state.vault[resId];
        count += qty;
      } else if (def.polishesTo && this.state.upgrades.world_foundry) {
        this.state.vault[def.polishesTo] = (this.state.vault[def.polishesTo] || 0) + qty;
        delete this.state.vault[resId];
        count += qty;
      }
    }
    if (count > 0) {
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
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.resId !== 'dirt') {
        this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
        count++;
      }
      this.itemGroup.remove(it.mesh);
      this.items.splice(i, 1);
    }
    this.ui.toast(`Collected ${count} loose items into your Vault!`, 'aqua');
    this.ui.syncAll(this);
  }

  // ==================== WORLD HEIGHT & PHYSICS HELPERS ====================
  getTerrainY(x, z) {
    // Raised wooden dock near river center
    if (x >= -3.0 && x <= 3.0 && z >= -13.2 && z <= -10.0) return 0.09;
    // Raised wooden bridge leading north across the river
    if (x >= 14.8 && x <= 19.2 && z >= -20.25 && z <= -9.75) return 0.33;
    // River zone
    if (z < -10.9 && z > -19.2) return -1.5;
    // Claim dig grid
    const gx = Math.round(x / CELL) * CELL;
    const gz = Math.round(z / CELL) * CELL;
    const cell = this.cells.get(`${gx},${gz}`);
    if (cell) return -cell.depth * 0.75;
    return 0;
  }

  // ==================== ITEMS, PARTICLES, POPUPS ====================
  _spawnItem(resId, x, y, z, vx = 0, vy = 2.6, vz = 0, valueMult = 1, depth = null) {
    if (this.items.length >= MAX_LOOSE_ITEMS) {
      // Auto-bank oldest non-dirt item so performance stays silky 60fps
      const idx = this.items.findIndex((i) => i.resId !== 'dirt');
      const remIdx = idx >= 0 ? idx : 0;
      const old = this.items.splice(remIdx, 1)[0];
      if (old.resId !== 'dirt') {
        this.state.vault[old.resId] = (this.state.vault[old.resId] || 0) + 1;
      }
      this.itemGroup.remove(old.mesh);
    }
    const mesh = createResourceMesh(resId, resId === 'dirt' ? 1.0 : 1.05);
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
    if (this.particles.length > 180) return;
    let mat = this._particleMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this._particleMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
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
    group.traverse((o) => { o.userData.machineKey = key; });
    this.machineGroup.add(group);

    this.machines.set(key, {
      type,
      gx, gz, y, rot,
      group, anim, waterCore,
      pressure: 0,
      durability: 100,
      timer: Math.random() * 1.2,
    });
    if (!free) {
      this._trackMetric('machinesPlaced', 1);
    }
    this._recomputeWaterNetwork();
    return true;
  }

  _removeMachineAt(key, refund = true) {
    const m = this.machines.get(key);
    if (!m) return;
    this.machineGroup.remove(m.group);
    this.machines.delete(key);
    if (refund) {
      this.state.machineInventory[m.type] = (this.state.machineInventory[m.type] || 0) + 1;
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
      type === 'gem_polisher'
    );
  }

  _recomputeWaterNetwork() {
    const pressureMult = 1 + (this.state.upgrades.upg_pressure || 0) * 0.2;
    const copperLvl = this.state.upgrades.upg_pipe_copper || 0;
    const lossFactor = Math.max(0.25, 1 - copperLvl * 0.15);
    const maxBoostCap = Math.max(999, Math.round(520 * pressureMult));
    const boostGain = Math.round(130 * pressureMult);

    for (const m of this.machines.values()) m.pressure = 0;

    // Seed BFS from all river intakes
    const queue = [];
    for (const m of this.machines.values()) {
      if (m.type.startsWith('intake_')) {
        const base = m.type === 'intake_cloutium' ? 520 : m.type === 'intake_brass' ? 260 : 120;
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
        if (n.type === 'pipe_booster' && !usedBoosters.has(nKey)) {
          nextP = Math.max(nextP, Math.min(maxBoostCap, curP + boostGain));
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
    if (type.startsWith('intake_')) {
      return gz === -10 && gx >= -10 && gx <= 10;
    }
    // Allow building on claim or near town plaza
    return gx >= -10 && gx <= 14 && gz >= -10 && gz <= 10;
  }

  _usePrimaryAction() {
    if (!this.running || this.modalOpen) return;
    this.sound.unlock();
    this.swingAnim = 1.0;

    const slot = this.hotbarSlots[this.selectedHotbar];
    if (!slot) return;

    // 1. Placing a machine or pipe!
    if (slot.kind === 'machine') {
      const mType = slot.id;
      const hit = this._getAimHit();
      const targetPt = hit ? hit.point : new THREE.Vector3(this.player.x, 0, this.player.z).addScaledVector(this._forwardVec(), 4);
      const gx = Math.round(targetPt.x / CELL) * CELL;
      const gz = mType.startsWith('intake_') ? -10 : Math.round(targetPt.z / CELL) * CELL;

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

    this.sound.playDig();
    this._spawnParticles(point, 0x8b5a2b, 10, 3.6);
    this._trackMetric('dirtDug', 1);

    // Lower terrain slightly if under maxDepth
    if (cell.depth < maxDepth && Math.random() < (0.35 + shovelLvl * 0.14)) {
      cell.depth += 1;
      const topY = -cell.depth * 0.75;
      cell.mesh.position.y = topY - 3.5;
      cell.mesh.material = this._layerMat(cell.depth);
      if (cell.veinMesh) cell.veinMesh.position.y = topY + 0.05;
      // Also lower any machine sitting directly on top and refresh water links
      const m = this.machines.get(key);
      if (m && !m.type.startsWith('intake_')) {
        m.y = topY;
        m.group.position.y = topY;
        this._recomputeWaterNetwork();
      }
    }

    // Spawn dirt clumps + direct ore discovery!
    const dirtCount = Math.min(3, Math.floor((1 + (shovelLvl >= 3 ? 1 : 0)) * (powerMult >= 1.8 ? 1.5 : 1)));
    for (let i = 0; i < dirtCount; i++) {
      this._spawnItem('dirt', point.x + (Math.random() - 0.5) * 0.5, point.y + 0.45, point.z + (Math.random() - 0.5) * 0.5, 0, 2.6, 0, 1, cell.depth);
    }

    // Chance to pop a glistening raw nugget straight out!
    const directOreChance = 0.26 + shovelLvl * 0.12 + (powerMult - 1) * 0.15;
    if (Math.random() < directOreChance) {
      const res = this._rollResource(cell.depth);
      this._spawnItem(res, point.x, point.y + 0.7, point.z);
      if (RESOURCES[res].kind === 'gem') {
        this._trackMetric('gemsFound', 1);
        this.sound.playGem();
        this._spawnPopup(point.clone().add(new THREE.Vector3(0, 0.8, 0)), `${RESOURCES[res].short.toUpperCase()}!`, '#38d6f5');
      }
    }
    this.ui.syncAll(this);
  }

  _mineWithPickaxe(key, point) {
    const cell = this.cells.get(key);
    if (!cell) return;
    const pickLvl = this.state.ownedTools.pickaxe || 1;
    this.sound.playPickaxe();
    this._spawnParticles(point, 0x94a3b8, 10, 4.0);

    // Richer payout on visible veins!
    const bonus = cell.veinMesh ? 2 : 1;
    if (cell.veinMesh && Math.random() < 0.45) {
      this.veinGroup.remove(cell.veinMesh);
      cell.veinMesh = null;
    }

    const yields = bonus * (pickLvl >= 3 ? 2 : 1);
    for (let i = 0; i < yields; i++) {
      const depthRoll = Math.min(6, cell.depth + (pickLvl >= 2 ? 1 : 0));
      const res = this._rollResource(depthRoll, 1.25);
      this._spawnItem(res, point.x, point.y + 0.65, point.z);
      if (RESOURCES[res].kind === 'gem') {
        this._trackMetric('gemsFound', 1);
        this.sound.playGem();
      }
    }
    this._trackMetric('dirtDug', 1);
    this._spawnPopup(point.clone().add(new THREE.Vector3(0, 0.9, 0)), bonus > 1 ? 'VEIN CRACKED!' : 'ORE!', '#ffe07d');
  }

  _getPanCapacity() {
    const lvl = this.state.ownedTools.pan || 1;
    return lvl >= 3 ? 10 : lvl === 2 ? 6 : 3;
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
    if (this.panDirt.length === cap) {
      this.ui.toast('Pan full! Head to the River to wash your haul!', 'aqua');
    }
    this.ui.syncAll(this);
  }

  _washPan() {
    if (this.panDirt.length === 0) return;
    const panLvl = this.state.ownedTools.pan || 1;
    const luckBonus = panLvl >= 3 ? 1.7 : panLvl === 2 ? 1.35 : 1.0;
    const multYield = panLvl >= 3 ? 2 : 1;

    this.sound.playSplash();
    const pos = new THREE.Vector3(this.player.x, Math.max(0.2, this.player.y + 0.6), this.player.z - 0.8);
    this._spawnParticles(pos, 0x38bdf8, 16, 4.0);

    let gems = 0;
    for (const depth of this.panDirt) {
      for (let m = 0; m < multYield; m++) {
        const res = this._rollResource(depth, luckBonus);
        this.state.vault[res] = (this.state.vault[res] || 0) + 1;
        if (RESOURCES[res].kind === 'gem') gems++;
      }
    }
    const washedCount = this.panDirt.length;
    this.panDirt = [];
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
    if (Math.hypot(this.player.x - 18.5, this.player.z + 3.5) < 5.5) {
      this.ui.openModal('shop-modal');
      return;
    }
    // Near Sell Scale?
    if (Math.hypot(this.player.x - 17.5, this.player.z - 2.5) < 5.0) {
      this.sellAllCarriedAndVault();
      return;
    }
    // Near River with Pan dirt?
    if (this.player.z < -8.0 && this.panDirt.length > 0) {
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
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (it.resId === 'dirt') continue;
      if (Math.hypot(it.x - this.player.x, it.z - this.player.z) < 4.5) {
        this.state.vault[it.resId] = (this.state.vault[it.resId] || 0) + 1;
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        picked++;
      }
    }
    if (picked > 0) {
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
    try {
      this.state.cellDepths = {};
      for (const [k, c] of this.cells.entries()) {
        if (c.depth > 0) this.state.cellDepths[k] = c.depth;
      }
      this.state.placedMachines = [];
      for (const m of this.machines.values()) {
        this.state.placedMachines.push({ type: m.type, gx: m.gx, gz: m.gz, rot: m.rot });
      }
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
      this.state = {
        ...defaults,
        ...saved,
        ownedTools: { ...defaults.ownedTools, ...(saved.ownedTools || {}) },
        upgrades: { ...defaults.upgrades, ...(saved.upgrades || {}) },
        machineInventory: { ...defaults.machineInventory, ...(saved.machineInventory || {}) },
        vault: { ...defaults.vault, ...(saved.vault || {}) },
        stats: { ...defaults.stats, ...(saved.stats || {}) },
        cellDepths: { ...(saved.cellDepths || {}) },
        placedMachines: Array.isArray(saved.placedMachines) ? saved.placedMachines : [],
      };

      // Clear starter loose items, held item, pan dirt & existing machines
      for (const it of this.items) this.itemGroup.remove(it.mesh);
      this.items = [];
      this._clearHeldItem();
      this.panDirt = [];
      for (const m of this.machines.values()) this.machineGroup.remove(m.group);
      this.machines.clear();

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
      this._syncHotbarAndTools();
      this.ui.syncAll(this);
    } catch (_) {
      this.ui.toast('Could not load save.', 'error');
    }
  }

  resetSave() {
    localStorage.removeItem(SAVE_KEY);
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
    this._syncHotbarAndTools();
    this.ui.syncAll(this);
    this.ui.toast('Restocked +2 Straight Pipes & $120 starter grant!', 'gold');
  }

  // ==================== INPUT EVENTS ====================
  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const code = e.code;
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

      if (code === 'KeyB') {
        e.preventDefault();
        this.ui.toggleModal('shop-modal');
      } else if (code === 'KeyI' || code === 'Tab') {
        e.preventDefault();
        this.ui.toggleModal('vault-modal');
      } else if (code === 'Escape') {
        this.ui.closeAllModals();
      } else if (this.modalOpen) {
        return;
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
    });

    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.running || this.modalOpen) return;
      if (document.pointerLockElement === this.canvas) {
        this.player.yaw -= e.movementX * 0.0024;
        this.player.pitch = Math.max(-1.28, Math.min(1.15, this.player.pitch - e.movementY * 0.0024));
        return;
      }
      // Seamless free-look without dragging when pointer lock isn't active
      if (!this.hasLastMouse) {
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.hasLastMouse = true;
        return;
      }
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      // Ignore giant cursor jumps when re-entering canvas
      if (Math.hypot(dx, dy) > 120) return;
      if (this.mouseDown) this.dragDist += Math.hypot(dx, dy);
      this.player.yaw -= dx * 0.0042;
      this.player.pitch = Math.max(-1.28, Math.min(1.15, this.player.pitch - dy * 0.0042));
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
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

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
    for (const c of this.clouds) {
      c.position.x += dt * 0.65;
      if (c.position.x > 65) c.position.x = -65;
    }

    if (!this.running) {
      // Orbit camera showcasing the bright sunlit mining claim!
      const ang = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(ang) * 26, 13.5, Math.cos(ang) * 24);
      this.camera.lookAt(3, -0.5, -1);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this._updatePlayer(dt);
    this._updateMachines(dt);
    this._updateItems(dt);
    this._updateHelpers(dt);
    this._updateParticles(dt);
    this._updatePopups(dt);
    this._updateGhostAndPrompt();

    // Royal Mint passive income
    const mintLvl = this.state.upgrades.world_mint || 0;
    if (mintLvl > 0) {
      this.mintTimer += dt;
      if (this.mintTimer >= 1.0) {
        this.mintTimer -= 1.0;
        const inc = mintLvl * 12;
        this.state.cash += inc;
        this.state.totalEarned += inc;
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
    if (this.networkTimer >= 0.4) {
      this.networkTimer = 0;
      this.ui.syncHUDLight(this);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _updatePlayer(dt) {
    if (!this.modalOpen) {
      const moveX = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
      const moveZ = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
      const sprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 1.55 : 1.0;
      const boots = 1 + (this.state.upgrades.upg_boots || 0) * 0.1;
      const speed = 7.2 * sprint * boots;

      if (moveX !== 0 || moveZ !== 0) {
        const forward = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
        const right = new THREE.Vector3(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
        const vel = forward.multiplyScalar(moveZ).add(right.multiplyScalar(moveX)).normalize().multiplyScalar(speed * dt);
        this.player.x = Math.max(-28, Math.min(30, this.player.x + vel.x));
        this.player.z = Math.max(-18.2, Math.min(24, this.player.z + vel.z));
        this.player.bobTime += dt * (sprint > 1 ? 12 : 8.5);
      }
    }

    // Vertical gravity & ground height
    const groundY = this.getTerrainY(this.player.x, this.player.z);
    const onDock = this.player.x >= -3.0 && this.player.x <= 3.0 && this.player.z >= -13.2 && this.player.z <= -10.0;
    const onBridge = this.player.x >= 14.8 && this.player.x <= 19.2 && this.player.z >= -20.25 && this.player.z <= -9.75;
    const minStandingY = (!onDock && !onBridge && this.player.z < -10.9 && this.player.z > -19.2) ? -1.05 : groundY;
    this.player.vy -= 21 * dt;
    this.player.y += this.player.vy * dt;
    if (this.player.y <= minStandingY) {
      this.player.y = minStandingY;
      this.player.vy = 0;
      this.player.onGround = true;
      this.player.doubleJumpReady = false;
    }

    // Update avatar
    this.avatar.position.set(this.player.x, this.player.y, this.player.z);
    this.avatar.rotation.y = this.player.yaw + Math.PI;

    // Position camera
    if (this.cameraMode === 'fp') {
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
      this.swingAnim = Math.max(0, this.swingAnim - dt * 4.5);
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
        m.anim.spin.rotation.y += dt * (m.type === 'sprinkler' ? 5.5 : 3.2) * (pBonus || 1);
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

      // Drill production!
      if (m.type.startsWith('drill_')) {
        if (m.pressure <= 0 || m.durability <= 0) continue;
        const baseInterval = m.type === 'drill_t4' ? 1.2 : m.type === 'drill_t3' ? 1.5 : m.type === 'drill_t2' ? 2.2 : 4.0;
        m.timer -= dt * speedMult * (0.75 + Math.min(1.4, m.pressure / 160));
        if (m.timer <= 0) {
          m.timer = baseInterval;
          m.durability = Math.max(0, m.durability - 0.85 * wearMult);

          const cell = this.cells.get(`${m.gx},${m.gz}`);
          const baseDepth = cell ? cell.depth : 0;
          const tierBoost = m.type === 'drill_t4' ? 3 : m.type === 'drill_t3' ? 2 : m.type === 'drill_t2' ? 1 : 0;
          const rollDepth = Math.min(6, baseDepth + tierBoost);

          const bursts = m.type === 'drill_t4' ? 2 : 1;
          const fx = Math.sin(m.rot * Math.PI / 2);
          const fz = Math.cos(m.rot * Math.PI / 2);

          for (let b = 0; b < bursts; b++) {
            const res = this._rollResource(rollDepth, 1 + Math.min(0.6, m.pressure / 380));
            this._spawnItem(res, m.gx + fx * 1.15, m.y + 0.72, m.gz + fz * 1.15, fx * 1.8, 1.5, fz * 1.8);
            if (RESOURCES[res].kind === 'gem') this._trackMetric('gemsFound', 1);
          }

          this._spawnParticles(new THREE.Vector3(m.gx + fx * 0.9, m.y + 0.55, m.gz + fz * 0.9), 0x8b5a2b, 4, 2.0);
          if (Math.hypot(m.gx - this.player.x, m.gz - this.player.z) < 16) {
            this.sound.playDrillThump(0.06);
          }
        }
      }

      // Sprinkler auto-wash!
      if (m.type === 'sprinkler' && m.pressure > 0) {
        m.timer -= dt;
        if (m.timer <= 0) {
          m.timer = 1.6;
          this._splashWashNearby(m.gx, m.gz, 4.4);
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.05, m.gz), 0x38bdf8, 5, 3.4);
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

        if (m.type === 'conveyor' || m.type === 'conveyor_turbo' || m.type === 'conveyor_ramp') {
          const spd = m.type === 'conveyor_turbo' ? 6.2 : 3.0;
          it.onBelt = true;
          it.vx = fx * spd + (gx - it.x) * (Math.abs(fz) * 3.0);
          it.vz = fz * spd + (gz - it.z) * (Math.abs(fx) * 3.0);
          const targetY = m.type === 'conveyor_ramp' ? m.y + 0.85 : m.y + 0.56;
          if (it.y < targetY) {
            it.y = targetY;
            it.vy = m.type === 'conveyor_ramp' ? 1.8 : 0;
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
        } else if ((m.type === 'crucible' || m.type === 'auto_smelter') && RESOURCES[it.resId]?.smeltsTo) {
          const barId = RESOURCES[it.resId].smeltsTo;
          const mult = (it.valueMult || 1) * (m.type === 'auto_smelter' ? 1.4 : 1.0);
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this._spawnItem(barId, m.gx + fx * 1.15, m.y + 1.0, m.gz + fz * 1.15, fx * 2.0, 2.0, fz * 2.0, mult);
          this._trackMetric('itemsSmelted', 1);
          this.sound.playSmelt();
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.3, m.gz), 0xff6a00, 8, 2.8);
          continue;
        } else if (m.type === 'gem_polisher' && RESOURCES[it.resId]?.polishesTo && m.pressure > 0) {
          const cutId = RESOURCES[it.resId].polishesTo;
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          this._spawnItem(cutId, m.gx + fx * 1.15, m.y + 0.95, m.gz + fz * 1.15, fx * 2.0, 2.0, fz * 2.0, it.valueMult || 1);
          this.sound.playGem();
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.3, m.gz), 0xc084fc, 8, 2.6);
          continue;
        } else if (m.type === 'auto_seller' && it.resId !== 'dirt') {
          const payout = Math.round(this.getItemValue(it.resId, it.valueMult || 1) * 1.05);
          this.state.cash += payout;
          this.state.totalEarned += payout;
          this._trackMetric('itemsSold', 1);
          this._trackMetric('totalEarned', this.state.totalEarned, true);
          this.sound.playSell();
          this._spawnPopup(new THREE.Vector3(m.gx, m.y + 2.0, m.gz), `+${formatMoney(payout)}`, '#ffe07d');
          this._spawnParticles(new THREE.Vector3(m.gx, m.y + 1.4, m.gz), 0xfacc15, 6, 3.0);
          this.itemGroup.remove(it.mesh);
          this.items.splice(i, 1);
          continue;
        }
      }

      // Nearby Funnel Hopper 3.5m suction
      if (!it.onBelt) {
        for (const hm of this.machines.values()) {
          if (hm.type !== 'hopper') continue;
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
      if (it.resId !== 'dirt' && Math.hypot(it.x - 17.5, it.z - 2.5) < 1.9) {
        const payout = this.getItemValue(it.resId, it.valueMult || 1);
        this.state.cash += payout;
        this.state.totalEarned += payout;
        this._trackMetric('itemsSold', 1);
        this._trackMetric('totalEarned', this.state.totalEarned, true);
        this.sound.playSell();
        this._spawnPopup(new THREE.Vector3(17.5, 1.8, 2.5), `+${formatMoney(payout)}`, '#ffe07d');
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        continue;
      }

      // River auto-wash if dirt lands directly in water!
      if (it.resId === 'dirt' && it.z < -11.0 && it.z > -19.0) {
        const washDepth = Math.max(1, typeof it.depth === 'number' ? it.depth : 1);
        const res = this._rollResource(washDepth, 1.05);
        this._spawnParticles(new THREE.Vector3(it.x, 0, it.z), 0x38bdf8, 8, 2.8);
        this.itemGroup.remove(it.mesh);
        this.items.splice(i, 1);
        this._spawnItem(res, it.x, 0.3, -10.5, 0, 2.2, 2.0, it.valueMult || 1, washDepth);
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
      const proj = p.pos.clone().project(this.camera);
      if (proj.z > 1) {
        p.el.style.opacity = '0';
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
      const gz = mType.startsWith('intake_') ? -10 : Math.round(pt.z / CELL) * CELL;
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
    } else {
      this.ghostGroup.visible = false;
    }

    // Contextual crosshair prompt
    let prompt = '';
    if (!this.modalOpen) {
      if (Math.hypot(this.player.x - 18.5, this.player.z + 3.5) < 5.5) {
        prompt = '[E] Open Hydro Depot Shop';
      } else if (Math.hypot(this.player.x - 17.5, this.player.z - 2.5) < 5.0) {
        prompt = '[E] Sell Carried & Vault Ores';
      } else if (this.player.z < -8.0 && this.panDirt.length > 0) {
        prompt = `[E / Click] Wash Pan (${this.panDirt.length} Dirt)`;
      } else if (hit?.object?.userData?.machineKey) {
        const m = this.machines.get(hit.object.userData.machineKey);
        if (m) {
          const psiStr = this._isWaterNode(m.type) ? ` • ${m.pressure} PSI` : '';
          const hpStr = m.type.startsWith('drill_') ? ` • ${Math.round(m.durability)}% HP` : '';
          prompt = `${this._machineName(m.type)}${psiStr}${hpStr}  [X Pick Up]`;
        }
      } else if (hit?.object?.userData?.isVein) {
        prompt = 'Ore Vein — Use Pickaxe [3] to Crack!';
      } else if (hit?.object?.userData?.isTerrain && slot?.id === 'shovel') {
        const c = this.cells.get(hit.object.userData.key);
        if (c) {
          const tierName = c.depth >= 5 ? 'Core Mythril' : c.depth >= 3 ? 'Deep Slate' : c.depth >= 1 ? 'Rocky Clay' : 'Topsoil';
          prompt = `Dig ${tierName} (Depth ${c.depth}/${this.getMaxDigDepth()})`;
        }
      }
    }
    this.ui.setPrompt(prompt);
  }
}
