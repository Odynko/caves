import * as THREE from 'three';

export const COURTYARD_RADIUS = 25;
export const MAX_SLOTS = 24;

export function getSlotPosition(slotIndex) {
  const angle = ((slotIndex % MAX_SLOTS) / MAX_SLOTS) * Math.PI * 2;
  const doorR = COURTYARD_RADIUS - 1.5;
  const insideR = COURTYARD_RADIUS + 2.4;
  return {
    angle,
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
  oasis: { x: 0, z: 0, radius: 4.8 },
  'tree-1': { x: 0, z: -13, radius: 3.4 },
  'tree-2': { x: 12, z: 5, radius: 3.4 },
  'tree-3': { x: -12, z: -4, radius: 3.4 },
  'carcass-1': { x: -9, z: 11, radius: 3.4 },

  // Modern
  'barrel-1': { x: -11, z: -11, radius: 2.8 },
  'barrel-2': { x: 11, z: -11, radius: 2.8 },
  'barrel-3': { x: -11, z: 11, radius: 2.8 },
  'barrel-4': { x: 11, z: 11, radius: 2.8 }
};

export const MODERN_ZONES = {
  shop: { x: 0, z: -12, radius: 3.8 },
  depot: { x: -12, z: 1, radius: 3.5 },
  dropoff: { x: 12, z: 1, radius: 3.5 }
};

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
  ctx.font = 'bold 34px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(text).slice(0, 28), 256, 56);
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
    this.worldGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);
    this.zones = [];
    this.waterMesh = null;
    this.beacons = [];
    this.clouds = [];
  }

  buildEra(era, snapshot, myEmail) {
    this.era = era === 'modern' ? 'modern' : 'prehistoric';
    this.clearGroup(this.worldGroup);
    this.clearGroup(this.dynamicGroup);
    this.zones = [];
    this.beacons = [];
    this.clouds = [];
    this.waterMesh = null;

    if (this.era === 'prehistoric') {
      this.scene.background = new THREE.Color(0x93d5f8);
      this.scene.fog = new THREE.Fog(0x93d5f8, 38, 105);
      this.buildPrehistoricBase();
    } else {
      this.scene.background = new THREE.Color(0x7ca6d8);
      this.scene.fog = new THREE.Fog(0x7ca6d8, 40, 105);
      this.buildModernBase();
    }
    this.buildClouds();
    this.updateDynamic(snapshot, myEmail);
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  buildClouds() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (p % 2), 8, 6), mat);
        m.position.set((p - 1) * 2.1, (p % 2) * 0.5, 0);
        m.scale.set(1.4, 0.55, 1.0);
        g.add(m);
      }
      g.position.set((i - 5) * 14, 24 + (i % 3) * 4, -35 + (i % 4) * 22);
      this.worldGroup.add(g);
      this.clouds.push(g);
    }
  }

  buildPrehistoricBase() {
    // Sandy/grassy canyon courtyard ground
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(COURTYARD_RADIUS + 18, 48),
      new THREE.MeshStandardMaterial({ color: 0x9c8b5a, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Green grass patch around oasis
    const oasisGrass = new THREE.Mesh(
      new THREE.CircleGeometry(8.5, 32),
      new THREE.MeshStandardMaterial({ color: 0x4d8b46, roughness: 0.92 })
    );
    oasisGrass.rotation.x = -Math.PI / 2;
    oasisGrass.position.y = 0.02;
    this.worldGroup.add(oasisGrass);

    // Oasis pond water
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(4.1, 32),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.18,
        metalness: 0.1
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.05;
    this.worldGroup.add(water);
    this.waterMesh = water;

    // Decorative palm trees around oasis
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x785535, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.4;
      const px = Math.cos(a) * 5.2;
      const pz = Math.sin(a) * 5.2;
      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 4.4, 7), trunkMat);
      trunk.position.y = 2.2;
      palm.add(trunk);
      for (let f = 0; f < 5; f++) {
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 5), leafMat);
        const fa = (f / 5) * Math.PI * 2;
        frond.position.set(Math.cos(fa) * 0.9, 4.3, Math.sin(fa) * 0.9);
        frond.rotation.z = Math.cos(fa) * 0.9;
        frond.rotation.x = -Math.sin(fa) * 0.9;
        palm.add(frond);
      }
      palm.position.set(px, 0, pz);
      this.worldGroup.add(palm);
    }

    // Perimeter rocky cliff wall + 24 caves
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b5b4b, roughness: 0.95 });
    const darkRockMat = new THREE.MeshStandardMaterial({ color: 0x2c2520, roughness: 1.0 });
    for (let i = 0; i < MAX_SLOTS; i++) {
      const pos = getSlotPosition(i);
      const cave = new THREE.Group();
      // Left & right rock pillars + roof arch
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 5.2), rockMat);
      leftWall.position.set(-1.9, 1.9, 0);
      cave.add(leftWall);
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.8, 5.2), rockMat);
      rightWall.position.set(1.9, 1.9, 0);
      cave.add(rightWall);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.4, 5.4), rockMat);
      roof.position.set(0, 4.2, 0);
      cave.add(roof);
      const back = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 0.8), darkRockMat);
      back.position.set(0, 2.1, 2.6);
      cave.add(back);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.0), darkRockMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.03;
      cave.add(floor);

      // Warm torch sconce inside cave
      const torch = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      torch.position.set(1.15, 2.1, 0.4);
      cave.add(torch);

      const cx = Math.cos(pos.angle) * (COURTYARD_RADIUS + 1.4);
      const cz = Math.sin(pos.angle) * (COURTYARD_RADIUS + 1.4);
      cave.position.set(cx, 0, cz);
      cave.rotation.y = Math.atan2(-cx, -cz) + Math.PI;
      this.worldGroup.add(cave);
    }

    // Outer canyon cliff ring behind caves
    const cliffRing = new THREE.Mesh(
      new THREE.CylinderGeometry(COURTYARD_RADIUS + 8, COURTYARD_RADIUS + 6, 12, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x7c6852, roughness: 0.98, side: THREE.BackSide })
    );
    cliffRing.position.y = 6;
    this.worldGroup.add(cliffRing);
  }

  buildModernBase() {
    // Urban concrete courtyard
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(COURTYARD_RADIUS + 18, 48),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.worldGroup.add(ground);

    // Central paved plaza
    const plaza = new THREE.Mesh(
      new THREE.CircleGeometry(9.5, 32),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.82 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.02;
    this.worldGroup.add(plaza);

    // Shop kiosk at (0, -12)
    const shop = new THREE.Group();
    const kiosk = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 3.2, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    kiosk.position.y = 1.6;
    shop.add(kiosk);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.35, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0284c7, emissiveIntensity: 0.35 })
    );
    awning.position.set(0, 2.9, 1.6);
    shop.add(awning);
    const shopLabel = makeLabelSprite('🏪 OBCHOD / SHOP ($5-$10)', '#38bdf8');
    shopLabel.position.set(0, 4.3, 0);
    shop.add(shopLabel);
    shop.position.set(MODERN_ZONES.shop.x, 0, MODERN_ZONES.shop.z);
    this.worldGroup.add(shop);

    // Job Depot (-12, 1)
    const depot = new THREE.Group();
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), crateMat);
      box.position.set((i % 2) * 1.15 - 0.55, 0.5 + Math.floor(i / 2) * 1.02, 0);
      depot.add(box);
    }
    const depotLabel = makeLabelSprite('📦 SKLAD / DEPOT', '#f59e0b');
    depotLabel.position.set(0, 3.3, 0);
    depot.add(depotLabel);
    depot.position.set(MODERN_ZONES.depot.x, 0, MODERN_ZONES.depot.z);
    this.worldGroup.add(depot);

    // Job Drop-off (12, 1)
    const drop = new THREE.Group();
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.14, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.3 })
    );
    pad.position.y = 0.07;
    drop.add(pad);
    const dropLabel = makeLabelSprite('🏁 RAMPA / DROP-OFF (+$4)', '#facc15');
    dropLabel.position.set(0, 2.8, 0);
    drop.add(dropLabel);
    drop.position.set(MODERN_ZONES.dropoff.x, 0, MODERN_ZONES.dropoff.z);
    this.worldGroup.add(drop);

    // 24 apartment bays around perimeter
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    for (let i = 0; i < MAX_SLOTS; i++) {
      const pos = getSlotPosition(i);
      const apt = new THREE.Group();
      const left = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.2, 5.2), wallMat);
      left.position.set(-1.9, 2.1, 0);
      apt.add(left);
      const right = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.2, 5.2), wallMat);
      right.position.set(1.9, 2.1, 0);
      apt.add(right);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.0, 5.4), trimMat);
      roof.position.set(0, 4.4, 0);
      apt.add(roof);
      const back = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 0.6), trimMat);
      back.position.set(0, 2.1, 2.6);
      apt.add(back);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.0), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.03;
      apt.add(floor);

      const cx = Math.cos(pos.angle) * (COURTYARD_RADIUS + 1.4);
      const cz = Math.sin(pos.angle) * (COURTYARD_RADIUS + 1.4);
      apt.position.set(cx, 0, cz);
      apt.rotation.y = Math.atan2(-cx, -cz) + Math.PI;
      this.worldGroup.add(apt);
    }

    // Streetlamps
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lx = Math.cos(a) * 16.5;
      const lz = Math.sin(a) * 16.5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 8), poleMat);
      pole.position.set(lx, 2.25, lz);
      this.worldGroup.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bulbMat);
      bulb.position.set(lx, 4.6, lz);
      this.worldGroup.add(bulb);
    }
  }

  updateDynamic(snapshot, myEmail) {
    this.clearGroup(this.dynamicGroup);
    this.zones = [];
    this.beacons = [];
    if (!snapshot) return;

    // 1. Add era-specific static service zones in modern era
    if (this.era === 'modern') {
      this.zones.push({ id: 'shop', kind: 'shop', ...MODERN_ZONES.shop });
      this.zones.push({ id: 'depot', kind: 'depot', ...MODERN_ZONES.depot });
      this.zones.push({ id: 'dropoff', kind: 'dropoff', ...MODERN_ZONES.dropoff });
    }

    // 2. Render live scarce resource nodes (1A)
    for (const res of snapshot.resources || []) {
      const p = RESOURCE_POSITIONS[res.id];
      if (!p) continue;
      this.zones.push({ id: res.id, kind: 'resource', x: p.x, z: p.z, radius: p.radius, resource: res });

      if (res.id === 'oasis') {
        const lbl = makeLabelSprite(`💧 Oáza ${res.count}/${res.max}`, res.count > 0 ? '#38bdf8' : '#f43f5e');
        lbl.position.set(p.x, 2.4, p.z);
        this.dynamicGroup.add(lbl);
      } else if (res.id.startsWith('tree-')) {
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.42, 3.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })
        );
        trunk.position.y = 1.6;
        g.add(trunk);
        const canopy = new THREE.Mesh(
          new THREE.DodecahedronGeometry(2.0, 1),
          new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.85 })
        );
        canopy.position.y = 3.7;
        g.add(canopy);
        // Visible fruits matching real stock count
        const fruitMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.3 });
        for (let f = 0; f < res.count; f++) {
          const fa = (f / Math.max(1, res.max)) * Math.PI * 2;
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), fruitMat);
          fruit.position.set(Math.cos(fa) * 1.6, 3.1 + (f % 2) * 0.5, Math.sin(fa) * 1.6);
          g.add(fruit);
        }
        const lbl = makeLabelSprite(`🍎 ${res.count}/${res.max}`, res.count > 0 ? '#4ade80' : '#f43f5e');
        lbl.position.set(0, 6.2, 0);
        g.add(lbl);
        g.position.set(p.x, 0, p.z);
        this.dynamicGroup.add(g);
      } else if (res.id.startsWith('carcass-')) {
        const g = new THREE.Group();
        const boneMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.85 });
        const meatMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 });
        for (let b = 0; b < 4; b++) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.08, 6, 12, Math.PI), boneMat);
          rib.position.set((b - 1.5) * 0.35, 0.2, 0);
          rib.rotation.y = Math.PI / 2;
          g.add(rib);
        }
        for (let m = 0; m < res.count; m++) {
          const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), meatMat);
          chunk.position.set((m - 2.5) * 0.26, 0.28, (m % 2 - 0.5) * 0.4);
          g.add(chunk);
        }
        const lbl = makeLabelSprite(`🦴 Zdochlina ${res.count}/${res.max}`, res.count > 0 ? '#f59e0b' : '#f43f5e');
        lbl.position.set(0, 2.0, 0);
        g.add(lbl);
        g.position.set(p.x, 0, p.z);
        this.dynamicGroup.add(g);
      } else if (res.id.startsWith('barrel-')) {
        const g = new THREE.Group();
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 1.3, 12),
          new THREE.MeshStandardMaterial({
            color: res.count > 0 ? 0x334155 : 0x1f2937,
            metalness: 0.45,
            roughness: 0.65
          })
        );
        barrel.position.y = 0.65;
        g.add(barrel);
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.04, 6, 16),
          new THREE.MeshStandardMaterial({ color: res.count > 0 ? 0xf59e0b : 0x64748b })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 1.28;
        g.add(rim);
        const icon = res.kind === 'water' ? '💧' : '🥫';
        const lbl = makeLabelSprite(`🛢️ ${icon} ${res.count}/${res.max}`, res.count > 0 ? '#f59e0b' : '#64748b');
        lbl.position.set(0, 2.3, 0);
        g.add(lbl);
        g.position.set(p.x, 0, p.z);
        this.dynamicGroup.add(g);
      }
    }

    // 3. Render occupied player dwellings with vital status beacons (3B rescue!)
    for (const d of snapshot.dwellings || []) {
      const pos = getSlotPosition(d.slotIndex);
      const isMine = myEmail && d.ownerEmail === myEmail;
      const border =
        d.status === 'critical'
          ? '#ef4444'
          : d.status === 'warning'
          ? '#f59e0b'
          : isMine
          ? '#38bdf8'
          : '#4ade80';
      const prefix = d.status === 'critical' ? '🆘 ' : d.status === 'warning' ? '⚠️ ' : isMine ? '⭐ ' : '🏠 ';
      const lbl = makeLabelSprite(`${prefix}${d.characterName} (D${Math.floor(d.daysSurvived) + 1})`, border);
      lbl.position.set(pos.doorX, 4.3, pos.doorZ);
      this.dynamicGroup.add(lbl);

      if (d.status === 'critical' || d.status === 'warning') {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 10, 10),
          new THREE.MeshBasicMaterial({ color: d.status === 'critical' ? 0xef4444 : 0xf59e0b })
        );
        beacon.position.set(pos.doorX, 3.2, pos.doorZ);
        this.dynamicGroup.add(beacon);
        this.beacons.push(beacon);
      }

      this.zones.push({
        id: `dwelling-${d.slotIndex}`,
        kind: 'dwelling',
        x: pos.doorX,
        z: pos.doorZ,
        radius: 3.4,
        dwelling: d,
        isMine
      });
    }
  }

  animate(timeSec) {
    if (this.waterMesh) {
      this.waterMesh.position.y = 0.05 + Math.sin(timeSec * 2.2) * 0.025;
    }
    for (const b of this.beacons) {
      const s = 1 + Math.sin(timeSec * 6) * 0.25;
      b.scale.set(s, s, s);
    }
    for (const c of this.clouds) {
      c.position.x += 0.008;
      if (c.position.x > 75) c.position.x = -75;
    }
  }

  findNearestZone(px, pz) {
    let best = null;
    let bestDist = Infinity;
    for (const z of this.zones) {
      const d = Math.hypot(px - z.x, pz - z.z);
      if (d <= z.radius && d < bestDist) {
        best = z;
        bestDist = d;
      }
    }
    return best;
  }
}
