// テスト用パネル。待機中の早送りは竿上げ判定を起こさない(stopPropagation)。
import * as state from '../core/state.js';
import * as session from '../core/session.js';
import * as wakeLock from '../platform/wakeLock.js';
import { forceNextVariant } from '../core/fishingLogic.js';
import { levelOf } from '../core/levelLogic.js';
import { GRADE_COUNT, GRADE_LV_MAX } from '../data/gear.js';
import { refresh, currentScreen } from './router.js';

export function mount() {
  const root = document.getElementById('debug-root');
  let open = false;
  let forced = null;
  const draw = () => {
    const d = state.get();
    root.innerHTML = `<button class="dbg-toggle" data-d="toggle">DEBUG</button>${open ? `
      <div class="dbg-panel">
        <div class="dbg-status">画面ON: ${wakeLock.getStatus()}<br>待機中: ${session.isFishing() ? 'はい' : 'いいえ'}<br>Lv.${levelOf(d.totalWaitMs)} ・ 合計 ${Math.floor(d.totalWaitMs / 60000)}分</div>
        <div class="dbg-h">待機の早送り</div>
        ${[['+1分', 1], ['+5分', 5], ['+30分', 30], ['+1時間', 60], ['+8時間', 480]].map(([l, m]) => `<button data-add="${m}" ${session.isFishing() ? '' : 'disabled'}>${l}</button>`).join('')}
        <div class="dbg-h">置いた時間の合計</div>
        ${[['+5分', 5], ['+1時間', 60], ['+10時間', 600], ['+100時間', 6000]].map(([l, m]) => `<button data-total="${m}">${l}</button>`).join('')}
        <div class="dbg-h">次の1匹の個体差${forced ? `(${forced})` : ''}</div>
        ${['giant', 'shiny', 'gold'].map((v) => `<button data-var="${v}">${{ giant: '巨大', shiny: '光沢', gold: '黄金' }[v]}</button>`).join('')}
        <div class="dbg-h">その他</div>
        <button data-d="money">所持金 +5,000G</button>
        <button data-d="moneybig">所持金 +500,000G</button>
        <button data-d="gearmax">釣具を全10種Lv5</button>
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
    const again = () => { if (currentScreen() !== 'waiting' && currentScreen() !== 'result') refresh(); };
    if (t.dataset.d === 'toggle') open = !open;
    if (t.dataset.add) { session.addDebug(Number(t.dataset.add) * 60000); window.dispatchEvent(new Event('okitsuri:tick')); }
    if (t.dataset.total) { state.update((d) => { d.totalWaitMs += Number(t.dataset.total) * 60000; }); again(); }
    if (t.dataset.var) { forced = t.dataset.var; forceNextVariant(forced); }
    if (t.dataset.d === 'money') { state.update((d) => { d.money += 5000; }); again(); }
    if (t.dataset.d === 'moneybig') { state.update((d) => { d.money += 500000; }); again(); }
    if (t.dataset.d === 'gearmax') {
      state.update((d) => {
        for (const k of ['rod', 'bait', 'rig']) {
          d.gear[k] = { equipped: GRADE_COUNT - 1, levels: new Array(GRADE_COUNT).fill(GRADE_LV_MAX) };
        }
      });
      again();
    }
    if (t.dataset.d === 'reset') { if (session.isFishing()) session.end('touch'); state.resetAll(); location.hash = ''; location.reload(); }
    draw();
  });
}
