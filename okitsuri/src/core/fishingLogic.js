// 純粋関数:経過時間 → 段階 → ★抽選 → 魚抽選 → サイズ → 売値
import { TIERS, MIN_CATCH_MS, RARITY_MULTIPLIER } from '../data/rarityTable.js';
import { fishOfSpot } from '../data/fish.js';
import { spotById } from '../data/spots.js';

export function tierIndex(ms) {
  const min = ms / 60000;
  let idx = 0;
  TIERS.forEach((t, i) => { if (min >= t.fromMin) idx = i; });
  return idx;
}

export function nextTierInMs(ms) {
  const idx = tierIndex(ms);
  const next = TIERS[idx + 1];
  return next ? next.fromMin * 60000 - ms : null;
}

// その段階で出うる最高の★
export function maxRarityOfTier(idx) {
  const w = TIERS[idx].weights;
  if (!w) return 0;
  let m = 0; w.forEach((v, i) => { if (v > 0) m = i + 1; });
  return m;
}

function pickWeighted(weights, rnd) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rnd() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
  // 誤差で抜けたときは、確率が0でない最後の★を返す
  for (let i = weights.length - 1; i >= 0; i--) if (weights[i] > 0) return i;
  return 0;
}

export function priceOf(spotId, rarity) {
  return Math.round(spotById(spotId).basePrice * RARITY_MULTIPLIER[rarity]);
}

export function rollCatch(spotId, ms, rnd = Math.random) {
  if (ms < MIN_CATCH_MS) return null;
  const weights = TIERS[tierIndex(ms)].weights;
  const rarity = pickWeighted(weights, rnd) + 1;
  const pool = fishOfSpot(spotId).filter((f) => f.rarity === rarity);
  const fish = pool[Math.floor(rnd() * pool.length)];
  const [lo, hi] = fish.size;
  const sizeCm = Math.round((lo + (hi - lo) * rnd()) * 10) / 10;
  return {
    uid: `${Date.now().toString(36)}-${Math.floor(rnd() * 1e9).toString(36)}`,
    fishId: fish.id, spotId, rarity, sizeCm,
    price: priceOf(spotId, rarity),
    caughtAt: Date.now(),
  };
}
