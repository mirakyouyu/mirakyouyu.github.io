// 純粋関数:経過時間 → 段階 → ★抽選(エサ補正)→ 魚抽選 → 個体差(仕掛け補正)→ サイズ(竿補正)→ 売値・1/X
import { TIERS, MIN_CATCH_MS, RARITY_MULTIPLIER, SIZE_RANGES, SIZE_PRICE } from '../data/rarityTable.js';
import { fishOfSpot } from '../data/fish.js';
import { spotById } from '../data/spots.js';
import { VARIANTS, VARIANT_ORDER } from '../data/variants.js';
import { baitMult, rigMult, rodMinBonus } from '../data/gear.js';

const NO_GEAR = { rod: 0, bait: 0, rig: 0 };

export function tierIndex(ms) {
  const min = ms / 60000;
  let idx = 0;
  TIERS.forEach((t, i) => { if (min >= t.fromMin) idx = i; });
  return idx;
}

export function nextTierInMs(ms) {
  const next = TIERS[tierIndex(ms) + 1];
  return next ? next.fromMin * 60000 - ms : null;
}

// その段階で出うる最高の★
export function maxRarityOfTier(idx) {
  const w = TIERS[idx].weights;
  if (!w) return 0;
  let m = 0; w.forEach((v, i) => { if (v > 0) m = i + 1; });
  return m;
}

// ★1〜★5 の確率(合計1)。エサで★3〜★5を増やし、増えた分を★1〜★2から減らす
export function rarityProbsFor(ms, baitLv = 0) {
  if (ms < MIN_CATCH_MS) return null;
  const base = TIERS[tierIndex(ms)].weights;
  const total = base.reduce((a, b) => a + b, 0);
  const m = baitMult(baitLv);
  const w = base.slice();
  for (const i of [2, 3, 4]) if (base[i] > 0) w[i] = base[i] * m;
  const delta = (w[2] + w[3] + w[4]) - (base[2] + base[3] + base[4]);
  const lowSum = base[0] + base[1];
  if (lowSum === 0) return base.map((v) => v / total); // 減らす★がない(8時間以上)ときは強化なしと同じ
  if (delta <= lowSum) {
    for (const i of [0, 1]) w[i] = base[i] * (1 - delta / lowSum);
    return w.map((v) => v / total);
  }
  // 増えた分が★1〜★2より多いときは、★1〜★2を0にして★3〜★5を割り直す
  w[0] = 0; w[1] = 0;
  const s = w[2] + w[3] + w[4];
  return w.map((v) => v / s);
}

// 出るサイズの範囲(魚の幅のうちの割合)。竿で下限が上がる
export function sizeRangeFor(ms, rodLv = 0) {
  const min = ms / 60000;
  let r = SIZE_RANGES[0].range;
  for (const s of SIZE_RANGES) if (min >= s.fromMin) r = s.range;
  const [baseMin, baseMax] = r;
  return [Math.min(baseMin + rodMinBonus(rodLv), baseMax), baseMax];
}

// 個体差の確率。仕掛けで巨大・光沢・黄金が増える
export function variantProbsFor(rigLv = 0) {
  const vm = rigMult(rigLv);
  const giant = VARIANTS.giant.prob * vm, shiny = VARIANTS.shiny.prob * vm, gold = VARIANTS.gold.prob * vm;
  return { normal: 1 - giant - shiny - gold, giant, shiny, gold };
}

// その魚が出た確率を「1/X」の X で返す
export function calcOddsX(rarityProb, poolSize, variantProb) {
  const p = rarityProb * (1 / poolSize) * variantProb;
  return p > 0 ? Math.max(1, Math.round(1 / p)) : null;
}

export function priceOf(spotId, rarity, sizeRatio = 0, variant = 'normal') {
  const sizeMult = SIZE_PRICE[0] + (SIZE_PRICE[1] - SIZE_PRICE[0]) * Math.max(0, Math.min(1, sizeRatio));
  const vMult = VARIANTS[variant]?.priceMult ?? 1;
  return Math.max(1, Math.round(spotById(spotId).basePrice * RARITY_MULTIPLIER[rarity] * sizeMult * vMult));
}

function pickWeighted(weights, rnd) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rnd() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
  for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i; // 誤差で抜けたとき
  return 0;
}

// デバッグ用:次の1匹の個体差を決め打ちする
let forcedVariant = null;
export function forceNextVariant(v) { forcedVariant = v; }

export function rollCatch(spotId, ms, gear = NO_GEAR, rnd = Math.random) {
  const probs = rarityProbsFor(ms, gear.bait || 0);
  if (!probs) return null;
  const rarity = pickWeighted(probs, rnd) + 1;
  const pool = fishOfSpot(spotId).filter((f) => f.rarity === rarity);
  const fish = pool[Math.floor(rnd() * pool.length)];
  const vp = variantProbsFor(gear.rig || 0);
  let variant = VARIANT_ORDER[pickWeighted(VARIANT_ORDER.map((k) => vp[k]), rnd)];
  if (forcedVariant) { variant = forcedVariant; forcedVariant = null; }
  const [rMin, rMax] = sizeRangeFor(ms, gear.rod || 0);
  const sizeRatio = rMin + (rMax - rMin) * rnd();
  const [lo, hi] = fish.size;
  const sizeCm = Math.round((lo + (hi - lo) * sizeRatio) * VARIANTS[variant].sizeMult * 10) / 10;
  return {
    uid: `${Date.now().toString(36)}-${Math.floor(rnd() * 1e9).toString(36)}`,
    fishId: fish.id, spotId, rarity, sizeCm, sizeRatio: Math.round(sizeRatio * 1000) / 1000, variant,
    oddsX: calcOddsX(probs[rarity - 1], pool.length, vp[variant]),
    price: priceOf(spotId, rarity, sizeRatio, variant),
    caughtAt: Date.now(),
  };
}
