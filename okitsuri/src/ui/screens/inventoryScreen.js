import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { fishById, fishOfSpot } from '../../data/fish.js';
import { SPOTS, spotById } from '../../data/spots.js';
import { fishSvg, stars } from '../art.js';

let tab = 'inv';

function render(root) {
  const d = state.get();
  const total = d.inventory.reduce((a, f) => a + f.price, 0);
  let body = '';
  if (tab === 'inv') {
    body = d.inventory.length ? d.inventory.slice().reverse().map((f) => {
      const m = fishById(f.fishId);
      return `<div class="list-item">${fishSvg(m.visual.color)}
        <div class="meta"><b>${m.name}</b> ${stars(f.rarity)}<br>${f.sizeCm.toFixed(1)} cm ・ ${spotById(f.spotId).name}</div>
        <button class="sell" data-sell="${f.uid}">売る ${f.price.toLocaleString()}G</button></div>`;
    }).join('') : '<div class="empty">持ち物は空っぽ<br>釣った魚はここに入るよ</div>';
  } else {
    body = SPOTS.map((s) => {
      const list = fishOfSpot(s.id);
      const found = list.filter((f) => d.encyclopedia[f.id]).length;
      return `<div class="dex-spot">${s.name}(${found} / ${list.length})</div><div class="dex-grid">${list.map((f) => {
        const e = d.encyclopedia[f.id];
        return e ? `<div class="dex-cell">${fishSvg(f.visual.color)}<b>${f.name}</b>${stars(f.rarity)}<br>${e.count}匹 ・ 最大 ${e.maxSizeCm.toFixed(1)}cm</div>`
          : `<div class="dex-cell unknown">${fishSvg('', { unknown: true })}<b>???</b>${stars(f.rarity)}</div>`;
      }).join('')}</div>`;
    }).join('');
  }
  root.innerHTML = `
    <section class="screen">
      <div class="topbar"><button class="icon-btn" data-act="back">‹</button><span class="title">持ち物・図鑑</span><span class="money">💰 ${d.money.toLocaleString()} G</span></div>
      <div class="tabs"><button data-tab="inv" class="${tab === 'inv' ? 'on' : ''}">持ち物(${d.inventory.length})</button><button data-tab="dex" class="${tab === 'dex' ? 'on' : ''}">図鑑</button></div>
      <div class="content">${body}</div>
      ${tab === 'inv' && d.inventory.length ? `<div class="actions"><button class="btn good" data-act="sellall">すべて売る(+${total.toLocaleString()} G)</button></div>` : ''}
    </section>`;
}

export default {
  enter(root) {
    render(root);
    root.onclick = (e) => {
      const t = e.target.closest('[data-act],[data-tab],[data-sell]');
      if (!t) return;
      sound.unlock();
      if (t.dataset.tab) { tab = t.dataset.tab; sound.play('tap'); render(root); return; }
      if (t.dataset.act === 'back') { sound.play('tap'); go('home'); return; }
      const b = t.getBoundingClientRect();
      if (t.dataset.sell) {
        state.update((d) => { const i = d.inventory.findIndex((f) => f.uid === t.dataset.sell); if (i >= 0) { d.money += d.inventory[i].price; d.inventory.splice(i, 1); } });
      } else if (t.dataset.act === 'sellall') {
        state.update((d) => { d.money += d.inventory.reduce((a, f) => a + f.price, 0); d.inventory = []; });
      }
      sound.play('sell'); haptics.vibrate(15);
      fx.burst(b.left + b.width / 2, b.top + b.height / 2, { count: 14, colors: ['#ffcc4d', '#fff1b0'], shape: 'spark', speed: 4, gravity: .2 });
      render(root);
    };
  },
  leave() { document.getElementById('app').onclick = null; },
};
