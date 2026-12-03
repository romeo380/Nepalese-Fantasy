import * as THREE from 'three';
import { AABBCollider, EnvironmentId, ResourceType } from '../types/game';

export interface DestructibleObject {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  kind: 'crate' | 'barrel' | 'resource_node';
  resourceType: ResourceType;
  amount: number;
  destroyed: boolean;
  hitFlash: number;
}

export interface ChestObject {
  id: string;
  mesh: THREE.Group;
  lid: THREE.Object3D;
  x: number;
  z: number;
  opened: boolean;
  gold: number;
  crystals: number;
}

export interface PortalObject {
  id: string;
  mesh: THREE.Group;
  targetEnv: EnvironmentId;
  label: string;
  x: number;
  z: number;
}

export interface BuiltEnvironment {
  id: EnvironmentId;
  label: string;
  group: THREE.Group;
  halfSize: number;
  playerSpawn: { x: number; z: number };
  storagePos: { x: number; z: number } | null;
  colliders: AABBCollider[];
  destructibles: DestructibleObject[];
  chests: ChestObject[];
  portals: PortalObject[];
  enemySpawns: Array<{
    x: number;
    z: number;
    archetype: 'RAIDER' | 'MARKSMAN' | 'SENTINEL' | 'WARLORD_BOSS';
  }>;
  skyColor: number;
  fogColor: number;
  groundHeightAt: (x: number, z: number) => number;
  updateDynamic?: (t: number, dt: number) => void;
  dispose: () => void;
}

export class MaterialLibrary {
  readonly textures: THREE.Texture[] = [];
  readonly materials: THREE.Material[] = [];
  readonly geometries: THREE.BufferGeometry[] = [];

  readonly sandFactoryMat: THREE.MeshStandardMaterial;
  readonly sandWastelandMat: THREE.MeshStandardMaterial;
  readonly sandDesertMat: THREE.MeshStandardMaterial;
  readonly brickMat: THREE.MeshStandardMaterial;
  readonly stoneMat: THREE.MeshStandardMaterial;
  readonly rustMat: THREE.MeshStandardMaterial;
  readonly darkIronMat: THREE.MeshStandardMaterial;
  readonly woodMat: THREE.MeshStandardMaterial;
  readonly bannerRedMat: THREE.MeshStandardMaterial;
  readonly goldMat: THREE.MeshStandardMaterial;
  readonly smokestackMat: THREE.MeshStandardMaterial;
  readonly cliffRockMat: THREE.MeshStandardMaterial;
  readonly waterMat: THREE.MeshStandardMaterial;
  readonly contactShadowMat: THREE.MeshBasicMaterial;

