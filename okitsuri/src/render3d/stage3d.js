// 3Dの土台。レンダラーは1つだけ作ってずっと使い回す(iOSの上限・メモリ対策)。
// 画面ごとの「シーンコントローラ」を mount / unmount で差し替える。
//   controller = { init(ctx) -> { scene, camera }, profile, update(dt, t), onResize(w, h), dispose() }
//   profile = { mode: 'full' | 'capped' | 'interval' | 'ondemand', fps, maxDpr }
import * as THREE from 'three';
import { disposeScene } from './dispose.js';

let renderer = null;
let canvas = null;
let current = null;     // { controller, scene, camera, factory }
let generation = 0;     // コンテキストが作り直されるたびに増える(サムネのキャッシュ破棄用)
export const getGeneration = () => generation;
let profile = { mode: 'ondemand', fps: 30, maxDpr: 1.5 };
let size = { w: 1, h: 1 };
let rafId = 0, timerId = 0;
let lastFrame = 0, startT = 0;
let paused = false, dirty = true, lost = false;
let failed = false;

export const getRenderer = () => renderer;
export const isAvailable = () => !!renderer && !failed && !lost;
export const getSize = () => size;

export function init(el) {
  canvas = el;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  } catch (e) {
    console.warn('[okitsuri] WebGL が使えません', e);
    failed = true;
    document.getElementById('frame').classList.add('no-webgl');
    return false;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  // 影は箱庭(ホーム)だけ。動かない景色なので、作ったときに1回だけ描く
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x0b1a24, 1);

  const frame = document.getElementById('frame');
  new ResizeObserver(() => resize()).observe(frame);
  resize();

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; stopLoop(); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; generation++; remount(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { paused = true; stopLoop(); }
    else { paused = false; dirty = true; schedule(); }
  });
  window.addEventListener('pagehide', () => { paused = true; stopLoop(); });
  window.addEventListener('pageshow', () => { if (document.visibilityState === 'visible') { paused = false; dirty = true; schedule(); } });
  return true;
}

function applyDpr() {
  if (!renderer) return;
  const dpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr ?? 1.5);
  if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
}

function resize() {
  if (!renderer) return;
  const r = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)); const h = Math.max(1, Math.round(r.height));
  if (w === size.w && h === size.h) return;
  size = { w, h };
  applyDpr();
  renderer.setSize(w, h, false);
  if (current) {
    current.camera.aspect = w / h; current.camera.updateProjectionMatrix();
    current.controller.onResize?.(w, h);
    // サイズ変更で画面が黒く消えるので、すぐ1枚描き直す
    if (!paused && !lost) renderer.render(current.scene, current.camera);
  }
  dirty = true; schedule();
}

// 画面側にはこのハンドルを返す。中身のシーンが作り直されても同じハンドルで呼べる
const handle = new Proxy({}, { get: (_, k) => { const c = current?.controller; const v = c?.[k]; return typeof v === 'function' ? v.bind(c) : v; } });

// factory:シーンコントローラを作る関数(作り直しのたびに新しく作る)
export function mount(factory) {
  unmount();
  if (!renderer || failed) return null;
  const controller = factory();
  const { scene, camera } = controller.init({ width: size.w, height: size.h, renderer });
  camera.aspect = size.w / size.h; camera.updateProjectionMatrix();
  controller.onResize?.(size.w, size.h);
  current = { controller, scene, camera, factory };
  setProfile(controller.profile || { mode: 'ondemand' });
  startT = performance.now(); lastFrame = 0; dirty = true;
  schedule();
  return handle;
}

export function unmount() {
  stopLoop();
  if (!current) return;
  try { current.controller.dispose?.(); } catch (e) { console.warn(e); }
  disposeScene(current.scene);
  current = null;
}

function remount() {
  if (!current) return;
  const { factory } = current;
  mount(factory);
}

export function setProfile(p) {
  profile = { maxDpr: 1.5, fps: 30, ...p };
  applyDpr();
  if (renderer) renderer.setSize(size.w, size.h, false);
  stopLoop(); dirty = true; schedule();
}
export const getProfile = () => profile;

// ondemand のときに1枚描かせる
export function requestRender() { dirty = true; schedule(); }

function stopLoop() {
  if (rafId) cancelAnimationFrame(rafId); rafId = 0;
  if (timerId) clearTimeout(timerId); timerId = 0;
}

function schedule() {
  if (!current || paused || lost || !renderer) return;
  if (rafId || timerId) return;
  if (profile.mode === 'interval') {
    // 待機画面:rAF を回さず、決まった間隔で1枚だけ描く
    timerId = setTimeout(() => { timerId = 0; frame(performance.now()); }, lastFrame ? 1000 / profile.fps : 0);
  } else if (profile.mode === 'ondemand') {
    if (dirty) rafId = requestAnimationFrame((t) => { rafId = 0; frame(t); });
  } else {
    rafId = requestAnimationFrame((t) => { rafId = 0; tick(t); });
  }
}

function tick(t) {
  const cap = profile.mode === 'capped' ? profile.fps : 60; // 120Hz 端末でも 60fps まで
  if (lastFrame && t - lastFrame < 1000 / cap - 2) { schedule(); return; }
  frame(t);
}

function frame(t) {
  if (!current) return;
  const maxDt = profile.mode === 'interval' ? Math.max(0.25, 1.5 / profile.fps) : 0.1;
  const dt = lastFrame ? Math.min((t - lastFrame) / 1000, maxDt) : 0;
  lastFrame = t;
  const elapsed = (t - startT) / 1000;
  const keep = current.controller.update?.(dt, elapsed);
  renderer.render(current.scene, current.camera);
  dirty = false;
  // ondemand のシーンが「まだ動いている」と返したら描き続ける
  if (profile.mode === 'ondemand' && keep) dirty = true;
  schedule();
}
