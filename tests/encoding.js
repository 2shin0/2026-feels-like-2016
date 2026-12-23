import { checkExportSupport } from '../src/export/capabilities.js';
import { encodeRecap } from '../src/export/mp4.js';
import { verifyMp4Decode } from '../src/export/verify-decode.js';
import { renderFrame } from '../src/renderer/render-frame.js';
import { disposePhotos } from '../src/photos.js';

const byId = id => document.getElementById(id);
const status = byId('encoding-status');
const progress = byId('progress');
const details = byId('details');
const video = byId('result-video');
const download = byId('download');
const playback = byId('playback-status');
const mode = byId('photo-mode');
const context = byId('test-preview').getContext('2d');
const events = new AbortController();
let controller;
let objectUrl;
let generated;
let diagnostics = {};
let photos = [];

function makeFixtures() {
  return Array.from({ length: 12 }, (_, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = index % 2 ? 640 : 960;
    canvas.height = index % 2 ? 960 : 640;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = `hsl(${index * 30} 45% 60%)`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.fillRect(canvas.width / 4, 0, canvas.width / 8, canvas.height);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 80px Arial';
    ctx.fillText(String(index + 1), canvas.width / 2, canvas.height / 2);
    return canvas;
  });
}

function updatePhotos() {
  disposePhotos(photos);
  photos = mode.value === 'fixtures' ? makeFixtures() : [];
  renderFrame(context, 2.75, photos);
}

function showDetails() { details.textContent = JSON.stringify(diagnostics, null, 2); }

function setBusy(busy, cancelable = false) {
  for (const id of ['check', 'probe', 'full', 'decode']) byId(id).disabled = busy;
  mode.disabled = busy;
  byId('cancel').hidden = !busy || !cancelable;
  progress.hidden = !busy || !cancelable;
  if (busy) progress.value = 0;
}

function onProgress({ phase, completed, total }) {
  progress.max = total;
  progress.value = completed;
  const names = { encoding: '프레임 생성', finalizing: 'MP4 마무리', validating: '파일 규격 확인', decoding: '프레임 디코드' };
  status.textContent = `${names[phase]} · ${completed}/${total}`;
}

function clearResult() {
  generated = undefined;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.hidden = true;
  playback.hidden = true;
  download.hidden = true;
  download.removeAttribute('href');
  byId('decode').hidden = true;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = undefined;
}

async function checkSupport() {
  if (controller) return;
  setBusy(true);
  try {
    const support = await checkExportSupport();
    diagnostics = { support, encoding: '미실행', decoding: '미실행' };
    showDetails();
    status.textContent = support.message;
  } finally {
    setBusy(false);
  }
}

async function generate(full) {
  if (controller || byId('check').disabled) return;
  controller = new AbortController();
  setBusy(true, true);
  clearResult();
  diagnostics = { encoding: '진행 중', decoding: '미실행', source: mode.value };
  showDetails();
  const started = performance.now();
  try {
    const duration = full ? 18 : 1;
    const result = await encodeRecap({
      photos, duration, startTime: full ? 0 : 2.4,
      signal: controller.signal, onProgress,
    });
    generated = result;
    diagnostics = {
      encoding: 'PASS', containerAndTiming: 'PASS', decoding: '미실행',
      source: mode.value, report: result.report,
      bytes: result.blob.size, elapsedSeconds: (performance.now() - started) / 1000,
      actualEncoderConfig: result.encoderConfig,
    };
    showDetails();
    objectUrl = URL.createObjectURL(result.blob);
    video.src = objectUrl;
    video.hidden = false;
    playback.hidden = false;
    playback.textContent = '파일 규격 확인 완료 · 재생 및 전체 프레임 디코드는 별도로 확인해 주세요.';
    download.href = objectUrl;
    download.download = `2026-feels-like-2016-${full ? '18s' : '1s-test'}.mp4`;
    download.hidden = false;
    byId('decode').hidden = false;
    status.textContent = `${duration}초 MP4 생성·파일 규격 확인 완료`;
  } catch (error) {
    diagnostics.encoding = error.name === 'AbortError' ? '취소' : 'FAIL';
    diagnostics.error = error.message;
    showDetails();
    status.textContent = error.name === 'AbortError' ? '작업을 취소했습니다. 다시 시험할 수 있습니다.' : `생성 실패 · ${error.message}`;
  } finally {
    controller = undefined;
    setBusy(false);
  }
}

async function decode() {
  if (controller || !generated) return;
  controller = new AbortController();
  setBusy(true, true);
  diagnostics.decoding = '진행 중';
  showDetails();
  try {
    diagnostics.decoded = await verifyMp4Decode(generated.blob, {
      duration: Math.round(generated.report.duration * 30) / 30,
      signal: controller.signal, onProgress,
    });
    diagnostics.decoding = 'PASS';
    status.textContent = `전체 ${diagnostics.decoded.decodedFrames}프레임 디코드 확인 완료`;
  } catch (error) {
    diagnostics.decoding = error.name === 'AbortError' ? '취소' : 'FAIL';
    diagnostics.decodeError = error.message;
    status.textContent = `디코드 확인 ${diagnostics.decoding} · ${error.message}`;
  } finally {
    showDetails();
    controller = undefined;
    setBusy(false);
  }
}

function listen(node, type, handler) { node.addEventListener(type, handler, { signal: events.signal }); }
listen(byId('check'), 'click', checkSupport);
listen(byId('probe'), 'click', () => generate(false));
listen(byId('full'), 'click', () => generate(true));
listen(byId('cancel'), 'click', () => controller?.abort());
listen(byId('decode'), 'click', decode);
listen(mode, 'change', updatePhotos);
listen(document, 'visibilitychange', () => { if (document.hidden) controller?.abort(); });
listen(video, 'loadedmetadata', () => {
  if (!generated) return;
  playback.textContent = video.videoWidth === 1080 && video.videoHeight === 1920
    && Math.abs(video.duration - generated.report.duration) < .01
    ? '재생기에서 크기·길이 확인 완료 · 재생 버튼으로 움직임을 확인해 주세요.'
    : '재생기에서 읽은 크기·길이가 예상과 다릅니다.';
});
listen(video, 'error', () => { if (generated) playback.textContent = '브라우저 재생 실패 · 전체 프레임 디코드와 다른 기기 재생을 확인해 주세요.'; });

function dispose() {
  controller?.abort();
  events.abort();
  clearResult();
  disposePhotos(photos);
}
listen(window, 'pagehide', event => { if (!event.persisted) dispose(); });
if (import.meta.hot) import.meta.hot.dispose(dispose);
updatePhotos();
void checkSupport();