  constructor(maxAnisotropy: number) {
    const sandTex = this.makeTerrainTexture('#d4944e', '#b97738', '#8d5b2e', 16, maxAnisotropy);
    const wasteTex = this.makeTerrainTexture('#9a7b5c', '#7a6048', '#564231', 14, maxAnisotropy);
    const desertTex = this.makeTerrainTexture('#e0ad63', '#c88c44', '#a56e32', 16, maxAnisotropy);
    const brickTex = this.makeBrickTexture('#8b4735', '#683428', '#a3917e', maxAnisotropy);
    const rustTex = this.makeRustTexture('#7b4328', '#542d1d', '#935b38', maxAnisotropy);
    const woodTex = this.makeWoodTexture('#6f4a2d', '#4f321c', maxAnisotropy);
    const stripeTex = this.makeSmokestackTexture(maxAnisotropy);
    const shadowTex = this.makeRadialShadowTexture();

    this.sandFactoryMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92, metalness: 0.04 }),
    );
    this.sandWastelandMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: wasteTex, roughness: 0.94, metalness: 0.03 }),
    );
    this.sandDesertMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: desertTex, roughness: 0.9, metalness: 0.04 }),
    );
    this.brickMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88, metalness: 0.05 }),
    );
    this.stoneMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8d8274, roughness: 0.86, metalness: 0.06 }),
    );
    this.rustMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: rustTex, roughness: 0.56, metalness: 0.58 }),
    );
    this.darkIronMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.42, metalness: 0.78 }),
    );
    this.woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8, metalness: 0.05 }),
    );
    this.bannerRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb92222,
        roughness: 0.72,
        metalness: 0.08,
        side: THREE.DoubleSide,
      }),
    );
    this.goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe3b149, roughness: 0.28, metalness: 0.85 }),
    );
    this.smokestackMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.7, metalness: 0.25 }),
    );
    this.cliffRockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7e5a42, roughness: 0.92, metalness: 0.04 }),
    );
    this.waterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x269aa8,
        emissive: 0x0b3a44,
        emissiveIntensity: 0.45,
        roughness: 0.16,
        metalness: 0.25,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.contactShadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      }),
    );
  }

  trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return [c, c.getContext('2d')!];
  }

  private finalizeTex(c: HTMLCanvasElement, repeat: number, aniso: number): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = Math.min(8, aniso);
    t.needsUpdate = true;
    this.textures.push(t);
    return t;
  }

  private makeTerrainTexture(
    base: string,
    mid: string,
    crack: string,
    repeat: number,
    aniso: number,
  ): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? mid : base;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 256,
        Math.random() * 256,
        4 + Math.random() * 18,
        3 + Math.random() * 12,
        Math.random() * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = crack;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 24; i++) {
      let x = Math.random() * 256;
      let y = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (Math.random() - 0.5) * 32;
        y += (Math.random() - 0.5) * 32;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return this.finalizeTex(c, repeat, aniso);
  }

  private makeBrickTexture(
    b1: string,
    b2: string,
    mortar: string,
    aniso: number,
  ): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(256);
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 4;
    const bh = 256 / rows;
    const bw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw * 0.5);
      for (let col = -1; col <= cols; col++) {
        ctx.fillStyle = (r + col) % 3 === 0 ? b2 : b1;
        ctx.fillRect(col * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
      }
    }
    return this.finalizeTex(c, 2, aniso);
  }

  private makeRustTexture(r1: string, r2: string, r3: string, aniso: number): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(256);
    ctx.fillStyle = r1;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? r2 : r3;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 24, 4 + Math.random() * 14);
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#24140c';
    for (let y = 16; y < 256; y += 64) {
      for (let x = 16; x < 256; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    return this.finalizeTex(c, 2, aniso);
  }

  private makeWoodTexture(w1: string, w2: string, aniso: number): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(256);
    ctx.fillStyle = w1;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = w2;
    for (let y = 0; y < 256; y += 32) {
      ctx.fillRect(0, y, 256, 2);
      ctx.globalAlpha = 0.22;
      ctx.fillRect(0, y + 8, 256, 5);
      ctx.globalAlpha = 1;
    }
    return this.finalizeTex(c, 1, aniso);
  }

  private makeSmokestackTexture(aniso: number): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(256);
    ctx.fillStyle = '#b9362c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ddd4c4';
    ctx.fillRect(0, 40, 256, 48);
    ctx.fillRect(0, 140, 256, 48);
    ctx.fillStyle = 'rgba(30,24,22,0.35)';
    ctx.fillRect(0, 0, 256, 36);
    return this.finalizeTex(c, 1, aniso);
  }

  private makeRadialShadowTexture(): THREE.CanvasTexture {
    const [c, ctx] = this.makeCanvas(128);
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(10,8,6,0.85)');
    grad.addColorStop(0.6, 'rgba(10,8,6,0.35)');
    grad.addColorStop(1, 'rgba(10,8,6,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    this.textures.push(t);
    return t;
  }

  dispose(): void {
    this.textures.forEach((t) => t.dispose());
    this.materials.forEach((m) => m.dispose());
    this.geometries.forEach((g) => g.dispose());
  }
}

