// 釣りセッションの開始・終了(竿上げ)・中断からの清算。
import * as state from './state.js';
import * as clock from './clock.js';
import { rollCatch } from './fishingLogic.js';
import { MIN_CATCH_MS } from '../data/rarityTable.js';
import { levelOf, spotsUnlockedBetween } from './levelLogic.js';
import * as wakeLock from '../platform/wakeLock.js';

let phase = 'idle'; // idle → fishing → resolving
let heartbeat = null;
let autoEndHandler = null;
const SUSPEND_GAP_MS = 15000; // ハートビートがこれ以上空いたら、OSに止められていたとみなす

export function onAutoEnd(fn) { autoEndHandler = fn; }

// デバッグの早送り。すぐ保存する(直後にリロードしても消えないように)
export function addDebug(ms) {
  if (phase !== 'fishing') return;
  clock.addDebug(ms);
  state.update((d) => { if (d.activeSession) d.activeSession.debugAddedMs = clock.debugAdded(); });
}

export const isFishing = () => phase === 'fishing';

// 「糸を垂らす」ボタンのクリック処理の中で呼ぶ
export function start() {
  if (phase !== 'idle') return;
  phase = 'fishing';
  wakeLock.acquire();
  clock.start();
  const now = Date.now();
  state.update((d) => {
    claimInto(d); // 受け取っていない魚があれば、先に持ち物へ入れる(消さない)
    d.activeSession = { spotId: d.currentSpotId, startedAtWallMs: now, lastTickWallMs: now, debugAddedMs: 0 };
  });
  heartbeat = setInterval(() => {
    const s = state.get().activeSession;
    if (s && Date.now() - s.lastTickWallMs > SUSPEND_GAP_MS) {
      // 画面ロック等で裏に回った合図を取りこぼした場合:最後に生きていた時刻までで清算
      end('background', Math.max(0, s.lastTickWallMs - s.startedAtWallMs) + clock.debugAdded());
      autoEndHandler?.();
      return;
    }
    state.update((d) => { if (d.activeSession) { d.activeSession.lastTickWallMs = Date.now(); d.activeSession.debugAddedMs = clock.debugAdded(); } });
  }, 5000);
}

// 竿が上がった瞬間の清算。図鑑・置いた時間の合計・レベルはここで確定し、魚は「受け取り待ち」に置く
// (持ち物に入れるのは受け取る/売るボタンを押したとき。途中で閉じても次に開いたとき必ず渡す)
function settle(d, elapsedMs, reason) {
  const s = d.activeSession;
  const spotId = s?.spotId || d.currentSpotId;
  const fish = rollCatch(spotId, elapsedMs, d.gear);
  const levelBefore = levelOf(d.totalWaitMs);
  if (elapsedMs >= MIN_CATCH_MS) d.totalWaitMs += elapsedMs;
  const levelAfter = levelOf(d.totalWaitMs);
  let isNewDiscovery = false, isNewVariant = false, isNewRecordSize = false;
  if (fish) {
    let e = d.encyclopedia[fish.fishId];
    if (!e) { isNewDiscovery = true; e = d.encyclopedia[fish.fishId] = { count: 0, maxSizeCm: 0, firstCaughtAt: fish.caughtAt, variants: {} }; }
    e.count++;
    if (fish.sizeCm > e.maxSizeCm) { if (!isNewDiscovery) isNewRecordSize = true; e.maxSizeCm = fish.sizeCm; }
    e.variants ||= {};
    let v = e.variants[fish.variant];
    if (!v) { isNewVariant = fish.variant !== 'normal'; v = e.variants[fish.variant] = { count: 0, rarestOddsX: null, maxSizeCm: 0, firstCaughtAt: fish.caughtAt }; }
    v.count++;
    if (fish.oddsX && (!v.rarestOddsX || fish.oddsX > v.rarestOddsX)) v.rarestOddsX = fish.oddsX; // X が大きいほど珍しい
    if (fish.sizeCm > v.maxSizeCm) v.maxSizeCm = fish.sizeCm;
  }
  d.pendingResult = {
    caught: !!fish, elapsedMs, reason, fish, isNewDiscovery, isNewVariant, isNewRecordSize,
    startedAtWallMs: s?.startedAtWallMs ?? null, endedAtWallMs: Date.now(),
    levelBefore, levelAfter, newlyUnlockedSpotIds: spotsUnlockedBetween(levelBefore, levelAfter),
  };
  d.activeSession = null;
}

// 受け取り待ちの魚を持ち物へ。sell=true なら売ってお金にする。戻り値は得たお金
function claimInto(d, { sell = false } = {}) {
  const r = d.pendingResult;
  if (!r) return 0;
  d.pendingResult = null;
  if (!r.fish) return 0;
  if (sell) { d.money += r.fish.price; return r.fish.price; }
  d.inventory.push(r.fish);
  return 0;
}
export function claimPending({ sell = false } = {}) {
  let g = 0;
  state.update((d) => { g = claimInto(d, { sell }); });
  return g;
}

// 竿を上げる。抽選と保存を先に済ませる(結果画面でリロードしても同じ結果)
export function end(reason, overrideMs = null) {
  if (phase !== 'fishing') return false;
  phase = 'resolving';
  let ms = overrideMs ?? clock.elapsedMs();
  // 裏に回った合図が遅れて届いた(スリープ中に止められていた)ときは、最後に生きていた時刻までで数える
  const s = state.get().activeSession;
  if (overrideMs == null && s && Date.now() - s.lastTickWallMs > SUSPEND_GAP_MS) ms = Math.max(0, s.lastTickWallMs - s.startedAtWallMs) + clock.debugAdded();
  clock.stop();
  clearInterval(heartbeat); heartbeat = null;
  wakeLock.release();
  state.update((d) => settle(d, ms, reason));
  phase = 'idle';
  return true;
}

// 起動時:前回のセッションが残っていたら(強制終了など)、最後に生きていた時刻までで清算
export function recoverIfNeeded() {
  const s = state.get().activeSession;
  if (!s) return false;
  const ms = Math.max(0, s.lastTickWallMs - s.startedAtWallMs) + (s.debugAddedMs || 0);
  state.update((d) => settle(d, ms, 'recovered'));
  return true;
}
