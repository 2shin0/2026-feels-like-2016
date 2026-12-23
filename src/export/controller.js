import { OUTPUT, TEMPLATE } from '../config.js';
import { i18n, t } from '../i18n.js';

function abortError() { return new DOMException('영상 생성을 취소했습니다.', 'AbortError'); }

// Module loading can be abandoned immediately; an active encoder cannot. Its
// promise must settle before releasing photo canvases or allowing another job.
function waitForModule(promise, signal) {
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const cancel = () => reject(abortError());
    signal.addEventListener('abort', cancel, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', cancel));
  });
}

function validResult(result) {
  const report = result?.report;
  return result?.blob instanceof Blob && result.blob.type === 'video/mp4' && result.blob.size > 0
    && report?.container === 'mp4' && report.codec === 'avc'
    && report.width === OUTPUT.width && report.height === OUTPUT.height
    && report.frameRate === OUTPUT.frameRate && report.frameCount === TEMPLATE.duration * OUTPUT.frameRate
    && report.audioTracks === 0 && Number.isFinite(report.duration)
    && Math.abs(report.duration - TEMPLATE.duration) < .000002;
}

export function createExportController({ state, preview, loadEngine = () => import('./mp4.js') }, environment = globalThis) {
  const listeners = new Set();
  const unbind = [];
  let disposed = false;
  let busy = false;
  let phase = 'idle';
  let support = { status: 'checking', message: '' };
  let progress = { completed: 0, total: TEMPLATE.duration * OUTPUT.frameRate };
  let result = null;
  let cancelReason = 'user';
  let job;
  let enginePromise;
  let checkPromise;

  function getEngine() {
    if (!enginePromise) enginePromise = Promise.resolve().then(loadEngine).catch(error => {
      enginePromise = undefined;
      throw error;
    });
    return enginePromise;
  }
  function message() {
    if (phase === 'ready') return '';
    if (['canceling', 'preparing', 'finalizing', 'validating', 'error'].includes(phase)) return t(`export.${phase}`);
    if (phase === 'encoding') return t('export.encoding', { percent: Math.floor(progress.completed / progress.total * 20) * 5 });
    if (phase === 'canceled') return t(cancelReason === 'user' ? 'export.canceled' : 'export.hidden');
    if (support.status === 'checking') return t('export.checking');
    if (support.status !== 'supported') return support.reason ? t(`support.${support.reason}`) : support.status === 'error' ? t('export.loadError') : support.message;
    if (state.pending) return t('export.loading');
    return state.complete ? t('export.complete') : t('export.incomplete', { count: state.count });
  }
  function snapshot() {
    return {
      phase, busy, support: { ...support }, progress: { ...progress }, result,
      canGenerate: !disposed && !busy && !state.locked && state.complete && support.status === 'supported',
      message: message(),
    };
  }
  function notify() {
    if (!disposed) for (const listener of listeners) listener(snapshot());
  }
  const unsubscribeLanguage = i18n.subscribe(notify);
  function cancel(reason = 'user') {
    if (!busy || !job || job.signal.aborted) return;
    cancelReason = reason;
    phase = 'canceling';
    job.abort();
    notify();
  }
  const unsubscribe = state.subscribe(() => {
    if (busy || disposed) return;
    result = null;
    phase = 'idle';
    notify();
  });
  function listen(node, type, callback) {
    if (!node?.addEventListener) return;
    node.addEventListener(type, callback);
    unbind.push(() => node.removeEventListener(type, callback));
  }
  listen(environment.document, 'visibilitychange', () => {
    if (environment.document.hidden) cancel('hidden');
  });
  listen(environment, 'pagehide', () => cancel('hidden'));

  return {
    get snapshot() { return snapshot(); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    checkSupport() {
      if (disposed || busy) return Promise.resolve(false);
      if (checkPromise) return checkPromise;
      support = { status: 'checking', message: '' };
      notify();
      checkPromise = (async () => {
        try {
          const engine = await getEngine();
          const checked = await engine.checkExportSupport();
          if (disposed) return false;
          support = { status: checked.supported ? 'supported' : 'unsupported', message: checked.message, reason: checked.reason };
          return checked.supported;
        } catch {
          if (!disposed) support = { status: 'error', message: '영상 생성 기능을 불러오지 못했습니다. 지원 다시 확인을 눌러 주세요.' };
          return false;
        } finally {
          checkPromise = undefined;
          notify();
        }
      })();
      return checkPromise;
    },
    async generate() {
      if (!snapshot().canGenerate || environment.document?.hidden) return false;
      let lease;
      try { lease = state.acquireExportPhotos(); } catch { return false; }
      busy = true;
      phase = 'preparing';
      result = null;
      cancelReason = 'user';
      progress = { completed: 0, total: TEMPLATE.duration * OUTPUT.frameRate };
      const current = new AbortController();
      job = current;
      try {
        preview.pause();
        notify();
        const engine = await waitForModule(getEngine(), current.signal);
        if (current.signal.aborted) throw abortError();
        const encoded = await engine.encodeRecap({
          photos: lease.photos, signal: current.signal,
          onProgress(update) {
            if (disposed || current.signal.aborted) return;
            if (['encoding', 'finalizing', 'validating'].includes(update.phase)) phase = update.phase;
            progress = { completed: update.completed, total: update.total };
            notify();
          },
        });
        if (disposed || current.signal.aborted) throw abortError();
        if (!validResult(encoded)) throw new Error('Unexpected output format.');
        result = { blob: encoded.blob, report: { ...encoded.report } };
        phase = 'ready';
        return true;
      } catch (error) {
        result = null;
        if (current.signal.aborted || error?.name === 'AbortError') phase = 'canceled';
        else phase = 'error';
        return false;
      } finally {
        lease.release();
        busy = false;
        job = undefined;
        notify();
      }
    },
    cancel,
    discardResult() {
      if (disposed || busy) return false;
      result = null;
      phase = 'idle';
      notify();
      return true;
    },
    dispose() {
      if (disposed) return;
      cancel('hidden');
      disposed = true;
      result = null;
      unsubscribe();
      unsubscribeLanguage();
      for (const remove of unbind) remove();
      listeners.clear();
      // The job's finally releases its photo lease after encoder cleanup.
    },
  };
}
