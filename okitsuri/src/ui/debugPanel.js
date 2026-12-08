// テスト用パネル。待機中の早送りは竿上げ判定を起こさない(stopPropagation)。
import * as state from '../core/state.js';
import * as session from '../core/session.js';
import * as wakeLock from '../platform/wakeLock.js';
import { refresh, currentScreen } from './router.js';

export function mount() {
  const root = document.getElementById('debug-root');
  let open = false;
  const draw = () => {
    root.innerHTML = `<button class="dbg-toggle" data-d="toggle">DEBUG</button>${open ? `
      <div class="dbg-panel">
        <div class="dbg-status">画面ON: ${wakeLock.getStatus()}<br>待機中: ${session.isFishing() ? 'はい' : 'いいえ'}</div>
        ${[['+1分', 1], ['+5分', 5], ['+30分', 30], ['+1時間', 60], ['+8時間', 480]].map(([l, m]) => `<button data-add="${m}" ${session.isFishing() ? '' : 'disabled'}>${l}</button>`).join('')}
        <button data-d="money">所持金 +200G</button>
        <button data-d="reset">セーブ全リセット</button>
      </div>` : ''}`;
  };
  draw();
  wakeLock.onChange(() => open && draw());
  // 待機画面の pointerdown(竿上げ)に届かないように止める
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.d === 'toggle') open = !open;
    if (t.dataset.add) { session.addDebug(Number(t.dataset.add) * 60000); window.dispatchEvent(new Event('okitsuri:tick')); }
    if (t.dataset.d === 'money') { state.update((d) => { d.money += 200; }); if (currentScreen() !== 'waiting') refresh(); }
    if (t.dataset.d === 'reset') { if (session.isFishing()) session.end('touch'); state.resetAll(); refresh(); location.hash = ''; location.reload(); }
    draw();
  });
}
