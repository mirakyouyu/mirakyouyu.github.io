import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { fishById, fishOfSpot } from '../../data/fish.js';
import { SPOTS, spotById } from '../../data/spots.js';
import { ICON, starRow as stars } from '../icons.js';
import { topbar, moneyPill } from '../chrome.js';
import { VARIANTS } from '../../data/variants.js';
import { fmtOdds } from '../format.js';
import { levelOf, unlockedSpotIdsForLevel } from '../../core/levelLogic.js';
import * as stage3d from '../../render3d/stage3d.js';
import * as thumbs from '../../render3d/thumbnailer.js';
import { createInventoryScene } from '../../render3d/scenes/inventoryScene.js';

let tab = 'inv';
let selected = null; // { kind: 'inv', uid } | { kind: 'dex', fishId }
let scene3d = null;

// サムネイル画像。まだなら魚の色の丸を出しておき、できたら差し替える
function thumb(fishId, silhouette = false, variant = 'normal') {
  const key = `${fishId}:${silhouette ? 1 : 0}:${variant}`;
  const url = thumbs.get(fishId, silhouette, (u) => {
    document.querySelectorAll(`img[data-thumb="${key}"]`).forEach((img) => { img.src = u; });
  }, variant);
  const color = silhouette ? '#cbd6dc' : fishById(fishId).visual.color;
  const ph = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="2.5" fill="${color}"/></svg>`)}`;
  return `<img class="thumb" data-thumb="${key}" src="${url || ph}" alt="">`;
}

function show3d() {
  const d = state.get();
  if (!scene3d) return;
  if (tab === 'inv') {
    let f = selected?.kind === 'inv' && d.inventory.find((x) => x.uid === selected.uid);
    if (!f) { f = d.inventory[d.inventory.length - 1]; selected = f ? { kind: 'inv', uid: f.uid } : null; }
    scene3d.show(f ? f.fishId : null, { variant: f?.variant || 'normal' });
  } else {
    let id = selected?.kind === 'dex' ? selected.fishId : null;
    if (!id) { id = Object.keys(d.encyclopedia)[0] || fishOfSpot('brook')[0].id; selected = { kind: 'dex', fishId: id }; }
    scene3d.show(id, { silhouette: !d.encyclopedia[id] });
  }
}

