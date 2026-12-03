import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowUp, Flame, Hand, ShieldAlert, Sword, Zap } from 'lucide-react';
import { SkillCooldownState } from '../types/game';

interface MobileControlsProps {
  cooldowns: SkillCooldownState;
  nearInteractable: string | null;
  onJoystickMove: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onAttack: (kind: 'normal' | 'heavy' | 'special') => void;
  onJump: () => void;
  onInteract: () => void;
}

export function MobileControls({
  cooldowns,
  nearInteractable,
  onJoystickMove,
  onSprintChange,
  onAttack,
  onJump,
  onInteract,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    const normX = dx / maxR;
    const normY = dy / maxR;
    if (Math.hypot(normX, normY) < 0.12) {
      onJoystickMove(0, 0);
    } else {
      onJoystickMove(normX, normY);
    }
  };

  const resetStick = () => {
    activePointerIdRef.current = null;
    setStickActive(false);
    setKnob({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const triggerOnPointer = (e: ReactPointerEvent<HTMLButtonElement>, action: () => void) => {
    e.preventDefault();
    e.stopPropagation();
    action();
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-3 pb-3.5 sm:px-5 sm:pb-5 [@media(max-height:500px)]:px-3 [@media(max-height:500px)]:pb-2">
      {/* Bottom-Left Walking Touch Pad (Multi-Touch Safe) */}
      <div className="pointer-events-auto flex flex-col items-center gap-1 [@media(max-height:500px)]:gap-0.5">
        <div
          ref={padRef}
          role="slider"
          aria-label="Walking Touch Pad"
          aria-valuetext={stickActive ? 'Walking' : 'Idle'}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (activePointerIdRef.current !== null) return;
            activePointerIdRef.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            setStickActive(true);
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (e.pointerId !== activePointerIdRef.current) return;
            e.preventDefault();
            updateStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (e.pointerId !== activePointerIdRef.current) return;
            e.preventDefault();
            resetStick();
          }}
          onPointerCancel={(e) => {
            if (e.pointerId !== activePointerIdRef.current) return;
            resetStick();
          }}
          className={`relative w-32 h-32 sm:w-36 sm:h-36 [@media(max-height:500px)]:w-28 [@media(max-height:500px)]:h-28 rounded-full border-2 flex items-center justify-center touch-none transition-colors ${
            stickActive
              ? 'border-[#fbbf24] bg-[#161a26]/85 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
              : 'border-[#d4a24c]/55 bg-[#12151e]/75'
          }`}
        >
          {/* Subtle inner ring & directional cues */}
          <div className="absolute inset-4 rounded-full border border-[#d4a24c]/25 pointer-events-none" />
          <span className="absolute top-1.5 text-[9px] font-mono-num text-[#d4a24c]/65 pointer-events-none">
            ▲
          </span>
          <span className="absolute bottom-1.5 text-[9px] font-mono-num text-[#d4a24c]/65 pointer-events-none">
            ▼
          </span>
          <span className="absolute left-2 text-[9px] font-mono-num text-[#d4a24c]/65 pointer-events-none">
            ◀
          </span>
          <span className="absolute right-2 text-[9px] font-mono-num text-[#d4a24c]/65 pointer-events-none">
            ▶
          </span>

          {/* Analog Thumb Knob */}
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className={`w-12 h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full border-2 shadow-lg pointer-events-none transition-transform duration-75 ${
              sprinting
                ? 'bg-[#f59e0b] border-[#fff7dc]'
                : 'bg-[#d4a24c] border-[#fff3d1]'
            }`}
          />
        </div>
        <span className="text-[10px] [@media(max-height:500px)]:text-[9px] font-mono-num tracking-wider uppercase text-[#e8d9be]/85 rpg-text-shadow">
          {sprinting ? 'Run Touch' : 'Walk Touch'}
        </span>
      </div>

      {/* Bottom-Right Touch Combat Cluster */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 [@media(max-height:500px)]:gap-1.5 touch-none">
        {nearInteractable && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Interact"
            onPointerDown={(e) => triggerOnPointer(e, onInteract)}
            onClick={(e) => {
              if (e.detail === 0) onInteract();
            }}
            className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 rounded-md bg-[#2fb37c] active:bg-[#38c98d] text-[#0c1410] font-semibold text-xs flex items-center gap-1.5 shadow-lg touch-none"
          >
            <Hand className="w-4 h-4" />
            Use
          </button>
        )}

        {/* Top Utility & Special Row: Sprint, Jump, Special Attack */}
        <div className="flex items-end gap-2 [@media(max-height:500px)]:gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Toggle Sprint"
            aria-pressed={sprinting}
            onPointerDown={(e) =>
              triggerOnPointer(e, () => {
                const next = !sprinting;
                setSprinting(next);
                onSprintChange(next);
              })
            }
            onClick={(e) => {
              if (e.detail === 0) {
                const next = !sprinting;
                setSprinting(next);
                onSprintChange(next);
              }
            }}
            className={`w-12 h-12 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full border flex flex-col items-center justify-center touch-none transition-transform active:scale-95 ${
              sprinting
                ? 'bg-[#e5a93c] text-[#11131a] border-[#fff3d1] font-bold'
                : 'bg-[#151822]/90 text-[#e8c67c] border-[#d4a24c]/50'
            }`}
          >
            <Zap className="w-4 h-4 [@media(max-height:500px)]:w-3.5 [@media(max-height:500px)]:h-3.5" />
            <span className="text-[9px] leading-none mt-0.5 font-semibold">Run</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Jump"
            onPointerDown={(e) => triggerOnPointer(e, onJump)}
            onClick={(e) => {
              if (e.detail === 0) onJump();
            }}
            className="relative w-13 h-13 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-full bg-[#1a2030]/95 border border-[#d4a24c]/60 text-[#f3d188] flex flex-col items-center justify-center shadow-md touch-none active:scale-95"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="text-[9px] leading-none mt-0.5 font-semibold">Jump</span>
            {cooldowns.jump > 0 && (
              <span className="absolute inset-0 rounded-full bg-black/70 flex items-center justify-center text-xs font-mono-num text-white">
                {cooldowns.jump.toFixed(1)}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Special Attack"
            onPointerDown={(e) => triggerOnPointer(e, () => onAttack('special'))}
            onClick={(e) => {
              if (e.detail === 0) onAttack('special');
            }}
            className="relative w-14 h-14 [@media(max-height:500px)]:w-12 [@media(max-height:500px)]:h-12 rounded-full bg-[#1d3b6d] border-2 border-[#60a5fa] text-white flex flex-col items-center justify-center shadow-md touch-none active:scale-95"
          >
            <Flame className="w-5 h-5 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4" />
            <span className="text-[9px] leading-none mt-0.5 font-semibold">Special</span>
            {cooldowns.special > 0 && (
              <span className="absolute inset-0 rounded-full bg-black/75 flex items-center justify-center text-xs font-mono-num">
                {cooldowns.special.toFixed(0)}
              </span>
            )}
          </button>
        </div>

        {/* Bottom Primary Combat Row: Heavy Attack & Normal Attack */}
        <div className="flex items-end gap-2.5 [@media(max-height:500px)]:gap-2">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Heavy Attack"
            onPointerDown={(e) => triggerOnPointer(e, () => onAttack('heavy'))}
            onClick={(e) => {
              if (e.detail === 0) onAttack('heavy');
            }}
            className="relative w-14 h-14 [@media(max-height:500px)]:w-12 [@media(max-height:500px)]:h-12 rounded-full bg-[#7c2d12] border-2 border-[#f59e0b] text-[#fde68a] flex flex-col items-center justify-center shadow-md touch-none active:scale-95"
          >
            <ShieldAlert className="w-5 h-5 [@media(max-height:500px)]:w-4 [@media(max-height:500px)]:h-4" />
            <span className="text-[9px] leading-none mt-0.5 font-semibold">Heavy</span>
            {cooldowns.heavy > 0 && (
              <span className="absolute inset-0 rounded-full bg-black/75 flex items-center justify-center text-xs font-mono-num text-white">
                {cooldowns.heavy.toFixed(1)}
              </span>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Attack"
            onPointerDown={(e) => triggerOnPointer(e, () => onAttack('normal'))}
            onClick={(e) => {
              if (e.detail === 0) onAttack('normal');
            }}
            className="w-16 h-16 [@media(max-height:500px)]:w-14 [@media(max-height:500px)]:h-14 rounded-full bg-[#b92222] border-2 border-[#f3c669] text-white flex flex-col items-center justify-center shadow-xl touch-none active:scale-95"
          >
            <Sword className="w-6 h-6 [@media(max-height:500px)]:w-5 [@media(max-height:500px)]:h-5" />
            <span className="text-[10px] leading-none mt-0.5 font-bold tracking-wide">Attack</span>
          </button>
        </div>
      </div>
    </div>
  );
}
