// 釣りセッションの開始・終了(竿上げ)・中断からの清算。
import * as state from './state.js';
import * as clock from './clock.js';
import { rollCatch } from './fishingLogic.js';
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
    d.activeSession = { spotId: d.currentSpotId, startedAtWallMs: now, lastTickWallMs: now, debugAddedMs: 0 };
    d.pendingResult = null;
  });
  heartbeat = setInterval(() => {
    const s = state.get().activeSession;
    if (s && Date.now() - s.lastTickWallMs > SUSPEND_GAP_MS) {
      // 画面ロック等で裏に回った合図を取りこぼした場合:最後に生きていた時刻までで清算
      end('background', s.lastTickWallMs - s.startedAtWallMs + clock.debugAdded());
      autoEndHandler?.();
      return;
    }
    state.update((d) => { if (d.activeSession) { d.activeSession.lastTickWallMs = Date.now(); d.activeSession.debugAddedMs = clock.debugAdded(); } });
  }, 5000);
}

function settle(d, elapsedMs, reason) {
  const spotId = d.activeSession?.spotId || d.currentSpotId;
  const fish = rollCatch(spotId, elapsedMs);
  let isNewDiscovery = false; let isNewRecordSize = false;
  if (fish) {
    d.inventory.push(fish);
    const e = d.encyclopedia[fish.fishId];
    if (!e) { isNewDiscovery = true; d.encyclopedia[fish.fishId] = { count: 1, maxSizeCm: fish.sizeCm, firstCaughtAt: fish.caughtAt }; }
    else { e.count++; if (fish.sizeCm > e.maxSizeCm) { e.maxSizeCm = fish.sizeCm; isNewRecordSize = true; } }
  }
  d.pendingResult = { caught: !!fish, elapsedMs, reason, fish, isNewDiscovery, isNewRecordSize };
  d.activeSession = null;
}

// 竿を上げる。抽選と保存を先に済ませる(結果画面でリロードしても同じ結果)
export function end(reason, overrideMs = null) {
  if (phase !== 'fishing') return false;
  phase = 'resolving';
  const ms = overrideMs ?? clock.elapsedMs();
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
