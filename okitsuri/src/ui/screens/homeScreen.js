import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import { go } from '../router.js';
import { SPOTS, spotById } from '../../data/spots.js';
import { obstacleById, toolById } from '../../data/items.js';

export default {
  enter(root) {
    const d = state.get();
    const spot = spotById(d.currentSpotId);
    const idx = SPOTS.indexOf(spot);
    const v = spot.visual;
    const axe = toolById('axe');
    const nextSpot = SPOTS[idx + 1];
    const nextObs = nextSpot && !d.unlockedSpotIds.includes(nextSpot.id) ? obstacleById(nextSpot.blockedBy) : null;
    const hasTool = nextObs && d.ownedToolIds.includes(nextObs.toolId);
    const shopBadge = !d.ownedToolIds.includes('axe') && d.money >= axe.price;

    root.innerHTML = `
      <section class="screen">
        <div class="topbar">
          <span class="money">💰 ${d.money.toLocaleString()} G</span>
          <button class="icon-btn" data-act="sound">${d.settings.soundEnabled ? '🔊' : '🔇'}</button>
        </div>
        <div class="scene">
          <div class="sky" style="background:linear-gradient(${v.sky}, #fff8)"></div>
          <div class="ground" style="background:${v.ground}"></div>
          <div class="water" style="background:linear-gradient(${v.water}, #0b2a3a)"></div>
          <div class="spot-name">${spot.name}</div>
        </div>
        <div class="spot-switch">
          <button class="arrow" data-act="prev" ${idx === 0 ? 'disabled' : ''}>‹</button>
          <span class="dots">釣り場 ${idx + 1} / ${SPOTS.length}</span>
          <button class="arrow" data-act="next" ${!nextSpot || !d.unlockedSpotIds.includes(nextSpot.id) ? 'disabled' : ''}>›</button>
        </div>
        ${nextObs ? `
          <button class="obstacle-link ${hasTool ? 'ready' : ''}" data-act="obstacle">
            🪵 この先は <b>${nextObs.name}</b> が道をふさいでいる<br>
            ${hasTool ? '<b>斧を持っている!タップして木を切りに行こう</b>' : `<span style="color:var(--sub)">${toolById(nextObs.toolId).name}(${toolById(nextObs.toolId).price}G)を道具屋で買えば切り開ける</span>`}
          </button>` : ''}
        <div style="flex:1"></div>
        <div class="actions">
          <button class="btn primary" data-act="cast">🎣 糸を垂らす</button>
          <div class="row2">
            <button class="btn" data-act="inv">持ち物・図鑑${d.inventory.length ? `<span class="badge">${d.inventory.length}</span>` : ''}</button>
            <button class="btn" data-act="shop">道具屋${shopBadge ? '<span class="badge">!</span>' : ''}</button>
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
      if (act === 'sound') {
        state.update((s) => { s.settings.soundEnabled = !s.settings.soundEnabled; s.settings.hapticsEnabled = s.settings.soundEnabled; });
        sound.setEnabled(state.get().settings.soundEnabled); haptics.setEnabled(state.get().settings.hapticsEnabled);
        sound.play('tap');
        go('home');
      }
      if (act === 'prev') { state.update((s) => { s.currentSpotId = SPOTS[idx - 1].id; }); go('home'); }
      if (act === 'next') { state.update((s) => { s.currentSpotId = SPOTS[idx + 1].id; }); go('home'); }
      if (act === 'inv') go('inventory');
      if (act === 'shop') go('shop');
      if (act === 'obstacle') hasTool ? go('obstacle', { id: nextObs.id }) : go('shop');
    };
  },
  leave() { document.getElementById('app').onclick = null; },
};
