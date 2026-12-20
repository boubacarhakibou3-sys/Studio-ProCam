import test from 'node:test';
import assert from 'node:assert/strict';
import { applyImagePipeline, computeHistogram, isOverexposedZebra } from './imagePipeline';
import { DEFAULT_ADJUSTMENTS } from './cameraMath';

test('isOverexposedZebra respects 0, 70, 90, and 100 thresholds', () => {
  assert.equal(isOverexposedZebra(1.0, 0), false);
  assert.equal(isOverexposedZebra(0.69, 70), false);
  assert.equal(isOverexposedZebra(0.75, 70), true);
  assert.equal(isOverexposedZebra(0.89, 90), false);
  assert.equal(isOverexposedZebra(0.92, 90), true);
  assert.equal(isOverexposedZebra(0.99, 100), false);
  assert.equal(isOverexposedZebra(1.0, 100), true);
});

test('computeHistogram returns 256-bin arrays matching luminance', () => {
  const data = new Uint8ClampedArray([
    0, 0, 0, 255,
    0, 0, 0, 255,
    255, 255, 255, 255,
    255, 255, 255, 255,
  ]);
  const hist = computeHistogram(data);
  assert.equal(hist.r.length, 256);
  assert.equal(hist.luma[0], 1);
  assert.equal(hist.luma[255], 1);
});

test('applyImagePipeline boosts exposure and modifies pixels in place', () => {
  const pixels = new Uint8ClampedArray(4 * 4 * 4).fill(100);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;

  applyImagePipeline(pixels, {
    width: 4,
    height: 4,
    exposureEv: 1.0,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
  });

  assert.ok(pixels[0] > 180);
});

test('applyImagePipeline activates Sobel focus peaking on sharp edge', () => {
  const width = 6;
  const height = 6;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const val = x < 3 ? 0 : 255;
      const p = (y * width + x) * 4;
      pixels[p] = val;
      pixels[p + 1] = val;
      pixels[p + 2] = val;
      pixels[p + 3] = 255;
    }
  }

  applyImagePipeline(pixels, {
    width,
    height,
    focusPeaking: true,
    focusPeakingColor: '#30d158',
  });

  // Pixel at x=2, y=2 sits right on the vertical contrast edge -> smoothly blended with green (#30d158)
  const edgeIdx = (2 * width + 2) * 4;
  assert.ok(pixels[edgeIdx + 1] > 180, `Expected strong green edge highlight, got ${pixels[edgeIdx + 1]}`);
  assert.ok(pixels[edgeIdx + 1] > pixels[edgeIdx] * 3);
  assert.ok(pixels[edgeIdx + 1] > pixels[edgeIdx + 2] * 2);
});
