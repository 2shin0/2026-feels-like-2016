import assert from 'node:assert/strict';
import test from 'node:test';
import { createResultUrl, DOWNLOAD_NAME } from '../src/export/download.js';

test('result URLs reuse the current blob and revoke old results on replacement and cleanup', () => {
  let count = 0;
  const revoked = [];
  const urls = createResultUrl({ createUrl: () => `blob:result-${++count}`, revokeUrl: url => revoked.push(url) });
  const first = new Blob(['one'], { type: 'video/mp4' });
  assert.equal(urls.set(first), 'blob:result-1');
  assert.equal(urls.set(first), 'blob:result-1');
  assert.equal(count, 1);
  assert.equal(urls.set(new Blob(['two'])), 'blob:result-2');
  assert.deepEqual(revoked, ['blob:result-1']);
  urls.clear();
  urls.clear();
  assert.deepEqual(revoked, ['blob:result-1', 'blob:result-2']);
  assert.equal(DOWNLOAD_NAME, '2026-feels-like-2016.mp4');
});
