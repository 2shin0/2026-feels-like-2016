import { BufferTarget, CanvasSource, Mp4OutputFormat, Output } from 'mediabunny';
import { ENCODING, createEncodingConfig, getExportRange, throwIfAborted } from './settings.js';
import { checkExportSupport } from './capabilities.js';
import { inspectMp4 } from './inspect-mp4.js';
import { renderFrame } from '../renderer/render-frame.js';

function createCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = ENCODING.width;
  canvas.height = ENCODING.height;
  return canvas;
}

function createPipeline(canvas, frameCount, onEncoderConfig) {
  const target = new BufferTarget();
  const output = new Output({ target, format: new Mp4OutputFormat({ fastStart: 'reserve' }) });
  try {
    const source = new CanvasSource(canvas, { ...createEncodingConfig(), onEncoderConfig });
    output.addVideoTrack(source, { frameRate: ENCODING.frameRate, maximumPacketCount: frameCount });
    return { target, output, source };
  } catch (error) {
    void output.cancel().catch(() => {});
    throw error;
  }
}

// Dependencies are replaceable in tests; production always uses the browser's
// WebCodecs through Mediabunny. No server or software-codec fallback is used.
export function createRecapEncoder({
  checkSupport = checkExportSupport,
  makeCanvas = createCanvas,
  makePipeline = createPipeline,
  render = renderFrame,
  inspect = inspectMp4,
  yieldTask = () => new Promise(resolve => setTimeout(resolve, 0)),
} = {}) {
  return async function encode({ photos = [], duration, startTime, signal, onProgress = () => {} } = {}) {
    const range = getExportRange(duration, startTime);
    throwIfAborted(signal);
    const support = await checkSupport();
    throwIfAborted(signal);
    if (!support.supported) throw new Error(support.message);
    await globalThis.document?.fonts?.ready;
    throwIfAborted(signal);

    let canvas;
    let pipeline;
    let encoderConfig;
    let canceled;
    let finished = false;
    function cancel() {
      if (pipeline && !canceled) {
        canceled = Promise.resolve().then(() => pipeline.output.cancel()).catch(() => {});
      }
      return canceled;
    }
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      canvas = makeCanvas();
      const context = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
      if (!context) throw new Error('출력용 Canvas를 만들 수 없습니다.');
      pipeline = makePipeline(canvas, range.frameCount, config => { encoderConfig = { ...config }; });
      throwIfAborted(signal);
      // Photo references must remain alive until this promise settles. The
      // service controller locks photo editing for the duration of export.
      const snapshot = photos.slice(0, 12);
      await pipeline.output.start();
      onProgress({ phase: 'encoding', completed: 0, total: range.frameCount });
      for (let index = 0; index < range.frameCount; index++) {
        throwIfAborted(signal);
        const timestamp = index / ENCODING.frameRate;
        render(context, range.startTime + timestamp, snapshot);
        // add() captures a frame and propagates encoder/muxer backpressure.
        await pipeline.source.add(timestamp, 1 / ENCODING.frameRate, {
          keyFrame: index % (ENCODING.frameRate * ENCODING.keyFrameInterval) === 0,
        });
        throwIfAborted(signal);
        onProgress({ phase: 'encoding', completed: index + 1, total: range.frameCount });
        if (index % 3 === 2) await yieldTask();
      }
      throwIfAborted(signal);
      pipeline.source.close();
      onProgress({ phase: 'finalizing', completed: range.frameCount, total: range.frameCount });
      await pipeline.output.finalize();
      throwIfAborted(signal);
      const buffer = pipeline.target.buffer;
      if (!buffer?.byteLength) throw new Error('인코더에서 MP4 데이터를 만들지 못했습니다.');
      onProgress({ phase: 'validating', completed: range.frameCount, total: range.frameCount });
      const report = await inspect(buffer, { duration: range.duration, signal });
      throwIfAborted(signal);
      const blob = new Blob([buffer], { type: 'video/mp4' });
      finished = true;
      return { blob, report, encoderConfig };
    } catch (error) {
      await cancel();
      throwIfAborted(signal);
      throw error;
    } finally {
      signal?.removeEventListener('abort', cancel);
      if (!finished) await cancel();
      if (canceled) await canceled;
      if (canvas) { canvas.width = 0; canvas.height = 0; }
    }
  };
}

export const encodeRecap = createRecapEncoder();
export { checkExportSupport };
