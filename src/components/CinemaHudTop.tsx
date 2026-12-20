import React from 'react';
import { BatteryCharging, Camera, HardDrive, Settings } from 'lucide-react';
import { SourceKind, VideoProSettings } from '../types/camera';
import { estimateRemainingRecordingMinutes, formatTimecode, shutterAngleToSpeed } from '../utils/cameraMath';

export type ActiveDialTab = 'fps' | 'shutter' | 'iso' | 'wb' | 'focus' | 'audio' | null;

interface CinemaHudTopProps {
  videoSettings: VideoProSettings;
  activeDial: ActiveDialTab;
  timecodeSec: number;
  isRecording: boolean;
  sourceKind: SourceKind;
  freeStorageGb: number;
  onSelectDial: (tab: ActiveDialTab) => void;
  onToggleSource: () => void;
  onOpenSettings: () => void;
}

export const CinemaHudTop: React.FC<CinemaHudTopProps> = ({
  videoSettings,
  activeDial,
  timecodeSec,
  isRecording,
  sourceKind,
  freeStorageGb,
  onSelectDial,
  onToggleSource,
  onOpenSettings,
}) => {
  const remainingMin = estimateRemainingRecordingMinutes(
    freeStorageGb,
    videoSettings.resolution,
    videoSettings.codec,
    videoSettings.fps,
    videoSettings.colorSpace
  );

  const shutterDisplay =
    videoSettings.shutterMode === 'angle'
      ? `${videoSettings.shutterAngle}°`
      : `1/${shutterAngleToSpeed(videoSettings.shutterAngle, videoSettings.fps)}`;

  const cellClass = (tab: ActiveDialTab) =>
    `min-h-[44px] px-2.5 sm:px-3.5 flex flex-col items-start justify-center transition-colors border-r border-white/10 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF6B00] ${
      activeDial === tab ? 'bg-[#FF6B00]/18 text-white' : 'hover:bg-white/5 text-white/90'
    }`;

  return (
    <header className="relative z-30 w-full bg-[#121212] border-b border-white/12">
      <div className="flex items-stretch justify-between overflow-x-auto no-scrollbar">
        {/* Telemetry parameter cells (tappable to open manual dial) */}
        <div className="flex items-stretch shrink-0">
          <button
            type="button"
            onClick={() => onSelectDial(activeDial === 'fps' ? null : 'fps')}
            aria-label={`Fréquence d'images : ${videoSettings.fps} FPS`}
            className={cellClass('fps')}
          >
            <span className="text-[10px] text-white/55 leading-none mb-1">FPS</span>
            <span className="text-sm font-mono font-semibold tabular-nums text-[#FF6B00] leading-none">
              {videoSettings.fps}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDial(activeDial === 'shutter' ? null : 'shutter')}
            aria-label={`Obturateur : ${shutterDisplay}`}
            className={cellClass('shutter')}
          >
            <span className="text-[10px] text-white/55 leading-none mb-1">
              {videoSettings.shutterMode === 'angle' ? 'Angle' : 'Vitesse'}
            </span>
            <span className="text-sm font-mono font-semibold tabular-nums leading-none">
              {shutterDisplay}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDial(activeDial === 'iso' ? null : 'iso')}
            aria-label={`Sensibilité ISO : ${videoSettings.iso}`}
            className={cellClass('iso')}
          >
            <span className="text-[10px] text-white/55 leading-none mb-1">ISO</span>
            <span className="text-sm font-mono font-semibold tabular-nums leading-none">
              {videoSettings.iso}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDial(activeDial === 'wb' ? null : 'wb')}
            aria-label={`Balance des blancs : ${videoSettings.whiteBalanceKelvin} K`}
            className={cellClass('wb')}
          >
            <span className="text-[10px] text-white/55 leading-none mb-1">WB · Teinte</span>
            <span className="text-sm font-mono font-semibold tabular-nums leading-none">
              {videoSettings.whiteBalanceKelvin}K
              <span className="text-[11px] text-white/60 ml-1">
                {videoSettings.tint >= 0 ? `+${videoSettings.tint}` : videoSettings.tint}
              </span>
            </span>
          </button>
        </div>

        {/* Timecode center anchor */}
        <div
          className={`hidden md:flex flex-col items-center justify-center px-5 border-x border-white/10 shrink-0 ${
            isRecording ? 'bg-[#FF3B30]/12' : ''
          }`}
        >
          <span className="text-[10px] text-white/55 leading-none mb-1">
            {isRecording ? 'REC · Timecode' : 'Timecode'}
          </span>
          <span
            className={`text-base font-mono font-semibold tabular-nums tracking-wider leading-none ${
              isRecording ? 'text-[#FF3B30]' : 'text-white'
            }`}
          >
            {formatTimecode(timecodeSec, videoSettings.fps)}
          </span>
        </div>

        {/* Right codec/storage/battery & utility actions */}
        <div className="flex items-stretch shrink-0">
          <div className="hidden xl:flex items-center gap-4 px-4 border-r border-white/10 text-xs font-mono tabular-nums text-white/75">
            <span>
              {videoSettings.resolution} · {videoSettings.codec} · {videoSettings.colorSpace}
            </span>
            <span className="flex items-center gap-1.5 text-white/80">
              <HardDrive className="h-3.5 w-3.5 text-[#FF6B00]" />
              {remainingMin} min
            </span>
            <span className="flex items-center gap-1 text-white/80">
              <BatteryCharging className="h-3.5 w-3.5 text-[#30d158]" />
              94%
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSource}
            aria-label={sourceKind === 'webcam' ? 'Revenir à la scène studio' : 'Activer la caméra réelle'}
            className="min-h-[44px] px-3 flex items-center gap-1.5 border-r border-white/10 text-xs font-medium text-white/85 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className={`h-3.5 w-3.5 ${sourceKind === 'webcam' ? 'text-[#30d158]' : 'text-[#FF6B00]'}`} />
            <span className="hidden sm:inline">{sourceKind === 'webcam' ? 'Live' : 'Studio'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Formats vidéo, codecs et architecture native"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact mobile timecode bar */}
      <div className="flex md:hidden items-center justify-between px-3 py-1 bg-black/75 border-t border-white/10 text-[11px] font-mono tabular-nums">
        <span className={isRecording ? 'text-[#FF3B30] font-semibold' : 'text-white/90'}>
          {isRecording ? 'REC ' : ''}{formatTimecode(timecodeSec, videoSettings.fps)}
        </span>
        <span className="text-white/60">
          {videoSettings.resolution} · {videoSettings.codec} · {remainingMin} min
        </span>
      </div>
    </header>
  );
};
