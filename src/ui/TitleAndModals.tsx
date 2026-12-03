import { useState } from 'react';
import { Download, FolderOpen, Monitor, Play, RotateCcw, Save } from 'lucide-react';
import { EndRunSummary, GraphicsQuality } from '../types/game';
import { downloadAndroidApk } from './downloadApk';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  hasSavedGame: boolean;
  onStart: () => void;
  onLoadSave: () => void;
}

export function TitleScreen({ hasSavedGame, onStart, onLoadSave }: TitleScreenProps) {
  const [apkProgress, setApkProgress] = useState<number | null>(null);
  const [apkDownloading, setApkDownloading] = useState(false);
  const [apkError, setApkError] = useState<string | null>(null);

  const handleDownloadApk = async () => {
    if (apkDownloading) return;
    setApkError(null);
    setApkDownloading(true);
    await downloadAndroidApk({
      onProgress: (pct) => setApkProgress(pct),
      onError: (msg) => setApkError(msg),
    });
    setApkDownloading(false);
    setApkProgress(null);
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-6 sm:p-10 [@media(max-height:500px)]:p-4 overflow-y-auto bg-gradient-to-r from-[#0b0d13]/92 via-[#0b0d13]/68 to-[#0b0d13]/35">
      <div className="flex-1 flex flex-col lg:flex-row [@media(max-height:500px)]:flex-row items-center justify-between gap-8 [@media(max-height:500px)]:gap-5 max-w-6xl w-full mx-auto">
        {/* Left Negative-Space Lockup & Primary CTA */}
        <div className="max-w-xl space-y-6 [@media(max-height:500px)]:space-y-2.5 text-center lg:text-left [@media(max-height:500px)]:text-left">
          {/* Custom SVG Nepalese Lion Crest Emblem */}
          <div className="inline-flex items-center gap-3 [@media(max-height:500px)]:gap-2">
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 shrink-0"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="lionGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="50%" stopColor="#d4a24c" />
                  <stop offset="100%" stopColor="#8b5e1a" />
                </linearGradient>
              </defs>
              <polygon
                points="32,3 58,18 58,46 32,61 6,46 6,18"
                fill="#161923"
                stroke="url(#lionGold)"
                strokeWidth="3"
              />
              <path
                d="M32 12 L40 24 L48 22 L42 34 L48 44 L32 40 L16 44 L22 34 L16 22 L24 24 Z"
                fill="#b92222"
                stroke="url(#lionGold)"
                strokeWidth="1.5"
              />
              <circle cx="32" cy="31" r="7" fill="url(#lionGold)" />
              <path d="M29 29 L32 25 L35 29 L32 37 Z" fill="#161923" />
            </svg>
            <span className="font-display text-sm [@media(max-height:500px)]:text-xs tracking-[0.22em] text-[#d4a24c] uppercase">
              2.5D Isometric Action RPG
            </span>
          </div>

          <h1
            className="font-display font-bold text-[#f7eedc] leading-[1.08] tracking-wide rpg-text-shadow"
            style={{ fontSize: 'clamp(1.85rem, 4.5vw, 4.1rem)', textWrap: 'balance' }}
          >
            Nepalese Fantasy
          </h1>

          <p className="text-sm sm:text-base [@media(max-height:500px)]:text-xs [@media(max-height:500px)]:leading-snug text-[#cfc3ae] max-w-md mx-auto lg:mx-0 [@media(max-height:500px)]:mx-0 leading-relaxed">
            Command the Lion-Armored Warrior across the Abandoned Industrial Factory, Barren
            Wasteland, and Desert Battlefield to reclaim the realm.
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start [@media(max-height:500px)]:justify-start gap-3 [@media(max-height:500px)]:gap-2 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="px-7 py-3.5 [@media(max-height:500px)]:px-5 [@media(max-height:500px)]:py-2 [@media(max-height:500px)]:text-sm rounded-md bg-[#b92222] hover:bg-[#cf2c2c] border-2 border-[#e3b149] text-white font-display font-bold tracking-wider text-base flex items-center gap-2.5 shadow-xl transition-transform active:scale-95"
            >
              <Play className="w-5 h-5 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4 fill-current" />
              Enter Battle
            </button>

            {hasSavedGame && (
              <button
                type="button"
                onClick={onLoadSave}
                className="px-5 py-3.5 [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:py-2 [@media(max-height:500px)]:text-xs rounded-md rpg-panel text-[#f3d188] hover:bg-white/10 font-semibold text-sm flex items-center gap-2 transition-colors"
              >
                <FolderOpen className="w-4 h-4" />
                Continue Saved Run
              </button>
            )}

            <button
              type="button"
              disabled={apkDownloading}
              onClick={handleDownloadApk}
              className="px-5 py-3.5 [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:py-2 [@media(max-height:500px)]:text-xs rounded-md rpg-panel text-[#93c5fd] hover:bg-white/10 font-semibold text-sm flex items-center gap-2 transition-colors disabled:opacity-70"
            >
              <Download className="w-4 h-4 text-[#60a5fa]" />
              {apkDownloading
                ? apkProgress !== null
                  ? `Downloading ${apkProgress}%`
                  : 'Downloading...'
                : 'Download APK'}
            </button>

            <PWAInstallButton />
          </div>

          {apkError && (
            <p
              role="alert"
              className="text-xs text-[#fca5a5] rpg-panel-subtle rounded px-3 py-2 max-w-md mx-auto lg:mx-0 [@media(max-height:500px)]:mx-0"
            >
              {apkError}
            </p>
          )}
        </div>

        {/* Right Hero Portrait Card */}
        <div className="hidden sm:flex items-center justify-center shrink-0">
          <div className="rpg-panel rounded-lg p-2.5 [@media(max-height:500px)]:p-1.5 w-64 md:w-72 [@media(max-height:500px)]:w-44">
            <div className="relative rounded overflow-hidden aspect-[4/5] bg-[#161923]">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-03_at_1.11.29_PM_2dd60a06.jpeg"
                alt="Young Nepalese Lion Warrior"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 p-3 [@media(max-height:500px)]:p-2 bg-gradient-to-t from-black/90 via-black/45 to-transparent">
                <div className="font-display text-sm [@media(max-height:500px)]:text-xs text-[#f3d188]">
                  Lion-Crest Vanguard
                </div>
                <div className="text-xs [@media(max-height:500px)]:text-[10px] text-[#cbbba0]">
                  Curved Blade · Dragon Lightning
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Flat Control Hint */}
      <div className="text-center text-xs [@media(max-height:500px)]:text-[10px] text-[#bfb39d] tracking-wide font-mono-num pt-3 [@media(max-height:500px)]:pt-1.5">
        WASD / Click Move · Shift Sprint · Space Jump · J Attack · K Heavy · L Special · I Armory · Esc Pause
      </div>
    </div>
  );
}

