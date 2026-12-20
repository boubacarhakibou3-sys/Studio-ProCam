import React from 'react';
import { Aperture } from 'lucide-react';
import { PortraitSettings, StudioLightingMode } from '../types/camera';

interface PortraitControlsProps {
  settings: PortraitSettings;
  onChange: (next: PortraitSettings) => void;
  compact?: boolean;
}

const LIGHTING_OPTIONS: { id: StudioLightingMode; label: string }[] = [
  { id: 'naturel', label: 'Naturel' },
  { id: 'studio', label: 'Studio' },
  { id: 'contour', label: 'Contour' },
  { id: 'scene', label: 'Scène' },
];

export const PortraitControls: React.FC<PortraitControlsProps> = ({
  settings,
  onChange,
  compact = false,
}) => {
  return (
    <div
      className={`flex flex-col gap-2.5 ${
        compact ? 'bg-black/70 backdrop-blur-md px-3 py-2.5 rounded-xl border border-white/12' : ''
      }`}
    >
      {/* Studio Lighting Mode selector */}
      <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar">
        {LIGHTING_OPTIONS.map((opt) => {
          const active = settings.lighting === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ ...settings, lighting: opt.id })}
              aria-label={`Éclairage portrait : ${opt.label}`}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-[#FFD60A] text-black font-semibold'
                  : 'bg-white/10 text-white/80 hover:bg-white/15'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Virtual Aperture Slider f/1.4 to f/16 */}
      <label className="flex items-center gap-3 px-1">
        <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#FFD60A] w-16 shrink-0">
          <Aperture className="h-3.5 w-3.5" />
          f/{settings.aperture.toFixed(1)}
        </span>
        <input
          type="range"
          min={1.4}
          max={16}
          step={0.1}
          value={settings.aperture}
          aria-label="Ouverture virtuelle Bokeh"
          onChange={(e) => onChange({ ...settings, aperture: parseFloat(e.target.value) })}
          className="pro-slider flex-1"
          style={{ '--slider-accent': '#FFD60A' } as React.CSSProperties}
        />
        <span className="text-[11px] font-mono text-white/55 w-10 text-right shrink-0">
          f/16
        </span>
      </label>
    </div>
  );
};
