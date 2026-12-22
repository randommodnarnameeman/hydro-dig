import * as THREE from 'three';

function makeCanvas(w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// Wrap circles across periodic canvas edges so RepeatWrapping produces zero seams
function noiseDots(ctx, w, h, count, palette, minR = 1, maxR = 4) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = minR + Math.random() * (maxR - minR);

    const offsetsX = [0];
    if (x - r < 0) offsetsX.push(w);
    if (x + r > w) offsetsX.push(-w);
    const offsetsY = [0];
    if (y - r < 0) offsetsY.push(h);
    if (y + r > h) offsetsY.push(-h);

    for (const ox of offsetsX) {
      for (const oy of offsetsY) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// Subtle horizontal strata bands / grain streaks wrapped horizontally
function strataLines(ctx, w, h, count, palette, minH = 1, maxH = 3.5, alpha = 0.32) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 32 + Math.random() * 88;
    const th = minH + Math.random() * (maxH - minH);
    ctx.fillRect(x, y, len, th);
    if (x + len > w) ctx.fillRect(x - w, y, len, th);
  }
  ctx.restore();
}

function configureRepeat(tex, rx = 1, ry = 1) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTextures() {
  // 1. Grass texture
  const [gc, gx] = makeCanvas(256, 256);
  gx.fillStyle = '#4e9643';
  gx.fillRect(0, 0, 256, 256);
  noiseDots(gx, 256, 256, 900, ['#3d7d34', '#5ba84d', '#68b454', '#44823a'], 1.5, 4.5);
  noiseDots(gx, 256, 256, 130, ['#86cf63', '#f4d96c'], 1, 2.2);
  const grass = configureRepeat(new THREE.CanvasTexture(gc), 6, 6);

  // 2. Dirt loam texture with subtle soil strata
  const [dc, dx] = makeCanvas(256, 256);
  dx.fillStyle = '#7e5032';
  dx.fillRect(0, 0, 256, 256);
  strataLines(dx, 256, 256, 28, ['#613820', '#96613e', '#52301a'], 2, 5, 0.35);
  noiseDots(dx, 256, 256, 850, ['#663d23', '#96613e', '#59341d', '#a6744e'], 2, 5.5);
  noiseDots(dx, 256, 256, 65, ['#4c301c', '#b88a62'], 1.2, 2.8);
  const dirt = configureRepeat(new THREE.CanvasTexture(dc), 1, 1);

  // 3. Rocky clay (Tier 1) with layered sedimentary striations
  const [cc, cx] = makeCanvas(256, 256);
  cx.fillStyle = '#6f5a4a';
  cx.fillRect(0, 0, 256, 256);
  strataLines(cx, 256, 256, 36, ['#4e3d30', '#8b735e', '#3f3832'], 2, 5.5, 0.38);
  noiseDots(cx, 256, 256, 700, ['#554336', '#8a735e', '#4c4640', '#9f876f'], 2, 6.5);
  noiseDots(cx, 256, 256, 48, ['#d9a03b', '#c76e3b'], 1.5, 3);
  const clay = configureRepeat(new THREE.CanvasTexture(cc), 1, 1);

  // 4. Deep Slate (Tier 2) with crisp stone layering & ore flecks
  const [sc, sx] = makeCanvas(256, 256);
  sx.fillStyle = '#404a59';
  sx.fillRect(0, 0, 256, 256);
  strataLines(sx, 256, 256, 40, ['#28303b', '#5d6b80', '#313a48'], 1.5, 4, 0.44);
  noiseDots(sx, 256, 256, 600, ['#303844', '#556275', '#2a303a', '#6a788d'], 2, 6.5);
  noiseDots(sx, 256, 256, 44, ['#38bdf8', '#f5c542', '#34d399'], 1.2, 2.8);
  const slate = configureRepeat(new THREE.CanvasTexture(sc), 1, 1);

  // 5. Core Mythril Bedrock (Tier 3) with crystalline veins
  const [mc, mx] = makeCanvas(256, 256);
  mx.fillStyle = '#262038';
  mx.fillRect(0, 0, 256, 256);
  strataLines(mx, 256, 256, 30, ['#171226', '#45356b', '#1b314d'], 1.5, 4.5, 0.45);
  noiseDots(mx, 256, 256, 520, ['#1b1529', '#3a2d57', '#1f2940'], 2, 7.5);
  noiseDots(mx, 256, 256, 68, ['#38d6f5', '#f472b6', '#c084fc', '#e0f7ff'], 1.2, 3.2);
  const core = configureRepeat(new THREE.CanvasTexture(mc), 1, 1);

  // 6. Conveyor belt chevron texture (high-contrast tread; tips point toward +V / canvas top,
  // paired with belt mesh rotation.y = Math.PI in models.js so chevrons point & scroll toward +Z)
  const [bc, bx] = makeCanvas(128, 128);
  bx.fillStyle = '#232830';
  bx.fillRect(0, 0, 128, 128);
  // Subtle rubber tread ribs (period 16px divides 128 cleanly)
  bx.fillStyle = '#1b2026';
  for (let y = 0; y < 128; y += 16) {
    bx.fillRect(12, y, 104, 4);
  }
  // High-contrast steel-amber chevrons
  bx.strokeStyle = '#d4dde8';
  bx.lineWidth = 8;
  bx.lineCap = 'round';
  bx.lineJoin = 'round';
  for (let y = -32; y <= 160; y += 32) {
    bx.beginPath();
    bx.moveTo(20, y + 18);
    bx.lineTo(64, y + 2);
    bx.lineTo(108, y + 18);
    bx.stroke();
  }
  // Safety stripe rails & rivets
  bx.fillStyle = '#eab308';
  bx.fillRect(0, 0, 11, 128);
  bx.fillRect(117, 0, 11, 128);
  bx.fillStyle = '#232830';
  for (let y = 0; y < 128; y += 32) {
    bx.fillRect(0, y, 11, 10);
    bx.fillRect(117, y, 11, 10);
  }
  const belt = configureRepeat(new THREE.CanvasTexture(bc), 1, 1);

  // 7. Turbo conveyor belt texture (tips point toward +V / canvas top)
  const [tc, tx] = makeCanvas(128, 128);
  tx.fillStyle = '#162333';
  tx.fillRect(0, 0, 128, 128);
  tx.fillStyle = '#0f1926';
  for (let y = 0; y < 128; y += 16) {
    tx.fillRect(12, y, 104, 4);
  }
  tx.strokeStyle = '#38d6f5';
  tx.lineWidth = 9;
  tx.lineCap = 'round';
  tx.lineJoin = 'round';
  for (let y = -32; y <= 160; y += 32) {
    tx.beginPath();
    tx.moveTo(18, y + 19);
    tx.lineTo(64, y + 2);
    tx.lineTo(110, y + 19);
    tx.stroke();
  }
  tx.strokeStyle = '#e0f7ff';
  tx.lineWidth = 3;
  for (let y = -32; y <= 160; y += 32) {
    tx.beginPath();
    tx.moveTo(26, y + 19);
    tx.lineTo(64, y + 5);
    tx.lineTo(102, y + 19);
    tx.stroke();
  }
  tx.fillStyle = '#facc15';
  tx.fillRect(0, 0, 11, 128);
  tx.fillRect(117, 0, 11, 128);
  tx.fillStyle = '#162333';
  for (let y = 0; y < 128; y += 32) {
    tx.fillRect(0, y, 11, 10);
    tx.fillRect(117, y, 11, 10);
  }
  const turboBelt = configureRepeat(new THREE.CanvasTexture(tc), 1, 1);

  // 8. Wood planks with seamless horizontal wood grain
  const [wc, wx] = makeCanvas(256, 256);
  const plankH = 256 / 6;
  for (let i = 0; i < 6; i++) {
    const py = i * plankH;
    wx.fillStyle = i % 2 === 0 ? '#9c6633' : '#805025';
    wx.fillRect(0, py, 256, plankH - 3);
    // Subtle grain streaks inside plank
    wx.fillStyle = i % 2 === 0 ? 'rgba(92, 52, 18, 0.25)' : 'rgba(186, 128, 68, 0.22)';
    for (let g = 0; g < 6; g++) {
      const gxPos = Math.random() * 256;
      const gyPos = py + 3 + (g / 6) * (plankH - 10);
      const gLen = 50 + Math.random() * 90;
      wx.fillRect(gxPos, gyPos, gLen, 1.8);
      if (gxPos + gLen > 256) wx.fillRect(gxPos - 256, gyPos, gLen, 1.8);
    }
    // Plank seam
    wx.fillStyle = '#4a2b10';
    wx.fillRect(0, py + plankH - 3, 256, 3);
    // Highlight bevel along top of plank
    wx.fillStyle = 'rgba(255, 224, 178, 0.14)';
    wx.fillRect(0, py, 256, 2);
  }
  noiseDots(wx, 256, 256, 220, ['#6d421d', '#b37940'], 0.8, 2.0);
  const wood = configureRepeat(new THREE.CanvasTexture(wc), 1, 1);

  // 9. Animated River Water with seamlessly wrapped foam streaks
  const [watC, watX] = makeCanvas(256, 256);
  watX.fillStyle = '#1b8fb8';
  watX.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 48; i++) {
    watX.fillStyle = i % 3 === 0 ? 'rgba(196, 246, 255, 0.42)' : 'rgba(56, 204, 244, 0.28)';
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 24 + Math.random() * 44;
    const th = 4 + Math.random() * 5;
    for (const ox of [0, x + len > 256 ? -256 : 0]) {
      watX.beginPath();
      watX.roundRect(x + ox, y, len, th, th / 2);
      watX.fill();
      if (y + th > 256) {
        watX.beginPath();
        watX.roundRect(x + ox, y - 256, len, th, th / 2);
        watX.fill();
      }
      if (ox === 0 && x + len <= 256) break;
    }
  }
  const water = configureRepeat(new THREE.CanvasTexture(watC), 6, 2);

  // 10. Striped shop awning with subtle fabric shading
  const [ac, ax] = makeCanvas(256, 128);
  for (let i = 0; i < 8; i++) {
    ax.fillStyle = i % 2 === 0 ? '#dc2626' : '#fef3c7';
    ax.fillRect(i * 32, 0, 32, 128);
    ax.fillStyle = 'rgba(0,0,0,0.08)';
    ax.fillRect(i * 32, 0, 3, 128);
  }
  const awning = new THREE.CanvasTexture(ac);
  awning.anisotropy = 4;
  awning.colorSpace = THREE.SRGBColorSpace;

  // 11. Cobblestone plaza with proper odd-row periodic wrapping & bevel highlights
  const [pc, px] = makeCanvas(256, 256);
  px.fillStyle = '#5c6168';
  px.fillRect(0, 0, 256, 256);
  const stonePalette = ['#8c9096', '#7b7f86', '#9a9ea4', '#74787e'];
  for (let y = 0; y < 8; y++) {
    const off = (y % 2) * 16;
    for (let x = 0; x < 8; x++) {
      const col = stonePalette[Math.floor(Math.random() * stonePalette.length)];
      const sx = x * 32 + off + 2;
      const sy = y * 32 + 2;
      const drawStone = (drawX) => {
        px.fillStyle = col;
        px.beginPath();
        px.roundRect(drawX, sy, 28, 28, 6);
        px.fill();
        px.fillStyle = 'rgba(255,255,255,0.12)';
        px.beginPath();
        px.roundRect(drawX + 2, sy + 2, 24, 6, 3);
        px.fill();
      };
      drawStone(sx);
      if (sx + 28 > 256) drawStone(sx - 256);
    }
  }
  const cobble = configureRepeat(new THREE.CanvasTexture(pc), 3, 3);

  return { grass, dirt, clay, slate, core, belt, turboBelt, wood, water, awning, cobble };
}
