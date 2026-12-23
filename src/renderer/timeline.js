import { TEMPLATE } from '../config.js';

export function getFrameState(time) {
  if (!Number.isFinite(time)) throw new TypeError('Frame time must be finite.');
  const t = Math.max(0, Math.min(TEMPLATE.duration, time));
  if (t < TEMPLATE.introEnd) return { scene: 'intro' };
  if (t >= TEMPLATE.monthsEnd) return { scene: 'outro' };

  const v = (t - TEMPLATE.introEnd) / TEMPLATE.monthDuration;
  const index = Math.min(11, Math.floor(v));
  const progress = v % 1;
  const swiping = progress > TEMPLATE.swipeStart && index < 11;
  const u = swiping ? (progress - TEMPLATE.swipeStart) / TEMPLATE.swipeDuration : 0;
  return {
    scene: 'month',
    index,
    swiping,
    offset: u * u * (3 - 2 * u),
    active: progress > TEMPLATE.activeChange && index < 11 ? index + 1 : index,
  };
}
