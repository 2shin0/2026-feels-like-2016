import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { checkExportSupport } from '../src/export/capabilities.js';
import { createRecapEncoder } from '../src/export/mp4.js';

const environment = {
  isSecureContext: true,
  VideoEncoder: class { static isConfigSupported() {} },
  VideoFrame: class {},
};

function harness(overrides = {}) {
  const frames = [];
  const rendered = [];
  const events = [];
  const canvas = { width: 1080, height: 1920, getContext: () => ({}) };
  const output = {
    async start() { events.push('start'); },
    async finalize() { events.push('finalize'); },
    async cancel() { events.push('cancel'); },
  };
  const source = {
    async add(...args) { frames.push(args); },
    close() { events.push('close'); },
  };
  const encode = createRecapEncoder({
    checkSupport: async () => ({ supported: true }),
    makeCanvas: () => canvas,
    makePipeline: (_canvas, _count, onConfig) => {
      onConfig({ codec: 'avc1.640028', width: 1080, height: 1920, framerate: 30 });
      return { output, source, target: { buffer: new ArrayBuffer(1) } };
    },
    render: (_ctx, time, photos) => rendered.push({ time, photos }),
    inspect: async (_buffer, { duration }) => ({ duration }),
    yieldTask: async () => {},
    ...overrides,
  });
  return { encode, frames, rendered, events, canvas, output, source };
}

test('unsupported environments never attempt an encode or allocate a canvas', async () => {
  const forbidden = () => assert.fail('Should not query a codec here.');
  assert.equal((await checkExportSupport({ environment: { ...environment, isSecureContext: false }, canEncode: forbidden })).reason, 'secure-context');
  assert.equal((await checkExportSupport({ environment: { isSecureContext: true }, canEncode: forbidden })).reason, 'webcodecs');
  const run = harness({
    checkSupport: async () => ({ supported: false, message: 'unsupported' }),
    makeCanvas: () => assert.fail('Should not allocate an output canvas.'),
  });
  await assert.rejects(run.encode(), /unsupported/);
});

test('support check uses the target AVC dimensions, frame rate, and quality mode', async () => {
  const support = await checkExportSupport({ environment, canEncode: async (codec, options) => {
    assert.equal(codec, 'avc');
    assert.equal(options.width, 1080);
    assert.equal(options.height, 1920);
    assert.equal(options.frameRate, 30);
    assert.equal(options.latencyMode, 'quality');
    assert.ok(options.quality);
    return true;
  } });
  assert.equal(support.supported, true);
  assert.equal((await checkExportSupport({ environment, canEncode: async () => false })).reason, 'avc-config');
  assert.equal((await checkExportSupport({ environment, canEncode: async () => { throw new Error(); } })).reason, 'check-failed');
});

test('full export supplies exactly 540 timed frames and releases its canvas', async () => {
  const run = harness();
  const photo = { width: 800, height: 600 };
  const result = await run.encode({ photos: [photo] });
  assert.equal(run.frames.length, 540);
  assert.equal(run.frames[0][0], 0);
  assert.equal(run.frames.at(-1)[0], 539 / 30);
  for (let i = 0; i < 540; i++) {
    assert.equal(run.frames[i][0], i / 30);
    assert.equal(run.frames[i][1], 1 / 30);
    assert.equal(run.rendered[i].time, i / 30);
    assert.equal(run.frames[i][2].keyFrame, i % 60 === 0);
  }
  assert.deepEqual(run.events, ['start', 'close', 'finalize']);
  assert.equal(run.canvas.width, 0);
  assert.equal(run.canvas.height, 0);
  assert.equal(photo.width, 800, 'Caller-owned photos must stay alive.');
  assert.equal(result.blob.type, 'video/mp4');
  assert.equal(result.encoderConfig.framerate, 30);
});

test('one-second probe renders the chosen template segment and awaits backpressure', async () => {
  let inFlight = 0;
  let maxInFlight = 0;
  const run = harness();
  run.source.add = async () => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await setImmediate();
    inFlight--;
  };
  await run.encode({ duration: 1, startTime: 2.4 });
  assert.equal(run.rendered.length, 30);
  assert.equal(run.rendered[0].time, 2.4);
  assert.equal(run.rendered.at(-1).time, 2.4 + 29 / 30);
  assert.equal(maxInFlight, 1);
});

test('invalid ranges fail before support checks or allocations', async () => {
  const run = harness({ checkSupport: () => assert.fail('Invalid range should fail first.') });
  for (const options of [{ duration: 0 }, { duration: 19 }, { duration: 1.01 }, { startTime: -1 }, { duration: 1, startTime: 18 }]) {
    await assert.rejects(run.encode(options), RangeError);
  }
});

test('abort before encoding allocates nothing', async () => {
  const controller = new AbortController();
  controller.abort();
  const run = harness({ checkSupport: () => assert.fail('Already canceled.') });
  await assert.rejects(run.encode({ signal: controller.signal }), { name: 'AbortError' });
});

test('abort cancels a pending encoder write and never finalizes a partial movie', { timeout: 2000 }, async () => {
  const controller = new AbortController();
  const run = harness();
  let rejectWrite;
  run.source.add = () => new Promise((_resolve, reject) => {
    rejectWrite = reject;
    queueMicrotask(() => controller.abort());
  });
  run.output.cancel = async () => { run.events.push('cancel'); rejectWrite(new Error('encoder closed')); };
  await assert.rejects(run.encode({ signal: controller.signal }), { name: 'AbortError' });
  assert.deepEqual(run.events, ['start', 'cancel']);
  assert.equal(run.canvas.width, 0);
});

test('encoder errors and validation failures release resources and reject the result', async () => {
  const encodeFailure = harness();
  encodeFailure.source.add = async () => { throw new Error('encoder lost'); };
  await assert.rejects(encodeFailure.encode(), /encoder lost/);
  assert.deepEqual(encodeFailure.events, ['start', 'cancel']);
  assert.equal(encodeFailure.canvas.width, 0);

  const validationFailure = harness({ inspect: async () => { throw new Error('bad timestamps'); } });
  await assert.rejects(validationFailure.encode({ duration: 1 }), /bad timestamps/);
  assert.equal(validationFailure.events.at(-1), 'cancel');
  assert.equal(validationFailure.canvas.width, 0);
});

test('abort during finalization discards the completed buffer', async () => {
  const controller = new AbortController();
  const run = harness({ inspect: () => assert.fail('Canceled output must not be offered.') });
  run.output.finalize = async () => { controller.abort(); };
  await assert.rejects(run.encode({ duration: 1, signal: controller.signal }), { name: 'AbortError' });
  assert.equal(run.canvas.width, 0);
});
