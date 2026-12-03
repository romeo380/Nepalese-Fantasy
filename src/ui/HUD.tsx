import { useEffect, useState } from 'react';
import {
  Backpack,
  ChevronDown,
  ChevronUp,
  Compass,
  Flame,
  Gamepad2,
  Hand,
  Pause,
  Save,
  ScrollText,
  ShieldAlert,
  Sword,
  Volume2,
  VolumeX,
  ArrowUp,
} from 'lucide-react';
import {
  ChatMessage,
  EnvironmentId,
  FloatingDamage,
  InventoryItem,
  PlayerHudSnapshot,
  QuestObjective,
  UpgradeLevels,
} from '../types/game';
import { Chat } from './Chat';
import { Inventory } from './Inventory';
import { Minimap } from './Minimap';
import { MobileControls } from './MobileControls';

interface HUDProps {
  hud: PlayerHudSnapshot;
  quests: QuestObjective[];
  messages: ChatMessage[];
  floatingDamages: FloatingDamage[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSave: () => void;
  onSwitchEnv: (env: EnvironmentId) => void;
  onAttack: (kind: 'normal' | 'heavy' | 'special') => void;
  onJump: () => void;
  onInteract: () => void;
  onSprintChange: (active: boolean) => void;
  onJoystickMove: (x: number, y: number) => void;
  onDeposit: () => void;
  onUpgrade: (kind: keyof UpgradeLevels) => void;
  onCraftPotion: (id: 'health_potion' | 'stamina_tonic' | 'dragon_elixir') => void;
  onUseItem: (id: InventoryItem['id']) => void;
  onClaimQuest: (questId: string) => void;
  onSendChat: (text: string) => void;
}

export function HUD({
  hud,
  quests,
  messages,
  floatingDamages,
  muted,
  onToggleMute,
  onPause,
  onSave,
  onSwitchEnv,
  onAttack,
  onJump,
  onInteract,
  onSprintChange,
  onJoystickMove,
  onDeposit,
  onUpgrade,
  onCraftPotion,
  onUseItem,
  onClaimQuest,
  onSendChat,
}: HUDProps) {
  const detectTouch = () =>
    typeof window !== 'undefined' &&
    (window.innerWidth < 900 ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia?.('(pointer: coarse)').matches);

  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [isShortLandscape, setIsShortLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerHeight < 520,
  );
  const [hasTouch, setHasTouch] = useState<boolean>(detectTouch);
  const [touchOverride, setTouchOverride] = useState<boolean | null>(null);
  const [questsCollapsed, setQuestsCollapsed] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.innerWidth < 1024 || window.innerHeight < 540),
  );
  const [chatCollapsed, setChatCollapsed] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.innerWidth < 1024 || window.innerHeight < 540),
  );
  const [trailHpPct, setTrailHpPct] = useState(100);
  const [saveToast, setSaveToast] = useState(false);

  const isCompact = isMobile || isShortLandscape;
  const showTouchControls = touchOverride !== null ? touchOverride : isMobile || hasTouch;

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 768);
      setIsShortLandscape(window.innerHeight < 520);
      setHasTouch(detectTouch());
      if (window.innerWidth < 900 || window.innerHeight < 520) {
        setQuestsCollapsed(true);
        setChatCollapsed(true);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyI' && !(e.target instanceof HTMLInputElement)) {
        setInventoryOpen((prev) => !prev);
      } else if (e.code === 'KeyM' && !(e.target instanceof HTMLInputElement)) {
        onToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onToggleMute]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const stmPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));

  // Delayed trailing damage ghost bar
  useEffect(() => {
    const t = setTimeout(() => setTrailHpPct(hpPct), 220);
    return () => clearTimeout(t);
  }, [hpPct]);

  const zones: Array<{ id: EnvironmentId; short: string }> = [
    { id: 'factory', short: 'Factory' },
    { id: 'wasteland', short: 'Wasteland' },
    { id: 'desert', short: 'Battlefield' },
  ];

  const handleSaveClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    onSave();
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Low HP crimson peripheral vignette */}
      {hpPct < 30 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(185, 28, 28, 0.55)',
          }}
        />
      )}

      {/* Floating 3D->2D Damage & Loot Popups */}
      {floatingDamages.map((d) => (
        <div
          key={d.id}
          style={{ left: `${d.x}px`, top: `${d.y}px` }}
          className={`fixed pointer-events-none damage-pop font-mono-num font-bold rpg-text-shadow ${
            d.label
              ? d.isCrit
                ? 'text-sm text-[#fde047]'
                : 'text-xs text-[#86efac]'
              : d.isPlayerHit
                ? 'text-base text-[#f87171]'
                : d.isSpecial
                  ? 'text-xl text-[#60a5fa]'
                  : d.isCrit
                    ? 'text-lg text-[#fbbf24]'
                    : 'text-sm text-white'
          }`}
        >
          {d.label ? d.label : d.isPlayerHit ? `-${d.amount}` : `${d.amount}${d.isCrit ? '!' : ''}`}
        </div>
      ))}

      {/* TOP BAR CLUSTER */}
      <div
        className={`flex items-start justify-between gap-1.5 sm:gap-2 ${
          isCompact ? 'p-1.5 sm:p-2' : 'p-2 sm:p-3.5'
        }`}
      >
        {/* Top-Left: Character Profile + Vitals + Carried Resources */}
        <div
          className={`flex flex-col pointer-events-auto ${
            isCompact ? 'gap-1 max-w-[48vw] sm:max-w-none' : 'gap-1.5 sm:gap-2 max-w-[56vw] sm:max-w-none'
          }`}
        >
          <div
            className={`rpg-panel rounded-md flex items-center ${
              isCompact ? 'p-1.5 gap-2' : 'p-1.5 sm:p-2.5 gap-2 sm:gap-3'
            }`}
          >
            <div
              className={`relative rounded border-2 border-[#d4a24c] overflow-hidden shrink-0 bg-[#1a1d28] ${
                isCompact ? 'w-10 h-10' : 'w-10 h-10 sm:w-14 sm:h-14'
              }`}
            >
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.11.29_PM_2dd60a06.jpeg"
                alt="Nepalese Warrior Portrait"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
              <span className="absolute bottom-0 right-0 px-1 bg-[#11131a]/90 text-[9px] sm:text-[10px] font-mono-num font-bold text-[#fbbf24] border-tl border-[#d4a24c]/50">
                Lv.{hud.level}
              </span>
            </div>

            <div
              className={`space-y-1 flex-1 ${
                isCompact ? 'min-w-[132px]' : 'min-w-[126px] sm:min-w-[200px]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                <span className="font-display font-semibold text-[#f3d188] truncate">
                  {isCompact ? 'Warrior' : 'Lion Warrior'}
                </span>
                <span className="font-mono-num text-[10px] sm:text-[11px] text-[#cbbba0] whitespace-nowrap">
                  ATK {hud.attackPower}
                </span>
              </div>

              {/* Health Bar with trailing ghost */}
              <div className="relative h-3 sm:h-3.5 bg-[#121319] rounded-sm border border-white/10 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#fca5a5]/70 transition-all duration-300"
                  style={{ width: `${trailHpPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#c93636] transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
                <div className="relative z-10 h-full flex items-center justify-between px-1.5 text-[9px] sm:text-[10px] font-mono-num font-semibold text-white rpg-text-shadow">
                  <span>HP</span>
                  <span>
                    {hud.hp}/{hud.maxHp}
                  </span>
                </div>
              </div>

              {/* Stamina Bar */}
              <div className="relative h-2 sm:h-2.5 bg-[#121319] rounded-sm border border-white/10 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-[#2fb37c] transition-all duration-75"
                  style={{ width: `${stmPct}%` }}
                />
                <div className="relative z-10 h-full flex items-center justify-between px-1.5 text-[8px] sm:text-[9px] font-mono-num text-white/95">
                  <span>STM</span>
                  <span>
                    {hud.stamina}/{hud.maxStamina}
                  </span>
                </div>
              </div>

              {/* XP Bar */}
              <div className="relative h-1 sm:h-1.5 bg-[#121319] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#eab308] transition-all duration-150"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Resource Strip */}
          <div
            className={`rpg-panel-subtle rounded-md flex flex-wrap items-center gap-x-2 sm:gap-x-3 gap-y-0.5 font-mono-num ${
              isCompact ? 'px-2 py-0.5 text-[10px]' : 'px-2 sm:px-2.5 py-1 text-[10px] sm:text-xs'
            }`}
          >
            <span className="text-[#c89d6c]">
              {isCompact ? 'W' : 'Wood'} <strong className="text-[#f3ead8]">{hud.carried.wood + hud.stored.wood}</strong>
            </span>
            <span className="text-[#9ca3af]">
              {isCompact ? 'S' : 'Stone'} <strong className="text-[#f3ead8]">{hud.carried.stone + hud.stored.stone}</strong>
            </span>
            <span className="text-[#fbbf24]">
              {isCompact ? 'G' : 'Gold'} <strong className="text-[#f3ead8]">{hud.carried.gold + hud.stored.gold}</strong>
            </span>
            <span className="text-[#38bdf8]">
              {isCompact ? 'C' : 'Crystals'} <strong className="text-[#f3ead8]">{hud.carried.crystals + hud.stored.crystals}</strong>
            </span>
          </div>

          {/* Collapsible Chat below profile on Desktop, or compact toggle on Mobile */}
          <Chat
            messages={messages}
            collapsed={chatCollapsed}
            onToggleCollapse={() => {
              setChatCollapsed((prev) => {
                const next = !prev;
                if (!next && isCompact) setQuestsCollapsed(true);
                return next;
              });
            }}
            onSendMessage={onSendChat}
          />
        </div>

        {/* Top-Center: Zone Travel Selector + Boss Bar + Context Interact */}
        <div className="hidden md:flex flex-col items-center gap-2 pointer-events-auto">
          <div className="rpg-panel-subtle rounded-md p-1 flex items-center gap-1">
            <Compass className="w-3.5 h-3.5 text-[#d4a24c] ml-1.5 mr-0.5" />
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchEnv(z.id);
                }}
                className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors ${
                  hud.environment === z.id
                    ? 'bg-[#d4a24c] text-[#11131a] font-semibold'
                    : 'text-[#d8cbb5] hover:bg-white/10'
                }`}
              >
                {z.short}
              </button>
            ))}
          </div>

          {hud.bossStatus && (
            <div className="rpg-panel rounded-md px-3.5 py-2 w-72">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-bold text-[#fca5a5]">{hud.bossStatus.name}</span>
                <span className="font-mono-num text-[#fbbf24]">
                  {hud.bossStatus.hp}/{hud.bossStatus.maxHp} · Phase {hud.bossStatus.phase}
                </span>
              </div>
              <div className="h-2.5 bg-[#121319] rounded-sm border border-[#ef4444]/40 overflow-hidden">
                <div
                  className="h-full bg-[#dc2626] transition-all duration-100"
                  style={{ width: `${(hud.bossStatus.hp / hud.bossStatus.maxHp) * 100}%` }}
                />
              </div>
            </div>
          )}

          {hud.nearInteractable && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onInteract();
              }}
              className="px-3.5 py-1.5 rounded-md bg-[#2fb37c] hover:bg-[#38c98d] text-[#0c1410] text-xs font-semibold shadow-lg transition-colors"
            >
              {hud.nearInteractable}
            </button>
          )}
        </div>

        {/* Top-Right: Utility Buttons + Minimap + Quest Panel */}
        <div
          className={`flex flex-col items-end pointer-events-auto ${
            isCompact ? 'gap-1 max-w-[42vw] sm:max-w-none' : 'gap-1.5 sm:gap-2 max-w-[40vw] sm:max-w-none'
          }`}
        >
          <div className="flex items-center gap-1 sm:gap-1.5">
            {saveToast && (
              <span className="px-2 py-1 rounded bg-[#2fb37c] text-[#0c1410] text-[10px] font-semibold">
                Saved
              </span>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label="Open Inventory and Forge"
              onClick={(e) => {
                e.currentTarget.blur();
                setInventoryOpen(true);
              }}
              className="rpg-panel-subtle p-1.5 sm:p-2 rounded-md text-[#e8c67c] hover:bg-white/10 transition-colors"
            >
              <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Save Game"
              onClick={handleSaveClick}
              className="rpg-panel-subtle p-1.5 sm:p-2 rounded-md text-[#e8c67c] hover:bg-white/10 transition-colors"
            >
              <Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="rpg-panel-subtle p-1.5 sm:p-2 rounded-md text-[#e8c67c] hover:bg-white/10 transition-colors"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle Touch Controls"
              aria-pressed={showTouchControls}
              onClick={(e) => {
                e.currentTarget.blur();
                setTouchOverride((prev) => !(prev !== null ? prev : isMobile || hasTouch));
              }}
              className={`rpg-panel-subtle p-1.5 sm:p-2 rounded-md transition-colors ${
                showTouchControls
                  ? 'text-[#fbbf24] border-[#d4a24c] bg-[#d4a24c]/15'
                  : 'text-[#e8c67c] hover:bg-white/10'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="rpg-panel-subtle p-1.5 sm:p-2 rounded-md text-[#e8c67c] hover:bg-white/10 transition-colors"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          <Minimap hud={hud} size={isShortLandscape ? 72 : isMobile ? 84 : 118} />

          {/* Mobile compact zone selector */}
          {isMobile && (
            <div className="rpg-panel-subtle rounded-md p-0.5 flex items-center gap-0.5">
              {zones.map((z) => (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => onSwitchEnv(z.id)}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-medium whitespace-nowrap ${
                    hud.environment === z.id ? 'bg-[#d4a24c] text-[#11131a]' : 'text-[#cbbba0]'
                  }`}
                >
                  {z.id === 'factory' ? 'Fact' : z.id === 'wasteland' ? 'Waste' : 'Boss'}
                </button>
              ))}
            </div>
          )}

          {/* Collapsible Quest Panel */}
          <div
            className={`rpg-panel rounded-md overflow-hidden ${
              questsCollapsed
                ? isShortLandscape
                  ? 'w-32'
                  : 'w-32 sm:w-64'
                : 'w-48 sm:w-64'
            }`}
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setQuestsCollapsed((prev) => {
                  const next = !prev;
                  if (!next && isCompact) setChatCollapsed(true);
                  return next;
                });
              }}
              className="w-full flex items-center justify-between px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-[#e8c67c] hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-1.5 truncate">
                <ScrollText className="w-3.5 h-3.5 shrink-0" />
                Quests ({quests.filter((q) => q.completed).length}/{quests.length})
              </span>
              {questsCollapsed ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
            </button>

            {!questsCollapsed && (
              <div className="border-t border-[#d4a24c]/20 max-h-48 overflow-y-auto p-2 space-y-2 rpg-scroll">
                {quests.map((q) => (
                  <div key={q.id} className="text-xs border-b border-white/5 pb-1.5 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={q.claimed ? 'line-through text-[#7d766b]' : 'text-[#f3ead8] font-medium'}>
                        {q.title}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#fbbf24]">
                        {q.progress}/{q.target}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#a59a87] mt-0.5 leading-snug">{q.description}</p>
                    {q.completed && !q.claimed && (
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onClaimQuest(q.id);
                        }}
                        className="mt-1.5 w-full py-1 rounded bg-[#d4a24c] hover:bg-[#e8b85c] text-[#11131a] font-semibold text-[11px]"
                      >
                        Claim +{q.rewardGold}g · +{q.rewardXp} XP
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Boss Health Bar when active */}
      {isMobile && hud.bossStatus && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 rpg-panel rounded-md px-3 py-1.5 pointer-events-none ${
            isShortLandscape ? 'top-2 w-48' : 'top-[220px] w-60'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-display font-bold text-[#fca5a5] truncate">{hud.bossStatus.name}</span>
            <span className="font-mono-num text-[#fbbf24]">
              {hud.bossStatus.hp}/{hud.bossStatus.maxHp}
            </span>
          </div>
          <div className="h-2 bg-[#121319] rounded-sm overflow-hidden">
            <div
              className="h-full bg-[#dc2626]"
              style={{ width: `${(hud.bossStatus.hp / hud.bossStatus.maxHp) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Desktop Bottom-Right Combat & Potion Bar */}
      {!showTouchControls && (
        <div className="fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2 pointer-events-auto">
          {/* Quick Potions */}
          <div className="flex items-center gap-1.5">
            {hud.inventory
              .filter((i) => i.id !== 'relic_shard')
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={-1}
                  disabled={item.count <= 0}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUseItem(item.id);
                  }}
                  className={`rpg-panel-subtle px-2.5 py-1.5 rounded text-xs flex items-center gap-1.5 transition-colors ${
                    item.count > 0 ? 'text-[#f3ead8] hover:bg-white/10' : 'text-[#635d54] opacity-60'
                  }`}
                >
                  <span className="font-mono-num text-[10px] text-[#d4a24c]">[{item.hotkey}]</span>
                  <span className="truncate max-w-[90px]">{item.name.split(' ')[1]}</span>
                  <span className="font-mono-num font-bold text-[#fbbf24]">×{item.count}</span>
                </button>
              ))}
          </div>

          {/* Combat Skills */}
          <div className="rpg-panel rounded-lg p-2 flex items-center gap-2">
            <SkillButton
              label="Slash"
              hotkey="J"
              cooldown={hud.cooldowns.normal}
              color="bg-[#991b1b] border-[#d4a24c]"
              icon={<Sword className="w-5 h-5" />}
              onClick={() => onAttack('normal')}
            />
            <SkillButton
              label="Cleave"
              hotkey="K"
              cooldown={hud.cooldowns.heavy}
              color="bg-[#92400e] border-[#f59e0b]"
              icon={<ShieldAlert className="w-5 h-5" />}
              onClick={() => onAttack('heavy')}
            />
            <SkillButton
              label="Dragon"
              hotkey="L"
              cooldown={hud.cooldowns.special}
              color="bg-[#1e3a8a] border-[#60a5fa]"
              icon={<Flame className="w-5 h-5" />}
              onClick={() => onAttack('special')}
            />
            <SkillButton
              label="Jump"
              hotkey="Spc"
              cooldown={hud.cooldowns.jump}
              color="bg-[#272a36] border-[#d4a24c]/60"
              icon={<ArrowUp className="w-5 h-5" />}
              onClick={onJump}
            />
            <SkillButton
              label="Use"
              hotkey="E"
              cooldown={0}
              color={hud.nearInteractable ? 'bg-[#15803d] border-[#86efac]' : 'bg-[#272a36] border-white/15'}
              icon={<Hand className="w-5 h-5" />}
              onClick={onInteract}
            />
          </div>
        </div>
      )}

      {/* Mobile / Touch Controls */}
      {showTouchControls && (
        <MobileControls
          cooldowns={hud.cooldowns}
          nearInteractable={hud.nearInteractable}
          onJoystickMove={onJoystickMove}
          onSprintChange={onSprintChange}
          onAttack={onAttack}
          onJump={onJump}
          onInteract={onInteract}
        />
      )}

      {/* Inventory & Forge Dialog */}
      <Inventory
        hud={hud}
        open={inventoryOpen}
        onClose={() => setInventoryOpen(false)}
        onDeposit={onDeposit}
        onUpgrade={onUpgrade}
        onCraftPotion={onCraftPotion}
        onUseItem={onUseItem}
      />
    </div>
  );
}

function SkillButton({
  label,
  hotkey,
  cooldown,
  color,
  icon,
  onClick,
}: {
  label: string;
  hotkey: string;
  cooldown: number;
  color: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`${label} (${hotkey})`}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      className={`relative w-13 h-13 rounded-md border ${color} text-white flex flex-col items-center justify-center gap-0.5 hover:brightness-110 active:scale-95 transition-transform`}
    >
      {icon}
      <span className="text-[10px] font-medium leading-none">{label}</span>
      <span className="absolute top-0.5 right-1 text-[9px] font-mono-num text-[#ffe4a0]">{hotkey}</span>
      {cooldown > 0.05 && (
        <div className="absolute inset-0 rounded-md bg-black/75 flex items-center justify-center font-mono-num text-xs font-bold text-[#fde047]">
          {cooldown.toFixed(1)}
        </div>
      )}
    </button>
  );
}
