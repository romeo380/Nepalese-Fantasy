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
  const halfSize = 34;
  const colliders: AABBCollider[] = [];
  const destructibles: DestructibleObject[] = [];
  const chests: ChestObject[] = [];
  const portals: PortalObject[] = [];

  const ground = new THREE.Mesh(mats.trackGeo(new THREE.PlaneGeometry(190, 190)), mats.sandWastelandMat);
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
    [-14, -8, 2.0, 0.3],
    [13, -12, 2.3, 1.1],
    [-16, 12, 1.9, -0.4],
    [16, 10, 2.2, 0.7],
    [0, -2, 1.5, 0.2],
    [-26, 0, 2.6, 0.5],
    [27, -2, 2.7, -0.5],
    [0, -30, 3.0, 0],
    [0, 30, 2.8, 0.4],
  ];
  rocks.forEach(([x, z, s, r], i) => {
    addBox(`waste_rock_${i}`, createRockClusterGroup(mats, s), x, z, 1.6 * s, 1.4 * s, r);
  });

  // Ruined outposts & broken walls
  addBox('waste_ruin_1', createPerimeterWallSegment(mats, 9, false), -9, -16, 4.6, 0.6, 0.2);
  addBox('waste_ruin_2', createPerimeterWallSegment(mats, 8, true), 11, 16, 4.2, 0.6, -0.25);
  addBox('waste_arch', createStoneArchwayGroup(mats), 0, -17, 2.3, 0.85, 0);

  // Dead twisted trees
  const trees: Array<[number, number, number]> = [
    [-6, 7, 1.15],
    [8, -6, 1.0],
    [-19, -15, 1.2],
    [19, 17, 1.1],
    [-8, 20, 0.95],
    [14, -21, 1.05],
  ];
  trees.forEach(([x, z, s], i) => {
    addBox(`waste_tree_${i}`, createDeadTreeGroup(mats, s), x, z, 0.55, 0.55, i * 0.9);
  });

  // Storage camp outpost
  const storagePos = { x: -4, z: 19 };
  const depot = createStorageDepotGroup(mats);
  depot.position.set(storagePos.x, 0, storagePos.z);
  group.add(depot);

  // Portal back to Factory & Portal forward to Desert Battlefield
  const portalBack = createPortalGateGroup(mats, 0xf59e0b);
  portalBack.position.set(4, 0, 24);
  group.add(portalBack);
  portals.push({
    id: 'portal_to_factory',
    mesh: portalBack,
    targetEnv: 'factory',
    label: 'Abandoned Factory',
    x: 4,
    z: 24,
  });

  const portalDesert = createPortalGateGroup(mats, 0xef4444);
  portalDesert.position.set(0, 0, -24);
  group.add(portalDesert);
  portals.push({
    id: 'portal_to_desert',
    mesh: portalDesert,
    targetEnv: 'desert',
    label: 'Desert Battlefield (Boss)',
    x: 0,
    z: -24,
  });

  // Hidden resource nodes & salvageable ruins
  const resSpecs: Array<{
    x: number;
    z: number;
    kind: 'crate' | 'barrel' | 'resource_node';
    res: 'wood' | 'stone' | 'gold' | 'crystals';
    amount: number;
  }> = [
    { x: -11, z: -2, kind: 'resource_node', res: 'crystals', amount: 3 },
    { x: 11, z: -4, kind: 'resource_node', res: 'gold', amount: 35 },
    { x: -20, z: 4, kind: 'resource_node', res: 'stone', amount: 7 },
    { x: 20, z: 4, kind: 'resource_node', res: 'wood', amount: 7 },
    { x: -7, z: -13, kind: 'crate', res: 'wood', amount: 5 },
    { x: 9, z: 12, kind: 'barrel', res: 'gold', amount: 26 },
    { x: 4, z: -10, kind: 'resource_node', res: 'crystals', amount: 3 },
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
    { x: -22, z: -20, gold: 75, crystals: 3 },
    { x: 22, z: -18, gold: 80, crystals: 3 },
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
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const mesa = new THREE.Mesh(
      mats.trackGeo(new THREE.CylinderGeometry(5, 9, 4.5, 7)),
      mats.cliffRockMat,
    );
    mesa.position.set(Math.cos(ang) * 42, 2.2, Math.sin(ang) * 42);
    addShadow(mesa, false, true);
    group.add(mesa);
  }

  return {
    id: 'wasteland',
    label: 'Barren Wasteland',
    group,
    halfSize,
    playerSpawn: { x: 0, z: 18 },
    storagePos,
    colliders,
    destructibles,
    chests,
    portals,
    enemySpawns: [
      { x: -8, z: 5, archetype: 'RAIDER' },
      { x: 8, z: 4, archetype: 'MARKSMAN' },
      { x: -6, z: -9, archetype: 'SENTINEL' },
      { x: 10, z: -7, archetype: 'RAIDER' },
      { x: 0, z: -13, archetype: 'MARKSMAN' },
      { x: -18, z: -12, archetype: 'SENTINEL' },
      { x: 18, z: -11, archetype: 'RAIDER' },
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
