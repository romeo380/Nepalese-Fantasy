import * as THREE from 'three';
import { EnemyArchetype } from '../types/game';
import { NavigationGrid } from '../world/Navigation';

export type EnemyAIState = 'IDLE' | 'PATROL' | 'CHASE' | 'WINDUP' | 'ATTACK' | 'COOLDOWN' | 'DEAD';

export interface EnemyProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
}

export class Enemy {
  readonly id: string;
  readonly archetype: EnemyArchetype;
  readonly name: string;
  readonly group = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly hpBarBg: THREE.Mesh;
  readonly hpBarFill: THREE.Mesh;
  readonly telegraphRing: THREE.Mesh;
  readonly shadowMesh: THREE.Mesh;

  private readonly bodyMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly weaponArm: THREE.Object3D;

  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  vx = 0;
  vz = 0;

  hp: number;
  maxHp: number;
  defense: number;
  damage: number;
  speed: number;
  detectRange: number;
  attackRange: number;
  xpReward: number;
  isBoss: boolean;
  phase = 1;

  state: EnemyAIState = 'PATROL';
  stateTimer = 0;
  patrolTargetX: number;
  patrolTargetZ: number;
  hitFlashTimer = 0;
  deathTimer = 0;
  removed = false;

  private animClock = Math.random() * 10;
  private attackCommitted = false;

