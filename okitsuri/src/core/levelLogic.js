// レベル:置いた時間の合計(1分以上の回だけ)で上がる
import { LEVELS, MAX_LEVEL } from '../data/levels.js';
import { SPOTS } from '../data/spots.js';

export function levelOf(totalMs) {
  const min = totalMs / 60000;
  let lv = 1;
  for (const l of LEVELS) if (min >= l.minutes) lv = l.level;
  return lv;
}
export function nextLevelInMs(totalMs) {
  const lv = levelOf(totalMs);
  if (lv >= MAX_LEVEL) return null;
  return LEVELS[lv].minutes * 60000 - totalMs;
}
export function levelProgress(totalMs) {
  const lv = levelOf(totalMs);
  if (lv >= MAX_LEVEL) return 1;
  const a = LEVELS[lv - 1].minutes * 60000, b = LEVELS[lv].minutes * 60000;
  return Math.max(0, Math.min(1, (totalMs - a) / (b - a)));
}
export const unlockedSpotIdsForLevel = (lv) => SPOTS.filter((s) => s.unlockLevel <= lv).map((s) => s.id);
export const isSpotUnlocked = (d, spotId) => unlockedSpotIdsForLevel(levelOf(d.totalWaitMs)).includes(spotId);
// 開いたのに、まだ地図で開通の演出を見ていない釣り場
export const unseenUnlockedSpotIds = (d) => unlockedSpotIdsForLevel(levelOf(d.totalWaitMs)).filter((id) => !d.seenUnlockSpotIds.includes(id));
// 今回のレベルアップ(before → after)で開いた釣り場
export const spotsUnlockedBetween = (before, after) => SPOTS.filter((s) => before < s.unlockLevel && s.unlockLevel <= after).map((s) => s.id);
// 次に開く釣り場
export function nextSpotUnlock(totalMs) {
  const lv = levelOf(totalMs);
  const s = SPOTS.find((x) => x.unlockLevel > lv);
  return s ? { spot: s, inMs: LEVELS[s.unlockLevel - 1].minutes * 60000 - totalMs } : null;
}
