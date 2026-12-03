import * as THREE from 'three';
import { AnimationController } from '../characters/AnimationController';
import { COLS, ROWS, WarriorAtlasSet } from '../characters/SpriteAtlasProcessor';
import { AnimState } from '../types/game';
import { NavigationGrid, Vec2 } from '../world/Navigation';

export class Player {
  readonly group = new THREE.Group();
  readonly spriteMesh: THREE.Mesh;
  readonly spriteMat: THREE.MeshBasicMaterial;
  readonly shadowMesh: THREE.Mesh;
  readonly moveRing: THREE.Mesh;
  readonly slashArc: THREE.Mesh;
  readonly dragonWave: THREE.Mesh;

  readonly anim = new AnimationController();
  private readonly atlases: WarriorAtlasSet;

  x = 0;
  z = 7;
  y = 0;
  vy = 0;
  grounded = true;
  facingX = 0;
  facingZ = 1;

  hp = 120;
  maxHp = 120;
  stamina = 100;
  maxStamina = 100;

  isDead = false;
  invulnTimer = 0;
  hitFlashTimer = 0;

  private slashTimer = 0;
  private dragonTimer = 0;
  private squashX = 1;
  private squashY = 1;

  movePath: Vec2[] = [];
  private pathRingTimer = 0;

  constructor(atlases: WarriorAtlasSet, contactShadowMat: THREE.MeshBasicMaterial) {
    this.atlases = atlases;

    const planeGeo = new THREE.PlaneGeometry(3.1, 3.1);
    planeGeo.translate(0, 1.55, 0); // Bottom-center pivot grounded at y=0

    const initTex = atlases.get(AnimState.IDLE) ?? Array.from(atlases.values())[0];
    this.spriteMat = new THREE.MeshBasicMaterial({
      map: initTex,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    });
    this.spriteMesh = new THREE.Mesh(planeGeo, this.spriteMat);
    this.spriteMesh.renderOrder = 2;
    this.group.add(this.spriteMesh);

    this.shadowMesh = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20), contactShadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.025;
    this.group.add(this.shadowMesh);

