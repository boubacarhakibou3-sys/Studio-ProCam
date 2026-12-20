import {
  ColorSpaceProfile,
  HistogramData,
  Lut3D,
  PhotoAdjustments,
  PhotographicStyleState,
  StudioLightingMode,
  ZebraThreshold,
} from '../types/camera';
import { clamp, computeStyleColorMatrix, kelvinToRgbMultiplier } from './cameraMath';
import { sampleLut3D } from './lutParser';

export function computeHistogram(data: Uint8ClampedArray): HistogramData {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const luma = new Uint32Array(256);

  // Sample every 2nd pixel for high FPS performance on software/mobile CPUs
  for (let i = 0; i < data.length; i += 8) {
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    const lv = Math.min(255, Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv));
    r[rv]++;
    g[gv]++;
    b[bv]++;
    luma[lv]++;
  }

  let maxCount = 1;
  for (let i = 2; i < 254; i++) {
    if (r[i] > maxCount) maxCount = r[i];
    if (g[i] > maxCount) maxCount = g[i];
    if (b[i] > maxCount) maxCount = b[i];
    if (luma[i] > maxCount) maxCount = luma[i];
  }

  return { r, g, b, luma, maxCount };
}

export function isOverexposedZebra(luma01: number, thresholdPercent: ZebraThreshold): boolean {
  if (thresholdPercent === 0) return false;
  return luma01 * 100 >= thresholdPercent;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export interface PipelineOptions {
  exposureEv?: number;
  whiteBalanceKelvin?: number;
  tint?: number;
  iso?: number;
  colorSpace?: ColorSpaceProfile;
  style?: PhotographicStyleState;
  lut?: Lut3D | null;
  lutIntensity?: number; // 0..100
  adjustments?: PhotoAdjustments;
  portraitLighting?: StudioLightingMode;
  focusPeaking?: boolean;
  focusPeakingColor?: string;
  zebraThreshold?: ZebraThreshold;
  zebraPhase?: number;
  width: number;
  height: number;
}

export function applyImagePipeline(
  pixels: Uint8ClampedArray,
  options: PipelineOptions
): HistogramData {
  const {
    exposureEv = 0,
    whiteBalanceKelvin = 5600,
    tint = 0,
    iso = 400,
    colorSpace = 'Rec.709',
    style,
    lut = null,
    lutIntensity = 100,
    adjustments,
    portraitLighting,
    focusPeaking = false,
    focusPeakingColor = '#30d158',
    zebraThreshold = 0,
    zebraPhase = 0,
    width,
    height,
  } = options;

  const evMult = Math.pow(2, clamp(exposureEv + (adjustments?.exposition ?? 0) / 50, -3, 3));
  const [wbR, wbG, wbB] = kelvinToRgbMultiplier(whiteBalanceKelvin, tint);
  const isoBias = colorSpace === 'Log' ? 1 : clamp(0.88 + Math.log2(Math.max(50, iso) / 100) * 0.045, 0.85, 1.15);

  const styleMat = style ? computeStyleColorMatrix(style) : null;
  const adjBrillance = (adjustments?.brillance ?? 0) / 100;
  const adjHighlights = (adjustments?.hautesLumieres ?? 0) / 100;
  const adjShadows = (adjustments?.ombres ?? 0) / 100;
  const adjContrast = 1 + (adjustments?.contraste ?? 0) / 100;
  const adjBrightness = (adjustments?.luminosite ?? 0) / 160;
  const adjBlackPoint = (adjustments?.pointNoir ?? 0) / 280;
  const adjSaturation = 1 + (adjustments?.saturation ?? 0) / 100;
  const adjVibrance = (adjustments?.eclat ?? 0) / 100;
  const adjTemp = (adjustments?.temperature ?? 0) / 100;
  const adjTint = (adjustments?.teinte ?? 0) / 100;
  const adjVignette = (adjustments?.vignette ?? 0) / 100;
  const lutMix = lut ? clamp(lutIntensity / 100, 0, 1) : 0;

  // Keep luminance copy if focus peaking is active
  const lumaCopy = focusPeaking ? new Uint8Array(width * height) : null;

  const len = pixels.length;
  for (let p = 0, idx = 0; p < len; p += 4, idx++) {
    let r = (pixels[p] / 255) * evMult * wbR * isoBias;
    let g = (pixels[p + 1] / 255) * evMult * wbG * isoBias;
    let b = (pixels[p + 2] / 255) * evMult * wbB * isoBias;

    // Color Space profile transform
    if (colorSpace === 'Log') {
      // Compress contrast & lift blacks to simulate flat cinema Log curve
      r = 0.14 + Math.pow(clamp(r, 0, 1), 0.65) * 0.72;
      g = 0.14 + Math.pow(clamp(g, 0, 1), 0.65) * 0.72;
      b = 0.14 + Math.pow(clamp(b, 0, 1), 0.65) * 0.72;
      const logL = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = logL + (r - logL) * 0.58;
      g = logL + (g - logL) * 0.58;
      b = logL + (b - logL) * 0.58;
    } else if (colorSpace === 'Rec.2020') {
      const recL = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = recL + (r - recL) * 1.14;
      g = recL + (g - recL) * 1.14;
      b = recL + (b - recL) * 1.14;
    }

    // Photographic Style (Tone + Warmth)
    if (styleMat) {
      r = (r - 0.5) * styleMat.contrast + 0.5;
      g = (g - 0.5) * styleMat.contrast + 0.5;
      b = (b - 0.5) * styleMat.contrast + 0.5;
      r *= styleMat.brightness * styleMat.warmthR;
      g *= styleMat.brightness;
      b *= styleMat.brightness * styleMat.warmthB;
      const sL = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = sL + (r - sL) * styleMat.saturation;
      g = sL + (g - sL) * styleMat.saturation;
      b = sL + (b - sL) * styleMat.saturation;
    }

    // 13-parameter Photo Editor adjustments
    if (adjustments) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      // Brillance (lifts midtones & shadows smartly)
      if (adjBrillance !== 0) {
        const midMask = 1 - Math.abs(luma - 0.45) * 1.8;
        const boost = adjBrillance * clamp(midMask, 0, 1) * 0.25;
        r += boost;
        g += boost;
        b += boost;
      }

      // Hautes lumières
      if (adjHighlights !== 0 && luma > 0.45) {
        const hiMask = (luma - 0.45) / 0.55;
        const shift = adjHighlights * hiMask * 0.36;
        r += shift;
        g += shift;
        b += shift;
      }

      // Ombres
      if (adjShadows !== 0 && luma < 0.55) {
        const shMask = (0.55 - luma) / 0.55;
        const shift = adjShadows * shMask * 0.36;
        r += shift;
        g += shift;
        b += shift;
      }

      // Point noir
      if (adjBlackPoint !== 0) {
        r = (r - adjBlackPoint) / (1 - Math.max(0, adjBlackPoint) * 0.5);
        g = (g - adjBlackPoint) / (1 - Math.max(0, adjBlackPoint) * 0.5);
        b = (b - adjBlackPoint) / (1 - Math.max(0, adjBlackPoint) * 0.5);
      }

      // Contraste & Luminosité
      r = (r - 0.5) * adjContrast + 0.5 + adjBrightness;
      g = (g - 0.5) * adjContrast + 0.5 + adjBrightness;
      b = (b - 0.5) * adjContrast + 0.5 + adjBrightness;

      // Température & Teinte
      if (adjTemp !== 0 || adjTint !== 0) {
        r += adjTemp * 0.14 + adjTint * 0.06;
        g -= adjTint * 0.09;
        b -= adjTemp * 0.14 + adjTint * 0.06;
      }

      // Saturation & Éclat (Vibrance boosts less-saturated pixels more)
      const pL = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const curSat = maxC - minC;
      const vibMult = 1 + adjVibrance * (1 - clamp(curSat, 0, 1)) * 0.85;
      const finalSat = Math.max(0, adjSaturation * vibMult);
      r = pL + (r - pL) * finalSat;
      g = pL + (g - pL) * finalSat;
      b = pL + (b - pL) * finalSat;
    }

    // 3D LUT trilinear lookup
    if (lut && lutMix > 0) {
      const [lr, lg, lb] = sampleLut3D(lut, r, g, b);
      r = r * (1 - lutMix) + lr * lutMix;
      g = g * (1 - lutMix) + lg * lutMix;
      b = b * (1 - lutMix) + lb * lutMix;
    }

    // Portrait Studio Lighting simulation (radial spatial grading)
    if (portraitLighting && portraitLighting !== 'naturel') {
      const x = idx % width;
      const y = (idx - x) / width;
      const dx = (x / width - 0.5) * 2;
      const dy = (y / height - 0.44) * 2;
      const dist = Math.sqrt(dx * dx * 1.15 + dy * dy * 0.82);

      if (portraitLighting === 'studio') {
        const lift = Math.max(0, 1 - dist * 0.9) * 0.14;
        const fall = Math.max(0, dist - 0.65) * 0.16;
        r += lift - fall;
        g += lift - fall;
        b += lift - fall;
      } else if (portraitLighting === 'contour') {
        const lumaC = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const c = (lumaC - 0.45) * 0.22;
        const edge = Math.max(0, dist - 0.45) * 0.52;
        r = r + c - edge;
        g = g + c - edge;
        b = b + c - edge;
      } else if (portraitLighting === 'scene') {
        const subjectMask = clamp((0.78 - dist) / 0.34, 0, 1);
        const bgFactor = 0.08 + subjectMask * 0.92;
        r *= bgFactor;
        g *= bgFactor;
        b *= bgFactor;
      }
    }

    // Vignette
    if (adjVignette > 0) {
      const x = idx % width;
      const y = (idx - x) / width;
      const dx = (x / width - 0.5) * 2;
      const dy = (y / height - 0.5) * 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const vig = clamp(1 - Math.pow(dist / 1.45, 2.2) * adjVignette * 0.95, 0.12, 1);
      r *= vig;
      g *= vig;
      b *= vig;
    }

    const rByte = clamp(Math.round(r * 255), 0, 255);
    const gByte = clamp(Math.round(g * 255), 0, 255);
    const bByte = clamp(Math.round(b * 255), 0, 255);

    pixels[p] = rByte;
    pixels[p + 1] = gByte;
    pixels[p + 2] = bByte;

    if (lumaCopy) {
      lumaCopy[idx] = Math.round(0.2126 * rByte + 0.7152 * gByte + 0.0722 * bByte);
    }
  }

  // Compute histogram BEFORE visual assist overlays (Peaking / Zebras) so scopes remain truthful
  const histogram = computeHistogram(pixels);

  // Overexposure Zebras (animated diagonal stripes)
  if (zebraThreshold > 0) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 4;
        const l01 = (0.2126 * pixels[p] + 0.7152 * pixels[p + 1] + 0.0722 * pixels[p + 2]) / 255;
        if (isOverexposedZebra(l01, zebraThreshold)) {
          const stripe = ((x + y + zebraPhase) >> 2) & 1;
          if (stripe === 0) {
            pixels[p] = Math.round(pixels[p] * 0.35 + 255 * 0.65);
            pixels[p + 1] = Math.round(pixels[p + 1] * 0.25 + 107 * 0.75);
            pixels[p + 2] = Math.round(pixels[p + 2] * 0.2);
          }
        }
      }
    }
  }

  // Real-time Sobel edge Focus Peaking
  if (focusPeaking && lumaCopy) {
    const [pr, pg, pb] = hexToRgb(focusPeakingColor);
    const threshold = 148;
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const i = row + x;
        const gx =
          -lumaCopy[i - width - 1] +
          lumaCopy[i - width + 1] -
          2 * lumaCopy[i - 1] +
          2 * lumaCopy[i + 1] -
          lumaCopy[i + width - 1] +
          lumaCopy[i + width + 1];
        const gy =
          -lumaCopy[i - width - 1] -
          2 * lumaCopy[i - width] -
          lumaCopy[i - width + 1] +
          lumaCopy[i + width - 1] +
          2 * lumaCopy[i + width] +
          lumaCopy[i + width + 1];
        const mag = Math.abs(gx) + Math.abs(gy);
        if (mag > threshold) {
          const strength = clamp((mag - threshold) / 140, 0.45, 0.92);
          const inv = 1 - strength;
          const p = i * 4;
          pixels[p] = Math.round(pixels[p] * inv + pr * strength);
          pixels[p + 1] = Math.round(pixels[p + 1] * inv + pg * strength);
          pixels[p + 2] = Math.round(pixels[p + 2] * inv + pb * strength);
        }
      }
    }
  }

  return histogram;
}
