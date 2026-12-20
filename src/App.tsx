import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Crosshair,
  Focus,
  Grid3x3,
  Mic,
  RefreshCw,
  Scan,
  Sparkles,
  Square,
  Volume2,
  Waves,
} from 'lucide-react';
import {
  AspectRatioMode,
  CameraMode,
  FlashMode,
  FocusPoint,
  FrameGuideMode,
  HistogramData,
  Lut3D,
  MediaItem,
  PhotographicStyleState,
  PortraitSettings,
  SimulationSceneId,
  SourceKind,
  VideoProSettings,
  ZebraThreshold,
} from './types/camera';
import {
  DEFAULT_ADJUSTMENTS,
  PHOTOGRAPHIC_STYLE_PRESETS,
  shutterAngleToSpeed,
  zoomToFocalLengthMm,
} from './utils/cameraMath';
import { BUILTIN_LUTS } from './utils/lutParser';
import { playShutterSound, triggerHaptic } from './utils/haptics';
import {
  SIMULATION_SCENES,
  loadSavedMedia,
  saveMediaList,
} from './utils/storage';
import {
  ViewfinderCanvas,
  ViewfinderCanvasHandle,
} from './components/ViewfinderCanvas';
import { GuidesOverlay } from './components/GuidesOverlay';
import { PhotoTopBar } from './components/PhotoTopBar';
import { ActiveDialTab, CinemaHudTop } from './components/CinemaHudTop';
import { ManualDialDrawer } from './components/ManualDialDrawer';
import { LensWheel } from './components/LensWheel';
import { LiveScopes } from './components/LiveScopes';
import { PortraitControls } from './components/PortraitControls';
import { PhotoStyleSheet } from './components/PhotoStyleSheet';
import { LutManagerSheet } from './components/LutManagerSheet';
import { GalleryModal } from './components/GalleryModal';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { SettingsArchSheet } from './components/SettingsArchSheet';

const MODES: { id: CameraMode; label: string }[] = [
  { id: 'video', label: 'Vidéo Pro' },
  { id: 'photo', label: 'Photo' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'panorama', label: 'Panorama' },
  { id: 'rafale', label: 'Rafale' },
];

const INITIAL_VIDEO_SETTINGS: VideoProSettings = {
  fps: 24,
  shutterMode: 'angle',
  shutterAngle: 180,
  shutterSpeed: 48,
  iso: 400,
  whiteBalanceKelvin: 5200,
  tint: 0,
  manualFocus: 0.55,
  focusMode: 'af',
  focusPeaking: false,
  focusPeakingColor: '#30d158',
  zebraThreshold: 0,
  gridRuleOfThirds: true,
  centerCrosshair: false,
  frameGuide: '2.39:1',
  showHistogram: true,
  showVuMeters: true,
  audioGainDb: 0,
  audioSource: 'interne',
  resolution: '4K',
  codec: 'ProRes 422',
  colorSpace: 'Rec.709',
  activeLutId: 'kodak-2383',
  lutIntensity: 75,
};

