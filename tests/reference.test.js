import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import test from 'node:test';
import { renderFrame } from '../src/renderer/render-frame.js';
import { approvedReference } from './approved-reference.js';

const reference = await readFile(new URL('../recap-prototype.html', import.meta.url), 'utf8');

function recordingContext() {
  const commands = [];
  const canvas = { width: 360, height: 640 };
  const context = new Proxy({ canvas }, {
    get(target, name) {
      if (name in target) return target[name];
      return (...args) => {
        commands.push([name, ...args]);
        if (name === 'createLinearGradient') {
          return { addColorStop: (...values) => commands.push(['addColorStop', ...values]) };
        }
      };
    },
    set(target, name, value) {
      // Gradient objects differ by identity. Their stops are recorded separately.
      commands.push(['set', name, typeof value === 'object' ? 'gradient' : value]);
      target[name] = value;
      return true;
    },
  });
  return { context, commands };
}

test('the original prototype remains byte-for-byte unchanged', async () => {
  const bytes = await readFile(new URL('../recap-prototype.html', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    'c026e52935f61de360930377a803770bbf0ca2f5a675bdc95d27b82cb667e4b0');
});

test('every output frame matches the reference with approved photo and closing-card changes', () => {
  const expected = recordingContext();
  const actual = recordingContext();
  const sandbox = vm.createContext({
    document: { getElementById: () => ({
      getContext: () => expected.context,
      addEventListener() {},
    }) },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
  });
  vm.runInContext(approvedReference(reference).match(/<script>([\s\S]*?)<\/script>/)[1], sandbox);
  const fixtures = Array.from({ length: 12 }, (_, i) => ({ width: 200 + i * 17, height: 300 - i * 9 }));

  for (const photos of [[], fixtures]) {
    sandbox.fixturePhotos = photos;
    vm.runInContext('imgs = fixturePhotos;', sandbox);
    for (let index = 0; index < 540; index++) {
      expected.commands.length = 0;
      actual.commands.length = 0;
      sandbox.frameTime = index / 30;
      vm.runInContext('renderFrame(frameTime);', sandbox);
      renderFrame(actual.context, index / 30, photos);
      // The new renderer adds only outer save/scale/restore isolation.
      assert.deepEqual(actual.commands.slice(2, -1), expected.commands,
        `Drawing mismatch at frame ${index}, photos=${photos.length}`);
    }
  }
});
