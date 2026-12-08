import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import { go } from '../router.js';
import { SPOTS, spotById } from '../../data/spots.js';
import { levelOf, levelProgress, unlockedSpotIdsForLevel, unseenUnlockedSpotIds, nextSpotUnlock } from '../../core/levelLogic.js';
import { GEAR, GEAR_MAX, GEAR_PRICES } from '../../data/gear.js';
import { fmtLeft } from '../format.js';
import { ICON } from '../icons.js';
import { moneyPill, lvPill } from '../chrome.js';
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
      <section class="screen home">
        <div class="hud">
          ${lvPill(d.totalWaitMs)}
          ${moneyPill(d.money)}
          <span class="grow"></span>
          <button class="icon-btn" data-act="settings" aria-label="設定">${ICON.settings}</button>
        </div>
        <div class="spot-ribbon">
          <button class="arrow" data-act="prev" aria-label="前の釣り場" ${idx <= 0 ? 'hidden' : ''}>${ICON.prev}</button>
          <span class="name">${spot.name}</span>
          <button class="arrow" data-act="next" aria-label="次の釣り場" ${idx >= open.length - 1 ? 'hidden' : ''}>${ICON.next}</button>
        </div>
        <div style="flex:1"></div>
        ${next ? `<div class="next-chip">${ICON.hourglass}<span>${next.spot.name}まで 置いてあと <b>${fmtLeft(next.inMs)}</b></span></div>` : ''}
        <div class="actions">
          <button class="btn primary" data-act="cast"><span class="ico">${ICON.rod}</span>糸を垂らす</button>
        </div>
        <nav class="dock">
          <button class="dock-item" data-act="map">${ICON.map}地図${unseen ? '<span class="badge">!</span>' : ''}</button>
          <button class="dock-item" data-act="inv">${ICON.bucket}持ち物${d.inventory.length ? `<span class="badge">${d.inventory.length}</span>` : ''}</button>
          <button class="dock-item" data-act="shop">${ICON.shop}釣具屋${canUpgrade ? '<span class="badge">!</span>' : ''}</button>
        </nav>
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