export default function App() {
  const [mode, setMode] = useState<CameraMode>('photo');
  const [zoom, setZoom] = useState<number>(1);
  const [flashMode, setFlashMode] = useState<FlashMode>('off');
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioMode>('4:3');
  const [showPhotoGrid, setShowPhotoGrid] = useState(true);
  const [showStyleSheet, setShowStyleSheet] = useState(false);

  const [sourceKind, setSourceKind] = useState<SourceKind>('simulation');
  const [activeScene, setActiveScene] = useState<SimulationSceneId>('alpine');
  const [userPickedScene, setUserPickedScene] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  const [styleState, setStyleState] = useState<PhotographicStyleState>({
    presetId: 'standard',
    tone: 0,
    warmth: 0,
  });

  const [portraitSettings, setPortraitSettings] = useState<PortraitSettings>({
    aperture: 2.0,
    lighting: 'naturel',
  });

  const [videoSettings, setVideoSettings] = useState<VideoProSettings>(INITIAL_VIDEO_SETTINGS);
  const [activeDial, setActiveDial] = useState<ActiveDialTab>(null);
  const [luts, setLuts] = useState<Lut3D[]>(BUILTIN_LUTS);
  const [showLutSheet, setShowLutSheet] = useState(false);

  const [focusPoint, setFocusPoint] = useState<FocusPoint>({
    x: 0.5,
    y: 0.45,
    locked: false,
    exposureEv: 0,
    visible: false,
  });

  const [histogram, setHistogram] = useState<HistogramData | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [timecodeSec, setTimecodeSec] = useState(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [burstToast, setBurstToast] = useState<string | null>(null);
  const [noticeToast, setNoticeToast] = useState<string | null>(null);

  const [isPanoramaActive, setIsPanoramaActive] = useState(false);
  const [panoramaProgress, setPanoramaProgress] = useState(0);

  const [mediaItems, setMediaItems] = useState<MediaItem[]>(() => loadSavedMedia());
  const [showGallery, setShowGallery] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const viewfinderRef = useRef<ViewfinderCanvasHandle | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const focusHideTimeoutRef = useRef<number | null>(null);
  const swipeStartRef = useRef<number | null>(null);

  const isVideoMode = mode === 'video';
  const accentColor = isVideoMode ? '#FF6B00' : '#FFD60A';

  const activeLut = useMemo(() => {
    if (!videoSettings.activeLutId) return null;
    return luts.find((l) => l.id === videoSettings.activeLutId) ?? null;
  }, [luts, videoSettings.activeLutId]);

  const showToast = useCallback((message: string, durationMs = 2200) => {
    setNoticeToast(message);
    window.setTimeout(() => {
      setNoticeToast((prev) => (prev === message ? null : prev));
    }, durationMs);
  }, []);

  // Persist gallery changes
  useEffect(() => {
    saveMediaList(mediaItems);
  }, [mediaItems]);

  // Recording / timecode ticker
  useEffect(() => {
    if (!isRecording) return;
    const startMs = Date.now();
    const interval = window.setInterval(() => {
      setTimecodeSec((Date.now() - startMs) / 1000);
    }, 80);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  // Panorama smooth sweep simulation
  useEffect(() => {
    if (!isPanoramaActive) return;
    const start = Date.now();
    const interval = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / 2200);
      setPanoramaProgress(p);
      if (p >= 1) {
        window.clearInterval(interval);
        setIsPanoramaActive(false);
        captureSinglePhoto('panorama');
        window.setTimeout(() => setPanoramaProgress(0), 600);
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [isPanoramaActive]);

  // Clean up webcam stream on unmount
  useEffect(() => {
    return () => {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [mediaStream]);

  // Auto-select matching studio scene when user switches mode (unless they picked one manually)
  const handleSelectMode = (nextMode: CameraMode) => {
    if (nextMode === mode) return;
    triggerHaptic(10);
    if (isRecording) stopVideoRecording();
    setMode(nextMode);
    setShowStyleSheet(false);
    setActiveDial(null);
    setIsPanoramaActive(false);
    setPanoramaProgress(0);
    if (!userPickedScene) {
      if (nextMode === 'video') setActiveScene('street');
      else if (nextMode === 'portrait') setActiveScene('portrait');
      else if (nextMode === 'panorama') setActiveScene('alpine');
      else if (nextMode === 'rafale') setActiveScene('watch');
      else setActiveScene('alpine');
    }
  };

  // Start / stop real device camera stream
  const toggleCameraSource = async () => {
    if (sourceKind === 'webcam') {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        setMediaStream(null);
      }
      setSourceKind('simulation');
      showToast('Mode studio activé');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Caméra matérielle indisponible — mode studio actif');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: true,
      });
      setMediaStream(stream);
      if (videoElRef.current) {
        videoElRef.current.srcObject = stream;
        await videoElRef.current.play();
      }
      setSourceKind('webcam');
      showToast('Caméra et micro réels activés');
    } catch {
      showToast('Accès caméra refusé — prévisualisation studio maintenue');
    }
  };

  const handleFlipCamera = async () => {
    triggerHaptic(8);
    if (sourceKind === 'simulation') {
      const order: SimulationSceneId[] = ['portrait', 'street', 'alpine', 'watch'];
      const next = order[(order.indexOf(activeScene) + 1) % order.length];
      setUserPickedScene(true);
      setActiveScene(next);
      showToast(`Scène : ${SIMULATION_SCENES[next].label}`);
      return;
    }

    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: true,
      });
      setMediaStream(stream);
      if (videoElRef.current) {
        videoElRef.current.srcObject = stream;
        await videoElRef.current.play();
      }
    } catch {
      setSourceKind('simulation');
    }
  };

  // Tap-to-focus handler on viewfinder
  const handleTapFocus = (x: number, y: number) => {
    if (focusPoint.locked) {
      setFocusPoint((p) => ({ ...p, x, y, visible: true }));
      return;
    }
    triggerHaptic(6);
    setFocusPoint((prev) => ({
      ...prev,
      x,
      y,
      visible: true,
    }));
    if (focusHideTimeoutRef.current) window.clearTimeout(focusHideTimeoutRef.current);
    focusHideTimeoutRef.current = window.setTimeout(() => {
      setFocusPoint((prev) => (prev.locked ? prev : { ...prev, visible: false }));
    }, 4200);
  };

  const captureSinglePhoto = useCallback(
    (captureMode: CameraMode = mode, burstCount?: number) => {
      const dataUrl = viewfinderRef.current?.capturePhotoDataUrl(0.93);
      if (!dataUrl) return;

      setShutterFlash(true);
      window.setTimeout(() => setShutterFlash(false), 120);
      playShutterSound(captureMode === 'rafale' ? 'burst' : 'photo');
      triggerHaptic(captureMode === 'rafale' ? [10, 20, 10] : 15);

      const byteEstimate = Math.round((dataUrl.length * 3) / 4);
      const lensMm = zoomToFocalLengthMm(zoom);
      const modeTitle: Record<CameraMode, string> = {
        photo: 'Photo',
        portrait: 'Portrait',
        panorama: 'Panorama',
        rafale: `Rafale (${burstCount ?? 1} vues)`,
        video: 'Capture vidéo',
      };

      const item: MediaItem = {
        id: `cap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind: 'photo',
        title: `${modeTitle[captureMode]} · ${SIMULATION_SCENES[activeScene].label}`,
        src: dataUrl,
        originalSrc: dataUrl,
        thumbnailSrc: dataUrl,
        mimeType: 'image/jpeg',
        burstCount,
        portrait: captureMode === 'portrait' ? { ...portraitSettings } : undefined,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        style: { ...styleState },
        metadata: {
          camera: 'ProCam Studio',
          mode: captureMode,
          lensLabel: `${zoom % 1 === 0 ? zoom.toFixed(0) : zoom.toFixed(1)}x`,
          focalLengthMm: lensMm,
          aperture:
            captureMode === 'portrait' ? `f/${portraitSettings.aperture.toFixed(1)}` : 'f/1.78',
          shutterSpeed: '1/125s',
          iso: Math.round(100 * Math.pow(2, -Math.min(0, focusPoint.exposureEv) * 0.5)),
          whiteBalanceKelvin: 5500,
          tint: 0,
          resolution:
            captureMode === 'panorama'
              ? '8192 × 3420'
              : aspectRatio === '16:9'
              ? '4032 × 2268'
              : aspectRatio === '1:1'
              ? '3024 × 3024'
              : '4032 × 3024',
          styleName: PHOTOGRAPHIC_STYLE_PRESETS[styleState.presetId].name,
          lightingMode: captureMode === 'portrait' ? portraitSettings.lighting : undefined,
          fileSizeBytes: byteEstimate,
          capturedAt: new Date().toISOString(),
        },
      };

      setMediaItems((prev) => [item, ...prev]);
      return item;
    },
    [mode, zoom, activeScene, portraitSettings, styleState, focusPoint.exposureEv, aspectRatio]
  );

  const startVideoRecording = () => {
    playShutterSound('rec-start');
    triggerHaptic(20);
    setTimecodeSec(0);
    setIsRecording(true);
    recordedChunksRef.current = [];

    const canvasEl = viewfinderRef.current?.getCanvasElement();
    if (canvasEl && typeof MediaRecorder !== 'undefined' && sourceKind === 'webcam') {
      try {
        const stream = canvasEl.captureStream(videoSettings.fps >= 60 ? 30 : videoSettings.fps);
        if (mediaStream) {
          mediaStream.getAudioTracks().forEach((track) => stream.addTrack(track));
        }
        const recorder = new MediaRecorder(stream, {
          mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? 'video/webm;codecs=vp9'
            : 'video/webm',
        });
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        recorder.start(250);
        mediaRecorderRef.current = recorder;
      } catch {
        mediaRecorderRef.current = null;
      }
    }
  };

  const stopVideoRecording = () => {
    playShutterSound('rec-stop');
    triggerHaptic([12, 18, 12]);
    const finalDuration = Math.max(1, Math.round(timecodeSec));
    setIsRecording(false);

    const commitVideoItem = (srcUrl: string, mimeType: string, bytes: number) => {
      const thumbUrl = viewfinderRef.current?.capturePhotoDataUrl(0.88) || SIMULATION_SCENES[activeScene].url;
      const item: MediaItem = {
        id: `vid-${Date.now()}`,
        kind: 'video',
        title: `Prise cinéma ${videoSettings.fps} FPS`,
        src: srcUrl,
        originalSrc: srcUrl,
        thumbnailSrc: thumbUrl,
        mimeType,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        style: { presetId: 'standard', tone: 0, warmth: 0 },
        metadata: {
          camera: 'ProCam Studio Cinéma',
          mode: 'video',
          lensLabel: `${zoom % 1 === 0 ? zoom.toFixed(0) : zoom.toFixed(1)}x`,
          focalLengthMm: zoomToFocalLengthMm(zoom),
          aperture: 'f/1.78',
          shutterSpeed: `1/${shutterAngleToSpeed(videoSettings.shutterAngle, videoSettings.fps)}s`,
          shutterAngle: `${videoSettings.shutterAngle}°`,
          iso: videoSettings.iso,
          whiteBalanceKelvin: videoSettings.whiteBalanceKelvin,
          tint: videoSettings.tint,
          fps: videoSettings.fps,
          resolution: videoSettings.resolution === '4K' ? '3840 × 2160' : '1920 × 1080',
          codec: videoSettings.codec,
          colorSpace: videoSettings.colorSpace,
          lutName: activeLut?.name,
          durationSec: finalDuration,
          fileSizeBytes: bytes,
          capturedAt: new Date().toISOString(),
        },
      };
      setMediaItems((prev) => [item, ...prev]);
      showToast(`Vidéo enregistrée (${finalDuration}s · ${videoSettings.codec})`);
    };

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        commitVideoItem(url, 'video/webm', blob.size);
        mediaRecorderRef.current = null;
      };
      recorder.stop();
    } else {
      const thumbUrl = viewfinderRef.current?.capturePhotoDataUrl(0.92) || SIMULATION_SCENES[activeScene].url;
      const estimatedBytes = Math.round(
        finalDuration *
          (videoSettings.codec === 'ProRes 422' ? 28_000_000 : videoSettings.codec === 'HEVC' ? 4_200_000 : 6_800_000)
      );
      commitVideoItem(thumbUrl, 'video/quicktime', estimatedBytes);
    }
  };

  const triggerShutter = () => {
    if (mode === 'video') {
      if (isRecording) stopVideoRecording();
      else startVideoRecording();
      return;
    }

    if (mode === 'panorama') {
      if (isPanoramaActive) {
        setIsPanoramaActive(false);
        captureSinglePhoto('panorama');
        setPanoramaProgress(0);
      } else {
        setPanoramaProgress(0);
        setIsPanoramaActive(true);
      }
      return;
    }

    if (mode === 'rafale') {
      let count = 0;
      const total = 5;
      setBurstToast(`Rafale 1/${total}`);
      const timer = window.setInterval(() => {
        count += 1;
        setBurstToast(`Rafale ${count}/${total}`);
        playShutterSound('burst');
        setShutterFlash(true);
        window.setTimeout(() => setShutterFlash(false), 60);
        if (count >= total) {
          window.clearInterval(timer);
          captureSinglePhoto('rafale', total);
          window.setTimeout(() => setBurstToast(null), 900);
        }
      }, 150);
      return;
    }

    if (timerSec > 0) {
      let remaining = timerSec;
      setCountdown(remaining);
      const iv = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(iv);
          setCountdown(null);
          captureSinglePhoto(mode);
        } else {
          setCountdown(remaining);
        }
      }, 1000);
      return;
    }

    captureSinglePhoto(mode);
  };

  // Horizontal swipe gesture on viewfinder to switch modes
  const handleTouchStart = (e: React.TouchEvent) => {
    swipeStartRef.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartRef.current === null) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current;
    swipeStartRef.current = null;
    if (Math.abs(dx) < 60) return;
    const idx = MODES.findIndex((m) => m.id === mode);
    if (dx < 0 && idx < MODES.length - 1) handleSelectMode(MODES[idx + 1].id);
    if (dx > 0 && idx > 0) handleSelectMode(MODES[idx - 1].id);
  };

  const cycleFrameGuide = () => {
    const order: FrameGuideMode[] = ['none', '2.39:1', '16:9', '9:16'];
    const next = order[(order.indexOf(videoSettings.frameGuide) + 1) % order.length];
    setVideoSettings((p) => ({ ...p, frameGuide: next }));
    showToast(next === 'none' ? 'Cadres de sécurité masqués' : `Cadre : ${next}`);
  };

  const cycleZebra = () => {
    const order: ZebraThreshold[] = [0, 70, 90, 100];
    const next = order[(order.indexOf(videoSettings.zebraThreshold) + 1) % order.length];
    setVideoSettings((p) => ({ ...p, zebraThreshold: next }));
    showToast(next === 0 ? 'Zebras désactivés' : `Zebras : ${next}%`);
  };

  const updateVideo = (patch: Partial<VideoProSettings>) =>
    setVideoSettings((prev) => ({ ...prev, ...patch }));

  const styleModified =
    styleState.presetId !== 'standard' || styleState.tone !== 0 || styleState.warmth !== 0;

  const latestThumb = mediaItems[0]?.thumbnailSrc;

  return (
    <div
      className="h-dvh w-screen overflow-hidden bg-black text-white flex flex-col select-none"
      data-camera-mode={mode}
    >
      {/* Hidden video element for live getUserMedia feed */}
      <video ref={videoElRef} playsInline muted className="hidden" />

      {/* Top Bar: Minimalist iOS in Photo modes, full Blackmagic HUD in Vidéo Pro */}
      {isVideoMode ? (
        <CinemaHudTop
          videoSettings={videoSettings}
          activeDial={activeDial}
          timecodeSec={timecodeSec}
          isRecording={isRecording}
          sourceKind={sourceKind}
          freeStorageGb={128}
          onSelectDial={setActiveDial}
          onToggleSource={toggleCameraSource}
          onOpenSettings={() => setShowSettings(true)}
        />
      ) : (
        <PhotoTopBar
          flashMode={flashMode}
          timerSec={timerSec}
          aspectRatio={aspectRatio}
          showGrid={showPhotoGrid}
          styleActive={styleModified || showStyleSheet}
          sourceKind={sourceKind}
          onCycleFlash={() =>
            setFlashMode((p) => (p === 'off' ? 'auto' : p === 'auto' ? 'on' : 'off'))
          }
          onCycleTimer={() => setTimerSec((p) => (p === 0 ? 3 : p === 3 ? 10 : 0))}
          onCycleAspect={() =>
            setAspectRatio((p) => (p === '4:3' ? '16:9' : p === '16:9' ? '1:1' : '4:3'))
          }
          onToggleGrid={() => setShowPhotoGrid((v) => !v)}
          onToggleStyleSheet={() => setShowStyleSheet((v) => !v)}
          onToggleSource={toggleCameraSource}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {/* Expandable Manual Dial Drawer in Video Pro mode */}
      {isVideoMode && (
        <ManualDialDrawer
          activeDial={activeDial}
          videoSettings={videoSettings}
          onUpdate={updateVideo}
          onClose={() => setActiveDial(null)}
        />
      )}

      {/* Main Viewfinder Area */}
      <main
        className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-black overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className={`relative h-full w-full flex items-center justify-center overflow-hidden ${
            !isVideoMode && aspectRatio === '1:1'
              ? 'max-w-[75vh] aspect-square'
              : !isVideoMode && aspectRatio === '16:9'
              ? 'w-full max-h-[56.25vw]'
              : 'w-full h-full'
          }`}
        >
          <ViewfinderCanvas
            ref={viewfinderRef}
            sourceKind={sourceKind}
            simulationImageUrl={SIMULATION_SCENES[activeScene].url}
            videoElement={videoElRef.current}
            mode={mode}
            zoom={zoom}
            styleState={styleState}
            portraitSettings={portraitSettings}
            videoSettings={videoSettings}
            activeLut={activeLut}
            focusPoint={focusPoint}
            isRecording={isRecording}
            onHistogramUpdate={setHistogram}
            onTapFocus={handleTapFocus}
          />

          <GuidesOverlay
            mode={mode}
            accentColor={accentColor}
            showGrid={isVideoMode ? videoSettings.gridRuleOfThirds : showPhotoGrid}
            showCrosshair={isVideoMode && videoSettings.centerCrosshair}
            frameGuide={videoSettings.frameGuide}
            focusPoint={focusPoint}
            isPanoramaActive={isPanoramaActive}
            panoramaProgress={panoramaProgress}
            onExposureChange={(ev) => setFocusPoint((p) => ({ ...p, exposureEv: ev }))}
            onToggleLock={() => setFocusPoint((p) => ({ ...p, locked: !p.locked }))}
          />

          {/* Shutter flash overlay */}
          {shutterFlash && (
            <div className="pointer-events-none absolute inset-0 bg-white/85 z-40" />
          )}

          {/* Timer countdown */}
          {countdown !== null && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
              <span className="text-7xl font-mono font-semibold text-[#FFD60A] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] tabular-nums">
                {countdown}
              </span>
            </div>
          )}

          {/* Burst / Notice toasts */}
          {(burstToast || noticeToast) && (
            <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-lg bg-black/75 backdrop-blur-md border border-white/15 text-xs font-mono text-white">
              {burstToast || noticeToast}
            </div>
          )}

          {/* Live Scopes (RGB Histogram + Audio VU Meters) in Video Pro */}
          {isVideoMode && (
            <div className="absolute top-3 right-3 z-20 hidden sm:block">
              <LiveScopes
                histogram={histogram}
                showHistogram={videoSettings.showHistogram}
                showVuMeters={videoSettings.showVuMeters}
                audioGainDb={videoSettings.audioGainDb}
                audioSource={videoSettings.audioSource}
                mediaStream={mediaStream}
                isRecording={isRecording}
              />
            </div>
          )}

          {/* Video Pro Quick Assist Rail (Left edge) */}
          {isVideoMode && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-1.5 bg-black/65 backdrop-blur-md p-1.5 rounded-xl border border-white/12">
              <button
                type="button"
                onClick={() => updateVideo({ focusPeaking: !videoSettings.focusPeaking })}
                aria-label="Activer ou désactiver le Focus Peaking"
                title="Focus Peaking"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.focusPeaking
                    ? 'bg-[#FF6B00] text-black font-semibold'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Activity className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Peak</span>
              </button>

              <button
                type="button"
                onClick={cycleZebra}
                aria-label={`Zebras surexposition (${videoSettings.zebraThreshold}%)`}
                title="Zebras"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.zebraThreshold > 0
                    ? 'bg-[#FF6B00] text-black font-semibold'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Waves className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">
                  {videoSettings.zebraThreshold > 0 ? `${videoSettings.zebraThreshold}%` : 'Zebra'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => updateVideo({ gridRuleOfThirds: !videoSettings.gridRuleOfThirds })}
                aria-label="Grille règle des tiers"
                title="Règle des tiers"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.gridRuleOfThirds
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Grille</span>
              </button>

              <button
                type="button"
                onClick={() => updateVideo({ centerCrosshair: !videoSettings.centerCrosshair })}
                aria-label="Réticule central"
                title="Réticule central"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.centerCrosshair
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Rét.</span>
              </button>

              <button
                type="button"
                onClick={cycleFrameGuide}
                aria-label={`Cadre de sécurité : ${videoSettings.frameGuide}`}
                title="Cadres de sécurité"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.frameGuide !== 'none'
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Scan className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">
                  {videoSettings.frameGuide === 'none' ? 'Cadre' : videoSettings.frameGuide}
                </span>
              </button>

              <div className="h-px bg-white/12 my-0.5" />

              <button
                type="button"
                onClick={() => setActiveDial(activeDial === 'focus' ? null : 'focus')}
                aria-label="Mise au point manuelle (MF)"
                title="Focus manuel"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  activeDial === 'focus' || videoSettings.focusMode === 'mf'
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Focus className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">MF</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLutSheet(true)}
                aria-label="Gérer les LUTs 3D (.cube)"
                title="LUTs 3D (.cube)"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  activeLut
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">LUT</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDial(activeDial === 'audio' ? null : 'audio')}
                aria-label="Contrôle audio et gain micro"
                title="Audio"
                className={`min-h-[36px] min-w-[36px] px-2 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  activeDial === 'audio'
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Audio</span>
              </button>

              <button
                type="button"
                onClick={() => updateVideo({ showHistogram: !videoSettings.showHistogram })}
                aria-label="Afficher ou masquer l'histogramme RGB"
                title="Histogramme"
                className={`hidden sm:flex min-h-[36px] min-w-[36px] px-2 items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.showHistogram
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Hist</span>
              </button>

              <button
                type="button"
                onClick={() => updateVideo({ showVuMeters: !videoSettings.showVuMeters })}
                aria-label="Afficher ou masquer les VU-mètres dBFS"
                title="VU-mètres"
                className={`hidden sm:flex min-h-[36px] min-w-[36px] px-2 items-center justify-center gap-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                  videoSettings.showVuMeters
                    ? 'bg-white/20 text-[#FF6B00]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">VU</span>
              </button>
            </div>
          )}

          {/* Bottom floating controls inside viewfinder (Portrait controls + Lens selector) */}
          <div className="absolute bottom-3 inset-x-3 z-20 flex flex-col items-center gap-2 pointer-events-none">
            {mode === 'portrait' && (
              <div className="pointer-events-auto w-full max-w-md">
                <PortraitControls
                  settings={portraitSettings}
                  onChange={setPortraitSettings}
                  compact
                />
              </div>
            )}

            <div className="pointer-events-auto">
              <LensWheel zoom={zoom} accentColor={accentColor} onChangeZoom={setZoom} />
            </div>
          </div>

          {/* Active LUT quiet indicator label in Video Pro bottom-left */}
          {isVideoMode && activeLut && (
            <button
              type="button"
              onClick={() => setShowLutSheet(true)}
              className="hidden md:flex absolute bottom-3 left-3 z-20 items-center gap-1.5 px-2.5 py-1 rounded bg-black/70 border border-white/12 text-[11px] font-mono text-white/85 hover:border-[#FF6B00]"
            >
              <span>{videoSettings.colorSpace}</span>
              <span aria-hidden="true" className="text-white/40">·</span>
              <span className="text-[#FF6B00]">{activeLut.name}</span>
              <span className="text-white/50">{videoSettings.lutIntensity}%</span>
            </button>
          )}
        </div>
      </main>

      {/* Expandable Photographic Styles Sheet (Photo modes) */}
      {!isVideoMode && showStyleSheet && (
        <PhotoStyleSheet
          styleState={styleState}
          onChange={setStyleState}
          onClose={() => setShowStyleSheet(false)}
        />
      )}

      {/* Bottom Ergonomic Shutter & Mode Carousel */}
      <footer className="relative z-30 bg-[#0b0b0c] border-t border-white/10 pt-2.5 pb-3 px-4 shrink-0">
        {/* Mode selector strip */}
        <nav
          aria-label="Modes de prise de vue"
          className="flex items-center justify-center gap-3 sm:gap-6 mb-3 overflow-x-auto no-scrollbar"
        >
          {MODES.map((m) => {
            const active = mode === m.id;
            const mAccent = m.id === 'video' ? '#FF6B00' : '#FFD60A';
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMode(m.id)}
                className={`px-2 py-1 text-xs sm:text-[13px] tracking-wide whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'font-semibold' : 'text-white/55 hover:text-white/85 font-medium'
                }`}
                style={active ? { color: mAccent } : undefined}
              >
                {m.label}
              </button>
            );
          })}
        </nav>

        {/* Primary Shutter Row: Gallery Thumbnail · Shutter Button · Flip/Scene */}
        <div className="max-w-lg mx-auto flex items-center justify-between px-4 sm:px-8">
          {/* Gallery thumbnail preview */}
          <button
            type="button"
            onClick={() => setShowGallery(true)}
            aria-label={`Ouvrir la galerie (${mediaItems.length} médias)`}
            className="relative h-12 w-12 rounded-xl overflow-hidden border border-white/25 bg-[#1c1c1e] hover:border-white/50 transition-all shrink-0 active:scale-95"
          >
            {latestThumb ? (
              <img
                src={latestThumb}
                alt="Dernière capture"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : null}
            <span className="sr-only">Galerie</span>
          </button>

          {/* Main Shutter / Record Button */}
          <button
            type="button"
            onClick={triggerShutter}
            aria-label={
              isVideoMode
                ? isRecording
                  ? 'Arrêter l’enregistrement vidéo'
                  : 'Démarrer l’enregistrement vidéo'
                : mode === 'panorama'
                ? isPanoramaActive
                  ? 'Terminer le panorama'
                  : 'Démarrer le panorama'
                : mode === 'rafale'
                ? 'Déclencher une rafale'
                : 'Prendre une photo'
            }
            className="relative h-[70px] w-[70px] rounded-full border-[3px] border-white flex items-center justify-center transition-transform duration-150 active:scale-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black focus-visible:ring-[#FFD60A]"
          >
            {isVideoMode ? (
              isRecording ? (
                <Square className="h-7 w-7 fill-[#FF3B30] text-[#FF3B30] rounded-[4px]" />
              ) : (
                <span className="h-[54px] w-[54px] rounded-full bg-[#FF3B30]" />
              )
            ) : (
              <span
                className={`h-[54px] w-[54px] rounded-full transition-colors ${
                  isPanoramaActive ? 'bg-[#FFD60A]' : 'bg-white'
                }`}
              />
            )}
          </button>

          {/* Flip Camera / Cycle Studio Scene */}
          <button
            type="button"
            onClick={handleFlipCamera}
            aria-label={
              sourceKind === 'webcam' ? 'Changer d’objectif avant/arrière' : 'Changer la scène studio'
            }
            title={sourceKind === 'webcam' ? 'Retourner la caméra' : 'Changer de scène'}
            className="h-12 w-12 rounded-full bg-[#1c1c1e] hover:bg-white/15 border border-white/15 flex items-center justify-center text-white transition-transform duration-150 active:scale-95 shrink-0"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </div>
      </footer>

      {/* Modals & Sheets */}
      {showLutSheet && (
        <LutManagerSheet
          luts={luts}
          activeLutId={videoSettings.activeLutId}
          lutIntensity={videoSettings.lutIntensity}
          colorSpace={videoSettings.colorSpace}
          onSelectLut={(id) => updateVideo({ activeLutId: id })}
          onChangeIntensity={(v) => updateVideo({ lutIntensity: v })}
          onChangeColorSpace={(cs) => updateVideo({ colorSpace: cs })}
          onImportLut={(lut) => setLuts((prev) => [lut, ...prev])}
          onClose={() => setShowLutSheet(false)}
        />
      )}

      {showGallery && (
        <GalleryModal
          items={mediaItems}
          onClose={() => setShowGallery(false)}
          onEdit={(item) => {
            setShowGallery(false);
            setEditingItem(item);
          }}
          onDelete={(id) => setMediaItems((prev) => prev.filter((i) => i.id !== id))}
        />
      )}

      {editingItem && (
        <PhotoEditorModal
          item={editingItem}
          onCancel={() => {
            setEditingItem(null);
            setShowGallery(true);
          }}
          onSave={(updated) => {
            setMediaItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
            setEditingItem(null);
            setShowGallery(true);
            showToast('Retouches enregistrées');
          }}
        />
      )}

      {showSettings && (
        <SettingsArchSheet
          videoSettings={videoSettings}
          activeScene={activeScene}
          onUpdateVideo={updateVideo}
          onSelectScene={(sceneId) => {
            setUserPickedScene(true);
            setActiveScene(sceneId);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
