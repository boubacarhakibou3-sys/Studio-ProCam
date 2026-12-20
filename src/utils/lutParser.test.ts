import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_LUTS, parseCubeLut, sampleLut3D } from './lutParser';

const IDENTITY_CUBE_2X2 = `
TITLE "Identity Test"
LUT_3D_SIZE 2
DOMAIN_MIN 0.0 0.0 0.0
DOMAIN_MAX 1.0 1.0 1.0
0.0 0.0 0.0
1.0 0.0 0.0
0.0 1.0 0.0
1.0 1.0 0.0
0.0 0.0 1.0
1.0 0.0 1.0
0.0 1.0 1.0
1.0 1.0 1.0
`;

test('parseCubeLut parses title, size, and entries', () => {
  const lut = parseCubeLut(IDENTITY_CUBE_2X2);
  assert.equal(lut.name, 'Identity Test');
  assert.equal(lut.size, 2);
  assert.equal(lut.data.length, 24);
  assert.equal(lut.isCustom, true);
});

test('sampleLut3D interpolates identity LUT accurately', () => {
  const lut = parseCubeLut(IDENTITY_CUBE_2X2);
  const [r, g, b] = sampleLut3D(lut, 0.25, 0.5, 0.75);
  assert.ok(Math.abs(r - 0.25) < 1e-6);
  assert.ok(Math.abs(g - 0.5) < 1e-6);
  assert.ok(Math.abs(b - 0.75) < 1e-6);
});

test('parseCubeLut rejects missing LUT_3D_SIZE or truncated file', () => {
  assert.throws(() => parseCubeLut('TITLE "Broken"\n0 0 0'), /invalide/i);
  assert.throws(() => parseCubeLut('LUT_3D_SIZE 2\n0 0 0\n1 1 1'), /incomplet/i);
});

test('builtin LUTs are valid 3D cubes', () => {
  assert.ok(BUILTIN_LUTS.length >= 5);
  for (const lut of BUILTIN_LUTS) {
    assert.equal(lut.data.length, lut.size * lut.size * lut.size * 3);
    const [r, g, b] = sampleLut3D(lut, 0.5, 0.5, 0.5);
    assert.ok(r >= 0 && r <= 1);
    assert.ok(g >= 0 && g <= 1);
    assert.ok(b >= 0 && b <= 1);
  }
});
