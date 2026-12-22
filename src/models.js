import * as THREE from 'three';
import { RESOURCES } from './data/catalog.js';

// Module-level caches to avoid reallocating identical geometries/materials on every spawn
const _resourceGeoCache = new Map();
const _resourceMatCache = new Map();
const _detailGeoCache = new Map();
let _treeMats = null;

function getTreeMats() {
  if (!_treeMats) {
    _treeMats = {
      trunk: new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
      foliage: [0x245e31, 0x2f7539, 0x3b8c44, 0x4ca14e].map(
        (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82 })
      ),
    };
  }
  return _treeMats;
}

function cachedGeo(key, factory) {
  let geo = _detailGeoCache.get(key);
  if (!geo) {
    geo = factory();
    _detailGeoCache.set(key, geo);
  }
  return geo;
}

// Create a sleek rounded rectangle THREE.Shape centered at (0,0)
function roundedRectShape(w, h, r) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  const s = new THREE.Shape();
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

// Low-poly chamfered/beveled industrial block (centered around origin, replaces harsh raw BoxGeometry)
function beveledBoxGeo(w, h, d, r = 0.08, bevel = 0.04) {
  const key = `bbox:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${r.toFixed(3)}:${bevel.toFixed(3)}`;
  return cachedGeo(key, () => {
    const innerD = Math.max(0.01, d - bevel * 2);
    const shape = roundedRectShape(Math.max(0.02, w - bevel * 2), Math.max(0.02, h - bevel * 2), r);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: innerD,
      curveSegments: 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
    });
    geo.translate(0, 0, -innerD * 0.5);
    geo.computeVertexNormals();
    return geo;
  });
}

// Reusable shared materials for crisp industrial Hydroneer feel
export function createSharedMaterials(tex) {
  return {
    iron: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.72, roughness: 0.34 }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x262e39, metalness: 0.78, roughness: 0.36 }),
    darkIronDouble: new THREE.MeshStandardMaterial({
      color: 0x262e39, metalness: 0.78, roughness: 0.36, side: THREE.DoubleSide,
    }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa9bc, metalness: 0.86, roughness: 0.22 }),
    steelDouble: new THREE.MeshStandardMaterial({
      color: 0x9aa9bc, metalness: 0.84, roughness: 0.26, side: THREE.DoubleSide,
    }),
    brass: new THREE.MeshStandardMaterial({ color: 0xdca028, metalness: 0.88, roughness: 0.22 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xc9703d, metalness: 0.84, roughness: 0.26 }),
    cloutium: new THREE.MeshStandardMaterial({
      color: 0x38d6f5, metalness: 0.82, roughness: 0.16,
      emissive: 0x0284c7, emissiveIntensity: 0.55,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xffcf3d, metalness: 0.94, roughness: 0.16,
      emissive: 0x8a5800, emissiveIntensity: 0.16,
    }),
    wood: new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.82 }),
    woodDouble: new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.82, side: THREE.DoubleSide }),
    cloutiumDouble: new THREE.MeshStandardMaterial({
      color: 0x38d6f5, metalness: 0.82, roughness: 0.16,
      emissive: 0x0284c7, emissiveIntensity: 0.55, side: THREE.DoubleSide,
    }),
    steelBucketDouble: new THREE.MeshStandardMaterial({
      color: 0x9aa9bc, metalness: 0.85, roughness: 0.24, side: THREE.DoubleSide,
    }),
    brassDouble: new THREE.MeshStandardMaterial({
      color: 0xdca028, metalness: 0.86, roughness: 0.24, side: THREE.DoubleSide,
    }),
    lava: new THREE.MeshStandardMaterial({
      color: 0xff6a00, emissive: 0xff4500, emissiveIntensity: 1.5, roughness: 0.3,
    }),
    arcane: new THREE.MeshStandardMaterial({
      color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2,
    }),
    washerWater: new THREE.MeshStandardMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.8, roughness: 0.12, metalness: 0.12,
    }),
    bucketWater: new THREE.MeshStandardMaterial({
      color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.12,
    }),
    polisherGem: new THREE.MeshStandardMaterial({
      color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 1.0, roughness: 0.08,
    }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xfff3b0, emissive: 0xffc857, emissiveIntensity: 2.0, roughness: 0.2,
    }),
    skin: new THREE.MeshStandardMaterial({ color: 0xe5b892, roughness: 0.78 }),
    redPaint: new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.42, metalness: 0.24 }),
    greenPaint: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.42, metalness: 0.24 }),
    amberPaint: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.32 }),
    belt: new THREE.MeshStandardMaterial({ map: tex.belt, roughness: 0.76 }),
    turboBelt: new THREE.MeshStandardMaterial({ map: tex.turboBelt, roughness: 0.52, metalness: 0.22 }),
    pipeDry: new THREE.MeshStandardMaterial({ color: 0x525b66, metalness: 0.35, roughness: 0.25 }),
    pipeWet: new THREE.MeshStandardMaterial({
      color: 0x38d6f5, metalness: 0.32, roughness: 0.16,
      emissive: 0x0ea5e9, emissiveIntensity: 0.85,
    }),
    titanium: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0, metalness: 0.94, roughness: 0.14,
      emissive: 0x334155, emissiveIntensity: 0.25,
    }),
    aether: new THREE.MeshStandardMaterial({
      color: 0xe879f9, metalness: 0.78, roughness: 0.14,
      emissive: 0xa21caf, emissiveIntensity: 0.75,
    }),
    aetherDouble: new THREE.MeshStandardMaterial({
      color: 0xe879f9, metalness: 0.78, roughness: 0.14,
      emissive: 0xa21caf, emissiveIntensity: 0.75, side: THREE.DoubleSide,
    }),
    cosmic: new THREE.MeshStandardMaterial({
      color: 0xfde047, metalness: 0.95, roughness: 0.08,
      emissive: 0x0ea5e9, emissiveIntensity: 0.85,
    }),
    plasma: new THREE.MeshStandardMaterial({
      color: 0xf97316, metalness: 0.55, roughness: 0.15,
      emissive: 0xea580c, emissiveIntensity: 1.25,
    }),
    voidMat: new THREE.MeshStandardMaterial({
      color: 0x4c1d95, metalness: 0.85, roughness: 0.12,
      emissive: 0x9333ea, emissiveIntensity: 1.1,
    }),
  };
}

function noShadow(mesh) {
  mesh.userData.noShadow = true;
  return mesh;
}

function addShadow(group) {
  group.traverse((obj) => {
    if (obj.isMesh && !obj.userData?.noShadow) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return group;
}

// Sleek chamfered gold chevron arrow pointing toward +Z (zero clipping on belts/ramps)
function makeChevronArrow(mat, scale = 1) {
  const geo = cachedGeo('chevron', () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.12);
    s.lineTo(0.16, -0.06);
    s.lineTo(0.11, -0.1);
    s.lineTo(0, 0.025);
    s.lineTo(-0.11, -0.1);
    s.lineTo(-0.16, -0.06);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });
  const arrow = noShadow(new THREE.Mesh(geo, mat));
  arrow.scale.setScalar(scale);
  return arrow;
}

// Reusable miniature brass pressure gauge with dial face and crimson needle
function makePressureGauge(mats, radius = 0.14) {
  const g = new THREE.Group();
  const bezel = noShadow(new THREE.Mesh(
    cachedGeo(`gauge_bz:${radius.toFixed(3)}`, () => new THREE.TorusGeometry(radius, radius * 0.18, 6, 14)),
    mats.brass
  ));
  const back = noShadow(new THREE.Mesh(
    cachedGeo(`gauge_bk:${radius.toFixed(3)}`, () => {
      const geo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, radius * 0.34, 12);
      geo.rotateX(Math.PI / 2);
      return geo;
    }),
    mats.darkIron
  ));
  back.position.z = -radius * 0.15;
  const face = noShadow(new THREE.Mesh(
    cachedGeo(`gauge_fc:${radius.toFixed(3)}`, () => {
      const geo = new THREE.CircleGeometry(radius * 0.86, 12);
      return geo;
    }),
    mats.titanium
  ));
  face.position.z = radius * 0.04;
  const needle = noShadow(new THREE.Mesh(
    cachedGeo(`gauge_nd:${radius.toFixed(3)}`, () => new THREE.BoxGeometry(radius * 0.11, radius * 0.72, radius * 0.06)),
    mats.redPaint
  ));
  needle.position.set(radius * 0.14, radius * 0.16, radius * 0.07);
  needle.rotation.z = -0.68;
  g.add(back, face, bezel, needle);
  return g;
}

