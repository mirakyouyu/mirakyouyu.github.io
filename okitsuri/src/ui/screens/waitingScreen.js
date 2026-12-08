import * as clock from '../../core/clock.js';
import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as wakeLock from '../../platform/wakeLock.js';
import * as sound from '../../platform/sound.js';
import { go } from '../router.js';
import { TIERS } from '../../data/rarityTable.js';
import { tierIndex, nextTierInMs, maxRarityOfTier } from '../../core/fishingLogic.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createWaitingScene } from '../../render3d/scenes/waitingScene.js';

const TAP_GUARD_MS = 1000; // 開始1秒以内のタップは無視
let timer = null;
let enteredAt = 0;
let offWake = null;
let renderRef = null;

export function fmt(ms) {
  const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const ss = s % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
}
const fmtLeft = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + '分' : ''}` : `${m}分`; };

const WAKE_LABEL = { wakelock: '画面消灯防止 ON', video: '画面消灯防止 ON(互換モード)', off: '', failed: '' };
const WAKE_FAIL = '画面が自動で消えると竿が上がってしまいます。自動ロックをオフにしてください。';

// 裏に回った瞬間は清算だけ(演出は鳴らさない)。戻ってきたら結果画面へ
function onVisibility() {
  if (document.visibilityState === 'hidden') {
    if (session.isFishing()) { session.end('background'); clearInterval(timer); timer = null; }
  } else if (!session.isFishing() && state.get().pendingResult) {
    go('result');
  }
}
function onPageHide() { if (session.isFishing()) { session.end('background'); } }

export default {
  enter(root) {
    if (!session.isFishing()) { go(state.get().pendingResult ? 'result' : 'home'); return; }
    enteredAt = performance.now();
    const scene3d = stage3d.mount(() => createWaitingScene({ spotId: state.get().activeSession?.spotId }));
    root.innerHTML = `
      <section class="screen waiting" id="waiting">
        <div class="info">
          <div class="elapsed" id="w-el">00:00</div>
          <div class="tier" id="w-tier"></div>
          <div class="next" id="w-next"></div>
          <div class="warn" id="w-warn" hidden></div>
        </div>
        <div class="hint">スマホを置いて、そのまま待とう<br>画面にさわるか、アプリを離れると竿を上げます<div class="wake" id="w-wake"></div></div>
      </section>`;

    const el = root.querySelector('#w-el'); const tier = root.querySelector('#w-tier'); const next = root.querySelector('#w-next'); const warn = root.querySelector('#w-warn');
    const render = () => {
      const ms = clock.elapsedMs();
      el.textContent = fmt(ms);
      const i = tierIndex(ms);
      scene3d?.setTier(i);
      const max = maxRarityOfTier(i);
      tier.textContent = `いま:${TIERS[i].label}${max ? `(★${max}まで)` : ''}`;
      const left = nextTierInMs(ms);
      next.textContent = left == null ? 'これ以上ない静けさ' : (i === 0 ? `あと ${Math.ceil(left / 1000)}秒で 魚が寄ってくる` : `次の段階まで あと ${fmtLeft(left)}`);
      const ws = wakeLock.getStatus();
      root.querySelector('#w-wake').textContent = WAKE_LABEL[ws] || '';
      const msgs = [];
      if (ws === 'failed') msgs.push(WAKE_FAIL);
      if (ms >= 30 * 60000) msgs.push('長く置くなら、充電しながらがおすすめです');
      warn.hidden = !msgs.length; warn.innerHTML = msgs.join('<br>');
    };
    render();
    timer = setInterval(render, 1000);
    offWake = wakeLock.onChange(render);
    window.addEventListener('okitsuri:tick', render);
    renderRef = render;

    root.querySelector('#waiting').addEventListener('pointerdown', () => {
      if (document.visibilityState !== 'visible') return;
      if (performance.now() - enteredAt < TAP_GUARD_MS) return;
      if (session.end('touch')) { sound.play('reel'); go('result'); }
    });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
  },
  leave() {
    clearInterval(timer); timer = null;
    offWake?.(); offWake = null;
    if (renderRef) window.removeEventListener('okitsuri:tick', renderRef); renderRef = null;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
  },
};
