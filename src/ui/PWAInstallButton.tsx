import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowGuide(true);
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'w-full py-2 px-3 rounded rpg-panel-subtle hover:bg-white/10 text-[#f3d188] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors'
            : 'px-5 py-3.5 rounded-md rpg-panel text-[#f3d188] hover:bg-white/10 font-semibold text-sm flex items-center gap-2 transition-colors'
        }
      >
        {isInstallable ? (
          <>
            <Download className="w-4 h-4 text-[#fbbf24]" />
            Install Mobile App
          </>
        ) : (
          <>
            <Smartphone className="w-4 h-4 text-[#fbbf24]" />
            Android / Mobile App
          </>
        )}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-label="Install Mobile App"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
        >
          <div className="rpg-panel rounded-lg w-full max-w-md p-5 space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-[#d4a24c]/30 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#fbbf24]" />
                <h3 className="font-display text-lg text-[#f3d188]">Install on Mobile & Android</h3>
              </div>
              <button
                type="button"
                aria-label="Close Install Guide"
                onClick={() => setShowGuide(false)}
                className="p-1 rounded text-[#cfc3ae] hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-xs text-[#dfd4be] leading-relaxed">
                <p className="font-semibold text-[#fbbf24]">iPhone / iPad (Safari)</p>
                <p>1. Open this game URL directly in Safari (outside embedded frames).</p>
                <p>2. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</p>
                <p>3. Choose <strong>Add to Home Screen</strong> to launch fullscreen offline.</p>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-[#dfd4be] leading-relaxed">
                <div className="rpg-panel-subtle rounded p-3 space-y-1">
                  <p className="font-semibold text-[#fbbf24]">Instant Android Install (WebAPK — No PC Needed)</p>
                  <p>1. Open the app URL directly in <strong>Chrome for Android</strong>.</p>
                  <p>2. Tap <strong>Install Mobile App</strong> (or Chrome menu <strong>⋮ → Install app</strong>).</p>
                  <p>3. Launches fullscreen from your Android app drawer with offline caching.</p>
                </div>

                <div className="rpg-panel-subtle rounded p-3 space-y-1">
                  <p className="font-semibold text-[#60a5fa]">Build Standalone .APK (Capacitor Project Included)</p>
                  <p>This project includes a configured Capacitor Android project (<code className="text-[#fde68a]">android/</code>).</p>
                  <p className="font-mono-num text-[11px] bg-black/40 rounded px-2 py-1.5 text-[#f3ead8] select-text">
                    npm run android:apk
                  </p>
                  <p className="text-[11px] text-[#a79c88]">
                    Run in Android Studio or a machine with JDK 21 &amp; Android SDK (or the included GitHub Actions workflow) to output <code className="text-[#fde68a]">app-debug.apk</code>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded bg-[#b92222] hover:bg-[#cf2c2c] border border-[#e3b149] text-white text-xs font-semibold"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