// Reusable vertical glowing sight-glass fluid tube with flanged brass caps
function makeSightGlass(mats, radius, height, glowMat) {
  const g = new THREE.Group();
  const core = noShadow(new THREE.Mesh(
    cachedGeo(`sg_core:${radius.toFixed(3)}:${height.toFixed(3)}`, () => new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, height, 8)),
    glowMat
  ));
  const capGeo = cachedGeo(`sg_cap:${radius.toFixed(3)}`, () => new THREE.CylinderGeometry(radius * 1.15, radius * 1.15, radius * 0.75, 10));
  const capTop = noShadow(new THREE.Mesh(capGeo, mats.brass));
  capTop.position.y = height * 0.5;
  const capBot = noShadow(new THREE.Mesh(capGeo, mats.brass));
  capBot.position.y = -height * 0.5;
  const midRing = noShadow(new THREE.Mesh(
    cachedGeo(`sg_ring:${radius.toFixed(3)}`, () => {
      const geo = new THREE.TorusGeometry(radius * 0.86, radius * 0.14, 5, 10);
      geo.rotateX(Math.PI / 2);
      return geo;
    }),
    mats.darkIron
  ));
  g.add(core, capTop, capBot, midRing);
  return g;
}

// Create a physical 3D resource item (dirt clump, raw ore nugget, beveled ingot bar, faceted gem)
export function createResourceMesh(resId, scale = 1) {
  const def = RESOURCES[resId] || RESOURCES.dirt;
  const key = def.id || resId;

  let mat = _resourceMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: def.color,
      metalness: def.metal,
      roughness: def.rough,
      emissive: def.emissive || 0x000000,
      emissiveIntensity: def.emissive ? 0.55 : 0,
    });
    _resourceMatCache.set(key, mat);
  }

  let geo = _resourceGeoCache.get(def.kind);
  if (!geo) {
    if (def.kind === 'bar') {
      // Sculpted trapezoidal beveled ingot bar
      const s = new THREE.Shape();
      s.moveTo(-0.2, -0.075);
      s.lineTo(0.2, -0.075);
      s.lineTo(0.14, 0.075);
      s.lineTo(-0.14, 0.075);
      s.closePath();
      geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.18,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 2,
      });
      geo.translate(0, 0, -0.09);
      geo.computeVertexNormals();
    } else if (def.kind === 'gem' || def.kind === 'cutgem') {
      geo = new THREE.OctahedronGeometry(def.kind === 'cutgem' ? 0.22 : 0.18, def.kind === 'cutgem' ? 0 : 1);
    } else if (def.kind === 'dirt') {
      geo = new THREE.DodecahedronGeometry(0.22, 0);
    } else {
      geo = new THREE.DodecahedronGeometry(0.18, 0);
    }
    _resourceGeoCache.set(def.kind, geo);
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Build a sleek sculpted 3D machine/pipe mesh. Returns { group, anim: {}, waterCore: Mesh|null }
export function createMachineMesh(type, mats, tex, copperLevel = 0) {
  const g = new THREE.Group();
  const anim = {};
  let waterCore = null;
  const pipeShellMat = copperLevel > 0 ? mats.copper : mats.iron;

  const makeWaterRing = (radius, tube, y, x = 0, z = 0, rotX = 0) => {
    const glow = noShadow(new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 5, 12),
      mats.pipeDry.clone()
    ));
    glow.position.set(x, y, z);
    glow.rotation.x = rotX;
    g.add(glow);
    return glow;
  };

  switch (type) {
    case 'intake_iron':
    case 'intake_brass':
    case 'intake_cloutium':
    case 'intake_cryo': {
      const bodyMat =
        type === 'intake_cryo' ? mats.titanium :
        type === 'intake_cloutium' ? mats.cloutium :
        type === 'intake_brass' ? mats.brass : mats.iron;
      const glowMat =
        type === 'intake_cryo' ? mats.arcane :
        type === 'intake_cloutium' ? mats.aether : mats.arcane;

      // Stepped octagonal armored plinth base
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.22, 8), mats.darkIron);
      foot.position.y = 0.11;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.44, 10), mats.darkIron);
      base.position.y = 0.44;
      const waistCollar = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.055, 6, 16), mats.brass);
      waistCollar.rotation.x = Math.PI / 2;
      waistCollar.position.y = 0.66;
      g.add(foot, base, waistCollar);

      // Cylindrical domed pump housing with ribbed brass bands
      const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, 0.74, 12), bodyMat);
      housing.position.y = 1.03;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), bodyMat);
      dome.scale.y = 0.52;
      dome.position.y = 1.38;
      const topBand = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.048, 6, 16), mats.brass);
      topBand.rotation.x = Math.PI / 2;
      topBand.position.y = 1.36;
      g.add(housing, dome, topBand);

      // Twin side sight-glass tube & front brass pressure dial
      const sg = makeSightGlass(mats, 0.068, 0.46, glowMat);
      sg.position.set(0.52, 1.04, 0.14);
      const gauge = makePressureGauge(mats, 0.13);
      gauge.position.set(0, 1.12, 0.52);
      g.add(sg, gauge);

      // Curved suction intake elbow dipping into the river
      const suction = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 1.05, 10), mats.steel);
      suction.position.set(0, -0.05, -0.45);
      suction.rotation.x = 0.35;
      const strainer = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.045, 6, 12), mats.brass);
      strainer.rotation.x = Math.PI / 2 + 0.35;
      strainer.position.set(0, -0.42, -0.6);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mats.darkIron);
      elbow.position.set(0, 0.42, -0.28);
      g.add(suction, strainer, elbow);

      // Flanged output nozzle facing +Z
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.78, 12), pipeShellMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 0.55, 0.62);
      const flange = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.042, 6, 14), mats.brass);
      flange.position.set(0, 0.55, 0.94);
      g.add(nozzle, flange);

      // Shaft collar mounting sculpted turbine rotor cleanly atop the dome
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.18, 10), mats.darkIron);
      collar.position.set(0, 1.62, 0);
      g.add(collar);

      const wheelSpin = new THREE.Group();
      wheelSpin.position.set(0, 1.74, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.046, 6, 16), mats.gold);
      rim.rotation.x = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.brass);
      hub.scale.y = 0.75;
      wheelSpin.add(rim, hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 0.3, 6), mats.steel);
        const ang = (i * Math.PI) / 2;
        blade.position.set(Math.cos(ang) * 0.19, 0, Math.sin(ang) * 0.19);
        blade.rotation.z = Math.PI / 2;
        blade.rotation.y = -ang;
        blade.rotation.x = 0.42;
        wheelSpin.add(blade);
      }
      g.add(wheelSpin);
      anim.spin = wheelSpin;

      waterCore = makeWaterRing(0.25, 0.05, 0.55, 0, 0.66, 0);
      break;
    }

    case 'pipe_straight': {
      // Keep CylinderGeometry on pipeShellMat so engine._rebuildPipeMaterials recolors iron <-> copper cleanly
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.98, 10), pipeShellMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.y = 0.45;
      g.add(tube);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.048, 5, 10), mats.darkIron);
      ringA.position.set(0, 0.45, -0.86);
      const ringB = ringA.clone();
      ringB.position.z = 0.86;
      const brassA = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.028, 4, 10), mats.brass);
      brassA.position.set(0, 0.45, -0.74);
      const brassB = brassA.clone();
      brassB.position.z = 0.74;
      g.add(ringA, ringB, brassA, brassB);
      waterCore = makeWaterRing(0.255, 0.046, 0.45, 0, 0, 0);
      break;
    }

    case 'pipe_corner': {
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.0, 10), pipeShellMat);
      leg1.rotation.x = Math.PI / 2;
      leg1.position.set(0, 0.45, -0.5);
      const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.0, 10), pipeShellMat);
      leg2.rotation.z = Math.PI / 2;
      leg2.position.set(0.5, 0.45, 0);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mats.darkIron);
      elbow.position.set(0, 0.45, 0);
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 4, 10), mats.brass);
      crown.rotation.x = Math.PI / 2;
      crown.position.set(0, 0.62, 0);
      const flange1 = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.046, 5, 10), mats.darkIron);
      flange1.position.set(0, 0.45, -0.86);
      const flange2 = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.046, 5, 10), mats.darkIron);
      flange2.rotation.y = Math.PI / 2;
      flange2.position.set(0.86, 0.45, 0);
      g.add(leg1, leg2, elbow, crown, flange1, flange2);
      waterCore = makeWaterRing(0.295, 0.046, 0.45, 0, 0, Math.PI / 2);
      break;
    }

    case 'pipe_t': {
      const main = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.98, 10), pipeShellMat);
      main.rotation.z = Math.PI / 2;
      main.position.y = 0.45;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 1.0, 10), pipeShellMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(0, 0.45, 0.5);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8), mats.darkIron);
      hub.position.set(0, 0.45, 0);
      const hubCap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 4, 10), mats.brass);
      hubCap.rotation.x = Math.PI / 2;
      hubCap.position.set(0, 0.64, 0);
      const fL = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.046, 5, 10), mats.darkIron);
      fL.rotation.y = Math.PI / 2;
      fL.position.set(-0.86, 0.45, 0);
      const fR = fL.clone();
      fR.position.x = 0.86;
      const fF = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.046, 5, 10), mats.darkIron);
      fF.position.set(0, 0.45, 0.86);
      g.add(main, stem, hub, hubCap, fL, fR, fF);
      waterCore = makeWaterRing(0.31, 0.046, 0.45, 0, 0, Math.PI / 2);
      break;
    }

    case 'pipe_booster':
    case 'pipe_booster_t2': {
      const isT2 = type === 'pipe_booster_t2';
      const trimMat = isT2 ? mats.gold : mats.brass;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.98, 12), isT2 ? mats.cloutium : mats.brass);
      tube.rotation.x = Math.PI / 2;
      tube.position.y = 0.45;
      const fA = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.048, 7, 14), mats.darkIron);
      fA.position.set(0, 0.45, -0.86);
      const fB = fA.clone();
      fB.position.z = 0.86;

      // Pressurized vertical capsule vessel with brass girth straps & cooling fins
      const tankR = isT2 ? 0.37 : 0.32;
      const tank = new THREE.Mesh(
        new THREE.CapsuleGeometry(tankR, isT2 ? 0.56 : 0.44, 6, 12),
        isT2 ? mats.arcane : mats.redPaint
      );
      tank.position.y = 0.96;
      for (const ry of [0.78, 1.14]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(tankR + 0.02, 0.032, 6, 14), trimMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.y = ry;
        g.add(strap);
      }
      // Side stabilizing fins + top dome relief valve
      for (const sx of [-1, 1]) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 4), mats.darkIron);
        fin.scale.set(0.32, 1, 1.35);
        fin.position.set(sx * (tankR + 0.08), 0.9, 0);
        fin.rotation.z = sx * -0.18;
        g.add(fin);
      }
      const valve = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.024, 6, 12), trimMat);
      valve.rotation.x = Math.PI / 2;
      valve.position.y = isT2 ? 1.66 : 1.54;
      const valveStem = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.055, 0.14, 8), mats.darkIron);
      valveStem.position.y = isT2 ? 1.59 : 1.47;

      const gauge = makePressureGauge(mats, 0.14);
      gauge.position.set(0, 0.98, tankR + 0.05);

      g.add(tube, fA, fB, tank, valve, valveStem, gauge);
      waterCore = makeWaterRing(tankR + 0.05, 0.048, 0.95, 0, 0, Math.PI / 2);
      anim.pulse = tank;
      break;
    }

    case 'sprinkler':
    case 'sprinkler_mega': {
      const isMega = type === 'sprinkler_mega';
      const s = isMega ? 1.32 : 1.0;
      const trimMat = isMega ? mats.gold : mats.brass;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * s, 0.48 * s, 0.18, 10), mats.darkIron);
      base.position.y = 0.09;
      const baseCollar = new THREE.Mesh(new THREE.TorusGeometry(0.34 * s, 0.038, 6, 14), trimMat);
      baseCollar.rotation.x = Math.PI / 2;
      baseCollar.position.y = 0.18;
      // Waisted sculpted column
      const standBot = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.27 * s, 0.45 * s, 10), isMega ? mats.cloutium : mats.iron);
      standBot.position.y = 0.4 * s;
      const standTop = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * s, 0.14 * s, 0.42 * s, 10), isMega ? mats.titanium : mats.steel);
      standTop.position.y = 0.8 * s;
      g.add(base, baseCollar, standBot, standTop);

      const head = new THREE.Group();
      head.position.y = 1.06 * s;
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 10, 8), trimMat);
      hub.scale.y = 0.8;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.22 * s, 8), isMega ? mats.aether : mats.brass);
      finial.position.y = 0.2 * s;
      head.add(hub, finial);

      const armCount = isMega ? 4 : 2;
      for (let i = 0; i < armCount; i++) {
        const armGrp = new THREE.Group();
        armGrp.rotation.y = (i * Math.PI * 2) / armCount;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * s, 0.056 * s, 0.62 * s, 8), isMega ? mats.titanium : mats.brass);
        tube.rotation.z = -Math.PI / 2;
        tube.position.x = 0.31 * s;
        const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.095 * s, 0.2 * s, 8), isMega ? mats.aether : mats.cloutium);
        nozzle.position.set(0.64 * s, 0.02 * s, 0);
        nozzle.rotation.z = -Math.PI / 2 + 0.18;
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.062 * s, 0.018 * s, 5, 10), mats.darkIron);
        collar.rotation.y = Math.PI / 2;
        collar.position.x = 0.56 * s;
        armGrp.add(tube, nozzle, collar);
        head.add(armGrp);
      }
      g.add(head);
      anim.spin = head;
      waterCore = makeWaterRing(0.24 * s, 0.048, 0.58 * s, 0, 0, Math.PI / 2);
      break;
    }

    case 'drill_t1':
    case 'drill_t2':
    case 'drill_t3':
    case 'drill_t4':
    case 'drill_t5':
    case 'drill_t6': {
      const isT6 = type === 'drill_t6';
      const isT5 = type === 'drill_t5';
      const isT4 = type === 'drill_t4';
      const isT3 = type === 'drill_t3';
      const isT2 = type === 'drill_t2';
      const bodyMat = isT6 ? mats.cosmic : isT5 ? mats.aether : isT4 ? mats.gold : isT3 ? mats.cloutium : isT2 ? mats.brass : mats.iron;
      const accent = isT6 ? mats.aether : isT5 ? mats.cloutium : isT4 ? mats.arcane : isT3 ? mats.arcane : isT2 ? mats.amberPaint : mats.redPaint;
      const trimMat = isT6 || isT5 ? mats.gold : mats.brass;
      const s = isT6 ? 1.38 : isT5 ? 1.28 : isT4 ? 1.2 : isT3 ? 1.08 : isT2 ? 1.04 : 1.0;
      const bodyH = isT6 ? 1.42 : isT5 ? 1.28 : isT4 ? 1.16 : isT3 ? 1.06 : 0.98;
      const frameH = 0.44;

      // Sleek curved capsule skid runners with beveled upturned tips
      const skidGeo = cachedGeo(`drill_skid:${s.toFixed(2)}`, () => {
        const geo = new THREE.CapsuleGeometry(0.11 * s, 1.18 * s, 2, 8);
        geo.rotateX(Math.PI / 2);
        return geo;
      });
      const skidL = new THREE.Mesh(skidGeo, mats.darkIron);
      skidL.position.set(-0.48 * s, 0.11 * s, 0);
      const skidR = skidL.clone();
      skidR.position.x = 0.48 * s;
      g.add(skidL, skidR);

      // Splayed tubular steel A-frame legs exposing the spinning conical auger
      const legGeo = cachedGeo(`drill_leg:${s.toFixed(2)}`, () => new THREE.CylinderGeometry(0.072 * s, 0.095 * s, frameH + 0.08, 8));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, mats.darkIron);
          leg.position.set(sx * 0.44 * s, frameH * 0.52, sz * 0.42 * s);
          leg.rotation.z = sx * 0.16;
          leg.rotation.x = sz * -0.16;
          g.add(leg);
        }
      }

      // Octagonal/cylindrical armored boiler housing + domed shoulder crown
      const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.56 * s, 0.6 * s, 0.14, 10), mats.darkIron);
      baseRing.position.y = frameH + 0.07;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.56 * s, bodyH, 10), bodyMat);
      body.position.y = frameH + bodyH * 0.5 + 0.05;
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), bodyMat);
      shoulder.scale.y = 0.42;
      shoulder.position.y = frameH + bodyH + 0.02;
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.53 * s, 0.068 * s, 6, 16), accent);
      stripe.rotation.x = Math.PI / 2;
      stripe.position.y = frameH + bodyH * 0.55;
      const lowerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.56 * s, 0.042, 6, 16), trimMat);
      lowerTrim.rotation.x = Math.PI / 2;
      lowerTrim.position.y = frameH + 0.14;
      g.add(baseRing, body, shoulder, stripe, lowerTrim);

      // Front brass pressure gauge + side glowing sight-glass core tube
      const gauge = makePressureGauge(mats, 0.145 * s);
      gauge.position.set(0, frameH + bodyH * 0.72, 0.52 * s);
      const sgL = makeSightGlass(mats, 0.068 * s, bodyH * 0.56, accent);
      sgL.position.set(0.49 * s, frameH + bodyH * 0.52, 0.28 * s);
      g.add(gauge, sgL);

      // Flared rounded discharge chute facing +Z with brass lip collar
      const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.3 * s, 0.62 * s, 8), mats.steel);
      chute.rotation.x = Math.PI / 2 + 0.16;
      chute.scale.set(1.15, 1, 0.72);
      chute.position.set(0, 0.46, 0.68 * s);
      const chuteLip = new THREE.Mesh(new THREE.TorusGeometry(0.24 * s, 0.04, 6, 12), trimMat);
      chuteLip.scale.set(1.15, 0.72, 1);
      chuteLip.position.set(0, 0.41, 0.96 * s);
      g.add(chute, chuteLip);

      // Fluted conical spinning auger with helical collar rings
      const augerGrp = new THREE.Group();
      augerGrp.position.set(0, 0.28, -0.02);
      const augerCone = new THREE.Mesh(new THREE.ConeGeometry(0.27 * s, 0.58, 8), mats.steel);
      augerCone.rotation.x = Math.PI;
      const augerFlange1 = new THREE.Mesh(new THREE.TorusGeometry(0.2 * s, 0.036, 5, 10), trimMat);
      augerFlange1.rotation.x = Math.PI / 2 + 0.24;
      augerFlange1.position.y = 0.08;
      const augerFlange2 = new THREE.Mesh(new THREE.TorusGeometry(0.12 * s, 0.03, 5, 10), mats.darkIron);
      augerFlange2.rotation.x = Math.PI / 2 - 0.24;
      augerFlange2.position.y = -0.1;
      augerGrp.add(augerCone, augerFlange1, augerFlange2);
      g.add(augerGrp);
      anim.spin = augerGrp;

      // Top reciprocating hydraulic piston (tuned to engine.js bobbing center y = 1.65 ± 0.22)
      const piston = new THREE.Group();
      piston.position.set(0, 1.65, 0);
      const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.25 * s, 0.74, 10), mats.steel);
      const pRing = new THREE.Mesh(new THREE.TorusGeometry(0.23 * s, 0.036, 6, 12), mats.darkIron);
      pRing.rotation.x = Math.PI / 2;
      pRing.position.y = 0.14;
      const pCap = new THREE.Mesh(new THREE.SphereGeometry(0.25 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), accent);
      pCap.position.y = 0.34;
      piston.add(pShaft, pRing, pCap);
      g.add(piston);
      anim.bob = piston;

      // Tier-differentiating industrial silhouettes: angled exhaust stacks w/ rain caps & capsule pods
      if (isT2 || isT3 || isT4 || isT5 || isT6) {
        for (const sx of [-1, 1]) {
          const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * s, 0.098 * s, 0.58 * s, 8), mats.darkIron);
          stack.position.set(sx * 0.42 * s, frameH + bodyH + 0.18, -0.34 * s);
          stack.rotation.z = sx * -0.18;
          stack.rotation.x = -0.15;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.115 * s, 0.1, 8), trimMat);
          cap.position.set(sx * 0.47 * s, frameH + bodyH + 0.49, -0.38 * s);
          g.add(stack, cap);
        }
      }
      if (isT3 || isT4 || isT5 || isT6) {
        const podMat = isT6 ? mats.aether : isT5 ? mats.titanium : isT4 ? mats.cloutium : mats.darkIron;
        for (const sx of [-1, 1]) {
          const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.155 * s, 0.42 * s, 2, 8), podMat);
          pod.position.set(sx * 0.62 * s, frameH + bodyH * 0.48, -0.02);
          const podBand = new THREE.Mesh(new THREE.TorusGeometry(0.165 * s, 0.028, 4, 10), trimMat);
          podBand.rotation.x = Math.PI / 2;
          podBand.position.set(sx * 0.62 * s, frameH + bodyH * 0.48, -0.02);
          const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 0.46 * s, 4), mats.darkIron);
          fin.scale.set(0.26, 1, 1.45);
          fin.position.set(sx * 0.78 * s, frameH + bodyH * 0.42, -0.08);
          fin.rotation.z = sx * -0.25;
          g.add(pod, podBand, fin);
        }
      }
      if (isT6) {
        const halo = noShadow(new THREE.Mesh(
          new THREE.TorusGeometry(0.68 * s, 0.045, 6, 20),
          mats.aether
        ));
        halo.rotation.x = Math.PI / 2;
        halo.position.y = frameH + bodyH + 0.55;
        const beam = noShadow(new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.2, 6.2, 10),
          new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.4 })
        ));
        beam.position.set(0, 4.9, 0);
        g.add(halo, beam);
      }

      waterCore = makeWaterRing(0.34 * s, 0.052, frameH + bodyH + 0.16, 0, 0, Math.PI / 2);
      break;
    }

    case 'conveyor':
    case 'conveyor_turbo':
    case 'conveyor_hyper': {
      const isHyper = type === 'conveyor_hyper';
      const isTurbo = type === 'conveyor_turbo';
      const sideMat = isHyper ? mats.cloutium : isTurbo ? mats.amberPaint : mats.iron;
      const beltMat = isHyper ? mats.aether : isTurbo ? mats.turboBelt : mats.belt;

      // Chamfered sleek deck bed
      const base = new THREE.Mesh(beveledBoxGeo(1.18, 0.22, 1.96, 0.08, 0.03), sideMat);
      base.position.y = 0.24;
      g.add(base);

      // Rotate belt mesh 180° around Y so +V (chevron tips & scroll direction) matches +Z item travel
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.92), beltMat);
      top.position.y = 0.36;
      top.rotation.y = Math.PI;
      g.add(top);

      // Cylindrical end rollers framing the belt smoothly
      const rollerGeo = cachedGeo('conv_roller', () => {
        const geo = new THREE.CylinderGeometry(0.1, 0.1, 1.04, 10);
        geo.rotateZ(Math.PI / 2);
        return geo;
      });
      for (const rz of [-0.94, 0.94]) {
        const roller = new THREE.Mesh(rollerGeo, mats.steel);
        roller.position.set(0, 0.3, rz);
        g.add(roller);
      }

      // Rounded side guide rails (capsules!)
      const railGeo = cachedGeo('conv_rail', () => {
        const geo = new THREE.CapsuleGeometry(0.068, 1.84, 2, 6);
        geo.rotateX(Math.PI / 2);
        return geo;
      });
      for (const sx of [-0.54, 0.54]) {
        const rail = new THREE.Mesh(railGeo, sideMat);
        rail.position.set(sx, 0.4, 0);
        g.add(rail);
      }

      // Tapered cylindrical legs with circular foot pads
      const legGeo = cachedGeo('conv_leg', () => new THREE.CylinderGeometry(0.055, 0.075, 0.18, 8));
      for (const sx of [-0.46, 0.46]) {
        for (const sz of [-0.76, 0.76]) {
          const leg = new THREE.Mesh(legGeo, mats.darkIron);
          leg.position.set(sx, 0.09, sz);
          g.add(leg);
        }
      }

      const arrow = makeChevronArrow(mats.gold, 1.05);
      arrow.position.set(0, 0.412, 0.7);
      g.add(arrow);
      break;
    }

    case 'conveyor_ramp': {
      const rampGroup = new THREE.Group();
      rampGroup.position.set(0, 0.62, 0);
      rampGroup.rotation.x = -0.46; // rises toward +Z
      const base = new THREE.Mesh(beveledBoxGeo(1.18, 0.22, 2.22, 0.08, 0.03), mats.brass);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 2.18), mats.belt);
      top.position.y = 0.13;
      top.rotation.y = Math.PI;
      rampGroup.add(base, top);

      const rollerGeo = cachedGeo('conv_roller', () => {
        const geo = new THREE.CylinderGeometry(0.1, 0.1, 1.04, 10);
        geo.rotateZ(Math.PI / 2);
        return geo;
      });
      for (const rz of [-1.06, 1.06]) {
        const roller = new THREE.Mesh(rollerGeo, mats.steel);
        roller.position.set(0, 0.06, rz);
        rampGroup.add(roller);
      }
      const railGeo = cachedGeo('ramp_rail', () => {
        const geo = new THREE.CapsuleGeometry(0.068, 2.1, 2, 6);
        geo.rotateX(Math.PI / 2);
        return geo;
      });
      for (const sx of [-0.54, 0.54]) {
        const rail = new THREE.Mesh(railGeo, mats.brass);
        rail.position.set(sx, 0.16, 0);
        rampGroup.add(rail);
      }
      const arrow = makeChevronArrow(mats.gold, 1.05);
      arrow.position.set(0, 0.182, 0.7);
      rampGroup.add(arrow);
      g.add(rampGroup);

      // Cylindrical steel support columns with flanged base feet meeting underside cleanly
      for (const sx of [-0.38, 0.38]) {
        const colH = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.88, 8), mats.darkIron);
        colH.position.set(sx, 0.44, 0.72);
        const footH = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.06, 8), mats.brass);
        footH.position.set(sx, 0.03, 0.72);
        const colL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 8), mats.darkIron);
        colL.position.set(sx, 0.08, -0.80);
        g.add(colH, footH, colL);
      }
      break;
    }

    case 'auto_washer': {
      // Octagonal plinth base + curved lathed flared basin
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 0.28, 10), mats.darkIron);
      base.position.y = 0.14;
      g.add(base);
      const basinGeo = cachedGeo('washer_basin', () => {
        const pts = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.56, 0.0),
          new THREE.Vector2(0.64, 0.18),
          new THREE.Vector2(0.74, 0.44),
          new THREE.Vector2(0.78, 0.72),
          new THREE.Vector2(0.7, 0.74),
          new THREE.Vector2(0.64, 0.56),
          new THREE.Vector2(0.0, 0.56),
        ];
        return new THREE.LatheGeometry(pts, 16);
      });
      const basin = new THREE.Mesh(basinGeo, mats.brass);
      basin.position.y = 0.28;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.062, 7, 18), mats.darkIron);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.02;
      const waterTop = noShadow(new THREE.Mesh(
        new THREE.CylinderGeometry(0.66, 0.66, 0.05, 16),
        mats.washerWater
      ));
      waterTop.position.y = 0.99;
      g.add(basin, rim, waterTop);

      // Side pressure dial & glowing sight-glass level tube
      const gauge = makePressureGauge(mats, 0.13);
      gauge.position.set(0.64, 0.64, 0.44);
      gauge.rotation.y = 0.95;
      const sg = makeSightGlass(mats, 0.065, 0.44, mats.arcane);
      sg.position.set(-0.68, 0.64, 0.34);
      g.add(gauge, sg);

      // Curved hydrofoil impeller blades clear above water surface
      const spinner = new THREE.Group();
      spinner.position.y = 1.08;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.brass);
      cap.scale.y = 0.7;
      spinner.add(cap);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.y = (i * Math.PI) / 2;
        const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.06, 0.5, 6), mats.steel);
        blade.rotation.z = Math.PI / 2;
        blade.rotation.x = 0.38;
        blade.position.set(0.28, 0, 0.04);
        arm.add(blade);
        spinner.add(arm);
      }
      g.add(spinner);
      anim.spin = spinner;

      // Flared rounded output chute toward +Z
      const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.48, 8), mats.steel);
      chute.rotation.x = Math.PI / 2;
      chute.scale.set(1.15, 1, 0.62);
      chute.position.set(0, 0.44, 0.76);
      g.add(chute);

      waterCore = makeWaterRing(0.75, 0.045, 0.74, 0, 0, Math.PI / 2);
      break;
    }

    case 'crucible':
    case 'auto_smelter':
    case 'plasma_refinery': {
      const isPlasma = type === 'plasma_refinery';
      const isAuto = type === 'auto_smelter' || isPlasma;
      const trimMat = isPlasma ? mats.gold : isAuto ? mats.cloutium : mats.brass;
      const glowMat = isPlasma ? mats.plasma : isAuto ? mats.arcane : mats.lava;
      const shellMat = isPlasma ? mats.titanium : isAuto ? mats.darkIron : mats.iron;
      const sc = isPlasma ? 1.12 : 1.0;

      // Sculpted bellied octagonal foundry cauldron (NO raw cube!)
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.8 * sc, 0.9 * sc, 0.22, 10), mats.darkIron);
      plinth.position.y = 0.11;
      const bellyGeo = cachedGeo(`furnace_belly:${sc.toFixed(2)}`, () => {
        const pts = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.76 * sc, 0.0),
          new THREE.Vector2(0.82 * sc, 0.36 * sc),
          new THREE.Vector2(0.76 * sc, 0.8 * sc),
          new THREE.Vector2(0.64 * sc, 1.08 * sc),
          new THREE.Vector2(0.0, 1.08 * sc),
        ];
        return new THREE.LatheGeometry(pts, 12);
      });
      const belly = new THREE.Mesh(bellyGeo, shellMat);
      belly.position.y = 0.2;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.79 * sc, 0.055, 6, 16), trimMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.72 * sc;
      g.add(plinth, belly, band);

      // Arched brass hearth portal facing +Z
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.28 * sc, 0.068, 7, 14, Math.PI), trimMat);
      arch.position.set(0, 0.36 * sc, 0.75 * sc);
      const mouthGlow = noShadow(new THREE.Mesh(
        new THREE.CylinderGeometry(0.25 * sc, 0.25 * sc, 0.1, 10),
        glowMat
      ));
      mouthGlow.rotation.x = Math.PI / 2;
      mouthGlow.position.set(0, 0.38 * sc, 0.73 * sc);
      const lip = new THREE.Mesh(beveledBoxGeo(0.66 * sc, 0.1, 0.32, 0.04, 0.02), trimMat);
      lip.position.set(0, 0.22, 0.86 * sc);
      g.add(arch, mouthGlow, lip);

      // Side sight-glass & brass pressure dial
      const sg = makeSightGlass(mats, 0.072, 0.52 * sc, glowMat);
      sg.position.set(0.74 * sc, 0.78 * sc, 0.24 * sc);
      const gauge = makePressureGauge(mats, 0.14);
      gauge.position.set(-0.62 * sc, 0.86 * sc, 0.48 * sc);
      gauge.rotation.y = -0.85;
      g.add(sg, gauge);

      // Crown cauldron rim + glowing molten pool
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54 * sc, 0.11, 8, 16), trimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.32 * sc + 0.08;
      const glowPool = noShadow(new THREE.Mesh(
        new THREE.CylinderGeometry(0.47 * sc, 0.47 * sc, 0.08, 14),
        glowMat
      ));
      glowPool.position.y = 1.29 * sc + 0.08;
      g.add(rim, glowPool);

      // Tapered industrial smokestack with heat-sink collar rings & flared rain cap
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 1.18 * sc, 10), mats.darkIron);
      chimney.position.set(-0.56 * sc, 1.66 * sc, -0.56 * sc);
      const cRing = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.032, 5, 12), trimMat);
      cRing.rotation.x = Math.PI / 2;
      cRing.position.set(-0.56 * sc, 1.85 * sc, -0.56 * sc);
      const cCap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 10), trimMat);
      cCap.position.set(-0.56 * sc, 2.34 * sc, -0.56 * sc);
      g.add(chimney, cRing, cCap);

      anim.pulse = glowPool;
      break;
    }

    case 'gem_polisher':
    case 'gem_synth': {
      const isSynth = type === 'gem_synth';
      const trimMat = isSynth ? mats.gold : mats.brass;
      const sc = isSynth ? 1.14 : 1.0;

      const dais = new THREE.Mesh(new THREE.CylinderGeometry(0.76 * sc, 0.86 * sc, 0.28, 10), mats.darkIron);
      dais.position.y = 0.14;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.56 * sc, 0.66 * sc, 0.82 * sc, 14), isSynth ? mats.titanium : mats.steel);
      body.position.y = 0.28 + 0.41 * sc;
      const shoulder = new THREE.Mesh(new THREE.TorusGeometry(0.54 * sc, 0.062, 7, 16), trimMat);
      shoulder.rotation.x = Math.PI / 2;
      shoulder.position.y = 0.28 + 0.82 * sc;
      const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * sc, 0.38 * sc, 0.14, 12), mats.darkIron);
      chuck.position.y = 0.32 + 0.84 * sc;
      g.add(dais, body, shoulder, chuck);

      // Curved twin arch gantry arms cradling the spinning prism gem
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.5 * sc, 0.048, 6, 18, Math.PI),
        isSynth ? mats.cloutium : mats.brass
      );
      arch.position.y = 0.36 + 0.88 * sc;
      const archFinial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), trimMat);
      archFinial.position.y = 0.36 + 1.38 * sc;
      g.add(arch, archFinial);

      const gem = noShadow(new THREE.Mesh(
        new THREE.OctahedronGeometry(isSynth ? 0.36 : 0.28, 0),
        isSynth ? mats.aether : mats.polisherGem
      ));
      gem.scale.y = 1.25;
      gem.position.y = 0.36 + 1.12 * sc;
      g.add(gem);
      anim.spin = gem;

      // Side sight-glass & beveled feed tray
      const sg = makeSightGlass(mats, 0.065, 0.46 * sc, isSynth ? mats.aether : mats.polisherGem);
      sg.position.set(0.62 * sc, 0.7 * sc, 0.18);
      const slot = new THREE.Mesh(beveledBoxGeo(0.56, 0.22, 0.34, 0.05, 0.025), mats.brass);
      slot.position.set(0, 0.4, 0.68 * sc);
      g.add(sg, slot);
      waterCore = makeWaterRing(0.66 * sc, 0.045, 0.72 * sc, 0, 0, Math.PI / 2);
      break;
    }

    case 'void_magnet': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.86, 0.42, 8), mats.darkIron);
      base.position.y = 0.21;
      const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.048, 6, 16), mats.cloutium);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.42;

      // Hyperboloid fluted containment pylon
      const pylonGeo = cachedGeo('void_pylon', () => {
        const pts = [
          new THREE.Vector2(0.42, 0.0),
          new THREE.Vector2(0.24, 0.7),
          new THREE.Vector2(0.18, 1.25),
          new THREE.Vector2(0.32, 1.92),
        ];
        return new THREE.LatheGeometry(pts, 10);
      });
      const pylon = new THREE.Mesh(pylonGeo, mats.voidMat);
      pylon.position.y = 0.4;

      for (let i = 0; i < 3; i++) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.25, 4), mats.brass);
        const ang = (i * Math.PI * 2) / 3;
        fin.scale.set(0.3, 1, 1.2);
        fin.position.set(Math.cos(ang) * 0.46, 0.9, Math.sin(ang) * 0.46);
        fin.rotation.y = -ang;
        g.add(fin);
      }

      const core = noShadow(new THREE.Mesh(new THREE.OctahedronGeometry(0.44, 1), mats.aether));
      core.position.y = 2.68;
      const ringGrp = new THREE.Group();
      ringGrp.position.y = 2.68;
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 7, 20), mats.cloutium);
      ringA.rotation.x = Math.PI / 3;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.038, 6, 18), mats.gold);
      ringB.rotation.y = Math.PI / 2;
      ringB.rotation.x = -Math.PI / 4;
      ringGrp.add(ringA, ringB);
      g.add(base, baseRing, pylon, core, ringGrp);
      anim.spin = ringGrp;
      anim.pulse = core;
      break;
    }

    case 'auto_contract': {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.24, 10), mats.darkIron);
      foot.position.y = 0.12;
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.56, 0.86, 10), mats.titanium);
      ped.position.y = 0.66;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 6, 14), mats.gold);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.06;

      // Beveled angled display console with glowing holo screen
      const consoleGrp = new THREE.Group();
      consoleGrp.position.set(0, 1.36, 0.12);
      consoleGrp.rotation.x = -0.26;
      const frame = new THREE.Mesh(beveledBoxGeo(1.18, 0.82, 0.14, 0.09, 0.03), mats.gold);
      const screen = noShadow(new THREE.Mesh(beveledBoxGeo(1.02, 0.66, 0.08, 0.05, 0.015), mats.arcane));
      screen.position.z = 0.05;
      consoleGrp.add(frame, screen);

      // Curved parabolic satellite dish + feed horn needle
      const dishGrp = new THREE.Group();
      dishGrp.position.set(0.44, 1.98, -0.24);
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
        mats.brass
      );
      dish.rotation.x = Math.PI * 0.62;
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.024, 0.34, 6), mats.steel);
      needle.position.set(0, 0.08, 0.18);
      needle.rotation.x = Math.PI * 0.38;
      const tip = noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), mats.arcane));
      tip.position.set(0, 0.14, 0.32);
      dishGrp.add(dish, needle, tip);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.56, 8), mats.darkIron);
      mast.position.set(0.44, 1.66, -0.24);
      g.add(foot, ped, collar, consoleGrp, mast, dishGrp);
      anim.spin = dishGrp;
      break;
    }

    case 'ore_sorter': {
      const deck = new THREE.Mesh(beveledBoxGeo(1.36, 0.22, 1.88, 0.08, 0.03), mats.iron);
      deck.position.y = 0.22;
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.9), mats.belt);
      belt.position.y = 0.34;
      belt.rotation.y = Math.PI;
      g.add(deck, belt);

      // Cylindrical belt end rollers
      const rollerGeo = cachedGeo('conv_roller', () => {
        const geo = new THREE.CylinderGeometry(0.1, 0.1, 1.04, 10);
        geo.rotateZ(Math.PI / 2);
        return geo;
      });
      for (const rz of [-0.92, 0.92]) {
        const roller = new THREE.Mesh(rollerGeo, mats.steel);
        roller.position.set(0, 0.3, rz);
        g.add(roller);
      }

      // Sleek curved tubular arch scanner gantry (no boxy doorway!)
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.12, 8, 18, Math.PI),
        mats.greenPaint
      );
      arch.position.set(0, 0.68, 0);
      for (const sx of [-0.68, 0.68]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.72, 10), mats.brass);
        pod.position.set(sx, 0.56, 0);
        const cap = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 12), mats.darkIron);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(sx, 0.88, 0);
        g.add(pod, cap);
      }
      const domeBeacon = noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mats.arcane));
      domeBeacon.position.set(0, 1.44, 0);
      const scanBar = noShadow(new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.036, 1.06, 8),
        mats.arcane
      ));
      scanBar.rotation.z = Math.PI / 2;
      scanBar.position.set(0, 1.12, 0);
      const arrow = makeChevronArrow(mats.gold, 0.98);
      arrow.position.set(0, 0.395, 0.7);
      g.add(arch, domeBeacon, scanBar, arrow);
      break;
    }

    case 'auto_seller':
    case 'auto_seller_gold': {
      const isRoyal = type === 'auto_seller_gold';
      const bodyMat = isRoyal ? mats.cosmic : mats.gold;
      const sc = isRoyal ? 1.08 : 1.0;

      // Sculpted octagonal vaulted treasury kiosk
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.84 * sc, 0.92 * sc, 0.24, 8), mats.darkIron);
      plinth.position.y = 0.12;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.74 * sc, 0.78 * sc, 0.76 * sc, 8), bodyMat);
      body.position.y = 0.24 + 0.38 * sc;
      const cornice = new THREE.Mesh(new THREE.TorusGeometry(0.76 * sc, 0.06, 7, 16), mats.brass);
      cornice.rotation.x = Math.PI / 2;
      cornice.position.y = 0.24 + 0.76 * sc;
      g.add(plinth, body, cornice);

      // Curved open-rimmed flared brass hopper funnel (DoubleSide)
      const funnelGeo = cachedGeo(`seller_funnel:${sc.toFixed(2)}`, () => {
        const pts = [
          new THREE.Vector2(0.32 * sc, 0.0),
          new THREE.Vector2(0.46 * sc, 0.18),
          new THREE.Vector2(0.7 * sc, 0.46),
        ];
        return new THREE.LatheGeometry(pts, 14);
      });
      const funnel = new THREE.Mesh(funnelGeo, mats.darkIronDouble);
      funnel.position.y = 0.24 + 0.74 * sc;
      const funnelRim = new THREE.Mesh(new THREE.TorusGeometry(0.7 * sc, 0.06, 7, 16), isRoyal ? mats.aether : mats.brass);
      funnelRim.rotation.x = Math.PI / 2;
      funnelRim.position.y = 0.7 + 0.74 * sc;
      const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * sc, 0.34 * sc, 0.05, 10), mats.darkIron);
      pit.position.y = 0.26 + 0.74 * sc;
      g.add(funnel, funnelRim, pit);

      // Corner glowing sight-glass accents
      for (const sx of [-0.56, 0.56]) {
        const sg = makeSightGlass(mats, 0.058, 0.44 * sc, isRoyal ? mats.aether : mats.arcane);
        sg.position.set(sx * sc, 0.62 * sc, 0.56 * sc);
        g.add(sg);
      }

      // Floating spinning coin with sculpted rim ring
      const coinSpin = new THREE.Group();
      coinSpin.position.set(0, 1.88 * sc, 0);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 18), mats.gold);
      coin.rotation.x = Math.PI / 2;
      const coinRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.038, 7, 18), mats.amberPaint);
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 5, 14), mats.brass);
      innerRim.position.z = 0.042;
      const innerRimB = innerRim.clone();
      innerRimB.position.z = -0.042;
      coinSpin.add(coin, coinRim, innerRim, innerRimB);
      g.add(coinSpin);
      anim.spin = coinSpin;
      break;
    }

    case 'auto_spanner': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.72, 0.34, 12), mats.darkIron);
      base.position.y = 0.17;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.042, 6, 14), mats.brass);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.34;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.92, 10), mats.steel);
      post.position.y = 0.78;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mats.greenPaint);
      orb.position.y = 1.48;
      const ringGrp = new THREE.Group();
      ringGrp.position.y = 1.48;
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.052, 7, 18), mats.gold);
      ringA.rotation.x = Math.PI / 3;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.034, 6, 16), mats.cloutium);
      ringB.rotation.y = Math.PI / 2;
      ringB.rotation.x = -Math.PI / 4;
      ringGrp.add(ringA, ringB);
      g.add(base, collar, post, orb, ringGrp);
      anim.spin = ringGrp;
      break;
    }

    case 'hopper': {
      // Smooth curved bell-shaped lathed funnel (DoubleSide hollow interior)
      const bowlGeo = cachedGeo('hopper_bell', () => {
        const pts = [
          new THREE.Vector2(0.28, 0.0),
          new THREE.Vector2(0.38, 0.2),
          new THREE.Vector2(0.62, 0.52),
          new THREE.Vector2(0.86, 0.84),
        ];
        return new THREE.LatheGeometry(pts, 16);
      });
      const bowl = new THREE.Mesh(bowlGeo, mats.steelDouble);
      bowl.position.y = 0.22;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 7, 18), mats.brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.06;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 12), mats.darkIron);
      neck.position.y = 0.14;
      const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 6, 12), mats.brass);
      footRing.rotation.x = Math.PI / 2;
      footRing.position.y = 0.04;
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.44, 8), mats.steel);
      spout.rotation.x = Math.PI / 2;
      spout.scale.set(1.1, 1, 0.65);
      spout.position.set(0, 0.22, 0.42);
      const arrow = makeChevronArrow(mats.gold, 0.88);
      arrow.position.set(0, 0.36, 0.48);
      g.add(bowl, rim, neck, footRing, spout, arrow);
      break;
    }

    case 'lamp_post': {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.28, 10), mats.darkIron);
      foot.position.y = 0.14;
      const footCollar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.032, 6, 12), mats.brass);
      footCollar.rotation.x = Math.PI / 2;
      footCollar.position.y = 0.28;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.125, 2.24, 10), mats.darkIron);
      pole.position.y = 1.38;
      const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 5, 12), mats.brass);
      midRing.rotation.x = Math.PI / 2;
      midRing.position.y = 1.65;
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.12, 0.14, 8), mats.brass);
      saucer.position.y = 2.48;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.brass);
      cap.scale.y = 0.78;
      cap.position.y = 2.92;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 8), mats.gold);
      finial.position.y = 3.24;
      const bulb = noShadow(new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 10),
        mats.lampBulb
      ));
      bulb.position.y = 2.72;
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), mats.brass);
        strut.position.set(Math.cos(ang) * 0.24, 2.72, Math.sin(ang) * 0.24);
        g.add(strut);
      }
      const light = new THREE.PointLight(0xffd27a, 14, 14, 1.5);
      light.position.y = 2.72;
      g.add(foot, footCollar, pole, midRing, saucer, cap, finial, bulb, light);
      break;
    }

    default: {
      const mesh = new THREE.Mesh(beveledBoxGeo(1, 1, 1, 0.14, 0.06), mats.iron);
      mesh.position.y = 0.5;
      g.add(mesh);
    }
  }

  addShadow(g);
  return { group: g, anim, waterCore };
}