export function addShadow(mesh: THREE.Object3D, cast = true, receive = true): void {
  mesh.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
}

export function createCrateGroup(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.1, 1.0, 1.1)), mats.woodMat);
  body.position.y = 0.5;
  g.add(body);

  const rimTop = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.18, 0.12, 1.18)), mats.woodMat);
  rimTop.position.y = 0.96;
  g.add(rimTop);

  const brace = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.16, 0.14, 0.14)), mats.darkIronMat);
  brace.position.set(0, 0.5, 0.52);
  g.add(brace);

  const braceB = brace.clone();
  braceB.position.z = -0.52;
  g.add(braceB);

  g.scale.setScalar(scale);
  addShadow(g);
  return g;
}

export function createBarrelGroup(mats: MaterialLibrary, colorHex: number, burning = false): THREE.Group {
  const g = new THREE.Group();
  const drumMat = mats.trackMat(
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.58, metalness: 0.48 }),
  );
  const drum = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 14)), drumMat);
  drum.position.y = 0.575;
  g.add(drum);

  for (const ry of [0.22, 0.58, 0.95]) {
    const hoop = new THREE.Mesh(
      mats.trackGeo(new THREE.TorusGeometry(0.425, 0.028, 6, 16)),
      mats.darkIronMat,
    );
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = ry;
    g.add(hoop);
  }

  if (burning) {
    const flameMat = mats.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff9a2e,
        emissive: 0xff5a14,
        emissiveIntensity: 2.2,
        roughness: 0.3,
      }),
    );
    const flame = new THREE.Mesh(mats.trackGeo(new THREE.ConeGeometry(0.24, 0.55, 8)), flameMat);
    flame.position.y = 1.38;
    g.add(flame);
  }

  addShadow(g);
  return g;
}

export function createWatchtowerGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const postGeo = mats.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 8));
  const corners = [
    [-1.2, -1.2],
    [1.2, -1.2],
    [-1.2, 1.2],
    [1.2, 1.2],
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(postGeo, mats.woodMat);
    post.position.set(cx, 2.6, cz);
    g.add(post);
  }

  const deck = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(3.0, 0.25, 3.0)), mats.woodMat);
  deck.position.y = 3.6;
  g.add(deck);

  const railGeo = mats.trackGeo(new THREE.BoxGeometry(3.0, 0.18, 0.14));
  for (const rz of [-1.42, 1.42]) {
    const rail = new THREE.Mesh(railGeo, mats.woodMat);
    rail.position.set(0, 4.35, rz);
    g.add(rail);
  }

  const roof = new THREE.Mesh(mats.trackGeo(new THREE.ConeGeometry(2.55, 1.4, 4)), mats.rustMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.95;
  g.add(roof);

  // Red faction banner
  const banner = new THREE.Mesh(mats.trackGeo(new THREE.PlaneGeometry(1.1, 2.1)), mats.bannerRedMat);
  banner.position.set(0, 2.4, 1.48);
  g.add(banner);

  addShadow(g);
  return g;
}

