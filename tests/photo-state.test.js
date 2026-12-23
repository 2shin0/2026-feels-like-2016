import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { createPhotoState } from '../src/state.js';

const photo = () => ({ width: 800, height: 600 });

function controlled() {
  const calls = [];
  const state = createPhotoState({ decode: (file, { signal }) => new Promise((resolve, reject) => {
    // Deliberately ignore cancellation to exercise late/stale results too.
    calls.push({ file, signal, resolve, reject });
  }) });
  return { state, calls };
}

test('month slots remain fixed across out-of-order selection and removal', async () => {
  const state = createPhotoState({ decode: async value => value });
  const december = photo();
  const january = photo();
  await state.select(11, december);
  await state.select(0, january);
  assert.equal(state.photos.length, 12);
  assert.equal(state.photos[0], january);
  assert.equal(state.photos[11], december);
  assert.equal(state.photos[1], null);
  state.remove(0);
  assert.equal(january.width, 0);
  assert.equal(state.photos[11], december);
  assert.equal(december.width, 800);
  assert.equal(state.count, 1);
  state.dispose();
});

test('successful replacement releases only the replaced photo', async () => {
  const state = createPhotoState({ decode: async value => value });
  const original = photo();
  const other = photo();
  const replacement = photo();
  await state.select(3, original);
  await state.select(7, other);
  await state.select(3, replacement);
  assert.equal(original.width, 0);
  assert.equal(state.photos[3], replacement);
  assert.equal(state.photos[7], other);
  assert.equal(other.width, 800);
  assert.equal(state.count, 2);
  state.dispose();
});

test('failed replacement preserves the last good photo and can be retried', async () => {
  const state = createPhotoState({ decode: async value => {
    if (value === 'bad') throw new Error('unsupported image');
    return value;
  } });
  const original = photo();
  await state.select(4, original);
  assert.equal(await state.select(4, 'bad'), 'error');
  assert.equal(state.photos[4], original);
  assert.equal(original.width, 800);
  assert.equal(state.slots[4].error, 'unsupported image');
  assert.equal(state.pending, 0);
  const replacement = photo();
  await state.select(4, replacement);
  assert.equal(state.slots[4].error, null);
  assert.equal(original.width, 0);
  state.dispose();
});

test('all twelve selections decode serially and readiness waits for the last one', async () => {
  let inFlight = 0;
  let peak = 0;
  const state = createPhotoState({ decode: async value => {
    inFlight++;
    peak = Math.max(peak, inFlight);
    await setImmediate();
    inFlight--;
    return value;
  } });
  const jobs = Array.from({ length: 12 }, (_, index) => state.select(index, photo()));
  assert.equal(state.pending, 12);
  assert.equal(state.complete, false);
  await Promise.all(jobs);
  assert.equal(peak, 1);
  assert.equal(state.pending, 0);
  assert.equal(state.count, 12);
  assert.equal(state.complete, true);
  state.remove(6);
  assert.equal(state.complete, false);
  state.dispose();
});

test('a late decode cannot overwrite a newer selection for the same month', async () => {
  const { state, calls } = controlled();
  const first = state.select(2, 'first');
  const second = state.select(2, 'second');
  assert.equal(calls[0].signal.aborted, true);
  const stale = photo();
  calls[0].resolve(stale);
  assert.equal(await first, 'superseded');
  await setImmediate();
  assert.equal(stale.width, 0);
  const current = photo();
  calls[1].resolve(current);
  await second;
  assert.equal(state.photos[2], current);
  assert.equal(state.count, 1);
  state.dispose();
});

test('removing a loading photo clears it and discards any late result', async () => {
  const { state, calls } = controlled();
  const job = state.select(5, 'photo');
  state.remove(5);
  assert.equal(calls[0].signal.aborted, true);
  assert.equal(state.pending, 0);
  const late = photo();
  calls[0].resolve(late);
  await job;
  assert.equal(late.width, 0);
  assert.equal(state.photos[5], null);
  assert.equal(state.count, 0);
  state.dispose();
});

test('removing a queued month does not cancel another month or start removed work', async () => {
  const { state, calls } = controlled();
  const first = state.select(0, 'january');
  const second = state.select(1, 'february');
  state.remove(1);
  assert.equal(await second, 'removed');
  assert.equal(calls[0].signal.aborted, false);
  calls[0].resolve(photo());
  await first;
  assert.equal(calls.length, 1);
  assert.equal(state.count, 1);
  state.dispose();
});

test('disposal cancels queued work, releases images, and suppresses late updates', async () => {
  const { state, calls } = controlled();
  const first = state.select(0, 'january');
  const second = state.select(1, 'february');
  let updates = 0;
  state.subscribe(() => updates++);
  state.dispose();
  state.dispose();
  assert.equal(await second, 'disposed');
  const late = photo();
  calls[0].resolve(late);
  await first;
  assert.equal(late.width, 0);
  assert.equal(state.count, 0);
  assert.equal(state.pending, 0);
  assert.equal(updates, 0);
  assert.throws(() => state.select(0, photo()), /종료/);
});

test('a failed month does not stop the queue for other months', async () => {
  const state = createPhotoState({ decode: async value => value === 'bad' ? null : value });
  const failed = state.select(0, 'bad');
  const next = photo();
  const good = state.select(11, next);
  assert.equal(await failed, 'error');
  assert.equal(await good, 'selected');
  assert.equal(state.photos[0], null);
  assert.equal(state.photos[11], next);
  state.dispose();
});

test('invalid month indices never start a decode', () => {
  const state = createPhotoState({ decode: () => assert.fail('Invalid month.') });
  for (const index of [-1, 12, NaN, .5]) {
    assert.throws(() => state.select(index, photo()), RangeError);
    assert.throws(() => state.remove(index), RangeError);
  }
  state.dispose();
});

test('photo export leases require twelve loaded photos and block editing until release', async () => {
  const state = createPhotoState({ decode: async value => value });
  assert.throws(() => state.acquireExportPhotos(), /모두 선택/);
  const images = Array.from({ length: 12 }, photo);
  const jobs = images.map((image, index) => state.select(index, image));
  assert.throws(() => state.acquireExportPhotos(), /모두 선택/);
  await Promise.all(jobs);
  const lease = state.acquireExportPhotos();
  assert.deepEqual(lease.photos, images);
  assert.throws(() => state.select(0, photo()), /영상 생성/);
  assert.throws(() => state.remove(0), /영상 생성/);
  assert.throws(() => state.acquireExportPhotos(), /지금은/);
  lease.release();
  lease.release();
  assert.equal(state.locked, false);
  state.remove(0);
  assert.equal(images[0].width, 0);
  state.dispose();
});
