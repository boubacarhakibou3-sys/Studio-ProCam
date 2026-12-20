import React, { useRef, useState } from 'react';
import { LENS_STOPS, clamp, zoomToFocalLengthMm } from '../utils/cameraMath';
import { triggerHaptic } from '../utils/haptics';

interface LensWheelProps {
  zoom: number;
  accentColor: string;
  onChangeZoom: (z: number) => void;
}

export const LensWheel: React.FC<LensWheelProps> = ({ zoom, accentColor, onChangeZoom }) => {
  const [expanded, setExpanded] = useState(false);
  const dragStartRef = useRef<{ x: number; startZoom: number } | null>(null);

  const handleStopClick = (stopZoom: number) => {
    triggerHaptic(8);
    onChangeZoom(stopZoom);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: e.clientX, startZoom: zoom };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const next = clamp(dragStartRef.current.startZoom + dx * -0.015, 0.5, 5);
    onChangeZoom(Number(next.toFixed(2)));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      {/* Discrete optical stop buttons */}
      <div className="flex items-center gap-1 bg-black/65 backdrop-blur-md px-1.5 py-1 rounded-full">
        {LENS_STOPS.map((stop) => {
          const isActive = Math.abs(zoom - stop.zoom) < 0.25;
          return (
            <button
              key={stop.label}
              type="button"
              onClick={() => handleStopClick(stop.zoom)}
              aria-label={`Objectif ${stop.label} (${stop.mm} mm)`}
              className={`min-h-[34px] min-w-[34px] px-2 rounded-full text-xs font-mono font-semibold tabular-nums transition-all duration-150 whitespace-nowrap shrink-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                isActive
                  ? 'bg-white/20 scale-105'
                  : 'text-white/75 hover:text-white hover:bg-white/10'
              }`}
              style={isActive ? { color: accentColor } : undefined}
            >
              {isActive ? `${zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}x` : stop.label.replace('x', '')}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label="Afficher la molette de zoom continu"
          className="ml-0.5 px-2 min-h-[34px] text-[11px] font-mono tabular-nums text-white/65 hover:text-white whitespace-nowrap shrink-0 border-l border-white/15"
        >
          {zoomToFocalLengthMm(zoom)}mm
        </button>
      </div>

      {/* Expandable smooth continuous optical wheel */}
      {expanded && (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          role="slider"
          aria-label="Molette tactile de zoom continu"
          aria-valuemin={0.5}
          aria-valuemax={5}
          aria-valuenow={zoom}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onChangeZoom(clamp(Number((zoom + 0.1).toFixed(1)), 0.5, 5));
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onChangeZoom(clamp(Number((zoom - 0.1).toFixed(1)), 0.5, 5));
          }}
          className="relative w-64 h-10 bg-black/75 backdrop-blur-md rounded-lg border border-white/15 flex items-center justify-center overflow-hidden cursor-ew-resize"
        >
          <div className="flex items-end gap-2" aria-hidden="true">
            {Array.from({ length: 25 }).map((_, i) => {
              const tickZoom = 0.5 + (i / 24) * 4.5;
              const isMajor = Math.abs(tickZoom - Math.round(tickZoom)) < 0.08 || i === 0;
              const activeDist = Math.abs(tickZoom - zoom);
              return (
                <span
                  key={i}
                  className="w-px transition-all duration-100"
                  style={{
                    height: isMajor ? '16px' : '8px',
                    backgroundColor: activeDist < 0.2 ? accentColor : 'rgba(255,255,255,0.35)',
                  }}
                />
              );
            })}
          </div>
          <span
            className="absolute bottom-0.5 text-[10px] font-mono tabular-nums"
            style={{ color: accentColor }}
          >
            Glisser · {zoom.toFixed(2)}×
          </span>
        </div>
      )}
    </div>
  );
};
