import { i18n } from '../src/i18n.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreview } from '../src/preview.js';
import { getFrameState } from '../src/renderer/timeline.js';

function harness(t, options = {}) {
  let timestamp = 0;
  let nextRequest = 0;
  const requests = new Map();
  const visibility = Object.assign(new EventTarget(), { hidden: false });
  const environment = {
    performance: { now: () => timestamp },
    document: visibility,
    requestAnimationFrame(callback) { requests.set(++nextRequest, callback); return nextRequest; },
    cancelAnimationFrame(id) { requests.delete(id); },
  };
  function element(props = {}) {
    const attributes = new Map();
    return Object.assign(new EventTarget(), {
      setAttribute: (name, value) => attributes.set(name, value),
      getAttribute: name => attributes.get(name),
    }, props);
  }
  const drawn = [];
  const context = new Proxy({
    canvas: { width: 360, height: 640 },
    drawImage: photo => drawn.push(photo),
    createLinearGradient: () => ({ addColorStop() {} }),
  }, { get: (target, key) => key in target ? target[key] : () => {} });
  const rect = { left: 20, top: 40, width: 300, height: 1600 / 3 };
  const canvas = element({ getContext: () => context, getBoundingClientRect: () => rect, style: {} });
  const play = element();
  const seek = element({ value: '0' });
  const restart = element();
  const scene = element({ value: 'intro' });
  const readout = element({ textContent: '' });
  const clock = { textContent: '' };
  const photos = Array(12).fill(null);
  const preview = createPreview({ canvas, play, seek, clock, restart, scene, readout, getPhotos: () => photos, ...options }, environment);
  t.after(() => preview.dispose());
  return {
    preview, play, seek, clock, photos, drawn, restart, scene, readout, canvas, visibility, requests,
    setNow(value) { timestamp = value; },
    step(value) {
      timestamp = value;
      const pending = [...requests.values()];
      requests.clear();
      for (const callback of pending) callback(value);
    },
    clickLogical(x, y) {
      const event = new Event('click');
      Object.defineProperties(event, {
        clientX: { value: rect.left + x * rect.width / 360 },
        clientY: { value: rect.top + y * rect.height / 640 },
      });
      canvas.dispatchEvent(event);
    },
  };
}

test('selecting any month shows that month outside the swipe and pauses playback', t => {
  const { preview, seek, play } = harness(t);
  for (let index = 0; index < 12; index++) {
    preview.showMonth(index);
    const frame = getFrameState(Number(seek.value));
    assert.equal(frame.scene, 'month');
    assert.equal(frame.index, index);
    assert.equal(frame.active, index);
    assert.equal(frame.swiping, false);
    assert.equal(play.textContent, '재생');
  }
  play.dispatchEvent(new Event('click'));
  assert.equal(play.textContent, '일시정지');
});

test('paused preview immediately reflects replacement and removal without advancing time', t => {
  const { preview, photos, drawn, seek } = harness(t);
  const original = { width: 600, height: 800 };
  const replacement = { width: 800, height: 600 };
  photos[3] = original;
  preview.showMonth(3);
  const time = seek.value;
  assert.ok(drawn.includes(original));
  drawn.length = 0;
  photos[3] = replacement;
  preview.refresh();
  assert.ok(drawn.includes(replacement));
  assert.ok(!drawn.includes(original));
  assert.equal(seek.value, time);
  drawn.length = 0;
  photos[3] = null;
  preview.refresh();
  assert.ok(!drawn.includes(replacement));
  assert.equal(seek.value, time);
});

test('playback follows elapsed time and stops on the final frame instead of looping', t => {
  const run = harness(t);
  run.step(5000);
  assert.equal(run.preview.currentTime, 5);
  assert.equal(run.scene.value, String(getFrameState(5).active));
  run.step(18000);
  assert.equal(run.preview.currentTime, 18);
  assert.equal(run.preview.isPlaying, false);
  assert.equal(run.requests.size, 0);
  assert.equal(run.play.textContent, '다시 재생');
  assert.equal(run.readout.textContent, '재생 완료 · 18초');
  assert.equal(run.clock.textContent, '18.0 / 18s');
  run.play.dispatchEvent(new Event('click'));
  assert.equal(run.preview.currentTime, 0);
  run.step(19000);
  assert.equal(run.preview.currentTime, 1);
});

