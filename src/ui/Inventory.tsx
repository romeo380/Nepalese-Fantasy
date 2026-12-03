import { X, Shield, Sword, Sparkles, Package, ArrowUpCircle, FlaskConical } from 'lucide-react';
import { InventoryItem, PlayerHudSnapshot, UpgradeLevels } from '../types/game';

interface InventoryProps {
  hud: PlayerHudSnapshot;
  open: boolean;
  onClose: () => void;
  onDeposit: () => void;
  onUpgrade: (kind: keyof UpgradeLevels) => void;
  onCraftPotion: (id: 'health_potion' | 'stamina_tonic' | 'dragon_elixir') => void;
  onUseItem: (id: InventoryItem['id']) => void;
}

export function Inventory({
  hud,
  open,
  onClose,
  onDeposit,
  onUpgrade,
  onCraftPotion,
  onUseItem,
}: InventoryProps) {
  if (!open) return null;

  const totalWood = hud.carried.wood + hud.stored.wood;
  const totalStone = hud.carried.stone + hud.stored.stone;
  const totalGold = hud.carried.gold + hud.stored.gold;
  const totalCrystals = hud.carried.crystals + hud.stored.crystals;

  const upgradeSpecs: Array<{
    kind: keyof UpgradeLevels;
    title: string;
    effect: string;
    icon: typeof Sword;
    cost: { wood: number; stone: number; gold: number; crystals: number };
  }> = [
    {
      kind: 'weapon',
      title: `Curved Khukuri Blade (Lv.${hud.upgrades.weapon})`,
      effect: '+9 Attack Power · +3% Crit',
      icon: Sword,
      cost: {
        wood: 6 * hud.upgrades.weapon,
        stone: 4 * hud.upgrades.weapon,
        gold: 45 * hud.upgrades.weapon,
        crystals: Math.max(0, hud.upgrades.weapon - 1),
      },
    },
    {
      kind: 'armor',
      title: `Golden Lion Armor (Lv.${hud.upgrades.armor})`,
      effect: '+30 Max HP · +5 Defense',
      icon: Shield,
      cost: {
        wood: 4 * hud.upgrades.armor,
        stone: 8 * hud.upgrades.armor,
        gold: 45 * hud.upgrades.armor,
        crystals: Math.max(0, hud.upgrades.armor - 1),
      },
    },
    {
      kind: 'skill',
      title: `Dragon Technique (Lv.${hud.upgrades.skill})`,
      effect: '+12 Max Stamina · -6% Cooldowns · Stronger Skills',
      icon: Sparkles,
      cost: {
        wood: 3 * hud.upgrades.skill,
        stone: 3 * hud.upgrades.skill,
        gold: 55 * hud.upgrades.skill,
        crystals: 2 * hud.upgrades.skill,
      },
    },
  ];

  const canAfford = (c: { wood: number; stone: number; gold: number; crystals: number }) =>
    totalWood >= c.wood && totalStone >= c.stone && totalGold >= c.gold && totalCrystals >= c.crystals;

  return (
    <div
      role="dialog"
      aria-label="Warrior Inventory and Forge"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70 pointer-events-auto"
    >
      <div className="rpg-panel rounded-lg w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#d4a24c]/25">
          <div>
            <h2 className="font-display text-lg text-[#f3d188] tracking-wide">
              Warrior Armory, Storage & Forge
            </h2>
            <p className="text-xs text-[#b7aa95]">
              Deposit gathered supplies, forge upgrades, and brew battle tonics.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inventory"
            className="p-2 rounded hover:bg-white/10 text-[#d8cbb5] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6 rpg-scroll">
          {/* Storage & Carried Resources */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rpg-panel-subtle rounded-md p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#e6c886] flex items-center gap-1.5">
                  <Package className="w-4 h-4" /> Carried Pack
                </h3>
                <button
                  type="button"
                  onClick={onDeposit}
                  className="px-3 py-1 rounded text-xs font-semibold bg-[#b7791f] hover:bg-[#d69e2e] text-[#11131a] transition-colors"
                >
                  Deposit All to Storage
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs font-mono-num">
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#a58a6d]">Wood</div>
                  <div className="text-base text-[#f3ead8]">{hud.carried.wood}</div>
                </div>
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#9ca3af]">Stone</div>
                  <div className="text-base text-[#f3ead8]">{hud.carried.stone}</div>
                </div>
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#fbbf24]">Gold</div>
                  <div className="text-base text-[#f3ead8]">{hud.carried.gold}</div>
                </div>
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#38bdf8]">Crystals</div>
                  <div className="text-base text-[#f3ead8]">{hud.carried.crystals}</div>
                </div>
              </div>
            </div>

            <div className="rpg-panel-subtle rounded-md p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-[#86efac]">Depot Storage Vault</h3>
                <span className="text-xs text-[#9e9484] font-mono-num">
                  ATK {hud.attackPower} · DEF {hud.defense}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-xs font-mono-num">
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#a58a6d]">Wood</div>
                  <div className="text-base text-[#f3ead8]">{hud.stored.wood}</div>
                </div>
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#9ca3af]">Stone</div>
                  <div className="text-base text-[#f3ead8]">{hud.stored.stone}</div>
                </div>
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#fbbf24]">Gold</div>
                  <div className="text-base text-[#f3ead8]">{hud.stored.gold}</div>
                </div>
                <div className="bg-black/30 rounded p-2">
                  <div className="text-[#38bdf8]">Crystals</div>
                  <div className="text-base text-[#f3ead8]">{hud.stored.crystals}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Equipment & Skill Upgrades */}
          <div>
            <h3 className="font-display text-sm text-[#e8c67c] mb-3">Blacksmith & Training Upgrades</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {upgradeSpecs.map((u) => {
                const Icon = u.icon;
                const affordable = canAfford(u.cost);
                return (
                  <div key={u.kind} className="rpg-panel-subtle rounded-md p-3.5 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#f3ead8]">
                        <Icon className="w-4 h-4 text-[#d4a24c] shrink-0" />
                        <span>{u.title}</span>
                      </div>
                      <p className="text-xs text-[#b3a691] mt-1">{u.effect}</p>
                      <div className="mt-2.5 text-[11px] font-mono-num text-[#cbbba0]">
                        Cost: {u.cost.wood}W · {u.cost.stone}S · {u.cost.gold}G · {u.cost.crystals}C
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => onUpgrade(u.kind)}
                      className={`w-full py-2 px-3 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        affordable
                          ? 'bg-[#b92222] hover:bg-[#d62e2e] text-white'
                          : 'bg-white/5 text-[#6b655c] cursor-not-allowed'
                      }`}
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      Upgrade
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inventory & Alchemy Crafting */}
          <div>
            <h3 className="font-display text-sm text-[#e8c67c] mb-3 flex items-center gap-1.5">
              <FlaskConical className="w-4 h-4" /> Consumables & Field Pack
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {hud.inventory.map((item) => {
                const isCraftable =
                  item.id === 'health_potion' ||
                  item.id === 'stamina_tonic' ||
                  item.id === 'dragon_elixir';
                const craftCost =
                  item.id === 'dragon_elixir'
                    ? { wood: 0, stone: 0, gold: 45, crystals: 2 }
                    : { wood: 3, stone: 0, gold: 25, crystals: 0 };

                return (
                  <div key={item.id} className="rpg-panel-subtle rounded-md p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#f3ead8] truncate">
                        {item.name} <span className="font-mono-num text-[#fbbf24]">×{item.count}</span>
                      </div>
                      <div className="text-xs text-[#a59a87]">{item.description}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.id !== 'relic_shard' && (
                        <button
                          type="button"
                          disabled={item.count <= 0}
                          onClick={() => onUseItem(item.id)}
                          className={`px-2.5 py-1.5 rounded text-xs font-semibold ${
                            item.count > 0
                              ? 'bg-[#2fb37c] hover:bg-[#38c98d] text-[#0c1410]'
                              : 'bg-white/5 text-[#6b655c] cursor-not-allowed'
                          }`}
                        >
                          Use [{item.hotkey}]
                        </button>
                      )}
                      {isCraftable && (
                        <button
                          type="button"
                          disabled={!canAfford(craftCost)}
                          onClick={() =>
                            onCraftPotion(
                              item.id as 'health_potion' | 'stamina_tonic' | 'dragon_elixir',
                            )
                          }
                          className={`px-2.5 py-1.5 rounded text-xs font-semibold ${
                            canAfford(craftCost)
                              ? 'bg-[#d4a24c] hover:bg-[#e8b85c] text-[#11131a]'
                              : 'bg-white/5 text-[#6b655c] cursor-not-allowed'
                          }`}
                        >
                          Brew
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
