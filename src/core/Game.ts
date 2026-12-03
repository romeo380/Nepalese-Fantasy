import * as THREE from 'three';
import { SoundEngine } from '../audio/SoundEngine';
import { Enemy } from '../characters/Enemy';
import { Player } from '../characters/Player';
import { buildWarriorAtlasSet, WarriorAtlasSet } from '../characters/SpriteAtlasProcessor';
import { CombatSystem } from '../combat/CombatSystem';
import { applyXpGain, computePlayerStats, xpRequiredForLevel } from '../combat/DamageSystem';
import { SkillId, SkillSystem } from '../combat/SkillSystem';
import { BuiltEnvironment } from '../environments/EnvironmentBuilder';
import {
  AnimState,
  ChatMessage,
  EndRunSummary,
  EnvironmentId,
  FloatingDamage,
  GamePhase,
  GraphicsQuality,
  InventoryItem,
  MinimapMarker,
  MinimapObstacle,
  PlayerHudSnapshot,
  QuestObjective,
  ResourceType,
  UpgradeLevels,
} from '../types/game';
import { LootManager } from '../world/LootManager';
import { NavigationGrid } from '../world/Navigation';
import { QuestManager } from '../world/QuestManager';
import { ResourceManager } from '../world/ResourceManager';
import { CameraController } from './CameraController';
import { SceneManager } from './SceneManager';

export interface GameUICallbacks {
  onPhaseChange: (phase: GamePhase) => void;
  onHudUpdate: (snapshot: PlayerHudSnapshot) => void;
  onQuestsUpdate: (quests: QuestObjective[]) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onFloatingDamage: (dmg: FloatingDamage) => void;
  onEndRun: (summary: EndRunSummary) => void;
  onReady: () => void;
}

export class Game {
  readonly sceneMgr: SceneManager;
  readonly cameraCtrl: CameraController;
  readonly sound = new SoundEngine();
  readonly skills = new SkillSystem();
  readonly combat = new CombatSystem();
  readonly loot = new LootManager();
  readonly resources = new ResourceManager();
  quests = new QuestManager();

  private readonly container: HTMLElement;
  private readonly callbacks: GameUICallbacks;
  private atlases: WarriorAtlasSet | null = null;
  private player: Player | null = null;
  private env: BuiltEnvironment | null = null;
  private nav = new NavigationGrid(32, 1.5);
  private enemies: Enemy[] = [];

  phase: GamePhase = 'title';
  level = 1;
  xp = 0;
  kills = 0;
  chestsOpened = 0;
  cratesBroken = 0;
  runElapsed = 0;

  private hitstopTimer = 0;
  private hudSyncTimer = 0;
  private frameId = 0;
  private lastTime = performance.now();
  private disposed = false;

  // Input state
  private keys = new Set<string>();
  private virtualJoy = { x: 0, y: 0 };
  private mobileSprint = false;
  private attackBufferTimer = 0;
  private attackBufferKind: SkillId | null = null;

  private isDraggingCamera = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownPos = { x: 0, y: 0 };

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly _rayHit = new THREE.Vector3();
  private readonly _projVec = new THREE.Vector3();

  private msgCounter = 1;
  private dmgCounter = 1;

  constructor(container: HTMLElement, callbacks: GameUICallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.sceneMgr = new SceneManager(container);
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.cameraCtrl = new CameraController(w / Math.max(1, h));

    this.bindEvents();
    this.initAsync();
  }

  private async initAsync(): Promise<void> {
    try {
      this.atlases = await buildWarriorAtlasSet(this.sceneMgr.maxAnisotropy);
      if (this.disposed) return;

      this.player = new Player(this.atlases, this.sceneMgr.sharedMatLib.contactShadowMat);
      this.player.anim.onHitFrame = (state) => this.handleAnimHitFrame(state);
      this.sceneMgr.scene.add(this.player.group);
      this.sceneMgr.scene.add(this.player.moveRing);

      this.loadZone('factory');
      this.recomputeStats(true);

      if (!this.sceneMgr.isSoftwareGl) {
        this.sceneMgr.renderer.compile(this.sceneMgr.scene, this.cameraCtrl.camera);
      }

      this.emitChat('System', 'Commander', 'Welcome to Nepalese Fantasy. Clear the Abandoned Factory yard and fortify the depot!');
      this.callbacks.onQuestsUpdate([...this.quests.quests]);
      this.pushHudSnapshot();
      this.callbacks.onReady();
      this.startLoop();
    } catch (err) {
      console.error('Game initialization failed:', err);
      this.callbacks.onReady();
    }
  }

