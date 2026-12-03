import * as THREE from 'three';
import { AABBCollider } from '../types/game';
import {
  addShadow,
  BuiltEnvironment,
  ChestObject,
  createBarrelGroup,
  createBoilerTankGroup,
  createCrateGroup,
  createDeadTreeGroup,
  createFactoryBuildingGroup,
  createOasisPoolGroup,
  createPerimeterWallSegment,
  createPortalGateGroup,
  createResourceNodeGroup,
  createRockClusterGroup,
  createRustedTruckGroup,
  createStoneArchwayGroup,
  createStorageDepotGroup,
  createTreasureChestGroup,
  createWatchtowerGroup,
  DestructibleObject,
  MaterialLibrary,
  PortalObject,
} from './EnvironmentBuilder';

export function buildFactoryMap(maxAnisotropy: number): BuiltEnvironment {
  const mats = new MaterialLibrary(maxAnisotropy);
  const group = new THREE.Group();
  const halfSize = 32;
  const colliders: AABBCollider[] = [];
  const destructibles: DestructibleObject[] = [];
  const chests: ChestObject[] = [];
  const portals: PortalObject[] = [];

  // Extended desert terrain beyond playable bounds for seamless horizon fog fade
  const groundGeo = mats.trackGeo(new THREE.PlaneGeometry(180, 180, 1, 1));
  const ground = new THREE.Mesh(groundGeo, mats.sandFactoryMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Weathered cracked concrete industrial apron in center-east
  const yardCanvas = document.createElement('canvas');
  yardCanvas.width = 256;
  yardCanvas.height = 256;
  const yctx = yardCanvas.getContext('2d')!;
  yctx.fillStyle = '#8b7b66';
  yctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    yctx.fillStyle = i % 2 === 0 ? '#776754' : '#9c8b74';
    yctx.globalAlpha = 0.28;
    yctx.fillRect(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 28, 6 + Math.random() * 20);
  }
  yctx.globalAlpha = 0.35;
  yctx.strokeStyle = '#504335';
  yctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    yctx.beginPath();
    yctx.moveTo(x, 0);
    yctx.lineTo(x, 256);
    yctx.moveTo(0, x);
    yctx.lineTo(256, x);
    yctx.stroke();
  }
  const yardTex = new THREE.CanvasTexture(yardCanvas);
  yardTex.colorSpace = THREE.SRGBColorSpace;
  yardTex.wrapS = THREE.RepeatWrapping;
  yardTex.wrapT = THREE.RepeatWrapping;
  yardTex.repeat.set(3, 2);
  mats.textures.push(yardTex);

  const yardMat = mats.trackMat(
    new THREE.MeshStandardMaterial({ map: yardTex, roughness: 0.92, metalness: 0.05 }),
  );
  const yardSlab = new THREE.Mesh(mats.trackGeo(new THREE.BoxGeometry(18, 0.06, 12)), yardMat);
  yardSlab.position.set(10, 0.03, -8);
  yardSlab.receiveShadow = true;
  group.add(yardSlab);

  const addBoxProp = (
    id: string,
    obj: THREE.Object3D,
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    rotY = 0,
  ) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    group.add(obj);
    colliders.push({
      id,
      minX: x - halfW,
      maxX: x + halfW,
      minZ: z - halfD,
      maxZ: z + halfD,
    });
  };

  // 1. Main Ruined Brick Factory + Twin Smokestacks + Spherical Tank (Upper Right)
  const factory = createFactoryBuildingGroup(mats);
  addBoxProp('factory_hall', factory, 13, -17, 7.5, 4.2, -0.12);

  // 2. Rusted Pickup Truck parked near Factory gate
  const truck = createRustedTruckGroup(mats);
  addBoxProp('rusted_truck', truck, 16, -6, 2.0, 1.1, 0.35);

  // 3. Oasis Waterfall Pool + Bridge (Upper Left)
  const oasis = createOasisPoolGroup(mats);
  addBoxProp('oasis_pool', oasis, -21, -20, 5.6, 5.4, 0.15);

  // 4. Stone Archway leading toward Wasteland Portal
  const archway = createStoneArchwayGroup(mats);
  addBoxProp('stone_arch', archway, -9, -18, 2.4, 0.9, 0.2);

  // 5. Wooden Watchtower with Red Banner (Mid Left)
  const watchtower = createWatchtowerGroup(mats);
  addBoxProp('watchtower', watchtower, -20, -2, 1.8, 1.8, 0.25);

  // 6. Massive Rusted Boiler Tank + Broken Perimeter Wall (Bottom Left)
  const boiler = createBoilerTankGroup(mats);
  addBoxProp('boiler_tank', boiler, -19, 17, 3.0, 1.6, 0.1);

  const wallSW = createPerimeterWallSegment(mats, 12, true);
  addBoxProp('wall_sw', wallSW, -12, 24, 6.2, 0.7, 0);

  const wallSE = createPerimeterWallSegment(mats, 11, true);
  addBoxProp('wall_se', wallSE, 14, 23, 5.6, 0.7, -0.05);

  // 7. Outer natural sandstone cliff clusters framing perimeter (no floating void edges)
  const rockPlacements: Array<[number, number, number, number]> = [
    [-29, 22, 2.2, 0.4],
    [27, 22, 2.4, -0.5],
    [28, -22, 2.6, 0.9],
    [-28, -27, 2.8, 1.1],
    [29, 2, 1.9, 0.2],
    [-29, 8, 1.8, -0.6],
  ];
  rockPlacements.forEach(([rx, rz, sc, rot], idx) => {
    const rock = createRockClusterGroup(mats, sc);
    addBoxProp(`cliff_${idx}`, rock, rx, rz, 1.8 * sc, 1.6 * sc, rot);
  });

  // Dead desert trees
  const treeCoords: Array<[number, number, number]> = [
    [-11, -7, 1.1],
    [2, -16, 0.95],
    [21, 9, 1.15],
    [-10, 15, 1.05],
    [6, 17, 0.9],
  ];
  treeCoords.forEach(([tx, tz, sc], idx) => {
    const tree = createDeadTreeGroup(mats, sc);
    addBoxProp(`tree_${idx}`, tree, tx, tz, 0.55, 0.55, idx * 1.1);
  });

  // 8. Supply Storage Depot (Safe anchor near spawn)
  const storagePos = { x: -7, z: 7 };
  const depot = createStorageDepotGroup(mats);
  depot.position.set(storagePos.x, 0, storagePos.z);
  group.add(depot);

  // 9. Portal Gate to Barren Wasteland
  const portalWasteland = createPortalGateGroup(mats, 0x38bdf8);
  portalWasteland.position.set(-4, 0, -23);
  group.add(portalWasteland);
  portals.push({
    id: 'portal_to_wasteland',
    mesh: portalWasteland,
    targetEnv: 'wasteland',
    label: 'Barren Wasteland',
    x: -4,
    z: -23,
  });

  // 10. Destructible Crates, Barrels & Resource Nodes
  const crateSpecs: Array<{
    x: number;
    z: number;
    kind: 'crate' | 'barrel' | 'resource_node';
    res: 'wood' | 'stone' | 'gold' | 'crystals';
    amount: number;
    color?: number;
    burning?: boolean;
  }> = [
    { x: 4, z: 3, kind: 'crate', res: 'wood', amount: 4 },
    { x: 5.5, z: 2.2, kind: 'crate', res: 'gold', amount: 18 },
    { x: -13, z: -2, kind: 'barrel', res: 'stone', amount: 4, color: 0xb03a2e, burning: true },
    { x: -14.5, z: 2, kind: 'barrel', res: 'gold', amount: 22, color: 0x2e6d9e },
    { x: 9, z: -10, kind: 'crate', res: 'wood', amount: 5 },
    { x: 11, z: -9, kind: 'barrel', res: 'stone', amount: 5, color: 0x8b4a2b },
    { x: 11, z: 12, kind: 'barrel', res: 'gold', amount: 25, color: 0xb03a2e },
    { x: 12.6, z: 12.5, kind: 'crate', res: 'wood', amount: 4 },
    { x: -3, z: -12, kind: 'resource_node', res: 'stone', amount: 6 },
    { x: 20, z: -1, kind: 'resource_node', res: 'wood', amount: 6 },
    { x: -17, z: -12, kind: 'resource_node', res: 'crystals', amount: 2 },
    { x: 20, z: 16, kind: 'resource_node', res: 'gold', amount: 30 },
  ];

  crateSpecs.forEach((spec, idx) => {
    let mesh: THREE.Group;
    if (spec.kind === 'crate') mesh = createCrateGroup(mats, 1.05);
    else if (spec.kind === 'barrel') mesh = createBarrelGroup(mats, spec.color ?? 0x8b4a2b, spec.burning);
    else mesh = createResourceNodeGroup(mats, spec.res);

    mesh.position.set(spec.x, 0, spec.z);
    group.add(mesh);
    destructibles.push({
      id: `factory_dest_${idx}`,
      mesh,
      x: spec.x,
      z: spec.z,
      radius: 0.9,
      hp: spec.kind === 'resource_node' ? 45 : 30,
      maxHp: spec.kind === 'resource_node' ? 45 : 30,
      kind: spec.kind,
      resourceType: spec.res,
      amount: spec.amount,
      destroyed: false,
      hitFlash: 0,
    });
  });

  // 11. Treasure Chests
  const chestCoords = [
    { x: 22, z: -13, gold: 55, crystals: 2 },
    { x: -21, z: 11, gold: 45, crystals: 1 },
  ];
  chestCoords.forEach((c, idx) => {
    const built = createTreasureChestGroup(mats);
    built.group.position.set(c.x, 0, c.z);
    built.group.rotation.y = idx === 0 ? -0.6 : 0.7;
    group.add(built.group);
    chests.push({
      id: `factory_chest_${idx}`,
      mesh: built.group,
      lid: built.lid,
      x: c.x,
      z: c.z,
      opened: false,
      gold: c.gold,
      crystals: c.crystals,
    });
  });

  // Extra decorative static sand mounds on perimeter
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const mound = new THREE.Mesh(
      mats.trackGeo(new THREE.ConeGeometry(8, 2.2, 7)),
      mats.sandFactoryMat,
    );
    mound.position.set(Math.cos(ang) * 37, 0.9, Math.sin(ang) * 37);
    addShadow(mound, false, true);
    group.add(mound);
  }

  return {
    id: 'factory',
    label: 'Abandoned Industrial Factory',
    group,
    halfSize,
    playerSpawn: { x: 0, z: 7 },
    storagePos,
    colliders,
    destructibles,
    chests,
    portals,
    enemySpawns: [
      { x: 9, z: -1, archetype: 'RAIDER' },
      { x: -10, z: -6, archetype: 'RAIDER' },
      { x: 15, z: 6, archetype: 'MARKSMAN' },
      { x: 2, z: -14, archetype: 'SENTINEL' },
      { x: -15, z: 9, archetype: 'RAIDER' },
      { x: 18, z: -11, archetype: 'MARKSMAN' },
    ],
    skyColor: 0xdab07a,
    fogColor: 0xdab07a,
    groundHeightAt: () => 0,
    updateDynamic: (t: number) => {
      const beacon = depot.children[depot.children.length - 1];
      if (beacon) {
        beacon.rotation.y = t * 1.4;
        beacon.position.y = 3.55 + Math.sin(t * 2.5) * 0.12;
      }
      portalWasteland.children[portalWasteland.children.length - 1].rotation.z = Math.sin(t * 2) * 0.02;
    },
    dispose: () => mats.dispose(),
  };
}
