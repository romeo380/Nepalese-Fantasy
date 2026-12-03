import * as THREE from 'three';
import { AABBCollider } from '../types/game';
import {
  addShadow,
  BuiltEnvironment,
  ChestObject,
  createBarrelGroup,
  createCrateGroup,
  createDeadTreeGroup,
  createPerimeterWallSegment,
  createPortalGateGroup,
  createResourceNodeGroup,
  createRockClusterGroup,
  createStoneArchwayGroup,
  createStorageDepotGroup,
  createTreasureChestGroup,
  DestructibleObject,
  MaterialLibrary,
  PortalObject,
} from './EnvironmentBuilder';

export function buildWastelandMap(maxAnisotropy: number): BuiltEnvironment {
  const mats = new MaterialLibrary(maxAnisotropy);
  const group = new THREE.Group();
  const halfSize = 54;
  const colliders: AABBCollider[] = [];
  const destructibles: DestructibleObject[] = [];
  const chests: ChestObject[] = [];
  const portals: PortalObject[] = [];

  const ground = new THREE.Mesh(mats.trackGeo(new THREE.PlaneGeometry(260, 260)), mats.sandWastelandMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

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

  // Rocky canyon formations
  const rocks: Array<[number, number, number, number]> = [
    [-21, -12, 2.2, 0.3],
    [20, -18, 2.5, 1.1],
    [-23, 18, 2.1, -0.4],
    [24, 15, 2.4, 0.7],
    [0, -3, 1.7, 0.2],
    [-40, 0, 2.9, 0.5],
    [41, -3, 3.0, -0.5],
    [0, -45, 3.2, 0],
    [0, 45, 3.0, 0.4],
    [-38, -32, 2.6, 0.9],
    [38, 30, 2.5, -0.8],
  ];
  rocks.forEach(([x, z, s, r], i) => {
    addBox(`waste_rock_${i}`, createRockClusterGroup(mats, s), x, z, 1.6 * s, 1.4 * s, r);
  });

  // Ruined outposts & broken walls
  addBox('waste_ruin_1', createPerimeterWallSegment(mats, 11, false), -14, -24, 5.6, 0.6, 0.2);
  addBox('waste_ruin_2', createPerimeterWallSegment(mats, 10, true), 16, 24, 5.2, 0.6, -0.25);
  addBox('waste_arch', createStoneArchwayGroup(mats), 0, -27, 2.3, 0.85, 0);

  // Dead twisted trees
  const trees: Array<[number, number, number]> = [
    [-9, 10, 1.15],
    [12, -9, 1.0],
    [-29, -22, 1.2],
    [29, 25, 1.1],
    [-12, 31, 0.95],
    [21, -32, 1.05],
    [-32, 7, 1.15],
    [34, -10, 1.0],
  ];
  trees.forEach(([x, z, s], i) => {
    addBox(`waste_tree_${i}`, createDeadTreeGroup(mats, s), x, z, 0.55, 0.55, i * 0.9);
  });

  // Storage camp outpost
  const storagePos = { x: -6, z: 28 };
  const depot = createStorageDepotGroup(mats);
  depot.position.set(storagePos.x, 0, storagePos.z);
  group.add(depot);

  // Portal back to Factory & Portal forward to Desert Battlefield
  const portalBack = createPortalGateGroup(mats, 0xf59e0b);
  portalBack.position.set(6, 0, 38);
  group.add(portalBack);
  portals.push({
    id: 'portal_to_factory',
    mesh: portalBack,
    targetEnv: 'factory',
    label: 'Abandoned Factory',
    x: 6,
    z: 38,
  });

  const portalDesert = createPortalGateGroup(mats, 0xef4444);
  portalDesert.position.set(0, 0, -39);
  group.add(portalDesert);
  portals.push({
    id: 'portal_to_desert',
    mesh: portalDesert,
    targetEnv: 'desert',
    label: 'Desert Battlefield (Boss)',
    x: 0,
    z: -39,
  });

  // Hidden resource nodes & salvageable ruins
  const resSpecs: Array<{
    x: number;
    z: number;
    kind: 'crate' | 'barrel' | 'resource_node';
    res: 'wood' | 'stone' | 'gold' | 'crystals';
    amount: number;
  }> = [
    { x: -15, z: -3, kind: 'resource_node', res: 'crystals', amount: 3 },
    { x: 16, z: -6, kind: 'resource_node', res: 'gold', amount: 35 },
    { x: -30, z: 6, kind: 'resource_node', res: 'stone', amount: 7 },
    { x: 30, z: 6, kind: 'resource_node', res: 'wood', amount: 7 },
    { x: -10, z: -19, kind: 'crate', res: 'wood', amount: 5 },
    { x: 14, z: 18, kind: 'barrel', res: 'gold', amount: 26 },
    { x: 6, z: -15, kind: 'resource_node', res: 'crystals', amount: 3 },
    { x: -28, z: -34, kind: 'resource_node', res: 'gold', amount: 40 },
    { x: 31, z: -28, kind: 'resource_node', res: 'stone', amount: 8 },
    { x: -26, z: 33, kind: 'crate', res: 'wood', amount: 6 },
  ];
  resSpecs.forEach((s, i) => {
    const mesh =
      s.kind === 'crate'
        ? createCrateGroup(mats)
        : s.kind === 'barrel'
          ? createBarrelGroup(mats, 0x7c3e26, true)
          : createResourceNodeGroup(mats, s.res);
    mesh.position.set(s.x, 0, s.z);
    group.add(mesh);
    destructibles.push({
      id: `waste_dest_${i}`,
      mesh,
      x: s.x,
      z: s.z,
      radius: 0.9,
      hp: 40,
      maxHp: 40,
      kind: s.kind,
      resourceType: s.res,
      amount: s.amount,
      destroyed: false,
      hitFlash: 0,
    });
  });

  // Chests
  [
    { x: -34, z: -29, gold: 75, crystals: 3 },
    { x: 34, z: -26, gold: 80, crystals: 3 },
    { x: 31, z: 30, gold: 85, crystals: 3 },
  ].forEach((c, i) => {
    const built = createTreasureChestGroup(mats);
    built.group.position.set(c.x, 0, c.z);
    group.add(built.group);
    chests.push({
      id: `waste_chest_${i}`,
      mesh: built.group,
      lid: built.lid,
      x: c.x,
      z: c.z,
      opened: false,
      gold: c.gold,
      crystals: c.crystals,
    });
  });

  // Distant wasteland mesas
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const mesa = new THREE.Mesh(
      mats.trackGeo(new THREE.CylinderGeometry(6, 10.5, 5.2, 7)),
      mats.cliffRockMat,
    );
    mesa.position.set(Math.cos(ang) * 65, 2.5, Math.sin(ang) * 65);
    addShadow(mesa, false, true);
    group.add(mesa);
  }

  return {
    id: 'wasteland',
    label: 'Barren Wasteland',
    group,
    halfSize,
    playerSpawn: { x: 0, z: 28 },
    storagePos,
    colliders,
    destructibles,
    chests,
    portals,
    enemySpawns: [
      { x: -11, z: 8, archetype: 'RAIDER' },
      { x: 12, z: 7, archetype: 'MARKSMAN' },
      { x: -9, z: -14, archetype: 'SENTINEL' },
      { x: 15, z: -11, archetype: 'RAIDER' },
      { x: 0, z: -20, archetype: 'MARKSMAN' },
      { x: -27, z: -18, archetype: 'SENTINEL' },
      { x: 27, z: -16, archetype: 'RAIDER' },
      { x: -25, z: 24, archetype: 'MARKSMAN' },
      { x: 24, z: 22, archetype: 'SENTINEL' },
    ],
    skyColor: 0x8e796a,
    fogColor: 0x8e796a,
    groundHeightAt: () => 0,
    updateDynamic: (t: number) => {
      const beacon = depot.children[depot.children.length - 1];
      if (beacon) beacon.rotation.y = t * 1.4;
    },
    dispose: () => mats.dispose(),
  };
}