export function createFactoryBuildingGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Main stepped brick warehouse hall
  const mainHall = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(11.5, 4.4, 6.2)), mats.brickMat);
  mainHall.position.set(0, 2.2, 0);
  g.add(mainHall);

  // Upper broken gable roof section
  const upperTier = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(7.2, 2.2, 4.6)), mats.brickMat);
  upperTier.position.set(-1.2, 5.2, -0.3);
  g.add(upperTier);

  const roofSlope = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(8.0, 0.26, 5.0)), mats.rustMat);
  roofSlope.position.set(-1.2, 6.35, -0.3);
  roofSlope.rotation.z = -0.08;
  g.add(roofSlope);

  // Dark recessed doorway + industrial steel window bands
  const door = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(2.2, 2.6, 0.3)), mats.darkIronMat);
  door.position.set(0.5, 1.3, 3.06);
  g.add(door);

  const windowBand = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(8.8, 1.05, 0.2)), mats.darkIronMat);
  windowBand.position.set(0, 3.3, 3.05);
  g.add(windowBand);

  // Twin tall striped industrial smokestacks
  for (const sx of [3.4, 5.1]) {
    const stack = new THREE.Mesh(
      mats.trackGeo(new THREE.CylinderGeometry(0.65, 0.92, 10.5, 14)),
      mats.smokestackMat,
    );
    stack.position.set(sx, 5.25, -1.8);
    g.add(stack);

    const collar = new THREE.Mesh(
      mats.trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 0.35, 14)),
      mats.darkIronMat,
    );
    collar.position.set(sx, 10.4, -1.8);
    g.add(collar);
  }

  // Spherical rusted storage tank on steel gantry beside building
  const sphereTank = new THREE.Mesh(mats.trackGeo(new THREE.SphereGeometry(2.1, 16, 14)), mats.rustMat);
  sphereTank.position.set(7.4, 3.2, 0.8);
  g.add(sphereTank);

  for (const lx of [6.2, 8.6]) {
    const leg = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 8)), mats.darkIronMat);
    leg.position.set(lx, 1.6, 0.8);
    g.add(leg);
  }

  // Elevated iron pipe bridge linking hall and spherical tank
  const pipe = new THREE.Mesh(
    mats.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 7.2, 10)),
    mats.darkIronMat,
  );
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(4.2, 4.9, 0.6);
  g.add(pipe);

  addShadow(g);
  return g;
}

export function createBoilerTankGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const tank = new THREE.Mesh(
    mats.trackGeo(new THREE.CylinderGeometry(1.45, 1.45, 5.4, 16)),
    mats.rustMat,
  );
  tank.rotation.z = Math.PI / 2;
  tank.position.y = 1.65;
  g.add(tank);

  for (const sx of [-1.7, 1.7]) {
    const cradle = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(0.55, 1.1, 2.4)), mats.stoneMat);
    cradle.position.set(sx, 0.55, 0);
    g.add(cradle);
  }

  const pipe = new THREE.Mesh(
    mats.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 8)),
    mats.darkIronMat,
  );
  pipe.position.set(1.9, 2.8, 0.2);
  g.add(pipe);

  addShadow(g);
  return g;
}

export function createRustedTruckGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const chassis = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(3.6, 0.45, 1.6)), mats.darkIronMat);
  chassis.position.y = 0.55;
  g.add(chassis);

  const cab = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.45, 1.15, 1.55)), mats.rustMat);
  cab.position.set(0.85, 1.25, 0);
  g.add(cab);

  const bed = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.8, 0.72, 1.6)), mats.rustMat);
  bed.position.set(-0.85, 1.05, 0);
  g.add(bed);

  const wheelGeo = mats.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12));
  for (const [wx, wz] of [
    [-1.1, -0.82],
    [-1.1, 0.82],
    [1.05, -0.82],
    [1.05, 0.82],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mats.darkIronMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.42, wz);
    g.add(w);
  }

  addShadow(g);
  return g;
}

export function createOasisPoolGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const pool = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(5.6, 5.8, 0.16, 20)), mats.waterMat);
  pool.position.y = 0.06;
  g.add(pool);

  // Waterfall cascade rock cliff
  const cliff = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(3.2, 1)), mats.cliffRockMat);
  cliff.scale.set(1.2, 1.4, 0.9);
  cliff.position.set(-3.2, 2.2, -3.8);
  g.add(cliff);

  const fall = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.6, 3.8, 0.35)), mats.waterMat);
  fall.position.set(-2.3, 1.9, -2.1);
  fall.rotation.x = 0.22;
  g.add(fall);

  // Wooden footbridge across edge
  const bridge = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(4.2, 0.22, 1.7)), mats.woodMat);
  bridge.position.set(2.8, 0.45, 2.8);
  bridge.rotation.y = -0.5;
  g.add(bridge);

  addShadow(g, false, true);
  return g;
}

