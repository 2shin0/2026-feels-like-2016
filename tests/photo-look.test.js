import assert from 'node:assert/strict';
import test from 'node:test';
import { applyPhotoLook, tonePhotoPixels } from '../src/photo-look.js';

function canvasFor(source) {
  let pixels = new Uint8ClampedArray(source);
  let writes = 0;
  const canvas = {
    width: source.length / 4, height: 1,
    getContext: () => ({
      getImageData: () => ({ data: new Uint8ClampedArray(pixels) }),
      putImageData: image => { writes++; pixels = new Uint8ClampedArray(image.data); },
    }),
  };
  return { canvas, get pixels() { return pixels; }, get writes() { return writes; } };
}

test('photo look softly reduces contrast and saturation with only a faint warm cast', () => {
  const pixels = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 128, 128, 128, 255, 200, 60, 40, 255]);
  tonePhotoPixels(pixels);
  assert.ok(pixels[0] >= 5 && pixels[0] <= 9);
  assert.ok(pixels[4] >= 250 && pixels[4] <= 254);
  assert.ok(Math.abs(pixels[8] - 128) <= 4);
  for (const start of [0, 4, 8]) {
    assert.ok(pixels[start] > pixels[start + 1]);
    assert.ok(pixels[start + 1] > pixels[start + 2]);
    assert.ok(pixels[start] - pixels[start + 2] <= 4, 'Warmth must stay subtle across shadows, midtones and highlights.');
  }
  const chroma = Math.max(...pixels.slice(12, 15)) - Math.min(...pixels.slice(12, 15));
  assert.ok(chroma < 160 && chroma > 140);
});

test('grain stays tiny and repeatable over a fixed warm tint', () => {
  const source = new Uint8ClampedArray(400);
  for (let i = 0; i < source.length; i += 4) source.set([128, 128, 128, 255], i);
  const first = new Uint8ClampedArray(source);
  const second = new Uint8ClampedArray(source);
  tonePhotoPixels(first);
  tonePhotoPixels(second);
  assert.deepEqual(first, second);
  const shades = new Set();
  for (let i = 0; i < first.length; i += 4) {
    shades.add(first[i]);
    assert.ok(first[i] - first[i + 1] >= 1 && first[i] - first[i + 1] <= 2);
    assert.ok(first[i] - first[i + 2] >= 3 && first[i] - first[i + 2] <= 4);
    assert.ok(Math.abs(first[i] - 130) <= 2);
  }
  assert.ok(shades.size > 1);
});

test('photo look preserves alpha and leaves fully transparent pixels untouched', () => {
  const pixels = new Uint8ClampedArray([10, 20, 30, 0, 80, 100, 120, 128]);
  tonePhotoPixels(pixels);
  assert.deepEqual(Array.from(pixels.slice(0, 4)), [10, 20, 30, 0]);
  assert.equal(pixels[7], 128);
});

test('chunk boundaries cannot change the style or its noise pattern', () => {
  const source = new Uint8ClampedArray(80);
  for (let i = 0; i < source.length; i++) source[i] = i * 31 % 256;
  const single = new Uint8ClampedArray(source);
  const chunked = new Uint8ClampedArray(source);
  tonePhotoPixels(single);
  const seed = tonePhotoPixels(chunked, 0, 36);
  tonePhotoPixels(chunked, 36, chunked.length, seed);
  assert.deepEqual(single, chunked);
});

test('reusing a styled photo never stacks the effect or allocates another result', async () => {
  const run = canvasFor([100, 120, 140, 255]);
  assert.equal(await applyPhotoLook(run.canvas), run.canvas);
  const first = new Uint8ClampedArray(run.pixels);
  assert.equal(await applyPhotoLook(run.canvas), run.canvas);
  assert.equal(run.writes, 1);
  assert.deepEqual(run.pixels, first);
});

test('canceling between chunks leaves the source canvas intact and allows a retry', async () => {
  const source = new Uint8ClampedArray((262144 + 1) * 4);
  for (let i = 0; i < source.length; i += 4) source.set([100, 120, 140, 255], i);
  const run = canvasFor(source);
  const controller = new AbortController();
  await assert.rejects(applyPhotoLook(run.canvas, {
    signal: controller.signal,
    yieldTask: async () => controller.abort(),
  }), { name: 'AbortError' });
  assert.equal(run.writes, 0);
  assert.deepEqual(run.pixels, source);
  await applyPhotoLook(run.canvas, { yieldTask: async () => {} });
  assert.equal(run.writes, 1);
});