  private loadZone(envId: EnvironmentId): void {
    this.clearEnemies();
    this.combat.clearProjectiles(this.sceneMgr.scene);
    this.loot.clear(this.sceneMgr.scene);

    const built = this.sceneMgr.loadEnvironment(envId);
    this.env = built;
    this.nav = new NavigationGrid(built.halfSize, 1.5, built.colliders);

    if (this.player) {
      this.player.setPosition(built.playerSpawn.x, built.playerSpawn.z);
      this.cameraCtrl.snapTo(built.playerSpawn.x, built.playerSpawn.z);
    }

    built.enemySpawns.forEach((sp, idx) => {
      const enemy = new Enemy(
        `${envId}_enemy_${idx}`,
        sp.archetype,
        sp.x,
        sp.z,
        this.sceneMgr.sharedMatLib.contactShadowMat,
      );
      this.enemies.push(enemy);
      this.sceneMgr.scene.add(enemy.group);
    });
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.sceneMgr.scene.remove(e.group);
      e.dispose();
    }
    this.enemies = [];
  }

  private recomputeStats(healToFull = false): void {
    if (!this.player) return;
    const stats = computePlayerStats(this.level, this.resources.upgrades);
    this.player.maxHp = stats.maxHp;
    this.player.maxStamina = stats.maxStamina;
    if (healToFull) {
      this.player.hp = stats.maxHp;
      this.player.stamina = stats.maxStamina;
    } else {
      this.player.hp = Math.min(this.player.hp, stats.maxHp);
      this.player.stamina = Math.min(this.player.stamina, stats.maxStamina);
    }
  }

  private requestMobileLandscape(): void {
    if (typeof window === 'undefined') return;
    const isTouchDevice =
      window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;
    if (!isTouchDevice) return;

    const orientation = screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;

    const tryLock = () => {
      try {
        orientation?.lock?.('landscape')?.catch(() => {});
      } catch {
        // Ignore on browsers that disallow orientation.lock outside standalone/fullscreen
      }
    };

    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      docEl.requestFullscreen({ navigationUI: 'hide' }).then(tryLock).catch(tryLock);
    } else {
      tryLock();
    }
  }

  startGame(): void {
    this.sound.unlock();
    this.requestMobileLandscape();
    this.keys.clear();
    if (this.player?.isDead) {
      this.restartRun();
      return;
    }
    this.setPhase('playing');
    this.pushHudSnapshot();
  }

  restartRun(): void {
    this.sound.unlock();
    this.requestMobileLandscape();
    this.level = 1;
    this.xp = 0;
    this.kills = 0;
    this.chestsOpened = 0;
    this.cratesBroken = 0;
    this.runElapsed = 0;
    this.skills.resetAll();
    this.quests = new QuestManager();
    this.resources.carried = { wood: 0, stone: 0, gold: 40, crystals: 1 };
    this.resources.stored = { wood: 10, stone: 10, gold: 60, crystals: 2 };
    this.resources.upgrades = { weapon: 1, armor: 1, skill: 1 };
    this.resources.inventory.forEach((item) => {
      if (item.id === 'health_potion') item.count = 2;
      else if (item.id === 'stamina_tonic') item.count = 2;
      else if (item.id === 'dragon_elixir') item.count = 1;
      else item.count = 0;
    });

    if (this.player) {
      this.player.isDead = false;
      this.player.anim.play(AnimState.IDLE, true);
    }
    this.loadZone('factory');
    this.recomputeStats(true);
    this.setPhase('playing');
    this.callbacks.onQuestsUpdate([...this.quests.quests]);
    this.emitChat('System', 'Commander', 'New campaign begun in the Abandoned Factory.');
    this.pushHudSnapshot();
  }

  setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      this.keys.clear();
    }
    this.callbacks.onPhaseChange(next);
  }

  togglePause(): void {
    if (this.phase === 'playing') this.setPhase('paused');
    else if (this.phase === 'paused') this.setPhase('playing');
  }

  setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
  }

  setQuality(q: GraphicsQuality): void {
    this.sceneMgr.setQuality(q);
  }

  switchEnvironment(target: EnvironmentId): void {
    if (!this.player || this.player.isDead) return;
    this.loadZone(target);
    this.sound.playPickup();
    this.emitChat('System', 'Navigator', `Entered ${this.env?.label ?? target}.`);
    this.pushHudSnapshot();
  }

  setVirtualJoystick(x: number, y: number): void {
    this.virtualJoy.x = x;
    this.virtualJoy.y = y;
  }

  setMobileSprint(active: boolean): void {
    this.mobileSprint = active;
  }

  triggerJump(): void {
    if (this.phase !== 'playing' || !this.player || this.player.isDead) return;
    this.sound.unlock();
    const res = this.skills.trigger('jump', this.player.stamina, this.resources.upgrades.skill);
    if (!res.ok) return;
    if (this.player.triggerJump()) {
      this.player.stamina -= res.staminaCost;
      this.sound.playJump();
    }
  }

  triggerAttack(kind: 'normal' | 'heavy' | 'special'): void {
    if (this.phase !== 'playing' || !this.player || this.player.isDead) return;
    this.sound.unlock();

    // Jump + Attack turns into Jump Attack!
    if (!this.player.grounded && kind === 'normal') {
      if (this.player.anim.state !== AnimState.JUMP_ATTACK) {
        this.player.anim.play(AnimState.JUMP_ATTACK, true);
        this.player.triggerSlashEffect(false);
        this.sound.playSwordSlash(false);
      }
      return;
    }

    if (this.player.anim.isMovementLocked() && kind !== 'special') {
      this.attackBufferKind = kind;
      this.attackBufferTimer = 0.14;
      return;
    }

    const res = this.skills.trigger(kind, this.player.stamina, this.resources.upgrades.skill);
    if (!res.ok) return;
    this.player.stamina -= res.staminaCost;

    if (kind === 'normal') {
      this.player.anim.play(AnimState.ATTACK, true);
      this.player.triggerSlashEffect(false);
      this.sound.playSwordSlash(false);
    } else if (kind === 'heavy') {
      this.player.anim.play(AnimState.HEAVY_ATTACK, true);
      this.player.triggerSlashEffect(true);
      this.sound.playSwordSlash(true);
    } else {
      this.player.anim.play(AnimState.SPECIAL_ATTACK, true);
      this.player.triggerDragonWave();
      this.sound.playSpecialDragon();
      this.cameraCtrl.addTrauma(0.55);
    }
  }

  triggerInteract(): void {
    if (this.phase !== 'playing' || !this.player || !this.env || this.player.isDead) return;
    this.sound.unlock();

    // 1. Check nearby unopened chests
    for (const chest of this.env.chests) {
      if (chest.opened) continue;
      if (Math.hypot(chest.x - this.player.x, chest.z - this.player.z) < 3.0) {
        chest.opened = true;
        chest.lid.rotation.x = -1.15;
        this.chestsOpened += 1;
        this.resources.addCarried('gold', chest.gold);
        this.resources.addCarried('crystals', chest.crystals);
        this.sound.playPickup();
        this.sceneMgr.spawnParticles(chest.x, 0.9, chest.z, 0xfbbf24, 16);
        this.spawnFloatingLabel(chest.x, 1.4, chest.z, `+${chest.gold}g +${chest.crystals}c`, true);
        this.emitChat('Loot', 'Chest', `Opened treasure chest: +${chest.gold} Gold, +${chest.crystals} Crystals!`);
        this.pushHudSnapshot();
        return;
      }
    }

    // 2. Check Storage Depot
    if (this.env.storagePos) {
      const dist = Math.hypot(this.env.storagePos.x - this.player.x, this.env.storagePos.z - this.player.z);
      if (dist < 3.6) {
        this.depositToStorage();
        return;
      }
    }

    // 3. Check Portals
    for (const portal of this.env.portals) {
      if (Math.hypot(portal.x - this.player.x, portal.z - this.player.z) < 3.4) {
        this.switchEnvironment(portal.targetEnv);
        return;
      }
    }
  }

  depositToStorage(): number {
    const deposited = this.resources.depositAll();
    if (deposited > 0 && this.env) {
      this.sound.playPickup();
      const newlyDone = this.quests.recordEvent('deposit', deposited, this.env.id);
      this.handleQuestCompletions(newlyDone);
      this.emitChat('Loot', 'Storage', `Deposited ${deposited} resources safely into the depot.`);
      this.pushHudSnapshot();
    }
    return deposited;
  }

  upgradeEquipment(kind: keyof UpgradeLevels): boolean {
    const ok = this.resources.upgrade(kind);
    if (ok) {
      this.recomputeStats(false);
      this.sound.playLevelUp();
      this.emitChat('System', 'Forge', `Upgraded ${kind} to Level ${this.resources.upgrades[kind]}!`);
      this.pushHudSnapshot();
    }
    return ok;
  }

  craftPotion(id: 'health_potion' | 'stamina_tonic' | 'dragon_elixir'): boolean {
    const ok = this.resources.craftPotion(id);
    if (ok) {
      this.sound.playPickup();
      this.pushHudSnapshot();
    }
    return ok;
  }

  useInventoryItem(id: InventoryItem['id']): boolean {
    if (!this.player || this.player.isDead) return false;
    if (!this.resources.consumeItem(id)) return false;

    if (id === 'health_potion') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 60);
      this.spawnFloatingLabel(this.player.x, 1.8, this.player.z, '+60 HP', false);
    } else if (id === 'stamina_tonic') {
      this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + 70);
      this.spawnFloatingLabel(this.player.x, 1.8, this.player.z, '+70 STM', false);
    } else if (id === 'dragon_elixir') {
      this.skills.resetSpecialCooldown();
      this.player.stamina = Math.min(this.player.maxStamina, this.player.stamina + 35);
      this.spawnFloatingLabel(this.player.x, 1.8, this.player.z, 'Dragon Ready!', true);
    }
    this.sound.playPickup();
    this.pushHudSnapshot();
    return true;
  }

  claimQuest(questId: string): boolean {
    const q = this.quests.claimReward(questId);
    if (!q) return false;
    this.resources.addCarried('gold', q.rewardGold);
    this.resources.addCarried('crystals', q.rewardCrystals);
    this.grantXp(q.rewardXp);
    this.sound.playLevelUp();
    this.emitChat('Quest', 'Bounty', `Claimed "${q.title}": +${q.rewardGold}g, +${q.rewardCrystals} Crystals, +${q.rewardXp} XP!`);
    this.callbacks.onQuestsUpdate([...this.quests.quests]);
    this.pushHudSnapshot();
    return true;
  }

  saveGame(): boolean {
    if (!this.player || !this.env) return false;
    const payload = ResourceManager.buildSavePayload({
      environment: this.env.id,
      level: this.level,
      xp: this.xp,
      hp: Math.round(this.player.hp),
      stamina: Math.round(this.player.stamina),
      resources: this.resources,
      questProgress: this.quests.exportProgress(),
      kills: this.kills,
      chestsOpened: this.chestsOpened,
      cratesBroken: this.cratesBroken,
    });
    const ok = ResourceManager.saveToLocalStorage(payload);
    if (ok) {
      this.emitChat('System', 'Save', 'Progress saved to local storage.');
    }
    return ok;
  }

  loadSavedGame(): boolean {
    const data = ResourceManager.loadFromLocalStorage();
    if (!data) return false;
    this.level = data.level;
    this.xp = data.xp;
    this.kills = data.kills;
    this.chestsOpened = data.chestsOpened;
    this.cratesBroken = data.cratesBroken;
    this.resources.importFromSave(data);
    this.quests = new QuestManager(data.questProgress);
    this.loadZone(data.environment);
    this.recomputeStats(false);
    if (this.player) {
      this.player.isDead = false;
      this.player.hp = Math.max(10, Math.min(this.player.maxHp, data.hp));
      this.player.stamina = Math.min(this.player.maxStamina, data.stamina);
      this.player.anim.play(AnimState.IDLE, true);
    }
    this.callbacks.onQuestsUpdate([...this.quests.quests]);
    this.emitChat('System', 'Save', `Loaded save (${this.env?.label}, Level ${this.level}).`);
    this.pushHudSnapshot();
    return true;
  }

  private handleAnimHitFrame(state: AnimState): void {
    if (!this.player || !this.env || this.player.isDead) return;
    const stats = computePlayerStats(this.level, this.resources.upgrades);

    const attackKind =
      state === AnimState.HEAVY_ATTACK
        ? 'heavy'
        : state === AnimState.JUMP_ATTACK
          ? 'jump'
          : state === AnimState.SPECIAL_ATTACK
            ? 'special'
            : 'normal';

    const hitSomething = this.combat.resolvePlayerAttack({
      kind: attackKind,
      player: this.player,
      attackPower: stats.attackPower,
      skillLevel: this.resources.upgrades.skill,
      critChance: stats.critChance,
      enemies: this.enemies,
      env: this.env,
      onEnemyHit: (enemy, dmg, isCrit, killed) => {
        this.sound.playHit(isCrit || attackKind === 'special');
        this.spawnFloatingNumber(enemy.x, 1.9, enemy.z, dmg, isCrit, false, attackKind === 'special');
        if (attackKind === 'heavy' || attackKind === 'special' || killed) {
          this.hitstopTimer = killed ? 0.06 : 0.04;
          this.cameraCtrl.addTrauma(killed ? 0.35 : 0.22);
        }
        if (killed) {
          this.kills += 1;
          this.grantXp(enemy.xpReward);
          this.dropEnemyLoot(enemy);
          const qType = enemy.isBoss ? 'boss' : 'kill';
          const completed = this.quests.recordEvent(qType, 1, this.env!.id);
          this.handleQuestCompletions(completed);
          this.emitChat('Combat', 'Battle', `Defeated ${enemy.name}! (+${enemy.xpReward} XP)`);
          if (enemy.isBoss) {
            this.triggerEndRun('victory');
          }
        }
      },
      onDestructibleHit: (dest, dmg, destroyed) => {
        this.spawnFloatingNumber(dest.x, 1.1, dest.z, dmg, false, false, false);
        if (destroyed) {
          this.cratesBroken += 1;
          this.sound.playCrateBreak();
          this.cameraCtrl.addTrauma(0.18);
          this.loot.spawnDrop(this.sceneMgr.scene, dest.x, dest.z, dest.resourceType, dest.amount);
          if (Math.random() < 0.25) {
            this.loot.spawnDrop(this.sceneMgr.scene, dest.x, dest.z, 'health_potion', 1);
          }
          const completed = this.quests.recordEvent('destroy', 1, this.env!.id);
          this.handleQuestCompletions(completed);
        } else {
          this.sound.playHit(false);
        }
      },
      onParticles: (x, y, z, color, count) => this.sceneMgr.spawnParticles(x, y, z, color, count),
    });

    if (hitSomething) {
      this.pushHudSnapshot();
    }
  }

  private dropEnemyLoot(enemy: Enemy): void {
    const scene = this.sceneMgr.scene;
    if (enemy.isBoss) {
      this.loot.spawnDrop(scene, enemy.x, enemy.z, 'gold', 150);
      this.loot.spawnDrop(scene, enemy.x + 0.8, enemy.z, 'crystals', 6);
      this.resources.addItem('relic_shard', 2);
      return;
    }
    this.loot.spawnDrop(scene, enemy.x, enemy.z, 'gold', 12 + Math.floor(Math.random() * 14));
    if (Math.random() < 0.45) {
      const res: ResourceType = Math.random() < 0.5 ? 'wood' : 'stone';
      this.loot.spawnDrop(scene, enemy.x, enemy.z, res, 3);
    }
    if (enemy.archetype === 'SENTINEL' || Math.random() < 0.25) {
      this.loot.spawnDrop(scene, enemy.x, enemy.z, 'crystals', 1);
    }
    if (Math.random() < 0.2) {
      this.loot.spawnDrop(scene, enemy.x, enemy.z, 'health_potion', 1);
    }
  }

  private grantXp(amount: number): void {
    const res = applyXpGain(this.level, this.xp, amount);
    this.level = res.level;
    this.xp = res.xp;
    if (res.levelsGained > 0 && this.player) {
      this.recomputeStats(true);
      this.sound.playLevelUp();
      this.sceneMgr.spawnParticles(this.player.x, 1.4, this.player.z, 0xfbbf24, 24);
      this.spawnFloatingLabel(this.player.x, 2.3, this.player.z, `LEVEL ${this.level}!`, true);
      this.emitChat('System', 'Hero', `Reached Level ${this.level}! Health & Stamina restored.`);
    }
  }

  private handleQuestCompletions(list: QuestObjective[]): void {
    if (list.length === 0) {
      this.callbacks.onQuestsUpdate([...this.quests.quests]);
      return;
    }
    for (const q of list) {
      this.emitChat('Quest', 'Objective', `Completed "${q.title}" — claim your reward in the Quest panel!`);
    }
    this.callbacks.onQuestsUpdate([...this.quests.quests]);
  }

  private triggerEndRun(outcome: 'victory' | 'defeat'): void {
    setTimeout(() => {
      if (this.disposed) return;
      this.setPhase('gameover');
      this.callbacks.onEndRun({
        outcome,
        level: this.level,
        kills: this.kills,
        goldEarned: this.resources.getAvailable('gold'),
        crystalsEarned: this.resources.getAvailable('crystals'),
        elapsedSeconds: Math.round(this.runElapsed),
        environmentLabel: this.env?.label ?? 'Battlefield',
        questsCompleted: this.quests.completedCount(),
      });
    }, outcome === 'defeat' ? 650 : 500);
  }

  private emitChat(channel: ChatMessage['channel'], sender: string, text: string): void {
    const d = new Date();
    const ts = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    this.callbacks.onChatMessage({
      id: `msg_${this.msgCounter++}`,
      channel,
      sender,
      text,
      timestamp: ts,
    });
  }

  private spawnFloatingNumber(
    wx: number,
    wy: number,
    wz: number,
    amount: number,
    isCrit: boolean,
    isPlayerHit: boolean,
    isSpecial: boolean,
  ): void {
    const pos = this.projectToScreen(wx, wy, wz);
    if (!pos) return;
    this.callbacks.onFloatingDamage({
      id: `dmg_${this.dmgCounter++}`,
      x: pos.x,
      y: pos.y,
      amount,
      isCrit,
      isPlayerHit,
      isSpecial,
    });
  }

  private spawnFloatingLabel(wx: number, wy: number, wz: number, label: string, isCrit: boolean): void {
    const pos = this.projectToScreen(wx, wy, wz);
    if (!pos) return;
    this.callbacks.onFloatingDamage({
      id: `dmg_${this.dmgCounter++}`,
      x: pos.x,
      y: pos.y,
      amount: 0,
      isCrit,
      isPlayerHit: false,
      label,
    });
  }

  private projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number } | null {
    this._projVec.set(wx, wy, wz).project(this.cameraCtrl.camera);
    if (this._projVec.z < -1 || this._projVec.z > 1) return null;
    const rect = this.sceneMgr.renderer.domElement.getBoundingClientRect();
    return {
      x: ((this._projVec.x + 1) / 2) * rect.width,
      y: ((-this._projVec.y + 1) / 2) * rect.height,
    };
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      this.stepSimulation(dt, now / 1000);
      this.sceneMgr.renderer.render(this.sceneMgr.scene, this.cameraCtrl.camera);

      if (this.sceneMgr.isSoftwareGl) {
        this.scheduleAfterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.sceneMgr.isSoftwareGl) {
      this.scheduleAfterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private scheduleAfterDraw(cb: () => void): void {
    const gl = this.sceneMgr.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number, elapsedSec: number): void {
    if (!this.player || !this.env) return;

    this.sceneMgr.updateParticles(dt);

    if (this.phase === 'title') {
      this.cameraCtrl.updateTitleFlyover(dt, 4, -9);
      this.player.update(
        dt,
        0,
        0,
        false,
        this.cameraCtrl.yaw,
        this.cameraCtrl.camera.quaternion,
        this.nav,
      );
      this.env.updateDynamic?.(elapsedSec, dt);
      return;
    }

    if (this.phase !== 'playing') return;

    this.runElapsed += dt;
    this.skills.update(dt);

    // Hitstop freezes combat simulation briefly on heavy hits while camera shake & particles keep flowing
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.cameraCtrl.update(dt, this.player.x, this.player.z, this.env.halfSize);
      return;
    }

    // Read movement input (WASD + Arrows + Virtual Joystick), transformed by camera yaw
    let rawX = this.virtualJoy.x;
    let rawZ = this.virtualJoy.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rawX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rawX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) rawZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) rawZ += 1;

    const cos = Math.cos(this.cameraCtrl.yaw);
    const sin = Math.sin(this.cameraCtrl.yaw);
    const worldInputX = rawX * cos + rawZ * sin;
    const worldInputZ = -rawX * sin + rawZ * cos;

    const sprintHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileSprint;

    if (this.keys.has('KeyQ')) this.cameraCtrl.rotateYaw(-1.5 * dt);
    if (this.keys.has('KeyE')) {
      // E is interact, use Z/C for camera rotate or right-drag
    }

    // Consume buffered attack once animation lock clears
    if (this.attackBufferTimer > 0) {
      this.attackBufferTimer -= dt;
      if (!this.player.anim.isMovementLocked() && this.attackBufferKind) {
        const k = this.attackBufferKind;
        this.attackBufferKind = null;
        if (k === 'normal' || k === 'heavy' || k === 'special') {
          this.triggerAttack(k);
        }
      }
    }

    this.player.update(
      dt,
      worldInputX,
      worldInputZ,
      sprintHeld,
      this.cameraCtrl.yaw,
      this.cameraCtrl.camera.quaternion,
      this.nav,
    );

    // Update camera follow + light tracking
    this.cameraCtrl.update(dt, this.player.x, this.player.z, this.env.halfSize);
    this.sceneMgr.keyLight.position.set(this.player.x + 24, 34, this.player.z + 18);
    this.sceneMgr.keyLight.target.position.set(this.player.x, 0, this.player.z);

    this.env.updateDynamic?.(elapsedSec, dt);

    // Destructible flash feedback
    for (const d of this.env.destructibles) {
      if (d.hitFlash > 0) {
        d.hitFlash -= dt;
        d.mesh.position.x = d.x + Math.sin(d.hitFlash * 55) * 0.08;
      } else if (!d.destroyed) {
        d.mesh.position.x = d.x;
      }
    }

    // Attack token pool: max 2 non-boss attackers winding up/attacking at once
    const activeAttackers = this.enemies.filter(
      (e) => !e.isBoss && (e.state === 'WINDUP' || e.state === 'ATTACK'),
    ).length;

    const stats = computePlayerStats(this.level, this.resources.upgrades);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.update(
        dt,
        this.player.x,
        this.player.z,
        this.nav,
        this.cameraCtrl.camera.quaternion,
        () => e.isBoss || activeAttackers < 2,
        () => this.sound.playEnemyTelegraph(),
        (dmg, range) => {
          if (!this.player || this.player.isDead) return;
          const dist = Math.hypot(e.x - this.player.x, e.z - this.player.z);
          if (dist <= range && this.player.y < 1.35) {
            if (this.player.takeDamage(dmg)) {
              this.sound.playPlayerHurt();
              this.cameraCtrl.addTrauma(0.28);
              this.spawnFloatingNumber(this.player.x, 1.9, this.player.z, dmg, false, true, false);
              if (this.player.isDead) {
                this.emitChat('Combat', 'Battle', 'You have fallen in battle!');
                this.triggerEndRun('defeat');
              }
            }
          }
        },
        (vx, vz, dmg) => {
          this.combat.spawnEnemyProjectile(this.sceneMgr.scene, e.x, e.z, vx, vz, dmg);
        },
      );

      if (e.removed) {
        this.sceneMgr.scene.remove(e.group);
        e.dispose();
        this.enemies.splice(i, 1);
      }
    }

    // Projectiles
    this.combat.updateProjectiles(dt, this.sceneMgr.scene, this.player, stats.defense, (dmg) => {
      if (!this.player) return;
      this.sound.playPlayerHurt();
      this.cameraCtrl.addTrauma(0.24);
      this.spawnFloatingNumber(this.player.x, 1.9, this.player.z, dmg, false, true, false);
      if (this.player.isDead) {
        this.emitChat('Combat', 'Battle', 'You were struck down by enemy fire!');
        this.triggerEndRun('defeat');
      }
    });

    // Loot drops pickup
    this.loot.update(dt, this.player.x, this.player.z, this.sceneMgr.scene, (kind, amount, lx, lz) => {
      this.sound.playPickup();
      if (kind === 'health_potion') {
        this.resources.addItem('health_potion', amount);
        this.spawnFloatingLabel(lx, 1.4, lz, '+1 Brew', false);
      } else {
        this.resources.addCarried(kind, amount);
        this.spawnFloatingLabel(lx, 1.4, lz, `+${amount} ${kind}`, kind === 'gold' || kind === 'crystals');
      }
      this.pushHudSnapshot();
    });

    // Throttled HUD snapshot at ~10Hz
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private getNearInteractableLabel(): string | null {
    if (!this.player || !this.env) return null;
    for (const c of this.env.chests) {
      if (!c.opened && Math.hypot(c.x - this.player.x, c.z - this.player.z) < 3.0) {
        return '[E] Open Treasure Chest';
      }
    }
    if (this.env.storagePos) {
      if (Math.hypot(this.env.storagePos.x - this.player.x, this.env.storagePos.z - this.player.z) < 3.6) {
        return '[E] Deposit to Storage';
      }
    }
    for (const p of this.env.portals) {
      if (Math.hypot(p.x - this.player.x, p.z - this.player.z) < 3.4) {
        return `[E] Travel to ${p.label}`;
      }
    }
    return null;
  }

  pushHudSnapshot(): void {
    if (!this.player || !this.env) return;
    const stats = computePlayerStats(this.level, this.resources.upgrades);
    const boss = this.enemies.find((e) => e.isBoss && e.state !== 'DEAD');

    const markers: MinimapMarker[] = [
      { x: this.player.x, z: this.player.z, kind: 'player' },
    ];
    for (const e of this.enemies) {
      if (e.state === 'DEAD') continue;
      markers.push({ x: e.x, z: e.z, kind: e.isBoss ? 'boss' : 'enemy' });
    }
    for (const d of this.env.destructibles) {
      if (!d.destroyed) {
        markers.push({
          x: d.x,
          z: d.z,
          kind: d.kind === 'resource_node' ? 'resource' : 'destructible',
        });
      }
    }
    for (const c of this.env.chests) {
      if (!c.opened) markers.push({ x: c.x, z: c.z, kind: 'chest' });
    }
    if (this.env.storagePos) {
      markers.push({ x: this.env.storagePos.x, z: this.env.storagePos.z, kind: 'storage' });
    }
    for (const p of this.env.portals) {
      markers.push({ x: p.x, z: p.z, kind: 'portal' });
    }

    const obstacles: MinimapObstacle[] = this.env.colliders.map((c) => ({
      x: (c.minX + c.maxX) * 0.5,
      z: (c.minZ + c.maxZ) * 0.5,
      w: c.maxX - c.minX,
      d: c.maxZ - c.minZ,
    }));

    this.callbacks.onHudUpdate({
      hp: Math.round(this.player.hp),
      maxHp: Math.round(this.player.maxHp),
      stamina: Math.round(this.player.stamina),
      maxStamina: Math.round(this.player.maxStamina),
      xp: this.xp,
      xpToNext: xpRequiredForLevel(this.level),
      level: this.level,
      attackPower: stats.attackPower,
      defense: stats.defense,
      carried: { ...this.resources.carried },
      stored: { ...this.resources.stored },
      upgrades: { ...this.resources.upgrades },
      inventory: this.resources.inventory.map((i) => ({ ...i })),
      cooldowns: this.skills.getCooldownState(this.resources.upgrades.skill),
      environment: this.env.id,
      environmentLabel: this.env.label,
      kills: this.kills,
      chestsOpened: this.chestsOpened,
      cratesBroken: this.cratesBroken,
      nearInteractable: this.getNearInteractableLabel(),
      bossStatus: boss
        ? { name: boss.name, hp: Math.round(boss.hp), maxHp: boss.maxHp, phase: boss.phase }
        : null,
      playerX: this.player.x,
      playerZ: this.player.z,
      playerFacingAngle: Math.atan2(this.player.facingX, this.player.facingZ),
      mapHalfSize: this.env.halfSize,
      markers,
      obstacles,
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);

    if (this.phase === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyJ' && !e.repeat) {
      this.triggerAttack('normal');
    } else if (e.code === 'KeyK' && !e.repeat) {
      this.triggerAttack('heavy');
    } else if (e.code === 'KeyL' && !e.repeat) {
      this.triggerAttack('special');
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.triggerInteract();
    } else if (e.code === 'Digit1' && !e.repeat) {
      this.useInventoryItem('health_potion');
    } else if (e.code === 'Digit2' && !e.repeat) {
      this.useInventoryItem('stamina_tonic');
    } else if (e.code === 'Digit3' && !e.repeat) {
      this.useInventoryItem('dragon_elixir');
    } else if (e.code === 'KeyZ' && !e.repeat) {
      this.cameraCtrl.rotateYaw(-0.22);
    } else if (e.code === 'KeyC' && !e.repeat) {
      this.cameraCtrl.rotateYaw(0.22);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.isDraggingCamera = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.button === 2 || e.button === 1 || e.shiftKey) {
      this.isDraggingCamera = true;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCamera || this.phase !== 'playing' || !this.env) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.buttons === 2) {
      this.cameraCtrl.rotateYaw(dx * 0.005);
    } else {
      this.cameraCtrl.pan(-dx * 0.03, -dy * 0.03, this.env.halfSize);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.phase !== 'playing' || !this.player || !this.env) {
      this.isDraggingCamera = false;
      return;
    }
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (!this.isDraggingCamera && e.button === 0 && moved < 8) {
      // Click-to-move on ground plane (or attack if clicking directly near an enemy)
      const rect = this.sceneMgr.renderer.domElement.getBoundingClientRect();
      this.ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.ndc, this.cameraCtrl.camera);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this._rayHit)) {
        const clamped = this.nav.clampToBounds(this._rayHit.x, this._rayHit.z, 1.0);
        const clickedEnemy = this.enemies.find(
          (en) => en.state !== 'DEAD' && Math.hypot(en.x - clamped.x, en.z - clamped.z) < 1.8,
        );
        if (
          clickedEnemy &&
          Math.hypot(clickedEnemy.x - this.player.x, clickedEnemy.z - this.player.z) < 3.4
        ) {
          this.player.facingX = clickedEnemy.x - this.player.x;
          this.player.facingZ = clickedEnemy.z - this.player.z;
          this.triggerAttack('normal');
        } else {
          this.player.setClickTarget(clamped.x, clamped.z, this.nav);
        }
      }
    }
    this.isDraggingCamera = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    this.cameraCtrl.zoom(e.deltaY * 0.012);
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.cameraCtrl.resize(w / Math.max(1, h));
    this.sceneMgr.resize(w, h);
  };

  private bindEvents(): void {
    const dom = this.sceneMgr.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.sceneMgr.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);

    this.clearEnemies();
    this.combat.dispose();
    this.loot.dispose();
    this.sceneMgr.dispose();
  }
}