export function createStoneArchwayGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  for (const px of [-1.8, 1.8]) {
    const pillar = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(0.95, 4.0, 1.1)), mats.stoneMat);
    pillar.position.set(px, 2.0, 0);
    g.add(pillar);
  }
  const lintel = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(5.1, 0.9, 1.25)), mats.stoneMat);
  lintel.position.y = 4.25;
  g.add(lintel);

  const crest = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.4, 0.65, 1.35)), mats.goldMat);
  crest.position.y = 4.9;
  g.add(crest);

  addShadow(g);
  return g;
}

export function createPerimeterWallSegment(
  mats: MaterialLibrary,
  length: number,
  withBanner = false,
): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(length, 2.1, 0.7)), mats.brickMat);
  base.position.y = 1.05;
  g.add(base);

  for (const px of [-length * 0.46, length * 0.46]) {
    const pier = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(0.95, 2.65, 0.95)), mats.stoneMat);
    pier.position.set(px, 1.32, 0);
    g.add(pier);
  }

  if (withBanner) {
    const banner = new THREE.Mesh(mats.trackGeo(new THREE.PlaneGeometry(0.95, 1.55)), mats.bannerRedMat);
    banner.position.set(0, 1.35, 0.42);
    g.add(banner);
  }

  addShadow(g);
  return g;
}

export function createTreasureChestGroup(mats: MaterialLibrary): {
  group: THREE.Group;
  lid: THREE.Object3D;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.15, 0.62, 0.82)), mats.woodMat);
  base.position.y = 0.31;
  group.add(base);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.62, -0.4);
  const lid = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(1.18, 0.28, 0.84)), mats.woodMat);
  lid.position.set(0, 0.14, 0.4);
  lidPivot.add(lid);

  const clasp = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.12)), mats.goldMat);
  clasp.position.set(0, 0.04, 0.84);
  lidPivot.add(clasp);

  group.add(lidPivot);
  addShadow(group);
  return { group, lid: lidPivot };
}

export function createStorageDepotGroup(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const platform = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(4.4, 0.28, 3.6)), mats.stoneMat);
  platform.position.y = 0.14;
  g.add(platform);

  for (const [px, pz] of [
    [-1.85, -1.45],
    [1.85, -1.45],
    [-1.85, 1.45],
    [1.85, 1.45],
  ]) {
    const post = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 2.75, 8)), mats.woodMat);
    post.position.set(px, 1.5, pz);
    g.add(post);
  }

  // Sloped corrugated roof + red cloth banner trim
  const roof = new THREE.Mesh(mats.trackGeo(new THREE.ConeGeometry(3.2, 1.05, 4)), mats.rustMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.15, 1, 0.95);
  roof.position.y = 3.35;
  g.add(roof);

  const trim = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(4.3, 0.28, 3.5)), mats.bannerRedMat);
  trim.position.y = 2.75;
  g.add(trim);

  // Stacked supply crates inside depot
  const crateA = createCrateGroup(mats, 0.72);
  crateA.position.set(-0.9, 0.28, -0.5);
  g.add(crateA);
  const crateB = createCrateGroup(mats, 0.65);
  crateB.position.set(0.85, 0.28, 0.4);
  crateB.rotation.y = 0.4;
  g.add(crateB);

  const beacon = new THREE.Mesh(
    mats.trackGeo(new THREE.OctahedronGeometry(0.36, 0)),
    mats.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffcf56,
        emissive: 0xe69f28,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    ),
  );
  beacon.position.y = 4.2;
  g.add(beacon);

  addShadow(g);
  return g;
}

