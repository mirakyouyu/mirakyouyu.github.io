// 共有の形・素材のキャッシュ。ここで作った物は dispose されない。
import * as THREE from 'three';
import { markShared } from './dispose.js';
import { getGeneration } from './stage3d.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const geoCache = new Map();
const matCache = new Map();

export function geo(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, markShared(make()));
  return geoCache.get(key);
}

// かわいいローポリの基本素材:Lambert + フラットシェーディング
export function lambert(color, opts = {}) {
  const key = `l:${color}:${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, markShared(new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts })));
  return matCache.get(key);
}
// 頂点色で明暗をつける素材(なめらかな陰影・箱庭用)。形に color の頂点色が必要
export function soft(color, opts = {}) {
  const key = `soft:${color}:${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, markShared(new THREE.MeshLambertMaterial({ color, vertexColors: true, ...opts })));
  return matCache.get(key);
}
export function standard(color, opts = {}) {
  const key = `s:${color}:${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, markShared(new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.35, metalness: 0.45, ...opts })));
  return matCache.get(key);
}
export function basic(color, opts = {}) {
  const key = `b:${color}:${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, markShared(new THREE.MeshBasicMaterial({ color, ...opts })));
  return matCache.get(key);
}

// 丸影(リアルタイム影の代わり)
export function blobShadow(radius = 1, opacity = 0.25) {
  const g = geo('blob', () => { const c = new THREE.CircleGeometry(1, 12); c.rotateX(-Math.PI / 2); return c; });
  const m = basic('#000000', { transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.setScalar(radius);
  mesh.renderOrder = 1;
  return mesh;
}

// 標準のライト一式
export function addLights(scene, { sky = '#d8f3ff', ground = '#4a6b48', hemi = 1.1, sun = '#fff6e0', sunI = 1.3, sunPos = [5, 9, 6] } = {}) {
  scene.add(new THREE.HemisphereLight(sky, ground, hemi));
  const d = new THREE.DirectionalLight(sun, sunI);
  d.position.set(...sunPos);
  scene.add(d);
  return d;
}

// 映り込み用の環境光(Tripo の魚のつや用)。レンダラーごとに1回だけ作る
let envTex = null, envGen = -1;
export function fishEnvironment(renderer) {
  // 3D の描画がリセットされたら作り直す(GPU 側の画像が消えるため)
  if (envTex && envGen === getGeneration()) return envTex;
  const pm = new THREE.PMREMGenerator(renderer);
  envTex = markShared(pm.fromScene(new RoomEnvironment(), 0.04).texture);
  pm.dispose(); envGen = getGeneration();
  return envTex;
}