// Create sleek ergonomic held 3D tool model for first-person view (oriented to strike forward toward -Z)
export function createViewTool(toolId, level, mats) {
  const g = new THREE.Group();
  const metalMat =
    level >= 7 ? mats.cosmic :
    level === 6 ? mats.aether :
    level === 5 ? mats.titanium :
    level === 4 ? mats.cloutium :
    level === 3 ? mats.gold :
    level === 2 ? mats.steel :
    mats.iron;

  if (toolId === 'shovel') {
    // Curved ergonomic D-grip handle
    const dLoop = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, 12, Math.PI), mats.darkIron);
    dLoop.rotation.z = Math.PI;
    dLoop.position.set(0, -0.32, 0);
    const gripBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.095, 4, 8), mats.darkIron);
    gripBar.rotation.z = Math.PI / 2;
    gripBar.position.set(0, -0.38, 0);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.68, 10), mats.wood);
    shaft.position.set(0, 0.04, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.12, 10), mats.brass);
    collar.position.set(0, 0.36, 0);

    // Sculpted pointed spade blade with chamfered bevel
    const bladeGeo = cachedGeo('tool_spade', () => {
      const s = new THREE.Shape();
      s.moveTo(-0.12, 0.12);
      s.quadraticCurveTo(-0.13, -0.08, 0, -0.18);
      s.quadraticCurveTo(0.13, -0.08, 0.12, 0.12);
      s.quadraticCurveTo(0, 0.15, -0.12, 0.12);
      const geo = new THREE.ExtrudeGeometry(s, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.008,
        bevelSegments: 2,
      });
      geo.rotateZ(Math.PI);
      geo.translate(0, 0, -0.009);
      geo.computeVertexNormals();
      return geo;
    });
    const blade = new THREE.Mesh(bladeGeo, metalMat);
    blade.position.set(0, 0.54, -0.04);
    blade.rotation.x = -0.2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.22, 6), mats.darkIron);
    rib.position.set(0, 0.48, -0.02);
    rib.rotation.x = -0.2;

    g.rotation.x = -0.28;
    g.add(dLoop, gripBar, shaft, collar, blade, rib);
  } else if (toolId === 'pan') {
    const panMat =
      level >= 5 ? mats.aetherDouble :
      level === 4 ? mats.brassDouble :
      level >= 3 ? mats.cloutiumDouble :
      level === 2 ? mats.brassDouble :
      mats.steelBucketDouble;
    const panGeo = cachedGeo('tool_pan', () => {
      const pts = [
        new THREE.Vector2(0.0, -0.048),
        new THREE.Vector2(0.19, -0.048),
        new THREE.Vector2(0.26, -0.012),
        new THREE.Vector2(0.32, 0.05),
      ];
      return new THREE.LatheGeometry(pts, 20);
    });
    const shell = new THREE.Mesh(panGeo, panMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 7, 22), mats.brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    const riffle = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.01, 5, 18), mats.darkIron);
    riffle.rotation.x = Math.PI / 2;
    riffle.position.y = -0.022;
    const sideHandle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 6, 12, Math.PI), mats.brass);
    sideHandle.rotation.x = Math.PI / 2;
    sideHandle.position.set(0, 0.045, 0.31);
    g.rotation.x = 0.35;
    g.add(shell, rim, riffle, sideHandle);
  } else if (toolId === 'pickaxe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.86, 10), mats.wood);
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.16, 4, 8), mats.darkIron);
    grip.position.set(0, -0.28, 0);
    const hub = new THREE.Mesh(beveledBoxGeo(0.088, 0.115, 0.16, 0.022, 0.012), mats.darkIron);
    hub.position.set(0, 0.38, 0);
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.105, 8), mats.brass);
    rivet.rotation.z = Math.PI / 2;
    rivet.position.set(0, 0.38, 0);
    // Swept curved pickaxe spikes aiming forward (-Z) & counter-spike (+Z)
    const frontMid = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.14, 6), metalMat);
    frontMid.rotation.x = -Math.PI / 2 + 0.18;
    frontMid.position.set(0, 0.365, -0.14);
    const frontTip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.2, 6), metalMat);
    frontTip.rotation.x = -Math.PI / 2 + 0.44;
    frontTip.position.set(0, 0.31, -0.28);
    const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.21, 6), metalMat);
    backSpike.rotation.x = Math.PI / 2 - 0.26;
    backSpike.position.set(0, 0.355, 0.17);
    g.rotation.x = -0.18;
    g.add(shaft, grip, hub, rivet, frontMid, frontTip, backSpike);
  } else if (toolId === 'bucket') {
    const wallMat = level >= 2 ? mats.cloutiumDouble : mats.woodDouble;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.138, 0.32, 16, 1, true), wallMat);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.138, 0.024, 16), wallMat);
    bottom.position.y = -0.15;
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.018, 7, 18), mats.brass);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = 0.16;
    const rimBot = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.016, 6, 16), mats.darkIron);
    rimBot.rotation.x = Math.PI / 2;
    rimBot.position.y = -0.12;
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.012, 6, 16, Math.PI), mats.steel);
    bail.position.y = 0.16;
    const bailGrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.08, 4, 8), mats.wood);
    bailGrip.rotation.z = Math.PI / 2;
    bailGrip.position.y = 0.355;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.028, 16), mats.bucketWater);
    water.position.y = 0.1;
    g.rotation.x = 0.2;
    g.add(body, bottom, rimTop, rimBot, bail, bailGrip, water);
  } else if (toolId === 'wrench') {
    const wMat = level >= 2 ? mats.gold : mats.steel;
    // Ergonomic capsule rubberized grip + brass bolster collar
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.22, 5, 10), mats.darkIron);
    grip.position.y = -0.19;
    const bolster = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.05, 10), mats.brass);
    bolster.position.y = -0.05;
    const bar = new THREE.Mesh(beveledBoxGeo(0.068, 0.46, 0.044, 0.018, 0.01), wMat);
    bar.position.y = 0.16;
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.034, 8, 16, Math.PI * 1.48), wMat);
    jaw.position.y = 0.43;
    jaw.rotation.z = Math.PI * 0.76;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 8), mats.brass);
    nut.rotation.z = Math.PI / 2;
    nut.position.set(0.045, 0.355, 0);
    g.rotation.x = -0.15;
    g.add(grip, bolster, bar, jaw, nut);
  } else {
    // Sculpted rounded hand with capsule palm, articulated thumb & curved fingers + cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.07, 10), mats.darkIron);
    cuff.position.set(0, -0.1, 0);
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.06, 5, 10), mats.skin);
    palm.scale.set(1.05, 1, 0.56);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.068, 4, 8), mats.skin);
    thumb.position.set(-0.088, 0.01, -0.018);
    thumb.rotation.z = 0.48;
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.055 - Math.abs(i - 1.5) * 0.008, 4, 6), mats.skin);
      f.position.set(-0.048 + i * 0.032, 0.1, -0.014);
      f.rotation.x = -0.24;
      g.add(f);
    }
    g.rotation.x = -0.2;
    g.add(cuff, palm, thumb);
  }
  return g;
}

