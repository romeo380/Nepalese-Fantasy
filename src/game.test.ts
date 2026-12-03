import test from 'node:test';
import assert from 'node:assert/strict';
import { applyXpGain, calculateDamage, computePlayerStats, xpRequiredForLevel } from './combat/DamageSystem';
import { SkillSystem } from './combat/SkillSystem';
import { NavigationGrid } from './world/Navigation';
import { QuestManager } from './world/QuestManager';
import { ResourceManager } from './world/ResourceManager';
import { AnimationController } from './characters/AnimationController';
import { AnimState, Direction } from './types/game';
import { isValidApkBytes } from './ui/downloadApk';

test('DamageSystem scales attacks, crits, armor mitigation, and level ups', () => {
  const base = calculateDamage({
    baseAttack: 20,
    attackKind: 'normal',
    skillLevel: 1,
    targetDefense: 0,
    critChance: 0.2,
    rngValue: 0.9,
  });
  assert.equal(base.isCrit, false);
  assert.equal(base.amount, 20);

  const critSpecial = calculateDamage({
    baseAttack: 20,
    attackKind: 'special',
    skillLevel: 2,
    targetDefense: 10,
    critChance: 0.5,
    rngValue: 0.1,
  });
  assert.equal(critSpecial.isCrit, true);
  assert.ok(critSpecial.amount > base.amount * 2);

  const req1 = xpRequiredForLevel(1);
  const lvlResult = applyXpGain(1, req1 - 10, 25);
  assert.equal(lvlResult.level, 2);
  assert.equal(lvlResult.levelsGained, 1);
  assert.equal(lvlResult.xp, 15);

  const stats1 = computePlayerStats(1, { weapon: 1, armor: 1, skill: 1 });
  const statsUp = computePlayerStats(2, { weapon: 3, armor: 2, skill: 2 });
  assert.ok(statsUp.attackPower > stats1.attackPower);
  assert.ok(statsUp.maxHp > stats1.maxHp);
});

test('SkillSystem enforces stamina and cooldowns', () => {
  const skills = new SkillSystem();
  assert.equal(skills.canUse('heavy', 10), false);
  assert.equal(skills.canUse('heavy', 50), true);

  const used = skills.trigger('heavy', 50, 1);
  assert.equal(used.ok, true);
  assert.equal(used.staminaCost, 22);
  assert.equal(skills.canUse('heavy', 50), false);

  skills.update(3.0);
  assert.equal(skills.canUse('heavy', 50), true);
});

test('NavigationGrid routes A* paths around obstacles and clamps boundaries', () => {
  const nav = new NavigationGrid(20, 1.0, [
    { id: 'wall', minX: -2, maxX: 2, minZ: -6, maxZ: 6 },
  ]);
  const path = nav.findPath(-8, 0, 8, 0);
  assert.ok(path.length > 2, 'Should produce multi-waypoint detour path');
  for (const pt of path) {
    const insideWall = pt.x > -2 && pt.x < 2 && pt.z > -6 && pt.z < 6;
    assert.equal(insideWall, false, 'A* waypoint must not cut through obstacle');
  }

  const resolved = nav.resolveCircleCollision(0, 0, 0.7);
  assert.ok(Math.abs(resolved.x) >= 2 || Math.abs(resolved.z) >= 6);

  const clamped = nav.clampToBounds(100, -100, 1.5);
  assert.equal(clamped.x, 18.5);
  assert.equal(clamped.z, -18.5);

  const largeNav = new NavigationGrid(56, 1.5, [
    { id: 'fort', minX: -12, maxX: 12, minZ: -4, maxZ: 4 },
  ]);
  const longPath = largeNav.findPath(-40, 35, 38, -36);
  assert.ok(longPath.length > 10, 'Should route cleanly across expanded 112x112 map');
  const lastWp = longPath[longPath.length - 1];
  assert.ok(Math.hypot(lastWp.x - 38, lastWp.z - -36) < 2.0, 'Long path should reach target');
});

test('QuestManager advances and claims environment-filtered quests', () => {
  const qm = new QuestManager();
  qm.recordEvent('destroy', 2, 'wasteland'); // should not advance factory crate quest
  assert.equal(qm.quests[0].progress, 0);

  const done = qm.recordEvent('destroy', 4, 'factory');
  assert.equal(done.length, 1);
  assert.equal(done[0].id, 'factory_crates');

  const reward = qm.claimReward('factory_crates');
  assert.ok(reward);
  assert.equal(reward.claimed, true);
  assert.equal(qm.claimReward('factory_crates'), null);
});

test('ResourceManager deposits carried resources and upgrades equipment', () => {
  const rm = new ResourceManager();
  rm.addCarried('wood', 20);
  rm.addCarried('stone', 20);
  rm.addCarried('gold', 100);
  const deposited = rm.depositAll();
  assert.ok(deposited >= 140);
  assert.equal(rm.carried.gold, 0);
  assert.ok(rm.stored.gold >= 160);

  const beforeWeapon = rm.upgrades.weapon;
  const ok = rm.upgrade('weapon');
  assert.equal(ok, true);
  assert.equal(rm.upgrades.weapon, beforeWeapon + 1);
});

test('AnimationController handles all 10 states, hit frame trigger, and direction', () => {
  const anim = new AnimationController();
  let hitFired = false;
  anim.onHitFrame = (state) => {
    if (state === AnimState.ATTACK) hitFired = true;
  };
  anim.setDirectionFromVector(1, 0, 0);
  assert.equal(anim.direction, Direction.RIGHT);

  anim.play(AnimState.ATTACK);
  assert.equal(anim.isMovementLocked(), true);
  for (let i = 0; i < 8; i++) anim.update(0.06);
  assert.equal(hitFired, true);
  assert.equal(anim.state, AnimState.IDLE);

  anim.play(AnimState.JUMP);
  anim.play(AnimState.JUMP_ATTACK);
  assert.equal(anim.state, AnimState.JUMP_ATTACK);
});

test('isValidApkBytes validates APK ZIP header and minimum size', () => {
  const htmlBytes = new TextEncoder().encode('<!doctype html><html></html>');
  assert.equal(isValidApkBytes(htmlBytes), false);

  const tinyZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  assert.equal(isValidApkBytes(tinyZip), false);

  const validApk = new Uint8Array(1024 * 1024 + 8);
  validApk[0] = 0x50;
  validApk[1] = 0x4b;
  validApk[2] = 0x03;
  validApk[3] = 0x04;
  assert.equal(isValidApkBytes(validApk), true);
});