test('pausing freezes time and resuming never counts the paused interval', t => {
  const run = harness(t);
  run.step(1000);
  run.setNow(1500);
  run.play.dispatchEvent(new Event('click'));
  assert.equal(run.preview.currentTime, 1.5);
  assert.equal(run.requests.size, 0);
  run.step(10000);
  assert.equal(run.preview.currentTime, 1.5);
  run.play.dispatchEvent(new Event('click'));
  run.preview.play();
  assert.equal(run.requests.size, 1);
  run.step(10500);
  assert.equal(run.preview.currentTime, 2);
});

test('restart always begins with the intro and resumes playback', t => {
  const run = harness(t);
  run.preview.showMonth(7);
  run.setNow(5000);
  run.restart.dispatchEvent(new Event('click'));
  assert.equal(run.preview.currentTime, 0);
  assert.equal(run.preview.isPlaying, true);
  assert.equal(run.scene.value, 'intro');
  assert.equal(run.requests.size, 1);
  run.step(6000);
  assert.equal(run.preview.currentTime, 1);
});

test('scrubbing pauses playback, clamps bounds, and supplies accessible position text', t => {
  const run = harness(t);
  run.step(1100);
  run.seek.value = '7.25';
  run.seek.dispatchEvent(new Event('input'));
  assert.equal(run.preview.currentTime, 7.25);
  assert.equal(run.preview.isPlaying, false);
  assert.equal(run.requests.size, 0);
  assert.match(run.seek.getAttribute('aria-valuetext'), /7.3초 \/ 18초/);
  run.preview.seekTo(-1);
  assert.equal(run.preview.currentTime, 0);
  run.preview.seekTo(100);
  assert.equal(run.preview.currentTime, 18);
  assert.throws(() => run.preview.seekTo(NaN), TypeError);
  assert.throws(() => run.preview.showMonth(12), RangeError);
  assert.equal(run.preview.currentTime, 18);
});

test('scene selection pauses and can navigate to intro, every month, and outro', t => {
  const run = harness(t);
  run.scene.dispatchEvent(new Event('focus'));
  assert.equal(run.preview.isPlaying, false);
  for (let index = 0; index < 12; index++) {
    run.scene.value = String(index);
    run.scene.dispatchEvent(new Event('change'));
    assert.equal(getFrameState(run.preview.currentTime).index, index);
    assert.equal(run.preview.isPlaying, false);
  }
  run.scene.value = 'outro';
  run.scene.dispatchEvent(new Event('change'));
  assert.equal(run.preview.currentTime, 15.6);
  assert.match(run.readout.textContent, /마무리/);
  run.scene.value = 'intro';
  run.scene.dispatchEvent(new Event('change'));
  assert.equal(run.preview.currentTime, 0);
});

test('thumbnail clicks use canvas scale and never activate the photo or decorative icons', t => {
  const run = harness(t);
  run.preview.showMonth(0);
  for (let index = 0; index < 12; index++) {
    run.clickLogical(5 + index * 29.3 + 13.5, 567);
    assert.equal(getFrameState(run.preview.currentTime).index, index);
    assert.equal(run.preview.isPlaying, false);
  }
  const previous = run.preview.currentTime;
  run.clickLogical(180, 300);
  run.clickLogical(28, 610);
  assert.equal(run.preview.currentTime, previous);
  run.preview.seekTo(0);
  run.clickLogical(18, 567);
  assert.equal(run.preview.currentTime, 0);
  run.preview.seekTo(16);
  run.clickLogical(18, 567);
  assert.equal(run.preview.currentTime, 16);
});

test('hiding the page pauses and returning to it does not silently resume', t => {
  const run = harness(t);
  run.step(2100);
  run.visibility.hidden = true;
  run.visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(run.preview.isPlaying, false);
  assert.equal(run.requests.size, 0);
  run.step(60000);
  run.visibility.hidden = false;
  run.visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(run.preview.currentTime, 2.1);
  assert.equal(run.preview.isPlaying, false);
  run.play.dispatchEvent(new Event('click'));
  run.step(61000);
  assert.equal(run.preview.currentTime, 3.1);
});

