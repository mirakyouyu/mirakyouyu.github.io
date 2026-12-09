// ホームの3D:家の前の小川は「里山フルワールド」(地平線まで続く景色)、ほかの釣り場は順次刷新する箱庭。
import * as THREE from 'three';
import { spotById } from '../../data/spots.js';
import { island, ISLAND } from '../builders/islandBuilder.js';
import { fishShadow, skyEnvironment } from '../builders/worldBuilder.js';
import { createSatoyamaWorld, brookCenterX } from './satoyamaWorld.js';
import { loadGlbAsset } from '../glbProp.js';
import { getGeneration } from '../stage3d.js';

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
  // 釣り場1「家の前の小川」:地平線まで続く里山フルワールド
  if (spotId === 'brook') {
    let scene, camera, satoyama, shadows = [];
    const look = new THREE.Vector3(0.15, 0.85, -4.6);
    return {
      profile: { mode: 'capped', fps: 24, maxDpr: 1.25 },
      init(ctx) {
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(44, 1, 0.2, 120);
        satoyama = createSatoyamaWorld(scene, ctx.renderer, { includePierProps: true });
        satoyama.setTimeOfDay(0);
        // 釣り中画面へすぐ移れるよう竿と浮きを裏で先読み
        loadGlbAsset('./assets/models/props/rod_toy.glb?v=2').catch(() => {});
        loadGlbAsset('./assets/models/props/bobber_toy.glb?v=2').catch(() => {});
        for (let i = 0; i < 2; i++) {
          const s = fishShadow(0.55 + i * 0.25, (i % 2 ? -1 : 1) * 0.38, -0.22);
          s.userData.c = [brookCenterX(-1.2 - i * 2.1), -1.2 - i * 2.1];
          scene.add(s);
          shadows.push(s);
        }
        ctx.renderer.shadowMap.needsUpdate = true;
        return { scene, camera };
      },
      onResize(w, h) {
        const aspect = w / h;
        // 縦長スマホで桟橋〜太鼓橋〜民家〜里山と空が黄金比で収まる画角
        camera.fov = aspect < 0.7 ? 47 : 40;
        camera.updateProjectionMatrix();
      },
      update(dt, t) {
        satoyama.update(t);
        shadows.forEach((s) => s.userData.update(t, s.userData.c[0], s.userData.c[1]));
        const sway = Math.sin(t * 0.18) * 0.35;
        camera.position.set(sway, 3.85 + Math.sin(t * 0.25) * 0.06, 8.6);
        camera.lookAt(look);
        return true;
      },
      dispose() { satoyama?.dispose(); },
    };
  }

  // ほかの釣り場(2〜9):順次新マップへ置き換え予定
  let scene, camera, world, clouds, renderer, sun, shadows = [], look = new THREE.Vector3(0, -0.4, 0.9);
  const dir = new THREE.Vector3(0, Math.sin(0.86), Math.cos(0.86));
  let dist = 24;
  return {
    profile: { mode: 'capped', fps: 30, maxDpr: 1.5 },
    init(ctx) {
      renderer = ctx.renderer;
      const spot = spotById(spotId); const V = spot.visual;
      scene = new THREE.Scene();
      scene.background = backdrop(V.dark ? '#1c2c52' : V.sky, !!V.dark);
      camera = new THREE.PerspectiveCamera(30, 1, 0.5, 80);
      scene.environment = skyEnvironment(renderer, V.sky, V.ground);
      scene.add(new THREE.HemisphereLight('#e4f4ff', '#a08a68', V.dark ? 0.55 : 1.0));
      sun = new THREE.DirectionalLight(V.dark ? '#a8c0ff' : '#fff0d6', V.dark ? 1.1 : 2.1);
      sun.position.set(-5, 11, 5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 30 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
      scene.add(sun);
      world = island(spotId); scene.add(world);
      clouds = new THREE.Group();
      const c = spot.diorama === 'coast' ? [0, -2] : spot.diorama === 'river' ? [0.2, 0.4] : [0, 0.4];
      const n = spot.diorama === 'river' ? 1 : 2;
      for (let i = 0; i < n; i++) { const s = fishShadow(0.5 + i * 0.5, (i % 2 ? -1 : 1) * 0.35, ISLAND.surf - 0.12); s.userData.c = c; scene.add(s); shadows.push(s); }
      renderer.shadowMap.needsUpdate = true;
      return { scene, camera };
    },
    onResize(w, h) {
      const a = w / h, t = Math.tan(THREE.MathUtils.degToRad(15));
      dist = Math.max((ISLAND.w / 2 + 0.7) / (t * a), (ISLAND.d * 0.6 + 1.8) / t);
      renderer.shadowMap.needsUpdate = true;
    },
    update(dt, t) {
      world.userData.update(t);
      shadows.forEach((s) => s.userData.update(t, s.userData.c[0], s.userData.c[1]));
      clouds.rotation.y = t * 0.02;
      const yaw = Math.sin(t * 0.12) * 0.05;
      camera.position.set(Math.sin(yaw) * dir.z * dist, dir.y * dist + look.y, Math.cos(yaw) * dir.z * dist + look.z);
      camera.lookAt(look);
      return true;
    },
    dispose() { sun?.shadow?.dispose(); },
  };
}
