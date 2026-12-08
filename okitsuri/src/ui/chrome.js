// 画面共通の部品(上の札・見出しバー)
import { ICON } from './icons.js';
import { levelOf, levelProgress } from '../core/levelLogic.js';

export const moneyPill = (money) => `<div class="hud-pill money-pill" id="money-pill"><span class="ico">${ICON.coin}</span>${money.toLocaleString()}<small>G</small></div>`;
export const lvPill = (totalMs) => {
  const lv = levelOf(totalMs);
  return `<div class="hud-pill lv-pill"><span class="emb"><small>Lv</small><b>${lv}</b></span><span class="lbl">次のレベル</span><span class="gauge"><i style="width:${Math.round(levelProgress(totalMs) * 100)}%"></i></span></div>`;
};
// 戻る・題名・右側(お金など)
export const topbar = (title, right = '') => `<div class="topbar"><button class="icon-btn" data-act="back" aria-label="戻る">${ICON.back}</button><span class="title">${title}</span><span>${right}</span></div>`;
