import { useEffect, useRef } from 'react';
import { PlayerHudSnapshot } from '../types/game';

interface MinimapProps {
  hud: PlayerHudSnapshot;
  size?: number;
}

export function Minimap({ hud, size = 122 }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const half = hud.mapHalfSize || 32;
    const toPx = (wx: number, wz: number) => ({
      x: ((wx + half) / (half * 2)) * w,
      y: ((wz + half) / (half * 2)) * h,
    });

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#141720';
    ctx.fillRect(0, 0, w, h);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(212, 162, 76, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const p = (w / 4) * i;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }

    // Obstacles / buildings
    ctx.fillStyle = 'rgba(138, 118, 96, 0.55)';
    for (const obs of hud.obstacles) {
      const tl = toPx(obs.x - obs.w * 0.5, obs.z - obs.d * 0.5);
      const rw = Math.max(2, (obs.w / (half * 2)) * w);
      const rh = Math.max(2, (obs.d / (half * 2)) * h);
      ctx.fillRect(tl.x, tl.y, rw, rh);
    }

    // Markers
    for (const m of hud.markers) {
      const p = toPx(m.x, m.z);
      if (m.kind === 'player') continue;
      ctx.beginPath();
      if (m.kind === 'enemy') {
        ctx.fillStyle = '#ef4444';
        ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
      } else if (m.kind === 'boss') {
        ctx.fillStyle = '#f97316';
        ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2);
      } else if (m.kind === 'chest') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
        continue;
      } else if (m.kind === 'storage') {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
        continue;
      } else if (m.kind === 'portal') {
        ctx.fillStyle = '#38bdf8';
        ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
      } else if (m.kind === 'resource') {
        ctx.fillStyle = '#a3e635';
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      } else {
        ctx.fillStyle = '#a16207';
        ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // Player arrow
    const pp = toPx(hud.playerX, hud.playerZ);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    ctx.rotate(-hud.playerFacingAngle + Math.PI);
    ctx.fillStyle = '#fff5d6';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.8, 4);
    ctx.lineTo(-3.8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud]);

  return (
    <div className="rpg-panel rounded-md p-1.5 flex flex-col items-center gap-1 pointer-events-auto">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        aria-label="Tactical Minimap"
        className="rounded border border-[#d4a24c]/30 block"
      />
      <div className="w-full flex items-center justify-between px-1 text-[10px] text-[#cbbba0] font-mono-num">
        <span className="truncate max-w-[84px]">{hud.environmentLabel}</span>
        <span>
          {Math.round(hud.playerX)},{Math.round(hud.playerZ)}
        </span>
      </div>
    </div>
  );
}
