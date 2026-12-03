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
  const halfSize = 35;
  const colliders: AABBCollider[] = [];
  const destructibles: DestructibleObject[] = [];
  const chests: ChestObject[] = [];
  const portals: PortalObject[] = [];

  const ground = new THREE.Mesh(mats.trackGeo(new THREE.PlaneGeometry(200, 200)), mats.sandDesertMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Ancient Sandstone Boss Arena Circle in north half
  const arenaRing = new THREE.Mesh(
    mats.trackGeo(new THREE.CylinderGeometry(13.5, 14.2, 0.14, 24)),
    mats.stoneMat,
  );
  arenaRing.position.set(0, 0.07, -10);
  arenaRing.receiveShadow = true;
  group.add(arenaRing);

  const arenaGoldInlay = new THREE.Mesh(
    mats.trackGeo(new THREE.RingGeometry(11.6, 12.2, 32)),
    mats.goldMat,
  );
  arenaGoldInlay.rotation.x = -Math.PI / 2;
  arenaGoldInlay.position.set(0, 0.16, -10);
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
  addBox('desert_gate', createStoneArchwayGroup(mats), 0, 12, 2.3, 0.9, 0);
  addBox('fort_wall_l', createPerimeterWallSegment(mats, 10, true), -14, -24, 5.2, 0.7, 0.25);
  addBox('fort_wall_r', createPerimeterWallSegment(mats, 10, true), 14, -24, 5.2, 0.7, -0.25);
  addBox('fort_back', createPerimeterWallSegment(mats, 14, true), 0, -29, 7.2, 0.8, 0);

  // Arena Pillars
  for (const [px, pz] of [
    [-12, -2],
    [12, -2],
    [-13, -16],
    [13, -16],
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

  // Cliffs & dunes framing battlefield
  const cliffs: Array<[number, number, number, number]> = [
    [-25, 16, 2.4, 0.3],
    [25, 16, 2.5, -0.3],
    [-27, -10, 2.7, 0.7],
    [27, -10, 2.7, -0.7],
    [-16, 2, 1.5, 0.2],
    [16, 2, 1.5, -0.2],
  ];
  cliffs.forEach(([x, z, s, r], i) => {
    addBox(`desert_cliff_${i}`, createRockClusterGroup(mats, s), x, z, 1.6 * s, 1.5 * s, r);
  });

  // Dead trees
  [
    [-19, 10, 1.0],
    [19, 10, 1.05],
  ].forEach(([x, z, s], i) => {
    addBox(`desert_tree_${i}`, createDeadTreeGroup(mats, s), x, z, 0.55, 0.55, i);
  });

  // Portal back to Wasteland
  const portalBack = createPortalGateGroup(mats, 0x38bdf8);
  portalBack.position.set(0, 0, 25);
  group.add(portalBack);
  portals.push({
    id: 'portal_to_wasteland_back',
    mesh: portalBack,
    targetEnv: 'wasteland',
    label: 'Barren Wasteland',
    x: 0,
    z: 25,
  });

  // Crystals & treasure chests in battlefield
  [
    { x: -19, z: -2, res: 'crystals' as const, amount: 4 },
    { x: 19, z: -2, res: 'gold' as const, amount: 45 },
    { x: -9, z: 18, res: 'stone' as const, amount: 6 },
    { x: 9, z: 18, res: 'wood' as const, amount: 6 },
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
    { x: -20, z: -20, gold: 120, crystals: 5 },
    { x: 20, z: -20, gold: 120, crystals: 5 },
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
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const dune = new THREE.Mesh(
      mats.trackGeo(new THREE.SphereGeometry(12, 12, 8)),
      mats.sandDesertMat,
    );
    dune.scale.set(1.6, 0.35, 1.0);
    dune.position.set(Math.cos(ang) * 46, -0.5, Math.sin(ang) * 46);
    addShadow(dune, false, true);
    group.add(dune);
  }

  return {
    id: 'desert',
    label: 'Desert Battlefield',
    group,
    halfSize,
    playerSpawn: { x: 0, z: 19 },
    storagePos: null,
    colliders,
    destructibles,
    chests,
    portals,
    enemySpawns: [
      { x: -7, z: 4, archetype: 'RAIDER' },
      { x: 7, z: 4, archetype: 'MARKSMAN' },
      { x: -8, z: -12, archetype: 'SENTINEL' },
      { x: 8, z: -12, archetype: 'SENTINEL' },
      { x: 0, z: -14, archetype: 'WARLORD_BOSS' },
    ],
    skyColor: 0xe6b576,
    fogColor: 0xe6b576,
    groundHeightAt: () => 0,
    dispose: () => mats.dispose(),
  };
}