export function createPortalGateGroup(mats: MaterialLibrary, glowHex: number): THREE.Group {
  const g = new THREE.Group();
  for (const px of [-1.6, 1.6]) {
    const pillar = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(0.75, 3.8, 0.85)), mats.stoneMat);
    pillar.position.set(px, 1.9, 0);
    g.add(pillar);
  }
  const arch = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(4.3, 0.72, 1.0)), mats.goldMat);
  arch.position.y = 4.0;
  g.add(arch);

  const portalField = new THREE.Mesh(
    mats.trackGeo(new THREE.PlaneGeometry(2.4, 3.3)),
    mats.trackMat(
      new THREE.MeshStandardMaterial({
        color: glowHex,
        emissive: glowHex,
        emissiveIntensity: 1.6,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      }),
    ),
  );
  portalField.position.y = 1.95;
  g.add(portalField);

  addShadow(g);
  return g;
}

export function createDeadTreeGroup(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.16, 0.34, 2.5, 7)), mats.woodMat);
  trunk.position.y = 1.25;
  trunk.rotation.z = 0.08;
  g.add(trunk);

  const b1 = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 1.5, 6)), mats.woodMat);
  b1.position.set(0.45, 2.2, 0);
  b1.rotation.z = -0.68;
  g.add(b1);

  const b2 = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.05, 0.12, 1.35, 6)), mats.woodMat);
  b2.position.set(-0.42, 2.1, 0.2);
  b2.rotation.z = 0.72;
  g.add(b2);

  g.scale.setScalar(scale);
  addShadow(g);
  return g;
}

export function createRockClusterGroup(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(1.4, 0)), mats.cliffRockMat);
  r1.scale.set(1.2, 0.85, 1.0);
  r1.position.y = 0.8;
  g.add(r1);

  const r2 = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(0.95, 0)), mats.cliffRockMat);
  r2.position.set(1.1, 0.55, 0.6);
  g.add(r2);

  const r3 = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(0.75, 0)), mats.stoneMat);
  r3.position.set(-0.9, 0.45, -0.5);
  g.add(r3);

  g.scale.setScalar(scale);
  addShadow(g);
  return g;
}

export function createResourceNodeGroup(mats: MaterialLibrary, type: ResourceType): THREE.Group {
  const g = new THREE.Group();
  if (type === 'wood') {
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(
        mats.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 1.5, 8)),
        mats.woodMat,
      );
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.22 + (i === 2 ? 0.32 : 0), i === 0 ? -0.25 : i === 1 ? 0.25 : 0);
      g.add(log);
    }
  } else if (type === 'stone') {
    const ore = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(0.75, 0)), mats.stoneMat);
    ore.position.y = 0.55;
    g.add(ore);
    const chip = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(0.42, 0)), mats.cliffRockMat);
    chip.position.set(0.55, 0.3, 0.3);
    g.add(chip);
  } else if (type === 'gold') {
    const base = new THREE.Mesh(mats.trackGeo(new THREE.DodecahedronGeometry(0.7, 0)), mats.cliffRockMat);
    base.position.y = 0.48;
    g.add(base);
    const vein = new THREE.Mesh(mats.trackGeo(new THREE.OctahedronGeometry(0.45, 0)), mats.goldMat);
    vein.position.set(0.2, 0.82, 0.15);
    g.add(vein);
  } else {
    const crystalMat = mats.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x5cc8ff,
        emissive: 0x2675e8,
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.35,
      }),
    );
    for (const [dx, dz, h, tilt] of [
      [0, 0, 1.3, 0.05],
      [-0.35, 0.2, 0.9, -0.35],
      [0.32, -0.18, 0.95, 0.38],
    ]) {
      const spike = new THREE.Mesh(mats.trackGeo(new THREE.ConeGeometry(0.24, h, 5)), crystalMat);
      spike.position.set(dx, h * 0.5, dz);
      spike.rotation.z = tilt;
      g.add(spike);
    }
  }
  addShadow(g);
  return g;
}
