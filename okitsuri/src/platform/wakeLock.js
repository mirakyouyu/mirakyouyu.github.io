// 画面を消さない仕組み。1) Wake Lock API 2) 無音動画のくり返し再生 3) 案内表示
// status: 'off' | 'wakelock' | 'video' | 'failed'
import NOSLEEP_SRC from './nosleepVideo.js';

let sentinel = null;
let video = null;
let status = 'off';
let wanted = false;
const listeners = new Set();

const setStatus = (s) => { status = s; listeners.forEach((l) => l(s)); };
export const getStatus = () => status;
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function ensureVideo() {
  if (video) return video;
  video = document.createElement('video');
  video.src = NOSLEEP_SRC;
  video.preload = 'auto';
  video.muted = true; video.loop = true;
  video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
  Object.assign(video.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0.01', pointerEvents: 'none', left: '0', top: '0' });
  document.body.appendChild(video);
  // 互換モード中に OS 都合で動画が止まったら、失敗として表示する
  video.addEventListener('pause', () => { if (wanted && status === 'video') setStatus('failed'); });
  return video;
}

// 必ずボタンのクリック処理の中で同期的に呼ぶこと(iOS で動画再生が許可されるため)
export function acquire() {
  wanted = true;
  const v = ensureVideo();
  const videoPlay = v.play().then(() => true).catch(() => false);

  if ('wakeLock' in navigator) {
    navigator.wakeLock.request('screen').then((s) => {
      if (!wanted) { s.release(); return; }
      sentinel = s;
      v.pause(); // 本命が取れたら動画は止める
      setStatus('wakelock');
      s.addEventListener('release', () => {
        sentinel = null;
        if (wanted && document.visibilityState === 'visible') setStatus('failed');
      });
    }).catch(async () => {
      if (!wanted) return;
      setStatus((await videoPlay) ? 'video' : 'failed');
    });
  } else {
    videoPlay.then((ok) => { if (wanted) setStatus(ok ? 'video' : 'failed'); });
  }
}

// 起動時に呼んで、動画を先に用意しておく
export function prepare() { ensureVideo(); }

export function release() {
  wanted = false;
  if (sentinel) { sentinel.release().catch(() => {}); sentinel = null; }
  setStatus('off');
  if (video) video.pause();
}