function render(root) {
  const d = state.get();
  const total = d.inventory.reduce((a, f) => a + f.price, 0);
  let body = '';
  if (tab === 'inv') {
    body = d.inventory.length ? d.inventory.slice().reverse().map((f) => {
      const m = fishById(f.fishId);
      const sel = selected?.kind === 'inv' && selected.uid === f.uid;
      const v = VARIANTS[f.variant || 'normal'];
      const special = f.variant && f.variant !== 'normal';
      return `<div class="list-item ${sel ? 'sel' : ''}" data-pick="${f.uid}">${thumb(f.fishId, false, f.variant || 'normal')}
        <div class="meta"><b>${v.prefix}${m.name}</b> ${stars(f.rarity)}${special ? ` <span class="vbadge v-${f.variant}">${v.name}</span>` : ''}<br>${f.sizeCm.toFixed(1)} cm ・ ${spotById(f.spotId).name}${f.oddsX ? ` ・ <span class="odds">${fmtOdds(f.oddsX)}</span>` : ''}</div>
        <button class="sell" data-sell="${f.uid}">${ICON.coin}${f.price.toLocaleString()}</button></div>`;
    }).join('') : `<div class="empty">${ICON.bucket}持ち物は空っぽ<br>釣った魚はここに入るよ</div>`;
  } else {
    const open = unlockedSpotIdsForLevel(levelOf(d.totalWaitMs));
    body = SPOTS.map((s) => {
      if (!open.includes(s.id)) return `<div class="dex-spot locked">${ICON.lock}${s.name}<span class="cnt">Lv.${s.unlockLevel}で開く</span></div>`;
      const list = fishOfSpot(s.id);
      const found = list.filter((f) => d.encyclopedia[f.id]).length;
      return `<div class="dex-spot">${s.name}<span class="gauge"><i style="width:${Math.round(found / list.length * 100)}%"></i></span><span class="cnt">${found} / ${list.length}</span></div><div class="dex-grid">${list.map((f) => {
        const e = d.encyclopedia[f.id];
        const sel = selected?.kind === 'dex' && selected.fishId === f.id ? 'sel' : '';
        const vs = e?.variants || {};
        const rare = Math.max(0, ...Object.values(vs).map((x) => x.rarestOddsX || 0));
        const chips = ['giant', 'shiny', 'gold'].map((k) => `<span class="vchip v-${k} ${vs[k] ? 'on' : ''}" title="${VARIANTS[k].name}">${VARIANTS[k].name[0]}</span>`).join('');
        void rare; return e ? `<div class="dex-cell r-c${f.rarity} ${sel}" data-dex="${f.id}">${thumb(f.id)}<b>${f.name}</b>${stars(f.rarity)}<br>最大 ${e.maxSizeCm.toFixed(1)}cm<div class="vchips">${chips}</div></div>`
          : `<div class="dex-cell unknown ${sel}" data-dex="${f.id}">${thumb(f.id, true)}<b>???</b>${stars(f.rarity)}</div>`;
      }).join('')}</div>`;
    }).join('');
  }
  root.innerHTML = `
    <section class="screen">
      ${topbar('持ち物・図鑑', moneyPill(d.money))}
      <div class="inv-view" id="i-view"></div>
      <div class="sheet inv-panel">
        <div class="tabs"><button data-tab="inv" class="${tab === 'inv' ? 'on' : ''}">持ち物(${d.inventory.length})</button><button data-tab="dex" class="${tab === 'dex' ? 'on' : ''}">図鑑(${Object.keys(d.encyclopedia).length})</button></div>
        <div class="content">${body}</div>
        ${tab === 'inv' && d.inventory.length >= 2 ? `<div class="actions"><button class="btn good" data-act="sellall"><span class="ico">${ICON.coin}</span>すべて売る +${total.toLocaleString()} G</button></div>` : ''}
      </div>
    </section>`;
  const view = root.querySelector('#i-view');
  let lastX = null;
  view.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; lastX = e.clientX; try { view.setPointerCapture(e.pointerId); } catch (_) {} scene3d?.dragStart(); });
  view.addEventListener('pointermove', (e) => { if (!e.isPrimary || lastX == null) return; scene3d?.dragMove(e.clientX - lastX); lastX = e.clientX; });
  const up = () => { lastX = null; scene3d?.dragEnd(); };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
}

export default {
  enter(root) {
    scene3d = stage3d.mount(() => createInventoryScene());
    selected = null;
    render(root); show3d();
    root.onclick = (e) => {
      const t = e.target.closest('[data-act],[data-tab],[data-sell],[data-pick],[data-dex]');
      if (!t) return;
      sound.unlock();
      if (t.dataset.tab) { tab = t.dataset.tab; selected = null; sound.play('tap'); render(root); show3d(); return; }
      if (t.dataset.act === 'back') { sound.play('tap'); go('home'); return; }
      if (t.dataset.sell || t.dataset.act === 'sellall') {
        const b = t.getBoundingClientRect();
        if (t.dataset.sell) {
          state.update((d) => { const i = d.inventory.findIndex((f) => f.uid === t.dataset.sell); if (i >= 0) { d.money += d.inventory[i].price; d.inventory.splice(i, 1); } });
        } else {
          state.update((d) => { d.money += d.inventory.reduce((a, f) => a + f.price, 0); d.inventory = []; });
        }
        sound.play('sell'); haptics.vibrate(15);
        fx.burst(b.left + b.width / 2, b.top + b.height / 2, { count: 14, colors: ['#ffcc4d', '#fff1b0'], shape: 'spark', speed: 4, gravity: .2 });
        const sc = root.querySelector('.content')?.scrollTop || 0;
        render(root); show3d();
        const c2 = root.querySelector('.content'); if (c2) c2.scrollTop = sc;
        return;
      }
      if (t.dataset.pick) { selected = { kind: 'inv', uid: t.dataset.pick }; }
      if (t.dataset.dex) { selected = { kind: 'dex', fishId: t.dataset.dex }; }
      sound.play('tap');
      const scroll = root.querySelector('.content')?.scrollTop || 0;
      render(root); show3d();
      const c = root.querySelector('.content'); if (c) c.scrollTop = scroll;
    };
  },
  leave() { scene3d = null; document.getElementById('app').onclick = null; },
};
