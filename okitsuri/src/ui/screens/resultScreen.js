import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { fishById } from '../../data/fish.js';
import { stars } from '../art.js';
import { fmt } from './waitingScreen.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createResultScene } from '../../render3d/scenes/resultScene.js';

// ★ごとの「溜め」の長さ(3D側と合わせる)。文字はそのあと出す
const CHARGE = { 1: 0, 2: 0, 3: 0.2, 4: 0.35, 5: 0.55 };
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function sellOne(uid) {
  let gained = 0;
  state.update((d) => {
    const i = d.inventory.findIndex((f) => f.uid === uid);
    if (i >= 0) { gained = d.inventory[i].price; d.money += gained; d.inventory.splice(i, 1); }
  });
  return gained;
}

export default {
  enter(root) {
    const r = state.get().pendingResult;
    if (!r) { go('home'); return; }
    const spotId = r.fish?.spotId || state.get().currentSpotId;
    const scene3d = stage3d.mount(() => createResultScene({ fish: r.fish, spotId, caught: r.caught }));
    sound.unlock();

    if (!r.caught) {
      root.innerHTML = `
        <section class="screen result">
          <div class="view3d"></div>
          <div class="panel card">
            <div class="escape">逃げられてしまった…</div>
            <div class="waited">置いた時間 ${fmt(r.elapsedMs)}<br>1分以上置くと、必ず何か釣れるよ</div>
            <div class="actions" style="padding:14px 0 6px">
              <button class="btn primary" data-act="again">🎣 もう一度 糸を垂らす</button>
              <button class="btn ghost" data-act="home">ホームへ</button>
            </div>
          </div>
        </section>`;
      sound.play('escape');
    } else {
      const f = r.fish; const m = fishById(f.fishId);
      root.innerHTML = `
        <section class="screen result">
          <div class="view3d" id="r-view"></div>
          <div class="panel card">
            <div class="reveal" id="r-info">
              <div>${stars(f.rarity)}</div>
              <div class="fish-name r${f.rarity}">${m.name}</div>
              <div class="size">${f.sizeCm.toFixed(1)} cm</div>
              <div class="tags">${r.isNewDiscovery ? '<span class="tag">NEW!</span>' : ''}${r.isNewRecordSize ? '<span class="tag">記録更新!</span>' : ''}</div>
              <div class="price">売値 <span class="money">${f.price.toLocaleString()} G</span> ・ <span class="waited">置いた時間 ${fmt(r.elapsedMs)}${r.reason === 'recovered' ? '(前回の続き)' : ''}</span></div>
            </div>
            <div class="actions" style="padding:12px 0 6px">
              <button class="btn good" data-act="sell">今すぐ売る(+${f.price.toLocaleString()} G)</button>
              <button class="btn" data-act="keep">持ち物に入れてホームへ</button>
            </div>
          </div>
        </section>`;
      const ch = CHARGE[f.rarity] * 1000;
      later(() => { sound.play(f.rarity >= 3 ? 'catch_rare' : 'catch1'); haptics.vibrate(f.rarity >= 4 ? [30, 40, 60] : 25); }, ch);
      later(() => root.querySelector('#r-info')?.classList.add('on'), ch + 450);

      // 上の3D部分をドラッグすると魚が回る
      const view = root.querySelector('#r-view');
      let lastX = null;
      view.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; lastX = e.clientX; view.setPointerCapture(e.pointerId); scene3d?.dragStart(); });
      view.addEventListener('pointermove', (e) => { if (!e.isPrimary || lastX == null) return; scene3d?.dragMove(e.clientX - lastX); lastX = e.clientX; });
      const up = () => { lastX = null; scene3d?.dragEnd(); };
      view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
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
        root.querySelectorAll('[data-act]').forEach((x) => { x.disabled = true; });
        e.target.textContent = `+${g.toLocaleString()} G`;
        state.update((d) => { d.pendingResult = null; });
        later(() => go('home'), 500);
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
