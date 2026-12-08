import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import { TOOLS, OBSTACLES } from '../../data/items.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createShopScene } from '../../render3d/scenes/shopScene.js';

let scene3d = null;

function render(root) {
  const d = state.get();
  root.innerHTML = `
    <section class="screen">
      <div class="topbar"><button class="icon-btn" data-act="back">‹</button><span class="title shadow-text">道具屋</span><span class="money pill">💰 ${d.money.toLocaleString()} G</span></div>
      <div style="flex:1"></div>
      <div class="panel shop-panel">${TOOLS.map((t) => {
        const owned = d.ownedToolIds.includes(t.id);
        const obs = OBSTACLES.find((o) => o.toolId === t.id);
        const cleared = obs && d.clearedObstacleIds.includes(obs.id);
        if (!t.available) return `<div class="shop-item soon"><div class="name">${t.name}</div><div class="desc">${t.desc}</div></div>`;
        return `<div class="shop-item"><div class="name">${t.name} <span class="money" style="font-size:15px">${t.price.toLocaleString()} G</span></div>
          <div class="desc">${t.desc}</div>
          ${owned ? (cleared ? '<button class="btn" disabled>使用済み</button>' : `<button class="btn primary" data-go="${obs.id}">🪓 ${obs.name}へ行く</button>`)
            : `<button class="btn good" data-buy="${t.id}" ${d.money < t.price ? 'disabled' : ''}>${d.money < t.price ? `あと ${(t.price - d.money).toLocaleString()} G` : '買う'}</button>`}
        </div>`;
      }).join('')}</div>
    </section>`;
}

export default {
  enter(root) {
    scene3d = stage3d.mount(() => createShopScene({ owned: state.get().ownedToolIds.includes('axe') }));
    render(root);
    root.onclick = (e) => {
      const t = e.target.closest('[data-act],[data-buy],[data-go]');
      if (!t) return;
      sound.unlock();
      if (t.dataset.act === 'back') { sound.play('tap'); go('home'); return; }
      if (t.dataset.go) { sound.play('tap'); go('obstacle', { id: t.dataset.go }); return; }
      const tool = TOOLS.find((x) => x.id === t.dataset.buy);
      if (!tool || state.get().money < tool.price) return;
      state.update((d) => { d.money -= tool.price; d.ownedToolIds.push(tool.id); });
      sound.play('buy'); haptics.vibrate([20, 30, 20]);
      scene3d?.playBuyEffect();
      const b = t.getBoundingClientRect();
      fx.burst(b.left + b.width / 2, b.top + b.height / 2, { count: 24, colors: ['#ffcc4d', '#fff', '#7fd1a0'], shape: 'spark', speed: 5, gravity: .15 });
      render(root);
    };
  },
  leave() { scene3d = null; document.getElementById('app').onclick = null; },
};
