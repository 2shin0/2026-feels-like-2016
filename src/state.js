import { disposePhotos, loadLocalPhoto } from './photos.js';

// Fixed slots and a single decoder prevent month shifts and parallel decoding
// of large originals. Every month invalidates only its own pending work.
export function createPhotoState({ decode = loadLocalPhoto } = {}) {
  const slots = Array.from({ length: 12 }, () => ({ photo: null, loading: false, error: null, errorKey: null, version: 0 }));
  const listeners = new Set();
  let queue = [];
  let active;
  let draining = false;
  let disposed = false;
  let locked = false;

  function slotAt(index) {
    if (!Number.isInteger(index) || index < 0 || index >= 12) throw new RangeError('월 번호가 올바르지 않습니다.');
    if (disposed) throw new Error('사진 선택이 종료되었습니다.');
    if (locked) throw new Error('영상 생성 중에는 사진을 바꿀 수 없습니다.');
    return slots[index];
  }
  function notify(event) {
    for (const listener of listeners) listener(event);
  }
  function clearPhotos() {
    for (const slot of slots) {
      if (slot.photo) disposePhotos([slot.photo]);
      slot.photo = null;
      slot.loading = false;
      slot.error = null;
      slot.errorKey = null;
    }
  }
  function invalidate(index, reason) {
    slots[index].version++;
    if (active?.index === index) active.controller.abort();
    queue = queue.filter(task => {
      if (task.index !== index) return true;
      task.resolve(reason);
      return false;
    });
  }
  async function drain() {
    if (draining) return;
    draining = true;
    try {
      while (!disposed && queue.length) {
        const task = queue.shift();
        const slot = slots[task.index];
        const controller = new AbortController();
        active = { index: task.index, controller };
        let photo;
        let error;
        try {
          photo = await decode(task.file, { signal: controller.signal });
          if (!photo || photo.width <= 0 || photo.height <= 0) throw new Error('사진을 읽을 수 없습니다. 다른 사진을 선택해 주세요.');
        } catch (failure) {
          error = failure;
        }
        active = undefined;
        if (disposed || slot.version !== task.version) {
          if (photo) disposePhotos([photo]);
          task.resolve('superseded');
          continue;
        }
        slot.loading = false;
        if (error) {
          if (photo) disposePhotos([photo]);
          slot.error = error.message || '사진을 읽을 수 없습니다. 다른 사진을 선택해 주세요.';
          slot.errorKey = error.messageKey || 'error.photoDecode';
          task.resolve('error');
          notify({ type: 'error', index: task.index });
        } else {
          const previous = slot.photo;
          slot.photo = photo;
          slot.error = null;
          slot.errorKey = null;
          if (previous && previous !== photo) disposePhotos([previous]);
          task.resolve('selected');
          notify({ type: 'selected', index: task.index });
        }
      }
    } finally {
      draining = false;
    }
  }

  return {
    get photos() { return slots.map(slot => slot.photo); },
    get slots() { return slots.map(({ photo, loading, error, errorKey }) => ({ photo, loading, error, errorKey })); },
    get count() { return slots.filter(slot => slot.photo).length; },
    get pending() { return slots.filter(slot => slot.loading).length; },
    get complete() { return this.count === 12 && this.pending === 0; },
    get locked() { return locked; },
    acquireExportPhotos() {
      if (disposed || locked) throw new Error('지금은 영상을 만들 수 없습니다.');
      if (!this.complete) throw new Error('1~12월 사진을 모두 선택하고 불러오기가 끝날 때까지 기다려 주세요.');
      locked = true;
      let released = false;
      return {
        photos: slots.map(slot => slot.photo),
        release() {
          if (released) return;
          released = true;
          locked = false;
          // An encoder may still be reading the canvases when a page or HMR
          // cleanup starts. Release pixels only after that encoder has stopped.
          if (disposed) clearPhotos();
        },
      };
    },
    subscribe(listener) {
      if (disposed) throw new Error('사진 선택이 종료되었습니다.');
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    select(index, file) {
      const slot = slotAt(index);
      invalidate(index, 'superseded');
      slot.loading = true;
      slot.error = null;
      slot.errorKey = null;
      const pending = new Promise(resolve => queue.push({ index, file, version: slot.version, resolve }));
      notify({ type: 'loading', index });
      void drain();
      return pending;
    },
    remove(index) {
      const slot = slotAt(index);
      invalidate(index, 'removed');
      const previous = slot.photo;
      slot.photo = null;
      slot.loading = false;
      slot.error = null;
      slot.errorKey = null;
      if (previous) disposePhotos([previous]);
      notify({ type: 'removed', index });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      active?.controller.abort();
      for (const task of queue) task.resolve('disposed');
      queue = [];
      if (!locked) clearPhotos();
      listeners.clear();
    },
  };
}
