import * as THREE from 'three';
import { RESOURCES } from './data/catalog.js';

// Module-level caches to avoid reallocating identical geometries/materials on every spawn
const _resourceGeoCache = new Map();
const _resourceMatCache = new Map();
let _treeMats = null;

function getTreeMats() {
  if (!_treeMats) {
    _treeMats = {
      trunk: new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
      foliage: [0x2d6a36, 0x357a3e, 0x3e8c45].map(
        (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
      ),
    };
  }
  return _treeMats;
}

// Reusable shared materials for crisp industrial Hydroneer feel
export function createSharedMaterials(tex) {
  return {
    iron: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.72, roughness: 0.36 }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x2a323d, metalness: 0.78, roughness: 0.38 }),
    darkIronDouble: new THREE.MeshStandardMaterial({
      color: 0x2a323d, metalness: 0.78, roughness: 0.38, side: THREE.DoubleSide,
    }),
    steel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.24 }),
    steelDouble: new THREE.MeshStandardMaterial({
      color: 0x94a3b8, metalness: 0.82, roughness: 0.28, side: THREE.DoubleSide,
    }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.86, roughness: 0.24 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xc86d3b, metalness: 0.82, roughness: 0.28 }),
    cloutium: new THREE.MeshStandardMaterial({
      color: 0x38d6f5, metalness: 0.82, roughness: 0.16,
      emissive: 0x0284c7, emissiveIntensity: 0.55,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xffcf3d, metalness: 0.94, roughness: 0.18,
      emissive: 0x8a5800, emissiveIntensity: 0.16,
    }),
    wood: new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.85 }),
    woodDouble: new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.85, side: THREE.DoubleSide }),
    cloutiumDouble: new THREE.MeshStandardMaterial({
      color: 0x38d6f5, metalness: 0.82, roughness: 0.16,
      emissive: 0x0284c7, emissiveIntensity: 0.55, side: THREE.DoubleSide,
    }),
    steelBucketDouble: new THREE.MeshStandardMaterial({
      color: 0x94a3b8, metalness: 0.85, roughness: 0.24, side: THREE.DoubleSide,
    }),
    brassDouble: new THREE.MeshStandardMaterial({
      color: 0xd99b26, metalness: 0.86, roughness: 0.24, side: THREE.DoubleSide,
    }),
    lava: new THREE.MeshStandardMaterial({
      color: 0xff6a00, emissive: 0xff4500, emissiveIntensity: 1.5, roughness: 0.3,
    }),
    arcane: new THREE.MeshStandardMaterial({
      color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4, roughness: 0.2,
    }),
    washerWater: new THREE.MeshStandardMaterial({
      color: 0x38bdf8, transparent: true, opacity: 0.8, roughness: 0.14, metalness: 0.1,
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
    skin: new THREE.MeshStandardMaterial({ color: 0xe5b892, roughness: 0.8 }),
    redPaint: new THREE.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.45, metalness: 0.2 }),
    greenPaint: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45, metalness: 0.2 }),
    amberPaint: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.3 }),
    belt: new THREE.MeshStandardMaterial({ map: tex.belt, roughness: 0.78 }),
    turboBelt: new THREE.MeshStandardMaterial({ map: tex.turboBelt, roughness: 0.55, metalness: 0.2 }),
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

// Create a small flat gold chevron pointing toward +Z (zero clipping on belts/ramps)
function makeChevronArrow(mat, scale = 1) {
  const arrow = new THREE.Group();
  const wingGeo = new THREE.BoxGeometry(0.18 * scale, 0.025 * scale, 0.055 * scale);
  const left = new THREE.Mesh(wingGeo, mat);
  left.position.set(-0.062 * scale, 0, -0.02 * scale);
  left.rotation.y = Math.PI / 4;
  const right = new THREE.Mesh(wingGeo, mat);
  right.position.set(0.062 * scale, 0, -0.02 * scale);
  right.rotation.y = -Math.PI / 4;
  arrow.add(left, right);
  return arrow;
}

