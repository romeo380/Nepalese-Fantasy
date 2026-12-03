import {
  EnvironmentId,
  InventoryItem,
  ResourceCounts,
  ResourceType,
  SaveGameData,
  UpgradeLevels,
} from '../types/game';

const STORAGE_KEY = 'nepalese_fantasy_save_v1';

export interface UpgradeCost {
  wood: number;
  stone: number;
  gold: number;
  crystals: number;
}

export const DEFAULT_INVENTORY: InventoryItem[] = [
  {
    id: 'health_potion',
    name: 'Himalayan Herb Brew',
    description: 'Restores 60 HP immediately.',
    count: 2,
    hotkey: '1',
  },
  {
    id: 'stamina_tonic',
    name: 'Mountain Wind Tonic',
    description: 'Restores 70 Stamina immediately.',
    count: 2,
    hotkey: '2',
  },
  {
    id: 'dragon_elixir',
    name: 'Thunder Dragon Elixir',
    description: 'Resets Special Attack cooldown & restores 35 Stamina.',
    count: 1,
    hotkey: '3',
  },
  {
    id: 'relic_shard',
    name: 'Lion Seal Relic',
    description: 'Ancient temple fragment. Trade at forge or keep for power.',
    count: 0,
    hotkey: '4',
  },
];

export class ResourceManager {
  carried: ResourceCounts = { wood: 0, stone: 0, gold: 40, crystals: 1 };
  stored: ResourceCounts = { wood: 10, stone: 10, gold: 60, crystals: 2 };
  upgrades: UpgradeLevels = { weapon: 1, armor: 1, skill: 1 };
  inventory: InventoryItem[] = DEFAULT_INVENTORY.map((i) => ({ ...i }));

  addCarried(type: ResourceType, amount: number): void {
    this.carried[type] = Math.max(0, this.carried[type] + Math.round(amount));
  }

  addStored(type: ResourceType, amount: number): void {
    this.stored[type] = Math.max(0, this.stored[type] + Math.round(amount));
  }

  totalCarriedCount(): number {
    return this.carried.wood + this.carried.stone + this.carried.gold + this.carried.crystals;
  }

  depositAll(): number {
    const deposited =
      this.carried.wood + this.carried.stone + this.carried.gold + this.carried.crystals;
    this.stored.wood += this.carried.wood;
    this.stored.stone += this.carried.stone;
    this.stored.gold += this.carried.gold;
    this.stored.crystals += this.carried.crystals;
    this.carried = { wood: 0, stone: 0, gold: 0, crystals: 0 };
    return deposited;
  }

  getAvailable(type: ResourceType): number {
    return this.carried[type] + this.stored[type];
  }

  spendCombined(cost: UpgradeCost): boolean {
    if (!this.canAfford(cost)) return false;
    const keys: ResourceType[] = ['wood', 'stone', 'gold', 'crystals'];
    for (const k of keys) {
      let rem = cost[k];
      const fromStored = Math.min(this.stored[k], rem);
      this.stored[k] -= fromStored;
      rem -= fromStored;
      if (rem > 0) {
        this.carried[k] -= rem;
      }
    }
    return true;
  }

  getUpgradeCost(kind: keyof UpgradeLevels): UpgradeCost {
    const lvl = this.upgrades[kind];
    if (kind === 'weapon') {
      return {
        wood: 6 * lvl,
        stone: 4 * lvl,
        gold: 45 * lvl,
        crystals: Math.max(0, lvl - 1),
      };
    }
    if (kind === 'armor') {
      return {
        wood: 4 * lvl,
        stone: 8 * lvl,
        gold: 45 * lvl,
        crystals: Math.max(0, lvl - 1),
      };
    }
    return {
      wood: 3 * lvl,
      stone: 3 * lvl,
      gold: 55 * lvl,
      crystals: 2 * lvl,
    };
  }

  canAfford(cost: UpgradeCost): boolean {
    return (
      this.getAvailable('wood') >= cost.wood &&
      this.getAvailable('stone') >= cost.stone &&
      this.getAvailable('gold') >= cost.gold &&
      this.getAvailable('crystals') >= cost.crystals
    );
  }

  upgrade(kind: keyof UpgradeLevels): boolean {
    const cost = this.getUpgradeCost(kind);
    if (!this.spendCombined(cost)) return false;
    this.upgrades[kind] += 1;
    return true;
  }

  addItem(id: InventoryItem['id'], amount = 1): void {
    const item = this.inventory.find((i) => i.id === id);
    if (item) item.count += amount;
  }

  consumeItem(id: InventoryItem['id']): boolean {
    const item = this.inventory.find((i) => i.id === id);
    if (!item || item.count <= 0) return false;
    item.count -= 1;
    return true;
  }

  craftPotion(id: 'health_potion' | 'stamina_tonic' | 'dragon_elixir'): boolean {
    const cost: UpgradeCost =
      id === 'dragon_elixir'
        ? { wood: 0, stone: 0, gold: 45, crystals: 2 }
        : { wood: 3, stone: 0, gold: 25, crystals: 0 };
    if (!this.spendCombined(cost)) return false;
    this.addItem(id, 1);
    return true;
  }

  exportCounts(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const i of this.inventory) out[i.id] = i.count;
    return out;
  }

  importFromSave(data: SaveGameData): void {
    this.carried = { ...data.carried };
    this.stored = { ...data.stored };
    this.upgrades = { ...data.upgrades };
    for (const item of this.inventory) {
      if (typeof data.inventoryCounts[item.id] === 'number') {
        item.count = data.inventoryCounts[item.id];
      }
    }
  }

  static saveToLocalStorage(payload: SaveGameData): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  static loadFromLocalStorage(): SaveGameData | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveGameData;
      if (!parsed || typeof parsed.level !== 'number' || !parsed.environment) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  static clearSave(): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  static buildSavePayload(params: {
    environment: EnvironmentId;
    level: number;
    xp: number;
    hp: number;
    stamina: number;
    resources: ResourceManager;
    questProgress: Record<string, { progress: number; completed: boolean; claimed: boolean }>;
    kills: number;
    chestsOpened: number;
    cratesBroken: number;
  }): SaveGameData {
    return {
      version: 1,
      savedAt: new Date().toISOString(),
      environment: params.environment,
      level: params.level,
      xp: params.xp,
      hp: params.hp,
      stamina: params.stamina,
      carried: { ...params.resources.carried },
      stored: { ...params.resources.stored },
      upgrades: { ...params.resources.upgrades },
      inventoryCounts: params.resources.exportCounts(),
      questProgress: params.questProgress,
      kills: params.kills,
      chestsOpened: params.chestsOpened,
      cratesBroken: params.cratesBroken,
    };
  }
}
