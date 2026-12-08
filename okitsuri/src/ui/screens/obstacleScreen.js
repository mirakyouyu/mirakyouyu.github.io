// 道を開く画面。ここは「気持ちよさ」最優先。
import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { obstacleById } from '../../data/items.js';
import { spotById } from '../../data/spots.js';
import { treeSvg, axeSvg } from '../art.js';

let lastHit = 0;
let done = false;
let finishing = false;
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const TILT = ['0deg', '0deg', '4deg', '10deg']; // 見た目段階ごとの傾き

const stageOf = (o, hits) => { let s = 0; o.stageStarts.forEach((start, i) => { if (hits >= start) s = i + 1; }); return Math.min(s, 3); };
const effectOf = (o, hitNo) => { let e = o.effect[0]; o.stageStarts.forEach((start, i) => { if (hitNo >= start) e = o.effect[i]; }); return e; };

function shake(el, px, ms = 160) {
  el.animate([
    { transform: 'translate(0,0)' }, { transform: `translate(${px}px,${-px / 2}px)` }, { transform: `translate(${-px}px,${px / 2}px)` },
    { transform: `translate(${px / 2}px,0)` }, { transform: 'translate(0,0)' },
  ], { duration: ms, easing: 'ease-out' });
}

export default {
  enter(root, { id }) {
    const o = obstacleById(id);
    const d = state.get();
    if (!o || !d.ownedToolIds.includes(o.toolId)) { go('home'); return; }
    done = d.clearedObstacleIds.includes(o.id);
    const target = spotById(o.unlocksSpotId);
    let hits = d.obstacleProgress[o.id] || 0;

    root.innerHTML = `
      <section class="screen obstacle">
        <div class="topbar"><button class="icon-btn" data-act="back">‹</button><span class="title">${o.name}</span><span></span></div>
        <div class="guide" id="o-guide">タップして 斧を振ろう!</div>
        <div class="gauge"><i id="o-gauge"></i></div>
        <div class="remain" id="o-remain"></div>
        <div class="stage" id="o-stage">
          <div class="path-glow" id="o-glow"></div>
          <div id="o-tree">${treeSvg(stageOf(o, hits))}</div>
          ${axeSvg()}
          <div class="cleared" id="o-cleared">
            <div><h2>道が開いた!</h2><p>「${target.name}」へ<br>行けるようになった</p>
            <button class="btn primary" data-act="goto" style="width:240px;margin:0 auto">${target.name}へ行く</button></div>
          </div>
        </div>
      </section>`;

    const stage = root.querySelector('#o-stage'); const treeWrap = root.querySelector('#o-tree');
    const axe = root.querySelector('.axe'); const gauge = root.querySelector('#o-gauge'); const remain = root.querySelector('#o-remain');
    const updateUi = () => {
      gauge.style.width = `${(hits / o.maxHits) * 100}%`;
      remain.textContent = done ? '' : `あと ${o.maxHits - hits} 回`;
    };
    { const t0 = treeWrap.querySelector('.tree'); const s0 = stageOf(o, hits); t0.dataset.stage = s0; t0.style.setProperty('--tilt', TILT[s0]); }
    updateUi();
    if (done) { treeWrap.style.visibility = 'hidden'; axe.style.opacity = '0'; root.querySelector('#o-cleared').classList.add('show'); root.querySelector('#o-glow').classList.add('show'); }

    const hit = (e) => {
      if (done || !e.isPrimary) return;
      const now = performance.now();
      if (now - lastHit < o.cooldownMs) return;
      lastHit = now;
      sound.unlock();
      hits++;
      const tree = treeWrap.querySelector('.tree');
      const r = tree.getBoundingClientRect();
      // 当たる位置は木の中央付近に少しばらつかせる
      const hx = r.left + r.width * (0.45 + Math.random() * 0.1); const hy = r.top + r.height * (0.5 + Math.random() * 0.1);

      axe.classList.remove('swing'); void axe.offsetWidth; axe.classList.add('swing');

      if (hits >= o.maxHits) {
        // フィニッシュ:溜め(ヒットストップ) → 爆発 → 倒れる
        done = true; finishing = true;
        root.querySelector('[data-act=back]').disabled = true;
        state.update((s) => { s.obstacleProgress[o.id] = hits; s.clearedObstacleIds.push(o.id); if (!s.unlockedSpotIds.includes(o.unlocksSpotId)) s.unlockedSpotIds.push(o.unlocksSpotId); });
        updateUi();
        const f = o.finish;
        fx.freeze(f.hitStopMs);
        later(() => {
          sound.play(f.sound); haptics.vibrate(f.vibrate);
          const flash = document.createElement('div'); flash.className = 'flash'; stage.appendChild(flash); later(() => flash.remove(), 300);
          shake(root.querySelector('.screen'), 12, 420);
          fx.ring(hx, hy); later(() => fx.ring(hx, hy, 'rgba(255,220,150,.7)'), 90);
          fx.burst(hx, hy, { count: f.chips, speed: 11, size: [4, 10], life: 70 });
          fx.burst(hx, hy, { count: 16, colors: ['#3f7a35', '#4f8a3c', '#6aa84f'], speed: 8, size: [4, 8], life: 80, gravity: .2 });
          treeWrap.querySelector('.tree').classList.add('falling');
          later(() => { axe.style.transition = 'opacity .4s'; axe.style.opacity = '0'; }, 250);
          root.querySelector('#o-guide').textContent = 'バキッ!!';
          later(() => root.querySelector('#o-glow').classList.add('show'), 600);
          later(() => root.querySelector('#o-cleared').classList.add('show'), 1300);
        }, f.hitStopMs);
        return;
      }

      const ef = effectOf(o, hits);
      state.update((s) => { s.obstacleProgress[o.id] = hits; });
      fx.freeze(40); // 小さなヒットストップ
      sound.play(ef.sound); haptics.vibrate(ef.vibrate);
      shake(treeWrap, ef.shake * 1.5); shake(stage, ef.shake);
      fx.burst(hx, hy, { count: ef.chips, speed: 4 + ef.shake * 0.6 });
      const t = document.createElement('div'); t.className = 'float-text'; t.textContent = ['コン!', 'カン!', 'ガッ!', 'ゴッ!'][Math.floor(Math.random() * 4)];
      t.style.left = `${hx - stage.getBoundingClientRect().left - 20}px`; t.style.top = `${hy - stage.getBoundingClientRect().top - 60}px`; t.style.fontSize = `${18 + ef.shake * 2}px`;
      stage.appendChild(t); setTimeout(() => t.remove(), 800);
      const ns = stageOf(o, hits);
      if (tree.dataset.stage !== String(ns)) { treeWrap.innerHTML = treeSvg(ns); const nt = treeWrap.querySelector('.tree'); nt.dataset.stage = ns; nt.style.setProperty('--tilt', TILT[ns]); }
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
