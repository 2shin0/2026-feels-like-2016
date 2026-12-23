import { i18n } from '../src/i18n.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createExportPanel } from '../src/export/panel.js';
import { createResultUrl } from '../src/export/download.js';

function harness(t, { failUrl = false } = {}) {
  function element() {
    const node = Object.assign(new EventTarget(), { textContent: '', hidden: false, disabled: false, pause() {}, load() {} });
    node.setAttribute = (name, value) => { node[name] = value; };
    node.removeAttribute = name => { delete node[name]; };
    return node;
  }
  const ids = ['export-create', 'export-cancel', 'export-check', 'export-status', 'export-progress', 'export-result', 'export-video', 'export-download', 'export-playback', 'download-status'];
  const nodes = Object.fromEntries(ids.map(id => [id, element()]));
  Object.assign(nodes['export-video'], { videoWidth: 1080, videoHeight: 1920, duration: 18 });
  const root = Object.assign(element(), { querySelector: selector => nodes[selector.slice(1)] });
  const listeners = new Set();
  const controller = {
    snapshot: { phase: 'idle', busy: false, support: { status: 'supported' }, progress: { completed: 0, total: 540 }, result: null, canGenerate: false, message: 'Select photos.' },
    subscribe(callback) { listeners.add(callback); return () => listeners.delete(callback); },
    generate: async () => {}, cancel() {}, checkSupport: async () => {},
  };
  const locks = [];
  const revoked = [];
  let urls = 0;
  const panel = createExportPanel({
    root, controller,
    preview: { setDisabled: disabled => locks.push(['preview', disabled]) },
    picker: { setDisabled: disabled => locks.push(['picker', disabled]) },
    resultUrl: createResultUrl({
      createUrl: () => { if (failUrl) throw new Error('URL unavailable'); return `blob:result-${++urls}`; },
      revokeUrl: url => revoked.push(url),
    }),
  });
  t.after(() => panel.dispose());
  return {
    panel, nodes, locks, revoked,
    change(update) {
      controller.snapshot = { ...controller.snapshot, ...update };
      for (const callback of listeners) callback(controller.snapshot);
    },
    get urls() { return urls; },
  };
}
const result = () => ({
  blob: new Blob(['test'], { type: 'video/mp4' }),
  report: { width: 1080, height: 1920, duration: 18 },
});

test('completed results get one local download URL which is revoked when photos change', t => {
  const run = harness(t);
  const output = result();
  run.change({ phase: 'ready', result: output, canGenerate: true });
  assert.equal(run.nodes['export-result'].hidden, false);
  assert.equal(run.nodes['export-video'].src, 'blob:result-1');
  assert.equal(run.nodes['export-download'].href, 'blob:result-1');
  assert.equal(run.nodes['export-download']['aria-disabled'], 'false');
  assert.equal(run.nodes['export-download'].href, 'blob:result-1');
  assert.equal(run.nodes['export-download'].download, '2026-feels-like-2016.mp4');
  run.change({ message: 'same result' });
  assert.equal(run.urls, 1);
  run.nodes['export-download'].dispatchEvent(new Event('click'));
  assert.match(run.nodes['download-status'].textContent, /요청했습니다/);
  run.change({ phase: 'idle', result: null, canGenerate: false });
  assert.equal(run.nodes['export-result'].hidden, true);
  assert.equal(run.nodes['export-download'].href, undefined);
  assert.equal(run.nodes['export-video'].src, undefined);
  assert.deepEqual(run.revoked, ['blob:result-1']);
  run.change({ phase: 'ready', result: result(), canGenerate: true });
  run.panel.dispose();
  assert.deepEqual(run.revoked, ['blob:result-1', 'blob:result-2']);
});

test('finishing frame supply never enables a download before file validation completes', t => {
  const run = harness(t);
  run.change({ phase: 'encoding', busy: true, progress: { completed: 540, total: 540 } });
  assert.equal(run.nodes['export-create'].disabled, true);
  assert.equal(run.nodes['export-cancel'].hidden, false);
  assert.equal(run.nodes['export-progress'].value, 540);
  assert.equal(run.nodes['export-result'].hidden, true);
  assert.equal(run.urls, 0);
  run.change({ phase: 'finalizing' });
  assert.equal(run.nodes['export-progress'].value, undefined);
  run.change({ phase: 'canceling' });
  assert.equal(run.nodes['export-cancel'].disabled, true);
  assert.deepEqual(run.locks.slice(-2), [['picker', true], ['preview', true]]);
  run.change({ phase: 'canceled', busy: false });
  assert.deepEqual(run.locks.slice(-2), [['picker', false], ['preview', false]]);
});

test('failure to open a result never exposes a broken download link', t => {
  const run = harness(t, { failUrl: true });
  run.change({ phase: 'ready', result: result(), canGenerate: true });
  assert.equal(run.nodes['export-result'].hidden, true);
  assert.equal(run.nodes['export-download'].href, undefined);
  assert.match(run.nodes['export-status'].textContent, /다시 만들어/);
});

test('validated output downloads immediately, including when the native preview cannot play', t => {
  const run = harness(t);
  const beforeReady = new Event('click', { cancelable: true });
  run.nodes['export-download'].dispatchEvent(beforeReady);
  assert.equal(beforeReady.defaultPrevented, true);
  run.change({ phase: 'ready', result: result(), canGenerate: true });
  assert.equal(run.nodes['export-download'].href, 'blob:result-1');
  assert.equal(run.nodes['export-download']['aria-disabled'], 'false');
  assert.equal(run.nodes['export-download'].tabIndex, 0);
  assert.equal(run.nodes['export-status'].hidden, true);
  assert.equal(run.nodes['export-playback'].hidden, true);
  assert.equal(run.nodes['download-status'].hidden, true);
  run.nodes['export-video'].dispatchEvent(new Event('loadedmetadata'));
  assert.equal(run.nodes['export-playback'].hidden, true);
  run.nodes['export-video'].dispatchEvent(new Event('error'));
  assert.equal(run.nodes['export-playback'].hidden, false);
  assert.match(run.nodes['export-playback'].textContent, /다운로드/);
  assert.equal(run.nodes['export-download'].href, 'blob:result-1');
  const download = new Event('click', { cancelable: true });
  run.nodes['export-download'].dispatchEvent(download);
  assert.equal(download.defaultPrevented, false);
  run.change({ result: result() });
  assert.equal(run.nodes['export-download'].href, 'blob:result-2');
  assert.deepEqual(run.revoked, ['blob:result-1']);
  run.change({ phase: 'idle', result: null });
  assert.equal(run.nodes['export-download'].href, undefined);
  assert.equal(run.nodes['export-download']['aria-disabled'], 'true');
});


test('switching language keeps immediate download access and the same result URL', t => {
  const run = harness(t);
  t.after(() => i18n.setLanguage('ko'));
  run.change({ phase: 'ready', result: result(), canGenerate: true });
  run.nodes['export-video'].dispatchEvent(new Event('playing'));
  const url = run.nodes['export-download'].href;
  i18n.setLanguage('en');
  assert.equal(run.nodes['export-create'].textContent, 'Create recap');
  assert.equal(run.nodes['download-status'].hidden, true);
  run.nodes['export-download'].dispatchEvent(new Event('click'));
  assert.match(run.nodes['download-status'].textContent, /Download requested/);
  assert.equal(run.nodes['export-download'].href, url);
  assert.equal(run.nodes['export-download']['aria-disabled'], 'false');
  assert.equal(run.urls, 1);
  assert.deepEqual(run.revoked, []);
  i18n.setLanguage('ko');
  assert.equal(run.nodes['export-download'].href, url);
});
