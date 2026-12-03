import * as THREE from 'three';
import { ResourceType } from '../types/game';

export interface LootDrop {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  kind: ResourceType | 'health_potion';
  amount: number;
  bobPhase: number;
}

export class LootManager {
  drops: LootDrop[] = [];
  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: Map<string, THREE.Material> = new Map();
  private nextId = 1;

  constructor() {
    this.sharedGeos.push(new THREE.OctahedronGeometry(0.28, 0));
    this.sharedGeos.push(new THREE.BoxGeometry(0.36, 0.24, 0.36));
    this.sharedGeos.push(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 8));

    const palette: Record<string, number> = {
      wood: 0x9c6638,
      stone: 0x9ca3af,
      gold: 0xf5c451,
      crystals: 0x38bdf8,
      health_potion: 0xef4444,
    };

    for (const [key, hex] of Object.entries(palette)) {
      this.sharedMats.set(
        key,
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: key === 'crystals' || key === 'gold' ? 0.9 : 0.35,
          roughness: 0.28,
          metalness: key === 'gold' ? 0.85 : 0.2,
        }),
      );
    }
  }

  spawnDrop(
    scene: THREE.Object3D,
    x: number,
    z: number,
    kind: ResourceType | 'health_potion',
    amount: number,
  ): void {
    const g = new THREE.Group();
    const mat = this.sharedMats.get(kind) ?? this.sharedMats.get('gold')!;
    const geo =
      kind === 'wood' || kind === 'stone'
        ? this.sharedGeos[1]
        : kind === 'health_potion'
          ? this.sharedGeos[2]
          : this.sharedGeos[0];

    const itemMesh = new THREE.Mesh(geo, mat);
    itemMesh.position.y = 0.42;
    itemMesh.castShadow = true;
    g.add(itemMesh);

    const ox = x + (Math.random() - 0.5) * 1.1;
    const oz = z + (Math.random() - 0.5) * 1.1;
    g.position.set(ox, 0, oz);
    scene.add(g);

    this.drops.push({
      id: `drop_${this.nextId++}`,
      mesh: g,
      x: ox,
      z: oz,
      kind,
      amount,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    scene: THREE.Object3D,
    onCollect: (kind: ResourceType | 'health_potion', amount: number, x: number, z: number) => void,
  ): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.bobPhase += dt * 4.2;
      d.mesh.children[0].rotation.y += dt * 2.4;
      d.mesh.children[0].position.y = 0.42 + Math.sin(d.bobPhase) * 0.12;

      const dx = playerX - d.x;
      const dz = playerZ - d.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 3.2 && dist > 0.01) {
        const pull = 10.5 * dt;
        d.x += (dx / dist) * pull;
        d.z += (dz / dist) * pull;
        d.mesh.position.set(d.x, 0, d.z);
      }

      if (dist < 1.05) {
        scene.remove(d.mesh);
        this.drops.splice(i, 1);
        onCollect(d.kind, d.amount, d.x, d.z);
      }
    }
  }

  clear(scene: THREE.Object3D): void {
    for (const d of this.drops) scene.remove(d.mesh);
    this.drops = [];
  }

  dispose(): void {
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
