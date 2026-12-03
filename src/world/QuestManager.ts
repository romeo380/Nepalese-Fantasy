import { EnvironmentId, QuestObjective } from '../types/game';

export const INITIAL_QUESTS: QuestObjective[] = [
  {
    id: 'factory_crates',
    title: 'Salvage the Foundry',
    description: 'Shatter crates & barrels in the Industrial Factory to uncover supplies.',
    environment: 'factory',
    type: 'destroy',
    target: 4,
    progress: 0,
    completed: false,
    claimed: false,
    rewardGold: 85,
    rewardXp: 90,
    rewardCrystals: 2,
  },
  {
    id: 'factory_raiders',
    title: 'Clear the Outpost',
    description: 'Defeat 4 raiders patrolling the Abandoned Factory yard.',
    environment: 'factory',
    type: 'kill',
    target: 4,
    progress: 0,
    completed: false,
    claimed: false,
    rewardGold: 120,
    rewardXp: 130,
    rewardCrystals: 3,
  },
  {
    id: 'deposit_supply',
    title: 'Fortify the Depot',
    description: 'Deposit gathered resources into the Storage Depot ([E] or Forge).',
    environment: 'any',
    type: 'deposit',
    target: 15,
    progress: 0,
    completed: false,
    claimed: false,
    rewardGold: 100,
    rewardXp: 110,
    rewardCrystals: 4,
  },
  {
    id: 'wasteland_scouts',
    title: 'Cross the Barrens',
    description: 'Eliminate 5 hostile forces in the Barren Wasteland.',
    environment: 'wasteland',
    type: 'kill',
    target: 5,
    progress: 0,
    completed: false,
    claimed: false,
    rewardGold: 160,
    rewardXp: 180,
    rewardCrystals: 5,
  },
  {
    id: 'desert_boss',
    title: 'Dethrone the Warlord',
    description: 'Enter the Desert Battlefield Arena and vanquish the Obsidian Warlord.',
    environment: 'desert',
    type: 'boss',
    target: 1,
    progress: 0,
    completed: false,
    claimed: false,
    rewardGold: 400,
    rewardXp: 450,
    rewardCrystals: 12,
  },
];

export class QuestManager {
  quests: QuestObjective[];

  constructor(saved?: Record<string, { progress: number; completed: boolean; claimed: boolean }>) {
    this.quests = INITIAL_QUESTS.map((q) => {
      const s = saved?.[q.id];
      return s
        ? { ...q, progress: s.progress, completed: s.completed, claimed: s.claimed }
        : { ...q };
    });
  }

  recordEvent(
    type: QuestObjective['type'],
    amount: number,
    environment: EnvironmentId,
  ): QuestObjective[] {
    const newlyCompleted: QuestObjective[] = [];
    for (const q of this.quests) {
      if (q.completed) continue;
      if (q.environment !== 'any' && q.environment !== environment) continue;
      if (q.type !== type) continue;
      q.progress = Math.min(q.target, q.progress + Math.max(1, amount));
      if (q.progress >= q.target) {
        q.completed = true;
        newlyCompleted.push(q);
      }
    }
    return newlyCompleted;
  }

  claimReward(questId: string): QuestObjective | null {
    const q = this.quests.find((item) => item.id === questId);
    if (!q || !q.completed || q.claimed) return null;
    q.claimed = true;
    return q;
  }

  completedCount(): number {
    return this.quests.filter((q) => q.completed).length;
  }

  exportProgress(): Record<string, { progress: number; completed: boolean; claimed: boolean }> {
    const out: Record<string, { progress: number; completed: boolean; claimed: boolean }> = {};
    for (const q of this.quests) {
      out[q.id] = { progress: q.progress, completed: q.completed, claimed: q.claimed };
    }
    return out;
  }
}
