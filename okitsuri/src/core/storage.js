const KEY = 'okitsuri_save_v1';
export const SCHEMA_VERSION = 1;

export function defaultSave() {
  return {
    schemaVersion: SCHEMA_VERSION,
    money: 0,
    currentSpotId: 'brook',
    unlockedSpotIds: ['brook'],
    ownedToolIds: ['starter_rod'],
    clearedObstacleIds: [],
    obstacleProgress: {},
    inventory: [],
    encyclopedia: {},
    activeSession: null,
    pendingResult: null,
    settings: { soundEnabled: true, hapticsEnabled: true },
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return defaultSave();
    // 足りない項目は初期値で埋める(項目追加に備える)
    const base = defaultSave();
    return { ...base, ...data, settings: { ...base.settings, ...(data.settings || {}) } };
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
