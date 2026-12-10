// 釣具屋: 竿・エサ・仕掛けそれぞれ10グレード(Lv.1〜5)をセレクト・購入・強化できる。
// 未所持グレードもセレクトできるが暗め表示で全貌は隠し、1つ下のグレードをLv.5にすると購入解放される。
import * as state from '../../core/state.js';
import * as sound from '../../platform/sound.js';
import * as haptics from '../../platform/haptics.js';
import * as fx from '../particles.js';
import { go } from '../router.js';
import {
  GEAR,
  GRADE_COUNT,
  GRADE_LV_MAX,
  buyPriceOf,
  gradeStep,
  hasAffordableInCategory,
  isGradeUnlocked,
  upgradePriceOf,
} from '../../data/gear.js';
import { ICON } from '../icons.js';
import { topbar, moneyPill } from '../chrome.js';
import * as stage3d from '../../render3d/stage3d.js';
import { createShopScene } from '../../render3d/scenes/shopScene.js';

let scene3d = null;
let selectedCat = 'rod';
let selectedGrade = { rod: 0, bait: 0, rig: 0 };
let popTimer = null;

function syncSelectionDefaults(d) {
  for (const g of GEAR) {
    const cs = d.gear[g.id];
    if (selectedGrade[g.id] == null) selectedGrade[g.id] = cs?.equipped || 0;
  }
}

