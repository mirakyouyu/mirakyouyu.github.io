// 待機時間の計測。表示中は performance.now() 基準(端末の時計をいじっても伸びない)。
let startMono = 0;
let debugAddedMs = 0;
let running = false;

export function start() { startMono = performance.now(); debugAddedMs = 0; running = true; }
export function stop() { running = false; }
export function isRunning() { return running; }
export function addDebug(ms) { debugAddedMs += ms; }
export function debugAdded() { return debugAddedMs; }
export function elapsedMs() { return running ? performance.now() - startMono + debugAddedMs : 0; }