interface PauseModalProps {
  quality: GraphicsQuality;
  hasSavedGame: boolean;
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onQualityChange: (q: GraphicsQuality) => void;
}

export function PauseModal({
  quality,
  hasSavedGame,
  onResume,
  onSave,
  onLoad,
  onRestart,
  onTitle,
  onQualityChange,
}: PauseModalProps) {
  const [apkDownloading, setApkDownloading] = useState(false);
  const [apkProgress, setApkProgress] = useState<number | null>(null);
  const [apkError, setApkError] = useState<string | null>(null);

  const handleDownloadApk = async () => {
    if (apkDownloading) return;
    setApkError(null);
    setApkDownloading(true);
    await downloadAndroidApk({
      onProgress: (pct) => setApkProgress(pct),
      onError: (msg) => setApkError(msg),
    });
    setApkDownloading(false);
    setApkProgress(null);
  };

  return (
    <div
      role="dialog"
      aria-label="Game Paused"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 overflow-y-auto"
    >
      <div className="rpg-panel rounded-lg w-full max-w-md max-h-[92vh] overflow-y-auto p-6 [@media(max-height:500px)]:p-4 space-y-5 [@media(max-height:500px)]:space-y-3 rpg-scroll">
        <div className="text-center">
          <h2 className="font-display text-2xl text-[#f3d188]">Battle Paused</h2>
          <p className="text-xs text-[#a59a87] mt-1">Manage your campaign progress or graphics preset.</p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 rounded bg-[#b92222] hover:bg-[#cf2c2c] border border-[#e3b149] text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume Battle
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSave}
              className="py-2 px-3 rounded rpg-panel-subtle hover:bg-white/10 text-[#f3ead8] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5 text-[#d4a24c]" />
              Save Progress
            </button>
            <button
              type="button"
              disabled={!hasSavedGame}
              onClick={onLoad}
              className={`py-2 px-3 rounded rpg-panel-subtle text-xs font-semibold flex items-center justify-center gap-1.5 ${
                hasSavedGame ? 'hover:bg-white/10 text-[#f3ead8]' : 'text-[#665f55] cursor-not-allowed'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#d4a24c]" />
              Load Save
            </button>
          </div>

          <div className="rpg-panel-subtle rounded p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-[#cbbba0]">
              <Monitor className="w-3.5 h-3.5 text-[#d4a24c]" />
              Graphics Quality
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['auto', 'high', 'eco'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onQualityChange(q)}
                  className={`py-1.5 rounded text-xs font-medium capitalize ${
                    quality === q
                      ? 'bg-[#d4a24c] text-[#11131a] font-semibold'
                      : 'bg-white/5 text-[#cfc3ae] hover:bg-white/10'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={apkDownloading}
            onClick={handleDownloadApk}
            className="w-full py-2 px-3 rounded rpg-panel-subtle hover:bg-white/10 text-[#93c5fd] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-70"
          >
            <Download className="w-3.5 h-3.5 text-[#60a5fa]" />
            {apkDownloading
              ? apkProgress !== null
                ? `Downloading APK ${apkProgress}%`
                : 'Downloading APK...'
              : 'Download Android APK'}
          </button>

          {apkError && (
            <p role="alert" className="text-[11px] text-[#fca5a5] text-center leading-snug">
              {apkError}
            </p>
          )}

          <PWAInstallButton compact />

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onRestart}
              className="py-2 px-3 rounded rpg-panel-subtle hover:bg-white/10 text-[#ded6c6] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restart Run
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-2 px-3 rounded rpg-panel-subtle hover:bg-white/10 text-[#ded6c6] text-xs font-semibold"
            >
              Main Title
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EndRunModalProps {
  summary: EndRunSummary;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export function EndRunModal({ summary, onPlayAgain, onTitle }: EndRunModalProps) {
  const isVictory = summary.outcome === 'victory';
  return (
    <div
      role="dialog"
      aria-label={isVictory ? 'Victory' : 'Defeat'}
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 overflow-y-auto"
    >
      <div className="rpg-panel rounded-lg w-full max-w-md max-h-[92vh] overflow-y-auto p-6 [@media(max-height:500px)]:p-4 space-y-5 [@media(max-height:500px)]:space-y-3 text-center rpg-scroll">
        <div>
          <h2
            className={`font-display text-3xl font-bold ${
              isVictory ? 'text-[#fbbf24]' : 'text-[#f87171]'
            }`}
          >
            {isVictory ? 'Warlord Vanquished' : 'Fallen in Battle'}
          </h2>
          <p className="text-xs text-[#b7aa95] mt-1">{summary.environmentLabel}</p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-left font-mono-num">
          <div className="rpg-panel-subtle rounded p-3">
            <div className="text-[11px] text-[#9e9484]">Level</div>
            <div className="text-lg font-bold text-[#f3ead8]">{summary.level}</div>
          </div>
          <div className="rpg-panel-subtle rounded p-3">
            <div className="text-[11px] text-[#9e9484]">Enemies Slain</div>
            <div className="text-lg font-bold text-[#f3ead8]">{summary.kills}</div>
          </div>
          <div className="rpg-panel-subtle rounded p-3">
            <div className="text-[11px] text-[#9e9484]">Quests Done</div>
            <div className="text-lg font-bold text-[#fbbf24]">{summary.questsCompleted}</div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 py-2.5 px-4 rounded bg-[#b92222] hover:bg-[#cf2c2c] border border-[#e3b149] text-white font-semibold text-sm flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="py-2.5 px-4 rounded rpg-panel-subtle hover:bg-white/10 text-[#ded6c6] text-sm font-semibold"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
}
