import './styles.css';
import './typography.css';
import { createPhotoState } from './state.js';
import { createPreview } from './preview.js';
import { createMonthPicker } from './month-picker.js';
import { createExportController } from './export/controller.js';
import { createExportPanel } from './export/panel.js';
import { createStepFlow, createStepScreens } from './flow.js';
import { i18n, t, detectLanguage, mountLanguage } from './i18n.js';

i18n.setLanguage(detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]));
const unmountLanguage = mountLanguage(document);

const statusNode = document.getElementById('status');
const state = createPhotoState();
let preview;
let picker;
let unsubscribe;
let exportController;
let exportPanel;
let demo;
let flow;
let screens;
let photoEvent;
let fatalKey;

function renderPhotoStatus() {
  if (fatalKey) {
    const appError = document.getElementById('app-error');
    appError.textContent = t(fatalKey);
    appError.hidden = false;
  }
  if (!photoEvent) { statusNode.textContent = t('photos.initial'); return; }
  const { index, type } = photoEvent;
  const month = i18n.month(index);
  if (type === 'error') {
    const slot = state.slots[index];
    statusNode.textContent = `${month}: ${t(slot.errorKey || 'error.photoDecode')}${slot.photo ? t('photos.kept') : ''}`;
  } else if (type === 'loading') {
    statusNode.textContent = t('photos.statusLoading', { month, count: state.count });
  } else if (state.complete) statusNode.textContent = t('photos.ready');
  else statusNode.textContent = t('photos.statusChanged', { month, count: state.count, action: t(type === 'removed' ? 'photos.removed' : 'photos.applied') });
}
const unsubscribeStatusLanguage = i18n.subscribe(renderPhotoStatus);
renderPhotoStatus();

try {
  demo = createPreview({
    canvas: document.getElementById('demo-canvas'),
    getPhotos: () => [],
    loop: true,
    resumeOnVisible: true,
    interactive: false,
  });
  preview = createPreview({
    canvas: document.getElementById('retro'),
    play: document.getElementById('play'),
    seek: document.getElementById('seek'),
    clock: document.getElementById('clock'),
    restart: document.getElementById('restart'),
    scene: document.getElementById('preview-scene'),
    readout: document.getElementById('preview-state'),
    getPhotos: () => state.photos,
  });
  preview.pause();
  picker = createMonthPicker({
    list: document.getElementById('month-slots'),
    state,
  });
  unsubscribe = state.subscribe(event => {
    photoEvent = event;
    picker.render();
    if (event.type === 'selected' || event.type === 'removed') preview.showMonth(event.index);
    else preview.refresh();
    renderPhotoStatus();
  });
  exportController = createExportController({ state, preview });
  exportPanel = createExportPanel({ root: document.getElementById('export-panel'), controller: exportController, preview, picker });
  flow = createStepFlow({ controller: exportController });
  screens = createStepScreens({ root: document, flow, controller: exportController, demo, preview });
  void exportController.checkSupport();
} catch (error) {
  fatalKey = error.messageKey || 'error.app';
  renderPhotoStatus();
  document.getElementById('flow-next').disabled = true;
  demo?.pause();
  picker?.setDisabled(true);
  document.getElementById('play').disabled = true;
  document.getElementById('seek').disabled = true;
  document.getElementById('restart').disabled = true;
  document.getElementById('preview-scene').disabled = true;
}

function dispose() {
  unmountLanguage();
  unsubscribeStatusLanguage();
  screens?.dispose();
  flow?.dispose();
  demo?.dispose();
  exportPanel?.dispose();
  exportController?.dispose();
  unsubscribe?.();
  preview?.dispose();
  picker?.dispose();
  state.dispose();
  window.removeEventListener('pagehide', onPageHide);
}
function onPageHide(event) {
  if (!event.persisted) dispose();
}
window.addEventListener('pagehide', onPageHide);
if (import.meta.hot) import.meta.hot.dispose(dispose);