  constructor(
    id: string,
    archetype: EnemyArchetype,
    x: number,
    z: number,
    contactShadowMat: THREE.MeshBasicMaterial,
  ) {
    this.id = id;
    this.archetype = archetype;
    this.x = x;
    this.z = z;
    this.homeX = x;
    this.homeZ = z;
    this.patrolTargetX = x;
    this.patrolTargetZ = z;
    this.isBoss = archetype === 'WARLORD_BOSS';

    if (archetype === 'RAIDER') {
      this.name = 'Desert Raider';
      this.maxHp = 68;
      this.defense = 2;
      this.damage = 11;
      this.speed = 4.5;
      this.detectRange = 13;
      this.attackRange = 2.0;
      this.xpReward = 35;
    } else if (archetype === 'MARKSMAN') {
      this.name = 'Ash Marksman';
      this.maxHp = 54;
      this.defense = 1;
      this.damage = 13;
      this.speed = 3.8;
      this.detectRange = 16;
      this.attackRange = 9.5;
      this.xpReward = 45;
    } else if (archetype === 'SENTINEL') {
      this.name = 'Iron Sentinel';
      this.maxHp = 115;
      this.defense = 6;
      this.damage = 18;
      this.speed = 3.6;
      this.detectRange = 13;
      this.attackRange = 2.8;
      this.xpReward = 65;
    } else {
      this.name = 'Obsidian Warlord';
      this.maxHp = 520;
      this.defense = 9;
      this.damage = 25;
      this.speed = 4.1;
      this.detectRange = 19;
      this.attackRange = 3.6;
      this.xpReward = 260;
    }
    this.hp = this.maxHp;

    // Build articulated composite 3-10 part 3D model
    const { arm } = this.buildCompositeMesh();
    this.weaponArm = arm;
    this.group.add(this.bodyGroup);

    // Grounded radial contact shadow
    const shadowScale = this.isBoss ? 1.85 : 0.95;
    this.shadowMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(shadowScale, 16)),
      contactShadowMat,
    );
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.02;
    this.group.add(this.shadowMesh);

    // Telegraph ring
    const ringRadius = this.isBoss ? 4.2 : this.archetype === 'SENTINEL' ? 2.4 : 1.65;
    this.telegraphRing = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(ringRadius * 0.82, ringRadius, 24)),
      new THREE.MeshBasicMaterial({
        color: 0xff3b30,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.telegraphRing.rotation.x = -Math.PI / 2;
    this.telegraphRing.position.y = 0.05;
    this.telegraphRing.visible = false;
    this.group.add(this.telegraphRing);

    // Floating world-space health bar
    const barW = this.isBoss ? 2.6 : 1.4;
    const barY = this.isBoss ? 3.9 : 2.55;
    this.hpBarBg = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(barW, 0.18)),
      new THREE.MeshBasicMaterial({ color: 0x11131a, side: THREE.DoubleSide }),
    );
    this.hpBarBg.position.y = barY;
    this.group.add(this.hpBarBg);

    this.hpBarFill = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(barW - 0.06, 0.12)),
      new THREE.MeshBasicMaterial({
        color: this.isBoss ? 0xf59e0b : 0xef4444,
        side: THREE.DoubleSide,
      }),
    );
    this.hpBarFill.position.set(0, barY, 0.01);
    this.group.add(this.hpBarFill);

    this.group.position.set(x, 0, z);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private makeMat(color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    this.bodyMaterials.push(m);
    return m;
  }

  private buildCompositeMesh(): { arm: THREE.Object3D } {
    const scale = this.isBoss ? 1.68 : this.archetype === 'SENTINEL' ? 1.18 : 1.0;
    const primaryColor =
      this.archetype === 'RAIDER'
        ? 0x8f2d27
        : this.archetype === 'MARKSMAN'
          ? 0x2d4a5e
          : this.archetype === 'SENTINEL'
            ? 0x5d4c3b
            : 0x1c1724;
    const accentColor = this.isBoss ? 0xd4a24c : this.archetype === 'SENTINEL' ? 0xb08a42 : 0x706c66;

    const armorMat = this.makeMat(primaryColor, 0.72, 0.25);
    const metalMat = this.makeMat(accentColor, 0.34, 0.8);
    const clothMat = this.makeMat(0x232530, 0.85, 0.05);
    const visorMat = new THREE.MeshStandardMaterial({
      color: this.isBoss ? 0xff4d2e : 0xffb703,
      emissive: this.isBoss ? 0xff2a00 : 0xd97706,
      emissiveIntensity: 1.4,
    });
    this.bodyMaterials.push(visorMat);

    // Legs
    for (const lx of [-0.22, 0.22]) {
      const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.75, 0.26)), clothMat);
      leg.position.set(lx, 0.38, 0);
      leg.castShadow = true;
      this.bodyGroup.add(leg);
    }

    // Torso & chestplate
    const torso = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.82, 0.44)), armorMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    this.bodyGroup.add(torso);

    // Shoulder pauldrons
    for (const sx of [-0.46, 0.46]) {
      const pauldron = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 10, 8)), metalMat);
      pauldron.position.set(sx, 1.42, 0);
      pauldron.castShadow = true;
      this.bodyGroup.add(pauldron);
    }

    // Helmet + glowing visor
    const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.44, 0.42)), metalMat);
    head.position.y = 1.78;
    head.castShadow = true;
    this.bodyGroup.add(head);

    const visor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.3, 0.1, 0.08)), visorMat);
    visor.position.set(0, 1.8, 0.21);
    this.bodyGroup.add(visor);

    // Horns for Sentinel & Boss
    if (this.isBoss || this.archetype === 'SENTINEL') {
      for (const hx of [-0.24, 0.24]) {
        const horn = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.09, 0.45, 6)), metalMat);
        horn.position.set(hx, 2.08, 0);
        horn.rotation.z = hx < 0 ? 0.42 : -0.42;
        this.bodyGroup.add(horn);
      }
    }

    // Shield for Sentinel
    if (this.archetype === 'SENTINEL') {
      const shield = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 1.15, 0.72)), metalMat);
      shield.position.set(-0.56, 1.12, 0.26);
      shield.castShadow = true;
      this.bodyGroup.add(shield);
    }

    // Weapon Arm Pivot
    const arm = new THREE.Group();
    arm.position.set(0.52, 1.38, 0.05);
    const bladeLen = this.isBoss ? 1.55 : this.archetype === 'MARKSMAN' ? 0.9 : 1.05;
    const weapon = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, bladeLen, 0.16)),
      metalMat,
    );
    weapon.position.set(0, 0.22, 0.45);
    weapon.rotation.x = Math.PI / 3;
    weapon.castShadow = true;
    arm.add(weapon);
    this.bodyGroup.add(arm);

    this.bodyGroup.scale.setScalar(scale);
    return { arm };
  }

  applyDamage(amount: number, knockX: number, knockZ: number): boolean {
    if (this.state === 'DEAD') return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTimer = 0.12;
    this.vx += knockX;
    this.vz += knockZ;

    if (this.isBoss && this.hp < this.maxHp * 0.5) {
      this.phase = 2;
    }

    if (this.hp <= 0) {
      this.state = 'DEAD';
      this.deathTimer = 0.42;
      this.telegraphRing.visible = false;
      return true;
    }
    return false;
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    nav: NavigationGrid,
    cameraQuat: THREE.Quaternion,
    canTakeAttackToken: () => boolean,
    onTelegraphStart: () => void,
    onMeleeHit: (damage: number, range: number) => void,
    onSpawnProjectile: (vx: number, vz: number, damage: number) => void,
  ): void {
    this.animClock += dt;

    // Orient HP bar toward camera
    this.hpBarBg.quaternion.copy(cameraQuat);
    this.hpBarFill.quaternion.copy(cameraQuat);

    const hpRatio = Math.max(0.001, this.hp / this.maxHp);
    this.hpBarFill.scale.x = hpRatio;
    const fullW = this.isBoss ? 2.54 : 1.34;
    this.hpBarFill.position.x = -fullW * (1 - hpRatio) * 0.5;

    // Hit flash tint
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.bodyMaterials.forEach((m) => m.emissive.setHex(0xffffff));
      this.bodyMaterials.forEach((m) => (m.emissiveIntensity = 0.85));
    } else {
      this.bodyMaterials.forEach((m, idx) => {
        if (idx === this.bodyMaterials.length - 1) return; // keep visor glow
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      });
    }

    if (this.state === 'DEAD') {
      this.deathTimer -= dt;
      const p = 1 - Math.max(0, this.deathTimer) / 0.42;
      this.bodyGroup.rotation.x = p * 1.45;
      this.bodyGroup.position.y = -p * 0.2;
      this.hpBarBg.visible = false;
      this.hpBarFill.visible = false;
      if (this.deathTimer <= 0) this.removed = true;
      return;
    }

    // Apply knockback decay
    if (Math.hypot(this.vx, this.vz) > 0.05) {
      const next = nav.resolveCircleCollision(this.x + this.vx * dt, this.z + this.vz * dt, 0.6);
      this.x = next.x;
      this.z = next.z;
      this.vx *= Math.exp(-9 * dt);
      this.vz *= Math.exp(-9 * dt);
    }

    const dx = playerX - this.x;
    const dz = playerZ - this.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 0.01 ? dx / dist : 0;
    const dirZ = dist > 0.01 ? dz / dist : 1;

    this.stateTimer -= dt;

    if (this.state === 'PATROL') {
      if (dist <= this.detectRange) {
        this.state = 'CHASE';
      } else {
        const pdx = this.patrolTargetX - this.x;
        const pdz = this.patrolTargetZ - this.z;
        const pdist = Math.hypot(pdx, pdz);
        if (pdist < 0.6 || this.stateTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          this.patrolTargetX = this.homeX + Math.cos(ang) * 4.5;
          this.patrolTargetZ = this.homeZ + Math.sin(ang) * 4.5;
          this.stateTimer = 3.0 + Math.random() * 2.0;
        } else {
          const mx = (pdx / pdist) * this.speed * 0.5 * dt;
          const mz = (pdz / pdist) * this.speed * 0.5 * dt;
          const next = nav.resolveCircleCollision(this.x + mx, this.z + mz, 0.6);
          this.x = next.x;
          this.z = next.z;
          this.bodyGroup.rotation.y = Math.atan2(pdx, pdz);
        }
      }
    } else if (this.state === 'CHASE') {
      this.bodyGroup.rotation.y = Math.atan2(dirX, dirZ);

      if (dist > this.detectRange * 1.45 && !this.isBoss) {
        this.state = 'PATROL';
      } else if (this.archetype === 'MARKSMAN') {
        // Kiter policy: back off if too close, shoot from range
        if (dist < 4.8) {
          const next = nav.resolveCircleCollision(
            this.x - dirX * this.speed * 0.85 * dt,
            this.z - dirZ * this.speed * 0.85 * dt,
            0.6,
          );
          this.x = next.x;
          this.z = next.z;
        } else if (dist <= this.attackRange && canTakeAttackToken()) {
          this.startWindup(0.55, onTelegraphStart);
        } else {
          const next = nav.resolveCircleCollision(
            this.x + dirX * this.speed * dt,
            this.z + dirZ * this.speed * dt,
            0.6,
          );
          this.x = next.x;
          this.z = next.z;
        }
      } else {
        if (dist <= this.attackRange && canTakeAttackToken()) {
          const windup = this.isBoss ? (this.phase === 2 ? 0.55 : 0.7) : 0.48;
          this.startWindup(windup, onTelegraphStart);
        } else {
          const spd = this.isBoss && this.phase === 2 ? this.speed * 1.2 : this.speed;
          const next = nav.resolveCircleCollision(
            this.x + dirX * spd * dt,
            this.z + dirZ * spd * dt,
            this.isBoss ? 0.95 : 0.6,
          );
          this.x = next.x;
          this.z = next.z;
        }
      }
    } else if (this.state === 'WINDUP') {
      this.bodyGroup.rotation.y = Math.atan2(dirX, dirZ);
      this.telegraphRing.visible = true;
      const pulse = 0.85 + Math.sin(this.animClock * 22) * 0.12;
      this.telegraphRing.scale.setScalar(pulse);
      this.weaponArm.rotation.x = -1.2;

      if (this.stateTimer <= 0) {
        this.state = 'ATTACK';
        this.stateTimer = 0.25;
        this.attackCommitted = false;
        this.telegraphRing.visible = false;
      }
    } else if (this.state === 'ATTACK') {
      this.weaponArm.rotation.x = 1.1;
      if (!this.attackCommitted) {
        this.attackCommitted = true;
        if (this.archetype === 'MARKSMAN') {
          onSpawnProjectile(dirX * 13.5, dirZ * 13.5, this.damage);
        } else {
          // Sentinel & Boss lunge slightly forward
          if (this.archetype === 'SENTINEL' || this.isBoss) {
            const next = nav.resolveCircleCollision(
              this.x + dirX * 1.4,
              this.z + dirZ * 1.4,
              this.isBoss ? 0.95 : 0.6,
            );
            this.x = next.x;
            this.z = next.z;
          }
          onMeleeHit(this.damage, this.attackRange + 0.75);
          if (this.isBoss && this.phase === 2) {
            // Phase 2 spread bolts
            for (const angOff of [-0.35, 0, 0.35]) {
              const a = Math.atan2(dirX, dirZ) + angOff;
              onSpawnProjectile(Math.sin(a) * 11, Math.cos(a) * 11, Math.round(this.damage * 0.65));
            }
          }
        }
      }
      if (this.stateTimer <= 0) {
        this.state = 'COOLDOWN';
        this.stateTimer = this.isBoss ? (this.phase === 2 ? 0.85 : 1.2) : 1.0;
        this.weaponArm.rotation.x = 0;
      }
    } else if (this.state === 'COOLDOWN') {
      this.weaponArm.rotation.x = THREE.MathUtils.lerp(this.weaponArm.rotation.x, 0, dt * 8);
      if (this.stateTimer <= 0) {
        this.state = 'CHASE';
      }
    }

    // Subtle walk bob
    const isMoving = this.state === 'CHASE' || this.state === 'PATROL';
    this.bodyGroup.position.y = isMoving ? Math.abs(Math.sin(this.animClock * 9)) * 0.08 : 0;
    this.group.position.set(this.x, 0, this.z);
  }

  private startWindup(duration: number, onTelegraphStart: () => void): void {
    this.state = 'WINDUP';
    this.stateTimer = duration;
    onTelegraphStart();
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.bodyMaterials.forEach((m) => m.dispose());
  }
}
