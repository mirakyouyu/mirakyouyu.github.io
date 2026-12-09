// ステージや小物の3Dモデル(glb)の共有ローダー(高級ミニチュア模型仕様)。
// 焼き込み済みの「色＋くぼみ影＋細かい凹凸(法線)」を軽量な半光沢素材で描画し、足元に柔らかい接地影も敷ける。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { markShared } from './dispose.js';
import { geo } from './sharedAssets.js';
import { contactShadowTexture } from './miniatureTex.js';
import { getGeneration } from './stage3d.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const ready = new Map();
let gen = -1;

export function loadGlbAsset(url, { pbr = false, shininess = 24, normalScale = 0.85, specular = '#383028' } = {}) {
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
            m.map.anisotropy = 4;
            markShared(m.map);
          }
          if (m.normalMap) {
            m.normalMap.anisotropy = 2;
            markShared(m.normalMap);
          }
          if (pbr) {
            m.metalness = 0.02;
            m.roughness = Math.min(0.55, m.roughness ?? 0.48);
            m.envMapIntensity = 0.45;
            for (const k in m) if (m[k]?.isTexture) markShared(m[k]);
            return markShared(m);
          }
          // 軽量な半光沢 Phong 素材: 焼き込み法線マップの細かい凹凸＋高級ミニチュアのしっとりツヤを高速描画
          const pm = new THREE.MeshPhongMaterial({
            color: m.color ? m.color.clone() : new THREE.Color('#ffffff'),
            map: m.map || null,
            normalMap: m.normalMap || null,
            normalScale: new THREE.Vector2(normalScale, normalScale),
            specular: new THREE.Color(specular),
            shininess,
            vertexColors: !!m.vertexColors,
            transparent: !!m.transparent,
            opacity: m.opacity ?? 1,
          });
          m.dispose?.();
          return markShared(pm);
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

// 足元の柔らかい接地影(どんな小物の根元にも1枚敷くだけで「置いてある本物感」が出る)
export function makeContactShadow(rx = 1.0, rz = rx, opacity = 0.52, y = 0.025) {
  const g = geo('contactShadowPlane', () => {
    const p = new THREE.PlaneGeometry(2, 2);
    p.rotateX(-Math.PI / 2);
    return p;
  });
  const m = new THREE.MeshBasicMaterial({
    map: contactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.scale.set(rx, 1, rz);
  mesh.position.y = y;
  mesh.renderOrder = 1;
  return mesh;
}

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
export function mountGlbAsset(
  parent,
  url,
  {
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = 1,
    castShadow = true,
    receiveShadow = true,
    pbr = false,
    shininess = 24,
    normalScale = 0.85,
    specular = '#383028',
    shadow = null, // [rx, rz, opacity?, yOff?]
    onReady = null,
  } = {},
) {
  const holder = new THREE.Group();
  holder.position.set(...position);
  holder.rotation.set(...rotation);
  if (typeof scale === 'number') holder.scale.setScalar(scale);
  else holder.scale.set(...scale);
  if (shadow) {
    const [rx, rz, op = 0.5, yOff = 0.03] = shadow;
    holder.add(makeContactShadow(rx, rz, op, yOff));
  }
  parent.add(holder);

  const attach = (parts) => {
    if (holder.userData._disposed || !holder.parent) return;
    const g = buildAssetGroup(parts, { castShadow, receiveShadow });
    holder.add(g);
    onReady?.(g, holder);
  };
  const cached = getReadyAsset(url);
  if (cached) attach(cached);
  else loadGlbAsset(url, { pbr, shininess, normalScale, specular }).then(attach).catch((e) => console.warn('[okitsuri] モデル読み込み失敗', url, e));
  return holder;
}
