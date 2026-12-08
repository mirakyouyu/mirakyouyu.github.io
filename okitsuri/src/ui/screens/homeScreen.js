import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import { go } from '../router.js';
import { SPOTS, spotById } from '../../data/spots.js';
import { levelOf, levelProgress, unlockedSpotIdsForLevel, unseenUnlockedSpotIds, nextSpotUnlock } from '../../core/levelLogic.js';
import { GEAR, GEAR_MAX, GEAR_PRICES } from '../../data/gear.js';
import { fmtLeft } from '../format.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createHomeScene } from '../../render3d/scenes/homeScene.js';

export default {
  enter(root) {
    const d = state.get();
    const lv = levelOf(d.totalWaitMs);
    const open = SPOTS.filter((s) => unlockedSpotIdsForLevel(lv).includes(s.id));
    let spot = spotById(d.currentSpotId);
    if (!open.includes(spot)) { spot = open[0]; state.update((s) => { s.currentSpotId = spot.id; }); }
    const idx = open.indexOf(spot);
    const unseen = unseenUnlockedSpotIds(d).length > 0;
    const next = nextSpotUnlock(d.totalWaitMs);
    const canUpgrade = GEAR.some((g) => d.gear[g.id] < GEAR_MAX && d.money >= GEAR_PRICES[d.gear[g.id]]);

    stage3d.mount(() => createHomeScene({ spotId: spot.id }));

    root.innerHTML = `
      <section class="screen">
        <div class="topbar">
          <span class="money pill">💰 ${d.money.toLocaleString()} G</span>
          <button class="icon-btn" data-act="settings" aria-label="設定">⚙️</button>
        </div>
        <div class="lv-bar pill"><b>Lv.${lv}</b><span class="lv-gauge"><i style="width:${Math.round(levelProgress(d.totalWaitMs) * 100)}%"></i></span></div>
        <div class="spot-bar">
          <button class="arrow" data-act="prev" ${idx <= 0 ? 'disabled' : ''}>‹</button>
          <span class="name shadow-text">${spot.name}</span>
          <button class="arrow" data-act="next" ${idx >= open.length - 1 ? 'disabled' : ''}>›</button>
        </div>
        <div style="flex:1"></div>
        ${next ? `<div class="next-spot shadow-text">次の釣り場「${next.spot.name}」まで 置いてあと <b>${fmtLeft(next.inMs)}</b></div>` : ''}
        <div class="actions" style="padding-top:0">
          <button class="btn primary" data-act="cast">🎣 糸を垂らす</button>
          <div class="row3">
            <button class="btn" data-act="map">地図${unseen ? '<span class="badge">!</span>' : ''}</button>
            <button class="btn" data-act="inv">持ち物${d.inventory.length ? `<span class="badge">${d.inventory.length}</span>` : ''}</button>
            <button class="btn" data-act="shop">釣具屋${canUpgrade ? '<span class="badge">!</span>' : ''}</button>
          </div>
        </div>
      </section>`;

    root.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      sound.unlock();
      if (act === 'cast') {
        // iOS で無音動画の再生を許可してもらうため、クリック処理の中で同期的に開始する
        session.start();
        sound.play('cast'); haptics.vibrate(20);
        go('waiting');
        return;
      }
      sound.play('tap');
      if (act === 'prev') { state.update((s) => { s.currentSpotId = open[idx - 1].id; }); go('home'); }
      if (act === 'next') { state.update((s) => { s.currentSpotId = open[idx + 1].id; }); go('home'); }
      if (act === 'map') go('map');
      if (act === 'inv') go('inventory');
      if (act === 'shop') go('shop');
      if (act === 'settings') go('settings');
    };
  },
  leave() { document.getElementById('app').onclick = null; },
};
