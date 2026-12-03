import { UpgradeLevels } from '../types/game';

export type AttackKind = 'normal' | 'heavy' | 'jump' | 'special' | 'enemy';

export interface DamageInput {
  baseAttack: number;
  attackKind: AttackKind;
  skillLevel: number;
  targetDefense: number;
  critChance: number;
  rngValue?: number; // 0..1 deterministic hook for testing
}

export interface DamageResult {
  amount: number;
  isCrit: boolean;
  knockbackForce: number;
}

export function xpRequiredForLevel(level: number): number {
  const lvl = Math.max(1, Math.floor(level));
  return Math.round(100 * Math.pow(lvl, 1.45));
}

export function computePlayerStats(level: number, upgrades: UpgradeLevels) {
  const lvl = Math.max(1, level);
  const maxHp = 120 + (lvl - 1) * 24 + upgrades.armor * 30;
  const maxStamina = 100 + (lvl - 1) * 10 + upgrades.skill * 12;
  const attackPower = 18 + (lvl - 1) * 5 + upgrades.weapon * 9;
  const defense = 4 + (lvl - 1) * 2 + upgrades.armor * 5;
  const critChance = Math.min(0.45, 0.12 + upgrades.weapon * 0.03 + upgrades.skill * 0.02);
  return { maxHp, maxStamina, attackPower, defense, critChance };
}

export function calculateDamage(input: DamageInput): DamageResult {
  let mult = 1.0;
  let knockbackForce = 4.5;

  switch (input.attackKind) {
    case 'normal':
      mult = 1.0;
      knockbackForce = 5.0;
      break;
    case 'heavy':
      mult = 1.75 + (input.skillLevel - 1) * 0.12;
      knockbackForce = 10.5;
      break;
    case 'jump':
      mult = 1.45 + (input.skillLevel - 1) * 0.1;
      knockbackForce = 8.0;
      break;
    case 'special':
      mult = 2.6 + (input.skillLevel - 1) * 0.22;
      knockbackForce = 14.0;
      break;
    case 'enemy':
      mult = 1.0;
      knockbackForce = 4.0;
      break;
  }

  const roll = input.rngValue !== undefined ? input.rngValue : Math.random();
  const isCrit = input.attackKind !== 'enemy' && roll < input.critChance;
  const critMult = isCrit ? 1.65 : 1.0;

  const raw = input.baseAttack * mult * critMult;
  const mitigation = 100 / (100 + Math.max(0, input.targetDefense) * 3.2);
  const amount = Math.max(1, Math.round(raw * mitigation));

  return {
    amount,
    isCrit,
    knockbackForce,
  };
}

export function applyXpGain(
  currentLevel: number,
  currentXp: number,
  gainedXp: number,
): { level: number; xp: number; levelsGained: number } {
  let level = Math.max(1, currentLevel);
  let xp = Math.max(0, currentXp) + Math.max(0, Math.round(gainedXp));
  let levelsGained = 0;

  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    levelsGained += 1;
  }

  return { level, xp, levelsGained };
}
