import * as THREE from 'three';

export const DEFAULT_SLOTS = 8;
export const DEFAULT_RADIUS = 17;

export function getSlotPosition(slotIndex, slotCount = DEFAULT_SLOTS, courtyardRadius = DEFAULT_RADIUS) {
  const n = Math.max(DEFAULT_SLOTS, Number(slotCount) || DEFAULT_SLOTS);
  const r = Math.max(DEFAULT_RADIUS, Number(courtyardRadius) || DEFAULT_RADIUS);
  const angle = ((slotIndex % n) / n) * Math.PI * 2;
  const doorR = r - 1.6;
  const insideR = r + 2.4;
  return {
    angle,
    courtyardRadius: r,
    slotCount: n,
    doorX: Math.cos(angle) * doorR,
    doorZ: Math.sin(angle) * doorR,
    insideX: Math.cos(angle) * insideR,
    insideZ: Math.sin(angle) * insideR,
    // Yaw facing from inside cave outward toward courtyard center (0,0)
    outwardYaw: Math.atan2(Math.cos(angle), Math.sin(angle))
  };
}

export const RESOURCE_POSITIONS = {
  // Prehistoric
  oasis: { x: 0, z: 0, radius: 4.9 },
  'tree-1': { x: 0, z: -10.5, radius: 3.4 },
  'tree-2': { x: 10, z: 4.5, radius: 3.4 },
  'tree-3': { x: -10, z: -3.5, radius: 3.4 },
  'carcass-1': { x: -7.5, z: 9, radius: 3.4 },

  // Modern
  'barrel-1': { x: -9.5, z: -9.5, radius: 2.8 },
  'barrel-2': { x: 9.5, z: -9.5, radius: 2.8 },
  'barrel-3': { x: -9.5, z: 9.5, radius: 2.8 },
  'barrel-4': { x: 9.5, z: 9.5, radius: 2.8 }
};

export const MODERN_ZONES = {
  shop: { x: 0, z: -10.5, radius: 3.8 },
  depot: { x: -10.5, z: 1, radius: 3.5 },
  dropoff: { x: 10.5, z: 1, radius: 3.5 }
};

// ---------- Procedural Realistic Textures (cached once) ----------
let _texCache = null;

function makeCanvasTex(size, drawFn, repeat = 1, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  drawFn(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getTextures() {
  if (_texCache) return _texCache;

  // Stratified canyon rock
  const rockTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#6f655a';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 6) {
      const shade = 88 + Math.floor(Math.sin(y * 0.14) * 16 + (Math.random() - 0.5) * 20);
      ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade - 6})`;
      ctx.fillRect(0, y, s, 6);
    }
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const w = 2 + Math.random() * 14;
      const h = 1 + Math.random() * 4;
      const dark = Math.random() > 0.45;
      ctx.fillStyle = dark ? 'rgba(35,30,24,0.22)' : 'rgba(180,168,148,0.18)';
      ctx.fillRect(x, y, w, h);
    }
    // Subtle moss flecks
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = 'rgba(72,96,52,0.22)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 2 + Math.random() * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2, true);

  const rockBump = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      const v = 50 + Math.floor(Math.random() * 155);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 3 + Math.random() * 16, 2 + Math.random() * 5);
    }
  }, 2, false);

  // Earthy canyon soil + grass grain
  const groundPreTex = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#8c7a52';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 10 + Math.random() * 32;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const isGrass = Math.random() > 0.55;
      g.addColorStop(0, isGrass ? 'rgba(84,116,58,0.34)' : 'rgba(116,96,62,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 3500; i++) {
      const v = Math.random();
      ctx.fillStyle = v > 0.5 ? 'rgba(55,46,32,0.22)' : 'rgba(195,176,132,0.2)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  }, 7, true);

  // Bark
  const barkTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 5) {
      const v = 55 + Math.floor(Math.random() * 38);
      ctx.fillStyle = `rgb(${v + 24}, ${v + 8}, ${v - 8})`;
      ctx.fillRect(x, 0, 4, s);
    }
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = 'rgba(25,15,8,0.3)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 10 + Math.random() * 24);
    }
  }, 2, true);

  // Water ripples bump
  const waterBump = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const rx = 12 + Math.random() * 26;
      const ry = 4 + Math.random() * 10;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(40,40,40,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, 3, false);

  // Asphalt
  const asphaltTex = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#383e48';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 5500; i++) {
      const c = 40 + Math.floor(Math.random() * 48);
      ctx.fillStyle = `rgb(${c},${c + 2},${c + 6})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(20,24,30,0.22)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 8 + Math.random() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 8, true);

  // Brick facade
  const brickTex = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#9b8f84'; // mortar
    ctx.fillRect(0, 0, s, s);
    const bh = 16;
    const bw = 38;
    for (let row = 0; row < s / bh; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < s / bw + 1; col++) {
        const r = 135 + Math.floor(Math.random() * 34);
        const g = 72 + Math.floor(Math.random() * 22);
        const b = 56 + Math.floor(Math.random() * 18);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 3, bh - 3);
      }
    }
  }, 2, true);

  _texCache = { rockTex, rockBump, groundPreTex, barkTex, waterBump, asphaltTex, brickTex };
  return _texCache;
}

function makeSkyDome(topHex, midHex, botHex) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.55, midHex);
  grad.addColorStop(0.82, botHex);
  grad.addColorStop(1.0, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(145, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false, fog: false })
  );
}

