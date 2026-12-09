// 箱庭ステージ(glb: 基準絵→Tripo→Blender)の読み込みと、水面のきらめき・ゆらぎ演出。
// 読み込み済みデータは共有キャッシュし、画面切り替え時の再読み込みを防ぐ。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { markShared } from './dispose.js';
import { getGeneration } from './stage3d.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const ready = new Map();
let gen = -1;

export function loadStageGlb(url) {
  if (gen !== getGeneration()) { cache.clear(); ready.clear(); gen = getGeneration(); }
  if (!cache.has(url)) {
    cache.set(url, loader.loadAsync(url).then((g) => {
      const parts = [];
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const geometry = markShared(o.geometry.clone().applyMatrix4(o.matrixWorld));
        geometry.computeBoundingBox();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const cleanMats = mats.map((m) => {
          m.metalness = 0;
          m.roughness = Math.max(0.55, m.roughness ?? 0.62);
          m.envMapIntensity = 0.45;
          for (const k in m) if (m[k]?.isTexture) markShared(m[k]);
          return markShared(m);
        });
        parts.push({ geometry, material: cleanMats.length === 1 ? cleanMats[0] : cleanMats });
      });
      if (!parts.length) throw new Error('no stage mesh');
      ready.set(url, parts);
      return parts;
    }).catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}

export const getReadyStage = (url) => ready.get(url);

// 水面に小さなきらめき粒と流れを重ねて、箱庭が生きている感じを出す(小川は X 方向に流れる)
function makeBrookShimmer() {
  const group = new THREE.Group();
  const count = 18;
  const geo = new THREE.PlaneGeometry(0.32, 0.055);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.52, depthWrite: false });
  const dots = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    const seed = i * 1.73 + 0.5;
    const x0 = -3.0 + (i / count) * 6.0;
    const z0 = Math.sin(x0 * 0.7) * 0.25 + (Math.sin(seed * 7.1) * 0.42);
    m.position.set(x0, 0.12, z0);
    m.scale.set(0.75 + (i % 3) * 0.3, 1, 0.8 + (i % 2) * 0.35);
    m.renderOrder = 2;
    m.userData = { x0, seed };
    group.add(m);
    dots.push(m);
  }
  group.userData.update = (t) => {
    mat.opacity = 0.38 + Math.sin(t * 2.1) * 0.15;
    for (const d of dots) {
      let x = d.userData.x0 + ((t * 0.34) % 6.0);
      if (x > 3.0) x -= 6.0;
      const z = Math.sin(x * 0.7) * 0.25 + Math.sin(d.userData.seed * 7.1) * 0.38;
      d.position.set(x, 0.12, z);
    }
  };
  return group;
}

export function makeStageGroup(parts, { spotId = 'brook' } = {}) {
  const group = new THREE.Group();
  for (const p of parts) {
    const mesh = new THREE.Mesh(p.geometry, p.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const shimmer = spotId === 'brook' ? makeBrookShimmer() : null;
  if (shimmer) group.add(shimmer);
  if (spotId === 'brook') group.rotation.y = -0.34; // 立体感と土の断面がいちばん映える斜め角度
  // 浮かぶ箱庭のゆったりした呼吸(ごくわずかな上下)＋水面の流れ
  group.userData.update = (t) => {
    group.position.y = Math.sin(t * 0.9) * 0.035;
    shimmer?.userData.update(t);
  };
  return group;
}
