import { Quality } from 'mediabunny';
import { OUTPUT, TEMPLATE } from '../config.js';

export const ENCODING = Object.freeze({
  ...OUTPUT,
  codec: 'avc',
  bitrate: 8_000_000,
  keyFrameInterval: 2,
  latencyMode: 'quality',
  hardwareAcceleration: 'no-preference',
  alpha: 'discard',
});

export function createEncodingConfig() {
  return {
    codec: ENCODING.codec,
    quality: new Quality({ bitrate: ENCODING.bitrate, bitrateMode: 'variable' }),
    keyFrameInterval: ENCODING.keyFrameInterval,
    latencyMode: ENCODING.latencyMode,
    hardwareAcceleration: ENCODING.hardwareAcceleration,
    alpha: ENCODING.alpha,
  };
}

export function getExportRange(duration = TEMPLATE.duration, startTime = 0) {
  if (!Number.isFinite(duration) || duration <= 0 || duration > TEMPLATE.duration
    || !Number.isFinite(startTime) || startTime < 0
    || startTime + duration > TEMPLATE.duration
    || !Number.isInteger(duration * OUTPUT.frameRate)) {
    throw new RangeError('영상 구간은 18초 템플릿 안에 있어야 하며, 30FPS의 정수 프레임이어야 합니다.');
  }
  return { duration, startTime, frameCount: duration * OUTPUT.frameRate };
}

export function throwIfAborted(signal) {
  if (signal?.aborted) throw new DOMException('영상 생성을 취소했습니다.', 'AbortError');
}
