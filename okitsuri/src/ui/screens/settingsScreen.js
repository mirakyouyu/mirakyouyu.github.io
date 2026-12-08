// 設定:音・振動、引き継ぎコード、データの初期化
import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as transfer from '../../core/transfer.js';
import { go } from '../router.js';
import * as stage3d from '../../render3d/stage3d.js';
import { levelOf } from '../../core/levelLogic.js';
import { fmtTotal } from '../format.js';
import { ICON } from '../icons.js';
import { topbar } from '../chrome.js';

let armed = null; // 2回押しの確認(上書き・初期化)
let parsed = null;
let onInput = null;

function render(root, msg = '') {
  const d = state.get();
  root.innerHTML = `
    <section class="screen settings">
      ${topbar('設定')}
      <div class="settings-panel">
        <div class="card set-card"><h3>${ICON.fish}あなたの記録</h3>
          <div class="stat-row"><span>レベル<b>${levelOf(d.totalWaitMs)}</b></span><span>置いた時間の合計<b>${fmtTotal(d.totalWaitMs)}</b></span></div></div>
        <div class="card set-card"><div class="set-row"><span style="display:flex;align-items:center;gap:8px"><span style="width:22px">${ICON.sound}</span>効果音と振動</span><button class="switch ${d.settings.soundEnabled ? 'on' : ''}" data-act="sound" aria-label="効果音と振動"></button></div></div>
        <div class="card set-card"><h3>${ICON.book}引き継ぎコード</h3>
          <p class="note">データ全体を1本の文字列にします。機種変更や、別のブラウザで続きを遊ぶときに使います。</p>
          <details><summary>iPhoneでホーム画面に追加するときは</summary>iPhoneは「Safari」と「ホーム画面に追加したアプリ」でデータが別になります。ホーム画面に追加したら、このコードで続きを移してください。</details>
          <button class="btn" data-act="export">コードを出す(コピー)</button>
          <textarea id="s-code" rows="3" placeholder="ここにコードを貼り付け" spellcheck="false"></textarea>
          <button class="btn ${armed === 'import' ? 'danger' : 'brand'}" data-act="import">${armed === 'import' ? '本当に今のデータを上書きする' : 'コードを入れて復元する'}</button>
          <div class="msg" id="s-msg">${msg}</div></div>
        ${armed === 'reset' ? '<button class="btn danger" data-act="reset">本当に全部消す(元に戻せません)</button>' : '<button class="reset-link" data-act="reset">データを全部消す</button>'}
      </div>
    </section>`;
}

export default {
  enter(root) {
    armed = null; parsed = null;
    stage3d.unmount();
    render(root);
    // コードを書き換えたら、確認をやり直す
    onInput = (e) => { if (e.target.id === 's-code' && armed === 'import') { armed = null; parsed = null; const v = e.target.value; render(root); root.querySelector('#s-code').value = v; } };
    root.addEventListener('input', onInput);
    root.onclick = async (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      sound.unlock(); sound.play('tap');
      if (act === 'back') { go('home'); return; }
      if (act === 'sound') {
        state.update((s) => { s.settings.soundEnabled = !s.settings.soundEnabled; s.settings.hapticsEnabled = s.settings.soundEnabled; });
        sound.setEnabled(state.get().settings.soundEnabled); haptics.setEnabled(state.get().settings.hapticsEnabled);
        armed = null; render(root); return;
      }
      if (act === 'export') {
        const code = transfer.exportCode();
        let copied = false;
        try { await navigator.clipboard.writeText(code); copied = true; } catch (err) { /* コピーできない環境 */ }
        armed = null; render(root, copied ? 'コピーしました。メモ帳などに保存しておいてください。' : '下のコードを長押しでコピーしてください。');
        const ta = root.querySelector('#s-code'); ta.value = code; ta.focus(); ta.setSelectionRange(0, code.length);
        return;
      }
      if (act === 'import') {
        const ta = root.querySelector('#s-code');
        if (armed !== 'import') {
          const r = transfer.parseCode(ta.value);
          if (!r.ok) { render(root, r.error); root.querySelector('#s-code').value = ta.value; return; }
          parsed = r.data; armed = 'import';
          const v = ta.value; render(root, `Lv.${levelOf(r.data.totalWaitMs || 0)}・${(r.data.money || 0).toLocaleString()}G のデータです。もう一度押すと上書きします。`); root.querySelector('#s-code').value = v;
          return;
        }
        transfer.importData(parsed); armed = null; parsed = null;
        sound.setEnabled(state.get().settings.soundEnabled); haptics.setEnabled(state.get().settings.hapticsEnabled);
        if (state.get().pendingResult) { go('result'); return; } // 受け取り待ちの魚があれば見せる
        render(root, '復元しました。');
        return;
      }
      if (act === 'reset') {
        if (armed !== 'reset') { armed = 'reset'; render(root); return; }
        state.resetAll(); armed = null; go('home');
      }
    };
  },
  leave() { const app = document.getElementById('app'); app.onclick = null; if (onInput) app.removeEventListener('input', onInput); onInput = null; },
};