// Create a physical 3D resource item (dirt clump, raw ore nugget, ingot bar, faceted gem)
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
      geo = new THREE.BoxGeometry(0.42, 0.16, 0.22);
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

// Build a 3D machine/pipe mesh. Returns { group, anim: {}, waterCore: Mesh|null }
export function createMachineMesh(type, mats, tex, copperLevel = 0) {
  const g = new THREE.Group();
  const anim = {};
  let waterCore = null;
  const pipeShellMat = copperLevel > 0 ? mats.copper : mats.iron;

  const makeWaterRing = (radius, tube, y, x = 0, z = 0, rotX = 0) => {
    const glow = noShadow(new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 8, 18),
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
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.7, 1.15), mats.darkIron);
      base.position.y = 0.35;
      g.add(base);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.8, 0.95), bodyMat);
      housing.position.y = 1.05;
      g.add(housing);

      // Intake suction pipe dipping down into the river
      const suction = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.05, 12), mats.steel);
      suction.position.set(0, -0.05, -0.45);
      suction.rotation.x = 0.35;
      g.add(suction);

      // Output nozzle facing +Z
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.75, 12), pipeShellMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 0.55, 0.62);
      g.add(nozzle);

      // Shaft collar mounting the turbine cleanly atop the housing
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.14, 10), mats.darkIron);
      collar.position.set(0, 1.5, 0);
      g.add(collar);

      // Horizontal flywheel / turbine: wrap oriented rotor inside unrotated spin group
      // so anim.spin.rotation.y spins cleanly around the vertical Y axis
      const wheelSpin = new THREE.Group();
      wheelSpin.position.set(0, 1.58, 0);
      const rotor = new THREE.Group();
      rotor.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 20), mats.gold);
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.06), mats.steel);
      const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.06), mats.steel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10), mats.brass);
      hub.rotation.x = Math.PI / 2;
      rotor.add(rim, bar1, bar2, hub);
      wheelSpin.add(rotor);
      g.add(wheelSpin);
      anim.spin = wheelSpin;

      // Visible pressure collar wrapping the output nozzle (never buried inside)
      waterCore = makeWaterRing(0.25, 0.05, 0.55, 0, 0.66, 0);
      break;
    }

    case 'pipe_straight': {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.98, 12), pipeShellMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.y = 0.45;
      g.add(tube);
      // Use TorusGeometry for collar flanges so engine._rebuildPipeMaterials only recolors CylinderGeometry tubes
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 16), mats.darkIron);
      ringA.position.set(0, 0.45, -0.86);
      const ringB = ringA.clone();
      ringB.position.z = 0.86;
      g.add(ringA, ringB);
      waterCore = makeWaterRing(0.25, 0.048, 0.45, 0, 0, 0);
      break;
    }

    case 'pipe_corner': {
      const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.0, 12), pipeShellMat);
      leg1.rotation.x = Math.PI / 2;
      leg1.position.set(0, 0.45, -0.5);
      const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.0, 12), pipeShellMat);
      leg2.rotation.z = Math.PI / 2;
      leg2.position.set(0.5, 0.45, 0);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), mats.darkIron);
      elbow.position.set(0, 0.45, 0);
      const flange1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 8, 16), mats.darkIron);
      flange1.position.set(0, 0.45, -0.86);
      const flange2 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 8, 16), mats.darkIron);
      flange2.rotation.y = Math.PI / 2;
      flange2.position.set(0.86, 0.45, 0);
      g.add(leg1, leg2, elbow, flange1, flange2);
      waterCore = makeWaterRing(0.29, 0.048, 0.45, 0, 0, Math.PI / 2);
      break;
    }

    case 'pipe_t': {
      const main = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.98, 12), pipeShellMat);
      main.rotation.z = Math.PI / 2;
      main.position.y = 0.45;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.0, 12), pipeShellMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(0, 0.45, 0.5);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.darkIron);
      hub.position.set(0, 0.45, 0);
      const fL = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 8, 16), mats.darkIron);
      fL.rotation.y = Math.PI / 2;
      fL.position.set(-0.86, 0.45, 0);
      const fR = fL.clone();
      fR.position.x = 0.86;
      const fF = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.048, 8, 16), mats.darkIron);
      fF.position.set(0, 0.45, 0.86);
      g.add(main, stem, hub, fL, fR, fF);
      waterCore = makeWaterRing(0.3, 0.048, 0.45, 0, 0, Math.PI / 2);
      break;
    }

    case 'pipe_booster':
    case 'pipe_booster_t2': {
      const isT2 = type === 'pipe_booster_t2';
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.98, 12), isT2 ? mats.cloutium : mats.brass);
      tube.rotation.x = Math.PI / 2;
      tube.position.y = 0.45;
      const fA = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.048, 8, 16), mats.darkIron);
      fA.position.set(0, 0.45, -0.86);
      const fB = fA.clone();
      fB.position.z = 0.86;
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(isT2 ? 0.38 : 0.33, isT2 ? 0.56 : 0.42, 8, 14), isT2 ? mats.arcane : mats.redPaint);
      tank.position.y = 0.92;
      const gaugeFrame = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 16), mats.darkIron);
      gaugeFrame.position.set(0, 0.96, 0.34);
      const gaugeFace = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mats.steel);
      gaugeFace.scale.z = 0.25;
      gaugeFace.position.set(0, 0.96, 0.34);
      g.add(tube, fA, fB, tank, gaugeFrame, gaugeFace);
      waterCore = makeWaterRing(isT2 ? 0.42 : 0.36, 0.055, 0.9, 0, 0, Math.PI / 2);
      anim.pulse = tank;
      break;
    }

    case 'sprinkler':
    case 'sprinkler_mega': {
      const isMega = type === 'sprinkler_mega';
      const s = isMega ? 1.32 : 1.0;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * s, 0.42 * s, 0.16, 12), mats.darkIron);
      base.position.y = 0.08;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 0.86 * s, 10), isMega ? mats.cloutium : mats.iron);
      stand.position.y = 0.52 * s;
      g.add(base, stand);
      const head = new THREE.Group();
      head.position.y = 1.04 * s;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 0.16 * s, 10), isMega ? mats.gold : mats.brass);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.18 * s, 0.1 * s, 0.1 * s), isMega ? mats.titanium : mats.brass);
      const n1 = new THREE.Mesh(new THREE.ConeGeometry(0.1 * s, 0.22 * s, 8), isMega ? mats.aether : mats.cloutium);
      n1.position.x = 0.6 * s;
      n1.rotation.z = -Math.PI / 2;
      const n2 = n1.clone();
      n2.position.x = -0.6 * s;
      n2.rotation.z = Math.PI / 2;
      head.add(cap, arm, n1, n2);
      if (isMega) {
        const arm2 = arm.clone();
        arm2.rotation.y = Math.PI / 2;
        head.add(arm2);
      }
      g.add(head);
      anim.spin = head;
      waterCore = makeWaterRing(0.24 * s, 0.05, 0.58 * s, 0, 0, Math.PI / 2);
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
      const s = isT6 ? 1.38 : isT5 ? 1.28 : isT4 ? 1.2 : isT3 ? 1.08 : isT2 ? 1.04 : 1.0;
      const bodyH = isT6 ? 1.45 : isT5 ? 1.3 : isT4 ? 1.18 : isT3 ? 1.08 : 1.0;
      const frameH = 0.42;

      // Grounded skid frame with corner pillars so the spinning auger is clearly visible
      const skidL = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.16, 1.32 * s), mats.darkIron);
      skidL.position.set(-0.48 * s, 0.08, 0);
      const skidR = skidL.clone();
      skidR.position.x = 0.48 * s;
      const postGeo = new THREE.BoxGeometry(0.18 * s, frameH, 0.18 * s);
      for (const sx of [-0.48 * s, 0.48 * s]) {
        for (const sz of [-0.48 * s, 0.48 * s]) {
          const post = new THREE.Mesh(postGeo, mats.darkIron);
          post.position.set(sx, frameH / 2, sz);
          g.add(post);
        }
      }
      g.add(skidL, skidR);

      // Main housing seated FLUSH on frame top (no floating gap on any tier!)
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0 * s, bodyH, 1.05 * s), bodyMat);
      body.position.y = frameH + bodyH / 2;
      g.add(body);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.05 * s, 0.16, 1.09 * s), accent);
      stripe.position.y = frameH + bodyH * 0.56;
      g.add(stripe);

      // Flared output chute facing +Z
      const chute = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.34, 0.56), mats.steel);
      chute.position.set(0, 0.46, 0.72 * s);
      const chuteLip = new THREE.Mesh(new THREE.BoxGeometry(0.64 * s, 0.08, 0.12), mats.darkIron);
      chuteLip.position.set(0, 0.32, 0.98 * s);
      g.add(chute, chuteLip);

      // Spinning central auger clearly visible inside open frame
      const auger = new THREE.Mesh(new THREE.ConeGeometry(0.26 * s, 0.56, 8), mats.steel);
      auger.rotation.x = Math.PI;
      auger.position.set(0, 0.28, -0.05);
      g.add(auger);
      anim.spin = auger;

      // Top reciprocating piston tuned to engine.js bobbing center (y = 1.65 ± 0.22)
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.27 * s, 0.78, 12), mats.steel);
      piston.position.set(0, 1.65, 0);
      const pistonCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.28 * s, 0.12, 12), accent);
      pistonCap.position.y = 0.36;
      piston.add(pistonCap);
      g.add(piston);
      anim.bob = piston;

      // Tier-differentiating industrial silhouettes (exhaust stacks & side pods)
      if (isT2 || isT3 || isT4 || isT5 || isT6) {
        for (const sx of [-0.42 * s, 0.42 * s]) {
          const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.55, 8), mats.darkIron);
          stack.position.set(sx, frameH + bodyH + 0.18, -0.32 * s);
          g.add(stack);
        }
      }
      if (isT3 || isT4 || isT5 || isT6) {
        for (const sx of [-0.62 * s, 0.62 * s]) {
          const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.62 * s, 10), isT6 ? mats.aether : isT5 ? mats.titanium : isT4 ? mats.cloutium : mats.darkIron);
          pod.position.set(sx, frameH + bodyH * 0.45, 0);
          g.add(pod);
        }
      }
      if (isT6) {
        const beam = noShadow(new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.2, 6.2, 10),
          new THREE.MeshBasicMaterial({ color: 0xe879f9, transparent: true, opacity: 0.42 })
        ));
        beam.position.set(0, 4.9, 0);
        g.add(beam);
      }

      // Glowing pressure collar seated neatly on top of housing around piston
      waterCore = makeWaterRing(0.31 * s, 0.055, frameH + bodyH + 0.04, 0, 0, Math.PI / 2);
      break;
    }

    case 'conveyor':
    case 'conveyor_turbo':
    case 'conveyor_hyper': {
      const isHyper = type === 'conveyor_hyper';
      const isTurbo = type === 'conveyor_turbo';
      const sideMat = isHyper ? mats.cloutium : isTurbo ? mats.amberPaint : mats.iron;
      const beltMat = isHyper ? mats.aether : isTurbo ? mats.turboBelt : mats.belt;
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.98), sideMat);
      base.position.y = 0.24;
      g.add(base);

      // Rotate belt mesh 180° around Y so +V (chevron tips & scroll direction) matches +Z item travel
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.96), beltMat);
      top.position.y = 0.36;
      top.rotation.y = Math.PI;
      g.add(top);

      // Raised side guide rails framing items cleanly
      for (const sx of [-0.535, 0.535]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 1.98), sideMat);
        rail.position.set(sx, 0.4, 0);
        g.add(rail);
      }

      // Sturdy corner legs
      for (const sx of [-0.46, 0.46]) {
        for (const sz of [-0.78, 0.78]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.12), mats.darkIron);
          leg.position.set(sx, 0.08, sz);
          g.add(leg);
        }
      }

      // Crisp flat chevron arrow resting cleanly above the belt top (y = 0.40)
      const arrow = makeChevronArrow(mats.gold, 1.0);
      arrow.position.set(0, 0.415, 0.72);
      g.add(arrow);
      break;
    }

    case 'conveyor_ramp': {
      const rampGroup = new THREE.Group();
      rampGroup.position.set(0, 0.62, 0);
      rampGroup.rotation.x = -0.46; // rises toward +Z
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 2.25), mats.brass);
      // Rotate belt mesh 180° around Y so chevrons point & scroll upward toward +Z
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 2.2), mats.belt);
      top.position.y = 0.13;
      top.rotation.y = Math.PI;
      rampGroup.add(base, top);
      for (const sx of [-0.535, 0.535]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 2.25), mats.brass);
        rail.position.set(sx, 0.16, 0);
        rampGroup.add(rail);
      }
      const arrow = makeChevronArrow(mats.gold, 1.0);
      arrow.position.set(0, 0.185, 0.72);
      rampGroup.add(arrow);
      g.add(rampGroup);

      // Support pillars sized precisely to meet underside of tilted deck (zero poke-through)
      const highSupport = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.90, 0.18), mats.darkIron);
      highSupport.position.set(0, 0.45, 0.72);
      const lowSupport = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.18), mats.darkIron);
      lowSupport.position.set(0, 0.08, -0.80);
      g.add(highSupport, lowSupport);
      break;
    }

    case 'auto_washer': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 1.5), mats.darkIron);
      base.position.y = 0.15;
      g.add(base);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.56, 0.72, 16), mats.brass);
      basin.position.y = 0.66;
      g.add(basin);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.065, 8, 20), mats.darkIron);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.02;
      g.add(rim);
      const waterTop = noShadow(new THREE.Mesh(
        new THREE.CylinderGeometry(0.64, 0.64, 0.06, 16),
        mats.washerWater
      ));
      waterTop.position.y = 1.0;
      g.add(waterTop);

      // Cross-blade agitator spinner clear above water surface
      const spinner = new THREE.Group();
      spinner.position.y = 1.09;
      const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.12), mats.steel);
      const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.98), mats.steel);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 10), mats.brass);
      spinner.add(bladeA, bladeB, cap);
      g.add(spinner);
      anim.spin = spinner;

      // Output chute toward +Z
      const chute = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.42), mats.steel);
      chute.position.set(0, 0.44, 0.76);
      g.add(chute);

      // Pressure ring around outer basin waist (never clips spinner)
      waterCore = makeWaterRing(0.69, 0.048, 0.78, 0, 0, Math.PI / 2);
      break;
    }

    case 'crucible':
    case 'auto_smelter':
    case 'plasma_refinery': {
      const isPlasma = type === 'plasma_refinery';
      const isAuto = type === 'auto_smelter' || isPlasma;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(isPlasma ? 1.62 : 1.45, isPlasma ? 1.42 : 1.2, isPlasma ? 1.62 : 1.45),
        isPlasma ? mats.titanium : isAuto ? mats.darkIron : mats.iron
      );
      body.position.y = isPlasma ? 0.71 : 0.6;
      g.add(body);

      const mouthFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.14), mats.darkIron);
      mouthFrame.position.set(0, 0.44, isPlasma ? 0.8 : 0.7);
      const mouthGlow = noShadow(new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.26, 0.08),
        isPlasma ? mats.plasma : isAuto ? mats.arcane : mats.lava
      ));
      mouthGlow.position.set(0, 0.44, isPlasma ? 0.85 : 0.75);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.28), isPlasma ? mats.gold : isAuto ? mats.cloutium : mats.brass);
      lip.position.set(0, 0.22, isPlasma ? 0.94 : 0.84);
      g.add(mouthFrame, mouthGlow, lip);

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.68, 0.2, 14),
        isPlasma ? mats.aether : isAuto ? mats.cloutium : mats.brass
      );
      collar.position.y = isPlasma ? 1.48 : 1.26;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.11, 10, 18),
        isPlasma ? mats.gold : isAuto ? mats.cloutium : mats.brass
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = isPlasma ? 1.62 : 1.4;
      g.add(collar, rim);

      const glowPool = noShadow(new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.08, 14),
        isPlasma ? mats.plasma : isAuto ? mats.arcane : mats.lava
      ));
      glowPool.position.y = isPlasma ? 1.58 : 1.36;
      g.add(glowPool);

      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 1.12, 10), mats.darkIron);
      chimney.position.set(-0.56, isPlasma ? 1.88 : 1.66, -0.56);
      const chimneyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.14, 10), isAuto ? mats.cloutium : mats.brass);
      chimneyCap.position.set(-0.56, isPlasma ? 2.46 : 2.24, -0.56);
      g.add(chimney, chimneyCap);
      anim.pulse = glowPool;
      break;
    }

    case 'gem_polisher':
    case 'gem_synth': {
      const isSynth = type === 'gem_synth';
      const base = new THREE.Mesh(new THREE.BoxGeometry(isSynth ? 1.55 : 1.35, 0.44, isSynth ? 1.55 : 1.35), mats.darkIron);
      base.position.y = 0.22;
      g.add(base);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.64, isSynth ? 0.92 : 0.72, 16), isSynth ? mats.titanium : mats.steel);
      body.position.y = isSynth ? 0.9 : 0.8;
      g.add(body);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 8, 18), isSynth ? mats.gold : mats.brass);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.y = isSynth ? 1.37 : 1.17;
      const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 12), mats.darkIron);
      chuck.position.y = isSynth ? 1.41 : 1.21;
      g.add(bezel, chuck);
      for (const sx of [-0.46, 0.46]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.12), isSynth ? mats.cloutium : mats.brass);
        arm.position.set(sx, isSynth ? 1.66 : 1.44, 0);
        g.add(arm);
      }
      const gem = noShadow(new THREE.Mesh(
        new THREE.OctahedronGeometry(isSynth ? 0.38 : 0.28, 0),
        isSynth ? mats.aether : mats.polisherGem
      ));
      gem.position.y = isSynth ? 1.82 : 1.54;
      g.add(gem);
      anim.spin = gem;
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.32), mats.brass);
      slot.position.set(0, 0.44, 0.68);
      g.add(slot);
      waterCore = makeWaterRing(0.64, 0.048, isSynth ? 0.92 : 0.82, 0, 0, Math.PI / 2);
      break;
    }

    case 'void_magnet': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 0.45, 10), mats.darkIron);
      base.position.y = 0.22;
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.0, 8), mats.voidMat);
      pylon.position.y = 1.35;
      const core = noShadow(new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 1), mats.aether));
      core.position.y = 2.65;
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 22), mats.cloutium);
      ringA.position.y = 2.65;
      ringA.rotation.x = Math.PI / 3;
      g.add(base, pylon, core, ringA);
      anim.spin = ringA;
      anim.pulse = core;
      break;
    }

    case 'auto_contract': {
      const ped = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.95), mats.titanium);
      ped.position.y = 0.48;
      const screen = noShadow(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 0.12), mats.arcane));
      screen.position.set(0, 1.32, 0.12);
      screen.rotation.x = -0.22;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.84, 0.1), mats.gold);
      frame.position.set(0, 1.32, 0.08);
      frame.rotation.x = -0.22;
      const dish = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 8), mats.brass);
      dish.position.set(0.38, 1.98, -0.2);
      dish.rotation.x = Math.PI;
      g.add(ped, frame, screen, dish);
      anim.spin = dish;
      break;
    }

    case 'ore_sorter': {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.4), mats.iron);
      arch.position.y = 0.18;
      g.add(arch);
      // Rotate belt 180° around Y so chevrons match +Z sorting flow
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.92), mats.belt);
      belt.position.y = 0.34;
      belt.rotation.y = Math.PI;
      g.add(belt);
      const gateL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.05, 0.45), mats.brass);
      gateL.position.set(-0.62, 0.72, 0);
      const gateR = gateL.clone();
      gateR.position.x = 0.62;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.26, 0.5), mats.greenPaint);
      top.position.set(0, 1.25, 0);
      const scanBar = noShadow(new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.16), mats.arcane));
      scanBar.position.set(0, 1.1, 0);
      const arrow = makeChevronArrow(mats.gold, 0.95);
      arrow.position.set(0, 0.395, 0.72);
      g.add(gateL, gateR, top, scanBar, arrow);
      break;
    }

    case 'auto_seller':
    case 'auto_seller_gold': {
      const isRoyal = type === 'auto_seller_gold';
      const frame = new THREE.Mesh(new THREE.BoxGeometry(isRoyal ? 1.6 : 1.45, isRoyal ? 1.1 : 0.95, isRoyal ? 1.6 : 1.45), isRoyal ? mats.cosmic : mats.gold);
      frame.position.y = isRoyal ? 0.55 : 0.48;
      g.add(frame);
      // Open-rimmed hopper top chute (DoubleSide so inside wall is visible)
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.36, 0.46, 8, 1, true), mats.darkIronDouble);
      funnel.position.y = 1.18;
      const funnelRim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 8, 16), mats.brass);
      funnelRim.rotation.x = Math.PI / 2;
      funnelRim.position.y = 1.41;
      const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 8), mats.darkIron);
      pit.position.y = 0.97;
      g.add(funnel, funnelRim, pit);

      // Wrap upright coin inside unrotated spin group so it twirls around vertical Y axis
      const coinSpin = new THREE.Group();
      coinSpin.position.set(0, 1.84, 0);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), mats.gold);
      coin.rotation.x = Math.PI / 2;
      const coinRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 8, 18), mats.amberPaint);
      coinSpin.add(coin, coinRim);
      g.add(coinSpin);
      anim.spin = coinSpin;
      break;
    }

    case 'auto_spanner': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.5, 12), mats.darkIron);
      base.position.y = 0.25;
      g.add(base);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 10), mats.steel);
      post.position.y = 0.85;
      g.add(post);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), mats.greenPaint);
      orb.position.y = 1.45;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 18), mats.gold);
      ring.position.y = 1.45;
      ring.rotation.x = Math.PI / 3;
      g.add(orb, ring);
      anim.spin = ring;
      break;
    }

    case 'hopper': {
      // Open-ended funnel with DoubleSide material so hollow interior renders cleanly
      const bowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.32, 0.82, 16, 1, true),
        mats.steelDouble
      );
      bowl.position.y = 0.62;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.055, 8, 20), mats.brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.02;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.56), mats.darkIron);
      leg.position.y = 0.12;
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.36), mats.steel);
      spout.position.set(0, 0.24, 0.42);
      const arrow = makeChevronArrow(mats.gold, 0.85);
      arrow.position.set(0, 0.36, 0.48);
      g.add(bowl, rim, leg, spout, arrow);
      break;
    }

    case 'lamp_post': {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.24, 8), mats.darkIron);
      foot.position.y = 0.12;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 2.34, 10), mats.darkIron);
      pole.position.y = 1.3; // ends cleanly at saucer (y = 2.47), never stabs into bulb
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.12, 6), mats.brass);
      saucer.position.y = 2.46;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 6), mats.brass);
      cap.position.y = 3.0;
      const bulb = noShadow(new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 10, 10),
        mats.lampBulb
      ));
      bulb.position.y = 2.7;
      // 4 slim brass lantern cage struts joining saucer to cap
      for (const sx of [-0.21, 0.21]) {
        for (const sz of [-0.21, 0.21]) {
          const strut = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.46, 0.032), mats.brass);
          strut.position.set(sx, 2.7, sz);
          g.add(strut);
        }
      }
      const light = new THREE.PointLight(0xffd27a, 14, 14, 1.5);
      light.position.y = 2.72;
      g.add(foot, pole, saucer, cap, bulb, light);
      break;
    }

    default: {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats.iron);
      box.position.y = 0.5;
      g.add(box);
    }
  }

  addShadow(g);
  return { group: g, anim, waterCore };
}

