// アプリ状態の唯一の窓口。update() で変更 → 自動保存 → 購読者に通知。
import * as storage from './storage.js';

let data = storage.load();
const listeners = new Set();

export const get = () => data;

export function update(fn) {
  fn(data);
  storage.save(data);
  listeners.forEach((l) => l(data));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function resetAll() {
  data = storage.reset();
  storage.save(data);
  listeners.forEach((l) => l(data));
}
