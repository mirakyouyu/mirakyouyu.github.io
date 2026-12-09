// ホームの3D:全9釣り場を「地平線まで続く連続ワールド＋新立体アセット」で表示する(古い浮島キューブは完全廃止)。
import * as THREE from 'three';
import { fishShadow } from '../builders/worldBuilder.js';
import { createSatoyamaWorld, brookCenterX } from './satoyamaWorld.js';
import { createStageWorld } from './stageWorld.js';
import { loadGlbAsset } from '../glbProp.js';

export function createHomeScene({ spotId = 'brook' } = {}) {
  let scene, camera, worldCtrl, shadows = [];
  const look = new THREE.Vector3(0.15, 0.85, -4.6);

  return {
    profile: { mode: 'capped', fps: 24, maxDpr: 1.25 },
    init(ctx) {
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(44, 1, 0.2, 120);

      if (spotId === 'brook') {
        worldCtrl = createSatoyamaWorld(scene, ctx.renderer, { includePierProps: true });
      } else {
        worldCtrl = createStageWorld(scene, ctx.renderer, spotId, { includePierProps: true });
      }
      worldCtrl.setTimeOfDay(0);

      // 釣り中画面へすぐ移れるよう竿と浮きを裏で先読み
      loadGlbAsset('./assets/models/props/rod_toy.glb?v=4').catch(() => {});
      loadGlbAsset('./assets/models/props/bobber_toy.glb?v=4').catch(() => {});

      for (let i = 0; i < 2; i++) {
        const s = fishShadow(0.55 + i * 0.25, (i % 2 ? -1 : 1) * 0.38, -0.22);
        const cz = -1.2 - i * 2.1;
        s.userData.c = [spotId === 'brook' ? brookCenterX(cz) : (i ? 0.5 : -0.5), cz];
        scene.add(s);
        shadows.push(s);
      }
      ctx.renderer.shadowMap.needsUpdate = true;
      return { scene, camera };
    },
    onResize(w, h) {
      const aspect = w / h;
      camera.fov = aspect < 0.7 ? 47 : 40;
      camera.updateProjectionMatrix();
    },
    update(dt, t) {
      worldCtrl.update(t);
      shadows.forEach((s) => s.userData.update(t, s.userData.c[0], s.userData.c[1]));
      const sway = Math.sin(t * 0.18) * 0.35;
      camera.position.set(sway, 3.85 + Math.sin(t * 0.25) * 0.06, 8.6);
      camera.lookAt(look);
      return true;
    },
    dispose() { worldCtrl?.dispose(); },
  };
}