function render(root, { popHero = false } = {}) {
  const d = state.get();
  syncSelectionDefaults(d);

  const cat = GEAR.find((x) => x.id === selectedCat) || GEAR[0];
  const cs = d.gear[cat.id];
  const idx = Math.max(0, Math.min(GRADE_COUNT - 1, selectedGrade[cat.id] ?? cs.equipped));
  const item = cat.grades[idx];
  const lv = cs.levels[idx] || 0; // 0 = 未所持, 1..5 = 所持Lv
  const owned = lv > 0;
  const equipped = owned && cs.equipped === idx;
  const unlocked = isGradeUnlocked(cs, idx);
  const maxLv = owned && lv >= GRADE_LV_MAX;

  const prevItem = idx > 0 ? cat.grades[idx - 1] : null;
  const prevLv = idx > 0 ? (cs.levels[idx - 1] || 0) : GRADE_LV_MAX;
  const nextItem = idx < GRADE_COUNT - 1 ? cat.grades[idx + 1] : null;
  const nextOwned = idx < GRADE_COUNT - 1 ? (cs.levels[idx + 1] || 0) > 0 : false;

  const upPrice = owned && !maxLv ? upgradePriceOf(idx, lv) : null;
  const buyPrice = !owned ? buyPriceOf(idx) : 0;
  const canUpgrade = owned && !maxLv && upPrice != null && d.money >= upPrice;
  const canBuy = !owned && unlocked && d.money >= buyPrice;

  const heroClass = owned ? 'owned' : unlocked ? 'mystery-open' : 'mystery-locked';
  const curStep = owned ? gradeStep(idx, lv) : gradeStep(idx, 1);
  const nextStep = owned && !maxLv ? gradeStep(idx, lv + 1) : curStep;

  let actionHtml = '';
  if (owned) {
    const equipBtn = !equipped
      ? `<button class="btn shop-equip-btn" data-equip="${idx}">装備する</button>`
      : '';
    if (maxLv) {
      if (nextItem && !nextOwned) {
        actionHtml = `
          <div class="shop-btn-row">
            ${equipBtn}
            <button class="btn primary" data-grade="${idx + 1}">次のグレード「${nextItem.name}」を見る ›</button>
          </div>`;
      } else {
        actionHtml = `
          <div class="shop-btn-row">
            ${equipBtn}
            <button class="btn" disabled>Lv.${GRADE_LV_MAX} 最大強化ずみ</button>
          </div>`;
      }
    } else {
      actionHtml = `
        <div class="shop-btn-row">
          ${equipBtn}
          <button class="btn good" data-up="${idx}" ${canUpgrade ? '' : 'disabled'}>
            <span class="ico">${ICON.coin}</span>${canUpgrade
              ? `Lv.${lv + 1}に強化 ${upPrice.toLocaleString()} G`
              : `強化 ${upPrice.toLocaleString()} G（あと ${(upPrice - d.money).toLocaleString()} G）`}
          </button>
        </div>`;
    }
  } else if (unlocked) {
    actionHtml = `
      <div class="shop-cond ok">✓ 解放条件クリア：${prevItem.name} Lv.${GRADE_LV_MAX}</div>
      <button class="btn good" data-buy="${idx}" ${canBuy ? '' : 'disabled'}>
        <span class="ico">${ICON.coin}</span>${canBuy
          ? `購入する ${buyPrice.toLocaleString()} G`
          : `購入 ${buyPrice.toLocaleString()} G（あと ${(buyPrice - d.money).toLocaleString()} G）`}
      </button>`;
  } else {
    const condText = prevLv > 0
      ? `解放条件：${prevItem.name}を Lv.${GRADE_LV_MAX} にする（いま Lv.${prevLv}/${GRADE_LV_MAX}）`
      : `解放条件：${prevItem.name}を入手して Lv.${GRADE_LV_MAX} にする`;
    actionHtml = `
      <div class="shop-cond lock">${ICON.lock}<span>${condText}</span></div>
      <button class="btn" disabled>未解放（価格 ${buyPrice.toLocaleString()} G）</button>`;
  }

  root.innerHTML = `
    <section class="screen shop">
      ${topbar('釣具屋', moneyPill(d.money))}
      <div class="shop-stage">
        <div class="shop-hero-wrap ${heroClass}${popHero ? ' pop' : ''}" style="--tier:${item.color}">
          <div class="shop-hero-glow"></div>
          <img class="shop-hero-img" src="${item.img}" alt="${item.name}" draggable="false" />
          ${!owned ? `<div class="shop-hero-veil">${unlocked ? '購入で姿が解禁！' : `${ICON.lock} 未解放`}</div>` : ''}
        </div>
        <div class="shop-stage-badge">
          <span class="gnum" style="background:${item.color}">G${item.grade}</span>
          <span>${item.name}</span>
          <b>${owned ? (equipped ? `装備中 Lv.${lv}` : `Lv.${lv}`) : (unlocked ? '購入可能' : '未解放')}</b>
        </div>
      </div>

      <div class="sheet shop-dock">
        <div class="shop-tabs">${GEAR.map((gItem) => {
          const gState = d.gear[gItem.id];
          const eqIdx = gState.equipped || 0;
          const eqLv = gState.levels[eqIdx] || 1;
          const eqGrade = gItem.grades[eqIdx];
          const affordable = hasAffordableInCategory(gState, d.money);
          return `<button class="shop-tab ${selectedCat === gItem.id ? 'on' : ''}" data-cat="${gItem.id}">
            <img class="gico-img" src="${eqGrade.img}" alt="${gItem.name}" />
            <div class="tmeta">
              <span class="tname">${gItem.name}</span>
              <span class="tlv">G${eqIdx + 1} Lv.${eqLv}</span>
            </div>
            ${affordable ? '<i class="dot" aria-hidden="true"></i>' : ''}
          </button>`;
        }).join('')}</div>

        <div class="grade-grid" role="listbox" aria-label="${cat.name}のグレード一覧">
          ${cat.grades.map((gr, i) => {
            const glv = cs.levels[i] || 0;
            const gOwned = glv > 0;
            const gEq = gOwned && cs.equipped === i;
            const gUnlocked = isGradeUnlocked(cs, i);
            const gCanBuy = !gOwned && gUnlocked && d.money >= gr.buyPrice;
            const gUpPrice = gOwned && glv < GRADE_LV_MAX ? upgradePriceOf(i, glv) : null;
            const gCanUp = gUpPrice != null && d.money >= gUpPrice;
            const stateCls = gOwned ? 'owned' : gUnlocked ? 'mystery-open' : 'mystery-locked';
            const badgeText = gEq ? `装備 Lv.${glv}` : gOwned ? `Lv.${glv}` : gUnlocked ? '購入可' : '未解放';
            return `<button class="grade-cell ${stateCls} ${i === idx ? 'sel' : ''} ${gEq ? 'eq' : ''}" data-grade="${i}" style="--tier:${gr.color}">
              <span class="g-no">${gr.grade}</span>
              ${!gOwned && !gUnlocked ? `<span class="g-lock" aria-hidden="true">${ICON.lock}</span>` : ''}
              ${(gCanBuy || gCanUp) ? '<i class="dot" aria-hidden="true"></i>' : ''}
              <img class="g-img" src="${gr.img}" alt="${gr.name}" loading="lazy" draggable="false" />
              <span class="g-st">${badgeText}</span>
            </button>`;
          }).join('')}
        </div>

        <div class="shop-detail">
          <div class="shop-head">
            <div class="name-wrap">
              <span class="tier-pill" style="background:${item.color}">G${item.grade}・${item.tag}</span>
              <div class="name">${item.name}</div>
            </div>
            ${owned
              ? `<span class="pips" aria-label="レベル${lv}/${GRADE_LV_MAX}">${Array.from({ length: GRADE_LV_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>`
              : `<span class="price-tag">${buyPrice.toLocaleString()} G</span>`}
          </div>
          <div class="effect-row">
            ${owned
              ? `<span class="eff-now">いま：${cat.effect(curStep)}</span>${maxLv ? '<span class="eff-max">最大強化ずみ</span>' : `<span class="eff-next">次：<b>${cat.effect(nextStep)}</b></span>`}`
              : `<span class="eff-now">効果：${cat.desc}</span><span class="eff-next">入手時：<b>${cat.effect(curStep)}</b></span>`}
          </div>
          ${actionHtml}
        </div>
      </div>
    </section>`;
}

export default {
  enter(root) {
    const d = state.get();
    selectedGrade = {
      rod: d.gear.rod?.equipped || 0,
      bait: d.gear.bait?.equipped || 0,
      rig: d.gear.rig?.equipped || 0,
    };
    scene3d = stage3d.mount(() => createShopScene({ selected: selectedCat }));
    render(root);

    root.onclick = (e) => {
      const t = e.target.closest('[data-act],[data-cat],[data-grade],[data-up],[data-buy],[data-equip]');
      if (!t) return;
      sound.unlock();

      if (t.dataset.act === 'back') {
        sound.play('tap');
        go('home');
        return;
      }

      if (t.dataset.cat) {
        const nextCat = t.dataset.cat;
        if (nextCat !== selectedCat) {
          selectedCat = nextCat;
          scene3d?.select(selectedCat);
          sound.play('tap');
          render(root);
        }
        return;
      }

      if (t.dataset.grade != null) {
        const gi = Number(t.dataset.grade);
        if (Number.isFinite(gi) && gi >= 0 && gi < GRADE_COUNT) {
          selectedGrade[selectedCat] = gi;
          sound.play('tap');
          render(root);
        }
        return;
      }

      if (t.dataset.equip != null) {
        const gi = Number(t.dataset.equip);
        const cs = state.get().gear[selectedCat];
        if ((cs.levels[gi] || 0) <= 0) return;
        state.update((s) => { s.gear[selectedCat].equipped = gi; });
        sound.play('tap');
        haptics.vibrate(15);
        render(root, { popHero: true });
        return;
      }

      if (t.dataset.up != null) {
        const gi = Number(t.dataset.up);
        const dNow = state.get();
        const cs = dNow.gear[selectedCat];
        const lv = cs.levels[gi] || 0;
        const price = upgradePriceOf(gi, lv);
        if (lv < 1 || lv >= GRADE_LV_MAX || price == null || dNow.money < price) return;
        state.update((s) => {
          s.money -= price;
          s.gear[selectedCat].levels[gi] = lv + 1;
          s.gear[selectedCat].equipped = gi;
        });
        scene3d?.playUpgrade(selectedCat, lv + 1);
        sound.play('upgrade');
        haptics.vibrate([20, 30, 20]);
        const b = t.getBoundingClientRect();
        fx.burst(b.left + b.width / 2, b.top + b.height / 2, {
          count: 26,
          colors: ['#ffcc4d', '#fff', '#7fd1a0'],
          shape: 'spark',
          speed: 5,
          gravity: 0.15,
        });
        render(root, { popHero: true });
        return;
      }

      if (t.dataset.buy != null) {
        const gi = Number(t.dataset.buy);
        const dNow = state.get();
        const cs = dNow.gear[selectedCat];
        const price = buyPriceOf(gi);
        if ((cs.levels[gi] || 0) > 0 || !isGradeUnlocked(cs, gi) || dNow.money < price) return;
        state.update((s) => {
          s.money -= price;
          s.gear[selectedCat].levels[gi] = 1;
          s.gear[selectedCat].equipped = gi;
        });
        selectedGrade[selectedCat] = gi;
        scene3d?.playUpgrade(selectedCat, 1);
        sound.play('upgrade');
        haptics.vibrate([25, 35, 35]);
        const b = t.getBoundingClientRect();
        fx.burst(b.left + b.width / 2, b.top + b.height / 2, {
          count: 38,
          colors: ['#ffe055', '#7be3ff', '#ff9ec7', '#ffffff'],
          shape: 'spark',
          speed: 6,
          gravity: 0.14,
        });
        render(root, { popHero: true });
      }
    };
  },
  leave() {
    clearTimeout(popTimer);
    scene3d = null;
    document.getElementById('app').onclick = null;
  },
};
