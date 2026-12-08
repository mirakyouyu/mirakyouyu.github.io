import * as state from '../../core/state.js';
import * as session from '../../core/session.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { fishById } from '../../data/fish.js';
import { spotById } from '../../data/spots.js';
import { VARIANTS } from '../../data/variants.js';
import { ICON, starRow as stars } from '../icons.js';
import { fmt, fmtOdds } from '../format.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createResultScene } from '../../render3d/scenes/resultScene.js';
import { preloadFish } from '../../render3d/modelRegistry.js';

// ★ごとの「溜め」の長さ(3D側と合わせる)。文字はそのあと出す
const CHARGE = { 1: 0, 2: 0, 3: 0.2, 4: 0.35, 5: 0.55 };
let timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

// 受け取ったあとの行き先:新しい釣り場が開いていれば地図で開通を見せる
const nextScreen = (r) => (r.newlyUnlockedSpotIds?.length ? 'map' : 'home');

export default {
  enter(root) {
    const r = state.get().pendingResult;
    if (!r) { go('home'); return; }
    if (r.fish) preloadFish(r.fish.fishId); // 魚のモデルを先に読み始める
    const spotId = r.fish?.spotId || state.get().currentSpotId;
    const scene3d = stage3d.mount(() => createResultScene({ fish: r.fish, spotId, caught: r.caught }));
    sound.unlock();
    const lvUp = r.levelAfter > r.levelBefore;
    const unlockNames = (r.newlyUnlockedSpotIds || []).map((id) => spotById(id).name);
    const lvHtml = lvUp ? `<div class="lvup">Lv.${r.levelBefore} → <b>Lv.${r.levelAfter}</b>${unlockNames.length ? `<br>新しい釣り場「${unlockNames.join('」「')}」が開いた!` : ''}</div>` : '';

    if (!r.caught) {
      root.innerHTML = `
        <section class="screen result">
          <div class="view3d"></div>
          <div class="sheet" style="padding:0 16px 12px">
            <div class="escape">逃げられてしまった…</div>
            <div class="waited">置いた時間 <b class="num">${fmt(r.elapsedMs)}</b><br>1分以上置くと、必ず何か釣れるよ</div>
            <div class="actions" style="padding:14px 0 0">
              <button class="btn primary" data-act="again"><span class="ico">${ICON.rod}</span>もう一度 糸を垂らす</button>
              <button class="btn ghost" data-act="home">ホームへ</button>
            </div>
          </div>
        </section>`;
      sound.play('escape');
    } else {
      const f = r.fish; const m = fishById(f.fishId); const v = VARIANTS[f.variant || 'normal'];
      const special = f.variant && f.variant !== 'normal';
      // ★ごとの見出し(黄金は★5と同じ金色)
      const HL = { 1: ['釣れた!', 'CATCH'], 2: ['ナイス!', 'NICE CATCH'], 3: ['レアゲット!', 'RARE CATCH'], 4: ['大物ゲット!', 'SUPER RARE'], 5: ['伝説の一匹!', 'LEGENDARY'] };
      const hl = { main: HL[f.rarity][0], sub: HL[f.rarity][1], cls: `r${f.rarity} ${f.variant === 'gold' ? 'gold' : ''}` };
      root.innerHTML = `
        <section class="screen result">
          <div class="view3d" id="r-view"><div class="headline ${hl.cls}" id="r-head"><span class="main">${hl.main}</span><span class="sub">${hl.sub}</span></div></div>
          <div class="sheet reveal ${f.rarity >= 5 ? 'glow-r5' : ''} ${special && f.variant !== 'giant' ? 'glow-' + f.variant : ''}" id="r-info">
            <div class="badges"><span class="chip">${stars(f.rarity)}</span>${special ? `<span class="chip"><span class="vbadge v-${f.variant}">${v.name}</span></span>` : ''}</div>
            <div class="fish-name r${f.rarity}">${v.prefix}${m.name}</div>
            <div class="size">${f.sizeCm.toFixed(1)} cm${f.oddsX ? ` <span class="odds">${fmtOdds(f.oddsX)}</span>` : ''}</div>
            <div class="tags">${r.isNewDiscovery ? '<span class="stamp">NEW!</span>' : ''}${r.isNewVariant ? `<span class="stamp var">${v.name}はじめて!</span>` : ''}${r.isNewRecordSize ? '<span class="stamp rec">記録更新!</span>' : ''}</div>
            <div class="metrics">
              <div class="metric">${ICON.coin}<span><small>売値</small><b>${f.price.toLocaleString()} G</b></span></div>
              <div class="metric">${ICON.hourglass}<span><small>置いた時間${r.reason === 'recovered' ? '(前回の続き)' : ''}</small><b>${fmt(r.elapsedMs)}</b></span></div>
            </div>
            ${lvHtml}
            <div class="actions row2">
              <button class="btn good" data-act="sell"><span class="ico">${ICON.coin}</span>売る +${f.price.toLocaleString()}</button>
              <button class="btn" data-act="keep">持ち物へ</button>
            </div>
          </div>
        </section>`;
      const ch = CHARGE[f.rarity] * 1000;
      later(() => { sound.play(f.rarity >= 3 || special ? 'catch_rare' : 'catch1'); haptics.vibrate(f.rarity >= 4 || special ? [30, 40, 60] : 25); }, ch);
      later(() => {
        root.querySelector('#r-head')?.classList.add('on');
        // ★3以上・個体差は紙吹雪
        if (f.rarity >= 3 || special) { const W = innerWidth; const col = f.rarity >= 5 || f.variant === 'gold' ? ['#ffe055', '#ffb21e', '#fff'] : f.rarity === 4 ? ['#d1a8ff', '#ffe055', '#fff'] : ['#7cc8ff', '#ffe055', '#fff']; fx.burst(W / 2, innerHeight * 0.22, { count: 18 + f.rarity * 8, colors: col, shape: 'spark', speed: 6 + f.rarity, gravity: .12 }); }
        if (f.variant === 'giant') { const fr = document.getElementById('frame'); fr.animate([{ transform: 'translateY(6px)' }, { transform: 'none' }], { duration: 180 }); }
      }, ch + 80);
      later(() => root.querySelector('#r-info')?.classList.add('on'), ch + 520);
      if (lvUp) later(() => { sound.play(unlockNames.length ? 'unlock_spot' : 'levelup'); const el = root.querySelector('.lvup'); if (el) { const b = el.getBoundingClientRect(); fx.burst(b.left + b.width / 2, b.top + b.height / 2, { count: 24, colors: ['#ffcc4d', '#7fd1a0', '#fff'], shape: 'spark', speed: 5, gravity: .15 }); } }, ch + 900);

      // 上の3D部分をドラッグすると魚が回る
      const view = root.querySelector('#r-view');
      let lastX = null;
      view.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; lastX = e.clientX; try { view.setPointerCapture(e.pointerId); } catch (_) {} scene3d?.dragStart(); });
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
        const g = session.claimPending({ sell: true }); sound.play('sell'); haptics.vibrate(15);
        const btn = e.target.closest('[data-act]'); const b = btn.getBoundingClientRect();
        fx.burst(b.left + b.width / 2, b.top, { count: 14, colors: ['#ffcc4d', '#fff1b0'], shape: 'spark', speed: 4, gravity: .2 });
        root.querySelectorAll('[data-act]').forEach((x) => { x.disabled = true; });
        btn.textContent = `+${g.toLocaleString()} G`;
        later(() => go(nextScreen(r)), 500);
        return;
      }
      session.claimPending();
      sound.play('tap'); go(r.caught ? nextScreen(r) : 'home');
    };
  },
  leave() {
    timers.forEach(clearTimeout); timers = [];
    document.getElementById('app').onclick = null;
    // 受け取り待ちはここでは消さない(ボタンを押すまで残す)
  },
};