test('scene readout follows the same active month as the header during a swipe', t => {
  const run = harness(t);
  run.preview.seekTo(1.8 + 1.15 * .87);
  assert.equal(run.scene.value, '1');
  assert.match(run.readout.textContent, /2월 · 2 \/ 12/);
  assert.match(run.canvas.getAttribute('aria-label'), /2월/);
});

test('disposal removes interaction listeners and leaves no animation callbacks', t => {
  const run = harness(t);
  const stale = [...run.requests.values()][0];
  run.preview.dispose();
  run.preview.dispose();
  run.play.dispatchEvent(new Event('click'));
  run.restart.dispatchEvent(new Event('click'));
  run.seek.value = '10';
  run.seek.dispatchEvent(new Event('input'));
  run.preview.restart();
  stale(10000);
  assert.equal(run.requests.size, 0);
  assert.equal(run.preview.currentTime, 0);
  assert.equal(run.preview.isPlaying, false);
});

test('export locks pause preview controls and thumbnail navigation until released', t => {
  const run = harness(t);
  run.preview.showMonth(2);
  const time = run.preview.currentTime;
  run.preview.setDisabled(true);
  assert.equal(run.play.disabled, true);
  assert.equal(run.seek.disabled, true);
  assert.equal(run.scene.disabled, true);
  run.play.dispatchEvent(new Event('click'));
  run.restart.dispatchEvent(new Event('click'));
  run.clickLogical(18, 567);
  run.preview.play();
  assert.equal(run.preview.currentTime, time);
  assert.equal(run.preview.isPlaying, false);
  run.preview.setDisabled(false);
  assert.equal(run.play.disabled, false);
  run.play.dispatchEvent(new Event('click'));
  assert.equal(run.preview.isPlaying, true);
});

test('intro example can loop while the personal preview keeps its finite duration', t => {
  const run = harness(t, { loop: true });
  run.step(19000);
  assert.equal(run.preview.currentTime, 1);
  assert.equal(run.preview.isPlaying, true);
  assert.equal(run.requests.size, 1);
  run.preview.pause();
  assert.equal(run.requests.size, 0);
});


test('switching language translates a paused scene without changing its time or selected photos', t => {
  const run = harness(t);
  t.after(() => i18n.setLanguage('ko'));
  run.photos[1] = { width: 800, height: 600 };
  run.preview.showMonth(1);
  const time = run.preview.currentTime;
  const photo = run.photos[1];
  i18n.setLanguage('en');
  assert.equal(run.play.textContent, 'Play');
  assert.match(run.readout.textContent, /Paused · February/);
  assert.equal(run.preview.currentTime, time);
  assert.equal(run.preview.isPlaying, false);
  assert.equal(run.photos[1], photo);
});


test('the non-interactive demo loops without controls and resumes only while its screen is active', t => {
  const run = harness(t, {
    play: null, seek: null, clock: null, restart: null, scene: null, readout: null,
    loop: true, resumeOnVisible: true, interactive: false,
  });
  run.step(4000);
  const time = run.preview.currentTime;
  run.clickLogical(20, 560);
  assert.equal(run.preview.isPlaying, true);
  assert.equal(run.preview.currentTime, time);
  run.step(19000);
  assert.equal(run.preview.currentTime, 1);
  run.visibility.hidden = true;
  run.visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(run.preview.isPlaying, false);
  assert.equal(run.requests.size, 0);
  run.setNow(24000);
  run.visibility.hidden = false;
  run.visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(run.preview.isPlaying, true);
  run.step(25000);
  assert.equal(run.preview.currentTime, 2);
  run.preview.pause();
  run.visibility.hidden = true;
  run.visibility.dispatchEvent(new Event('visibilitychange'));
  run.visibility.hidden = false;
  run.visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(run.preview.isPlaying, false, 'An inactive demo must not restart on a different screen.');
});
