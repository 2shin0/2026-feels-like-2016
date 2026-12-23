import assert from 'node:assert/strict';
import test from 'node:test';
import { createPhotoDecoder } from '../src/photos.js';

function harness({ width = 4000, height = 3000, fail = false, stall = false, drawFails = false, stylePhoto = async () => {} } = {}) {
  const events = [];
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ drawImage() { if (drawFails) throw new Error('canvas full'); } }),
  };
  const image = {
    naturalWidth: width, naturalHeight: height,
    set src(value) {
      events.push(['src', value]);
      if (!stall) queueMicrotask(() => { if (fail) this.onerror?.(); else this.onload?.(); });
    },
    removeAttribute(name) { events.push(['remove', name]); },
  };
  const decode = createPhotoDecoder({
    makeImage: () => image,
    makeCanvas: () => canvas,
    createUrl: () => { events.push(['create']); return 'blob:local-photo'; },
    revokeUrl: value => events.push(['revoke', value]),
    stylePhoto,
  });
  return { decode, canvas, events, image };
}
const file = { type: 'image/jpeg', size: 100 };

test('decoder downsizes large originals and releases its object URL and image source', async () => {
  const run = harness();
  const canvas = await run.decode(file);
  assert.equal(canvas.width, 1920);
  assert.equal(canvas.height, 1440);
  assert.deepEqual(run.events.at(-1), ['revoke', 'blob:local-photo']);
  assert.ok(run.events.some(([event]) => event === 'remove'));
  assert.equal(run.image.onload, null);
  assert.equal(run.image.onerror, null);
});

test('small images are not enlarged and files without a MIME hint may still decode', async () => {
  const run = harness({ width: 300, height: 200 });
  await run.decode({ type: '', size: 100 });
  assert.equal(run.canvas.width, 300);
  assert.equal(run.canvas.height, 200);
});

test('empty or non-image files fail before allocating an object URL', async () => {
  const run = harness();
  await assert.rejects(run.decode({ size: 0, type: 'image/png' }), /사진 파일/);
  await assert.rejects(run.decode({ size: 100, type: 'application/pdf' }), /사진 파일/);
  assert.equal(run.events.length, 0);
});

test('decode errors and invalid dimensions release object URLs', async () => {
  for (const options of [{ fail: true }, { width: 0 }, { height: NaN }]) {
    const run = harness(options);
    await assert.rejects(run.decode(file));
    assert.deepEqual(run.events.at(-1), ['revoke', 'blob:local-photo']);
  }
});

test('aborting a stalled image load settles immediately and releases resources', async () => {
  const run = harness({ stall: true });
  const controller = new AbortController();
  const pending = run.decode(file, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.deepEqual(run.events.at(-1), ['revoke', 'blob:local-photo']);
  assert.equal(run.image.onload, null);
  assert.equal(run.image.onerror, null);
});

test('already aborted loads never allocate and draw failures clear partial canvases', async () => {
  const run = harness({ drawFails: true });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(run.decode(file, { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(run.events.length, 0);
  await assert.rejects(run.decode(file), /canvas full/);
  assert.equal(run.canvas.width, 0);
  assert.equal(run.canvas.height, 0);
  assert.deepEqual(run.events.at(-1), ['revoke', 'blob:local-photo']);
});

test('a decoded photo is published only after its one-time color processing completes', async () => {
  let finishStyle;
  let calls = 0;
  const ready = new Promise(resolve => { finishStyle = resolve; });
  const run = harness({ stylePhoto: async canvas => {
    calls++;
    assert.equal(canvas.width, 1920);
    await ready;
  } });
  let published = false;
  const pending = run.decode(file).then(photo => { published = true; return photo; });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(calls, 1);
  assert.equal(published, false);
  finishStyle();
  assert.equal(await pending, run.canvas);
  assert.equal(published, true);
});

test('color processing failures release the partial photo and object URL', async () => {
  const run = harness({ stylePhoto: async () => { throw new Error('style failed'); } });
  await assert.rejects(run.decode(file), /style failed/);
  assert.equal(run.canvas.width, 0);
  assert.equal(run.canvas.height, 0);
  assert.deepEqual(run.events.at(-1), ['revoke', 'blob:local-photo']);
});
