// A subtle interpretation of older phone photos, not a calibrated device LUT.
// Photo pixels only; the interface, titles and transitions are drawn separately.
export const PHOTO_LOOK = Object.freeze({
  contrast: .96,
  saturation: .94,
  // Tiny 8-bit channel offsets add warmth without a darkening overlay.
  tint: Object.freeze([2, .5, -1.5]),
  grain: 1.25,
  seed: 20162026,
});

const processed = new WeakSet();
const CHUNK_BYTES = 262144 * 4;

function throwIfAborted(signal) {
  if (signal?.aborted) throw new DOMException('사진 불러오기를 취소했습니다.', 'AbortError');
}

// Return the noise state so chunking cannot change the resulting pixels.
// This repeatable, monochrome grain is baked once; it never flickers per frame.
export function tonePhotoPixels(pixels, from = 0, to = pixels.length, seed = PHOTO_LOOK.seed) {
  for (let offset = from; offset < to; offset += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    if (pixels[offset + 3] === 0) continue;
    const red = pixels[offset];
    const green = pixels[offset + 1];
    const blue = pixels[offset + 2];
    const luminance = .2126 * red + .7152 * green + .0722 * blue;
    const grain = ((seed >>> 16) / 65535 * 2 - 1) * PHOTO_LOOK.grain;
    for (let channel = 0; channel < 3; channel++) {
      const saturated = luminance + (pixels[offset + channel] - luminance) * PHOTO_LOOK.saturation;
      pixels[offset + channel] = (saturated - 127.5) * PHOTO_LOOK.contrast + 127.5 + grain + PHOTO_LOOK.tint[channel];
    }
  }
  return seed;
}

export async function applyPhotoLook(canvas, {
  signal,
  yieldTask = () => new Promise(resolve => setTimeout(resolve, 0)),
} = {}) {
  throwIfAborted(signal);
  if (processed.has(canvas)) return canvas;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('사진 색감을 처리할 수 없습니다. 다른 사진을 선택해 주세요.');
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  let seed = PHOTO_LOOK.seed;
  for (let start = 0; start < image.data.length; start += CHUNK_BYTES) {
    throwIfAborted(signal);
    seed = tonePhotoPixels(image.data, start, Math.min(start + CHUNK_BYTES, image.data.length), seed);
    if (start + CHUNK_BYTES < image.data.length) await yieldTask();
  }
  throwIfAborted(signal);
  context.putImageData(image, 0, 0);
  processed.add(canvas);
  return canvas;
}
