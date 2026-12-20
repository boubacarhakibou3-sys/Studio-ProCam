import React, { useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { PhotographicStyleId, PhotographicStyleState } from '../types/camera';
import { PHOTOGRAPHIC_STYLE_PRESETS, clamp } from '../utils/cameraMath';

interface PhotoStyleSheetProps {
  styleState: PhotographicStyleState;
  onChange: (next: PhotographicStyleState) => void;
  onClose?: () => void;
  inline?: boolean;
}

const PRESET_ORDER: PhotographicStyleId[] = [
  'standard',
  'contraste-riche',
  'vif',
  'chaud',
  'froid',
];

export const PhotoStyleSheet: React.FC<PhotoStyleSheetProps> = ({
  styleState,
  onChange,
  onClose,
  inline = false,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const warmth = clamp(Math.round(((clientX - rect.left) / rect.width - 0.5) * 200), -100, 100);
    const tone = clamp(Math.round((0.5 - (clientY - rect.top) / rect.height) * 200), -100, 100);
    onChange({ ...styleState, tone, warmth });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const dotX = 50 + styleState.warmth * 0.46;
  const dotY = 50 - styleState.tone * 0.46;

  return (
    <div
      className={
        inline
          ? 'flex flex-col gap-3'
          : 'w-full bg-[#121212]/96 backdrop-blur-lg border-t border-white/12 px-4 py-3.5'
      }
    >
      <div className="max-w-4xl mx-auto w-full flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold text-white">Styles photographiques</h3>
            <p className="text-[11px] text-white/55">
              {PHOTOGRAPHIC_STYLE_PRESETS[styleState.presetId].description}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChange({ presetId: 'standard', tone: 0, warmth: 0 })}
              aria-label="Réinitialiser le style photographique"
              className="min-h-[34px] px-2.5 flex items-center gap-1 rounded-lg text-xs text-white/75 hover:text-white hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Réinitialiser</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer les styles"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-white/70 hover:text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_ORDER.map((id) => {
            const preset = PHOTOGRAPHIC_STYLE_PRESETS[id];
            const active = styleState.presetId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() =>
                  onChange({ presetId: id, tone: preset.tone, warmth: preset.warmth })
                }
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#FFD60A] text-black font-semibold'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center">
          {/* Interactive 2D Ton / Chaleur Pad */}
          <div
            ref={padRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            aria-label="Grille tactile Ton et Chaleur"
            className="relative h-32 w-full sm:w-[180px] rounded-xl border border-white/15 cursor-crosshair select-none overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 85% 20%, rgba(255,214,10,0.28), transparent 55%), radial-gradient(circle at 15% 80%, rgba(64,156,255,0.24), transparent 55%), #1a1a1d',
            }}
          >
            {/* Grid hairlines */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/15" />
              <span className="absolute top-1.5 left-1/2 -translate-x-1/2 text-[10px] text-white/55">
                Ton +
              </span>
              <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[10px] text-white/55">
                Ton -
              </span>
              <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-white/55">
                Froid
              </span>
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-white/55">
                Chaud
              </span>
            </div>

            <div
              className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FFD60A] border-2 border-black shadow"
              style={{ left: `${dotX}%`, top: `${dotY}%` }}
            />
          </div>

          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-white/80">Ton (Contraste ↔ Luminosité)</span>
                <span className="font-mono tabular-nums text-[#FFD60A]">
                  {styleState.tone >= 0 ? `+${styleState.tone}` : styleState.tone}
                </span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                value={styleState.tone}
                onChange={(e) => onChange({ ...styleState, tone: Number(e.target.value) })}
                className="pro-slider w-full"
                style={{ '--slider-accent': '#FFD60A' } as React.CSSProperties}
              />
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-white/80">Chaleur (Froid ↔ Doré)</span>
                <span className="font-mono tabular-nums text-[#FFD60A]">
                  {styleState.warmth >= 0 ? `+${styleState.warmth}` : styleState.warmth}
                </span>
              </div>
              <input
                type="range"
                min={-100}
                max={100}
                value={styleState.warmth}
                onChange={(e) => onChange({ ...styleState, warmth: Number(e.target.value) })}
                className="pro-slider w-full"
                style={{ '--slider-accent': '#FFD60A' } as React.CSSProperties}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
