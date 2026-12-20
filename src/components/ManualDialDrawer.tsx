import React from 'react';
import { X } from 'lucide-react';
import { AudioSource, VideoProSettings } from '../types/camera';
import {
  FPS_VALUES,
  ISO_VALUES,
  SHUTTER_ANGLES,
  SHUTTER_SPEEDS,
  focusDistanceLabel,
  shutterAngleToSpeed,
  shutterSpeedToAngle,
} from '../utils/cameraMath';
import { ActiveDialTab } from './CinemaHudTop';

interface ManualDialDrawerProps {
  activeDial: ActiveDialTab;
  videoSettings: VideoProSettings;
  onUpdate: (patch: Partial<VideoProSettings>) => void;
  onClose: () => void;
}

export const ManualDialDrawer: React.FC<ManualDialDrawerProps> = ({
  activeDial,
  videoSettings,
  onUpdate,
  onClose,
}) => {
  if (!activeDial) return null;

  const titles: Record<Exclude<ActiveDialTab, null>, string> = {
    fps: 'Fréquence d’images',
    shutter: 'Angle & vitesse d’obturation',
    iso: 'Sensibilité ISO',
    wb: 'Balance des blancs & teinte',
    focus: 'Mise au point manuelle',
    audio: 'Source audio & gain micro',
  };

  return (
    <section
      aria-label={titles[activeDial]}
      className="relative z-25 w-full bg-[#121212]/96 backdrop-blur-lg border-b border-white/12 px-4 py-3"
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white/90">{titles[activeDial]}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la molette"
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-white/65 hover:text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {activeDial === 'fps' && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {FPS_VALUES.map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => onUpdate({ fps })}
                className={`min-h-[42px] px-4 rounded-lg text-sm font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  videoSettings.fps === fps
                    ? 'bg-[#FF6B00] text-black'
                    : 'bg-white/10 text-white/85 hover:bg-white/15'
                }`}
              >
                {fps} FPS
              </button>
            ))}
          </div>
        )}

        {activeDial === 'shutter' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-black/50 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => onUpdate({ shutterMode: 'angle' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md ${
                    videoSettings.shutterMode === 'angle' ? 'bg-white/18 text-white' : 'text-white/60'
                  }`}
                >
                  Angle (°)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ shutterMode: 'speed' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md ${
                    videoSettings.shutterMode === 'speed' ? 'bg-white/18 text-white' : 'text-white/60'
                  }`}
                >
                  Vitesse (1/s)
                </button>
              </div>
              <span className="text-xs font-mono tabular-nums text-white/60">
                ≈ 1/{shutterAngleToSpeed(videoSettings.shutterAngle, videoSettings.fps)}s à {videoSettings.fps} FPS
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {videoSettings.shutterMode === 'angle'
                ? SHUTTER_ANGLES.map((angle) => (
                    <button
                      key={angle}
                      type="button"
                      onClick={() =>
                        onUpdate({
                          shutterAngle: angle,
                          shutterSpeed: shutterAngleToSpeed(angle, videoSettings.fps),
                        })
                      }
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                        videoSettings.shutterAngle === angle
                          ? 'bg-[#FF6B00] text-black'
                          : 'bg-white/10 text-white/85 hover:bg-white/15'
                      }`}
                    >
                      {angle}°
                    </button>
                  ))
                : SHUTTER_SPEEDS.map((denom) => {
                    const currentDenom = shutterAngleToSpeed(videoSettings.shutterAngle, videoSettings.fps);
                    const isSelected = Math.abs(currentDenom - denom) <= 2;
                    return (
                      <button
                        key={denom}
                        type="button"
                        onClick={() =>
                          onUpdate({
                            shutterSpeed: denom,
                            shutterAngle: shutterSpeedToAngle(denom, videoSettings.fps),
                          })
                        }
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#FF6B00] text-black'
                            : 'bg-white/10 text-white/85 hover:bg-white/15'
                        }`}
                      >
                        1/{denom}
                      </button>
                    );
                  })}
            </div>
          </div>
        )}

        {activeDial === 'iso' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {ISO_VALUES.map((iso) => (
                <button
                  key={iso}
                  type="button"
                  onClick={() => onUpdate({ iso })}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                    videoSettings.iso === iso
                      ? 'bg-[#FF6B00] text-black'
                      : 'bg-white/10 text-white/85 hover:bg-white/15'
                  }`}
                >
                  {iso}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeDial === 'wb' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-white/75">Température Kelvin</span>
                <span className="font-mono tabular-nums text-[#FF6B00]">
                  {videoSettings.whiteBalanceKelvin}K
                </span>
              </div>
              <input
                type="range"
                min={2500}
                max={10000}
                step={100}
                value={videoSettings.whiteBalanceKelvin}
                onChange={(e) => onUpdate({ whiteBalanceKelvin: Number(e.target.value) })}
                className="pro-slider w-full"
                style={{ '--slider-accent': '#FF6B00' } as React.CSSProperties}
              />
              <div className="flex justify-between text-[10px] font-mono text-white/50">
                <span>2500K Tungstène</span>
                <span>5600K Jour</span>
                <span>10000K Ombre</span>
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-white/75">Teinte (Vert ↔ Magenta)</span>
                <span className="font-mono tabular-nums text-[#FF6B00]">
                  {videoSettings.tint >= 0 ? `+${videoSettings.tint}` : videoSettings.tint}
                </span>
              </div>
              <input
                type="range"
                min={-50}
                max={50}
                step={1}
                value={videoSettings.tint}
                onChange={(e) => onUpdate({ tint: Number(e.target.value) })}
                className="pro-slider w-full"
                style={{ '--slider-accent': '#FF6B00' } as React.CSSProperties}
              />
              <div className="flex justify-between text-[10px] font-mono text-white/50">
                <span>-50 Vert</span>
                <span>0 Neutre</span>
                <span>+50 Magenta</span>
              </div>
            </label>
          </div>
        )}

        {activeDial === 'focus' && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center bg-black/50 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => onUpdate({ focusMode: 'af' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md ${
                    videoSettings.focusMode === 'af' ? 'bg-white/18 text-white' : 'text-white/60'
                  }`}
                >
                  Auto (AF)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate({ focusMode: 'mf' })}
                  className={`px-3 py-1 text-xs font-medium rounded-md ${
                    videoSettings.focusMode === 'mf' ? 'bg-[#FF6B00] text-black' : 'text-white/60'
                  }`}
                >
                  Manuel (MF)
                </button>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#FF6B00]">
                {focusDistanceLabel(videoSettings.manualFocus)}
              </span>
            </div>

            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={videoSettings.manualFocus}
              aria-label="Distance de mise au point manuelle"
              onChange={(e) =>
                onUpdate({ focusMode: 'mf', manualFocus: parseFloat(e.target.value) })
              }
              className="pro-slider w-full"
              style={{ '--slider-accent': '#FF6B00' } as React.CSSProperties}
            />
          </div>
        )}

        {activeDial === 'audio' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="flex items-center gap-2">
              {([
                { id: 'interne', label: 'Micro interne' },
                { id: 'micro-cravate', label: 'Cravate' },
                { id: 'xlr-usb', label: 'XLR / USB-C' },
              ] as { id: AudioSource; label: string }[]).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => onUpdate({ audioSource: src.id })}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    videoSettings.audioSource === src.id
                      ? 'bg-[#FF6B00] text-black'
                      : 'bg-white/10 text-white/80 hover:bg-white/15'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-xs">
                <span className="text-white/75">Gain microphone</span>
                <span className="font-mono tabular-nums text-[#FF6B00]">
                  {videoSettings.audioGainDb >= 0
                    ? `+${videoSettings.audioGainDb} dB`
                    : `${videoSettings.audioGainDb} dB`}
                </span>
              </div>
              <input
                type="range"
                min={-18}
                max={18}
                step={1}
                value={videoSettings.audioGainDb}
                onChange={(e) => onUpdate({ audioGainDb: Number(e.target.value) })}
                className="pro-slider w-full"
                style={{ '--slider-accent': '#FF6B00' } as React.CSSProperties}
              />
            </label>
          </div>
        )}
      </div>
    </section>
  );
};
