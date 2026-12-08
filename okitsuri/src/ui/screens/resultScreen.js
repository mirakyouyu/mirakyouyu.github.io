import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { fishById } from '../../data/fish.js';
import { fishSvg, stars } from '../art.js';
import { fmt } from './waitingScreen.js';

const RARITY_COLORS = { 1: ['#c9d3da'], 2: ['#7fd1a0', '#bff0d0'], 3: ['#6fb8ff', '#cfe6ff'], 4: ['#c58cff', '#f0d8ff', '#fff'], 5: ['#ffcc4d', '#fff1b0', '#ff9a3d', '#fff'] };

function sellOne(uid) {
  let gained = 0;
  state.update((d) => {
    const i = d.inventory.findIndex((f) => f.uid === uid);
    if (i >= 0) { gained = d.inventory[i].price; d.money += gained; d.inventory.splice(i, 1); }
  });
  return gained;
}

let timers = [];

export default {
  enter(root) {
    const r = state.get().pendingResult;
    if (!r) { go('home'); return; }
    if (!r.caught) {
      root.innerHTML = `
        <section class="screen result">
          <div class="content" style="display:flex;flex-direction:column;justify-content:center">
            <div class="escape">逃げられてしまった…</div>
            <div class="waited">置いた時間 ${fmt(r.elapsedMs)}<br>1分以上置くと、必ず何か釣れるよ</div>
          </div>
          <div class="actions">
            <button class="btn primary" data-act="again">🎣 もう一度 糸を垂らす</button>
            <button class="btn ghost" data-act="home">ホームへ</button>
          </div>
        </section>`;
      sound.unlock(); sound.play('escape');
    } else {
      const f = r.fish; const m = fishById(f.fishId);
      root.innerHTML = `
        <section class="screen result">
          <div class="content" style="display:flex;flex-direction:column;justify-content:center">
            <div class="head">釣れた!</div>
            <div class="pop" id="r-art">${fishSvg(m.visual.color, { cls: 'fish-art' })}</div>
            <div>${stars(f.rarity)}</div>
            <div class="fish-name r${f.rarity}">${m.name}</div>
            <div class="size">${f.sizeCm.toFixed(1)} cm</div>
            <div class="tags">${r.isNewDiscovery ? '<span class="tag">NEW!</span>' : ''}${r.isNewRecordSize ? '<span class="tag">記録更新!</span>' : ''}</div>
            <div class="price">売値 <span class="money">${f.price.toLocaleString()} G</span></div>
            <div class="waited">置いた時間 ${fmt(r.elapsedMs)}${r.reason === 'recovered' ? '(前回の続きから清算)' : ''}</div>
          </div>
          <div class="actions">
            <button class="btn good" data-act="sell">今すぐ売る(+${f.price.toLocaleString()} G)</button>
            <button class="btn" data-act="keep">持ち物に入れてホームへ</button>
          </div>
        </section>`;
      sound.unlock();
      sound.play(f.rarity >= 3 ? 'catch_rare' : 'catch1');
      haptics.vibrate(f.rarity >= 4 ? [30, 40, 60] : 25);
      requestAnimationFrame(() => {
        const a = root.querySelector('#r-art').getBoundingClientRect();
        fx.burst(a.left + a.width / 2, a.top + a.height / 2, { count: 8 + f.rarity * 10, colors: RARITY_COLORS[f.rarity], shape: 'spark', speed: 3 + f.rarity, gravity: .12, life: 60 });
        if (f.rarity >= 4) fx.ring(a.left + a.width / 2, a.top + a.height / 2);
      });
    }

    root.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      sound.unlock();
      if (act === 'again') { session.start(); sound.play('cast'); go('waiting'); return; }
      if (act === 'sell') {
        const g = sellOne(r.fish.uid); sound.play('sell'); haptics.vibrate(15);
        const b = e.target.getBoundingClientRect();
        fx.burst(b.left + b.width / 2, b.top, { count: 14, colors: ['#ffcc4d', '#fff1b0'], shape: 'spark', speed: 4, gravity: .2 });
        root.querySelectorAll('[data-act]').forEach((b) => { b.disabled = true; });
        e.target.textContent = `+${g.toLocaleString()} G`;
        state.update((d) => { d.pendingResult = null; });
        timers.push(setTimeout(() => go('home'), 500));
        return;
      }
      sound.play('tap'); go('home');
    };
  },
  leave() {
    timers.forEach(clearTimeout); timers = [];
    document.getElementById('app').onclick = null;
    if (state.get().pendingResult) state.update((d) => { d.pendingResult = null; });
  },
};
