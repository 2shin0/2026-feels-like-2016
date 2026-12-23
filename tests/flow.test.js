import assert from 'node:assert/strict';
import test from 'node:test';
import { createStepFlow, createStepScreens } from '../src/flow.js';
import { createExportController } from '../src/export/controller.js';
import { createPhotoState } from '../src/state.js';

function fakeController() {
  const listeners = new Set();
  const controller = {
    snapshot: { busy: false, result: null },
    subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },
    emit(update) {
      this.snapshot = { ...this.snapshot, ...update };
      for (const callback of listeners) callback(this.snapshot);
    },
    discardResult() { this.emit({ result: null }); },
    async generate() { this.emit({ busy: true, result: null }); },
  };
  return controller;
}

test('intro and photo selection are separate and incomplete results cannot be opened', () => {
  const controller = fakeController();
  const flow = createStepFlow({ controller });
  assert.equal(flow.step, 'intro');
  assert.equal(flow.go('result'), false);
  assert.equal(flow.go('generating'), false);
  assert.equal(flow.go('photos'), true);
  assert.equal(flow.step, 'photos');
  flow.go('intro');
  assert.equal(flow.step, 'intro');
  assert.throws(() => flow.go('unknown'), RangeError);
  flow.dispose();
});

test('busy and canceling generation keep their screen until cleanup settles', () => {
  const controller = fakeController();
  const flow = createStepFlow({ controller });
  flow.go('photos');
  controller.emit({ busy: true });
  assert.equal(flow.step, 'generating');
  assert.equal(flow.go('intro'), false);
  assert.equal(flow.edit(), false);
  controller.emit({ busy: true, phase: 'canceling' });
  assert.equal(flow.step, 'generating');
  controller.emit({ busy: false, result: null });
  assert.equal(flow.step, 'photos');
  flow.dispose();
});

test('successful generation opens the result and editing clears the result without reloading', () => {
  const controller = fakeController();
  const flow = createStepFlow({ controller });
  controller.emit({ busy: true });
  controller.emit({ busy: false, result: { blob: {} } });
  assert.equal(flow.step, 'result');
  assert.equal(flow.edit(), true);
  assert.equal(flow.step, 'photos');
  assert.equal(controller.snapshot.result, null);
  flow.dispose();
});

test('photo changes invalidate the result screen and failure returns to photo selection', () => {
  const controller = fakeController();
  const flow = createStepFlow({ controller });
  controller.emit({ busy: true });
  controller.emit({ busy: false, result: {} });
  controller.emit({ result: null });
  assert.equal(flow.step, 'photos');
  controller.emit({ busy: true });
  controller.emit({ busy: false, result: null, phase: 'error' });
  assert.equal(flow.step, 'photos');
  flow.dispose();
});

test('support checks never move the intro and repeated progress never refocuses a screen', () => {
  const controller = fakeController();
  const flow = createStepFlow({ controller });
  const changes = [];
  flow.subscribe(step => changes.push(step));
  controller.emit({ support: 'unsupported' });
  assert.equal(flow.step, 'intro');
  controller.emit({ busy: true });
  controller.emit({ busy: true, completed: 300 });
  controller.emit({ busy: true, completed: 540 });
  assert.deepEqual(changes, ['generating']);
  flow.dispose();
  controller.emit({ busy: false, result: {} });
  assert.equal(flow.step, 'generating');
});

test('real export lifecycle preserves all photos when returning from completion', async t => {
  const state = createPhotoState({ decode: async photo => photo });
  const photos = Array.from({ length: 12 }, () => ({ width: 800, height: 600 }));
  await Promise.all(photos.map((photo, index) => state.select(index, photo)));
  const controller = createExportController({
    state, preview: { pause() {} },
    loadEngine: async () => ({
      checkExportSupport: async () => ({ supported: true }),
      encodeRecap: async () => ({
        blob: new Blob(['test'], { type: 'video/mp4' }),
        report: { container: 'mp4', codec: 'avc', width: 1080, height: 1920, frameRate: 30, frameCount: 540, duration: 18, audioTracks: 0 },
      }),
    }),
  }, {});
  const flow = createStepFlow({ controller });
  t.after(() => { flow.dispose(); controller.dispose(); state.dispose(); });
  await controller.checkSupport();
  flow.go('photos');
  const job = controller.generate();
  assert.equal(flow.step, 'generating');
  await job;
  assert.equal(flow.step, 'result');
  flow.edit();
  assert.equal(flow.step, 'photos');
  assert.equal(state.count, 12);
  assert.ok(photos.every(photo => photo.width === 800));
  assert.equal(controller.snapshot.canGenerate, true);
});

test('view shows one screen at a time and pauses every hidden preview', () => {
  const controller = fakeController();
  const flow = createStepFlow({ controller });
  const nodes = {};
  const ids = ['flow-next', 'flow-back', 'flow-edit', 'flow-regenerate', 'export-panel', 'export-video', 'photo-preview'];
  for (const step of ['intro', 'photos', 'generating', 'result']) ids.push(`screen-${step}`, `title-${step}`);
  const focused = [];
  for (const id of ids) nodes[id] = Object.assign(new EventTarget(), { hidden: false, open: false, pause() {}, focus() { focused.push(id); } });
  const calls = [];
  const screens = createStepScreens({
    root: { querySelector: selector => nodes[selector.slice(1)] }, flow, controller,
    demo: { pause: () => calls.push('demo-pause'), restart: () => calls.push('demo-restart') },
    preview: { pause: () => calls.push('preview-pause'), refresh: () => calls.push('preview-refresh') },
  }, { scrollTo() {} });
  const visible = () => ['intro', 'photos', 'generating', 'result'].filter(step => !nodes[`screen-${step}`].hidden);
  assert.deepEqual(visible(), ['intro']);
  assert.equal(nodes['export-panel'].hidden, true);
  nodes['flow-next'].dispatchEvent(new Event('click'));
  assert.deepEqual(visible(), ['photos']);
  assert.equal(nodes['export-panel'].hidden, false);
  assert.equal(focused.at(-1), 'title-photos');
  nodes['photo-preview'].open = true;
  nodes['photo-preview'].dispatchEvent(new Event('toggle'));
  assert.equal(calls.at(-1), 'preview-refresh');
  controller.emit({ busy: true });
  assert.deepEqual(visible(), ['generating']);
  controller.emit({ busy: false, result: {} });
  assert.deepEqual(visible(), ['result']);
  nodes['flow-edit'].dispatchEvent(new Event('click'));
  assert.deepEqual(visible(), ['photos']);
  nodes['flow-back'].dispatchEvent(new Event('click'));
  assert.deepEqual(visible(), ['intro']);
  assert.equal(calls.at(-1), 'demo-restart');
  screens.dispose();
  nodes['flow-next'].dispatchEvent(new Event('click'));
  assert.equal(flow.step, 'intro');
  flow.dispose();
});
