import { defaultGearState, normalizeCategoryGear } from '../data/gear.js';

const KEY = 'okitsuri_save_v1';
export const SCHEMA_VERSION = 3;

export function defaultSave() {
  return {
    schemaVersion: SCHEMA_VERSION,
    money: 0,
    totalWaitMs: 0,               // 1分以上置いた回の合計時間(レベルの元)
    currentSpotId: 'brook',
    seenUnlockSpotIds: ['brook'], // 地図で開通の演出を見た釣り場
    gear: defaultGearState(),
    inventory: [],
    encyclopedia: {},
    activeSession: null,
    pendingResult: null,          // 受け取り待ちの釣果
    settings: { soundEnabled: true, hapticsEnabled: true },
  };
}

// v1(斧で道を開く版)→ v2(レベルで開く版)
export function migrate(data) {
  if (!data || typeof data !== 'object') return defaultSave();
  if ((data.schemaVersion || 1) < 2) {
    const unlocked = data.unlockedSpotIds || ['brook'];
    data.totalWaitMs = unlocked.includes('forest_pond') ? 5 * 60000 : 0;
    data.seenUnlockSpotIds = unlocked.includes('brook') ? unlocked.slice() : ['brook', ...unlocked];
    if ((data.ownedToolIds || []).includes('axe')) data.money = (data.money || 0) + 200; // 斧の分を返す
    data.gear = { rod: 0, bait: 0, rig: 0 };
    data.inventory = (data.inventory || []).map((f) => ({ variant: 'normal', oddsX: null, sizeRatio: 0.5, ...f }));
    const enc = {};
    for (const [id, e] of Object.entries(data.encyclopedia || {})) {
      enc[id] = { ...e, variants: { normal: { count: e.count, rarestOddsX: null, maxSizeCm: e.maxSizeCm, firstCaughtAt: e.firstCaughtAt } } };
    }
    data.encyclopedia = enc;
    data.pendingResult = null; // v1 は釣った時点で持ち物に入れていたので、二重に渡さない
    for (const k of ['ownedToolIds', 'clearedObstacleIds', 'obstacleProgress', 'unlockedSpotIds']) delete data[k];
    data.schemaVersion = 2;
  }
  // 型がおかしい項目は初期値に戻す(壊れたデータでアプリが落ちないように)
  const base = defaultSave();
  const out = { ...base, ...data, settings: { ...base.settings, ...(data.settings || {}) } };
  const n = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d);
  out.money = n(out.money, 0); out.totalWaitMs = n(out.totalWaitMs, 0);
  out.gear = {};
  for (const k of ['rod', 'bait', 'rig']) out.gear[k] = normalizeCategoryGear(data.gear?.[k]);
  out.schemaVersion = SCHEMA_VERSION;
  if (!Array.isArray(out.inventory)) out.inventory = [];
  if (!out.encyclopedia || typeof out.encyclopedia !== 'object' || Array.isArray(out.encyclopedia)) out.encyclopedia = {};
  if (!Array.isArray(out.seenUnlockSpotIds)) out.seenUnlockSpotIds = ['brook'];
  if (typeof out.currentSpotId !== 'string') out.currentSpotId = 'brook';
  return out;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const before = JSON.parse(raw);
    const v = before?.schemaVersion;
    const data = migrate(before);
    if (v !== SCHEMA_VERSION) save(data);
    return data;
  } catch (e) {
    console.warn('[okitsuri] セーブ読み込み失敗。初期化します', e);
    return defaultSave();
  }
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('[okitsuri] 保存失敗', e); }
}

export function reset() {
  localStorage.removeItem(KEY);
  return defaultSave();
}
