import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createI18n, detectLanguage, MESSAGES, mountLanguage } from '../src/i18n.js';

test('preferred supported browser language wins and other languages fall back to English', () => {
  assert.equal(detectLanguage(['ko-KR', 'en-US']), 'ko');
  assert.equal(detectLanguage(['en-GB', 'ko-KR']), 'en');
  assert.equal(detectLanguage(['fr-FR', 'ko']), 'ko');
  assert.equal(detectLanguage(['ja-JP']), 'en');
  assert.equal(detectLanguage([]), 'en');
});

test('all bundled messages have both languages and matching interpolation fields', () => {
  for (const [key, pair] of Object.entries(MESSAGES)) {
    assert.equal(pair.length, 2, key);
    assert.ok(pair.every(value => typeof value === 'string' && value.length), key);
    const fields = value => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
    assert.deepEqual(fields(pair[0]), fields(pair[1]), key);
  }
});

test('HTML translation keys exist and language switches update accessible page text in place', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const match of html.matchAll(/data-i18n(?:-aria-label|-content)?="([^"]+)"/g)) assert.ok(MESSAGES[match[1]], match[1]);
  const locale = createI18n('en');
  const title = { dataset: { i18n: 'photos.title' }, textContent: '' };
  const meta = { getAttribute: () => 'meta.description', setAttribute(name, value) { this[name] = value; } };
  const month = { dataset: { month: '0' }, textContent: '' };
  const buttons = ['ko', 'en'].map(language => Object.assign(new EventTarget(), {
    dataset: { language }, setAttribute(name, value) { this[name] = value; },
  }));
  const root = { documentElement: { lang: '' }, querySelectorAll: selector => ({
    '[data-i18n]': [title], '[data-i18n-content]': [meta], '[data-month]': [month], '[data-language]': buttons,
  })[selector] || [] };
  const unmount = mountLanguage(root, locale);
  assert.equal(root.documentElement.lang, 'en');
  assert.equal(month.textContent, 'January');
  assert.equal(buttons[1]['aria-pressed'], 'true');
  buttons[0].dispatchEvent(new Event('click'));
  assert.equal(root.documentElement.lang, 'ko');
  assert.equal(title.textContent, '당신의 12개월을 골라주세요.');
  assert.equal(month.textContent, '1월');
  assert.equal(buttons[0]['aria-pressed'], 'true');
  assert.match(meta.content, /월별 사진/);
  unmount();
  buttons[1].dispatchEvent(new Event('click'));
  assert.equal(locale.language, 'ko');
});

test('language updates do not notify twice and can be unsubscribed', () => {
  const locale = createI18n('en');
  let updates = 0;
  const stop = locale.subscribe(() => updates++);
  locale.setLanguage('en');
  locale.setLanguage('ko');
  assert.equal(updates, 1);
  assert.equal(locale.t('export.encoding', { percent: 50 }), '영상을 만들고 있습니다. 50%');
  stop();
  locale.setLanguage('en');
  assert.equal(updates, 1);
  assert.throws(() => locale.setLanguage('fr'), /Unsupported/);
});


test('the generating description has an explicit sentence break in both languages', () => {
  for (const language of ['ko', 'en']) {
    const locale = createI18n(language);
    assert.equal(locale.t('generating.description').split('\n').length, 2);
  }
});
