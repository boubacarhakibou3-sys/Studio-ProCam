export type CameraMode = 'photo' | 'portrait' | 'panorama' | 'rafale' | 'video';

export type StudioLightingMode = 'naturel' | 'studio' | 'contour' | 'scene';

export type PhotographicStyleId = 'standard' | 'contraste-riche' | 'vif' | 'chaud' | 'froid';

export type FlashMode = 'off' | 'auto' | 'on';

export type AspectRatioMode = '4:3' | '16:9' | '1:1';

export type FrameGuideMode = 'none' | '2.39:1' | '16:9' | '9:16';

export type ZebraThreshold = 0 | 70 | 90 | 100;

export type VideoResolution = '1080p' | '4K';

export type VideoCodec = 'H.264' | 'HEVC' | 'ProRes 422';

export type ColorSpaceProfile = 'Rec.709' | 'Rec.2020' | 'Log';

export type AudioSource = 'interne' | 'micro-cravate' | 'xlr-usb';

export type FocusPeakingColor = '#ff3b30' | '#30d158' | '#ffd60a' | '#0a84ff';

export type SourceKind = 'simulation' | 'webcam';

export type SimulationSceneId = 'street' | 'portrait' | 'alpine' | 'watch';

export interface PhotographicStyleState {
  presetId: PhotographicStyleId;
  tone: number; // -100 to 100
  warmth: number; // -100 to 100
}

export interface PortraitSettings {
  aperture: number; // 1.4 to 16
  lighting: StudioLightingMode;
}

export interface PhotoAdjustments {
  exposition: number; // -100 to 100
  brillance: number; // -100 to 100
  hautesLumieres: number; // -100 to 100
  ombres: number; // -100 to 100
  contraste: number; // -100 to 100
  luminosite: number; // -100 to 100
  pointNoir: number; // -100 to 100
  saturation: number; // -100 to 100
  eclat: number; // -100 to 100
  temperature: number; // -100 to 100
  teinte: number; // -100 to 100
  nettete: number; // 0 to 100
  vignette: number; // 0 to 100
  rotation: number; // -45 to 45 degrees
  rotationQuarter: number; // 0, 90, 180, 270
  cropAspect: 'original' | '16:9' | '4:3' | '1:1' | '2.39:1';
  flipH: boolean;
}

export interface VideoProSettings {
  fps: 24 | 25 | 30 | 60 | 120;
  shutterMode: 'angle' | 'speed';
  shutterAngle: number; // 11.2 to 360 deg
  shutterSpeed: number; // denominator, e.g., 48 for 1/48s
  iso: number; // 50 to 12800
  whiteBalanceKelvin: number; // 2500 to 10000
  tint: number; // -50 to 50
  manualFocus: number; // 0 (macro 0.1m) to 1 (infinity)
  focusMode: 'af' | 'mf';
  focusPeaking: boolean;
  focusPeakingColor: FocusPeakingColor;
  zebraThreshold: ZebraThreshold;
  gridRuleOfThirds: boolean;
  centerCrosshair: boolean;
  frameGuide: FrameGuideMode;
  showHistogram: boolean;
  showVuMeters: boolean;
  audioGainDb: number; // -18 to +18 dB
  audioSource: AudioSource;
  resolution: VideoResolution;
  codec: VideoCodec;
  colorSpace: ColorSpaceProfile;
  activeLutId: string | null;
  lutIntensity: number; // 0 to 100
}

export interface Lut3D {
  id: string;
  name: string;
  description: string;
  size: number;
  domainMin: [number, number, number];
  domainMax: [number, number, number];
  data: Float32Array; // length = size * size * size * 3
  isCustom?: boolean;
}

export interface FocusPoint {
  x: number; // 0 to 1 normalized
  y: number; // 0 to 1 normalized
  locked: boolean;
  exposureEv: number; // -2 to +2 EV
  visible: boolean;
}

export interface MediaMetadata {
  camera: string;
  mode: CameraMode;
  lensLabel: string;
  focalLengthMm: number;
  aperture: string;
  shutterSpeed: string;
  shutterAngle?: string;
  iso: number;
  whiteBalanceKelvin: number;
  tint: number;
  fps?: number;
  resolution: string;
  codec?: VideoCodec;
  colorSpace?: ColorSpaceProfile;
  lutName?: string;
  styleName?: string;
  lightingMode?: StudioLightingMode;
  durationSec?: number;
  fileSizeBytes: number;
  capturedAt: string;
}

export interface MediaItem {
  id: string;
  kind: 'photo' | 'video';
  title: string;
  src: string; // data URL or bundled image URL or blob URL
  originalSrc: string;
  thumbnailSrc: string;
  mimeType: string;
  metadata: MediaMetadata;
  adjustments: PhotoAdjustments;
  style: PhotographicStyleState;
  portrait?: PortraitSettings;
  burstCount?: number;
  isDemo?: boolean;
}

export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxCount: number;
}
