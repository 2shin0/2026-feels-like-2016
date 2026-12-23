import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferTarget, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output } from 'mediabunny';
import { inspectMp4 } from '../src/export/inspect-mp4.js';

async function container({ width = 1080, height = 1920, frames = 30, frameRate = 30 } = {}) {
  const target = new BufferTarget();
  const output = new Output({ target, format: new Mp4OutputFormat({ fastStart: 'reserve' }) });
  const source = new EncodedVideoPacketSource('avc');
  output.addVideoTrack(source, { frameRate, maximumPacketCount: frames });
  await output.start();
  // Deliberately non-decodable sentinel payload and empty AVC parameter sets.
  // These tests exercise real MP4 mux/demux/sample tables, NOT H.264 encoding.
  // Real codec validation belongs to tests/encoding.html in a browser.
  const decoderConfig = {
    codec: 'avc1.420028', codedWidth: width, codedHeight: height,
    description: new Uint8Array([1, 66, 0, 40, 255, 224, 0]),
  };
  try {
    for (let i = 0; i < frames; i++) {
      await source.add(new EncodedPacket(new Uint8Array([0, 0, 0, 1, 101]), 'key', i / frameRate, 1 / frameRate),
        i === 0 ? { decoderConfig } : undefined);
    }
    source.close();
    await output.finalize();
    return target.buffer;
  } catch (error) {
    await output.cancel();
    throw error;
  }
}

test('real MP4 sample tables report every frame at the expected dimensions and rate', async () => {
  const buffer = await container({ frames: 540 });
  const report = await inspectMp4(buffer);
  assert.equal(report.codec, 'avc');
  assert.equal(report.width, 1080);
  assert.equal(report.height, 1920);
  assert.equal(report.frameCount, 540);
  assert.equal(report.frameRate, 30);
  assert.equal(report.duration, 18);
  assert.equal(report.audioTracks, 0);
  assert.ok(report.codecString.startsWith('avc1.'));
});

test('container inspector rejects wrong resolution, missing frames, and wrong FPS', async () => {
  await assert.rejects(inspectMp4(await container({ width: 720, height: 1280 }), { duration: 1 }), /1080/);
  await assert.rejects(inspectMp4(await container({ frames: 29 }), { duration: 1 }), /프레임 수/);
  await assert.rejects(inspectMp4(await container({ frameRate: 24 }), { duration: 1 }), /타임라인/);
});

test('malformed or already canceled files cannot pass container validation', async () => {
  await assert.rejects(inspectMp4(new Uint8Array([1, 2, 3]), { duration: 1 }));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(inspectMp4(new ArrayBuffer(0), { duration: 1, signal: controller.signal }), { name: 'AbortError' });
});