// Create held 3D tool model for first-person view (oriented to strike forward toward -Z)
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
    // Handle grip at bottom, angled blade at top pitching forward on swing
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.04), mats.darkIron);
    grip.position.set(0, -0.34, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.72, 8), mats.wood);
    shaft.position.set(0, 0.02, 0);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.1, 8), mats.darkIron);
    collar.position.set(0, 0.36, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.035), metalMat);
    blade.position.set(0, 0.5, -0.04);
    blade.rotation.x = -0.22;
    g.rotation.x = -0.28;
    g.add(grip, shaft, collar, blade);
  } else if (toolId === 'pan') {
    // Hollow sifting pan with brass/steel rim torus
    const panMat =
      level >= 5 ? mats.aetherDouble :
      level === 4 ? mats.brassDouble :
      level >= 3 ? mats.cloutiumDouble :
      level === 2 ? mats.brassDouble :
      mats.steelBucketDouble;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.1, 18, 1, true), panMat);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), panMat);
    floor.position.y = -0.045;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 8, 22), mats.brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    g.rotation.x = 0.35;
    g.add(shell, floor, rim);
  } else if (toolId === 'pickaxe') {
    // Dual tapered pickaxe head aligned along Z axis so front spike strikes straight ahead (-Z)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.86, 8), mats.wood);
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.16), mats.darkIron);
    hub.position.set(0, 0.38, 0);
    const frontSpike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 6), metalMat);
    frontSpike.rotation.x = -Math.PI / 2;
    frontSpike.position.set(0, 0.38, -0.2);
    const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), metalMat);
    backSpike.rotation.x = Math.PI / 2;
    backSpike.position.set(0, 0.38, 0.17);
    g.rotation.x = -0.18;
    g.add(shaft, hub, frontSpike, backSpike);
  } else if (toolId === 'bucket') {
    // Open-top bucket shell so the water inside is actually visible
    const wallMat = level >= 2 ? mats.cloutiumDouble : mats.woodDouble;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.32, 14, 1, true), wallMat);
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.025, 14), wallMat);
    bottom.position.y = -0.15;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 18), mats.steel);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.16;
    const bail = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 16, Math.PI), mats.steel);
    bail.position.y = 0.16;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.03, 14), mats.bucketWater);
    water.position.y = 0.1;
    g.rotation.x = 0.2;
    g.add(body, bottom, rim, bail, water);
  } else if (toolId === 'wrench') {
    const wMat = level >= 2 ? mats.gold : mats.steel;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.26, 0.06), mats.darkIron);
    grip.position.y = -0.18;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.56, 0.042), wMat);
    bar.position.y = 0.12;
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.034, 8, 14, Math.PI * 1.45), wMat);
    jaw.position.y = 0.42;
    jaw.rotation.z = Math.PI * 0.78;
    g.rotation.x = -0.15;
    g.add(grip, bar, jaw);
  } else {
    // Contoured grab hand with palm, thumb & fingers using shared skin material
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.065), mats.skin);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.095, 0.045), mats.skin);
    thumb.position.set(-0.09, -0.01, -0.02);
    thumb.rotation.z = 0.42;
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.09, 0.05), mats.skin);
    fingers.position.set(0, 0.11, -0.015);
    fingers.rotation.x = -0.25;
    g.rotation.x = -0.2;
    g.add(palm, thumb, fingers);
  }
  return g;
}

export function createTree(scale = 1) {
  const g = new THREE.Group();
  const tm = getTreeMats();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.0, 8), tm.trunk);
  trunk.position.y = 1.0;
  g.add(trunk);

  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.65 - i * 0.36, 2.3 - i * 0.3, 8),
      tm.foliage[i]
    );
    cone.position.y = 2.6 + i * 1.15;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return addShadow(g);
}

// Helper Drone orbiting pit
export function createHelperDrone(mats) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), mats.steel);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 8, 20), mats.cloutium);
  ring.rotation.x = Math.PI / 2;
  const eye = noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.arcane));
  eye.position.z = 0.32;
  g.add(body, ring, eye);
  return addShadow(g);
}
