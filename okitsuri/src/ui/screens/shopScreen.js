// 釣具屋:上の広い3Dショーケースで竿・エサ・仕掛けをはっきり見せ、下のコンパクトなカードで即強化できる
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
  const g = GEAR.find((x) => x.id === selected) || GEAR[0];
  const lv = d.gear[g.id];
  const max = lv >= GEAR_MAX;
  const price = GEAR_PRICES[lv];
  const canBuy = !max && d.money >= price;

  root.innerHTML = `
    <section class="screen shop">
      ${topbar('釣具屋', moneyPill(d.money))}
      <div class="shop-stage" data-stage="1">
        <div class="shop-stage-badge">${g.name} <b>Lv.${lv}</b></div>
      </div>
      <div class="sheet shop-dock">
        <div class="shop-tabs">${GEAR.map((item) => {
          const ilv = d.gear[item.id];
          const iprice = GEAR_PRICES[ilv];
          const affordable = ilv < GEAR_MAX && d.money >= iprice;
          return `<button class="shop-tab ${selected === item.id ? 'on' : ''}" data-sel="${item.id}">
            <span class="gico">${ICON['gear_' + item.id]}</span>
            <span class="tname">${item.name}</span>
            <span class="tlv">Lv.${ilv}${ilv >= GEAR_MAX ? ' 最大' : ''}</span>
            ${affordable ? '<i class="dot" aria-hidden="true"></i>' : ''}
          </button>`;
        }).join('')}</div>
        <div class="shop-detail">
          <div class="shop-head">
            <div class="name">${g.name}</div>
            <span class="pips">${Array.from({ length: GEAR_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>
          </div>
          <div class="desc">${g.desc}</div>
          <div class="effect-row">
            <span class="eff-now">いま：${lv ? g.effect(lv) : 'ふつう'}</span>
            ${max ? '<span class="eff-max">最大強化ずみ</span>' : `<span class="eff-next">次：<b>${g.effect(lv + 1)}</b></span>`}
          </div>
          ${max
            ? '<button class="btn" disabled>最大まで強くした</button>'
            : `<button class="btn good" data-up="${g.id}" ${canBuy ? '' : 'disabled'}><span class="ico">${ICON.coin}</span>${canBuy ? `強化する ${price.toLocaleString()} G` : `${price.toLocaleString()} G（あと ${(price - d.money).toLocaleString()} G）`}</button>`}
        </div>
      </div>
    </section>`;
}

export default {
  enter(root) {
    const d = state.get();
    scene3d = stage3d.mount(() => createShopScene({ levels: { ...d.gear }, selected }));
    render(root);
    root.onclick = (e) => {
      const stageEl = e.target.closest('[data-stage]');
      if (stageEl && scene3d?.pick) {
        const frame = document.getElementById('frame').getBoundingClientRect();
        const picked = scene3d.pick(e.clientX - frame.left, e.clientY - frame.top, frame.width, frame.height);
        if (picked && picked !== selected) {
          sound.unlock();
          selected = picked;
          scene3d.select(selected);
          sound.play('tap');
          render(root);
          return;
        }
      }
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
      if (t.dataset.sel && selected !== t.dataset.sel) {
        selected = t.dataset.sel;
        scene3d?.select(selected);
        sound.play('tap');
        render(root);
      }
    };
  },
  leave() { scene3d = null; document.getElementById('app').onclick = null; },
};
