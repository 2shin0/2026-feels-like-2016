import { applyPhotoLook } from './photo-look.js';
import { uiError } from './i18n.js';

// In-memory canvases only. No uploads, storage APIs, or retained object URLs.
export function disposePhotos(photos) {
  for (const photo of photos) {
    if (photo) { photo.width = 0; photo.height = 0; }
  }
}

function abortError() { return new DOMException('사진 불러오기를 취소했습니다.', 'AbortError'); }

export function createPhotoDecoder({
  makeImage = () => new Image(),
  makeCanvas = () => document.createElement('canvas'),
  createUrl = file => URL.createObjectURL(file),
  revokeUrl = url => URL.revokeObjectURL(url),
  stylePhoto = applyPhotoLook,
} = {}) {
  return async function decode(file, { signal } = {}) {
    if (signal?.aborted) throw abortError();
    if (!file || file.size === 0 || file.type && !file.type.startsWith('image/')) {
      throw uiError('error.photoFile');
    }
    const url = createUrl(file);
    let image;
    let local;
    try {
      image = makeImage();
      await new Promise((resolve, reject) => {
        let settled = false;
        function finish(error) {
          if (settled) return;
          settled = true;
          image.onload = image.onerror = null;
          signal?.removeEventListener('abort', onAbort);
          if (error) reject(error); else resolve();
        }
        function onAbort() { finish(abortError()); }
        image.onload = () => finish();
        image.onerror = () => finish(uiError('error.photoDecode'));
        signal?.addEventListener('abort', onAbort, { once: true });
        if (signal?.aborted) { onAbort(); return; }
        try { image.src = url; } catch (error) { finish(error); }
      });
      if (signal?.aborted) throw abortError();
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        throw uiError('error.photoSize');
      }
      const scale = Math.min(1, 1920 / Math.max(width, height));
      local = makeCanvas();
      local.width = Math.max(1, Math.round(width * scale));
      local.height = Math.max(1, Math.round(height * scale));
      const context = local.getContext('2d');
      if (!context) throw uiError('error.photoCanvas');
      context.drawImage(image, 0, 0, local.width, local.height);
      await stylePhoto(local, { signal });
      if (signal?.aborted) throw abortError();
      return local;
    } catch (error) {
      if (local) disposePhotos([local]);
      throw error;
    } finally {
      if (image) {
        image.onload = image.onerror = null;
        image.removeAttribute('src');
      }
      revokeUrl(url);
    }
  };
}

export const loadLocalPhoto = createPhotoDecoder();
