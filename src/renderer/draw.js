import { TEMPLATE, FULL_MONTHS, SAMPLE_COLORS } from '../config.js';

// Based on recap-prototype.html, with the requested plain monthly photo area.
export function createDrawing(g, imgs) {
  const { width: W, height: H } = TEMPLATE;
  const full = FULL_MONTHS, colors = SAMPLE_COLORS;
  function txt(s, x, y, size = 14, color = '#222', weight = '400', align = 'left', font = 'Arial') {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(s, x, y);
  }

  // Cover crop, identical for the main photograph and the thumbnail gallery.
  // If no local photo exists for a month, draw a deterministic sample illustration.
  function photo(i, x, y, w, h) {
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    const im = imgs[i];
    if (im) {
      const z = Math.max(w / im.width, h / im.height);
      g.drawImage(im, x + (w - im.width * z) / 2, y + (h - im.height * z) / 2, im.width * z, im.height * z);
    } else {
      const a = colors[i];
      const gr = g.createLinearGradient(x, y, x, y + h);
      gr.addColorStop(0, a[0]); gr.addColorStop(1, a[1]);
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = a[1]; g.beginPath(); g.arc(x + w * .7, y + h * .24, w * .13, 0, Math.PI * 2); g.fill();
      for (let j = 0; j < 3; j++) {
        g.fillStyle = a[j === 2 ? 2 : j]; g.beginPath(); g.moveTo(x, y + h);
        for (let k = 0; k <= 12; k++) g.lineTo(x + k * w / 12, y + h * (.55 + j * .14 + Math.sin(k * 1.3 + i + j) * .10));
        g.lineTo(x + w, y + h); g.fill();
      }
    }
    g.restore();
  }

  function statusBar() {
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, W, 23);
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.arc(9 + i * 6, 11, 2.2, 0, Math.PI * 2); g.fillStyle = '#222'; g.fill();
    }
    txt('LTE', 42, 15, 10);
    txt('20:16', 180, 15, 12, '#222', '600', 'center');
    txt('26%', 319, 15, 10, '#222', '400', 'right');
    g.lineWidth = 1; g.strokeStyle = '#444'; g.strokeRect(325, 6, 23, 10);
    g.fillStyle = '#444'; g.fillRect(327, 8, 5, 6); g.fillRect(350, 9, 2, 4);
  }
  function header(i, album = false) {
    statusBar();
    g.fillStyle = '#fafafa'; g.fillRect(0, 23, W, 51);
    txt('‹  Albums', 10, 52, 16, '#007aff');
    txt(album ? '2026 Memories' : `${full[i]} 2026`, 180, 44, 15, '#111', '600', 'center');
    if (!album) txt(`${i + 1} of 12`, 180, 60, 10, '#888', '400', 'center');
    txt(album ? 'Select' : 'Edit', 348, 52, 15, '#007aff', '400', 'right');
    g.fillStyle = '#ccc'; g.fillRect(0, 73, W, 1);
  }
  function heart(x, y) {
    g.beginPath(); g.moveTo(x, y + 9);
    g.bezierCurveTo(x - 23, y - 5, x - 9, y - 18, x, y - 7);
    g.bezierCurveTo(x + 9, y - 18, x + 23, y - 5, x, y + 9);
    g.fillStyle = '#007aff'; g.fill();
  }
  function footer(i) {
    g.fillStyle = '#fafafa'; g.fillRect(0, 548, W, 92);
    for (let j = 0; j < 12; j++) {
      const x = 5 + j * 29.3;
      photo(j, x, 552, 27, 30);
      if (j === i) { g.strokeStyle = '#007aff'; g.lineWidth = 2; g.strokeRect(x - 1, 551, 29, 32); }
    }
    g.strokeStyle = '#007aff'; g.lineWidth = 1.6;
    g.strokeRect(20, 606, 17, 18);
    g.beginPath(); g.moveTo(28.5, 615); g.lineTo(28.5, 597); g.moveTo(23, 603); g.lineTo(28.5, 597); g.lineTo(34, 603); g.stroke();
    heart(180, 613);
    g.strokeRect(324, 606, 13, 18);
    g.beginPath(); g.moveTo(321, 603); g.lineTo(340, 603); g.moveTo(327, 599); g.lineTo(334, 599); g.stroke();
  }
  function gallery() {
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) photo(i, (i % 3) * 120 + 1, 75 + Math.floor(i / 3) * 120, 118, 118);
    header(0, true);
    txt('12 Photos', 180, 582, 13, '#777', '400', 'center');
    g.fillStyle = '#f8f8f8'; g.fillRect(0, 596, W, 44);
    txt('Photos', 60, 624, 13, '#007aff', '600', 'center');
    txt('Shared', 180, 624, 13, '#888', '400', 'center');
    txt('Albums', 300, 624, 13, '#888', '400', 'center');
  }
  function month(i, x) {
    photo(i, x, 74, W, 474);
  }


  return { txt, photo, statusBar, header, heart, footer, gallery, month };
}
