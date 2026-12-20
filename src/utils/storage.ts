import { MediaItem, SimulationSceneId } from '../types/camera';
import { DEFAULT_ADJUSTMENTS } from './cameraMath';

export const SIMULATION_SCENES: Record<
  SimulationSceneId,
  { id: SimulationSceneId; label: string; subtitle: string; url: string }
> = {
  street: {
    id: 'street',
    label: 'Avenue nocturne',
    subtitle: '35mm anamorphique · hautes lumières',
    url: '/src/assets/images/scene_cinema_street_1797746667562.jpg',
  },
  portrait: {
    id: 'portrait',
    label: 'Portrait studio',
    subtitle: '50mm f/1.4 · lumière fenêtre',
    url: '/src/assets/images/scene_portrait_studio_1797746668026.jpg',
  },
  alpine: {
    id: 'alpine',
    label: 'Lac alpin doré',
    subtitle: 'Panorama · grande dynamique',
    url: '/src/assets/images/scene_alpine_golden_1797746666375.jpg',
  },
  watch: {
    id: 'watch',
    label: 'Chronographe macro',
    subtitle: 'Téléobjectif · micro-contraste',
    url: '/src/assets/images/scene_product_watch_1797746666888.jpg',
  },
};

export const DEMO_MEDIA_ITEMS: MediaItem[] = [
  {
    id: 'demo-cinema-street',
    kind: 'video',
    title: 'Avenue sous la pluie — Prise 04',
    src: SIMULATION_SCENES.street.url,
    originalSrc: SIMULATION_SCENES.street.url,
    thumbnailSrc: SIMULATION_SCENES.street.url,
    mimeType: 'video/quicktime',
    isDemo: true,
    metadata: {
      camera: 'ProCam Studio 4K',
      mode: 'video',
      lensLabel: '1x',
      focalLengthMm: 24,
      aperture: 'f/1.78',
      shutterSpeed: '1/48s',
      shutterAngle: '180°',
      iso: 800,
      whiteBalanceKelvin: 4300,
      tint: 2,
      fps: 24,
      resolution: '3840 × 2160',
      codec: 'ProRes 422',
      colorSpace: 'Log',
      lutName: 'Kodak 2383 Film',
      durationSec: 18,
      fileSizeBytes: 1_480_000_000,
      capturedAt: '2026-12-19T18:42:00Z',
    },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    style: { presetId: 'standard', tone: 0, warmth: 0 },
  },
  {
    id: 'demo-portrait-window',
    kind: 'photo',
    title: 'Portrait lumière naturelle',
    src: SIMULATION_SCENES.portrait.url,
    originalSrc: SIMULATION_SCENES.portrait.url,
    thumbnailSrc: SIMULATION_SCENES.portrait.url,
    mimeType: 'image/jpeg',
    isDemo: true,
    portrait: { aperture: 1.8, lighting: 'naturel' },
    metadata: {
      camera: 'ProCam Studio',
      mode: 'portrait',
      lensLabel: '2x',
      focalLengthMm: 48,
      aperture: 'f/1.8',
      shutterSpeed: '1/125s',
      iso: 100,
      whiteBalanceKelvin: 5400,
      tint: 0,
      resolution: '4032 × 5376',
      styleName: 'Standard',
      lightingMode: 'naturel',
      fileSizeBytes: 4_820_000,
      capturedAt: '2026-12-19T15:18:00Z',
    },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    style: { presetId: 'standard', tone: 0, warmth: 0 },
  },
  {
    id: 'demo-alpine-panorama',
    kind: 'photo',
    title: 'Sommets au crépuscule doré',
    src: SIMULATION_SCENES.alpine.url,
    originalSrc: SIMULATION_SCENES.alpine.url,
    thumbnailSrc: SIMULATION_SCENES.alpine.url,
    mimeType: 'image/jpeg',
    isDemo: true,
    metadata: {
      camera: 'ProCam Studio',
      mode: 'panorama',
      lensLabel: '0.5x',
      focalLengthMm: 13,
      aperture: 'f/2.2',
      shutterSpeed: '1/500s',
      iso: 50,
      whiteBalanceKelvin: 6100,
      tint: -3,
      resolution: '8192 × 3420',
      styleName: 'Chaud',
      fileSizeBytes: 9_450_000,
      capturedAt: '2026-12-18T17:04:00Z',
    },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    style: { presetId: 'chaud', tone: 8, warmth: 58 },
  },
  {
    id: 'demo-watch-macro',
    kind: 'photo',
    title: 'Chronographe titane brossé',
    src: SIMULATION_SCENES.watch.url,
    originalSrc: SIMULATION_SCENES.watch.url,
    thumbnailSrc: SIMULATION_SCENES.watch.url,
    mimeType: 'image/jpeg',
    isDemo: true,
    metadata: {
      camera: 'ProCam Studio',
      mode: 'photo',
      lensLabel: '3x',
      focalLengthMm: 77,
      aperture: 'f/2.8',
      shutterSpeed: '1/160s',
      iso: 160,
      whiteBalanceKelvin: 5200,
      tint: 0,
      resolution: '4032 × 3024',
      styleName: 'Contraste riche',
      fileSizeBytes: 5_110_000,
      capturedAt: '2026-12-17T11:32:00Z',
    },
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    style: { presetId: 'contraste-riche', tone: -48, warmth: -8 },
  },
];

const STORAGE_KEY = 'procam_studio_media_v1';

export function loadSavedMedia(): MediaItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEMO_MEDIA_ITEMS;
    const parsed = JSON.parse(raw) as MediaItem[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEMO_MEDIA_ITEMS;
    return parsed;
  } catch {
    return DEMO_MEDIA_ITEMS;
  }
}

export function saveMediaList(items: MediaItem[]): void {
  try {
    // Store at most 18 items to respect localStorage quota cleanly; strip oversized video data URLs if needed
    const bounded = items.slice(0, 18);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Fallback if quota exceeded: persist metadata and demo items
    try {
      const compact = items.filter((item) => item.isDemo || item.src.length < 400_000).slice(0, 12);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage error gracefully
    }
  }
}

export function downloadUncompressedMedia(item: MediaItem): void {
  const safeName = item.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'procam-capture';
  const ext = item.kind === 'video' ? (item.mimeType.includes('webm') ? 'webm' : 'mov') : 'png';
  const link = document.createElement('a');
  link.href = item.src;
  link.download = `${safeName}.${ext}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
