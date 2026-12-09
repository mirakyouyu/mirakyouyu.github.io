// ステージや小物の3Dモデル(glb)の共有ローダー。
// 一度読み込んだ形・素材・画像をキャッシュし、軽量なマット素材で画面ごとに配置する。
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

export function loadGlbAsset(url, { pbr = false, roughness = 0.62, metalness = 0 } = {}) {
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
          if (m.map) {
            m.map.anisotropy = 2;
            markShared(m.map);
          }
          if (pbr) {
            m.metalness = metalness;
            m.roughness = Math.max(roughness, m.roughness ?? roughness);
            m.envMapIntensity = 0.35;
            for (const k in m) if (m[k]?.isTexture) markShared(m[k]);
            return markShared(m);
          }
          // おもちゃ調のマット質感は軽量な Lambert 素材で描き、スマホでも軽快に動かす
          const lm = new THREE.MeshLambertMaterial({
            color: m.color ? m.color.clone() : new THREE.Color('#ffffff'),
            map: m.map || null,
            vertexColors: !!m.vertexColors,
            transparent: !!m.transparent,
            opacity: m.opacity ?? 1,
          });
          m.dispose?.();
          return markShared(lm);
        });
        parts.push({ geometry, material: cleanMats.length === 1 ? cleanMats[0] : cleanMats });
      });
      if (!parts.length) throw new Error(`no mesh in ${url}`);
      ready.set(url, parts);
      return parts;
    }).catch((e) => { cache.delete(url); throw e; }));
  }
  return cache.get(url);
}

export const getReadyAsset = (url) => ready.get(url);

export function buildAssetGroup(parts, { castShadow = true, receiveShadow = true } = {}) {
  const g = new THREE.Group();
  for (const p of parts) {
    const m = new THREE.Mesh(p.geometry, p.material);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    g.add(m);
  }
  return g;
}

// 読み込み済みなら即配置、まだなら非同期で届きしだい親グループへ追加する
export function mountGlbAsset(parent, url, { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, castShadow = true, receiveShadow = true, pbr = false, roughness = 0.62, onReady = null } = {}) {
  const holder = new THREE.Group();
  holder.position.set(...position);
  holder.rotation.set(...rotation);
  if (typeof scale === 'number') holder.scale.setScalar(scale);
  else holder.scale.set(...scale);
  parent.add(holder);

  const attach = (parts) => {
    if (holder.userData._disposed || !holder.parent) return;
    const g = buildAssetGroup(parts, { castShadow, receiveShadow });
    holder.add(g);
    onReady?.(g, holder);
  };
  const cached = getReadyAsset(url);
  if (cached) attach(cached);
  else loadGlbAsset(url, { pbr, roughness }).then(attach).catch((e) => console.warn('[okitsuri] モデル読み込み失敗', url, e));
  return holder;
}
