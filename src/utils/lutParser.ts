import { Lut3D } from '../types/camera';
import { clamp } from './cameraMath';

export function parseCubeLut(text: string, id = `custom-${Date.now()}`): Lut3D {
  const lines = text.split(/\r?\n/);
  let title = 'LUT Importée';
  let size = 0;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  const values: number[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (line.startsWith('TITLE')) {
      const match = line.match(/TITLE\s+"?([^"]+)"?/i);
      if (match && match[1]) title = match[1].trim();
      continue;
    }

    if (line.startsWith('LUT_3D_SIZE')) {
      const parts = line.split(/\s+/);
      size = parseInt(parts[1] || '0', 10);
      continue;
    }

    if (line.startsWith('DOMAIN_MIN')) {
      const parts = line.split(/\s+/).slice(1).map(Number);
      if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
        domainMin = [parts[0], parts[1], parts[2]];
      }
      continue;
    }

    if (line.startsWith('DOMAIN_MAX')) {
      const parts = line.split(/\s+/).slice(1).map(Number);
      if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
        domainMax = [parts[0], parts[1], parts[2]];
      }
      continue;
    }

    if (/^[A-Z_]+/.test(line)) {
      continue;
    }

    const nums = line.split(/\s+/).map(Number);
    if (nums.length >= 3 && Number.isFinite(nums[0]) && Number.isFinite(nums[1]) && Number.isFinite(nums[2])) {
      values.push(clamp(nums[0], 0, 1), clamp(nums[1], 0, 1), clamp(nums[2], 0, 1));
    }
  }

  if (size < 2 || size > 65) {
    throw new Error('Fichier .cube invalide : taille LUT_3D_SIZE manquante ou hors plage (2-65).');
  }

  const expectedLength = size * size * size * 3;
  if (values.length < expectedLength) {
    throw new Error(
      `Fichier .cube incomplet : ${values.length / 3} entrées trouvées, ${size * size * size} attendues.`
    );
  }

  return {
    id,
    name: title,
    description: `LUT 3D personnalisée (${size}³)`,
    size,
    domainMin,
    domainMax,
    data: new Float32Array(values.slice(0, expectedLength)),
    isCustom: true,
  };
}

export function sampleLut3D(
  lut: Lut3D,
  rIn: number,
  gIn: number,
  bIn: number
): [number, number, number] {
  const n = lut.size;
  const maxIdx = n - 1;

  const nr = clamp((rIn - lut.domainMin[0]) / (lut.domainMax[0] - lut.domainMin[0] || 1), 0, 1) * maxIdx;
  const ng = clamp((gIn - lut.domainMin[1]) / (lut.domainMax[1] - lut.domainMin[1] || 1), 0, 1) * maxIdx;
  const nb = clamp((bIn - lut.domainMin[2]) / (lut.domainMax[2] - lut.domainMin[2] || 1), 0, 1) * maxIdx;

  const r0 = Math.floor(nr);
  const g0 = Math.floor(ng);
  const b0 = Math.floor(nb);
  const r1 = Math.min(maxIdx, r0 + 1);
  const g1 = Math.min(maxIdx, g0 + 1);
  const b1 = Math.min(maxIdx, b0 + 1);

  const fr = nr - r0;
  const fg = ng - g0;
  const fb = nb - b0;

  const idx = (ri: number, gi: number, bi: number) => (bi * n * n + gi * n + ri) * 3;
  const d = lut.data;

  const i000 = idx(r0, g0, b0);
  const i100 = idx(r1, g0, b0);
  const i010 = idx(r0, g1, b0);
  const i110 = idx(r1, g1, b0);
  const i001 = idx(r0, g0, b1);
  const i101 = idx(r1, g0, b1);
  const i011 = idx(r0, g1, b1);
  const i111 = idx(r1, g1, b1);

  const interp = (ch: number) => {
    const c00 = d[i000 + ch] * (1 - fr) + d[i100 + ch] * fr;
    const c10 = d[i010 + ch] * (1 - fr) + d[i110 + ch] * fr;
    const c01 = d[i001 + ch] * (1 - fr) + d[i101 + ch] * fr;
    const c11 = d[i011 + ch] * (1 - fr) + d[i111 + ch] * fr;
    const c0 = c00 * (1 - fg) + c10 * fg;
    const c1 = c01 * (1 - fg) + c11 * fg;
    return c0 * (1 - fb) + c1 * fb;
  };

  return [interp(0), interp(1), interp(2)];
}

