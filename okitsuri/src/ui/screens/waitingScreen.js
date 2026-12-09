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

export { fmt } from '../format.js';
import { fmt, fmtLeft } from '../format.js';
import { levelOf, nextLevelInMs } from '../../core/levelLogic.js';
import { MIN_CATCH_MS } from '../../data/rarityTable.js';

const WAKE_LABEL = { wakelock: '', video: '', off: '', failed: '' }; // 正常なときは何も出さない(静けさ優先)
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
          <div class="ring"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="46"/><circle class="bar" id="w-ring" cx="50" cy="50" r="46" stroke-dasharray="289" stroke-dashoffset="289"/></svg>
          <div class="elapsed" id="w-el">00:00</div></div>
          <div class="tier" id="w-tier"></div>
          <div class="next" id="w-next"></div>
          <div class="next lv" id="w-lv"></div>
          <div class="warn" id="w-warn" hidden></div>
        </div>
        <div class="hint" id="w-hint">スマホを置いて、そのまま待とう<br>画面にさわるか、アプリを離れると竿を上げます<div class="wake" id="w-wake"></div></div>
      </section>`;

    const waitEl = root.querySelector('#waiting');
    const el = root.querySelector('#w-el'); const tier = root.querySelector('#w-tier'); const next = root.querySelector('#w-next'); const warn = root.querySelector('#w-warn'); const lvEl = root.querySelector('#w-lv');
    const render = () => {
      const ms = clock.elapsedMs();
      el.textContent = fmt(ms);
      const i = tierIndex(ms);
      scene3d?.setTier(i);
      scene3d?.setElapsedMs?.(ms);
      const min = ms / 60000;
      waitEl.dataset.tod = min < 10 ? 'day' : min < 30 ? 'sunset' : 'night';
      const max = maxRarityOfTier(i);
      tier.textContent = `いま:${TIERS[i].label}${max ? `(★${max}まで)` : ''}`;
      const left = nextTierInMs(ms);
      const ringEl = root.querySelector('#w-ring');
      if (ringEl) { const from = TIERS[i].fromMin * 60000; const k = left == null ? 1 : (ms - from) / (ms - from + left); ringEl.style.strokeDashoffset = String(289 * (1 - Math.min(1, Math.max(0, k)))); }
      next.textContent = left == null ? 'これ以上ない静けさ' : (i === 0 ? `あと ${Math.ceil(left / 1000)}秒で 魚が寄ってくる` : `次の段階まで あと ${fmtLeft(left)}`);
      // レベル:1分を超えたら、今回の時間も足して数える
      const total = state.get().totalWaitMs + (ms >= MIN_CATCH_MS ? ms : 0);
      const lv = levelOf(total); const lvLeft = nextLevelInMs(total);
      lvEl.textContent = lvLeft == null ? `Lv.${lv}(最大)` : (ms < MIN_CATCH_MS ? `Lv.${lv} ・ 1分を過ぎると、置いた時間がレベルにたまる` : `Lv.${lv} ・ 次のレベルまで あと ${fmtLeft(lvLeft)}`);
      const ws = wakeLock.getStatus();
      root.querySelector('#w-wake').textContent = WAKE_LABEL[ws] || '';
      const msgs = [];
      if (ws === 'failed') msgs.push(WAKE_FAIL);
      if (ms >= 30 * 60000) msgs.push('長く置くなら、充電しながらがおすすめです');
      warn.hidden = !msgs.length; warn.innerHTML = msgs.join('<br>');
    };
    render();
    timer = setInterval(render, 1000);
    setTimeout(() => root.querySelector('#w-hint')?.classList.add('calm'), 8000);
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
