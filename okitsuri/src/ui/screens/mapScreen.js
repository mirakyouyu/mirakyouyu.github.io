// 地図:開いた釣り場を選んで移動。まだ見ていない開通があれば、入ったときに演出を流す(タップで飛ばせる)
import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import { go } from '../router.js';
import { SPOTS, spotById } from '../../data/spots.js';
import { fishOfSpot } from '../../data/fish.js';
import { LEVELS } from '../../data/levels.js';
import { levelOf, unlockedSpotIdsForLevel, unseenUnlockedSpotIds } from '../../core/levelLogic.js';
import { fmtLeft } from '../format.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createMapScene } from '../../render3d/scenes/mapScene.js';

let scene3d = null;
let picked = null;
let seTimer = null;

function card(root) {
  const d = state.get();
  const s = spotById(picked);
  const open = unlockedSpotIdsForLevel(levelOf(d.totalWaitMs)).includes(s.id);
  const list = fishOfSpot(s.id); const found = list.filter((f) => d.encyclopedia[f.id]).length;
  const el = root.querySelector('#m-card');
  el.innerHTML = open
    ? `<div class="name">${s.name}</div><div class="desc">図鑑 ${found} / ${list.length} ・ ★1の売値 ${s.basePrice}G</div>
       ${d.currentSpotId === s.id ? '<button class="btn" data-act="home">ここで釣る(いまの釣り場)</button>' : '<button class="btn primary" data-act="goto">ここへ行く</button>'}`
    : `<div class="name">🔒 ${s.name}</div><div class="desc">Lv.${s.unlockLevel}で開く ・ 置いてあと <b>${fmtLeft(LEVELS[s.unlockLevel - 1].minutes * 60000 - d.totalWaitMs)}</b></div>`;
}

export default {
  enter(root) {
    const d = state.get();
    const lv = levelOf(d.totalWaitMs);
    const unseen = unseenUnlockedSpotIds(d);
    picked = unseen.length ? unseen[unseen.length - 1] : d.currentSpotId;
    scene3d = stage3d.mount(() => createMapScene({ unlockedIds: unlockedSpotIdsForLevel(lv), hiddenIds: unseen, currentId: d.currentSpotId }));
    root.innerHTML = `
      <section class="screen map">
        <div class="topbar"><button class="icon-btn" data-act="back">‹</button><span class="title shadow-text">地図</span><span class="pill">Lv.${lv}</span></div>
        <div class="map-stage" id="m-stage"></div>
        <div class="map-banner shadow-text" id="m-banner" hidden></div>
        <div class="panel map-card" id="m-card"></div>
      </section>`;
    card(root);

    const done = () => {
      state.update((s) => { for (const id of unseen) if (!s.seenUnlockSpotIds.includes(id)) s.seenUnlockSpotIds.push(id); });
      const b = root.querySelector('#m-banner');
      if (b && unseen.length) { b.hidden = false; b.innerHTML = `「${unseen.map((id) => spotById(id).name).join('」「')}」が開いた!`; }
      card(root);
    };
    if (unseen.length) {
      root.querySelector('#m-card').innerHTML = '<div class="desc">タップで飛ばす</div>';
      seTimer = setTimeout(() => { sound.play('unlock_spot'); haptics.vibrate([20, 40, 20]); }, 400);
      scene3d?.playUnlock(unseen, done);
    }

    // 縦にドラッグで地図を動かす・タップで釣り場を選ぶ
    const stage = root.querySelector('#m-stage');
    let lastY = null, moved = 0;
    stage.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; lastY = e.clientY; moved = 0; try { stage.setPointerCapture(e.pointerId); } catch (_) {} });
    stage.addEventListener('pointermove', (e) => { if (!e.isPrimary || lastY == null) return; const dy = e.clientY - lastY; moved += Math.abs(dy); lastY = e.clientY; if (moved > 6 && !scene3d?.isAnimating()) scene3d?.pan(-dy); });
    stage.addEventListener('pointerup', (e) => {
      if (lastY == null) return; lastY = null;
      if (scene3d?.isAnimating()) { scene3d.skip(); return; }
      if (moved > 6) return;
      const r = document.getElementById('stage3d').getBoundingClientRect();
      const id = scene3d?.pick(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
      if (id) { picked = id; sound.play('tap'); card(root); }
    });
    stage.addEventListener('pointercancel', () => { lastY = null; });

    root.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      sound.unlock(); sound.play('tap');
      if (scene3d?.isAnimating()) scene3d.skip();
      if (act === 'back' || act === 'home') go('home');
      if (act === 'goto') { state.update((s) => { s.currentSpotId = picked; }); go('home'); }
    };
  },
  leave() {
    // 演出の途中で出ても、見たことにする(何度も流さない)
    clearTimeout(seTimer); seTimer = null;
    if (scene3d?.isAnimating()) scene3d.skip();
    scene3d = null; document.getElementById('app').onclick = null;
  },
};
