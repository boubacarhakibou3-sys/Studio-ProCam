import React, { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { ColorSpaceProfile, Lut3D } from '../types/camera';
import { parseCubeLut } from '../utils/lutParser';

interface LutManagerSheetProps {
  luts: Lut3D[];
  activeLutId: string | null;
  lutIntensity: number;
  colorSpace: ColorSpaceProfile;
  onSelectLut: (id: string | null) => void;
  onChangeIntensity: (value: number) => void;
  onChangeColorSpace: (profile: ColorSpaceProfile) => void;
  onImportLut: (lut: Lut3D) => void;
  onClose: () => void;
}

export const LutManagerSheet: React.FC<LutManagerSheetProps> = ({
  luts,
  activeLutId,
  lutIntensity,
  colorSpace,
  onSelectLut,
  onChangeIntensity,
  onChangeColorSpace,
  onImportLut,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const text = await file.text();
      const parsed = parseCubeLut(text, `custom-${Date.now()}`);
      onImportLut(parsed);
      onSelectLut(parsed.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la lecture du fichier .cube.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Gestionnaire de LUTs 3D et profil colorimétrique"
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#121212] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-5"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">LUTs 3D (.cube) &amp; Colorimétrie</h2>
            <p className="text-xs text-white/60 mt-0.5">
              Prévisualisation en temps réel et application lors de la capture.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le gestionnaire de LUTs"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/70 hover:text-white hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Color space profile */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-white/75">Espace colorimétrique</span>
          <div className="grid grid-cols-3 gap-2">
            {(['Rec.709', 'Rec.2020', 'Log'] as ColorSpaceProfile[]).map((profile) => (
              <button
                key={profile}
                type="button"
                onClick={() => onChangeColorSpace(profile)}
                className={`min-h-[42px] px-3 rounded-lg text-xs font-mono font-semibold transition-colors ${
                  colorSpace === profile
                    ? 'bg-[#FF6B00] text-black'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {profile}
              </button>
            ))}
          </div>
        </div>

        {/* Intensity slider */}
        {activeLutId && (
          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-white/80">Intensité de la LUT</span>
              <span className="font-mono tabular-nums text-[#FF6B00]">{lutIntensity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={lutIntensity}
              onChange={(e) => onChangeIntensity(Number(e.target.value))}
              className="pro-slider w-full"
              style={{ '--slider-accent': '#FF6B00' } as React.CSSProperties}
            />
          </label>
        )}

        {/* LUT list */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectLut(null)}
            className={`text-left p-3.5 rounded-xl border transition-colors ${
              activeLutId === null
                ? 'border-[#FF6B00] bg-[#FF6B00]/12'
                : 'border-white/10 bg-[#1c1c1e] hover:border-white/25'
            }`}
          >
            <div className="text-sm font-semibold text-white">Aucune LUT</div>
            <div className="text-xs text-white/55 mt-1">
              Rendu brut issu du profil {colorSpace}.
            </div>
          </button>

          {luts.map((lut) => {
            const selected = activeLutId === lut.id;
            return (
              <button
                key={lut.id}
                type="button"
                onClick={() => onSelectLut(lut.id)}
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  selected
                    ? 'border-[#FF6B00] bg-[#FF6B00]/12'
                    : 'border-white/10 bg-[#1c1c1e] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white truncate">{lut.name}</span>
                  <span className="text-[10px] font-mono tabular-nums text-white/50 shrink-0">
                    {lut.size}³
                  </span>
                </div>
                <div className="text-xs text-white/55 mt-1 line-clamp-2">{lut.description}</div>
              </button>
            );
          })}
        </div>

        {/* Import .cube */}
        <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
          <input
            ref={fileInputRef}
            type="file"
            accept=".cube,text/plain"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors"
          >
            <Upload className="h-4 w-4 text-[#FF6B00]" />
            <span>Importer une LUT 3D (.cube)</span>
          </button>
          {errorMsg && (
            <p className="text-xs text-[#FF3B30]">{errorMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
};
