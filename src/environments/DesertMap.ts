import * as THREE from 'three';
import { AABBCollider } from '../types/game';
import {
  addShadow,
  BuiltEnvironment,
  ChestObject,
  createBarrelGroup,
  createDeadTreeGroup,
  createPerimeterWallSegment,
  createPortalGateGroup,
  createResourceNodeGroup,
  createRockClusterGroup,
  createStoneArchwayGroup,
  createTreasureChestGroup,
  DestructibleObject,
  MaterialLibrary,
  PortalObject,
} from './EnvironmentBuilder';

export function buildDesertMap(maxAnisotropy: number): BuiltEnvironment {
  const mats = new MaterialLibrary(maxAnisotropy);
  const group = new THREE.Group();
  const halfSize = 56;
  const colliders: AABBCollider[] = [];
  const destructibles: DestructibleObject[] = [];
  const chests: ChestObject[] = [];
  const portals: PortalObject[] = [];

  const ground = new THREE.Mesh(mats.trackGeo(new THREE.PlaneGeometry(270, 270)), mats.sandDesertMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Ancient Sandstone Boss Arena Circle in north half
  const arenaRing = new THREE.Mesh(
    mats.trackGeo(new THREE.CylinderGeometry(16.0, 16.8, 0.14, 28)),
    mats.stoneMat,
  );
  arenaRing.position.set(0, 0.07, -14);
  arenaRing.receiveShadow = true;
  group.add(arenaRing);

  const arenaGoldInlay = new THREE.Mesh(
    mats.trackGeo(new THREE.RingGeometry(13.8, 14.5, 32)),
    mats.goldMat,
  );
  arenaGoldInlay.rotation.x = -Math.PI / 2;
  arenaGoldInlay.position.set(0, 0.16, -14);
  group.add(arenaGoldInlay);

  const addBox = (
    id: string,
    obj: THREE.Object3D,
    x: number,
    z: number,
    hw: number,
    hd: number,
    rotY = 0,
  ) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    group.add(obj);
    colliders.push({ id, minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd });
  };

  // Ancient entrance gate & flanking fortress walls
  addBox('desert_gate', createStoneArchwayGroup(mats), 0, 18, 2.3, 0.9, 0);
  addBox('fort_wall_l', createPerimeterWallSegment(mats, 12, true), -20, -35, 6.2, 0.7, 0.25);
  addBox('fort_wall_r', createPerimeterWallSegment(mats, 12, true), 20, -35, 6.2, 0.7, -0.25);
  addBox('fort_back', createPerimeterWallSegment(mats, 16, true), 0, -42, 8.2, 0.8, 0);

  // Arena Pillars
  for (const [px, pz] of [
    [-14, -4],
    [14, -4],
    [-15, -22],
    [15, -22],
  ]) {
    const pillar = new THREE.Group();
    const col = new THREE.Mesh(mats.trackGeo(new THREE.CylinderGeometry(0.65, 0.82, 5.2, 10)), mats.stoneMat);
    col.position.y = 2.6;
    pillar.add(col);
    const brazier = new THREE.Mesh(
      mats.trackGeo(new THREE.SphereGeometry(0.45, 8, 8)),
      mats.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffaa33,
          emissive: 0xff5e14,
          emissiveIntensity: 2.0,
        }),
      ),
    );
    brazier.position.y = 5.4;
    pillar.add(brazier);
    addShadow(pillar);
    addBox(`pillar_${px}_${pz}`, pillar, px, pz, 0.9, 0.9);
  }

  // Cliffs & dunes framing expanded battlefield
  const cliffs: Array<[number, number, number, number]> = [
    [-39, 24, 2.6, 0.3],
    [39, 24, 2.7, -0.3],
    [-42, -16, 2.9, 0.7],
    [42, -16, 2.9, -0.7],
    [-25, 4, 1.8, 0.2],
    [25, 4, 1.8, -0.2],
    [-38, -42, 2.8, 0.9],
    [38, -42, 2.8, -0.9],
  ];
  cliffs.forEach(([x, z, s, r], i) => {
    addBox(`desert_cliff_${i}`, createRockClusterGroup(mats, s), x, z, 1.6 * s, 1.5 * s, r);
  });

  // Dead trees
  [
    [-26, 16, 1.0],
    [26, 16, 1.05],
    [-31, -28, 1.1],
    [31, -28, 1.1],
  ].forEach(([x, z, s], i) => {
    addBox(`desert_tree_${i}`, createDeadTreeGroup(mats, s), x, z, 0.55, 0.55, i);
  });

  // Portal back to Wasteland
  const portalBack = createPortalGateGroup(mats, 0x38bdf8);
  portalBack.position.set(0, 0, 41);
  group.add(portalBack);
  portals.push({
    id: 'portal_to_wasteland_back',
    mesh: portalBack,
    targetEnv: 'wasteland',
    label: 'Barren Wasteland',
    x: 0,
    z: 41,
  });

  // Crystals & treasure chests in battlefield
  [
    { x: -28, z: -4, res: 'crystals' as const, amount: 4 },
    { x: 28, z: -4, res: 'gold' as const, amount: 45 },
    { x: -14, z: 27, res: 'stone' as const, amount: 6 },
    { x: 14, z: 27, res: 'wood' as const, amount: 6 },
    { x: -33, z: 12, res: 'gold' as const, amount: 40 },
    { x: 33, z: 12, res: 'crystals' as const, amount: 4 },
  ].forEach((n, i) => {
    const mesh =
      n.res === 'stone' || n.res === 'wood'
        ? createBarrelGroup(mats, 0x9b4b29, true)
        : createResourceNodeGroup(mats, n.res);
    mesh.position.set(n.x, 0, n.z);
    group.add(mesh);
    destructibles.push({
      id: `desert_dest_${i}`,
      mesh,
      x: n.x,
      z: n.z,
      radius: 0.9,
      hp: 45,
      maxHp: 45,
      kind: 'resource_node',
      resourceType: n.res,
      amount: n.amount,
      destroyed: false,
      hitFlash: 0,
    });
  });

  [
    { x: -30, z: -30, gold: 120, crystals: 5 },
    { x: 30, z: -30, gold: 120, crystals: 5 },
    { x: 28, z: 32, gold: 95, crystals: 3 },
  ].forEach((c, i) => {
    const built = createTreasureChestGroup(mats);
    built.group.position.set(c.x, 0, c.z);
    group.add(built.group);
    chests.push({
      id: `desert_chest_${i}`,
      mesh: built.group,
      lid: built.lid,
      x: c.x,
      z: c.z,
      opened: false,
      gold: c.gold,
      crystals: c.crystals,
    });
  });

  // Distant sand dunes around horizon
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const dune = new THREE.Mesh(
      mats.trackGeo(new THREE.SphereGeometry(14, 12, 8)),
      mats.sandDesertMat,
    );
    dune.scale.set(1.6, 0.38, 1.0);
    dune.position.set(Math.cos(ang) * 68, -0.5, Math.sin(ang) * 68);
    addShadow(dune, false, true);
    group.add(dune);
  }

  return {
    id: 'desert',
    label: 'Desert Battlefield',
    group,
    halfSize,
    playerSpawn: { x: 0, z: 30 },
    storagePos: null,
    colliders,
    destructibles,
    chests,
    portals,
    enemySpawns: [
      { x: -11, z: 8, archetype: 'RAIDER' },
      { x: 11, z: 8, archetype: 'MARKSMAN' },
      { x: -10, z: -15, archetype: 'SENTINEL' },
      { x: 10, z: -15, archetype: 'SENTINEL' },
      { x: -24, z: 22, archetype: 'RAIDER' },
      { x: 24, z: 22, archetype: 'MARKSMAN' },
      { x: 0, z: -18, archetype: 'WARLORD_BOSS' },
    ],
    skyColor: 0xe6b576,
    fogColor: 0xe6b576,
    groundHeightAt: () => 0,
    dispose: () => mats.dispose(),
  };
}