function buildProceduralLut(
  id: string,
  name: string,
  description: string,
  transform: (r: number, g: number, b: number) => [number, number, number],
  size = 9
): Lut3D {
  const data = new Float32Array(size * size * size * 3);
  let ptr = 0;
  for (let bi = 0; bi < size; bi++) {
    const b = bi / (size - 1);
    for (let gi = 0; gi < size; gi++) {
      const g = gi / (size - 1);
      for (let ri = 0; ri < size; ri++) {
        const r = ri / (size - 1);
        const [ro, go, bo] = transform(r, g, b);
        data[ptr++] = clamp(ro, 0, 1);
        data[ptr++] = clamp(go, 0, 1);
        data[ptr++] = clamp(bo, 0, 1);
      }
    }
  }
  return {
    id,
    name,
    description,
    size,
    domainMin: [0, 0, 0],
    domainMax: [1, 1, 1],
    data,
  };
}

function sCurve(v: number, strength: number): number {
  return clamp(v + strength * Math.sin(v * Math.PI * 2 - Math.PI) * 0.14, 0, 1);
}

export const BUILTIN_LUTS: Lut3D[] = [
  buildProceduralLut(
    'kodak-2383',
    'Kodak 2383 Film',
    'Contraste pellicule chaud, ombres émeraude subtiles et hautes lumières crémeuses.',
    (r, g, b) => {
      const sr = sCurve(r, 1.05);
      const sg = sCurve(g, 1.0);
      const sb = sCurve(b, 0.95);
      const luma = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
      const warmHi = Math.max(0, luma - 0.5) * 0.18;
      const coolSh = Math.max(0, 0.45 - luma) * 0.14;
      return [
        sr * 1.03 + warmHi * 0.9 - coolSh * 0.4,
        sg * 1.01 + warmHi * 0.4 + coolSh * 0.18,
        sb * 0.94 - warmHi * 0.5 + coolSh * 0.55,
      ];
    }
  ),
  buildProceduralLut(
    'teal-orange',
    'Cinéma Teal & Orange',
    'Séparation chromatique blockbuster entre tons chair ambrés et ombres bleu-canard.',
    (r, g, b) => {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const shadowWeight = 1 - Math.min(1, luma * 1.6);
      const highlightWeight = Math.max(0, (luma - 0.35) / 0.65);
      return [
        sCurve(r, 1.1) - shadowWeight * 0.12 + highlightWeight * 0.14,
        sCurve(g, 1.0) + shadowWeight * 0.04 + highlightWeight * 0.03,
        sCurve(b, 1.05) + shadowWeight * 0.15 - highlightWeight * 0.14,
      ];
    }
  ),
  buildProceduralLut(
    'log-rec709',
    'Log vers Rec.709',
    'Restaure le contraste et la saturation à partir d’un flux logarithmique plat.',
    (r, g, b) => {
      const lift = (v: number) => clamp((v - 0.12) / 0.78, 0, 1);
      const cr = sCurve(lift(r), 1.35);
      const cg = sCurve(lift(g), 1.35);
      const cb = sCurve(lift(b), 1.35);
      const luma = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
      const sat = 1.28;
      return [luma + (cr - luma) * sat, luma + (cg - luma) * sat, luma + (cb - luma) * sat];
    }
  ),
  buildProceduralLut(
    'bleach-bypass',
    'Bleach Bypass',
    'Rendu argentique désaturé à haut contraste pour séquences dramatiques.',
    (r, g, b) => {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const sr = sCurve(luma + (r - luma) * 0.42, 1.65);
      const sg = sCurve(luma + (g - luma) * 0.42, 1.65);
      const sb = sCurve(luma + (b - luma) * 0.45, 1.65);
      return [sr * 0.96, sg * 0.97, sb * 1.01];
    }
  ),
  buildProceduralLut(
    'noir-tri-x',
    'Monochrome Tri-X',
    'Noir et blanc profond inspiré de la pellicule 400 ISO à noirs veloutés.',
    (r, g, b) => {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const mono = sCurve(clamp(luma * 1.06 - 0.03, 0, 1), 1.45);
      return [mono, mono * 0.995, mono * 0.985];
    }
  ),
];
