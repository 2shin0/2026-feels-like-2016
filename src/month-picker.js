import { MONTHS } from './config.js';
import { createDrawing } from './renderer/draw.js';
import { i18n, t, uiError } from './i18n.js';

export function createMonthPicker({ list, state }) {
  const events = new AbortController();
  let disabled = false;
  const rows = MONTHS.map((_, index) => {
    const item = document.createElement('li');
    item.className = 'month-slot';
    const label = document.createElement('label');
    label.className = 'file-label month-select';
    const name = document.createElement('span');
    name.className = 'month-name';
    const thumbnail = document.createElement('canvas');
    thumbnail.className = 'month-thumbnail';
    thumbnail.width = 108;
    thumbnail.height = 142;
    thumbnail.setAttribute('aria-hidden', 'true');
    const context = thumbnail.getContext('2d');
    if (!context) throw uiError('error.picker');
    const action = document.createElement('span');
    action.className = 'month-action';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.id = `month-photo-${index + 1}`;
    input.setAttribute('aria-describedby', `month-error-${index + 1}`);
    label.append(name, thumbnail, action, input);
    const error = document.createElement('p');
    error.id = `month-error-${index + 1}`;
    error.className = 'month-error';
    error.hidden = true;
    item.append(label, error);
    list.append(item);
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      if (file && !disabled) void state.select(index, file);
    }, { signal: events.signal });
    return { item, input, label, name, thumbnail, context, action, error, lastPhoto: undefined };
  });

  function render() {
    const slots = state.slots;
    const photos = state.photos;
    rows.forEach((row, index) => {
      const slot = slots[index];
      const month = i18n.month(index);
      row.name.textContent = i18n.language === 'ko' ? `${month} · ${MONTHS[index]}` : month;
      row.item.setAttribute('aria-busy', String(slot.loading));
      row.label.classList.toggle('has-photo', Boolean(slot.photo));
      row.input.disabled = disabled;
      row.input.setAttribute('aria-label', t('photos.inputLabel', { month, action: t(slot.photo ? 'photos.replace' : 'photos.select') }));
      row.input.setAttribute('aria-invalid', String(Boolean(slot.error)));
      row.action.textContent = t(slot.loading ? 'photos.loading' : slot.photo ? 'photos.replace' : 'photos.select');
      row.error.textContent = slot.error ? t(slot.errorKey || 'error.photoDecode') : '';
      row.error.hidden = !slot.error;
      if (row.lastPhoto !== slot.photo) {
        if (slot.photo) {
          createDrawing(row.context, photos).photo(index, 0, 0, 108, 142);
        } else {
          row.context.fillStyle = '#f1eadd';
          row.context.fillRect(0, 0, 108, 142);
          row.context.font = '400 32px Ahyoung';
          row.context.fillStyle = '#7c8d74';
          row.context.textAlign = 'center';
          row.context.fillText('+', 54, 81);
        }
        row.lastPhoto = slot.photo;
      }
    });
  }
  render();
  const unsubscribeLanguage = i18n.subscribe(render);
  return {
    render,
    setDisabled(value) { disabled = value; render(); },
    dispose() {
      events.abort();
      unsubscribeLanguage();
      for (const row of rows) { row.thumbnail.width = 0; row.thumbnail.height = 0; }
      list.replaceChildren();
    },
  };
}
