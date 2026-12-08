// 図鑑・持ち物の小さな魚アイコン。共有レンダラーで画面外に描いて画像にし、覚えておく。
import * as THREE from 'three';
import * as stage3d from './stage3d.js';
import { acquire, preloadFish } from './modelRegistry.js';
import { disposeScene } from './dispose.js';
import { fishEnvironment } from './sharedAssets.js';

const SIZE = 96;
const cache = new Map();
const waiting = new Map(); // key -> [cb]
let rt = null, scene = null, camera = null, queue = [], running = false, gen = -1;

function setup() {
  if (gen !== stage3d.getGeneration()) { rt?.dispose(); rt = null; cache.clear(); gen = stage3d.getGeneration(); }
  if (rt) return;
  rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { colorSpace: THREE.SRGBColorSpace });
  scene = new THREE.Scene();
  scene.environment = fishEnvironment(stage3d.getRenderer()); scene.environmentIntensity = 0.6;
  scene.add(new THREE.HemisphereLight('#ffffff', '#40607a', 1.3));
  const d = new THREE.DirectionalLight('#ffffff', 1.2); d.position.set(2, 4, 5); scene.add(d);
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0.4, 0.6, 5.2); camera.lookAt(0, 0, 0);
}

function shoot(fishId, silhouette, variant) {
  const r = stage3d.getRenderer();
  setup();
  const m = acquire('fish', fishId, { silhouette, variant });
  m.scale.setScalar(2.3 / m.userData.length);
  m.rotation.set(0, -0.35, 0);
  m.userData.anim.update(0.6, 0);
  scene.add(m);
  const prevRt = r.getRenderTarget(); const prevClear = new THREE.Color(); r.getClearColor(prevClear); const prevAlpha = r.getClearAlpha();
  r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, camera);
  const px = new Uint8Array(SIZE * SIZE * 4);
  r.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, px);
  r.setRenderTarget(prevRt); r.setClearColor(prevClear, prevAlpha);
  scene.remove(m); disposeScene(m);
  // 上下反転して画像に
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

// すぐ返せればURL、まだなら null を返し、できたら cb(url) を呼ぶ
export function get(fishId, silhouette, cb, variant = 'normal') {
  const key = `${fishId}:${silhouette ? 1 : 0}:${variant}`;
  if (cache.has(key)) { const u = cache.get(key); cache.delete(key); cache.set(key, u); return u; } // よく使う物を後ろへ
  if (!stage3d.isAvailable()) return null;
  if (waiting.has(key)) { if (cb) waiting.get(key).push(cb); return null; }
  waiting.set(key, cb ? [cb] : []);
  // glb の魚は読み込みが済んでから撮る
  preloadFish(fishId).then(() => {
    queue.push({ fishId, silhouette, variant, key });
    if (!running) { running = true; requestAnimationFrame(pump); }
  });
  return null;
}

function pump() {
  // 1フレームに1匹(iPhone の GPU は読み出しで止まりやすい)
  const j = queue.shift();
  if (j && stage3d.isAvailable()) {
    try { setup(); cache.set(j.key, shoot(j.fishId, j.silhouette, j.variant)); } catch (e) { console.warn(e); }
    while (cache.size > 80) cache.delete(cache.keys().next().value); // 古い物から捨てる
    const cbs = waiting.get(j.key) || []; waiting.delete(j.key);
    if (cache.has(j.key)) cbs.forEach((cb) => cb(cache.get(j.key)));
  } else if (j) { waiting.delete(j.key); }
  if (queue.length) requestAnimationFrame(pump); else running = false;
}
