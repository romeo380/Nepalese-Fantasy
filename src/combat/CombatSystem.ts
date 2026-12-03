import * as THREE from 'three';
import { Enemy, EnemyProjectile } from '../characters/Enemy';
import { Player } from '../characters/Player';
import { BuiltEnvironment, DestructibleObject } from '../environments/EnvironmentBuilder';
import { AttackKind, calculateDamage } from './DamageSystem';

export interface ParticleBurstCallback {
  (x: number, y: number, z: number, colorHex: number, count: number): void;
}

export class CombatSystem {
  projectiles: EnemyProjectile[] = [];
  private readonly projGeo = new THREE.SphereGeometry(0.22, 8, 8);
  private readonly projMat = new THREE.MeshBasicMaterial({ color: 0xff8a2b });

  resolvePlayerAttack(params: {
    kind: Exclude<AttackKind, 'enemy'>;
    player: Player;
    attackPower: number;
    skillLevel: number;
    critChance: number;
    enemies: Enemy[];
    env: BuiltEnvironment;
    onEnemyHit: (enemy: Enemy, dmg: number, isCrit: boolean, killed: boolean) => void;
    onDestructibleHit: (dest: DestructibleObject, dmg: number, destroyed: boolean) => void;
    onParticles: ParticleBurstCallback;
  }): boolean {
    const {
      kind,
      player,
      attackPower,
      skillLevel,
      critChance,
      enemies,
      env,
      onEnemyHit,
      onDestructibleHit,
      onParticles,
    } = params;

    const range = kind === 'special' ? 6.2 : kind === 'heavy' ? 3.5 : kind === 'jump' ? 3.2 : 2.75;
    const minDot = kind === 'special' || kind === 'jump' ? -1.0 : -0.15;
    let landedHit = false;

    for (const enemy of enemies) {
      if (enemy.state === 'DEAD') continue;
      const dx = enemy.x - player.x;
      const dz = enemy.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + (enemy.isBoss ? 1.1 : 0.4)) continue;

      if (dist > 0.2) {
        const dot = (dx / dist) * player.facingX + (dz / dist) * player.facingZ;
        if (dot < minDot) continue;
      }

      const res = calculateDamage({
        baseAttack: attackPower,
        attackKind: kind,
        skillLevel,
        targetDefense: enemy.defense,
        critChance,
      });

      const dirX = dist > 0.05 ? dx / dist : player.facingX;
      const dirZ = dist > 0.05 ? dz / dist : player.facingZ;
      const killed = enemy.applyDamage(
        res.amount,
        dirX * res.knockbackForce,
        dirZ * res.knockbackForce,
      );
      landedHit = true;
      onParticles(enemy.x, 1.1, enemy.z, kind === 'special' ? 0x38bdf8 : 0xfbbf24, killed ? 18 : 9);
      onEnemyHit(enemy, res.amount, res.isCrit, killed);
    }

    for (const dest of env.destructibles) {
      if (dest.destroyed) continue;
      const dx = dest.x - player.x;
      const dz = dest.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + dest.radius * 0.5) continue;

      const res = calculateDamage({
        baseAttack: attackPower,
        attackKind: kind,
        skillLevel,
        targetDefense: 0,
        critChance,
      });
      dest.hp = Math.max(0, dest.hp - res.amount);
      dest.hitFlash = 0.14;
      const destroyed = dest.hp <= 0;
      if (destroyed) {
        dest.destroyed = true;
        dest.mesh.visible = false;
      }
      landedHit = true;
      onParticles(dest.x, 0.7, dest.z, 0xd97706, destroyed ? 14 : 5);
      onDestructibleHit(dest, res.amount, destroyed);
    }

    return landedHit;
  }

  spawnEnemyProjectile(
    scene: THREE.Object3D,
    x: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
  ): void {
    const mesh = new THREE.Mesh(this.projGeo, this.projMat);
    mesh.position.set(x, 1.15, z);
    scene.add(mesh);
    this.projectiles.push({ mesh, x, y: 1.15, z, vx, vz, damage, life: 2.2 });
  }

  updateProjectiles(
    dt: number,
    scene: THREE.Object3D,
    player: Player,
    playerDefense: number,
    onPlayerHit: (dmg: number) => void,
  ): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      const dist = Math.hypot(p.x - player.x, p.z - player.z);
      if (dist < 0.85 && player.y < 1.2) {
        const res = calculateDamage({
          baseAttack: p.damage,
          attackKind: 'enemy',
          skillLevel: 1,
          targetDefense: playerDefense,
          critChance: 0,
        });
        scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        if (player.takeDamage(res.amount)) {
          onPlayerHit(res.amount);
        }
        continue;
      }

      if (p.life <= 0) {
        scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  clearProjectiles(scene: THREE.Object3D): void {
    for (const p of this.projectiles) scene.remove(p.mesh);
    this.projectiles = [];
  }

  dispose(): void {
    this.projGeo.dispose();
    this.projMat.dispose();
  }
}
