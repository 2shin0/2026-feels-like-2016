import { BlobSource, Input, MP4, VideoSampleSink } from 'mediabunny';
import { OUTPUT, TEMPLATE } from '../config.js';
import { getExportRange, throwIfAborted } from './settings.js';

// Separate from container validation: actually decode every compressed frame.
// Only used by the development harness at this stage.
export async function verifyMp4Decode(blob, { duration = TEMPLATE.duration, signal, onProgress = () => {} } = {}) {
  const { frameCount } = getExportRange(duration);
  throwIfAborted(signal);
  const input = new Input({ source: new BlobSource(blob), formats: [MP4] });
  const onAbort = () => input.dispose();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !await track.canDecode()) throw new Error('이 브라우저에서 생성한 H.264 파일의 프레임 디코드를 확인할 수 없습니다.');
    const sink = new VideoSampleSink(track);
    let count = 0;
    for await (const sample of sink.samples()) {
      try {
        throwIfAborted(signal);
        if (sample.displayWidth !== OUTPUT.width || sample.displayHeight !== OUTPUT.height
          || Math.abs(sample.timestamp - count / OUTPUT.frameRate) > .000002) {
          throw new Error('디코딩된 프레임의 크기 또는 재생 시간이 예상과 다릅니다.');
        }
        count++;
        if (count > frameCount) throw new Error('디코딩된 프레임 수가 예상보다 많습니다.');
        onProgress({ phase: 'decoding', completed: count, total: frameCount });
      } finally {
        sample.close();
      }
    }
    throwIfAborted(signal);
    if (count !== frameCount) throw new Error(`디코딩된 프레임 수가 ${count}/${frameCount}입니다.`);
    return { decodedFrames: count, width: OUTPUT.width, height: OUTPUT.height };
  } catch (error) {
    throwIfAborted(signal);
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    input.dispose();
  }
}
