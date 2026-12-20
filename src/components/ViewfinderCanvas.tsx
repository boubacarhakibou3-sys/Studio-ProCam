import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import {
  CameraMode,
  FocusPoint,
  HistogramData,
  Lut3D,
  PhotographicStyleState,
  PortraitSettings,
  SourceKind,
  VideoProSettings,
} from '../types/camera';
import { apertureToBokehRadiusPx } from '../utils/cameraMath';
import { applyImagePipeline } from '../utils/imagePipeline';

export interface ViewfinderCanvasHandle {
  capturePhotoDataUrl: (quality?: number) => string;
  getCanvasElement: () => HTMLCanvasElement | null;
}

interface ViewfinderCanvasProps {
  sourceKind: SourceKind;
  simulationImageUrl: string;
  videoElement: HTMLVideoElement | null;
  mode: CameraMode;
  zoom: number;
  styleState: PhotographicStyleState;
  portraitSettings: PortraitSettings;
  videoSettings: VideoProSettings;
  activeLut: Lut3D | null;
  focusPoint: FocusPoint;
  isRecording: boolean;
  onHistogramUpdate: (hist: HistogramData) => void;
  onTapFocus: (x: number, y: number) => void;
}

export const ViewfinderCanvas = forwardRef<ViewfinderCanvasHandle, ViewfinderCanvasProps>(
  (
    {
      sourceKind,
      simulationImageUrl,
      videoElement,
      mode,
      zoom,
      styleState,
      portraitSettings,
      videoSettings,
      activeLut,
      focusPoint,
      isRecording,
      onHistogramUpdate,
      onTapFocus,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const blurCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const loadedUrlRef = useRef<string>('');
    const zebraPhaseRef = useRef(0);
    const histCallbackRef = useRef(onHistogramUpdate);
    const frameCounterRef = useRef(0);
    const rafRef = useRef<number | null>(null);

    histCallbackRef.current = onHistogramUpdate;

    // Keep latest props in a ref so the rAF loop never tears down
    const propsRef = useRef({
      sourceKind,
      mode,
      zoom,
      styleState,
      portraitSettings,
      videoSettings,
      activeLut,
      focusPoint,
      isRecording,
      videoElement,
    });
    propsRef.current = {
      sourceKind,
      mode,
      zoom,
      styleState,
      portraitSettings,
      videoSettings,
      activeLut,
      focusPoint,
      isRecording,
      videoElement,
    };

    const renderFrame = (targetCanvas: HTMLCanvasElement, internalWidth: number, isCapture = false) => {
      const p = propsRef.current;
      const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const usingLiveVideo =
        p.sourceKind === 'webcam' &&
        p.videoElement &&
        p.videoElement.readyState >= 2 &&
        p.videoElement.videoWidth > 0;

      const srcEl = usingLiveVideo ? p.videoElement! : imageRef.current;
      const srcW = usingLiveVideo ? p.videoElement!.videoWidth : imageRef.current?.naturalWidth || 0;
      const srcH = usingLiveVideo ? p.videoElement!.videoHeight : imageRef.current?.naturalHeight || 0;

      if (!srcEl || srcW === 0 || srcH === 0) {
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
        return;
      }

      const rect = targetCanvas.getBoundingClientRect();
      const targetAspect = isCapture
        ? srcW / srcH
        : rect.width > 0 && rect.height > 0
        ? rect.width / rect.height
        : 16 / 9;

      const cw = Math.max(160, Math.round(internalWidth));
      const ch = Math.max(120, Math.round(cw / targetAspect));

      if (targetCanvas.width !== cw || targetCanvas.height !== ch) {
        targetCanvas.width = cw;
        targetCanvas.height = ch;
      }

      // Compute cover crop + optical zoom + gentle simulated micro-breathing when recording
      const srcAspect = srcW / srcH;
      let drawW = srcW;
      let drawH = srcH;
      if (srcAspect > targetAspect) {
        drawW = srcH * targetAspect;
      } else {
        drawH = srcW / targetAspect;
      }

      const effectiveZoom = Math.max(0.5, p.zoom);
      // 0.5x shows slightly wider edge-to-edge context, >=1x optically crops into center
      const zoomFactor = effectiveZoom < 1 ? 1 : effectiveZoom;
      drawW = drawW / zoomFactor;
      drawH = drawH / zoomFactor;

      const sx = (srcW - drawW) / 2;
      // Anchor portrait/tall subjects toward upper third so heads and eyes never crop off on wide displays
      const isTallCrop = srcAspect < targetAspect * 0.85;
      const sy = isTallCrop ? (srcH - drawH) * 0.2 : (srcH - drawH) / 2;

      ctx.clearRect(0, 0, cw, ch);

      // Draw sharp base frame
      ctx.save();
      if (effectiveZoom < 1) {
        // Subtle ultra-wide framing pull-back effect
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, cw, ch);
        const padX = cw * 0.03;
        const padY = ch * 0.03;
        ctx.drawImage(srcEl, 0, 0, srcW, srcH, padX, padY, cw - padX * 2, ch - padY * 2);
      } else {
        ctx.drawImage(srcEl, sx, sy, drawW, drawH, 0, 0, cw, ch);
      }
      ctx.restore();

      // Portrait mode real-time Bokeh depth blur OR manual focus defocus in Video Pro
      const bokehPx =
        p.mode === 'portrait'
          ? apertureToBokehRadiusPx(p.portraitSettings.aperture) * (cw / 640)
          : p.mode === 'video' && p.videoSettings.focusMode === 'mf'
          ? Math.abs(p.videoSettings.manualFocus - 0.55) * 8 * (cw / 640)
          : 0;

      if (bokehPx > 0.6) {
        if (!blurCanvasRef.current) {
          blurCanvasRef.current = document.createElement('canvas');
        }
        const bCanvas = blurCanvasRef.current;
        if (bCanvas.width !== cw || bCanvas.height !== ch) {
          bCanvas.width = cw;
          bCanvas.height = ch;
        }
        const bCtx = bCanvas.getContext('2d');
        if (bCtx) {
          bCtx.clearRect(0, 0, cw, ch);
          bCtx.filter = `blur(${bokehPx.toFixed(1)}px)`;
          bCtx.drawImage(targetCanvas, 0, 0);
          bCtx.filter = 'none';

          if (p.mode === 'portrait') {
            // Elliptical sharp subject mask keeping head, eyes, and torso crisp while blurring background
            const fx = p.focusPoint.visible ? p.focusPoint.x * cw : cw * 0.5;
            const fy = p.focusPoint.visible ? p.focusPoint.y * ch : ch * 0.48;
            const innerR = Math.min(cw, ch) * 0.25;
            const outerR = Math.min(cw, ch) * 0.56;

            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = cw;
            maskCanvas.height = ch;
            const mCtx = maskCanvas.getContext('2d');
            if (mCtx) {
              mCtx.drawImage(bCanvas, 0, 0);
              mCtx.globalCompositeOperation = 'destination-out';
              mCtx.save();
              mCtx.translate(fx, fy);
              mCtx.scale(0.88, 1.55);
              const grad = mCtx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
              grad.addColorStop(0, 'rgba(0,0,0,1)');
              grad.addColorStop(0.55, 'rgba(0,0,0,0.88)');
              grad.addColorStop(1, 'rgba(0,0,0,0)');
              mCtx.fillStyle = grad;
              mCtx.beginPath();
              mCtx.arc(0, 0, outerR * 1.1, 0, Math.PI * 2);
              mCtx.fill();
              mCtx.restore();
              ctx.drawImage(maskCanvas, 0, 0);
            }
          } else {
            // MF rack-focus defocus blends smoothly
            ctx.drawImage(bCanvas, 0, 0);
          }
        }
      }

      // Run pixel-level real-time image pipeline (Exposure, WB, ColorSpace, Style, LUT 3D, Lighting, Zebras, Peaking)
      const imgData = ctx.getImageData(0, 0, cw, ch);
      const isProVideo = p.mode === 'video';
      const hist = applyImagePipeline(imgData.data, {
        width: cw,
        height: ch,
        exposureEv: p.focusPoint.exposureEv,
        whiteBalanceKelvin: isProVideo ? p.videoSettings.whiteBalanceKelvin : 5600,
        tint: isProVideo ? p.videoSettings.tint : 0,
        iso: isProVideo ? p.videoSettings.iso : 100,
        colorSpace: isProVideo ? p.videoSettings.colorSpace : 'Rec.709',
        style: !isProVideo ? p.styleState : undefined,
        lut: isProVideo ? p.activeLut : null,
        lutIntensity: p.videoSettings.lutIntensity,
        portraitLighting: p.mode === 'portrait' ? p.portraitSettings.lighting : undefined,
        focusPeaking: isCapture ? false : isProVideo && p.videoSettings.focusPeaking,
        focusPeakingColor: p.videoSettings.focusPeakingColor,
        zebraThreshold: isCapture ? 0 : isProVideo ? p.videoSettings.zebraThreshold : 0,
        zebraPhase: zebraPhaseRef.current,
      });

      ctx.putImageData(imgData, 0, 0);
      if (!isCapture) {
        histCallbackRef.current(hist);
      }
    };

    // Imperative Zero Shutter Lag photo capture
    useImperativeHandle(ref, () => ({
      capturePhotoDataUrl: (quality = 0.94) => {
        const off = document.createElement('canvas');
        const p = propsRef.current;
        const captureWidth =
          p.sourceKind === 'webcam' && p.videoElement?.videoWidth
            ? Math.min(1280, p.videoElement.videoWidth)
            : Math.min(1280, imageRef.current?.naturalWidth || 1024);
        renderFrame(off, captureWidth, true);
        return off.toDataURL('image/jpeg', quality);
      },
      getCanvasElement: () => canvasRef.current,
    }));

    // Load studio simulation image when URL changes
    useEffect(() => {
      if (loadedUrlRef.current === simulationImageUrl && imageRef.current?.complete) {
        if (canvasRef.current) renderFrame(canvasRef.current, 600);
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageRef.current = img;
        loadedUrlRef.current = simulationImageUrl;
        if (canvasRef.current) {
          renderFrame(canvasRef.current, 600);
        }
      };
      img.src = simulationImageUrl;
    }, [simulationImageUrl]);

    // Trigger immediate redraw when camera controls change
    useEffect(() => {
      if (canvasRef.current) {
        renderFrame(canvasRef.current, 600);
      }
    }, [
      sourceKind,
      mode,
      zoom,
      styleState,
      portraitSettings,
      videoSettings,
      activeLut,
      focusPoint.exposureEv,
      focusPoint.x,
      focusPoint.y,
    ]);

    // Continuous render loop ONLY when live webcam is active, recording, or zebra stripes are animating
    useEffect(() => {
      const needsLoop =
        sourceKind === 'webcam' ||
        isRecording ||
        (mode === 'video' && videoSettings.zebraThreshold > 0);

      if (!needsLoop) {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        return;
      }

      let lastTs = 0;
      const tick = (ts: number) => {
        // Throttle pixel pipeline to ~15 FPS on software CPU to keep UI 100% responsive
        if (ts - lastTs >= 65) {
          lastTs = ts;
          frameCounterRef.current += 1;
          zebraPhaseRef.current = (zebraPhaseRef.current + 1) % 32;
          if (canvasRef.current) {
            renderFrame(canvasRef.current, sourceKind === 'webcam' ? 480 : 600);
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
      return () => {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }, [sourceKind, isRecording, mode, videoSettings.zebraThreshold]);

    // Handle responsive resize
    useEffect(() => {
      const handleResize = () => {
        if (canvasRef.current) renderFrame(canvasRef.current, 600);
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      onTapFocus(x, y);
    };

    return (
      <canvas
        ref={canvasRef}
        data-testid="viewfinder-canvas"
        onClick={handleCanvasClick}
        aria-label="Viseur caméra interactif — touchez pour faire la mise au point"
        className="h-full w-full cursor-crosshair block"
      />
    );
  }
);

ViewfinderCanvas.displayName = 'ViewfinderCanvas';
