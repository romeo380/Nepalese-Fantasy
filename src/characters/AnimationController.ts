import atlasMeta from '../assets/animations/warriorAtlas.json';
import { AnimState, Direction } from '../types/game';

interface AnimMetaEntry {
  frames: number;
  fps: number;
  loop: boolean;
  hitFrame?: number;
  lockMovement: boolean;
}

const META = atlasMeta.animations as Record<AnimState, AnimMetaEntry>;

export class AnimationController {
  state: AnimState = AnimState.IDLE;
  direction: Direction = Direction.FRONT;
  frameIndex = 0;
  elapsed = 0;
  hitTriggered = false;
  finished = false;

  onHitFrame?: (state: AnimState) => void;

  setDirectionFromVector(dx: number, dz: number, cameraYaw = 0): void {
    if (Math.abs(dx) < 0.001 && Math.abs(dz) < 0.001) return;
    // Transform world movement vector into camera-relative screen space
    const cos = Math.cos(cameraYaw);
    const sin = Math.sin(cameraYaw);
    const camRight = dx * cos - dz * sin;
    const camDown = dx * sin + dz * cos;

    if (Math.abs(camRight) > Math.abs(camDown)) {
      this.direction = camRight >= 0 ? Direction.RIGHT : Direction.LEFT;
    } else {
      this.direction = camDown >= 0 ? Direction.FRONT : Direction.BACK;
    }
  }

  play(nextState: AnimState, forceRestart = false): void {
    if (this.state === AnimState.DEATH && nextState !== AnimState.IDLE) return;

    if (this.state === nextState && !forceRestart) return;

    // Locked states finish before transitioning to locomotion unless overridden by HIT/DEATH/JUMP_ATTACK
    const currentMeta = META[this.state];
    const isOverride =
      nextState === AnimState.DEATH ||
      nextState === AnimState.HIT ||
      nextState === AnimState.SPECIAL_ATTACK ||
      (this.state === AnimState.JUMP && nextState === AnimState.JUMP_ATTACK);

    if (!isOverride && !currentMeta.loop && !this.finished) {
      const isLocomotion =
        nextState === AnimState.IDLE ||
        nextState === AnimState.WALK ||
        nextState === AnimState.RUN;
      if (isLocomotion) return;
    }

    this.state = nextState;
    this.frameIndex = 0;
    this.elapsed = 0;
    this.hitTriggered = false;
    this.finished = false;
  }

  isMovementLocked(): boolean {
    if (this.finished) return false;
    return META[this.state].lockMovement;
  }

  update(dt: number): void {
    const meta = META[this.state];
    const frameDuration = 1 / meta.fps;
    this.elapsed += dt;

    while (this.elapsed >= frameDuration) {
      this.elapsed -= frameDuration;

      if (meta.loop) {
        this.frameIndex = (this.frameIndex + 1) % meta.frames;
      } else if (this.frameIndex < meta.frames - 1) {
        this.frameIndex += 1;
        if (meta.hitFrame !== undefined && !this.hitTriggered && this.frameIndex >= meta.hitFrame) {
          this.hitTriggered = true;
          this.onHitFrame?.(this.state);
        }
      } else {
        this.finished = true;
        if (meta.hitFrame !== undefined && !this.hitTriggered) {
          this.hitTriggered = true;
          this.onHitFrame?.(this.state);
        }
        if (this.state !== AnimState.DEATH && this.state !== AnimState.JUMP) {
          this.state = AnimState.IDLE;
          this.frameIndex = 0;
          this.finished = false;
        }
        break;
      }
    }
  }
}