function makeWoodSignboard(nameText, subText = '', accentHex = '#f59e0b') {
  const g = new THREE.Group();

  // High-contrast wood plank canvas texture
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');

  // Warm wood base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 176);
  grad.addColorStop(0, '#9a6534');
  grad.addColorStop(0.5, '#7c4d24');
  grad.addColorStop(1, '#633b19');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 176);

  // Wood grain streaks & horizontal plank seam
  for (let y = 0; y < 176; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(42,22,8,0.16)' : 'rgba(235,195,140,0.08)';
    ctx.fillRect(0, y, 640, 2);
  }
  ctx.fillStyle = 'rgba(30,15,5,0.38)';
  ctx.fillRect(0, 86, 640, 3);

  // Corner iron nail heads
  ctx.fillStyle = '#292524';
  for (const [nx, ny] of [[28, 28], [612, 28], [28, 148], [612, 148]]) {
    ctx.beginPath();
    ctx.arc(nx, ny, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bold, super legible player name with carved shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cleanName = String(nameText || 'Hráč').slice(0, 20);
  ctx.font = 'bold 58px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(20,10,4,0.85)';
  ctx.fillText(cleanName, 323, subText ? 71 : 91);
  ctx.fillStyle = '#fffdf5';
  ctx.fillText(cleanName, 320, subText ? 68 : 88);

  if (subText) {
    ctx.font = 'bold 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillStyle = 'rgba(20,10,4,0.8)';
    ctx.fillText(String(subText).slice(0, 26), 322, 132);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(String(subText).slice(0, 26), 320, 130);
  }

  const faceTex = new THREE.CanvasTexture(canvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  const woodSideMat = new THREE.MeshStandardMaterial({ color: 0x5c3618, roughness: 0.9 });
  const frontFaceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: 0xffffff,
    emissiveMap: faceTex,
    emissiveIntensity: 0.28,
    roughness: 0.78
  });

  // 3D wooden board (front face is +Z pointing into courtyard)
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.98, 0.16),
    [woodSideMat, woodSideMat, woodSideMat, woodSideMat, frontFaceMat, woodSideMat]
  );
  board.castShadow = true;
  g.add(board);

  // Two sturdy wooden support posts anchored into the cave roof
  const postMat = new THREE.MeshStandardMaterial({ color: 0x4b2b12, roughness: 0.92 });
  for (const px of [-1.25, 1.25]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 7), postMat);
    post.position.set(px, -1.55, -0.04);
    post.castShadow = true;
    g.add(post);
  }

  return g;
}

function makeIconSprite(icon, ringHex = '#38bdf8', empty = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = empty ? 'rgba(30, 41, 59, 0.55)' : 'rgba(15, 23, 42, 0.68)';
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = empty ? 'rgba(239, 68, 68, 0.65)' : ringHex;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.globalAlpha = empty ? 0.55 : 1;
  ctx.font = '56px -apple-system, BlinkMacSystemFont, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(1.15, 1.15, 1);
  return spr;
}

function makeLabelSprite(text, borderHex = '#38bdf8', bgHex = 'rgba(15,23,42,0.85)') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 96, 20);
  ctx.fill();
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 32px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text).slice(0, 30), 256, 56);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  spr.scale.set(3.4, 0.75, 1);
  return spr;
}

