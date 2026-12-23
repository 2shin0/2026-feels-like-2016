import { i18n } from '../src/i18n.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { createPhotoState } from '../src/state.js';
import { createExportController } from '../src/export/controller.js';

const goodResult = () => ({
  // Controller tests check the contract, not native H.264 encoding.
  blob: new Blob(['test-only'], { type: 'video/mp4' }),
  report: { container: 'mp4', codec: 'avc', width: 1080, height: 1920, frameRate: 30, frameCount: 540, duration: 18, audioTracks: 0 },
});
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
async function setup(t, { count = 12, encode = async () => goodResult(), check = async () => ({ supported: true }) } = {}) {
  const state = createPhotoState({ decode: async photo => photo });
  const photos = Array.from({ length: count }, () => ({ width: 800, height: 600 }));
  await Promise.all(photos.map((photo, index) => state.select(index, photo)));
  const calls = [];
  let paused = 0;
  const environment = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { hidden: false }) });
  const controller = createExportController({
    state, preview: { pause: () => paused++ },
    loadEngine: async () => ({ checkExportSupport: check, encodeRecap: options => { calls.push(options); return encode(options); } }),
  }, environment);
  t.after(() => { controller.dispose(); state.dispose(); });
  await controller.checkSupport();
  return { state, photos, controller, calls, environment, get paused() { return paused; } };
}

test('service export requires twelve decoded photos and supported output', async t => {
  const incomplete = await setup(t, { count: 11 });
  assert.equal(incomplete.controller.snapshot.canGenerate, false);
  assert.equal(await incomplete.controller.generate(), false);
  assert.equal(incomplete.calls.length, 0);
  const unsupported = await setup(t, { check: async () => ({ supported: false, message: 'unsupported' }) });
  assert.equal(unsupported.controller.snapshot.support.status, 'unsupported');
  assert.equal(await unsupported.controller.generate(), false);
  assert.equal(unsupported.state.locked, false);
  assert.equal(unsupported.calls.length, 0);
});

test('a loading replacement blocks generation even when twelve older photos exist', async t => {
  const ready = await setup(t);
  const replacement = ready.state.select(0, { width: 600, height: 800 });
  assert.equal(ready.state.count, 12);
  assert.equal(ready.state.pending, 1);
  assert.equal(await ready.controller.generate(), false);
  await replacement;
  assert.equal(ready.controller.snapshot.canGenerate, true);
});

test('full output uses the selected photo snapshot and unlocks only after validation', async t => {
  const pending = deferred();
  const run = await setup(t, { encode: () => pending.promise });
  const job = run.controller.generate();
  await setImmediate();
  assert.equal(run.state.locked, true);
  assert.equal(run.controller.snapshot.busy, true);
  assert.equal(run.paused, 1);
  assert.deepEqual(run.calls[0].photos, run.photos);
  assert.equal(run.calls[0].duration, undefined, 'The full 18-second default must be used.');
  assert.throws(() => run.state.remove(0), /영상 생성/);
  assert.throws(() => run.state.select(0, { width: 1, height: 1 }), /영상 생성/);
  assert.equal(await run.controller.generate(), false);
  assert.equal(run.calls.length, 1);
  run.calls[0].onProgress({ phase: 'encoding', completed: 540, total: 540 });
  run.calls[0].onProgress({ phase: 'validating', completed: 540, total: 540 });
  assert.equal(run.controller.snapshot.result, null);
  pending.resolve(goodResult());
  assert.equal(await job, true);
  assert.equal(run.state.locked, false);
  assert.equal(run.controller.snapshot.phase, 'ready');
  assert.equal(run.controller.snapshot.result.report.frameCount, 540);
  assert.ok(run.photos.every(photo => photo.width === 800));
});

test('generation errors keep photos intact and a later retry can succeed', async t => {
  let fail = true;
  const run = await setup(t, { encode: async () => { if (fail) throw new Error('native encoder failed'); return goodResult(); } });
  assert.equal(await run.controller.generate(), false);
  assert.equal(run.controller.snapshot.phase, 'error');
  assert.equal(run.controller.snapshot.result, null);
  assert.equal(run.controller.snapshot.canGenerate, true);
  assert.ok(!run.controller.snapshot.message.includes('native encoder'));
  assert.equal(run.state.locked, false);
  assert.ok(run.photos.every(photo => photo.width === 800));
  fail = false;
  assert.equal(await run.controller.generate(), true);
});

test('cancel keeps editing locked until encoding settles and ignores late progress/results', async t => {
  const pending = deferred();
  const run = await setup(t, { encode: () => pending.promise });
  const job = run.controller.generate();
  await setImmediate();
  run.controller.cancel();
  assert.equal(run.calls[0].signal.aborted, true);
  run.calls[0].onProgress({ phase: 'encoding', completed: 500, total: 540 });
  assert.equal(run.controller.snapshot.phase, 'canceling');
  assert.equal(run.state.locked, true);
  assert.equal(await run.controller.generate(), false);
  pending.resolve(goodResult());
  assert.equal(await job, false);
  assert.equal(run.controller.snapshot.phase, 'canceled');
  assert.equal(run.controller.snapshot.result, null);
  assert.equal(run.state.locked, false);
});

