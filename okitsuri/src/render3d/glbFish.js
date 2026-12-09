// Tripo+Blender で作った魚(glb)の読み込みと、泳ぐ動き(尾側ほど大きく左右に曲げる)。
// 形は1回だけ読み込んで使い回す。素材は1匹ごとに複製(個体差の色と、泳ぐ時間を別々に持つため)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { markShared } from './dispose.js';
import { getGeneration } from './stage3d.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map(); // url -> Promise<{ geometry, material }>
const ready = new Map(); // url -> { geometry, material }
let gen = -1;

export function loadFishGlb(url) {
  // 3D の描画がリセットされたら、GPU 側の形と画像が消えるので読み直す
  if (gen !== getGeneration()) { cache.clear(); ready.clear(); gen = getGeneration(); }
  if (!cache.has(url)) {
    cache.set(url, loader.loadAsync(url).then((g) => {
      let mesh = null;
      g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      if (!mesh) throw new Error('no mesh');
      g.scene.updateMatrixWorld(true);
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      geometry.computeBoundingBox();
      const m = mesh.material;
      // 高級ミニチュア模型(①): しっとり半光沢＋焼き込み凹凸(法線)でガラス玉の瞳とウロコを際立たせる
      m.metalness = 0.04;
      m.roughness = 0.36;
      if (m.normalMap) m.normalScale = new THREE.Vector2(0.9, 0.9);
      m.envMapIntensity = 0.72;
      for (const k in m) if (m[k]?.isTexture) { m[k].anisotropy = 4; markShared(m[k]); }
      const v = { geometry: markShared(geometry), material: m };
      ready.set(url, v);
      return v;
    }).catch((e) => { cache.delete(url); throw e; })); // 失敗は覚えず、次にまた試す
  }
  return cache.get(url);
}
export const getReady = (url) => ready.get(url);

// 泳ぐ曲げ:頭(+X)は動かさず、尾(-X)ほど z に大きくゆらす
function addSwim(material, uniforms) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uSwim = uniforms.uSwim; sh.uniforms.uAmp = uniforms.uAmp;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSwim; uniform float uAmp;').replace('#include <begin_vertex>', `#include <begin_vertex>
      float tailK = clamp((0.7 - position.x) / 1.9, 0.0, 1.0);
      transformed.z += sin(uSwim - position.x * 2.2) * uAmp * tailK * tailK;`);
  };
  material.customProgramCacheKey = () => 'swim';
}

export function makeFishMesh(data, { silhouette = false, variant = 'normal' } = {}) {
  let mat;
  if (silhouette) mat = new THREE.MeshBasicMaterial({ color: '#0d1c28' });
  else {
    mat = data.material.clone();
    // 黄金:模様は消して、全身を磨いた金にする(模様に金を重ねるとくすむため)
    if (variant === 'gold') { mat.map = null; mat.metalnessMap = null; mat.roughnessMap = null; mat.color = new THREE.Color('#ffc93a'); mat.metalness = 0.9; mat.roughness = 0.22; mat.emissive = new THREE.Color('#6a4500'); mat.emissiveIntensity = 0.25; mat.envMapIntensity = 1.6; }
    if (variant === 'shiny') { mat.roughness = 0.12; mat.metalness = 0.25; mat.emissive = new THREE.Color('#9fc8ff'); mat.emissiveIntensity = 0.12; }
  }
  const uniforms = { uSwim: { value: 0 }, uAmp: { value: 0.12 } };
  addSwim(mat, uniforms);
  const mesh = new THREE.Mesh(data.geometry, mat);
  const group = new THREE.Group();
  group.add(mesh);
  const phase = Math.random() * 10;
  group.userData.anim = { update(t, speed = 1) { uniforms.uSwim.value = (t + phase) * 9 * speed; uniforms.uAmp.value = speed > 0 ? 0.12 : 0; } };
  const bb = data.geometry.boundingBox;
  group.userData.length = bb.max.x - bb.min.x;
  group.userData.variant = variant;
  return group;
}
