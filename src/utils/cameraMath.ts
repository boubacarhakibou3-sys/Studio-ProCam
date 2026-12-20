import {
  ColorSpaceProfile,
  PhotographicStyleId,
  PhotographicStyleState,
  PhotoAdjustments,
  VideoCodec,
  VideoResolution,
} from '../types/camera';

export const LENS_STOPS = [
  { zoom: 0.5, label: '0.5x', mm: 13 },
  { zoom: 1, label: '1x', mm: 24 },
  { zoom: 2, label: '2x', mm: 48 },
  { zoom: 3, label: '3x', mm: 77 },
  { zoom: 5, label: '5x', mm: 120 },
] as const;

export const ISO_VALUES = [50, 100, 160, 200, 320, 400, 640, 800, 1250, 1600, 2500, 3200, 6400, 12800] as const;
export const SHUTTER_ANGLES = [11.2, 22.5, 45, 90, 144, 172.8, 180, 270, 360] as const;
export const SHUTTER_SPEEDS = [24, 25, 30, 48, 50, 60, 96, 100, 120, 180, 240, 250, 500, 1000, 2000, 4000] as const;
export const FPS_VALUES = [24, 25, 30, 60, 120] as const;

export const PHOTOGRAPHIC_STYLE_PRESETS: Record<
  PhotographicStyleId,
  { name: string; description: string; tone: number; warmth: number }
> = {
  standard: {
    name: 'Standard',
    description: 'Rendu équilibré et fidèle à la scène',
    tone: 0,
    warmth: 0,
  },
  'contraste-riche': {
    name: 'Contraste riche',
    description: 'Ombres denses et micro-contraste affirmé',
    tone: -48,
    warmth: -8,
  },
  vif: {
    name: 'Vif',
    description: 'Couleurs lumineuses et dynamiques',
    tone: 34,
    warmth: 10,
  },
  chaud: {
    name: 'Chaud',
    description: 'Sous-tons dorés et atmosphère solaire',
    tone: 8,
    warmth: 58,
  },
  froid: {
    name: 'Froid',
    description: 'Dominante bleutée cinématographique',
    tone: -6,
    warmth: -54,
  },
};

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  exposition: 0,
  brillance: 0,
  hautesLumieres: 0,
  ombres: 0,
  contraste: 0,
  luminosite: 0,
  pointNoir: 0,
  saturation: 0,
  eclat: 0,
  temperature: 0,
  teinte: 0,
  nettete: 0,
  vignette: 0,
  rotation: 0,
  rotationQuarter: 0,
  cropAspect: 'original',
  flipH: false,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function shutterAngleToSpeed(angleDeg: number, fps: number): number {
  const safeAngle = clamp(angleDeg, 1, 360);
  const safeFps = Math.max(1, fps);
  return Math.round((360 * safeFps) / safeAngle);
}

export function shutterSpeedToAngle(speedDenominator: number, fps: number): number {
  const safeDenom = Math.max(1, speedDenominator);
  const safeFps = Math.max(1, fps);
  return Number(clamp((360 * safeFps) / safeDenom, 1, 360).toFixed(1));
}

export function formatTimecode(totalSeconds: number, fps: number): string {
  const safeFps = Math.max(1, Math.round(fps));
  const safeSeconds = Math.max(0, totalSeconds);
  const wholeSeconds = Math.floor(safeSeconds);
  const frames = Math.floor((safeSeconds - wholeSeconds) * safeFps) % safeFps;
  const hrs = Math.floor(wholeSeconds / 3600);
  const mins = Math.floor((wholeSeconds % 3600) / 60);
  const secs = wholeSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export function zoomToFocalLengthMm(zoom: number): number {
  const clamped = clamp(zoom, 0.5, 10);
  return Math.round(clamped * 24 + (clamped === 0.5 ? 1 : 0));
}

export function apertureToBokehRadiusPx(aperture: number): number {
  // f/1.4 gives strongest shallow depth blur (~18px), f/16 gives nearly zero blur (~0.4px)
  const f = clamp(aperture, 1.4, 16);
  const normalized = (Math.log(16) - Math.log(f)) / (Math.log(16) - Math.log(1.4));
  return Number((normalized * 18).toFixed(2));
}

export function focusDistanceLabel(normalizedFocus: number): string {
  const v = clamp(normalizedFocus, 0, 1);
  if (v >= 0.96) return '∞';
  const meters = 0.12 * Math.pow(80, v);
  if (meters < 1) return `${Math.round(meters * 100)} cm`;
  return `${meters.toFixed(1)} m`;
}

export function kelvinToRgbMultiplier(kelvin: number, tint = 0): [number, number, number] {
  // Neutral around 5600K daylight
  const k = clamp(kelvin, 2500, 10000);
  const delta = (k - 5600) / 4400; // negative = cool/blue, positive = warm/amber
  const t = clamp(tint, -50, 50) / 50; // negative = green, positive = magenta
  const r = clamp(1 + delta * 0.24 + t * 0.08, 0.65, 1.35);
  const g = clamp(1 + delta * 0.03 - t * 0.12, 0.72, 1.25);
  const b = clamp(1 - delta * 0.28 + t * 0.08, 0.62, 1.38);
  return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3))];
}

export function computeStyleColorMatrix(style: PhotographicStyleState): {
  contrast: number;
  brightness: number;
  saturation: number;
  warmthR: number;
  warmthB: number;
} {
  const tone = clamp(style.tone, -100, 100) / 100;
  const warmth = clamp(style.warmth, -100, 100) / 100;
  return {
    contrast: Number((1 - tone * 0.26).toFixed(3)),
    brightness: Number((1 + tone * 0.12).toFixed(3)),
    saturation: Number((1 + (Math.abs(tone) * 0.14 + Math.max(0, tone) * 0.12)).toFixed(3)),
    warmthR: Number((1 + warmth * 0.16).toFixed(3)),
    warmthB: Number((1 - warmth * 0.16).toFixed(3)),
  };
}

export function estimateRemainingRecordingMinutes(
  freeStorageGb: number,
  resolution: VideoResolution,
  codec: VideoCodec,
  fps: number,
  colorSpace: ColorSpaceProfile
): number {
  let mbPerSec = resolution === '4K' ? 12 : 4.5;
  if (codec === 'HEVC') mbPerSec *= 0.68;
  if (codec === 'ProRes 422') mbPerSec *= 7.2;
  if (colorSpace === 'Rec.2020' || colorSpace === 'Log') mbPerSec *= 1.15;
  mbPerSec *= fps / 30;
  const totalMb = Math.max(0, freeStorageGb) * 1024;
  return Math.max(1, Math.floor(totalMb / mbPerSec / 60));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} Go`;
}

export function hasNonDefaultAdjustments(adj: PhotoAdjustments): boolean {
  return (
    adj.exposition !== 0 ||
    adj.brillance !== 0 ||
    adj.hautesLumieres !== 0 ||
    adj.ombres !== 0 ||
    adj.contraste !== 0 ||
    adj.luminosite !== 0 ||
    adj.pointNoir !== 0 ||
    adj.saturation !== 0 ||
    adj.eclat !== 0 ||
    adj.temperature !== 0 ||
    adj.teinte !== 0 ||
    adj.nettete !== 0 ||
    adj.vignette !== 0 ||
    adj.rotation !== 0 ||
    adj.rotationQuarter !== 0 ||
    adj.cropAspect !== 'original' ||
    adj.flipH
  );
}