test('cancel immediately after starting never enters the encoder', async t => {
  const run = await setup(t);
  const job = run.controller.generate();
  run.controller.cancel();
  assert.equal(await job, false);
  assert.equal(run.calls.length, 0);
  assert.equal(run.state.locked, false);
});

test('changing photos invalidates a completed result before the replacement finishes', async t => {
  const run = await setup(t);
  await run.controller.generate();
  assert.ok(run.controller.snapshot.result);
  const replacement = run.state.select(3, { width: 640, height: 960 });
  assert.equal(run.controller.snapshot.result, null);
  assert.equal(run.controller.snapshot.canGenerate, false);
  await replacement;
  assert.equal(run.controller.snapshot.canGenerate, true);
  await run.controller.generate();
  run.state.remove(3);
  assert.equal(run.controller.snapshot.result, null);
  assert.equal(run.controller.snapshot.canGenerate, false);
});

test('one-second or wrong-format results can never be offered as the finished recap', async t => {
  const run = await setup(t, { encode: async () => {
    const result = goodResult();
    result.report.duration = 1;
    result.report.frameCount = 30;
    return result;
  } });
  assert.equal(await run.controller.generate(), false);
  assert.equal(run.controller.snapshot.phase, 'error');
  assert.equal(run.controller.snapshot.result, null);
});

test('hiding or leaving the page cancels work without publishing a partial result', async t => {
  const pending = deferred();
  const run = await setup(t, { encode: () => pending.promise });
  const job = run.controller.generate();
  await setImmediate();
  run.environment.document.hidden = true;
  run.environment.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(run.calls[0].signal.aborted, true);
  pending.resolve(goodResult());
  await job;
  assert.match(run.controller.snapshot.message, /화면이 전환/);
  assert.equal(await run.controller.generate(), false);
});

test('disposal defers photo pixel release until the active encoder has cleaned up', async t => {
  const pending = deferred();
  const run = await setup(t, { encode: () => pending.promise });
  const job = run.controller.generate();
  await setImmediate();
  let updates = 0;
  run.controller.subscribe(() => updates++);
  run.controller.dispose();
  const beforeCleanup = updates;
  run.state.dispose();
  assert.equal(run.state.locked, true);
  assert.ok(run.photos.every(photo => photo.width === 800));
  pending.resolve(goodResult());
  assert.equal(await job, false);
  assert.equal(run.state.locked, false);
  assert.ok(run.photos.every(photo => photo.width === 0));
  assert.equal(updates, beforeCleanup);
});

test('failed engine loading can be retried and concurrent support checks share a request', async () => {
  const state = createPhotoState();
  let loads = 0;
  const controller = createExportController({ state, preview: { pause() {} }, loadEngine: async () => {
    loads++;
    if (loads === 1) throw new Error('chunk unavailable');
    return { checkExportSupport: async () => ({ supported: true }), encodeRecap: async () => goodResult() };
  } }, {});
  const first = controller.checkSupport();
  assert.equal(controller.checkSupport(), first);
  assert.equal(await first, false);
  assert.equal(controller.snapshot.support.status, 'error');
  assert.equal(await controller.checkSupport(), true);
  assert.equal(loads, 2);
  controller.dispose();
  state.dispose();
});

test('editing from the result discards only the generated video and keeps the twelve photos', async t => {
  const run = await setup(t);
  await run.controller.generate();
  assert.ok(run.controller.snapshot.result);
  assert.equal(run.controller.discardResult(), true);
  assert.equal(run.controller.snapshot.result, null);
  assert.equal(run.controller.snapshot.canGenerate, true);
  assert.equal(run.state.count, 12);
  assert.ok(run.photos.every(photo => photo.width === 800));
});


test('switching language during encoding keeps the same job, photo lease, and finished result', async t => {
  const pending = deferred();
  const run = await setup(t, { encode: () => pending.promise });
  t.after(() => i18n.setLanguage('ko'));
  const job = run.controller.generate();
  await setImmediate();
  run.calls[0].onProgress({ phase: 'encoding', completed: 270, total: 540 });
  const signal = run.calls[0].signal;
  i18n.setLanguage('en');
  assert.match(run.controller.snapshot.message, /Creating your recap. 50%/);
  assert.equal(run.controller.snapshot.busy, true);
  assert.equal(run.state.locked, true);
  assert.equal(signal.aborted, false);
  assert.deepEqual(run.state.photos, run.photos);
  assert.equal(run.calls.length, 1);
  pending.resolve(goodResult());
  assert.equal(await job, true);
  const output = run.controller.snapshot.result;
  i18n.setLanguage('ko');
  assert.equal(run.controller.snapshot.result, output);
  assert.equal(run.state.count, 12);
});

test('unsupported-browser guidance changes language without repeating the support check', async t => {
  let checks = 0;
  const run = await setup(t, { check: async () => {
    checks++;
    return { supported: false, reason: 'webcodecs', message: '이 브라우저에서는 MP4 영상을 만들 수 없습니다.' };
  } });
  t.after(() => i18n.setLanguage('ko'));
  i18n.setLanguage('en');
  assert.match(run.controller.snapshot.message, /This browser cannot create MP4/);
  assert.equal(run.controller.snapshot.canGenerate, false);
  assert.equal(checks, 1);
  assert.equal(run.state.count, 12);
});
