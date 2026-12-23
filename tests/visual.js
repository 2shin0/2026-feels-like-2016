import { renderFrame } from '../src/renderer/render-frame.js';
import { approvedReference } from './approved-reference.js';

// Development-only, same-origin pixel comparison. Never included in dist/.
const result = document.getElementById('result');
const frame = document.querySelector('iframe');
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });

async function run() {
  const html = await fetch('/recap-prototype.html').then(response => response.text());
  const loaded = new Promise(resolve => frame.onload = resolve);
  frame.srcdoc = approvedReference(html).replace('draw(); requestAnimationFrame(tick);',
    'window.reference = { render(time, photos) { imgs = photos; renderFrame(time); } };');
  await loaded;
  const source = frame.contentDocument.getElementById('retro');
  const sourceContext = source.getContext('2d', { willReadFrequently: true });
  const fixtures = Array.from({ length: 12 }, (_, index) => {
    const photo = document.createElement('canvas');
    photo.width = 200 + index * 17;
    photo.height = 300 - index * 9;
    const ctx = photo.getContext('2d');
    ctx.fillStyle = `hsl(${index * 30} 60% 55%)`;
    ctx.fillRect(0, 0, photo.width, photo.height);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, photo.width / 3, photo.height / 3);
    ctx.fillStyle = '#222';
    ctx.fillRect(photo.width / 2, photo.height / 2, 12, photo.height / 2);
    return photo;
  });

  let checked = 0;
  function compare(time, photos) {
    frame.contentWindow.reference.render(time, photos);
    renderFrame(context, time, photos);
    const expected = new Uint32Array(sourceContext.getImageData(0, 0, source.width, source.height).data.buffer);
    const actual = new Uint32Array(context.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    for (let i = 0; i < actual.length; i++) {
      if (actual[i] !== expected[i]) throw new Error(`픽셀 불일치: ${time}s, 위치 ${i}`);
    }
    checked++;
  }

  for (const photos of [[], fixtures]) {
    for (let index = 0; index < 540; index++) {
      compare(index / 30, photos);
      if (index % 30 === 0) {
        result.textContent = `비교 중: ${checked}프레임`;
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
  }

  source.width = canvas.width = 1080;
  source.height = canvas.height = 1920;
  sourceContext.setTransform(3, 0, 0, 3, 0, 0);
  for (const time of [0, 1.8, 2.65, 2.8, 8.1, 14.5, 15.6, 17.9]) compare(time, fixtures);
  result.textContent = `PASS · ${checked}프레임 픽셀 일치\n360 × 640: 샘플/사진 각 540프레임\n1080 × 1920: 주요 장면 8프레임\n실제 모바일 인코딩 검증은 다음 단계입니다.`;
}

run().catch(error => {
  result.textContent = `FAIL · ${error.message}`;
  console.error(error);
});
