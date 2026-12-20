import React from 'react';
import { Lock, Sun } from 'lucide-react';
import { CameraMode, FocusPoint, FrameGuideMode } from '../types/camera';

interface GuidesOverlayProps {
  mode: CameraMode;
  accentColor: string;
  showGrid: boolean;
  showCrosshair: boolean;
  frameGuide: FrameGuideMode;
  focusPoint: FocusPoint;
  isPanoramaActive: boolean;
  panoramaProgress: number; // 0..1
  onExposureChange: (ev: number) => void;
  onToggleLock: () => void;
}

export const GuidesOverlay: React.FC<GuidesOverlayProps> = ({
  mode,
  accentColor,
  showGrid,
  showCrosshair,
  frameGuide,
  focusPoint,
  isPanoramaActive,
  panoramaProgress,
  onExposureChange,
  onToggleLock,
}) => {
  const showAspectMask = mode === 'video' && frameGuide !== 'none';

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* Rule of Thirds Grid */}
      {showGrid && (
        <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
          <line x1="33.33%" y1="0" x2="33.33%" y2="100%" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <line x1="66.66%" y1="0" x2="66.66%" y2="100%" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <line x1="0" y1="33.33%" x2="100%" y2="33.33%" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
          <line x1="0" y1="66.66%" x2="100%" y2="66.66%" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
        </svg>
      )}

      {/* Center Crosshair */}
      {showCrosshair && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <div className="relative h-8 w-8">
            <span className="absolute left-1/2 top-0 h-2.5 w-px -translate-x-1/2 bg-white/75" />
            <span className="absolute bottom-0 left-1/2 h-2.5 w-px -translate-x-1/2 bg-white/75" />
            <span className="absolute left-0 top-1/2 h-px w-2.5 -translate-y-1/2 bg-white/75" />
            <span className="absolute right-0 top-1/2 h-px w-2.5 -translate-y-1/2 bg-white/75" />
            <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/80" />
          </div>
        </div>
      )}

      {/* Aspect Frame Safety Guides */}
      {showAspectMask && frameGuide === '2.39:1' && (
        <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
          <div className="h-[13%] w-full bg-black/58 border-b border-white/40 flex items-end justify-end px-3 pb-1">
            <span className="text-[10px] font-mono tabular-nums text-white/65">
              2.39:1 CinémaScope
            </span>
          </div>
          <div className="h-[13%] w-full bg-black/58 border-t border-white/40" />
        </div>
      )}

      {showAspectMask && frameGuide === '16:9' && (
        <div className="absolute inset-x-0 inset-y-[6%] border border-white/45" aria-hidden="true">
          <span className="absolute right-2 top-1.5 text-[10px] font-mono tabular-nums text-white/75">
            16:9 Safe
          </span>
        </div>
      )}

      {showAspectMask && frameGuide === '9:16' && (
        <div className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <div className="h-full w-px bg-white/15" />
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 aspect-[9/16] max-w-full border-x border-white/55 bg-transparent shadow-[0_0_0_9999px_rgba(0,0,0,0.48)]">
            <span className="absolute left-2 top-2 text-[10px] font-mono tabular-nums text-white/80">
              9:16 Vertical
            </span>
          </div>
        </div>
      )}

      {/* Panorama Horizon Guide */}
      {mode === 'panorama' && (
        <div className="pointer-events-none absolute inset-x-4 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2">
          <div className="relative h-14 w-full max-w-lg border-y border-white/35 bg-black/25 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-[#FFD60A]/22 transition-transform duration-150"
              style={{ width: `${Math.max(4, panoramaProgress * 100)}%` }}
            />
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#FFD60A]" />
            <div className="absolute inset-y-0 left-1/2 flex items-center justify-center">
              <span className="px-2 py-0.5 text-[11px] font-mono tabular-nums text-[#FFD60A] bg-black/65 rounded">
                {isPanoramaActive
                  ? `Panorama ${Math.round(panoramaProgress * 100)}%`
                  : 'Maintenez sur la ligne jaune'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Tap-to-Focus AF/AE Reticle & Vertical Exposure Slider */}
      {focusPoint.visible && (
        <div
          className="pointer-events-auto absolute z-20 flex items-center gap-2.5"
          style={{
            left: `${Math.min(Math.max(focusPoint.x * 100, 14), 80)}%`,
            top: `${Math.min(Math.max(focusPoint.y * 100, 18), 78)}%`,
            transform: 'translate(-50%, -50%)',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onToggleLock}
            aria-label={focusPoint.locked ? 'Déverrouiller AE/AF' : 'Verrouiller AE/AF'}
            className="relative h-[74px] w-[74px] flex items-center justify-center transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            style={{
              border: `1.5px solid ${accentColor}`,
            }}
          >
            {/* Precision inward reticle ticks */}
            <span className="absolute left-1/2 top-0 h-2 w-[1.5px] -translate-x-1/2" style={{ backgroundColor: accentColor }} />
            <span className="absolute bottom-0 left-1/2 h-2 w-[1.5px] -translate-x-1/2" style={{ backgroundColor: accentColor }} />
            <span className="absolute left-0 top-1/2 h-[1.5px] w-2 -translate-y-1/2" style={{ backgroundColor: accentColor }} />
            <span className="absolute right-0 top-1/2 h-[1.5px] w-2 -translate-y-1/2" style={{ backgroundColor: accentColor }} />
            {focusPoint.locked && (
              <span
                className="absolute -top-6 left-1/2 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap px-2 py-0.5 text-[10px] font-mono font-semibold text-black rounded"
                style={{ backgroundColor: accentColor }}
              >
                <Lock className="h-2.5 w-2.5" />
                AE/AF
              </span>
            )}
          </button>

          {/* Vertical Exposure Compensation Slider (Sun icon) */}
          <div className="flex flex-col items-center gap-1 bg-black/55 backdrop-blur-sm px-1.5 py-2 rounded">
            <Sun className="h-3.5 w-3.5" style={{ color: accentColor }} />
            <div className="relative h-20 w-5 flex items-center justify-center">
              <input
                type="range"
                min={-2}
                max={2}
                step={0.1}
                value={focusPoint.exposureEv}
                onChange={(e) => onExposureChange(parseFloat(e.target.value))}
                aria-label="Compensation d'exposition EV"
                className="pro-slider w-20 -rotate-90 origin-center"
                style={{ '--slider-accent': accentColor } as React.CSSProperties}
              />
            </div>
            <span className="text-[10px] font-mono tabular-nums text-white/90">
              {focusPoint.exposureEv >= 0 ? `+${focusPoint.exposureEv.toFixed(1)}` : focusPoint.exposureEv.toFixed(1)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
