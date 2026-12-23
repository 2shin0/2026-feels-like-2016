import { BufferSource, EncodedPacketSink, Input, MP4 } from 'mediabunny';
import { OUTPUT, TEMPLATE } from '../config.js';
import { getExportRange, throwIfAborted } from './settings.js';

const TIMING_TOLERANCE = 0.000002;

// Reads the actual MP4 sample tables. Frame-rate metadata alone is insufficient.
// This verifies file structure/timing, not whether compressed pixels can decode.
export async function inspectMp4(buffer, { duration = TEMPLATE.duration, signal } = {}) {
  const { frameCount } = getExportRange(duration);
  throwIfAborted(signal);
  const input = new Input({ source: new BufferSource(buffer), formats: [MP4] });
  const onAbort = () => input.dispose();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const tracks = await input.getTracks();
    const videos = await input.getVideoTracks();
    if (tracks.length !== 1 || videos.length !== 1) throw new Error('영상 트랙이 정확히 하나인 무음 MP4가 아닙니다.');
    const track = videos[0];
    const codec = await track.getCodec();
    const width = await track.getCodedWidth();
    const height = await track.getCodedHeight();
    const displayWidth = await track.getDisplayWidth();
    const displayHeight = await track.getDisplayHeight();
    if (codec !== 'avc') throw new Error('결과 파일의 코덱이 H.264가 아닙니다.');
    if (width !== OUTPUT.width || height !== OUTPUT.height
      || displayWidth !== OUTPUT.width || displayHeight !== OUTPUT.height
      || await track.getRotation() !== 0 || await track.getFlip()) {
      throw new Error('결과 영상이 회전 없는 1080 × 1920 규격과 다릅니다.');
    }

    const packets = [];
    const sink = new EncodedPacketSink(track);
    for await (const packet of sink.packets(undefined, undefined, { metadataOnly: true })) {
      throwIfAborted(signal);
      if (!Number.isFinite(packet.timestamp) || !Number.isFinite(packet.duration)) {
        throw new Error('결과 프레임에 올바르지 않은 시간 정보가 있습니다.');
      }
      packets.push({ timestamp: packet.timestamp, duration: packet.duration, type: packet.type });
      if (packets.length > frameCount) throw new Error('결과 영상의 프레임 수가 예상보다 많습니다.');
    }
    if (packets.length !== frameCount || packets[0]?.type !== 'key') {
      throw new Error('결과 영상의 프레임 수 또는 첫 키프레임이 올바르지 않습니다.');
    }
    // Encoders may emit B-frames in decode order. Validate presentation order.
    packets.sort((a, b) => a.timestamp - b.timestamp);
    for (let index = 0; index < frameCount; index++) {
      if (Math.abs(packets[index].timestamp - index / OUTPUT.frameRate) > TIMING_TOLERANCE
        || Math.abs(packets[index].duration - 1 / OUTPUT.frameRate) > TIMING_TOLERANCE) {
        throw new Error(`결과 영상의 ${index + 1}번째 프레임이 30FPS 타임라인과 다릅니다.`);
      }
    }
    const endTime = packets.at(-1).timestamp + packets.at(-1).duration;
    if (Math.abs(endTime - duration) > TIMING_TOLERANCE) throw new Error('결과 영상 길이가 예상과 다릅니다.');
    const report = {
      container: 'mp4', codec, codecString: await track.getCodecParameterString(),
      width, height, frameRate: OUTPUT.frameRate, frameCount,
      duration: endTime, audioTracks: 0,
    };
    throwIfAborted(signal);
    return report;
  } catch (error) {
    throwIfAborted(signal);
    throw error;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    input.dispose();
  }
}
