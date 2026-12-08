// 釣具屋:竿・エサ・仕掛けを魚を売ったお金で強化する
import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { GEAR, GEAR_MAX, GEAR_PRICES } from '../../data/gear.js';
import { ICON } from '../icons.js';
import { topbar, moneyPill } from '../chrome.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createShopScene } from '../../render3d/scenes/shopScene.js';

let scene3d = null;
let selected = 'rod';

function render(root) {
  const d = state.get();
  root.innerHTML = `
    <section class="screen">
      ${topbar('釣具屋', moneyPill(d.money))}
      <div style="flex:1"></div>
      <div class="sheet shop-panel">${GEAR.map((g) => {
        const lv = d.gear[g.id]; const max = lv >= GEAR_MAX; const price = GEAR_PRICES[lv];
        return `<div class="shop-item gear ${selected === g.id ? 'sel' : ''}" data-sel="${g.id}">
          <span class="gico">${ICON['gear_' + g.id]}</span>
          <div class="name">${g.name}<span class="pips">${Array.from({ length: GEAR_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></div>
          <div class="desc">${g.desc}<br>いま:${lv ? g.effect(lv) : 'ふつう'}${max ? '' : ` → 次:<b>${g.effect(lv + 1)}</b>`}</div>
          ${max ? '<button class="btn" disabled>最大まで強くした</button>'
            : `<button class="btn good" data-up="${g.id}" ${d.money < price ? 'disabled' : ''}><span class="ico">${ICON.coin}</span>${d.money < price ? `${price.toLocaleString()} G(あと ${(price - d.money).toLocaleString()} G)` : `強化する ${price.toLocaleString()} G`}</button>`}
        </div>`;
      }).join('')}</div>
    </section>`;
}

export default {
  enter(root) {
    const d = state.get();
    scene3d = stage3d.mount(() => createShopScene({ levels: { ...d.gear }, selected }));
    render(root);
    root.onclick = (e) => {
      const t = e.target.closest('[data-act],[data-up],[data-sel]');
      if (!t) return;
      sound.unlock();
      if (t.dataset.act === 'back') { sound.play('tap'); go('home'); return; }
      if (t.dataset.up) {
        const id = t.dataset.up; const lv = state.get().gear[id]; const price = GEAR_PRICES[lv];
        if (lv >= GEAR_MAX || state.get().money < price) return;
        state.update((s) => { s.money -= price; s.gear[id] = lv + 1; });
        selected = id; scene3d?.select(id); scene3d?.playUpgrade(id, lv + 1);
        sound.play('upgrade'); haptics.vibrate([20, 30, 20]);
        const b = t.getBoundingClientRect();
        fx.burst(b.left + b.width / 2, b.top + b.height / 2, { count: 24, colors: ['#ffcc4d', '#fff', '#7fd1a0'], shape: 'spark', speed: 5, gravity: .15 });
        render(root);
        return;
      }
      if (t.dataset.sel && selected !== t.dataset.sel) { selected = t.dataset.sel; scene3d?.select(selected); sound.play('tap'); render(root); }
    };
  },
  leave() { scene3d = null; document.getElementById('app').onclick = null; },
};
