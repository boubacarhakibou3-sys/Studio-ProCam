import test from 'node:test';
import assert from 'node:assert/strict';
import {
  apertureToBokehRadiusPx,
  computeStyleColorMatrix,
  estimateRemainingRecordingMinutes,
  focusDistanceLabel,
  formatFileSize,
  formatTimecode,
  kelvinToRgbMultiplier,
  shutterAngleToSpeed,
  shutterSpeedToAngle,
  zoomToFocalLengthMm,
} from './cameraMath';

test('shutter angle converts to speed accurately for 180 deg at 24fps', () => {
  assert.equal(shutterAngleToSpeed(180, 24), 48);
  assert.equal(shutterAngleToSpeed(90, 24), 96);
  assert.equal(shutterAngleToSpeed(180, 60), 120);
});

test('shutter speed converts back to shutter angle accurately', () => {
  assert.equal(shutterSpeedToAngle(48, 24), 180);
  assert.equal(shutterSpeedToAngle(100, 25), 90);
});

test('formatTimecode renders HH:MM:SS:FF with zero padding', () => {
  assert.equal(formatTimecode(0, 24), '00:00:00:00');
  assert.equal(formatTimecode(3661.5, 24), '01:01:01:12');
  assert.equal(formatTimecode(65.25, 30), '00:01:05:07');
});

test('apertureToBokehRadiusPx decreases monotonically from f/1.4 to f/16', () => {
  const wide = apertureToBokehRadiusPx(1.4);
  const mid = apertureToBokehRadiusPx(4.0);
  const tight = apertureToBokehRadiusPx(16);
  assert.ok(wide > mid);
  assert.ok(mid > tight);
  assert.equal(tight, 0);
});

test('zoomToFocalLengthMm matches standard mobile optics', () => {
  assert.equal(zoomToFocalLengthMm(0.5), 13);
  assert.equal(zoomToFocalLengthMm(1), 24);
  assert.equal(zoomToFocalLengthMm(2), 48);
  assert.equal(zoomToFocalLengthMm(5), 120);
});

test('focusDistanceLabel formats cm, m, and infinity', () => {
  assert.equal(focusDistanceLabel(0), '12 cm');
  assert.equal(focusDistanceLabel(0.5), '1.1 m');
  assert.equal(focusDistanceLabel(1), '∞');
});

test('kelvinToRgbMultiplier shifts warm vs cool around 5600K', () => {
  const [rD, gD, bD] = kelvinToRgbMultiplier(5600, 0);
  assert.equal(rD, 1);
  assert.equal(gD, 1);
  assert.equal(bD, 1);

  const [rWarm, , bWarm] = kelvinToRgbMultiplier(8500, 0);
  assert.ok(rWarm > 1 && bWarm < 1);

  const [rCool, , bCool] = kelvinToRgbMultiplier(3200, 0);
  assert.ok(rCool < 1 && bCool > 1);
});

test('computeStyleColorMatrix reflects Ton and Chaleur axes', () => {
  const rich = computeStyleColorMatrix({ presetId: 'contraste-riche', tone: -50, warmth: 40 });
  assert.ok(rich.contrast > 1);
  assert.ok(rich.warmthR > 1 && rich.warmthB < 1);
});

test('estimateRemainingRecordingMinutes scales down for ProRes 4K', () => {
  const h264 = estimateRemainingRecordingMinutes(128, '1080p', 'H.264', 24, 'Rec.709');
  const prores = estimateRemainingRecordingMinutes(128, '4K', 'ProRes 422', 60, 'Log');
  assert.ok(h264 > prores * 5);
});

test('formatFileSize formats bytes to Mo/Go in French', () => {
  assert.equal(formatFileSize(512), '512 o');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.0 Mo');
  assert.equal(formatFileSize(1.5 * 1024 * 1024 * 1024), '1.50 Go');
});
