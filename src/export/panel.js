import { createResultUrl, DOWNLOAD_NAME } from './download.js';
import { i18n, t } from '../i18n.js';

export function createExportPanel({ root, controller, preview, picker, resultUrl = createResultUrl() }) {
  const find = id => root.querySelector(`#${id}`);
  const create = find('export-create');
  const cancel = find('export-cancel');
  const retry = find('export-check');
  const status = find('export-status');
  const progress = find('export-progress');
  const result = find('export-result');
  const video = find('export-video');
  const download = find('export-download');
  const playback = find('export-playback');
  const downloadStatus = find('download-status');
  const bindings = [];
  let currentResult;
  let currentUrl;
  let viewError = '';
  let previousBusy;
  let playbackKey = '';
  let downloadKey = '';
  let lastSnapshot;

  function renderResultText() {
    playback.textContent = playbackKey ? t(playbackKey) : '';
    playback.hidden = !playbackKey;
    downloadStatus.textContent = downloadKey ? t(downloadKey) : '';
    downloadStatus.hidden = !downloadKey;
  }
  function disableDownload() {
    download.removeAttribute('href');
    download.setAttribute('aria-disabled', 'true');
    download.tabIndex = -1;
  }
  function clearResult() {
    currentResult = null;
    currentUrl = undefined;
    viewError = '';
    playbackKey = '';
    downloadKey = '';
    result.hidden = true;
    video.pause();
    video.removeAttribute('src');
    video.load();
    disableDownload();
    renderResultText();
    resultUrl.clear();
  }
  function showResult(next) {
    if (next === currentResult) return;
    clearResult();
    if (!next) return;
    currentResult = next;
    try {
      currentUrl = resultUrl.set(next.blob);
      video.src = currentUrl;
      download.download = DOWNLOAD_NAME;
      // The controller publishes a result only after MP4 validation. Browser
      // preview support is independent from downloading this completed file.
      download.href = currentUrl;
      download.setAttribute('aria-disabled', 'false');
      download.tabIndex = 0;
      result.hidden = false;
    } catch {
      viewError = 'result.openError';
      currentUrl = undefined;
      video.removeAttribute('src');
      disableDownload();
      resultUrl.clear();
    }
  }
  function render(snapshot) {
    lastSnapshot = snapshot;
    if (previousBusy !== snapshot.busy) {
      previousBusy = snapshot.busy;
      picker.setDisabled(snapshot.busy);
      preview.setDisabled(snapshot.busy);
    }
    root.setAttribute('aria-busy', String(snapshot.busy));
    create.disabled = !snapshot.canGenerate;
    create.textContent = t('action.create');
    cancel.hidden = !snapshot.busy;
    cancel.disabled = snapshot.phase === 'canceling';
    retry.hidden = !['error', 'unsupported'].includes(snapshot.support.status);
    retry.disabled = snapshot.busy;
    progress.hidden = !snapshot.busy;
    progress.max = snapshot.progress.total;
    if (snapshot.phase === 'encoding') progress.value = snapshot.progress.completed;
    else progress.removeAttribute('value');
    showResult(snapshot.result);
    renderResultText();
    const message = viewError ? t(viewError) : snapshot.phase === 'ready' ? '' : snapshot.message;
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message || (!viewError && snapshot.phase === 'idle' && snapshot.support.status === 'supported');
  }
  function listen(node, type, listener) {
    node.addEventListener(type, listener);
    bindings.push(() => node.removeEventListener(type, listener));
  }
  listen(create, 'click', () => { void controller.generate(); });
  listen(cancel, 'click', () => controller.cancel());
  listen(retry, 'click', () => { void controller.checkSupport(); });
  listen(download, 'click', event => {
    if (!currentResult || !currentUrl || viewError) { event.preventDefault(); return; }
    downloadKey = 'result.requested';
    renderResultText();
  });
  listen(video, 'loadedmetadata', () => {
    if (!currentResult) return;
    const report = currentResult.report;
    playbackKey = video.videoWidth === report.width && video.videoHeight === report.height
      && Math.abs(video.duration - report.duration) < .01 ? '' : 'result.metadataMismatch';
    renderResultText();
  });
  listen(video, 'playing', () => { playbackKey = ''; renderResultText(); });
  listen(video, 'error', () => {
    if (!currentResult || viewError) return;
    playbackKey = 'result.playError';
    renderResultText();
  });
  const unsubscribe = controller.subscribe(render);
  const unsubscribeLanguage = i18n.subscribe(() => render(lastSnapshot));
  render(controller.snapshot);
  return {
    dispose() {
      unsubscribe();
      unsubscribeLanguage();
      for (const remove of bindings) remove();
      clearResult();
    },
  };
}
