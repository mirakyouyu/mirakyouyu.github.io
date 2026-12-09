// ホームの3D:いまの釣り場の「浮かぶ箱庭」。本物の影・やわらかい光・ゆっくり回る雲。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { island, ISLAND } from '../builders/islandBuilder.js';
import { fishShadow, skyEnvironment } from '../builders/worldBuilder.js';
import { loadStageGlb, getReadyStage, makeStageGroup } from '../glbStage.js';
import { disposeScene } from '../dispose.js';
import { getGeneration, requestRender } from '../stage3d.js';

// 背景:上から下へのやわらかいグラデーション(釣り場の空の色から作る)
const bgCache = new Map();
function backdrop(sky, dark = false) {
  const key = sky + dark + getGeneration();
  if (bgCache.has(key)) return bgCache.get(key);
  const c = new THREE.Color(sky);
  const top = c.clone().offsetHSL(0, 0.08, 0.06), bottom = dark ? new THREE.Color('#05080f') : c.clone().lerp(new THREE.Color('#fff8ec'), 0.55);
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const ctx = cv.getContext('2d'); const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top.getStyle()); g.addColorStop(0.6, c.clone().lerp(new THREE.Color('#ffffff'), 0.25).getStyle()); g.addColorStop(1, bottom.getStyle());
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.userData.shared = true;
  bgCache.set(key, t);
  return t;
}

export function createHomeScene({ spotId = 'brook' } = {}) {
  let scene, camera, world, clouds, renderer, sun, disposed = false, shadows = [], look = new THREE.Vector3(0, -0.2, 0.4);
  const dir = new THREE.Vector3(0, Math.sin(0.86), Math.cos(0.86)); // 見下ろす角度(約49度)
  let dist = 24;
  return {
    profile: { mode: 'capped', fps: 30, maxDpr: 1.5 },
    init(ctx) {
      renderer = ctx.renderer;
      disposed = false;
      const spot = spotById(spotId); const V = spot.visual;
      scene = new THREE.Scene();
      scene.background = backdrop(V.dark ? '#1c2c52' : V.sky, !!V.dark);
      camera = new THREE.PerspectiveCamera(30, 1, 0.5, 80);
      scene.environment = skyEnvironment(renderer, V.sky, V.ground);
      scene.add(new THREE.HemisphereLight('#e4f4ff', '#a08a68', V.dark ? 0.55 : 1.05));
      sun = new THREE.DirectionalLight(V.dark ? '#a8c0ff' : '#fff0d6', V.dark ? 1.1 : 2.1);
      sun.position.set(-5, 11, 5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 30 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
      scene.add(sun);
      const readyParts = spot.glb ? getReadyStage(spot.glb) : null;
      if (readyParts) {
        world = makeStageGroup(readyParts, { spotId });
        scene.add(world);
      } else {
        world = island(spotId);
        scene.add(world);
        if (spot.glb) {
          loadStageGlb(spot.glb).then((parts) => {
            if (disposed || !scene) return;
            const prev = world;
            world = makeStageGroup(parts, { spotId });
            scene.add(world);
            if (prev) { scene.remove(prev); disposeScene(prev); }
            renderer.shadowMap.needsUpdate = true;
            requestRender();
          }).catch((e) => console.warn('[okitsuri] 箱庭モデルの読み込み失敗', spotId, e));
        }
      }
      clouds = new THREE.Group();
      const c = spot.diorama === 'coast' ? [0, -2] : spot.diorama === 'river' ? [0.1, 0.2] : [0, 0.4];
      const n = spot.diorama === 'river' ? 1 : 2;
      const shadowY = spot.glb ? 0.14 : ISLAND.surf - 0.12;
      for (let i = 0; i < n; i++) { const s = fishShadow(0.5 + i * 0.5, (i % 2 ? -1 : 1) * 0.35, shadowY); s.userData.c = c; scene.add(s); shadows.push(s); }
      renderer.shadowMap.needsUpdate = true;
      return { scene, camera };
    },
    onResize(w, h) {
      // 島がちょうど画面幅に収まる距離にする(縦長でも横長でも)
      const a = w / h, t = Math.tan(THREE.MathUtils.degToRad(15));
      dist = Math.max((ISLAND.w / 2 + 0.9) / (t * a), (ISLAND.d * 0.6 + 1.8) / t);
      renderer.shadowMap.needsUpdate = true;
    },
    update(dt, t) {
      world.userData.update(t);
      shadows.forEach((s) => s.userData.update(t, s.userData.c[0], s.userData.c[1]));
      clouds.rotation.y = t * 0.02;
      // ほんの少しだけ、ゆっくり首をふる(止まった絵に見せない)
      const yaw = Math.sin(t * 0.12) * 0.05;
      camera.position.set(Math.sin(yaw) * dir.z * dist, dir.y * dist + look.y, Math.cos(yaw) * dir.z * dist + look.z);
      camera.lookAt(look);
      return true;
    },
    dispose() { disposed = true; sun?.shadow?.dispose(); }, // 影の画像を解放(戻るたびにたまらないように)
  };
}
