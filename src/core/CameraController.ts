import * as THREE from 'three';

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0.35;
  targetYaw = 0.35;
  distance = 20;
  targetDistance = 20;
  pitch = 0.68; // ~39 deg isometric elevation

  focusTarget = new THREE.Vector3(0, 1.0, 7);
  panOffset = new THREE.Vector3();
  targetPanOffset = new THREE.Vector3();
  trauma = 0;

  private titleAngle = 0;
  private readonly _desiredPos = new THREE.Vector3();
  private readonly _lookAt = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.5, 280);
    this.snapTo(0, 7);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  zoom(delta: number): void {
    this.targetDistance = THREE.MathUtils.clamp(this.targetDistance + delta, 11, 38);
  }

  rotateYaw(deltaRad: number): void {
    this.targetYaw = THREE.MathUtils.clamp(this.targetYaw + deltaRad, -0.75, 1.45);
  }

  pan(dxScreen: number, dzScreen: number, mapHalfSize: number): void {
    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    const wx = dxScreen * cos - dzScreen * sin;
    const wz = dxScreen * sin + dzScreen * cos;
    this.targetPanOffset.x = THREE.MathUtils.clamp(
      this.targetPanOffset.x + wx,
      -mapHalfSize * 0.45,
      mapHalfSize * 0.45,
    );
    this.targetPanOffset.z = THREE.MathUtils.clamp(
      this.targetPanOffset.z + wz,
      -mapHalfSize * 0.45,
      mapHalfSize * 0.45,
    );
  }

  resetPan(): void {
    this.targetPanOffset.set(0, 0, 0);
  }

  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  snapTo(x: number, z: number): void {
    this.focusTarget.set(x, 1.1, z);
    this.panOffset.set(0, 0, 0);
    this.targetPanOffset.set(0, 0, 0);
    this.updateCameraTransform(0);
  }

  updateTitleFlyover(dt: number, centerX = 2, centerZ = -4): void {
    this.titleAngle += dt * 0.14;
    const r = 24;
    const cx = centerX + Math.sin(this.titleAngle) * r;
    const cz = centerZ + Math.cos(this.titleAngle) * r * 0.85;
    this.camera.position.set(cx, 15.5, cz);
    this.camera.lookAt(centerX, 2.2, centerZ);
  }

  update(dt: number, playerX: number, playerZ: number, mapHalfSize: number): void {
    const followLambda = 1 - Math.exp(-8.5 * dt);
    const clampLim = Math.max(8, mapHalfSize - 6);

    const clampedTargetX = THREE.MathUtils.clamp(playerX, -clampLim, clampLim);
    const clampedTargetZ = THREE.MathUtils.clamp(playerZ, -clampLim, clampLim);

    this.focusTarget.x = THREE.MathUtils.lerp(this.focusTarget.x, clampedTargetX, followLambda);
    this.focusTarget.z = THREE.MathUtils.lerp(this.focusTarget.z, clampedTargetZ, followLambda);
    this.panOffset.lerp(this.targetPanOffset, followLambda);

    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw, followLambda);
    this.distance = THREE.MathUtils.lerp(this.distance, this.targetDistance, followLambda);

    // Decay pan offset slowly back toward hero when moving
    this.targetPanOffset.multiplyScalar(Math.exp(-0.5 * dt));

    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    this.updateCameraTransform(dt);
  }

  private updateCameraTransform(_dt: number): void {
    const horiz = Math.cos(this.pitch) * this.distance;
    const vert = Math.sin(this.pitch) * this.distance;

    const shake = this.trauma * this.trauma;
    const shakeX = shake * (Math.random() * 2 - 1) * 0.65;
    const shakeY = shake * (Math.random() * 2 - 1) * 0.45;

    const lookX = this.focusTarget.x + this.panOffset.x;
    const lookZ = this.focusTarget.z + this.panOffset.z;

    this._desiredPos.set(
      lookX + Math.sin(this.yaw) * horiz + shakeX,
      this.focusTarget.y + vert + shakeY,
      lookZ + Math.cos(this.yaw) * horiz,
    );
    this._lookAt.set(lookX, this.focusTarget.y, lookZ);

    this.camera.position.copy(this._desiredPos);
    this.camera.lookAt(this._lookAt);
  }
}
