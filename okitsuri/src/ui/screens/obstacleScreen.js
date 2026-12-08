// 道を開く画面。ここは「気持ちよさ」最優先。見た目は3D、文字とゲージはDOM。
import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import { go } from '../router.js';
import { obstacleById } from '../../data/items.js';
import { spotById } from '../../data/spots.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createObstacleScene } from '../../render3d/scenes/obstacleScene.js';

let lastHit = 0;
let done = false;
let finishing = false;
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

const stageOf = (o, hits) => { let s = 0; o.stageStarts.forEach((start, i) => { if (hits >= start) s = i + 1; }); return Math.min(s, 3); };
const effectOf = (o, hitNo) => { let e = o.effect[0]; o.stageStarts.forEach((start, i) => { if (hitNo >= start) e = o.effect[i]; }); return e; };

export default {
  enter(root, { id }) {
    const o = obstacleById(id);
    const d = state.get();
    if (!o || !d.ownedToolIds.includes(o.toolId)) { go('home'); return; }
    done = d.clearedObstacleIds.includes(o.id);
    const target = spotById(o.unlocksSpotId);
    let hits = d.obstacleProgress[o.id] || 0;
    const scene3d = stage3d.mount(() => createObstacleScene({ stage: stageOf(o, hits), cleared: done }));

    root.innerHTML = `
      <section class="screen obstacle">
        <div class="topbar"><button class="icon-btn" data-act="back">‹</button><span class="title shadow-text">${o.name}</span><span></span></div>
        <div class="guide shadow-text" id="o-guide">${done ? '' : 'タップして 斧を振ろう!'}</div>
        <div class="gauge"><i id="o-gauge"></i></div>
        <div class="remain shadow-text" id="o-remain"></div>
        <div class="stage" id="o-stage">
          <div class="cleared" id="o-cleared">
            <h2 class="shadow-text">道が開いた!</h2><p class="shadow-text">「${target.name}」へ<br>行けるようになった</p>
            <button class="btn primary" data-act="goto" style="width:240px;margin:0 auto">${target.name}へ行く</button>
          </div>
        </div>
      </section>`;

    const stage = root.querySelector('#o-stage');
    const gauge = root.querySelector('#o-gauge'); const remain = root.querySelector('#o-remain');
    const updateUi = () => {
      gauge.style.width = `${(hits / o.maxHits) * 100}%`;
      remain.textContent = done ? '' : `あと ${o.maxHits - hits} 回`;
    };
    updateUi();
    if (done) root.querySelector('#o-cleared').classList.add('show');

    const popText = (x, y, size) => {
      const t = document.createElement('div'); t.className = 'float-text';
      t.textContent = ['コン!', 'カン!', 'ガッ!', 'ゴッ!'][Math.floor(Math.random() * 4)];
      const r = stage.getBoundingClientRect();
      t.style.left = `${x - r.left - 20}px`; t.style.top = `${y - r.top - 50}px`; t.style.fontSize = `${size}px`;
      stage.appendChild(t); setTimeout(() => t.remove(), 800);
    };

    const hit = (e) => {
      if (done || !e.isPrimary) return;
      const now = performance.now();
      if (now - lastHit < o.cooldownMs) return;
      lastHit = now;
      sound.unlock();
      hits++;

      if (hits >= o.maxHits) {
        // フィニッシュ:溜め(ヒットストップ) → 割れて倒れる → 奥へ進む
        done = true; finishing = true;
        root.querySelector('[data-act=back]').disabled = true;
        state.update((s) => { s.obstacleProgress[o.id] = hits; s.clearedObstacleIds.push(o.id); if (!s.unlockedSpotIds.includes(o.unlocksSpotId)) s.unlockedSpotIds.push(o.unlocksSpotId); });
        updateUi();
        scene3d?.finish();
        const f = o.finish;
        later(() => {
          sound.play(f.sound); haptics.vibrate(f.vibrate);
          const flash = document.createElement('div'); flash.className = 'flash'; stage.appendChild(flash); later(() => flash.remove(), 300);
          root.querySelector('#o-guide').textContent = 'バキッ!!';
        }, f.hitStopMs);
        later(() => { root.querySelector('#o-cleared').classList.add('show'); finishing = false; root.querySelector('[data-act=back]').disabled = false; }, 1700);
        return;
      }

      const ef = effectOf(o, hits);
      state.update((s) => { s.obstacleProgress[o.id] = hits; });
      scene3d?.hit(stageOf(o, hits), ef.shake / 2);
      sound.play(ef.sound); haptics.vibrate(ef.vibrate);
      popText(e.clientX, e.clientY, 18 + ef.shake * 2);
      updateUi();
    };
    stage.addEventListener('pointerdown', (e) => { if (!e.target.closest('[data-act]')) hit(e); });

    root.onclick = (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'back' && !finishing) { sound.play('tap'); go('home'); }
      if (act === 'goto') { sound.play('tap'); state.update((s) => { s.currentSpotId = o.unlocksSpotId; }); go('home'); }
    };
  },
  leave() { timers.forEach(clearTimeout); timers = []; finishing = false; document.getElementById('app').onclick = null; },
};
