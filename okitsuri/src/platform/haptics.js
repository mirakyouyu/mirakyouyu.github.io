// 振動。iOS Safari には navigator.vibrate がないので、ない端末では何もしない。
let enabled = true;
export function setEnabled(v) { enabled = v; }
export function vibrate(pattern) {
  if (!enabled || typeof navigator.vibrate !== 'function') return;
  try { navigator.vibrate(pattern); } catch (e) { /* 無視 */ }
}
