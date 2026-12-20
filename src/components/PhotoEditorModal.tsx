import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Eye,
  FlipHorizontal2,
  Palette,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  MediaItem,
  PhotoAdjustments,
  PhotographicStyleState,
  PortraitSettings,
} from '../types/camera';
import {
  DEFAULT_ADJUSTMENTS,
  PHOTOGRAPHIC_STYLE_PRESETS,
  apertureToBokehRadiusPx,
} from '../utils/cameraMath';
import { applyImagePipeline } from '../utils/imagePipeline';
import { PortraitControls } from './PortraitControls';
import { PhotoStyleSheet } from './PhotoStyleSheet';

interface PhotoEditorModalProps {
  item: MediaItem;
  onSave: (updated: MediaItem) => void;
  onCancel: () => void;
}

const ADJUSTMENT_SLIDERS: {
  key: keyof PhotoAdjustments;
  label: string;
  min: number;
  max: number;
}[] = [
  { key: 'exposition', label: 'Exposition', min: -100, max: 100 },
  { key: 'brillance', label: 'Brillance', min: -100, max: 100 },
  { key: 'hautesLumieres', label: 'Hautes lumières', min: -100, max: 100 },
  { key: 'ombres', label: 'Ombres', min: -100, max: 100 },
  { key: 'contraste', label: 'Contraste', min: -100, max: 100 },
  { key: 'luminosite', label: 'Luminosité', min: -100, max: 100 },
  { key: 'pointNoir', label: 'Point noir', min: -100, max: 100 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { key: 'eclat', label: 'Éclat', min: -100, max: 100 },
  { key: 'temperature', label: 'Température', min: -100, max: 100 },
  { key: 'teinte', label: 'Teinte', min: -100, max: 100 },
  { key: 'nettete', label: 'Netteté', min: 0, max: 100 },
  { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
];

type EditorTab = 'adjust' | 'styles' | 'portrait' | 'crop';

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  item,
  onSave,
  onCancel,
}) => {
  const [tab, setTab] = useState<EditorTab>('adjust');
  const [adjustments, setAdjustments] = useState<PhotoAdjustments>({ ...item.adjustments });
  const [styleState, setStyleState] = useState<PhotographicStyleState>({ ...item.style });
  const [portrait, setPortrait] = useState<PortraitSettings>(
    item.portrait ? { ...item.portrait } : { aperture: 2.8, lighting: 'naturel' }
  );
  const [showOriginal, setShowOriginal] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const renderToCanvas = (
    target: HTMLCanvasElement,
    maxWidth: number,
    useOriginal = false
  ) => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth) return;
    const ctx = target.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;

    // Determine crop aspect rectangle
    let cropW = srcW;
    let cropH = srcH;
    const aspectMap: Record<PhotoAdjustments['cropAspect'], number | null> = {
      original: null,
      '16:9': 16 / 9,
      '4:3': 4 / 3,
      '1:1': 1,
      '2.39:1': 2.39,
    };
    const desiredAspect = useOriginal ? null : aspectMap[adjustments.cropAspect];
    if (desiredAspect) {
      if (srcW / srcH > desiredAspect) {
        cropW = srcH * desiredAspect;
      } else {
        cropH = srcW / desiredAspect;
      }
    }

    const qRot = useOriginal ? 0 : adjustments.rotationQuarter % 360;
    const swapDims = qRot === 90 || qRot === 270;
    const outAspect = swapDims ? cropH / cropW : cropW / cropH;
    const outW = Math.min(maxWidth, Math.round(swapDims ? cropH : cropW));
    const outH = Math.max(120, Math.round(outW / outAspect));

    target.width = outW;
    target.height = outH;

    ctx.save();
    ctx.clearRect(0, 0, outW, outH);
    ctx.translate(outW / 2, outH / 2);
    if (!useOriginal) {
      ctx.rotate(((qRot + adjustments.rotation) * Math.PI) / 180);
      if (adjustments.flipH) ctx.scale(-1, 1);
      // Slight scale up when tilted so corners remain filled
      const tiltBoost = 1 + Math.abs(adjustments.rotation) * 0.015;
      ctx.scale(tiltBoost, tiltBoost);
    }

    const drawW = swapDims ? outH : outW;
    const drawH = swapDims ? outW : outH;
    const sx = (srcW - cropW) / 2;
    const sy = (srcH - cropH) / 2;
    ctx.drawImage(img, sx, sy, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    if (useOriginal) return;

    // Post-edit Portrait Bokeh blur if this is a portrait or user explicitly changes aperture in portrait tab
    const bokehPx =
      item.portrait ? apertureToBokehRadiusPx(portrait.aperture) * (outW / 720) : 0;
    if (bokehPx > 0.6) {
      const blurCanvas = document.createElement('canvas');
      blurCanvas.width = outW;
      blurCanvas.height = outH;
      const bCtx = blurCanvas.getContext('2d');
      if (bCtx) {
        bCtx.filter = `blur(${bokehPx.toFixed(1)}px)`;
        bCtx.drawImage(target, 0, 0);
        bCtx.filter = 'none';
        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = outW;
        maskCanvas.height = outH;
        const mCtx = maskCanvas.getContext('2d');
        if (mCtx) {
          mCtx.drawImage(blurCanvas, 0, 0);
          mCtx.globalCompositeOperation = 'destination-out';
          mCtx.save();
          mCtx.translate(outW * 0.5, outH * 0.48);
          mCtx.scale(0.85, 1.55);
          const grad = mCtx.createRadialGradient(
            0,
            0,
            Math.min(outW, outH) * 0.25,
            0,
            0,
            Math.min(outW, outH) * 0.56
          );
          grad.addColorStop(0, 'rgba(0,0,0,1)');
          grad.addColorStop(0.55, 'rgba(0,0,0,0.88)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          mCtx.fillStyle = grad;
          mCtx.beginPath();
          mCtx.arc(0, 0, Math.min(outW, outH) * 0.62, 0, Math.PI * 2);
          mCtx.fill();
          mCtx.restore();
          ctx.drawImage(maskCanvas, 0, 0);
        }
      }
    }

    // Apply pixel adjustments + Photographic style + Studio lighting
    const imgData = ctx.getImageData(0, 0, outW, outH);
    applyImagePipeline(imgData.data, {
      width: outW,
      height: outH,
      style: styleState,
      adjustments,
      portraitLighting: item.portrait ? portrait.lighting : undefined,
    });
    ctx.putImageData(imgData, 0, 0);

    // Subtle sharpening pass via CSS contrast micro-boost emulation if nettete > 0
    if (adjustments.nettete > 0) {
      ctx.save();
      ctx.globalAlpha = (adjustments.nettete / 100) * 0.14;
      ctx.globalCompositeOperation = 'overlay';
      ctx.filter = 'contrast(140%)';
      ctx.drawImage(target, 0, 0);
      ctx.restore();
    }
  };

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      if (canvasRef.current) renderToCanvas(canvasRef.current, 820, showOriginal);
    };
    img.src = item.originalSrc;
  }, [item.originalSrc]);

  useEffect(() => {
    if (canvasRef.current && imgRef.current?.complete) {
      renderToCanvas(canvasRef.current, 820, showOriginal);
    }
  }, [adjustments, styleState, portrait, showOriginal]);

  const handleSave = () => {
    const outCanvas = document.createElement('canvas');
    renderToCanvas(outCanvas, 1280, false);
    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.94);
    onSave({
      ...item,
      src: dataUrl,
      thumbnailSrc: dataUrl,
      adjustments,
      style: styleState,
      portrait: item.portrait ? portrait : undefined,
      metadata: {
        ...item.metadata,
        styleName: PHOTOGRAPHIC_STYLE_PRESETS[styleState.presetId].name,
        aperture: item.portrait ? `f/${portrait.aperture.toFixed(1)}` : item.metadata.aperture,
        lightingMode: item.portrait ? portrait.lighting : item.metadata.lightingMode,
      },
    });
  };

  const handleResetAll = () => {
    setAdjustments({ ...DEFAULT_ADJUSTMENTS });
    setStyleState({ presetId: 'standard', tone: 0, warmth: 0 });
    if (item.portrait) {
      setPortrait({ aperture: 2.8, lighting: 'naturel' });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 h-14 bg-[#121212] border-b border-white/12 shrink-0">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[40px] px-3 flex items-center gap-1.5 rounded-lg text-sm text-white/80 hover:text-white hover:bg-white/10"
        >
          <X className="h-4 w-4" />
          <span>Annuler</span>
        </button>

        <span className="text-sm font-semibold text-white truncate">
          Éditeur · {item.title}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowOriginal((v) => !v)}
            aria-label="Comparer avant et après"
            className={`min-h-[38px] px-3 flex items-center gap-1.5 rounded-lg text-xs font-medium transition-colors ${
              showOriginal ? 'bg-white text-black' : 'bg-white/10 text-white/85 hover:bg-white/15'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{showOriginal ? 'Original' : 'Comparer'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="min-h-[38px] px-4 flex items-center gap-1.5 rounded-lg bg-[#FFD60A] text-black text-xs font-semibold hover:bg-[#ffe043] transition-colors"
          >
            <Check className="h-4 w-4" />
            <span>Enregistrer</span>
          </button>
        </div>
      </header>

      {/* Main Editor Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1fr_380px]">
        {/* Preview Canvas */}
        <div className="flex items-center justify-center p-4 sm:p-6 bg-black overflow-hidden relative">
          <canvas
            ref={canvasRef}
            data-testid="editor-canvas"
            className="max-h-full max-w-full rounded-lg object-contain"
          />
          {showOriginal && (
            <span className="absolute top-6 left-6 px-2.5 py-1 rounded bg-black/75 text-[11px] font-mono text-white">
              Original
            </span>
          )}
        </div>

        {/* Right Controls Inspector */}
        <aside className="bg-[#121212] border-t lg:border-t-0 lg:border-l border-white/12 flex flex-col min-h-0">
          {/* Sub-tabs */}
          <div className="flex items-center gap-1 p-2 border-b border-white/10 shrink-0 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab('adjust')}
              className={`min-h-[38px] px-3 flex items-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'adjust' ? 'bg-[#FFD60A] text-black font-semibold' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Réglages</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('styles')}
              className={`min-h-[38px] px-3 flex items-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'styles' ? 'bg-[#FFD60A] text-black font-semibold' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Styles</span>
            </button>

            {item.portrait && (
              <button
                type="button"
                onClick={() => setTab('portrait')}
                className={`min-h-[38px] px-3 flex items-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'portrait' ? 'bg-[#FFD60A] text-black font-semibold' : 'text-white/75 hover:bg-white/10'
                }`}
              >
                <span>Portrait</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTab('crop')}
              className={`min-h-[38px] px-3 flex items-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                tab === 'crop' ? 'bg-[#FFD60A] text-black font-semibold' : 'text-white/75 hover:bg-white/10'
              }`}
            >
              <Crop className="h-3.5 w-3.5" />
              <span>Recadrer</span>
            </button>
          </div>

          {/* Scrollable Tab Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-4">
            {tab === 'adjust' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/85">13 réglages fins</span>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="flex items-center gap-1 text-xs text-white/60 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Tout réinitialiser
                  </button>
                </div>
                <div className="flex flex-col gap-3.5">
                  {ADJUSTMENT_SLIDERS.map((s) => {
                    const val = adjustments[s.key] as number;
                    return (
                      <label key={s.key} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-white/85">{s.label}</span>
                          <span className="font-mono tabular-nums text-[#FFD60A]">
                            {val > 0 ? `+${val}` : val}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          value={val}
                          onChange={(e) =>
                            setAdjustments((prev) => ({
                              ...prev,
                              [s.key]: Number(e.target.value),
                            }))
                          }
                          className="pro-slider w-full"
                          style={{ '--slider-accent': '#FFD60A' } as React.CSSProperties}
                        />
                      </label>
                    );
                  })}
                </div>
              </>
            )}

            {tab === 'styles' && (
              <PhotoStyleSheet styleState={styleState} onChange={setStyleState} inline />
            )}

            {tab === 'portrait' && item.portrait && (
              <div className="flex flex-col gap-3">
                <p className="text-xs text-white/65">
                  Ajustez l’ouverture virtuelle et l’éclairage studio après la prise de vue.
                </p>
                <PortraitControls settings={portrait} onChange={setPortrait} />
              </div>
            )}

            {tab === 'crop' && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-white/80">Ratio de recadrage</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['original', '16:9', '4:3', '1:1', '2.39:1'] as PhotoAdjustments['cropAspect'][]).map(
                      (ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setAdjustments((p) => ({ ...p, cropAspect: ratio }))}
                          className={`min-h-[38px] rounded-lg text-xs font-mono transition-colors ${
                            adjustments.cropAspect === ratio
                              ? 'bg-[#FFD60A] text-black font-semibold'
                              : 'bg-white/10 text-white/80 hover:bg-white/15'
                          }`}
                        >
                          {ratio === 'original' ? 'Original' : ratio}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/80">Redressement fin</span>
                    <span className="font-mono tabular-nums text-[#FFD60A]">
                      {adjustments.rotation > 0 ? `+${adjustments.rotation}°` : `${adjustments.rotation}°`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    value={adjustments.rotation}
                    onChange={(e) =>
                      setAdjustments((p) => ({ ...p, rotation: Number(e.target.value) }))
                    }
                    className="pro-slider w-full"
                    style={{ '--slider-accent': '#FFD60A' } as React.CSSProperties}
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setAdjustments((p) => ({
                        ...p,
                        rotationQuarter: (p.rotationQuarter + 90) % 360,
                      }))
                    }
                    className="min-h-[42px] flex items-center justify-center gap-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
                  >
                    <RotateCw className="h-4 w-4" />
                    <span>Pivoter 90°</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdjustments((p) => ({ ...p, flipH: !p.flipH }))}
                    className={`min-h-[42px] flex items-center justify-center gap-2 rounded-lg text-xs font-medium transition-colors ${
                      adjustments.flipH
                        ? 'bg-[#FFD60A] text-black font-semibold'
                        : 'bg-white/10 hover:bg-white/15 text-white'
                    }`}
                  >
                    <FlipHorizontal2 className="h-4 w-4" />
                    <span>Miroir H</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
