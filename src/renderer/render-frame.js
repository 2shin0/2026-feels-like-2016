import { TEMPLATE } from '../config.js';
import { createDrawing } from './draw.js';
import { getFrameState } from './timeline.js';

// Preview and future MP4 export share this exact renderer. Draw at the target
// resolution with the prototype's logical coordinates; never upscale a bitmap.
export function renderFrame(g, time, photos = []) {
  const frame = getFrameState(time);
  const { width: W, height: H } = TEMPLATE;
  const { txt, gallery, month, header, footer } = createDrawing(g, photos);
  g.save();
  try {
    g.setTransform(g.canvas.width / W, 0, 0, g.canvas.height / H, 0, 0);
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, W, H);
    if (frame.scene === 'intro') {
      gallery();
      g.fillStyle = '#0006'; g.fillRect(0, 74, W, 481);
      txt('2026', 180, 284, 83, '#fff', '700', 'center');
      txt('feels like 2016.', 180, 322, 26, '#fff', '400', 'center', 'Georgia');
    } else if (frame.scene === 'month') {
      g.save(); g.beginPath(); g.rect(0, 74, W, 474); g.clip();
      if (frame.swiping) {
        month(frame.index, -W * frame.offset);
        month(frame.index + 1, W * (1 - frame.offset));
      } else {
        month(frame.index, 0);
      }
      g.restore();
      header(frame.active); footer(frame.active);
    } else {
      gallery();
      g.fillStyle = '#0005'; g.fillRect(0, 74, W, 481);
      txt('2026', 180, 268, 76, 'white', '700', 'center');
      txt('12 months. 12 memories.', 180, 306, 19, 'white', '400', 'center');
      txt('Your memories have been saved ♡', 180, 342, 15, 'white', '400', 'center');
    }
  } finally {
    g.restore();
  }
}
