import { TEMPLATE } from './config.js';
import { renderFrame } from './renderer/render-frame.js';
import { getFrameState } from './renderer/timeline.js';
import { i18n, t, uiError } from './i18n.js';

// Hit area follows the existing footer's 12 thumbnails, in 360 x 640 logical
// coordinates. Scene selection also provides a larger, keyboard-accessible UI.
export function thumbnailMonthAtPoint(time, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || getFrameState(time).scene !== 'month'
    || x < 5 || x >= 355 || y < 551 || y >= 584) return null;
  return Math.min(11, Math.floor((x - 5) / 29.3));
}

export function createPreview({ canvas, play, seek, clock, restart, scene, readout, getPhotos, loop = false, resumeOnVisible = false, interactive = true }, environment = globalThis) {
  const context = canvas.getContext('2d');
  if (!context) throw uiError('error.preview');
  const visibility = environment.document;
  const now = () => environment.performance.now();
  const bindings = [];
  let time = 0;
  let running = !visibility?.hidden;
  let resumeWhenVisible = resumeOnVisible && Boolean(visibility?.hidden);
  let last = now();
  let request = null;
  let disposed = false;
  let disabled = false;

  function draw() {
    renderFrame(context, time, getPhotos());
    const frame = getFrameState(time);
    const value = frame.scene === 'month' ? String(frame.active) : frame.scene;
    const label = frame.scene === 'month' ? `${i18n.month(frame.active)} · ${frame.active + 1} / 12`
      : t(frame.scene === 'intro' ? 'preview.intro' : 'preview.outro');
    const ended = time >= TEMPLATE.duration;
    if (seek) {
      seek.value = String(time);
      seek.setAttribute('aria-valuetext', t('preview.position', { time: time.toFixed(1), duration: TEMPLATE.duration, label }));
    }
    if (clock) clock.textContent = `${time.toFixed(1)} / ${TEMPLATE.duration}s`;
    if (play) {
      play.textContent = t(running ? 'preview.pause' : ended ? 'preview.replay' : 'preview.play');
      play.setAttribute('aria-label', t(running ? 'preview.pauseLabel' : ended ? 'preview.replayLabel' : 'preview.playLabel'));
    }
    if (scene && scene.value !== value) scene.value = value;
    const message = ended ? t('preview.ended') : `${t(running ? 'preview.playing' : 'preview.paused')} · ${label}`;
    if (readout && readout.textContent !== message) readout.textContent = message;
    canvas.setAttribute('aria-label', t('preview.canvas', { label }));
    if (frame.scene !== 'month' && canvas.style) canvas.style.cursor = '';
  }

  function cancelRequest() {
    if (request !== null) environment.cancelAnimationFrame(request);
    request = null;
  }
  function advance(timestamp) {
    if (!running) return;
    const next = time + Math.max(0, (timestamp - last) / 1000);
    time = loop ? next % TEMPLATE.duration : Math.min(TEMPLATE.duration, next);
    last = timestamp;
    if (time >= TEMPLATE.duration) {
      running = false;
      cancelRequest();
    }
  }
  function schedule() {
    if (!disposed && running && request === null) request = environment.requestAnimationFrame(tick);
  }
  function tick(timestamp) {
    request = null;
    if (disposed || !running) return;
    advance(timestamp);
    draw();
    schedule();
  }
  function pause() {
    if (disposed) return;
    resumeWhenVisible = false;
    advance(now());
    running = false;
    cancelRequest();
    draw();
  }
  function start() {
    if (disposed || disabled || running || visibility?.hidden) return;
    resumeWhenVisible = false;
    if (time >= TEMPLATE.duration) time = 0;
    last = now();
    running = true;
    draw();
    schedule();
  }
  function seekTo(seconds, autoplay = false) {
    if (!Number.isFinite(seconds)) throw new TypeError('재생 위치가 올바르지 않습니다.');
    if (disposed || disabled) return;
    cancelRequest();
    time = Math.max(0, Math.min(TEMPLATE.duration, seconds));
    last = now();
    running = autoplay && time < TEMPLATE.duration && !visibility?.hidden;
    resumeWhenVisible = resumeOnVisible && autoplay && time < TEMPLATE.duration && Boolean(visibility?.hidden);
    draw();
    schedule();
  }
  function showMonth(index) {
    if (!Number.isInteger(index) || index < 0 || index >= 12) throw new RangeError('월 번호가 올바르지 않습니다.');
    seekTo(TEMPLATE.introEnd + TEMPLATE.monthDuration * index + .05);
  }
  function showScene() {
    if (scene.value === 'intro') seekTo(0);
    else if (scene.value === 'outro') seekTo(TEMPLATE.monthsEnd);
    else if (/^(?:[0-9]|1[01])$/.test(scene.value)) showMonth(Number(scene.value));
  }
  function pointMonth(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return thumbnailMonthAtPoint(time,
      (event.clientX - rect.left) * TEMPLATE.width / rect.width,
      (event.clientY - rect.top) * TEMPLATE.height / rect.height);
  }
  function listen(node, type, listener) {
    if (!node) return;
    node.addEventListener(type, listener);
    bindings.push(() => node.removeEventListener(type, listener));
  }
  listen(play, 'click', () => { if (!disabled) { if (running) pause(); else start(); } });
  listen(restart, 'click', () => seekTo(0, true));
  listen(seek, 'pointerdown', pause);
  listen(seek, 'input', () => seekTo(Number(seek.value)));
  listen(scene, 'focus', pause);
  listen(scene, 'change', showScene);
  if (interactive) {
    listen(canvas, 'click', event => {
      const index = pointMonth(event);
      if (index !== null) showMonth(index);
    });
    listen(canvas, 'pointermove', event => {
      if (canvas.style) canvas.style.cursor = disabled || pointMonth(event) === null ? '' : 'pointer';
    });
    listen(canvas, 'pointerleave', () => { if (canvas.style) canvas.style.cursor = ''; });
  }
  listen(visibility, 'visibilitychange', () => {
    if (visibility.hidden) {
      const resume = resumeOnVisible && running;
      pause();
      resumeWhenVisible = resume;
    } else if (resumeWhenVisible) {
      resumeWhenVisible = false;
      start();
    }
  });
  const unsubscribeLanguage = i18n.subscribe(draw);
  draw();
  schedule();

  return {
    get currentTime() { return time; },
    get isPlaying() { return running; },
    play: start,
    pause,
    reset() { seekTo(0); },
    restart() { seekTo(0, true); },
    seekTo,
    showMonth,
    setDisabled(value) {
      if (disposed) return;
      disabled = Boolean(value);
      if (disabled) pause();
      for (const control of [play, seek, restart, scene]) if (control) control.disabled = disabled;
      canvas.setAttribute('aria-disabled', String(disabled));
      if (disabled && canvas.style) canvas.style.cursor = '';
    },
    refresh() {
      if (disposed) return;
      advance(now());
      draw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      cancelRequest();
      unsubscribeLanguage();
      for (const unbind of bindings) unbind();
      if (canvas.style) canvas.style.cursor = '';
    },
  };
}