export class SurvivalWorld {
  constructor(scene) {
    this.scene = scene;
    this.era = 'prehistoric';
    this.slotCount = DEFAULT_SLOTS;
    this.courtyardRadius = DEFAULT_RADIUS;
    this.worldGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);
    this.zones = [];
    this.waterMesh = null;
    this.beacons = [];
    this.clouds = [];
    this.flames = [];
    this.torchLights = [];
    this.ambientFlies = [];
    this.dwellingsBySlot = new Map();
    this.circleColliders = [];
    this.worldIconMarkers = [];
    this.dynamicIconMarkers = [];
    this._lastVisTime = performance.now();
  }

  buildEra(era, snapshot, myEmail) {
    this.era = era === 'modern' ? 'modern' : 'prehistoric';
    this.slotCount = Math.max(DEFAULT_SLOTS, Number(snapshot?.slotCount) || DEFAULT_SLOTS);
    this.courtyardRadius = Math.max(DEFAULT_RADIUS, Number(snapshot?.courtyardRadius) || DEFAULT_RADIUS);
    this.rebuildBase();
    this.updateDynamic(snapshot, myEmail);
  }

  rebuildBase() {
    this.clearGroup(this.worldGroup);
    this.clouds = [];
    this.waterMesh = null;
    this.ambientFlies = [];
    this.worldIconMarkers = [];

    if (this.era === 'prehistoric') {
      this.scene.background = new THREE.Color(0x9ecae8);
      this.scene.fog = new THREE.FogExp2(0xc9d9d4, 0.0085);
      this.worldGroup.add(makeSkyDome('#2b6cb0', '#8ec5e8', '#f6d5a6'));
      this.buildPrehistoricBase();
    } else {
      this.scene.background = new THREE.Color(0x6e8fb5);
      this.scene.fog = new THREE.FogExp2(0x88a0b8, 0.009);
      this.worldGroup.add(makeSkyDome('#1e3a5f', '#6b8eb8', '#d7b89c'));
      this.buildModernBase();
    }
    this.buildClouds();
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  buildClouds() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfffaf2,
      roughness: 0.96,
      transparent: true,
      opacity: 0.88
    });
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      for (let p = 0; p < 4; p++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(2.4 + (p % 2) * 1.1, 10, 8), mat);
        m.position.set((p - 1.5) * 2.3, (p % 2) * 0.6, (p % 3 - 1) * 0.8);
        m.scale.set(1.5, 0.48, 1.05);
        g.add(m);
      }
      g.position.set((i - 6) * 16, 26 + (i % 3) * 5, -45 + (i % 4) * 28);
      this.worldGroup.add(g);
      this.clouds.push(g);
    }
  }

  buildPrehistoricBase() {
    const tex = getTextures();
    const R = this.courtyardRadius;

    // Ground terrain
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(R + 28, 64),
      new THREE.MeshStandardMaterial({
        map: tex.groundPreTex,
        bumpMap: tex.rockBump,
        bumpScale: 0.08,
        roughness: 0.94
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Lush mossy oasis grass bank
    const oasisGrass = new THREE.Mesh(
      new THREE.CircleGeometry(8.2, 40),
      new THREE.MeshStandardMaterial({ color: 0x457d3b, roughness: 0.92 })
    );
    oasisGrass.rotation.x = -Math.PI / 2;
    oasisGrass.position.y = 0.02;
    oasisGrass.receiveShadow = true;
    this.worldGroup.add(oasisGrass);

    // Wet pebble shore ring
    const shore = new THREE.Mesh(
      new THREE.RingGeometry(3.8, 5.1, 36),
      new THREE.MeshStandardMaterial({
        map: tex.rockTex,
        color: 0x9e9585,
        roughness: 0.65
      })
    );
    shore.rotation.x = -Math.PI / 2;
    shore.position.y = 0.035;
    shore.receiveShadow = true;
    this.worldGroup.add(shore);

    // Reflective physical oasis water
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(4.15, 40),
      new THREE.MeshPhysicalMaterial({
        color: 0x0b9bb8,
        emissive: 0x043d52,
        emissiveIntensity: 0.18,
        roughness: 0.09,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        bumpMap: tex.waterBump,
        bumpScale: 0.06,
        transparent: true,
        opacity: 0.92
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.06;
    water.receiveShadow = true;
    this.worldGroup.add(water);
    this.waterMesh = water;

    // Smooth river rocks & reeds around oasis
    const stoneMat = new THREE.MeshStandardMaterial({
      map: tex.rockTex,
      bumpMap: tex.rockBump,
      bumpScale: 0.15,
      roughness: 0.85
    });
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.8 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dist = 4.15 + (i % 3) * 0.35;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.14, 1), stoneMat);
      rock.position.set(Math.cos(a) * dist, 0.14, Math.sin(a) * dist);
      rock.scale.set(1.25, 0.55, 1.0);
      rock.rotation.y = a;
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.worldGroup.add(rock);

      if (i % 2 === 0) {
        for (let k = 0; k < 3; k++) {
          const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.0 + k * 0.25, 5), reedMat);
          reed.position.set(
            Math.cos(a + k * 0.06) * (dist + 0.35),
            0.55,
            Math.sin(a + k * 0.06) * (dist + 0.35)
          );
          reed.rotation.z = (k - 1) * 0.12;
          this.worldGroup.add(reed);
        }
      }
    }

    // Realistic curved palm trees around oasis
    const trunkMat = new THREE.MeshStandardMaterial({ map: tex.barkTex, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2c, roughness: 0.78, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.55;
      const px = Math.cos(a) * 5.6;
      const pz = Math.sin(a) * 5.6;
      const palm = new THREE.Group();
      palm.position.set(px, 0, pz);
      let topX = 0;
      let topY = 0;
      for (let seg = 0; seg < 6; seg++) {
        const sMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2 - seg * 0.015, 0.23 - seg * 0.015, 0.95, 8),
          trunkMat
        );
        const lean = seg * 0.11;
        sMesh.position.set(lean * 0.5, seg * 0.85 + 0.45, 0);
        sMesh.rotation.z = -0.07 * seg;
        sMesh.castShadow = true;
        palm.add(sMesh);
        topX = lean * 0.65;
        topY = seg * 0.85 + 0.9;
      }
      for (let f = 0; f < 7; f++) {
        const fa = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.8, 5), leafMat);
        frond.scale.set(0.75, 1, 0.22);
        frond.position.set(topX + Math.cos(fa) * 1.15, topY - 0.15, Math.sin(fa) * 1.15);
        frond.rotation.z = Math.PI / 2.6;
        frond.rotation.y = -fa;
        frond.castShadow = true;
        palm.add(frond);
      }
      palm.rotation.y = a;
      this.worldGroup.add(palm);
    }

    // Scattered natural grass tufts & pebbles across the courtyard
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f7d3a, roughness: 0.9, side: THREE.DoubleSide });
    for (let i = 0; i < 70; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const rad = 6.2 + ((i * 7.13) % Math.max(4, R - 8.5));
      const gx = Math.cos(a) * rad;
      const gz = Math.sin(a) * rad;
      const tuft = new THREE.Group();
      tuft.position.set(gx, 0, gz);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42 + (i % 3) * 0.12, 4), grassMat);
        blade.position.set((b - 1) * 0.1, 0.2, (b % 2) * 0.08);
        blade.rotation.z = (b - 1) * 0.22;
        tuft.add(blade);
      }
      this.worldGroup.add(tuft);
    }

    // Sculpted layered rocky canyon cliffs behind the expanding ring of caves
    const cliffMat = new THREE.MeshStandardMaterial({
      map: tex.rockTex,
      bumpMap: tex.rockBump,
      bumpScale: 0.35,
      color: 0x8e8070,
      roughness: 0.96
    });
    const cliffCount = Math.max(24, Math.ceil(this.slotCount * 2.4));
    for (let i = 0; i < cliffCount; i++) {
      const a = (i / cliffCount) * Math.PI * 2;
      const cr = R + 6.8 + (i % 3) * 1.4;
      const h = 6.5 + (i % 5) * 2.1;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8 + (i % 3) * 0.7, 1), cliffMat);
      rock.position.set(Math.cos(a) * cr, h * 0.42, Math.sin(a) * cr);
      rock.scale.set(1.25, h / 4.2, 1.15);
      rock.rotation.set((i % 3) * 0.12, a, (i % 2) * 0.1);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.worldGroup.add(rock);
    }
  }

  buildModernBase() {
    const tex = getTextures();
    const R = this.courtyardRadius;

    // Weathered asphalt courtyard
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(R + 24, 64),
      new THREE.MeshStandardMaterial({
        map: tex.asphaltTex,
        roughness: 0.88,
        metalness: 0.05
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Concrete sidewalk promenade ring around the apartments
    const sidewalk = new THREE.Mesh(
      new THREE.RingGeometry(R - 4.2, R + 6, 64),
      new THREE.MeshStandardMaterial({ color: 0x9aa3ae, roughness: 0.85 })
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.y = 0.025;
    sidewalk.receiveShadow = true;
    this.worldGroup.add(sidewalk);

    // Central plaza medallion
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 36),
      new THREE.MeshStandardMaterial({ color: 0x6c7582, roughness: 0.82 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    this.worldGroup.add(plaza);

    // Detailed Shop stall
    const shopPos = MODERN_ZONES.shop;
    const shopG = new THREE.Group();
    shopG.position.set(shopPos.x, 0, shopPos.z);
    const shopBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 3.2, 3.4),
      new THREE.MeshStandardMaterial({ map: tex.brickTex, roughness: 0.82 })
    );
    shopBody.position.y = 1.6;
    shopBody.castShadow = true;
    shopBody.receiveShadow = true;
    shopG.add(shopBody);

    const shopCounter = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 1.05, 0.9),
      new THREE.MeshStandardMaterial({ map: tex.barkTex, color: 0x9a6b3d, roughness: 0.7 })
    );
    shopCounter.position.set(0, 0.52, 1.9);
    shopCounter.castShadow = true;
    shopG.add(shopCounter);

    // Striped canopy
    for (let s = 0; s < 6; s++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.14, 2.2),
        new THREE.MeshStandardMaterial({ color: s % 2 === 0 ? 0xdc2626 : 0xf8fafc, roughness: 0.7 })
      );
      stripe.position.set(-2.38 + s * 0.95, 2.95, 2.1);
      stripe.rotation.x = 0.22;
      stripe.castShadow = true;
      shopG.add(stripe);
    }
    const shopLight = new THREE.PointLight(0xffdfb0, 1.4, 11);
    shopLight.position.set(0, 2.6, 2.4);
    shopG.add(shopLight);

    const shopLbl = makeIconSprite('🏪', '#f59e0b');
    shopLbl.position.set(0, 4.2, 0);
    shopG.add(shopLbl);
    this.worldIconMarkers.push({ sprite: shopLbl, wx: shopPos.x, wz: shopPos.z, seenSec: 0, baseScale: 1.25 });
    this.worldGroup.add(shopG);

    // Cargo Depot (Job pickup)
    const depPos = MODERN_ZONES.depot;
    const depG = new THREE.Group();
    depG.position.set(depPos.x, 0, depPos.z);
    const depPad = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.14, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85 })
    );
    depPad.position.y = 0.07;
    depPad.receiveShadow = true;
    depG.add(depPad);
    const crateMat = new THREE.MeshStandardMaterial({ map: tex.barkTex, color: 0xb9854c, roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.05), crateMat);
      c.position.set((i % 2) * 1.25 - 0.65, 0.66 + Math.floor(i / 2) * 1.06, -0.35 + (i % 2) * 0.35);
      c.castShadow = true;
      depG.add(c);
    }
    const depLbl = makeIconSprite('📦', '#38bdf8');
    depLbl.position.set(0, 3.2, 0);
    depG.add(depLbl);
    this.worldIconMarkers.push({ sprite: depLbl, wx: depPos.x, wz: depPos.z, seenSec: 0, baseScale: 1.15 });
    this.worldGroup.add(depG);

    // Cargo Drop-off
    const drPos = MODERN_ZONES.dropoff;
    const drG = new THREE.Group();
    drG.position.set(drPos.x, 0, drPos.z);
    const drPad = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.14, 4.4),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.78 })
    );
    drPad.position.y = 0.07;
    drPad.receiveShadow = true;
    drG.add(drPad);
    const drLbl = makeIconSprite('🏁', '#facc15');
    drLbl.position.set(0, 3.1, 0);
    drG.add(drLbl);
    this.worldIconMarkers.push({ sprite: drLbl, wx: drPos.x, wz: drPos.z, seenSec: 0, baseScale: 1.15 });
    this.worldGroup.add(drG);

    // Streetlamps with warm point lights around the courtyard
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.5 });
    const lampCount = Math.max(6, Math.min(14, Math.floor(this.slotCount / 1.5)));
    for (let i = 0; i < lampCount; i++) {
      const a = (i / lampCount) * Math.PI * 2 + 0.25;
      const lr = R - 5.2;
      const lamp = new THREE.Group();
      lamp.position.set(Math.cos(a) * lr, 0, Math.sin(a) * lr);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.6, 8), poleMat);
      pole.position.y = 2.3;
      pole.castShadow = true;
      lamp.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), bulbMat);
      bulb.position.y = 4.7;
      lamp.add(bulb);
      if (i % 2 === 0) {
        const pt = new THREE.PointLight(0xffe7b8, 0.9, 13);
        pt.position.y = 4.4;
        lamp.add(pt);
      }
      this.worldGroup.add(lamp);
    }
  }

  updateDynamic(snapshot, myEmail) {
    if (!snapshot) return;

    // Dynamically expand courtyard ring when new players join!
    const nextSlots = Math.max(DEFAULT_SLOTS, Number(snapshot.slotCount) || DEFAULT_SLOTS);
    const nextRadius = Math.max(DEFAULT_RADIUS, Number(snapshot.courtyardRadius) || DEFAULT_RADIUS);
    if (nextSlots !== this.slotCount || Math.abs(nextRadius - this.courtyardRadius) > 0.25) {
      this.slotCount = nextSlots;
      this.courtyardRadius = nextRadius;
      this.rebuildBase();
    }

    this.clearGroup(this.dynamicGroup);
    this.zones = [];
    this.beacons = [];
    this.flames = [];
    this.torchLights = [];
    this.dwellingLabels = [];
    this.dynamicIconMarkers = [];
    this.dwellingsBySlot = new Map();
    this.circleColliders = [];

    // Static courtyard obstacle colliders (oasis pond, trees, carcass, shop, depot, barrels)
    if (this.era === 'prehistoric') {
      this.circleColliders.push({ x: 0, z: 0, r: 3.9 }); // oasis pond water
      this.circleColliders.push({ x: RESOURCE_POSITIONS['tree-1'].x, z: RESOURCE_POSITIONS['tree-1'].z, r: 0.7 });
      this.circleColliders.push({ x: RESOURCE_POSITIONS['tree-2'].x, z: RESOURCE_POSITIONS['tree-2'].z, r: 0.7 });
      this.circleColliders.push({ x: RESOURCE_POSITIONS['tree-3'].x, z: RESOURCE_POSITIONS['tree-3'].z, r: 0.7 });
      this.circleColliders.push({ x: RESOURCE_POSITIONS['carcass-1'].x, z: RESOURCE_POSITIONS['carcass-1'].z, r: 1.0 });
    } else {
      this.circleColliders.push({ x: MODERN_ZONES.shop.x, z: MODERN_ZONES.shop.z, r: 2.35 });
      this.circleColliders.push({ x: MODERN_ZONES.depot.x, z: MODERN_ZONES.depot.z, r: 1.25 });
      for (const bid of ['barrel-1', 'barrel-2', 'barrel-3', 'barrel-4']) {
        this.circleColliders.push({ x: RESOURCE_POSITIONS[bid].x, z: RESOURCE_POSITIONS[bid].z, r: 0.65 });
      }
    }

    const dwellingBySlot = new Map();
    for (const d of snapshot.dwellings || []) {
      dwellingBySlot.set(d.slotIndex, d);
      this.dwellingsBySlot.set(d.slotIndex, d);
    }

    for (let slot = 0; slot < this.slotCount; slot++) {
      const occupant = dwellingBySlot.get(slot) || null;
      this.buildDwelling(slot, occupant, myEmail);
    }

    // Build resource nodes for current era
    for (const node of snapshot.resources || []) {
      const pos = RESOURCE_POSITIONS[node.id];
      if (!pos) continue;
      this.buildResourceNode(node, pos);
      this.zones.push({
        id: node.id,
        type: 'resource',
        node,
        x: pos.x,
        z: pos.z,
        radius: pos.radius
      });
    }

    // Add Modern static interactive zones
    if (this.era === 'modern') {
      this.zones.push({ id: 'shop', type: 'shop', ...MODERN_ZONES.shop });
      this.zones.push({ id: 'depot', type: 'depot', ...MODERN_ZONES.depot });
      this.zones.push({ id: 'dropoff', type: 'dropoff', ...MODERN_ZONES.dropoff });
    }
  }

  buildDwelling(slotIndex, occupant, myEmail) {
    const tex = getTextures();
    const pos = getSlotPosition(slotIndex, this.slotCount, this.courtyardRadius);
    const g = new THREE.Group();
    const r = this.courtyardRadius;
    g.position.set(Math.cos(pos.angle) * (r + 1.5), 0, Math.sin(pos.angle) * (r + 1.5));
    g.rotation.y = Math.atan2(-Math.cos(pos.angle), -Math.sin(pos.angle));

    const isMine = occupant && myEmail && occupant.ownerEmail === myEmail;
    const isSealed = Boolean(occupant?.caveSealed);

    if (this.era === 'prehistoric') {
      const rockMat = new THREE.MeshStandardMaterial({
        map: tex.rockTex,
        bumpMap: tex.rockBump,
        bumpScale: 0.25,
        color: isMine ? 0xbca686 : 0xa09282,
        roughness: 0.9
      });
      const innerRockMat = new THREE.MeshStandardMaterial({
        map: tex.rockTex,
        bumpMap: tex.rockBump,
        bumpScale: 0.22,
        color: 0x9b8873,
        roughness: 0.92
      });

      // Sculpted rocky cave mouth pillars & arch
      const leftPillar = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), rockMat);
      leftPillar.position.set(-2.15, 1.5, 0.35);
      leftPillar.scale.set(0.82, 1.45, 1.25);
      leftPillar.castShadow = true;
      leftPillar.receiveShadow = true;
      g.add(leftPillar);

      const rightPillar = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 1), rockMat);
      rightPillar.position.set(2.15, 1.5, 0.35);
      rightPillar.scale.set(0.82, 1.45, 1.25);
      rightPillar.castShadow = true;
      rightPillar.receiveShadow = true;
      g.add(rightPillar);

      const archTop = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), rockMat);
      archTop.position.set(0, 3.65, 0.1);
      archTop.scale.set(1.5, 0.72, 1.55);
      archTop.castShadow = true;
      archTop.receiveShadow = true;
      g.add(archTop);

      // Hollow walkable cave interior (left wall, right wall, back wall, ceiling, floor)
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 4.4), innerRockMat);
      wallL.position.set(-1.95, 1.6, -1.2);
      wallL.receiveShadow = true;
      g.add(wallL);

      const wallR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 4.4), innerRockMat);
      wallR.position.set(1.95, 1.6, -1.2);
      wallR.receiveShadow = true;
      g.add(wallR);

      const wallBack = new THREE.Mesh(new THREE.BoxGeometry(4.3, 3.2, 0.5), innerRockMat);
      wallBack.position.set(0, 1.6, -3.35);
      wallBack.receiveShadow = true;
      g.add(wallBack);

      const ceiling = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.5, 4.5), innerRockMat);
      ceiling.position.set(0, 3.25, -1.2);
      g.add(ceiling);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 4.4),
        new THREE.MeshStandardMaterial({ map: tex.rockTex, color: 0x8a7966, roughness: 0.92 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0.03, -1.2);
      floor.receiveShadow = true;
      g.add(floor);

      // Rolling boulder door + glowing interior wall torch!
      if (occupant) {
        const boulder = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.5, 1),
          new THREE.MeshStandardMaterial({
            map: tex.rockTex,
            bumpMap: tex.rockBump,
            bumpScale: 0.35,
            color: isSealed ? 0x766d62 : 0x5c554d,
            roughness: 0.95
          })
        );
        boulder.scale.set(1.16, 1.0, 0.72);
        boulder.position.set(isSealed ? 0 : 2.55, 1.28, isSealed ? 1.05 : 1.9);
        boulder.rotation.set(0.3, isSealed ? 0.2 : 1.3, 0.15);
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        g.add(boulder);

        // Interior wall torch (always illuminates sealed cave warmly!)
        const torchG = new THREE.Group();
        torchG.position.set(1.58, 1.65, -0.75);
        const stick = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.03, 0.65, 6),
          new THREE.MeshStandardMaterial({ map: tex.barkTex, color: 0x4a2e18, roughness: 0.9 })
        );
        stick.rotation.z = 0.38;
        torchG.add(stick);

        const ember = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 7, 7),
          new THREE.MeshStandardMaterial({ color: 0xff6b00, emissive: 0xff4500, emissiveIntensity: 2.0 })
        );
        ember.position.set(-0.12, 0.28, 0);
        torchG.add(ember);

        const tFlame = new THREE.Mesh(
          new THREE.ConeGeometry(0.095, 0.28, 6),
          new THREE.MeshStandardMaterial({
            color: 0xffc145,
            emissive: 0xff7700,
            emissiveIntensity: 2.4,
            transparent: true,
            opacity: 0.94
          })
        );
        tFlame.position.set(-0.13, 0.44, 0);
        torchG.add(tFlame);
        this.flames.push(tFlame);

        // Warm flickering torch point light inside the cave (brighter so sealed cave is clearly lit!)
        if (isMine || slotIndex < 8) {
          const tLight = new THREE.PointLight(0xffb259, isMine ? 4.4 : 2.6, 12.0, 1.35);
          tLight.position.set(-0.28, 0.48, 0);
          torchG.add(tLight);
          this.torchLights.push({ light: tLight, base: isMine ? 4.4 : 2.6, phase: slotIndex * 1.7 });
        }
        g.add(torchG);

        // Warm flickering campfire outside entrance
        const fireG = new THREE.Group();
        fireG.position.set(-1.55, 0, 2.25);
        const logMat = new THREE.MeshStandardMaterial({ map: tex.barkTex, color: 0x3f2818, roughness: 0.95 });
        for (let l = 0; l < 3; l++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.65, 6), logMat);
          log.position.y = 0.07;
          log.rotation.z = Math.PI / 2;
          log.rotation.y = (l / 3) * Math.PI;
          fireG.add(log);
        }
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.48, 6),
          new THREE.MeshStandardMaterial({
            color: 0xff8c1a,
            emissive: 0xff5500,
            emissiveIntensity: 1.8,
            transparent: true,
            opacity: 0.9
          })
        );
        flame.position.y = 0.32;
        fireG.add(flame);
        this.flames.push(flame);
        g.add(fireG);
      }
    } else {
      // Modern brick & glass apartment bay with hollow interior + warm interior light
      const wallMat = new THREE.MeshStandardMaterial({
        map: tex.brickTex,
        color: isMine ? 0xd8c3b2 : 0xc0b8b0,
        roughness: 0.78
      });
      const innerAptMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd5, roughness: 0.85 });

      // Front left & right facade walls leaving a real walk-in doorway
      const frontL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.4, 0.35), wallMat);
      frontL.position.set(-1.85, 2.7, 1.3);
      frontL.castShadow = true;
      g.add(frontL);
      const frontR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.4, 0.35), wallMat);
      frontR.position.set(1.85, 2.7, 1.3);
      frontR.castShadow = true;
      g.add(frontR);
      const frontTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.85, 0.35), wallMat);
      frontTop.position.set(0, 3.98, 1.3);
      g.add(frontTop);

      // Hollow apartment room walls, back, ceiling & floor
      const aptL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.4, 4.4), wallMat);
      aptL.position.set(-2.65, 2.7, -0.8);
      g.add(aptL);
      const aptR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.4, 4.4), wallMat);
      aptR.position.set(2.65, 2.7, -0.8);
      g.add(aptR);
      const aptBack = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.4, 0.4), innerAptMat);
      aptBack.position.set(0, 2.7, -3.1);
      g.add(aptBack);
      const aptCeil = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 4.5), innerAptMat);
      aptCeil.position.set(0, 3.05, -0.85);
      g.add(aptCeil);
      const aptFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(5.1, 4.4),
        new THREE.MeshStandardMaterial({ color: 0x8d6e53, roughness: 0.78 })
      );
      aptFloor.rotation.x = -Math.PI / 2;
      aptFloor.position.set(0, 0.03, -0.85);
      g.add(aptFloor);

      if (occupant && (isMine || slotIndex < 8)) {
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffd27d, emissiveIntensity: 2.0 })
        );
        bulb.position.set(0, 2.8, -0.9);
        g.add(bulb);
        const aptLight = new THREE.PointLight(0xffdfb0, isMine ? 2.8 : 1.5, 9.0, 1.5);
        aptLight.position.set(0, 2.65, -0.9);
        g.add(aptLight);
      }

      // Concrete cornice & roof
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7, metalness: 0.25 });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.35, 4.6), trimMat);
      roof.position.set(0, 5.5, -0.85);
      g.add(roof);

      // Lit glass window on 2nd floor
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 1.3, 0.14),
        new THREE.MeshStandardMaterial({
          color: occupant ? 0xfef3c7 : 0x334155,
          emissive: occupant ? 0xf59e0b : 0x000000,
          emissiveIntensity: occupant ? 0.55 : 0,
          roughness: 0.18,
          metalness: 0.45
        })
      );
      win.position.set(0, 3.9, 1.5);
      g.add(win);

      // Apartment steel door (closed when sealed, swung open when unsealed)
      const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 2.55, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
      );
      doorFrame.position.set(0, 1.28, 1.48);
      g.add(doorFrame);

      const doorPivot = new THREE.Group();
      doorPivot.position.set(-0.78, 1.25, 1.54);
      doorPivot.rotation.y = occupant && !isSealed ? -1.25 : 0;
      const doorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 2.38, 0.1),
        new THREE.MeshStandardMaterial({
          color: isMine ? 0x0ea5e9 : occupant ? 0x475569 : 0x334155,
          roughness: 0.45,
          metalness: 0.35
        })
      );
      doorPanel.position.x = 0.78;
      doorPivot.add(doorPanel);
      g.add(doorPivot);
    }

    if (occupant) {
      const sign = makeWoodSignboard(occupant.characterName, `Deň ${Math.floor(occupant.daysSurvived || 0) + 1}`);
      sign.position.set(0, this.era === 'prehistoric' ? 6.35 : 7.1, 1.95);
      g.add(sign);
      this.dwellingLabels.push({
        sprite: sign,
        slotIndex,
        wx: Math.cos(pos.angle) * (r + 0.05),
        wz: Math.sin(pos.angle) * (r + 0.05)
      });

      // Distress beacon for 3B friend rescue
      if (occupant.status === 'critical' || occupant.status === 'warning') {
        const bMat = new THREE.MeshStandardMaterial({
          color: occupant.status === 'critical' ? 0xef4444 : 0xf59e0b,
          emissive: occupant.status === 'critical' ? 0xdc2626 : 0xd97706,
          emissiveIntensity: 1.0,
          transparent: true,
          opacity: 0.85
        });
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), bMat);
        beacon.position.set(0, this.era === 'prehistoric' ? 5.65 : 7.0, 1.4);
        g.add(beacon);
        this.beacons.push(beacon);
      }

      // Interactive zone centered at cave mouth so it's reachable both inside & outside!
      this.zones.push({
        id: `dwelling-${slotIndex}`,
        type: 'dwelling',
        dwelling: occupant,
        isMine,
        x: Math.cos(pos.angle) * (r + 0.3),
        z: Math.sin(pos.angle) * (r + 0.3),
        radius: 4.8
      });
    }

    this.dynamicGroup.add(g);
  }

  buildResourceNode(node, pos) {
    const tex = getTextures();
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    const empty = node.count <= 0;

    if (node.id === 'oasis') {
      const lbl = makeIconSprite('💧', '#06b6d4', empty);
      lbl.position.set(0, 2.55, 0);
      g.add(lbl);
      this.dynamicIconMarkers.push({ sprite: lbl, wx: pos.x, wz: pos.z, seenSec: 0, baseScale: 1.2 });
    } else if (node.id.startsWith('tree-')) {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.48, 3.3, 10),
        new THREE.MeshStandardMaterial({ map: tex.barkTex, roughness: 0.92 })
      );
      trunk.position.y = 1.65;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      g.add(trunk);

      // Multi-clustered realistic canopy
      const crownMat = new THREE.MeshStandardMaterial({
        color: empty ? 0x6b7a4a : 0x2d6a2d,
        roughness: 0.88
      });
      const puffs = [
        [0, 3.9, 0, 1.75],
        [-1.0, 3.4, 0.6, 1.25],
        [1.0, 3.5, -0.5, 1.25],
        [0.4, 3.5, 0.95, 1.15],
        [-0.5, 3.6, -0.95, 1.15]
      ];
      for (const [cx, cy, cz, cr] of puffs) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(cr, 1), crownMat);
        puff.position.set(cx, cy, cz);
        puff.castShadow = true;
        puff.receiveShadow = true;
        g.add(puff);
      }

      // Hanging ripe fruits matching remaining stock
      const fruitMat = new THREE.MeshStandardMaterial({
        color: 0xea3c2f,
        emissive: 0x5c1108,
        emissiveIntensity: 0.25,
        roughness: 0.35
      });
      for (let i = 0; i < node.count; i++) {
        const a = (i / Math.max(1, node.max)) * Math.PI * 2;
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), fruitMat);
        fr.position.set(Math.cos(a) * 1.35, 3.05 + (i % 2) * 0.45, Math.sin(a) * 1.35);
        g.add(fr);
      }
      const lbl = makeIconSprite('🍎', '#22c55e', empty);
      lbl.position.set(0, 5.7, 0);
      g.add(lbl);
      this.dynamicIconMarkers.push({ sprite: lbl, wx: pos.x, wz: pos.z, seenSec: 0, baseScale: 1.15 });
    } else if (node.id.startsWith('carcass')) {
      const boneMat = new THREE.MeshStandardMaterial({ color: 0xe7dec8, roughness: 0.72 });
      const meatMat = new THREE.MeshStandardMaterial({ color: empty ? 0x6b5c4c : 0x8f2828, roughness: 0.78 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.3, 6, 10), meatMat);
      body.rotation.z = Math.PI / 2;
      body.position.y = 0.45;
      body.castShadow = true;
      g.add(body);
      for (let i = -2; i <= 2; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 6, 10, Math.PI), boneMat);
        rib.position.set(i * 0.3, 0.55, 0);
        rib.rotation.y = Math.PI / 2;
        g.add(rib);
      }
      // Ambient tiny flies buzzing over the carcass
      if (!empty) {
        const flyMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
        for (let f = 0; f < 4; f++) {
          const fly = new THREE.Mesh(new THREE.SphereGeometry(0.035, 5, 5), flyMat);
          fly.position.set(0, 1.15, 0);
          g.add(fly);
          this.ambientFlies.push({ mesh: fly, phase: f * 1.6, radius: 0.55 + (f % 2) * 0.25 });
        }
      }
      const lbl = makeIconSprite('🦴', '#f97316', empty);
      lbl.position.set(0, 2.2, 0);
      g.add(lbl);
      this.dynamicIconMarkers.push({ sprite: lbl, wx: pos.x, wz: pos.z, seenSec: 0, baseScale: 1.1 });
    } else if (node.id.startsWith('barrel-')) {
      const barrelMat = new THREE.MeshStandardMaterial({
        color: empty ? 0x475569 : node.kind === 'water' ? 0x1d4ed8 : 0x9a3412,
        roughness: 0.55,
        metalness: 0.5
      });
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.38, 16), barrelMat);
      barrel.position.y = 0.69;
      barrel.castShadow = true;
      barrel.receiveShadow = true;
      g.add(barrel);

      // Corrugated metal rings on barrel
      const ringMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 });
      for (const ry of [0.3, 0.7, 1.1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.03, 6, 16), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        g.add(ring);
      }

      const icon = node.kind === 'water' ? '💧' : '🥫';
      const lbl = makeIconSprite(icon, node.kind === 'water' ? '#38bdf8' : '#f97316', empty);
      lbl.position.set(0, 2.2, 0);
      g.add(lbl);
      this.dynamicIconMarkers.push({ sprite: lbl, wx: pos.x, wz: pos.z, seenSec: 0, baseScale: 1.1 });
    }

    this.dynamicGroup.add(g);
  }

  isWalkable(x, z, oldX, oldZ, playerRadius = 0.46) {
    const R = this.courtyardRadius;
    const dist = Math.hypot(x, z);

    // 1. Courtyard object circle colliders
    for (const c of this.circleColliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.r + playerRadius) {
        return false;
      }
    }

    // 2. Open courtyard interior (strictly clear of all protruding cave entrance pillars & apartment front walls)
    const wallInnerR = R - 1.55;
    if (dist <= wallInnerR) {
      // Check if we were inside a sealed cave trying to jump out through the boulder
      const oldDist = Math.hypot(oldX, oldZ);
      if (oldDist > wallInnerR) {
        const ang = ((Math.atan2(oldZ, oldX) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const slot = Math.round((ang / (Math.PI * 2)) * this.slotCount) % this.slotCount;
        const occ = this.dwellingsBySlot.get(slot);
        if (occ?.caveSealed) return false;
      }
      return true;
    }

    // 3. Perimeter wall, entrance jambs/pillars, doorway & cave/apartment interior
    const ang = ((Math.atan2(z, x) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const slot = Math.round((ang / (Math.PI * 2)) * this.slotCount) % this.slotCount;
    const occ = this.dwellingsBySlot.get(slot);

    // Transform point into dwelling-local coordinates (origin at R+1.5, +Z toward courtyard, -Z deeper inside)
    const slotAngle = (slot / this.slotCount) * Math.PI * 2;
    const cx = Math.cos(slotAngle) * (R + 1.5);
    const cz = Math.sin(slotAngle) * (R + 1.5);
    const dx = x - cx;
    const dz = z - cz;
    // Outward radial unit vector (from center to cave back) is (cos, sin), so localZ (toward courtyard) = -(dx*cos + dz*sin)
    const cosA = Math.cos(slotAngle);
    const sinA = Math.sin(slotAngle);
    const localZ = -(dx * cosA + dz * sinA);
    const localX = -dx * sinA + dz * cosA;

    const oldDx = oldX - cx;
    const oldDz = oldZ - cz;
    const oldLocalZ = -(oldDx * cosA + oldDz * sinA);

    const frontOuterZ = this.era === 'modern' ? 1.92 : 2.55;
    const frontInnerZ = this.era === 'modern' ? 0.68 : -0.15;
    const doorHalfW = this.era === 'modern' ? 0.50 : 0.72;

    // Strictly outside the dwelling front wall/pillars (still in courtyard)
    if (localZ > frontOuterZ) return true;

    // Unoccupied rock cliff / apartment facade is completely solid
    if (!occ) return false;

    // Solid left & right entrance walls / rocky cave mouth pillars
    if (localZ >= frontInnerZ && Math.abs(localX) > doorHalfW) return false;

    // Prevent tunneling straight through the front entrance wall in one step
    if (
      Math.abs(localX) > doorHalfW &&
      ((oldLocalZ > frontOuterZ && localZ < frontInnerZ) ||
        (oldLocalZ < frontInnerZ && localZ > frontOuterZ))
    ) {
      return false;
    }

    // Interior side walls & back wall
    const halfWidth = this.era === 'modern' ? 1.80 : 1.32;
    const backLimit = this.era === 'modern' ? -2.45 : -2.55;
    if (Math.abs(localX) > halfWidth || localZ < backLimit) return false;

    // Solid boulder / locked door check when cave is sealed!
    if (occ.caveSealed) {
      const sealZ = this.era === 'modern' ? 1.35 : 1.05;
      if (localZ > sealZ - 0.75 && localZ < sealZ + 0.85) return false;
      if ((oldLocalZ <= sealZ && localZ > sealZ) || (oldLocalZ >= sealZ && localZ < sealZ)) return false;
    }

    return true;
  }

  resolveMovement(oldX, oldZ, newX, newZ, playerRadius = 0.46, isSpectator = false) {
    if (isSpectator) {
      const d = Math.hypot(newX, newZ);
      const maxR = this.courtyardRadius + 2.8;
      if (d <= maxR) return { x: newX, z: newZ };
      return { x: (newX / d) * maxR, z: (newZ / d) * maxR };
    }
    if (this.isWalkable(newX, newZ, oldX, oldZ, playerRadius)) {
      return { x: newX, z: newZ };
    }
    // Smooth wall sliding along X or Z independently
    if (this.isWalkable(newX, oldZ, oldX, oldZ, playerRadius)) {
      return { x: newX, z: oldZ };
    }
    if (this.isWalkable(oldX, newZ, oldX, oldZ, playerRadius)) {
      return { x: oldX, z: newZ };
    }
    return { x: oldX, z: oldZ };
  }

  findNearestZone(px, pz) {
    let best = null;
    let bestD = Infinity;
    for (const z of this.zones) {
      const d = Math.hypot(px - z.x, pz - z.z);
      if (d <= z.radius && d < bestD) {
        best = z;
        bestD = d;
      }
    }
    return best;
  }

  updateLabelVisibility(camera) {
    if (!camera) return;
    const now = performance.now();
    const dt = Math.min(0.15, Math.max(0, (now - (this._lastVisTime || now)) / 1000));
    this._lastVisTime = now;

    const camPos = camera.position;
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const camDistFromCenter = Math.hypot(camPos.x, camPos.z);
    const insidePerimeter = camDistFromCenter > this.courtyardRadius + 0.25;

    if (this.dwellingLabels?.length) {
      for (const item of this.dwellingLabels) {
        const dx = item.wx - camPos.x;
        const dz = item.wz - camPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 48 || dist < 1.2) {
          item.sprite.visible = false;
          continue;
        }
        const dot = (dx * camDir.x + dz * camDir.z) / dist;
        if (insidePerimeter && dist > 6.5) {
          item.sprite.visible = false;
        } else {
          item.sprite.visible = dot > 0.28;
        }
      }
    }

    // Resource icon markers: stay crisp briefly when entering view, then gently fade & shrink like the idle joystick
    const allIcons = [...(this.worldIconMarkers || []), ...(this.dynamicIconMarkers || [])];
    for (const m of allIcons) {
      const dx = m.wx - camPos.x;
      const dz = m.wz - camPos.z;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.01 ? (dx * camDir.x + dz * camDir.z) / dist : 1;
      const inView = dot > 0.35 && dist < 44;
      if (inView) {
        if (dist < 4.5) {
          m.seenSec = Math.max(0, m.seenSec - dt * 2.5);
        } else {
          m.seenSec += dt;
        }
      } else {
        m.seenSec = 0;
      }
      // Fade after 4s on screen down to 0.32 opacity and 0.78x scale
      const fadeT = Math.min(1, Math.max(0, (m.seenSec - 4.0) / 1.8));
      const targetOpacity = 1 - fadeT * 0.68;
      const targetScale = (m.baseScale || 1.15) * (1 - fadeT * 0.22);
      m.sprite.material.opacity = targetOpacity;
      m.sprite.scale.set(targetScale, targetScale, 1);
    }
  }

  animate(t) {
    if (this.waterMesh) {
      this.waterMesh.position.y = 0.06 + Math.sin(t * 2.1) * 0.014;
      if (this.waterMesh.material.bumpMap) {
        this.waterMesh.material.bumpMap.offset.set(t * 0.03, t * 0.02);
      }
    }
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      b.rotation.y = t * 2.2 + i;
      b.position.y += Math.sin(t * 4 + i) * 0.004;
    }
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      const flicker = 0.85 + Math.sin(t * 14 + i * 2.3) * 0.22;
      f.scale.set(1, flicker, 1);
    }
    for (const tl of this.torchLights) {
      tl.light.intensity = tl.base * (0.88 + Math.sin(t * 11.5 + tl.phase) * 0.14 + Math.sin(t * 23 + tl.phase) * 0.06);
    }
    for (const af of this.ambientFlies) {
      const a = t * 3.8 + af.phase;
      af.mesh.position.set(
        Math.cos(a) * af.radius,
        1.05 + Math.sin(a * 2.3) * 0.22,
        Math.sin(a * 1.4) * af.radius
      );
    }
    for (const c of this.clouds) {
      c.position.x += 0.01;
      if (c.position.x > 95) c.position.x = -95;
    }
  }
}
