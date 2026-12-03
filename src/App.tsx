import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from './core/Game';
import {
  ChatMessage,
  EndRunSummary,
  FloatingDamage,
  GamePhase,
  GraphicsQuality,
  PlayerHudSnapshot,
  QuestObjective,
} from './types/game';
import { HUD } from './ui/HUD';
import { EndRunModal, PauseModal, TitleScreen } from './ui/TitleAndModals';
import { ResourceManager } from './world/ResourceManager';

const INITIAL_HUD: PlayerHudSnapshot = {
  hp: 120,
  maxHp: 120,
  stamina: 100,
  maxStamina: 100,
  xp: 0,
  xpToNext: 100,
  level: 1,
  attackPower: 27,
  defense: 9,
  carried: { wood: 0, stone: 0, gold: 40, crystals: 1 },
  stored: { wood: 10, stone: 10, gold: 60, crystals: 2 },
  upgrades: { weapon: 1, armor: 1, skill: 1 },
  inventory: [],
  cooldowns: {
    normal: 0,
    normalMax: 0.36,
    heavy: 0,
    heavyMax: 2.2,
    jump: 0,
    jumpMax: 0.9,
    special: 0,
    specialMax: 6.5,
  },
  environment: 'factory',
  environmentLabel: 'Abandoned Industrial Factory',
  kills: 0,
  chestsOpened: 0,
  cratesBroken: 0,
  nearInteractable: null,
  bossStatus: null,
  playerX: 0,
  playerZ: 7,
  playerFacingAngle: 0,
  mapHalfSize: 32,
  markers: [],
  obstacles: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);

  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<PlayerHudSnapshot>(INITIAL_HUD);
  const [quests, setQuests] = useState<QuestObjective[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamage[]>([]);
  const [endSummary, setEndSummary] = useState<EndRunSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [quality, setQuality] = useState<GraphicsQuality>('auto');
  const [hasSaved, setHasSaved] = useState(() => ResourceManager.loadFromLocalStorage() !== null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const autostart =
      new URLSearchParams(window.location.search).get('autostart') === '1';

    const game = new Game(container, {
      onReady: () => {
        setReady(true);
        if (autostart) {
          game.startGame();
        }
      },
      onPhaseChange: (p) => setPhase(p),
      onHudUpdate: (snap) => setHud(snap),
      onQuestsUpdate: (q) => setQuests(q),
      onChatMessage: (m) => setMessages((prev) => [...prev.slice(-30), m]),
      onFloatingDamage: (d) => {
        setFloatingDamages((prev) => [...prev.slice(-18), d]);
        setTimeout(() => {
          setFloatingDamages((prev) => prev.filter((item) => item.id !== d.id));
        }, 880);
      },
      onEndRun: (summary) => setEndSummary(summary),
    });

    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      gameRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleSave = useCallback(() => {
    const ok = gameRef.current?.saveGame();
    if (ok) setHasSaved(true);
  }, []);

  const handleLoadSave = useCallback(() => {
    const ok = gameRef.current?.loadSavedGame();
    if (ok) {
      gameRef.current?.startGame();
    }
  }, []);

  const handleSendChat = useCallback((text: string) => {
    const d = new Date();
    const ts = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    setMessages((prev) => [
      ...prev.slice(-30),
      {
        id: `user_${Date.now()}`,
        channel: 'System',
        sender: 'Warrior',
        text,
        timestamp: ts,
      },
    ]);
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0d0f14]">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {!ready && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0f14] text-[#f3d188] font-display text-lg">
          Preparing Realm & Warrior Atlases...
        </div>
      )}

      {ready && phase === 'title' && (
        <TitleScreen
          hasSavedGame={hasSaved}
          onStart={() => gameRef.current?.startGame()}
          onLoadSave={handleLoadSave}
        />
      )}

      {ready && phase === 'playing' && (
        <HUD
          hud={hud}
          quests={quests}
          messages={messages}
          floatingDamages={floatingDamages}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={() => gameRef.current?.togglePause()}
          onSave={handleSave}
          onSwitchEnv={(env) => gameRef.current?.switchEnvironment(env)}
          onAttack={(kind) => gameRef.current?.triggerAttack(kind)}
          onJump={() => gameRef.current?.triggerJump()}
          onInteract={() => gameRef.current?.triggerInteract()}
          onSprintChange={(active) => gameRef.current?.setMobileSprint(active)}
          onJoystickMove={(x, y) => gameRef.current?.setVirtualJoystick(x, y)}
          onDeposit={() => gameRef.current?.depositToStorage()}
          onUpgrade={(kind) => gameRef.current?.upgradeEquipment(kind)}
          onCraftPotion={(id) => gameRef.current?.craftPotion(id)}
          onUseItem={(id) => gameRef.current?.useInventoryItem(id)}
          onClaimQuest={(id) => gameRef.current?.claimQuest(id)}
          onSendChat={handleSendChat}
        />
      )}

      {ready && phase === 'paused' && (
        <PauseModal
          quality={quality}
          hasSavedGame={hasSaved}
          onResume={() => gameRef.current?.setPhase('playing')}
          onSave={handleSave}
          onLoad={handleLoadSave}
          onRestart={() => gameRef.current?.restartRun()}
          onTitle={() => gameRef.current?.setPhase('title')}
          onQualityChange={(q) => {
            setQuality(q);
            gameRef.current?.setQuality(q);
          }}
        />
      )}

      {ready && phase === 'gameover' && endSummary && (
        <EndRunModal
          summary={endSummary}
          onPlayAgain={() => {
            setEndSummary(null);
            gameRef.current?.restartRun();
          }}
          onTitle={() => {
            setEndSummary(null);
            gameRef.current?.restartRun();
            gameRef.current?.setPhase('title');
          }}
        />
      )}
    </main>
  );
}
