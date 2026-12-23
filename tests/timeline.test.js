import assert from 'node:assert/strict';
import test from 'node:test';
import { TEMPLATE, OUTPUT } from '../src/config.js';
import { getFrameState } from '../src/renderer/timeline.js';

test('fixed 18 second template has 540 frames at the required output size', () => {
  assert.deepEqual(OUTPUT, { width: 1080, height: 1920, frameRate: 30 });
  assert.equal(TEMPLATE.duration * OUTPUT.frameRate, 540);
  assert.equal(getFrameState(0).scene, 'intro');
  assert.equal(getFrameState(1.799999).scene, 'intro');
  assert.equal(getFrameState(1.8).index, 0);
  assert.equal(getFrameState(15.599999).index, 11);
  assert.equal(getFrameState(15.6).scene, 'outro');
  assert.equal(getFrameState(18).scene, 'outro');
});

test('swipe and active thumbnail change retain their approved timing', () => {
  const at = (progress) => getFrameState(1.8 + 1.15 * progress);
  assert.equal(at(.719999).swiping, false);
  assert.equal(at(.720001).swiping, true);
  assert.equal(at(.859999).active, 0);
  assert.equal(at(.860001).active, 1);
  assert.ok(Math.abs(at(.86).offset - .5) < 1e-12);
});

test('December never swipes to a nonexistent thirteenth photo', () => {
  const frame = getFrameState(15.59);
  assert.equal(frame.index, 11);
  assert.equal(frame.active, 11);
  assert.equal(frame.swiping, false);
});

test('invalid frame times are rejected and finite times stay in bounds', () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.throws(() => getFrameState(value), TypeError);
  }
  assert.equal(getFrameState(-1).scene, 'intro');
  assert.equal(getFrameState(100).scene, 'outro');
});