// Multi-tiered lush sculpted pine/alpine tree with curved leaning trunk & rounded bough puffs
export function createTree(scale = 1) {
  const g = new THREE.Group();
  const tm = getTreeMats();
  const rootFlare = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.65, 8), tm.trunk);
  rootFlare.position.y = 0.32;
  const trunkLow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.35, 8), tm.trunk);
  trunkLow.position.set(0.04, 0.85, 0);
  trunkLow.rotation.z = -0.06;
  const trunkTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.3, 8), tm.trunk);
  trunkTop.position.set(0.08, 2.0, 0.02);
  trunkTop.rotation.z = 0.05;
  g.add(rootFlare, trunkLow, trunkTop);

  // Scalloped rounded canopy tiers (curved domed skirt cones + rounded crown puff)
  const tiers = [
    { r: 1.72, h: 1.75, y: 2.35, mat: tm.foliage[0] },
    { r: 1.38, h: 1.58, y: 3.38, mat: tm.foliage[1] },
    { r: 1.02, h: 1.36, y: 4.3, mat: tm.foliage[2] },
  ];
  tiers.forEach((t, idx) => {
    const skirt = new THREE.Mesh(
      cachedGeo(`tree_tier:${idx}`, () => {
        // Bottom-to-top profile so LatheGeometry produces outward-facing normals
        const pts = [
          new THREE.Vector2(0.0, -0.06),
          new THREE.Vector2(t.r * 0.78, -0.14),
          new THREE.Vector2(t.r, 0.04),
          new THREE.Vector2(t.r * 0.78, t.h * 0.26),
          new THREE.Vector2(t.r * 0.38, t.h * 0.66),
          new THREE.Vector2(0.0, t.h),
        ];
        return new THREE.LatheGeometry(pts, 10);
      }),
      t.mat
    );
    skirt.position.set(idx * 0.03, t.y - 0.55, 0);
    g.add(skirt);
  });

  // Soft rounded crown tip
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), tm.foliage[3]);
  crown.scale.y = 1.25;
  crown.position.set(0.08, 5.15, 0);
  g.add(crown);

  g.scale.setScalar(scale);
  return addShadow(g);
}

// Sleek sculpted Helper Drone orbiting the pit
export function createHelperDrone(mats) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), mats.titanium);
  body.scale.set(1.05, 0.82, 1.12);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.058, 7, 20), mats.cloutium);
  ring.rotation.x = Math.PI / 2;
  const visor = noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mats.arcane));
  visor.scale.set(1.2, 0.55, 0.5);
  visor.position.set(0, 0.04, 0.34);
  for (const sx of [-0.46, 0.46]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.2, 4, 8), mats.brass);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 0, -0.04);
    const jet = noShadow(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 8), mats.arcane));
    jet.rotation.x = Math.PI / 2;
    jet.position.set(sx, 0, -0.2);
    g.add(pod, jet);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.28, 6), mats.steel);
  antenna.position.set(0, 0.42, -0.08);
  const tip = noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mats.gold));
  tip.position.set(0, 0.56, -0.08);
  g.add(body, ring, visor, antenna, tip);
  return addShadow(g);
}
