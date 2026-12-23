import { canEncodeVideo } from 'mediabunny';
import { ENCODING, createEncodingConfig } from './settings.js';
import { t } from '../i18n.js';

// A positive result is a configuration check, not a successful encode.
// The development harness performs real one-second and full-length trials.
export async function checkExportSupport({ environment = globalThis, canEncode = canEncodeVideo } = {}) {
  if (environment.isSecureContext !== true) {
    return { supported: false, reason: 'secure-context', message: t('support.secure-context') };
  }
  if (typeof environment.VideoEncoder !== 'function'
    || typeof environment.VideoEncoder.isConfigSupported !== 'function'
    || typeof environment.VideoFrame !== 'function') {
    return { supported: false, reason: 'webcodecs', message: t('support.webcodecs') };
  }
  try {
    const supported = await canEncode('avc', {
      ...createEncodingConfig(),
      width: ENCODING.width,
      height: ENCODING.height,
      frameRate: ENCODING.frameRate,
    });
    return supported
      ? { supported: true, reason: null, message: t('support.ok'), settings: ENCODING }
      : { supported: false, reason: 'avc-config', message: t('support.avc-config') };
  } catch {
    return { supported: false, reason: 'check-failed', message: t('support.check-failed') };
  }
}
