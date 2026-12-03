import { SkillCooldownState } from '../types/game';

export type SkillId = 'normal' | 'heavy' | 'jump' | 'special';

export interface SkillSpec {
  id: SkillId;
  name: string;
  cooldown: number;
  staminaCost: number;
}

export const SKILL_SPECS: Record<SkillId, SkillSpec> = {
  normal: { id: 'normal', name: 'Curved Slash', cooldown: 0.36, staminaCost: 0 },
  heavy: { id: 'heavy', name: 'Lion Cleave', cooldown: 2.2, staminaCost: 22 },
  jump: { id: 'jump', name: 'Leap / Slam', cooldown: 0.9, staminaCost: 14 },
  special: { id: 'special', name: 'Thunder Dragon', cooldown: 6.5, staminaCost: 35 },
};

export class SkillSystem {
  private timers: Record<SkillId, number> = {
    normal: 0,
    heavy: 0,
    jump: 0,
    special: 0,
  };

  update(dt: number): void {
    for (const k of ['normal', 'heavy', 'jump', 'special'] as SkillId[]) {
      if (this.timers[k] > 0) {
        this.timers[k] = Math.max(0, this.timers[k] - dt);
      }
    }
  }

  canUse(id: SkillId, currentStamina: number): boolean {
    if (this.timers[id] > 0) return false;
    return currentStamina >= SKILL_SPECS[id].staminaCost;
  }

  trigger(id: SkillId, currentStamina: number, skillLevel = 1): { ok: boolean; staminaCost: number } {
    const spec = SKILL_SPECS[id];
    if (!this.canUse(id, currentStamina)) {
      return { ok: false, staminaCost: 0 };
    }
    const cdReduction = Math.max(0.65, 1 - (skillLevel - 1) * 0.06);
    this.timers[id] = spec.cooldown * cdReduction;
    return { ok: true, staminaCost: spec.staminaCost };
  }

  resetSpecialCooldown(): void {
    this.timers.special = 0;
  }

  resetAll(): void {
    this.timers.normal = 0;
    this.timers.heavy = 0;
    this.timers.jump = 0;
    this.timers.special = 0;
  }

  getCooldownState(skillLevel = 1): SkillCooldownState {
    const cdReduction = Math.max(0.65, 1 - (skillLevel - 1) * 0.06);
    return {
      normal: this.timers.normal,
      normalMax: SKILL_SPECS.normal.cooldown * cdReduction,
      heavy: this.timers.heavy,
      heavyMax: SKILL_SPECS.heavy.cooldown * cdReduction,
      jump: this.timers.jump,
      jumpMax: SKILL_SPECS.jump.cooldown * cdReduction,
      special: this.timers.special,
      specialMax: SKILL_SPECS.special.cooldown * cdReduction,
    };
  }
}
