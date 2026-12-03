export enum AnimState {
  IDLE = 'IDLE',
  WALK = 'WALK',
  RUN = 'RUN',
  ATTACK = 'ATTACK',
  HEAVY_ATTACK = 'HEAVY_ATTACK',
  JUMP = 'JUMP',
  JUMP_ATTACK = 'JUMP_ATTACK',
  SPECIAL_ATTACK = 'SPECIAL_ATTACK',
  HIT = 'HIT',
  DEATH = 'DEATH',
}

export enum Direction {
  FRONT = 0,
  RIGHT = 1,
  BACK = 2,
  LEFT = 3,
}

export type EnvironmentId = 'factory' | 'wasteland' | 'desert';

export type EnemyArchetype = 'RAIDER' | 'MARKSMAN' | 'SENTINEL' | 'WARLORD_BOSS';

export type ResourceType = 'wood' | 'stone' | 'gold' | 'crystals';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GraphicsQuality = 'auto' | 'high' | 'eco';

export interface ResourceCounts {
  wood: number;
  stone: number;
  gold: number;
  crystals: number;
}

export interface InventoryItem {
  id: 'health_potion' | 'stamina_tonic' | 'dragon_elixir' | 'relic_shard';
  name: string;
  description: string;
  count: number;
  hotkey: string;
}

export interface UpgradeLevels {
  weapon: number;
  armor: number;
  skill: number;
}

export interface SkillCooldownState {
  normal: number;
  normalMax: number;
  heavy: number;
  heavyMax: number;
  jump: number;
  jumpMax: number;
  special: number;
  specialMax: number;
}

export interface QuestObjective {
  id: string;
  title: string;
  description: string;
  environment: EnvironmentId | 'any';
  type: 'kill' | 'destroy' | 'collect' | 'deposit' | 'boss';
  target: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  rewardGold: number;
  rewardXp: number;
  rewardCrystals: number;
}

export interface ChatMessage {
  id: string;
  sender: string;
  channel: 'Combat' | 'Quest' | 'Loot' | 'System';
  text: string;
  timestamp: string;
}

export interface FloatingDamage {
  id: string;
  x: number;
  y: number;
  amount: number;
  isCrit: boolean;
  isPlayerHit: boolean;
  isSpecial?: boolean;
  label?: string;
}

export interface MinimapMarker {
  x: number;
  z: number;
  kind: 'player' | 'enemy' | 'boss' | 'resource' | 'chest' | 'storage' | 'portal' | 'destructible';
}

export interface MinimapObstacle {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface PlayerHudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  xp: number;
  xpToNext: number;
  level: number;
  attackPower: number;
  defense: number;
  carried: ResourceCounts;
  stored: ResourceCounts;
  upgrades: UpgradeLevels;
  inventory: InventoryItem[];
  cooldowns: SkillCooldownState;
  environment: EnvironmentId;
  environmentLabel: string;
  kills: number;
  chestsOpened: number;
  cratesBroken: number;
  nearInteractable: string | null;
  bossStatus: {
    name: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  playerX: number;
  playerZ: number;
  playerFacingAngle: number;
  mapHalfSize: number;
  markers: MinimapMarker[];
  obstacles: MinimapObstacle[];
}

export interface EndRunSummary {
  outcome: 'victory' | 'defeat';
  level: number;
  kills: number;
  goldEarned: number;
  crystalsEarned: number;
  elapsedSeconds: number;
  environmentLabel: string;
  questsCompleted: number;
}

export interface SaveGameData {
  version: number;
  savedAt: string;
  environment: EnvironmentId;
  level: number;
  xp: number;
  hp: number;
  stamina: number;
  carried: ResourceCounts;
  stored: ResourceCounts;
  upgrades: UpgradeLevels;
  inventoryCounts: Record<string, number>;
  questProgress: Record<string, { progress: number; completed: boolean; claimed: boolean }>;
  kills: number;
  chestsOpened: number;
  cratesBroken: number;
}

export interface AABBCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
