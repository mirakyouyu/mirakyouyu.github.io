// 画面遷移。各画面は { enter(root, params), leave() } を持つ。
const screens = {};
let current = null;
let currentId = null;
let currentParams = {};
const root = () => document.getElementById('app');

export function register(id, screen) { screens[id] = screen; }
export function go(id, params = {}) {
  if (current?.leave) current.leave();
  const el = root();
  el.innerHTML = '';
  current = screens[id];
  currentId = id;
  currentParams = params;
  document.getElementById('frame').dataset.screen = id;
  current.enter(el, params);
}
export const currentScreen = () => currentId;
export function refresh() { if (currentId) go(currentId, currentParams); }