    this.moveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.48, 24),
      new THREE.MeshBasicMaterial({
        color: 0xf5c451,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    this.moveRing.rotation.x = -Math.PI / 2;
    this.moveRing.position.y = 0.04;
    this.moveRing.visible = false;

    // 3D slash arc VFX
    this.slashArc = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 2.2, 24, 1, -Math.PI * 0.45, Math.PI * 0.9),
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.slashArc.rotation.x = -Math.PI / 2;
    this.slashArc.position.y = 1.05;
    this.slashArc.visible = false;
    this.group.add(this.slashArc);

    // 3D blue lightning dragon shockwave ring
    this.dragonWave = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 5.2, 32),
      new THREE.MeshBasicMaterial({
        color: 0x4cc9f0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.dragonWave.rotation.x = -Math.PI / 2;
    this.dragonWave.position.y = 0.08;
    this.dragonWave.visible = false;
    this.group.add(this.dragonWave);

    this.syncSpriteUV();
  }

  setPosition(x: number, z: number): void {
    this.x = x;
    this.z = z;
    this.y = 0;
    this.vy = 0;
    this.grounded = true;
    this.movePath = [];
    this.group.position.set(x, 0, z);
  }

  setClickTarget(wx: number, wz: number, nav: NavigationGrid): void {
    if (this.isDead) return;
    this.movePath = nav.findPath(this.x, this.z, wx, wz);
    this.moveRing.position.set(wx, 0.04, wz);
    this.moveRing.visible = true;
    this.pathRingTimer = 0.9;
  }

  triggerJump(): boolean {
    if (!this.grounded || this.isDead) return false;
    this.grounded = false;
    this.vy = 9.2;
    this.squashX = 0.85;
    this.squashY = 1.18;
    this.anim.play(AnimState.JUMP, true);
    return true;
  }

  triggerSlashEffect(heavy: boolean): void {
    this.slashTimer = heavy ? 0.34 : 0.2;
    this.slashArc.visible = true;
    (this.slashArc.material as THREE.MeshBasicMaterial).color.setHex(heavy ? 0xff9f1c : 0xe0f2fe);
    const angle = Math.atan2(this.facingX, this.facingZ);
    this.slashArc.rotation.z = angle - Math.PI / 2;
    this.slashArc.scale.setScalar(heavy ? 1.35 : 0.95);
  }

  triggerDragonWave(): void {
    this.dragonTimer = 0.6;
    this.dragonWave.visible = true;
    this.dragonWave.scale.setScalar(0.25);
  }

  takeDamage(amount: number): boolean {
    if (this.isDead || this.invulnTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.45;
    this.hitFlashTimer = 0.16;

    if (this.hp <= 0) {
      this.isDead = true;
      this.movePath = [];
      this.anim.play(AnimState.DEATH, true);
    } else if (!this.anim.isMovementLocked()) {
      this.anim.play(AnimState.HIT, true);
    }
    return true;
  }

  update(
    dt: number,
    inputX: number,
    inputZ: number,
    sprintHeld: boolean,
    cameraYaw: number,
    cameraQuat: THREE.Quaternion,
    nav: NavigationGrid,
  ): void {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    // Passive stamina regeneration when not sprinting
    if (!sprintHeld || (Math.abs(inputX) < 0.05 && Math.abs(inputZ) < 0.05)) {
      this.stamina = Math.min(this.maxStamina, this.stamina + 18 * dt);
    }

    let moveX = inputX;
    let moveZ = inputZ;

    // Keyboard cancels click-to-move path
    if (Math.abs(moveX) > 0.05 || Math.abs(moveZ) > 0.05) {
      this.movePath = [];
    } else if (this.movePath.length > 0 && !this.isDead) {
      const wp = this.movePath[0];
      const dx = wp.x - this.x;
      const dz = wp.z - this.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.45) {
        this.movePath.shift();
      } else {
        moveX = dx / dist;
        moveZ = dz / dist;
      }
    }

    const moving = Math.hypot(moveX, moveZ) > 0.05;

    if (!this.isDead && !this.anim.isMovementLocked()) {
      if (moving) {
        const norm = Math.hypot(moveX, moveZ);
        const dirX = moveX / norm;
        const dirZ = moveZ / norm;
        this.facingX = dirX;
        this.facingZ = dirZ;
        this.anim.setDirectionFromVector(dirX, dirZ, cameraYaw);

        const canSprint = sprintHeld && this.stamina > 2;
        if (canSprint) {
          this.stamina = Math.max(0, this.stamina - 16 * dt);
        }
        const speed = canSprint ? 10.6 : 6.4;
        const nextX = this.x + dirX * speed * dt;
        const nextZ = this.z + dirZ * speed * dt;
        const resolved = nav.resolveCircleCollision(nextX, nextZ, 0.62);
        this.x = resolved.x;
        this.z = resolved.z;

        if (this.grounded) {
          this.anim.play(canSprint ? AnimState.RUN : AnimState.WALK);
        }
      } else if (this.grounded) {
        this.anim.play(AnimState.IDLE);
      }
    }

    // Vertical jump arc physics
    if (!this.grounded) {
      this.vy -= 24.0 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.grounded = true;
        this.squashX = 1.2;
        this.squashY = 0.82;
        if (!this.isDead && this.anim.state === AnimState.JUMP) {
          this.anim.play(AnimState.IDLE, true);
        }
      }
    }

    // Damped squash & stretch
    const sqDamp = 1 - Math.exp(-14 * dt);
    this.squashX = THREE.MathUtils.lerp(this.squashX, 1, sqDamp);
    this.squashY = THREE.MathUtils.lerp(this.squashY, 1, sqDamp);

    this.anim.update(dt);
    this.syncSpriteUV();

    // Update world transform & cylindrical billboard facing camera
    this.group.position.set(this.x, 0, this.z);
    this.spriteMesh.position.y = this.y;
    this.spriteMesh.quaternion.copy(cameraQuat);
    this.spriteMesh.scale.set(this.squashX, this.squashY, 1);

    const shadowScale = Math.max(0.45, 1 - this.y * 0.14);
    this.shadowMesh.scale.setScalar(shadowScale);

    // Hit flash tint
    if (this.hitFlashTimer > 0) {
      this.spriteMat.color.setHex(0xff7b7b);
    } else {
      this.spriteMat.color.setHex(0xffffff);
    }

    // Click-to-move ring fade
    if (this.pathRingTimer > 0) {
      this.pathRingTimer -= dt;
      this.moveRing.scale.setScalar(0.85 + Math.sin(this.pathRingTimer * 12) * 0.12);
      if (this.pathRingTimer <= 0 || this.movePath.length === 0) {
        this.moveRing.visible = false;
      }
    }

    // 3D slash arc decay
    if (this.slashTimer > 0) {
      this.slashTimer -= dt;
      (this.slashArc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, this.slashTimer * 2.5);
      if (this.slashTimer <= 0) this.slashArc.visible = false;
    }

    // 3D dragon shockwave expansion
    if (this.dragonTimer > 0) {
      this.dragonTimer -= dt;
      const p = 1 - this.dragonTimer / 0.6;
      this.dragonWave.scale.setScalar(0.25 + p * 1.45);
      (this.dragonWave.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.8;
      if (this.dragonTimer <= 0) this.dragonWave.visible = false;
    }
  }

  private syncSpriteUV(): void {
    const tex = this.atlases.get(this.anim.state) ?? this.atlases.get(AnimState.IDLE);
    if (!tex) return;
    if (this.spriteMat.map !== tex) {
      this.spriteMat.map = tex;
      this.spriteMat.needsUpdate = true;
    }
    const col = this.anim.frameIndex % COLS;
    const row = this.anim.direction % ROWS;
    tex.repeat.set(1 / COLS, 1 / ROWS);
    tex.offset.set(col / COLS, 1 - (row + 1) / ROWS);
  }
}
