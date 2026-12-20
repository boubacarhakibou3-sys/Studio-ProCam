import React from 'react';
import {
  Camera,
  ChevronDown,
  Grid3x3,
  Palette,
  Settings,
  Timer,
  Zap,
  ZapOff,
} from 'lucide-react';
import { AspectRatioMode, FlashMode, SourceKind } from '../types/camera';

interface PhotoTopBarProps {
  flashMode: FlashMode;
  timerSec: 0 | 3 | 10;
  aspectRatio: AspectRatioMode;
  showGrid: boolean;
  styleActive: boolean;
  sourceKind: SourceKind;
  onCycleFlash: () => void;
  onCycleTimer: () => void;
  onCycleAspect: () => void;
  onToggleGrid: () => void;
  onToggleStyleSheet: () => void;
  onToggleSource: () => void;
  onOpenSettings: () => void;
}

export const PhotoTopBar: React.FC<PhotoTopBarProps> = ({
  flashMode,
  timerSec,
  aspectRatio,
  showGrid,
  styleActive,
  sourceKind,
  onCycleFlash,
  onCycleTimer,
  onCycleAspect,
  onToggleGrid,
  onToggleStyleSheet,
  onToggleSource,
  onOpenSettings,
}) => {
  return (
    <header className="relative z-30 flex items-center justify-between gap-1.5 sm:gap-4 px-2.5 sm:px-6 h-14 bg-black/95 border-b border-white/10">
      <div className="hidden sm:flex items-center gap-2 shrink-0">
        <span className="text-sm font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          ProCam Studio
        </span>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-2">
        <button
          type="button"
          onClick={onCycleFlash}
          aria-label={`Flash : ${flashMode === 'off' ? 'désactivé' : flashMode === 'auto' ? 'automatique' : 'activé'}`}
          className={`min-h-[40px] min-w-[40px] px-1.5 sm:px-2 flex items-center justify-center gap-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            flashMode === 'off'
              ? 'text-white/65 hover:text-white hover:bg-white/10'
              : 'text-[#FFD60A] bg-[#FFD60A]/15'
          }`}
        >
          {flashMode === 'off' ? <ZapOff className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
          {flashMode === 'auto' && <span className="text-[11px] font-mono">A</span>}
        </button>

        <button
          type="button"
          onClick={onCycleTimer}
          aria-label={`Minuteur : ${timerSec === 0 ? 'désactivé' : `${timerSec} secondes`}`}
          className={`min-h-[40px] min-w-[40px] px-1.5 sm:px-2 flex items-center justify-center gap-1 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            timerSec === 0
              ? 'text-white/65 hover:text-white hover:bg-white/10'
              : 'text-[#FFD60A] bg-[#FFD60A]/15'
          }`}
        >
          <Timer className="h-4 w-4" />
          {timerSec > 0 && <span className="text-[11px] font-mono tabular-nums">{timerSec}s</span>}
        </button>

        <button
          type="button"
          onClick={onCycleAspect}
          aria-label={`Format d'image : ${aspectRatio}`}
          className="min-h-[40px] px-2 flex items-center justify-center gap-0.5 sm:gap-1 rounded-lg text-xs font-mono tabular-nums text-white/85 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          {aspectRatio}
          <ChevronDown className="h-3.5 w-3.5 text-white/50 hidden sm:inline" />
        </button>

        <button
          type="button"
          onClick={onToggleGrid}
          aria-label={showGrid ? 'Masquer la grille des tiers' : 'Afficher la grille des tiers'}
          className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg transition-colors shrink-0 ${
            showGrid ? 'text-[#FFD60A] bg-[#FFD60A]/15' : 'text-white/65 hover:text-white hover:bg-white/10'
          }`}
        >
          <Grid3x3 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleStyleSheet}
          aria-label="Ouvrir les Styles photographiques"
          className={`min-h-[40px] min-w-[40px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            styleActive ? 'text-[#FFD60A] bg-[#FFD60A]/15' : 'text-white/80 hover:text-white hover:bg-white/10'
          }`}
        >
          <Palette className="h-4 w-4" />
          <span className="hidden sm:inline">Styles</span>
        </button>
      </div>

      <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSource}
          aria-label={sourceKind === 'webcam' ? 'Revenir à la scène studio' : 'Activer la caméra réelle'}
          className={`min-h-[40px] min-w-[40px] sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            sourceKind === 'webcam'
              ? 'bg-[#30d158]/20 text-[#30d158]'
              : 'bg-white/10 text-white/85 hover:bg-white/15'
          }`}
        >
          <Camera className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          <span className="hidden md:inline">{sourceKind === 'webcam' ? 'Caméra live' : 'Studio'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Réglages, formats et architecture native"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
